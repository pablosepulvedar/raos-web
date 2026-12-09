-- Grado del río de cada salida (rafting, NCh2991). Va en el horario: las balsas se arman
-- por horario, así que toda la salida sigue las mismas reglas. null = sin definir (se
-- trata como grado III). Cambia el cupo por balsa (4.6.2.2), las embarcaciones de
-- seguridad (4.6.3) y los requisitos del cliente (4.7): ver lib/rafting.ts.
alter table public.horarios add column grado smallint check (grado between 1 and 5);

-- La ficha necesita el grado de su salida. Mismas funciones que en
-- 20261209190000_rubro_demo_y_ficha, con `grado` al final.
drop function public.ficha_por_token(text);
create function public.ficha_por_token(p_token text)
  returns table (empresa text, registro_sernatur text, fecha date, horario integer, aceptada_at timestamptz,
                 nombre text, documento text, edad integer, nacionalidad text, salud jsonb,
                 emergencia_nombre text, emergencia_telefono text, tutor_nombre text, tutor_documento text,
                 nombre_fijo boolean, rubro text, grado smallint)
  language sql stable security definer set search_path = ''
  as $$
    select e.nombre, e.registro_sernatur, r.fecha, h.horario, f.aceptada_at,
           coalesce(case when not public.es_generico(p.nombre) then p.nombre end, f.nombre),
           f.documento, f.edad, f.nacionalidad, f.salud,
           f.emergencia_nombre, f.emergencia_telefono, f.tutor_nombre, f.tutor_documento,
           not public.es_generico(p.nombre), e.rubro, h.grado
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
                 ficha_token text, nombre text, firmada boolean, generico boolean, rubro text, grado smallint)
  language sql stable security definer set search_path = ''
  as $$
    select e.nombre, e.registro_sernatur, r.fecha, h.horario, r.nombre,
           f.token, coalesce(case when not public.es_generico(p.nombre) then p.nombre end, f.nombre, p.nombre),
           f.aceptada_at is not null, public.es_generico(coalesce(p.nombre, f.nombre)), e.rubro, h.grado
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
