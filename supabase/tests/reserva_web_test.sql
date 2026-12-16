-- Reserva desde la página pública: entra por confirmar (fuera de agenda e informes),
-- respeta el cupo, valida lo que escribe el cliente y se confirma con reserva_confirmar.
-- Correr: docker exec -i supabase_db_raos-web psql -U postgres -t -A < supabase/tests/reserva_web_test.sql
begin;

do $$
declare
  v_empresa uuid;
  v_h bigint;
  v_srv bigint;
  v_monto integer;
  v_fecha date := (now() at time zone 'America/Santiago')::date + 30;
  v_res jsonb;
  v_id bigint;
  v_cat jsonb;
  n bigint;
  v_err text;
begin
  select e.id into v_empresa from public.empresas e
   where exists (select 1 from public.horarios h where h.empresa_id = e.id)
     and exists (select 1 from public.valores v where v.empresa_id = e.id and v.pasajero and not coalesce(v.descuento, false))
   order by (e.slug = 'demo') desc limit 1;
  assert v_empresa is not null, 'no hay empresa con horarios y servicios';
  select id into v_h from public.horarios where empresa_id = v_empresa order by horario limit 1;
  select id, monto into v_srv, v_monto from public.valores
   where empresa_id = v_empresa and pasajero and not coalesce(descuento, false) limit 1;

  -- Sin cupo, el horario se ofrece sin límite
  update public.horarios set cupo_web = null where id = v_h;
  v_cat := public.reserva_web_catalogo(v_empresa, v_fecha);
  assert exists (select 1 from jsonb_array_elements(v_cat->'horarios') x
                  where (x->>'id')::bigint = v_h and x->'libres' = 'null'::jsonb), 'horario sin cupo deberia salir sin limite';
  assert jsonb_array_length(v_cat->'servicios') > 0, 'deberia ofrecer servicios';

  -- ── Crear ──────────────────────────────────────────────────────────────
  v_res := public.reserva_web(v_empresa, jsonb_build_object(
    'nombre', 'PRUEBA WEB', 'telefono', '+56 9 1111 2222', 'fecha', v_fecha, 'horario_id', v_h,
    'cantidad', 2, 'servicios', jsonb_build_array(jsonb_build_object('id', v_srv, 'cantidad', 2))));
  v_id := (v_res->>'id')::bigint;
  assert (v_res->>'total')::integer = 2 * v_monto, 'total deberia ser 2 x monto';

  select count(*) into n from public.reservas
   where id = v_id and espera_at is not null and por_confirmar_at is not null and telefono = 911112222;
  assert n = 1, 'deberia quedar por confirmar, con el telefono sin +56';
  select count(*) into n from public.reservas where id = v_id and espera_at is null;
  assert n = 0, 'NO deberia aparecer en agenda/hoy/informes';
  select count(*) into n from public.reserva_servicios where reserva_id = v_id;
  assert n = 2, 'deberia tener 2 servicios';
  select count(*) into n from public.fichas_riesgo where reserva_id = v_id;
  assert n = 2, 'deberia generar 2 fichas';

  -- ── Cupo: las por confirmar ocupan lugar ───────────────────────────────
  update public.horarios set cupo_web = public.cupo_ocupado(v_empresa, v_fecha, v_h) + 1 where id = v_h;
  v_cat := public.reserva_web_catalogo(v_empresa, v_fecha);
  assert (select (x->>'libres')::int from jsonb_array_elements(v_cat->'horarios') x where (x->>'id')::bigint = v_h) = 1,
    'deberia quedar 1 libre';
  begin
    perform public.reserva_web(v_empresa, jsonb_build_object(
      'nombre', 'OTRO', 'telefono', '933334444', 'fecha', v_fecha, 'horario_id', v_h, 'cantidad', 2));
    v_err := 'no fallo';
  exception when others then v_err := sqlerrm; end;
  assert v_err = 'en ese horario queda 1 lugar', 'deberia frenar por cupo, dijo: ' || v_err;

  -- ── Validaciones ───────────────────────────────────────────────────────
  begin
    perform public.reserva_web(v_empresa, jsonb_build_object(
      'nombre', 'X Y', 'telefono', '1234', 'fecha', v_fecha, 'horario_id', v_h, 'cantidad', 1));
    v_err := 'no fallo';
  exception when others then v_err := sqlerrm; end;
  assert v_err like '%9 dígitos%', 'telefono corto: ' || v_err;

  begin
    perform public.reserva_web(v_empresa, jsonb_build_object(
      'nombre', 'X Y', 'telefono', '911112222', 'fecha', v_fecha - 60, 'horario_id', v_h, 'cantidad', 1));
    v_err := 'no fallo';
  exception when others then v_err := sqlerrm; end;
  assert v_err like '%desde hoy%', 'fecha pasada: ' || v_err;

  -- Un horario de otra empresa no existe para esta
  begin
    perform public.reserva_web(v_empresa, jsonb_build_object(
      'nombre', 'X Y', 'telefono', '911112222', 'fecha', v_fecha, 'cantidad', 1,
      'horario_id', (select id from public.horarios where empresa_id <> v_empresa limit 1)));
    v_err := 'no fallo';
  exception when others then v_err := sqlerrm; end;
  assert v_err = 'elige un horario', 'horario ajeno: ' || v_err;

  -- Un descuento no lo elige el cliente
  if exists (select 1 from public.valores where empresa_id = v_empresa and descuento) then
    begin
      perform public.reserva_web(v_empresa, jsonb_build_object(
        'nombre', 'X Y', 'telefono', '911112222', 'fecha', v_fecha, 'horario_id', v_h, 'cantidad', 1,
        'servicios', jsonb_build_array(jsonb_build_object('cantidad', 1,
          'id', (select id from public.valores where empresa_id = v_empresa and descuento limit 1)))));
      v_err := 'no fallo';
    exception when others then v_err := sqlerrm; end;
    assert v_err = 'servicio inválido', 'descuento: ' || v_err;
  end if;

  -- ── Confirmar: entra a la agenda ───────────────────────────────────────
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select id from public.perfiles where es_superadmin limit 1))::text, true);
  perform public.reserva_confirmar(v_id);
  select count(*) into n from public.reservas where id = v_id and espera_at is null and por_confirmar_at is null;
  assert n = 1, 'confirmada deberia volver a la agenda';
  begin
    perform public.reserva_confirmar(v_id);
    v_err := 'no fallo';
  exception when others then v_err := sqlerrm; end;
  assert v_err like '%no está por confirmar%', 'confirmar dos veces: ' || v_err;

  raise notice 'reserva_web_test: OK';
end $$;

rollback;
