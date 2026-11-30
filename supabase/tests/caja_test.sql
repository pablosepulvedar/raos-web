-- Prueba: finanzas personales (caja_*). Solo los miembros ven y escriben; ni un
-- usuario de otra empresa, ni un piloto, ni un superadmin que no sea miembro.
-- Uso: docker exec -i supabase_db_raos-web psql -U postgres -t -A < supabase/tests/caja_test.sql
begin;
create temp table res (n int, prueba text, esperado text, obtenido text);
grant all on res to authenticated, anon;
do $p$
declare
  pablo   uuid := '827f3614-d075-4a0d-ba92-5b6a8bfcf4bc';
  barbara uuid := '67630bd2-51ce-45ce-95fb-864777df8ede';
  admin_demo uuid; piloto uuid; a bigint; b bigint; d bigint; mov bigint; v text;
begin
  select id into admin_demo from auth.users where email = 'demo1@demo.cl';
  select id into piloto     from auth.users where email = 'demo3@demo.cl';
  -- En el clon local la tabla llega vacía (la migración corre antes que los usuarios)
  insert into public.caja_miembros (perfil_id) values (pablo), (barbara) on conflict do nothing;

  perform set_config('role', 'authenticated', true);

  -- Pablo crea dos cuentas
  perform set_config('request.jwt.claims', json_build_object('sub', pablo)::text, true);
  insert into public.caja_cuentas (nombre, tipo, saldo_inicial) values ('Test banco', 'banco', 100000) returning id into a;
  insert into public.caja_cuentas (nombre, tipo) values ('Test efectivo', 'efectivo') returning id into b;
  insert into res values (1, 'Miembro crea cuentas', 'ok', 'ok');

  -- Bárbara las ve y anota movimientos; el autor queda a su nombre
  perform set_config('request.jwt.claims', json_build_object('sub', barbara)::text, true);
  select count(*)::text into v from public.caja_cuentas where id in (a, b);
  insert into res values (2, 'El otro miembro ve las cuentas', '2', v);
  insert into public.caja_movimientos (tipo, monto, cuenta_id, categoria) values ('gasto', 20000, a, 'Super') returning id into mov;
  insert into public.caja_movimientos (tipo, monto, cuenta_id, cuenta_destino_id) values ('transferencia', 30000, a, b);
  select (autor = barbara)::text into v from public.caja_movimientos where id = mov;
  insert into res values (3, 'Autor = quien lo anota', 'true', v);

  begin
    insert into public.caja_movimientos (tipo, monto, cuenta_id, autor) values ('gasto', 1, a, pablo);
    insert into res values (4, 'No anota a nombre de otro', 'rechazado', 'lo anoto');
  exception when others then insert into res values (4, 'No anota a nombre de otro', 'rechazado', 'rechazado'); end;
  begin
    update public.caja_movimientos set autor = pablo where id = mov;
    insert into res values (5, 'No cambia el autor', 'rechazado', 'lo cambio');
  exception when others then insert into res values (5, 'No cambia el autor', 'rechazado', 'rechazado'); end;
  update public.caja_movimientos set comentario = 'corregido' where id = mov;
  select comentario into v from public.caja_movimientos where id = mov;
  insert into res values (6, 'Corrige un movimiento', 'corregido', v);
  begin
    insert into public.caja_movimientos (tipo, monto, cuenta_id) values ('transferencia', 1, a);
    insert into res values (7, 'Transferencia sin destino', 'rechazada', 'la acepto');
  exception when check_violation then insert into res values (7, 'Transferencia sin destino', 'rechazada', 'rechazada'); end;

  -- Deuda con un abono pagado desde el banco
  insert into public.caja_deudas (nombre, total) values ('Test deuda', 50000) returning id into d;
  insert into public.caja_deuda_abonos (deuda_id, monto, cuenta_id) values (d, 10000, a);
  select saldo::text into v from public.caja_deudas_saldo where id = d;
  insert into res values (8, 'Saldo de la deuda', '40000', v);
  -- banco: 100000 - 20000 gasto - 30000 transferido - 10000 abono; efectivo: + 30000
  select string_agg(saldo::text, ',' order by id) into v from public.caja_saldos where id in (a, b);
  insert into res values (9, 'Saldos de las cuentas', '40000,30000', v);

  begin
    insert into public.caja_miembros (perfil_id) values (admin_demo);
    insert into res values (10, 'Miembro no agrega miembros', 'rechazado', 'lo agrego');
  exception when others then insert into res values (10, 'Miembro no agrega miembros', 'rechazado', 'rechazado'); end;

  -- Usuario de otra empresa (Admin de demo): nada
  perform set_config('request.headers', '{"x-empresa":"demo"}', true);
  perform set_config('request.jwt.claims', json_build_object('sub', admin_demo)::text, true);
  select (select count(*) from public.caja_cuentas) || ',' || (select count(*) from public.caja_movimientos) || ',' ||
         (select count(*) from public.caja_deudas) || ',' || (select count(*) from public.caja_deuda_abonos) || ',' ||
         (select count(*) from public.caja_miembros) || ',' || (select count(*) from public.caja_saldos) into v;
  insert into res values (11, 'Admin de otra empresa no ve nada', '0,0,0,0,0,0', v);
  begin
    insert into public.caja_cuentas (nombre, tipo) values ('Intrusa', 'banco');
    insert into res values (12, 'Admin de otra empresa no escribe', 'rechazado', 'escribio');
  exception when others then insert into res values (12, 'Admin de otra empresa no escribe', 'rechazado', 'rechazado'); end;
  update public.caja_cuentas set nombre = 'tocada' where id = a;
  delete from public.caja_movimientos where id = mov;

  -- Un piloto: nada
  perform set_config('request.jwt.claims', json_build_object('sub', piloto)::text, true);
  select (select count(*) from public.caja_cuentas) || ',' || (select count(*) from public.caja_movimientos) into v;
  insert into res values (13, 'Piloto no ve nada', '0,0', v);

  -- Superadmin que no es miembro: tampoco
  perform set_config('role', 'postgres', true);
  update public.perfiles set es_superadmin = true where id = admin_demo;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', admin_demo)::text, true);
  select (select count(*) from public.caja_cuentas) || ',' || (select count(*) from public.caja_movimientos) into v;
  insert into res values (14, 'Superadmin no miembro no ve nada', '0,0', v);

  -- Lo que intentó el de otra empresa no tocó nada
  perform set_config('request.jwt.claims', json_build_object('sub', pablo)::text, true);
  select (select nombre from public.caja_cuentas where id = a) || ',' || (select count(*) from public.caja_movimientos where id = mov) into v;
  insert into res values (15, 'Lo ajeno no se pudo cambiar ni borrar', 'Test banco,1', v);

  -- Sin sesión
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '', true);
  begin
    perform count(*) from public.caja_cuentas;
    insert into res values (16, 'Anon no lee', 'sin permiso', 'leyo');
  exception when insufficient_privilege then insert into res values (16, 'Anon no lee', 'sin permiso', 'sin permiso'); end;
end $p$;
select n, case when esperado = obtenido then 'OK  ' else 'FALLA' end, prueba, 'esperado=' || esperado, 'obtenido=' || coalesce(obtenido, '(null)')
  from res order by n;
rollback;
