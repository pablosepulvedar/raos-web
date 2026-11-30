'use client'

// Lo anotado, mes a mes, agrupado por día. Se puede filtrar por cuenta (?cuenta=).
// Los abonos a deudas pagados desde una cuenta también mueven plata: salen acá, y se
// corrigen en Deudas.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Cargando from '@/components/Cargando'
import { Aviso, Pantalla, campo, clp, dia, type Cuenta, type Movimiento } from '../ui'

const supabase = createClient()

type Fila = { clave: string; fecha: string; monto: number; titulo: string; detalle: string; autor: string; href: string; tipo: Movimiento['tipo'] | 'abono' }
const COLOR = { gasto: '#d9534f', ingreso: '#24914c', transferencia: '#2e8fb4', abono: '#c2621a' }
const SIGNO = { gasto: '−', ingreso: '+', transferencia: '⇄', abono: '−' }

const mesDe = (d: Date) => d.toLocaleDateString('sv-SE').slice(0, 7)
const sumarMes = (m: string, n: number) => { const [a, b] = m.split('-').map(Number); return mesDe(new Date(a, b - 1 + n, 1)) }

export default function Movimientos() {
  const [mes, setMes] = useState(mesDe(new Date()))
  const [cuenta, setCuenta] = useState('')
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [nombres, setNombres] = useState<Record<string, string>>({})
  const [filas, setFilas] = useState<Fila[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Una vez: cuentas, quién es quién y la cuenta pedida por URL
  useEffect(() => {
    setCuenta(new URLSearchParams(location.search).get('cuenta') ?? '')
    supabase.from('caja_cuentas').select('*').order('orden').order('nombre').then(({ data }) => setCuentas((data ?? []) as Cuenta[]))
    supabase.from('caja_miembros').select('perfil_id').then(async ({ data }) => {
      const ids = (data ?? []).map(x => x.perfil_id)
      const { data: p } = await supabase.from('perfiles').select('id, nombre').in('id', ids)
      setNombres(Object.fromEntries((p ?? []).map(x => [x.id, (x.nombre ?? '?').split(' ')[0]])))
    })
  }, [])

  const cargar = useCallback(async () => {
    const desde = `${mes}-01`, hasta = `${sumarMes(mes, 1)}-01`
    let mq = supabase.from('caja_movimientos').select('*').gte('fecha', desde).lt('fecha', hasta)
    let aq = supabase.from('caja_deuda_abonos').select('id, fecha, monto, cuenta_id, comentario, autor, caja_deudas(nombre)')
      .gte('fecha', desde).lt('fecha', hasta).not('cuenta_id', 'is', null)
    if (cuenta) {
      mq = mq.or(`cuenta_id.eq.${cuenta},cuenta_destino_id.eq.${cuenta}`)
      aq = aq.eq('cuenta_id', cuenta)
    }
    const [m, a] = await Promise.all([mq, aq])
    if (m.error || a.error) return setError((m.error ?? a.error)!.message)
    setFilas([
      ...(m.data as Movimiento[]).map(x => ({ clave: `m${x.id}`, fecha: x.fecha, monto: Number(x.monto), tipo: x.tipo, autor: x.autor, href: `/movimiento?id=${x.id}`,
        titulo: x.tipo === 'transferencia' ? 'Transferencia' : x.categoria || (x.tipo === 'gasto' ? 'Gasto' : 'Ingreso'),
        detalle: x.comentario ?? '', cuenta_id: x.cuenta_id, destino: x.cuenta_destino_id }))
        .map(f => ({ ...f, detalle: [f.destino ? `${nombreCuenta(f.cuenta_id)} → ${nombreCuenta(f.destino)}` : nombreCuenta(f.cuenta_id), f.detalle].filter(Boolean).join(' · ') })),
      ...(a.data ?? []).map((x: any) => ({ clave: `a${x.id}`, fecha: x.fecha, monto: Number(x.monto), tipo: 'abono' as const, autor: x.autor, href: '/deudas',
        titulo: `Abono: ${x.caja_deudas?.nombre ?? 'deuda'}`, detalle: [nombreCuenta(x.cuenta_id), x.comentario].filter(Boolean).join(' · ') })),
    ].sort((x, y) => y.fecha.localeCompare(x.fecha) || y.clave.localeCompare(x.clave)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mes, cuenta, cuentas])
  useEffect(() => { cargar() }, [cargar])

  function nombreCuenta(id: number) { return cuentas.find(c => c.id === id)?.nombre ?? '…' }

  const gastos = (filas ?? []).filter(f => f.tipo === 'gasto' || f.tipo === 'abono').reduce((s, f) => s + f.monto, 0)
  const ingresos = (filas ?? []).filter(f => f.tipo === 'ingreso').reduce((s, f) => s + f.monto, 0)
  const dias = [...new Set((filas ?? []).map(f => f.fecha))]
  const titulo = new Date(`${mes}-15T12:00`).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })

  return (
    <Pantalla titulo="Movimientos" accion={
      <Link href={`/movimiento?tipo=gasto${cuenta ? `&cuenta=${cuenta}` : ''}`} aria-label="Anotar"
        className="w-10 h-10 rounded-full bg-[#c6ff3a] text-[#06513a] text-2xl font-bold flex items-center justify-center shadow">+</Link>
    }>
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => setMes(sumarMes(mes, -1))} className="w-11 h-11 rounded-xl bg-white border border-[#dde7e0] text-[#06513a] text-lg" aria-label="Mes anterior">‹</button>
        <p className="flex-1 text-center font-bold text-[#06513a] first-letter:uppercase">{titulo}</p>
        <button onClick={() => setMes(sumarMes(mes, 1))} className="w-11 h-11 rounded-xl bg-white border border-[#dde7e0] text-[#06513a] text-lg" aria-label="Mes siguiente">›</button>
      </div>
      <select className={`${campo} mb-4`} value={cuenta} onChange={e => setCuenta(e.target.value)}>
        <option value="">Todas las cuentas</option>
        {cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
      </select>

      {error && <Aviso>{error}</Aviso>}
      {!filas && !error && <Cargando />}

      {filas && (
        <>
          <div className="grid grid-cols-3 gap-2 mb-5 text-center">
            {[['Salió', gastos, '#d9534f'], ['Entró', ingresos, '#24914c'], ['Neto', ingresos - gastos, ingresos - gastos < 0 ? '#d9534f' : '#06513a']].map(([t, v, c]) => (
              <div key={t as string} className="bg-white rounded-xl border border-[#dde7e0] py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-[#5a6b61] font-semibold">{t}</p>
                <p className="font-extrabold" style={{ color: c as string }}>{clp(v as number)}</p>
              </div>
            ))}
          </div>

          {filas.length === 0 && <p className="text-center text-[#5a6b61] py-8">Nada anotado este mes.</p>}
          {dias.map(d => (
            <div key={d} className="mb-4">
              <p className="text-xs font-bold text-[#24914c] uppercase tracking-wider mb-1.5 capitalize">{dia(d)}</p>
              <div className="bg-white rounded-2xl border border-[#dde7e0] divide-y divide-[#eef2ef]">
                {filas.filter(f => f.fecha === d).map(f => (
                  <Link key={f.clave} href={f.href} className="flex items-center gap-3 px-4 py-3 hover:bg-[#f6fbf8]">
                    <span className="w-9 h-9 rounded-full text-white font-bold flex items-center justify-center shrink-0" style={{ background: COLOR[f.tipo] }}>{SIGNO[f.tipo]}</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#16241c] truncate">{f.titulo}</p>
                      <p className="text-xs text-[#5a6b61] truncate">{f.detalle}{nombres[f.autor] && <> · {nombres[f.autor]}</>}</p>
                    </div>
                    <span className="font-bold shrink-0" style={{ color: COLOR[f.tipo] }}>{f.tipo === 'transferencia' ? clp(f.monto) : `${SIGNO[f.tipo]}${clp(f.monto)}`}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </Pantalla>
  )
}
