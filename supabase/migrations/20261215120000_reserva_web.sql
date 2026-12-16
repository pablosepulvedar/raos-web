-- Reserva desde la página pública (/reservar en el subdominio de la empresa).
--
-- El cliente pide; la empresa confirma. Mientras espera confirmación la reserva va
-- con `espera_at` puesto, así que TODAS las consultas que ya filtran
-- `espera_at is null` (agenda, Hoy, informes, guías) la dejan fuera sin tocarlas.
-- `por_confirmar_at` la distingue de una "por reagendar" en la pestaña Espera.
-- Confirmar = limpiar las dos. Rechazar = cancelar (borrado lógico de siempre).
--
-- Un abono pagado mientras espera no cuenta en ningún informe hasta confirmarla:
-- es la misma regla de la espera (el pago cuenta el día que se sale).

alter table public.reservas add column por_confirmar_at timestamptz;

-- Cuántas personas acepta la página por salida. null = sin límite.
-- Solo frena a la página: la recepcionista puede cargar más a mano.
alter table public.horarios add column cupo_web integer check (cupo_web > 0);

-- Personas ya tomadas en una salida. Las por confirmar también ocupan cupo:
-- si no, dos clientes podían pedir el mismo último lugar.
create function public.cupo_ocupado(p_empresa uuid, p_fecha date, p_horario bigint)
  returns integer
  language sql stable security definer set search_path = ''
  as $$
  select coalesce(sum(r.cantidad), 0)::integer from public.reservas r
   where r.empresa_id = p_empresa and r.fecha = p_fecha and r.horario_id = p_horario
     and r.borrada_at is null
     and (r.espera_at is null or r.por_confirmar_at is not null)
  $$;

-- Lo que ve el cliente para una fecha: salidas que quedan (con lugares libres) y servicios.
-- Hoy solo ofrece las salidas que todavía no parten (hora de Chile).
create function public.reserva_web_catalogo(p_empresa uuid, p_fecha date)
  returns jsonb
  language sql stable security definer set search_path = ''
  as $$
  with ahora as (select (now() at time zone 'America/Santiago') as t)
  select jsonb_build_object(
    'horarios', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', h.id,
          'hora', regexp_replace(lpad(h.horario::text, 4, '0'), '(\d{2})(\d{2})', '\1:\2'),
          'libres', case when h.cupo_web is null then null
                         else greatest(h.cupo_web - public.cupo_ocupado(p_empresa, p_fecha, h.id), 0) end)
        order by h.horario)
      from public.horarios h, ahora
      where h.empresa_id = p_empresa
        and p_fecha >= ahora.t::date
        and (p_fecha > ahora.t::date or h.horario > to_char(ahora.t, 'HH24MI')::integer)), '[]'::jsonb),
    -- Los descuentos los aplica la empresa, no los elige el cliente
    'servicios', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'servicio', v.servicio, 'monto', v.monto) order by v.servicio)
      from public.valores v
      where v.empresa_id = p_empresa and v.pasajero and not coalesce(v.descuento, false)), '[]'::jsonb)
  ) $$;

-- Crea la reserva pedida por el cliente. Todo se valida acá: la llama el servidor,
-- pero los datos los escribió un desconocido.
create function public.reserva_web(p_empresa uuid, p_datos jsonb)
  returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
declare
  v_ahora timestamp := now() at time zone 'America/Santiago';
  v_nombre text := btrim(coalesce(p_datos->>'nombre', ''));
  v_tel text := regexp_replace(coalesce(p_datos->>'telefono', ''), '[^0-9]', '', 'g');
  v_fecha date;
  v_cant integer;
  v_h public.horarios;
  v_id bigint;
  v_total integer;
  v_token text;
  v_libres integer;
