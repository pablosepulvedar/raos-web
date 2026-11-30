-- Finanzas personales de Pablo y Bárbara, servidas en cuentas.reservaps.cl.
--
-- Viven en la misma base que Reservaps pero NO son de ninguna empresa: no hay
-- empresa_id ni mi_empresa_id(). Las ve y las escribe solo quien está en
-- caja_miembros. Ni un rol de empresa ni el superadmin por serlo: ninguna
-- política mira es_superadmin() ni puedo_administrar().
--
-- Sin bitácora a propósito: anotar_en_bitacora() exige empresa_id, y la bitácora
-- la lee el Admin de cada empresa; esto no es de su incumbencia. El autor de cada
-- movimiento y abono queda en su propia fila.
--
-- Montos en pesos enteros (bigint), como el resto del sistema.

create table public.caja_miembros (
  perfil_id uuid primary key references auth.users(id) on delete cascade,
  creado_at timestamptz not null default now()
);

-- Definer: la usan las políticas de las mismas tablas (incluida caja_miembros),
-- y así no se pregunta por RLS a sí misma.
create function public.es_miembro_caja() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.caja_miembros where perfil_id = auth.uid()) $$;
revoke execute on function public.es_miembro_caja() from public, anon;
grant execute on function public.es_miembro_caja() to authenticated;

create table public.caja_cuentas (
  id            bigint generated always as identity primary key,
  nombre        text   not null unique check (btrim(nombre) <> ''),
  tipo          text   not null check (tipo in ('banco', 'efectivo', 'credito')),
  saldo_inicial bigint not null default 0,  -- en una de crédito, lo adeudado va negativo
  orden         int    not null default 0,
  activa        boolean not null default true,
  creada_at     timestamptz not null default now()
);

create table public.caja_movimientos (
  id                bigint generated always as identity primary key,
  fecha             date   not null default (now() at time zone 'America/Santiago')::date,
  tipo              text   not null check (tipo in ('gasto', 'ingreso', 'transferencia')),
  monto             bigint not null check (monto > 0),   -- siempre positivo: el tipo dice para dónde va
  cuenta_id         bigint not null references public.caja_cuentas(id),
  cuenta_destino_id bigint references public.caja_cuentas(id),
  categoria         text,
  comentario        text,
  autor             uuid   not null default auth.uid() references auth.users(id),
  creado_at         timestamptz not null default now(),
  -- Una transferencia sale de una cuenta y entra a otra distinta; un gasto o ingreso no tiene destino
  check ((tipo = 'transferencia') = (cuenta_destino_id is not null)),
  check (cuenta_destino_id <> cuenta_id)
);
create index on public.caja_movimientos (fecha desc);
create index on public.caja_movimientos (cuenta_id);
create index on public.caja_movimientos (cuenta_destino_id) where cuenta_destino_id is not null;

create table public.caja_deudas (
  id         bigint generated always as identity primary key,
  nombre     text   not null check (btrim(nombre) <> ''),  -- "Crédito auto", "Préstamo de mi mamá"
  acreedor   text,
  total      bigint not null check (total > 0),
  fecha      date   not null default (now() at time zone 'America/Santiago')::date,
  comentario text,
  creada_at  timestamptz not null default now()
);

create table public.caja_deuda_abonos (
  id         bigint generated always as identity primary key,
  deuda_id   bigint not null references public.caja_deudas(id) on delete cascade,
  fecha      date   not null default (now() at time zone 'America/Santiago')::date,
  monto      bigint not null check (monto > 0),
  -- De qué cuenta salió el abono. Si se indica, descuenta del saldo de esa cuenta
  -- (caja_saldos): no hay que anotar además un gasto, o se cuenta dos veces.
  cuenta_id  bigint references public.caja_cuentas(id),
  comentario text,
  autor      uuid   not null default auth.uid() references auth.users(id),
  creado_at  timestamptz not null default now()
);
create index on public.caja_deuda_abonos (deuda_id);

