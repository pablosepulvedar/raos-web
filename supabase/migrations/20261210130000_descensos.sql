-- Rafting (NCh2991). Dos registros que pide la norma:
--  - 4.6.1 e) la empresa registra la hora de inicio y término de cada descenso, con los
--    clientes y guías: tabla `descensos`, una fila por salida (fecha + horario). Los
--    nombres ya están en reservas_personas (tripulante y su guía).
--  - 5.3 i) cada guía lleva un libro bitácora de sus descensos: `mis_descensos()` arma
--    los del sistema (de todas sus empresas) y `mis_descensos_fuera` guarda los que hizo
--    con empresas que no usan Reservaps.

create table public.descensos (
  id          bigint generated always as identity primary key,
  empresa_id  uuid   not null default public.mi_empresa_id() references public.empresas(id) on delete cascade,
  fecha       date   not null,
  horario_id  bigint references public.horarios(id) on delete set null,
  inicio      time,
  termino     time,
  creado_at   timestamptz not null default now(),
  unique nulls not distinct (empresa_id, fecha, horario_id)
);
alter table public.descensos enable row level security;
-- Cualquiera de la empresa: el guía marca la hora desde el río aunque no vea Reservas
create policy empresa on public.descensos for all to authenticated
  using (empresa_id = public.mi_empresa_id()) with check (empresa_id = public.mi_empresa_id());
grant select, insert, update, delete on public.descensos to authenticated;
create trigger anotar after insert or update or delete on public.descensos
  for each row execute function public.anotar_en_bitacora();

create table public.mis_descensos_fuera (
  id           bigint generated always as identity primary key,
  perfil_id    uuid   not null default auth.uid() references public.perfiles(id) on delete cascade,
  fecha        date   not null,
  empresa      text   not null check (btrim(empresa) <> ''),
  rio          text,                                   -- río y tramo
  grado        smallint check (grado between 1 and 5),
  tripulantes  int    check (tripulantes between 0 and 20),
  minutos      int    check (minutos between 1 and 1440),
  nota         text,
  creado_at    timestamptz not null default now()
);
alter table public.mis_descensos_fuera enable row level security;
create policy es_mio on public.mis_descensos_fuera for all to authenticated
  using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
grant select, insert, update, delete on public.mis_descensos_fuera to authenticated;

-- El libro del guía: un descenso = una salida (fecha + horario) de una empresa en la
-- que llevó al menos un tripulante. Cruza todas sus empresas, como mi_bitacora().
-- Excluye canceladas, por reagendar y fechas futuras.
create function public.mis_descensos()
  returns table (origen text, ref bigint, fecha date, empresa text, horario int, grado smallint,
                 tripulantes int, nombres text, inicio time, termino time, minutos int, rio text, nota text)
  language sql stable security definer set search_path = ''
  as $$
    select 'interno', null::bigint, r.fecha, e.nombre, h.horario, h.grado,
           count(*)::int, string_agg(rp.nombre, ', ' order by rp.id),
           d.inicio, d.termino,
           case when d.inicio is not null and d.termino > d.inicio
                then (extract(epoch from d.termino - d.inicio) / 60)::int end,
           null::text, null::text
      from public.reservas_personas rp
      join public.reservas r on r.id = rp.reserva_id
      join public.empresas e on e.id = rp.empresa_id
      left join public.horarios h on h.id = r.horario_id
      left join public.descensos d on d.empresa_id = r.empresa_id and d.fecha = r.fecha
                                  and d.horario_id is not distinct from r.horario_id
     where rp.perfil_id = auth.uid()
       and r.borrada_at is null and r.espera_at is null
       and r.fecha <= (now() at time zone 'America/Santiago')::date
     group by r.fecha, e.nombre, h.horario, h.grado, d.inicio, d.termino
    union all
    select 'externo', f.id, f.fecha, f.empresa, null, f.grado, f.tripulantes, null,
           null, null, f.minutos, f.rio, f.nota
      from public.mis_descensos_fuera f
     where f.perfil_id = auth.uid()
     order by 3 desc, 5 desc nulls last
  $$;
revoke execute on function public.mis_descensos() from public, anon;
grant execute on function public.mis_descensos() to authenticated;
