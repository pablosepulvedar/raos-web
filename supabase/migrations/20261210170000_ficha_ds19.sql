-- Ficha de inscripción y aceptación de riesgo: lo que faltaba del D.S. 19/2018, art. 34, 2.2
--   b) actividad o programa, lugar y trayectoria, hora de llegada -> de la ficha técnica del
--      servicio de la reserva (fichas_tecnicas, 20261210150000)
--   f) nombre y cédula del guía responsable -> perfiles.rut (lo escribe el guía en Mi cuenta)
alter table public.perfiles add column rut text;

-- Programa de la reserva: el primer servicio con ficha técnica; si ninguno tiene, el primero
create function public.programa_de_reserva(p_reserva bigint)
  returns table (programa text, lugar text, duracion text)
  language sql stable security definer set search_path = ''
  as $$
    select v.servicio, ft.lugar, ft.duracion
    from public.reserva_servicios rs
    join public.valores v on v.id = rs.valor_id and v.pasajero and not v.descuento
    left join public.fichas_tecnicas ft on ft.valor_id = v.id
    where rs.reserva_id = p_reserva
    order by ft.valor_id is null, rs.id
    limit 1
  $$;
revoke execute on function public.programa_de_reserva(bigint) from public;
grant execute on function public.programa_de_reserva(bigint) to authenticated;

-- Mismas funciones que en 20261210120000_grado_rio, con programa, lugar y duración al final
drop function public.ficha_por_token(text);
create function public.ficha_por_token(p_token text)
  returns table (empresa text, registro_sernatur text, fecha date, horario integer, aceptada_at timestamptz,
                 nombre text, documento text, edad integer, nacionalidad text, salud jsonb,
                 emergencia_nombre text, emergencia_telefono text, tutor_nombre text, tutor_documento text,
                 nombre_fijo boolean, rubro text, grado smallint, programa text, lugar text, duracion text)
  language sql stable security definer set search_path = ''
  as $$
    select e.nombre, e.registro_sernatur, r.fecha, h.horario, f.aceptada_at,
           coalesce(case when not public.es_generico(p.nombre) then p.nombre end, f.nombre),
           f.documento, f.edad, f.nacionalidad, f.salud,
           f.emergencia_nombre, f.emergencia_telefono, f.tutor_nombre, f.tutor_documento,
           not public.es_generico(p.nombre), e.rubro, h.grado, pr.programa, pr.lugar, pr.duracion
    from public.fichas_riesgo f
    join public.reservas r on r.id = f.reserva_id and r.borrada_at is null
    join public.empresas e on e.id = f.empresa_id
    left join public.horarios h on h.id = r.horario_id
    left join public.reservas_personas p on p.id = f.persona_id
    left join lateral public.programa_de_reserva(r.id) pr on true
    where f.token = p_token
  $$;
revoke execute on function public.ficha_por_token(text) from public;
grant execute on function public.ficha_por_token(text) to anon, authenticated;

drop function public.fichas_de_reserva(text);
create function public.fichas_de_reserva(p_token text)
  returns table (empresa text, registro_sernatur text, fecha date, horario integer, reserva text,
                 ficha_token text, nombre text, firmada boolean, generico boolean, rubro text, grado smallint,
                 programa text, lugar text, duracion text)
  language sql stable security definer set search_path = ''
  as $$
    select e.nombre, e.registro_sernatur, r.fecha, h.horario, r.nombre,
           f.token, coalesce(case when not public.es_generico(p.nombre) then p.nombre end, f.nombre, p.nombre),
           f.aceptada_at is not null, public.es_generico(coalesce(p.nombre, f.nombre)), e.rubro, h.grado,
           pr.programa, pr.lugar, pr.duracion
    from public.reservas r
    join public.empresas e on e.id = r.empresa_id
    left join public.horarios h on h.id = r.horario_id
    left join public.fichas_riesgo f on f.reserva_id = r.id
    left join public.reservas_personas p on p.id = f.persona_id
    left join lateral public.programa_de_reserva(r.id) pr on true
    where r.ficha_token = p_token and r.borrada_at is null
    order by f.id
  $$;
revoke execute on function public.fichas_de_reserva(text) from public;
grant execute on function public.fichas_de_reserva(text) to anon, authenticated;