-- Lo que queda de cada deuda
create view public.caja_deudas_saldo with (security_invoker = true) as
  select d.*, coalesce(a.abonado, 0) as abonado, d.total - coalesce(a.abonado, 0) as saldo
    from public.caja_deudas d
    left join (select deuda_id, sum(monto) as abonado from public.caja_deuda_abonos group by deuda_id) a
      on a.deuda_id = d.id;

-- Saldo de cada cuenta: inicial + ingresos − gastos − lo que sale + lo que entra − abonos pagados desde ella
create view public.caja_saldos with (security_invoker = true) as
  select c.*, c.saldo_inicial + coalesce(sum(m.efecto), 0) as saldo
    from public.caja_cuentas c
    left join (
      select cuenta_id, case tipo when 'ingreso' then monto else -monto end as efecto from public.caja_movimientos
      union all
      select cuenta_destino_id, monto from public.caja_movimientos where tipo = 'transferencia'
      union all
      select cuenta_id, -monto from public.caja_deuda_abonos where cuenta_id is not null
    ) m on m.cuenta_id = c.id
   group by c.id;

-- RLS: miembro o nada. ensure_rls ya lo enciende al crear la tabla; va explícito igual.
alter table public.caja_miembros     enable row level security;
alter table public.caja_cuentas      enable row level security;
alter table public.caja_movimientos  enable row level security;
alter table public.caja_deudas       enable row level security;
alter table public.caja_deuda_abonos enable row level security;

-- La lista de miembros se lee, pero no se cambia desde la app (solo por migración)
create policy miembros on public.caja_miembros for select to authenticated
  using ((select public.es_miembro_caja()));

create policy miembros on public.caja_cuentas for all to authenticated
  using ((select public.es_miembro_caja())) with check ((select public.es_miembro_caja()));
create policy miembros on public.caja_deudas for all to authenticated
  using ((select public.es_miembro_caja())) with check ((select public.es_miembro_caja()));

-- Movimientos y abonos: cualquiera de los dos los corrige o borra, pero al crear
-- uno el autor es quien lo crea (y la columna autor no se puede cambiar después)
create policy miembros on public.caja_movimientos for all to authenticated
  using ((select public.es_miembro_caja()))
  with check ((select public.es_miembro_caja()) and autor = (select auth.uid()));
create policy miembros on public.caja_deuda_abonos for all to authenticated
  using ((select public.es_miembro_caja()))
  with check ((select public.es_miembro_caja()) and autor = (select auth.uid()));

-- OJO GRANTS: en producción una tabla nueva no trae permisos para authenticated, y en
-- local los trae todos. Se parte de cero en los dos para que valgan lo mismo (y para
-- que el permiso por columna de autor no lo tape uno de tabla completa).
revoke all on public.caja_miembros, public.caja_cuentas, public.caja_movimientos, public.caja_deudas,
              public.caja_deuda_abonos, public.caja_saldos, public.caja_deudas_saldo from authenticated;
grant select on public.caja_miembros to authenticated;
grant select, insert, update, delete on public.caja_cuentas, public.caja_deudas to authenticated;
grant select, insert, delete on public.caja_movimientos, public.caja_deuda_abonos to authenticated;
grant update (fecha, tipo, monto, cuenta_id, cuenta_destino_id, categoria, comentario) on public.caja_movimientos to authenticated;
grant update (deuda_id, fecha, monto, cuenta_id, comentario) on public.caja_deuda_abonos to authenticated;
grant select on public.caja_saldos, public.caja_deudas_saldo to authenticated;
revoke all on public.caja_miembros, public.caja_cuentas, public.caja_movimientos, public.caja_deudas,
              public.caja_deuda_abonos, public.caja_saldos, public.caja_deudas_saldo from anon;

-- Pablo y Bárbara. Se insertan por select: en una base local recién reiniciada
-- auth.users está vacía al correr las migraciones (el clon trae después la tabla
-- entera desde producción).
insert into public.caja_miembros (perfil_id)
  select id from auth.users
   where id in ('827f3614-d075-4a0d-ba92-5b6a8bfcf4bc',  -- Pablo
                '67630bd2-51ce-45ce-95fb-864777df8ede')  -- Bárbara (barbieyd77@gmail.com)
  on conflict do nothing;
