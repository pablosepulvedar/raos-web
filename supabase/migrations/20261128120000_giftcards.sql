-- Giftcards de la empresa: el Admin las genera, las manda por WhatsApp y las marca
-- canjeadas. Por ahora la tarjeta del menú solo aparece en parapenteandino (como el
-- test de porosidad en RAOS); la tabla ya es por empresa por si otra la pide.
-- El estado no se guarda: canjeada si tiene canjeada_at, vencida si pasó `vence`.

create table public.giftcards (
  id          bigint generated always as identity primary key,
  empresa_id  uuid not null default public.mi_empresa_id() references public.empresas(id) on delete cascade,
  codigo      text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  servicio    text not null check (btrim(servicio) <> ''),   -- "Vuelo biplaza", "1 vuelo + cámara"
  monto       int check (monto >= 0),                        -- opcional: el valor que cubre
  para        text,
  de          text,
  mensaje     text,
  vence       date not null,
  canjeada_at timestamptz,
  canje_nota  text,
  creada_at   timestamptz not null default now()
);
create index on public.giftcards (empresa_id, creada_at desc);

alter table public.giftcards enable row level security;
create policy solo_admin on public.giftcards for all to authenticated
  using (empresa_id = (select public.mi_empresa_id()) and (select public.puedo_administrar()))
  with check (empresa_id = (select public.mi_empresa_id()) and (select public.puedo_administrar()));
-- En producción una tabla nueva no trae permisos para authenticated (el RLS sigue filtrando)
grant select, insert, update, delete on public.giftcards to authenticated;