begin
  begin
    v_fecha := (p_datos->>'fecha')::date;
    v_cant := (p_datos->>'cantidad')::integer;
  exception when others then
    raise exception 'fecha o cantidad inválida';
  end;

  if length(v_nombre) < 2 or length(v_nombre) > 100 then raise exception 'escribe tu nombre'; end if;
  -- Chile: 9 dígitos (o 11 con el 56 delante)
  if v_tel ~ '^56\d{9}$' then v_tel := substr(v_tel, 3); end if;
  if v_tel !~ '^\d{9}$' then raise exception 'el teléfono debe tener 9 dígitos'; end if;
  if v_cant is null or v_cant < 1 or v_cant > 30 then raise exception 'la cantidad de personas debe ser entre 1 y 30'; end if;
  if v_fecha is null or v_fecha < v_ahora::date or v_fecha > v_ahora::date + 365 then
    raise exception 'elige una fecha desde hoy y dentro del próximo año';
  end if;

  select * into v_h from public.horarios h
   where h.id = (p_datos->>'horario_id')::bigint and h.empresa_id = p_empresa;
  if v_h.id is null then raise exception 'elige un horario'; end if;
  if v_fecha = v_ahora::date and v_h.horario <= to_char(v_ahora, 'HH24MI')::integer then
    raise exception 'ese horario ya partió';
  end if;

  -- Contra el doble clic y el spam: un mismo teléfono no acumula pedidos sin confirmar
  if (select count(*) from public.reservas r
       where r.empresa_id = p_empresa and r.telefono = v_tel::bigint
         and r.por_confirmar_at is not null and r.borrada_at is null) >= 3 then
    raise exception 'ya tienes reservas esperando confirmación; la empresa te va a contactar';
  end if;

  -- Bloquea el horario para que dos pedidos simultáneos no tomen el mismo último lugar
  perform 1 from public.horarios where id = v_h.id for update;
  if v_h.cupo_web is not null then
    v_libres := greatest(v_h.cupo_web - public.cupo_ocupado(p_empresa, v_fecha, v_h.id), 0);
    if v_libres = 0 then raise exception 'ese horario está completo'; end if;
    if v_cant > v_libres then
      raise exception 'en ese horario queda% % lugar%', case when v_libres = 1 then '' else 'n' end,
        v_libres, case when v_libres = 1 then '' else 'es' end;
    end if;
  end if;

  if exists (
    select 1 from jsonb_array_elements(coalesce(p_datos->'servicios', '[]'::jsonb)) s
     where not exists (select 1 from public.valores v
                        where v.id = (s->>'id')::bigint and v.empresa_id = p_empresa
                          and v.pasajero and not coalesce(v.descuento, false))
        or coalesce((s->>'cantidad')::integer, 0) not between 1 and 30) then
    raise exception 'servicio inválido';
  end if;

  insert into public.reservas (empresa_id, nombre, telefono, fecha, horario_id, cantidad,
                               espera_at, por_confirmar_at)
    values (p_empresa, v_nombre, v_tel::bigint, v_fecha, v_h.id, v_cant, now(), now())
    returning id, ficha_token into v_id, v_token;

  -- Una fila por unidad, igual que al cargarla a mano
  insert into public.reserva_servicios (reserva_id, valor_id, empresa_id)
    select v_id, (s->>'id')::bigint, p_empresa
      from jsonb_array_elements(coalesce(p_datos->'servicios', '[]'::jsonb)) s,
           generate_series(1, (s->>'cantidad')::integer);

  select coalesce(sum(v.monto), 0)::integer into v_total
    from public.reserva_servicios rs join public.valores v on v.id = rs.valor_id
   where rs.reserva_id = v_id;

  perform public.generar_fichas(v_id);

  return jsonb_build_object('id', v_id, 'total', v_total);
end $$;

-- La recepcionista la acepta. Sin security definer: el RLS decide quién puede.
create function public.reserva_confirmar(p_id bigint) returns void
  language plpgsql set search_path = ''
  as $$
begin
  update public.reservas set espera_at = null, por_confirmar_at = null
   where id = p_id and por_confirmar_at is not null;
  if not found then raise exception 'esa reserva no está por confirmar'; end if;
end $$;

revoke execute on function public.cupo_ocupado(uuid, date, bigint),
  public.reserva_web_catalogo(uuid, date), public.reserva_web(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.reserva_web_catalogo(uuid, date), public.reserva_web(uuid, jsonb)
  to service_role;
revoke execute on function public.reserva_confirmar(bigint) from public, anon;
grant execute on function public.reserva_confirmar(bigint) to authenticated;
