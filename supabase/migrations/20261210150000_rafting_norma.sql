-- Lo que falta de NCh2991 (rafting) y, de paso, dos registros que sirven a cualquier
-- rubro de turismo aventura (D.S. 19): equipos con su mantención e incidentes/reclamos.

-- Salida: charla de seguridad (4.6.1 d) y embarcaciones de seguridad que van (4.6.3)
alter table public.descensos add column charla time;
alter table public.descensos add column seguridad jsonb not null default '[]';  -- [{tipo, perfil_id}]

-- Configuración de rafting de la empresa: tamaño de sus balsas (cambia el cupo de
-- grado III, 4.6.2.2) y lo que el cliente debe traer (4.6.1 c), que va en el WhatsApp.
create table public.config_rafting (
  empresa_id uuid primary key default public.mi_empresa_id() references public.empresas(id) on delete cascade,
  balsa      text not null default '14' check (balsa in ('14', '15-3', '15-4', '16')),
  ropa       text
);

-- Ficha técnica de cada programa (4.2.1): un servicio de Valores = un programa
create table public.fichas_tecnicas (
  valor_id     bigint primary key references public.valores(id) on delete cascade,
  empresa_id   uuid not null default public.mi_empresa_id() references public.empresas(id) on delete cascade,
  descripcion  text,
  lugar        text,                        -- posición geográfica: río y tramo
  temporada    text,
  duracion     text,                        -- de la actividad y del programa
  grado        smallint check (grado between 1 and 5),
  minimo       int check (minimo >= 0),
  maximo       int check (maximo >= 0),
  edad_minima  int check (edad_minima >= 0),
  clima        text,
  transporte   text,
  incluye      text,
  no_incluye   text,
  seguros      text,
  equipo       text,                        -- ropa y equipo sugerido
  actualizada  timestamptz not null default now()
);

-- Equipos y su mantención (NCh2991 4.4.3; sirve a todo rubro: velas, arneses, cascos...)
create table public.equipos (
  id          bigint generated always as identity primary key,
  empresa_id  uuid not null default public.mi_empresa_id() references public.empresas(id) on delete cascade,
  tipo        text not null check (btrim(tipo) <> ''),
  nombre      text,                         -- código o marca para distinguirlo
  talla       text,
  revision    date,                         -- última revisión
  estado      text not null default 'ok' check (estado in ('ok', 'revisar', 'baja')),
  nota        text,
  creado_at   timestamptz not null default now()
);

-- Incidentes, accidentes (4.2.4.3) y reclamos (4.2.6). Cualquiera de la empresa los
-- anota (el guía, desde el río); corregir o cerrar es del admin.
create table public.incidentes (
  id            bigint generated always as identity primary key,
  empresa_id    uuid not null default public.mi_empresa_id() references public.empresas(id) on delete cascade,
  fecha         date not null default (now() at time zone 'America/Santiago')::date,
  tipo          text not null check (tipo in ('incidente', 'accidente', 'reclamo')),
  descripcion   text not null check (btrim(descripcion) <> ''),
  involucrados  text,
  acciones      text,                       -- qué se hizo / respuesta al reclamo
  cerrado       boolean not null default false,
  autor         uuid default auth.uid() references auth.users(id) on delete set null,
  creado_at     timestamptz not null default now()
);

alter table public.config_rafting  enable row level security;
alter table public.fichas_tecnicas enable row level security;
alter table public.equipos         enable row level security;
alter table public.incidentes      enable row level security;

-- Leen todos los de la empresa; escribe quien la administra
create policy leer on public.config_rafting  for select to authenticated using (empresa_id = public.mi_empresa_id());
create policy admin on public.config_rafting  for all to authenticated
  using (empresa_id = public.mi_empresa_id() and public.puedo_administrar())
  with check (empresa_id = public.mi_empresa_id() and public.puedo_administrar());
create policy leer on public.fichas_tecnicas for select to authenticated using (empresa_id = public.mi_empresa_id());
create policy admin on public.fichas_tecnicas for all to authenticated
  using (empresa_id = public.mi_empresa_id() and public.puedo_administrar())
  with check (empresa_id = public.mi_empresa_id() and public.puedo_administrar());
create policy leer on public.equipos for select to authenticated using (empresa_id = public.mi_empresa_id());
create policy admin on public.equipos for all to authenticated
  using (empresa_id = public.mi_empresa_id() and public.puedo_administrar())
  with check (empresa_id = public.mi_empresa_id() and public.puedo_administrar());
create policy leer on public.incidentes for select to authenticated using (empresa_id = public.mi_empresa_id());
create policy anotar on public.incidentes for insert to authenticated
  with check (empresa_id = public.mi_empresa_id() and autor = auth.uid());
create policy admin on public.incidentes for update to authenticated
  using (empresa_id = public.mi_empresa_id() and public.puedo_administrar())
  with check (empresa_id = public.mi_empresa_id() and public.puedo_administrar());
create policy admin_borra on public.incidentes for delete to authenticated
  using (empresa_id = public.mi_empresa_id() and public.puedo_administrar());

grant select, insert, update, delete on public.config_rafting, public.fichas_tecnicas,
  public.equipos, public.incidentes to authenticated;

-- config_rafting y fichas_tecnicas no van a la bitácora: anotar_en_bitacora usa la
-- columna `id` y esas dos tienen otra clave (empresa y servicio).
create trigger anotar after insert or update or delete on public.equipos
  for each row execute function public.anotar_en_bitacora();
create trigger anotar after insert or update or delete on public.incidentes
  for each row execute function public.anotar_en_bitacora();
