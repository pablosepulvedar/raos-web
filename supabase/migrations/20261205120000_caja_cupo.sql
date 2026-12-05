-- Cupo total de una tarjeta de crédito. Lo ocupado es el saldo negativo de la cuenta
-- (caja_saldos), así que lo disponible = cupo + saldo. Null en bancos y efectivo.
alter table public.caja_cuentas add column cupo bigint check (cupo >= 0);

-- La vista expandió c.* al crearse: hay que rehacerla para que traiga cupo
drop view public.caja_saldos;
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

revoke all on public.caja_saldos from authenticated, anon;
grant select on public.caja_saldos to authenticated;
