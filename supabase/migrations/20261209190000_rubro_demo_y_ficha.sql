-- 1) La demo puede cambiar de rubro, para probar la app como la vería una empresa
--    de rafting, cabalgatas, etc. Solo la empresa demo y solo quien la administra
--    (las claves de la demo son públicas: no alcanza a ninguna otra empresa).
create function public.demo_cambiar_rubro(p_rubro text)
  returns void
  language plpgsql security definer set search_path = ''
  as $$
begin
  if not exists (select 1 from public.empresas where id = public.mi_empresa_id() and slug = 'demo') then
    raise exception 'solo en la empresa demo';
  end if;
  if not (public.puedo_administrar() or public.es_superadmin()) then
    raise exception 'sin permiso';
  end if;
  if not exists (select 1 from public.rubros where codigo = p_rubro) then
    raise exception 'rubro "%" no existe', p_rubro;
  end if;
  update public.empresas set rubro = p_rubro where slug = 'demo';
end $$;
revoke execute on function public.demo_cambiar_rubro(text) from public, anon;
grant execute on function public.demo_cambiar_rubro(text) to authenticated;

-- 2) La ficha pública necesita el rubro: el texto, las preguntas y los requisitos
--    cambian (rafting: NCh2991 pide saber nadar y edad mínima de 8 años).
--    Mismas funciones que en 20261031010511_ficha_grupal, con `rubro` al final.
drop function public.ficha_por_token(text);
create function public.ficha_por_token(p_token text)
  returns table (empresa text, registro_sernatur text, fecha date, horario integer, aceptada_at timestamptz,
                 nombre text, documento text, edad integer, nacionalidad text, salud jsonb,
                 emergencia_nombre text, emergencia_telefono text, tutor_nombre text, tutor_documento text,
                 nombre_fijo boolean, rubro text)
  language sql stable security definer set search_path = ''
  as $$
    select e.nombre, e.registro_sernatur, r.fecha, h.horario, f.aceptada_at,
           coalesce(case when not public.es_generico(p.nombre) then p.nombre end, f.nombre),
           f.documento, f.edad, f.nacionalidad, f.salud,
           f.emergencia_nombre, f.emergencia_telefono, f.tutor_nombre, f.tutor_documento,
           not public.es_generico(p.nombre), e.rubro
    from public.fichas_riesgo f
    join public.reservas r on r.id = f.reserva_id and r.borrada_at is null
    join public.empresas e on e.id = f.empresa_id
    left join public.horarios h on h.id = r.horario_id
    left join public.reservas_personas p on p.id = f.persona_id
    where f.token = p_token
  $$;
revoke execute on function public.ficha_por_token(text) from public;
grant execute on function public.ficha_por_token(text) to anon, authenticated;

drop function public.fichas_de_reserva(text);
create function public.fichas_de_reserva(p_token text)
  returns table (empresa text, registro_sernatur text, fecha date, horario integer, reserva text,
                 ficha_token text, nombre text, firmada boolean, generico boolean, rubro text)
  language sql stable security definer set search_path = ''
  as $$
    select e.nombre, e.registro_sernatur, r.fecha, h.horario, r.nombre,
           f.token, coalesce(case when not public.es_generico(p.nombre) then p.nombre end, f.nombre, p.nombre),
           f.aceptada_at is not null, public.es_generico(coalesce(p.nombre, f.nombre)), e.rubro
    from public.reservas r
    join public.empresas e on e.id = r.empresa_id
    left join public.horarios h on h.id = r.horario_id
    left join public.fichas_riesgo f on f.reserva_id = r.id
    left join public.reservas_personas p on p.id = f.persona_id
    where r.ficha_token = p_token and r.borrada_at is null
    order by f.id
  $$;
revoke execute on function public.fichas_de_reserva(text) from public;
grant execute on function public.fichas_de_reserva(text) to anon, authenticated;
