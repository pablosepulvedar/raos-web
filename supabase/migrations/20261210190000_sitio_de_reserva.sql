-- El lugar de la ficha (D.S. 19 art. 34, 2.2 b) sale del SITIO, no del programa: el mismo
-- programa se vende en otras regiones. Varios > Sitios pasa a ser el mantenedor de lugares,
-- con su ubicación (región, provincia, comuna: 2.1 b) y el trayecto.
alter table public.sitios add column region text;
alter table public.sitios add column provincia text;
alter table public.sitios add column comuna text;
alter table public.sitios add column trayecto text;

-- Dónde se hace cada reserva. null = el sitio del día (dias_de_vuelo) o el de siempre.
alter table public.reservas add column sitio_id bigint references public.sitios(id) on delete set null;

-- Programa (de la ficha técnica) y lugar (del sitio) de una reserva
create or replace function public.programa_de_reserva(p_reserva bigint)
  returns table (programa text, lugar text, duracion text)
  language sql stable security definer set search_path = ''
  as $$
    select pr.servicio,
           coalesce(
             nullif(concat_ws(' — ', s.nombre, nullif(btrim(s.trayecto), ''))
               || coalesce(' (' || nullif(concat_ws(', ', nullif(btrim(s.comuna), ''), nullif(btrim(s.provincia), ''), s.region), '') || ')', ''), ''),
             pr.lugar),
           pr.duracion
    from public.reservas r
    left join lateral (
      select v.servicio, ft.lugar, ft.duracion
      from public.reserva_servicios rs
      join public.valores v on v.id = rs.valor_id and v.pasajero and not v.descuento
      left join public.fichas_tecnicas ft on ft.valor_id = v.id
      where rs.reserva_id = r.id
      order by ft.valor_id is null, rs.id
      limit 1
    ) pr on true
    left join public.sitios s on s.empresa_id = r.empresa_id and s.id = coalesce(
      r.sitio_id,
      (select d.sitio_id from public.dias_de_vuelo d where d.empresa_id = r.empresa_id and d.fecha = r.fecha),
      (select x.id from public.sitios x where x.empresa_id = r.empresa_id and x.predeterminado))
    where r.id = p_reserva
  $$;
