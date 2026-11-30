'use client'

// Reportes de las finanzas personales, por mes:
//  - cuánto se ahorró y a qué ritmo va el gasto (proyección a fin de mes)
//  - en qué se va la plata, comparado con el promedio de los 3 meses anteriores
//  - los últimos 6 meses: entró contra salió, con su tabla
//  - quién anotó cuánto gasto, y los gastos más grandes
// Gasto = movimientos de tipo gasto + abonos a deudas pagados desde una cuenta (igual
// que en Movimientos). Las transferencias no son gasto: la plata sigue en casa.
// Colores validados para daltonismo (skill dataviz): entró/salió azul-naranjo y
// las dos personas verde-morado. Cada cifra va escrita, el color no es el único dato.
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Cargando from '@/components/Cargando'
import { Aviso, Pantalla, caja, clp } from '../ui'

const supabase = createClient()
const ENTRO = '#2e8fb4', SALIO = '#c2621a'
const PERSONAS = ['#24914c', '#8a5cc2'] // en orden alfabético del nombre: el color sigue a la persona

type Gasto = { fecha: string; monto: number; categoria: string; autor: string; comentario: string | null }
type Datos = { gastos: Gasto[]; ingresos: { fecha: string; monto: number }[]; personas: { id: string; nombre: string }[] }

const mesDe = (d: Date) => d.toLocaleDateString('sv-SE').slice(0, 7)
const sumarMes = (m: string, n: number) => { const [a, b] = m.split('-').map(Number); return mesDe(new Date(a, b - 1 + n, 1)) }
const nombreMes = (m: string, largo = false) => new Date(`${m}-15T12:00`).toLocaleDateString('es-CL', largo ? { month: 'long', year: 'numeric' } : { month: 'short' }).replace('.', '')
const pct = (a: number, b: number) => (b ? Math.round(a / b * 100) : 0)
const suma = <T extends { monto: number }>(xs: T[]) => xs.reduce((s, x) => s + x.monto, 0)
const titulo = 'text-xs font-bold text-[#24914c] uppercase tracking-wider mt-7 mb-3'

export default function Reportes() {
  const [mes, setMes] = useState(mesDe(new Date()))
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    (async () => {
      const desde = `${sumarMes(mes, -5)}-01`, hasta = `${sumarMes(mes, 1)}-01`
      const [m, a, mi] = await Promise.all([
        supabase.from('caja_movimientos').select('fecha, tipo, monto, categoria, autor, comentario').neq('tipo', 'transferencia').gte('fecha', desde).lt('fecha', hasta),
        supabase.from('caja_deuda_abonos').select('fecha, monto, autor, comentario, caja_deudas(nombre)').not('cuenta_id', 'is', null).gte('fecha', desde).lt('fecha', hasta),
        supabase.from('caja_miembros').select('perfil_id'),
      ])
      const err = m.error ?? a.error ?? mi.error
      if (err) return setError(err.message)
      const { data: p } = await supabase.from('perfiles').select('id, nombre').in('id', (mi.data ?? []).map(x => x.perfil_id))
      setDatos({
        gastos: [
          ...(m.data ?? []).filter(x => x.tipo === 'gasto').map(x => ({ fecha: x.fecha, monto: Number(x.monto), categoria: x.categoria || 'Sin categoría', autor: x.autor, comentario: x.comentario })),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ...(a.data ?? []).map((x: any) => ({ fecha: x.fecha, monto: Number(x.monto), categoria: 'Abono a deudas', autor: x.autor, comentario: x.caja_deudas?.nombre ?? x.comentario })),
        ],
        ingresos: (m.data ?? []).filter(x => x.tipo === 'ingreso').map(x => ({ fecha: x.fecha, monto: Number(x.monto) })),
        personas: (p ?? []).map(x => ({ id: x.id, nombre: (x.nombre ?? '?').split(' ')[0] })).sort((x, y) => x.nombre.localeCompare(y.nombre)),
      })
    })()
  }, [mes])

  return (
    <Pantalla titulo="Reportes">
      <div className="flex items-center gap-2 mb-2">
        <button onClick={() => setMes(sumarMes(mes, -1))} className="w-11 h-11 rounded-xl bg-white border border-[#dde7e0] text-[#06513a] text-lg" aria-label="Mes anterior">‹</button>
        <p className="flex-1 text-center font-bold text-[#06513a] first-letter:uppercase">{nombreMes(mes, true)}</p>
        <button onClick={() => setMes(sumarMes(mes, 1))} className="w-11 h-11 rounded-xl bg-white border border-[#dde7e0] text-[#06513a] text-lg" aria-label="Mes siguiente">›</button>
      </div>
      {error && <Aviso>{error}</Aviso>}
      {!datos && !error && <Cargando />}
      {datos && <Informe mes={mes} {...datos} />}
    </Pantalla>
  )
}

function Informe({ mes, gastos, ingresos, personas }: { mes: string } & Datos) {
  const delMes = <T extends { fecha: string }>(xs: T[], m: string) => xs.filter(x => x.fecha.startsWith(m))
  const g = delMes(gastos, mes), i = delMes(ingresos, mes)
  const salio = suma(g), entro = suma(i), ahorro = entro - salio

  // Ritmo: en el mes en curso, cuánto va por día y a cuánto llegaría
  const esActual = mes === mesDe(new Date())
  const diasMes = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate()
  const diasCorridos = esActual ? new Date().getDate() : diasMes
  const porDia = Math.round(salio / diasCorridos)

  // Por categoría, contra el promedio de los 3 meses anteriores
  const previos = [1, 2, 3].map(n => sumarMes(mes, -n))
  const cats = [...new Set(g.map(x => x.categoria))].map(c => {
    const total = suma(g.filter(x => x.categoria === c))
    const antes = suma(gastos.filter(x => x.categoria === c && previos.some(p => x.fecha.startsWith(p)))) / 3
    return { c, total, antes }
  }).sort((a, b) => b.total - a.total)
  const maxCat = Math.max(1, ...cats.map(c => c.total))

  // Últimos 6 meses
  const meses = [5, 4, 3, 2, 1, 0].map(n => sumarMes(mes, -n)).map(m => ({ m, entro: suma(delMes(ingresos, m)), salio: suma(delMes(gastos, m)) }))
  const maxMes = Math.max(1, ...meses.flatMap(x => [x.entro, x.salio]))

  // Quién
  const porPersona = personas.map((p, n) => ({ ...p, color: PERSONAS[n % PERSONAS.length], total: suma(g.filter(x => x.autor === p.id)) }))
  const grandes = [...g].sort((a, b) => b.monto - a.monto).slice(0, 5)

  if (!g.length && !i.length) return <p className="text-center text-[#5a6b61] py-10">Nada anotado en este mes.</p>

  return (
    <>
      {/* Lo principal en cifras */}
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div className={`${caja} col-span-2 text-center`}>
          <p className="text-xs uppercase tracking-wider text-[#5a6b61] font-semibold">{ahorro >= 0 ? 'Ahorro del mes' : 'Se gastó más de lo que entró'}</p>
          <p className={`text-3xl font-extrabold ${ahorro >= 0 ? 'text-[#06513a]' : 'text-[#c2621a]'}`}>{clp(ahorro)}</p>
          {entro > 0 && <p className="text-sm text-[#5a6b61]">{pct(ahorro, entro)}% de lo que entró {ahorro >= 0 && pct(ahorro, entro) >= 20 ? '· buen ritmo 👏' : ''}</p>}
        </div>
        <div className={caja}>
          <p className="text-xs uppercase tracking-wider text-[#5a6b61] font-semibold">Gasto por día</p>
          <p className="text-xl font-extrabold text-[#16241c]">{clp(porDia)}</p>
          <p className="text-xs text-[#5a6b61]">en {diasCorridos} {diasCorridos === 1 ? 'día' : 'días'}</p>
        </div>
        <div className={caja}>
          <p className="text-xs uppercase tracking-wider text-[#5a6b61] font-semibold">{esActual ? 'A fin de mes' : 'Gasto total'}</p>
          <p className="text-xl font-extrabold text-[#16241c]">{clp(esActual ? porDia * diasMes : salio)}</p>
          <p className="text-xs text-[#5a6b61]">{esActual ? 'si sigue este ritmo' : `entró ${clp(entro)}`}</p>
        </div>
      </div>

      {cats.length > 0 && (
        <>
          <p className={titulo}>En qué se va</p>
          <div className={`${caja} space-y-3`}>
            {cats.map(({ c, total, antes }) => {
              const cambio = antes ? Math.round((total - antes) / antes * 100) : null
              return (
                <div key={c} title={`${c}: ${clp(total)} (${pct(total, salio)}% del gasto). Promedio de los 3 meses anteriores: ${clp(Math.round(antes))}`}>
                  <div className="flex items-baseline gap-2 text-sm">
                    <span className="font-semibold text-[#16241c] flex-1 truncate">{c}</span>
                    {cambio !== null && Math.abs(cambio) >= 10 && (
                      <span className="text-xs text-[#5a6b61]">{cambio > 0 ? '▲' : '▼'} {Math.abs(cambio)}% vs promedio</span>
                    )}
                    <span className="font-bold text-[#16241c]">{clp(total)}</span>
                    <span className="text-xs text-[#5a6b61] w-9 text-right">{pct(total, salio)}%</span>
                  </div>
                  <div className="h-2.5 mt-1 bg-[#f1f4f2] rounded">
                    <div className="h-full rounded" style={{ width: `${total / maxCat * 100}%`, background: SALIO }} />
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      <p className={titulo}>Últimos 6 meses</p>
      <div className={caja}>
        <div className="flex gap-4 text-xs text-[#5a6b61] mb-3">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: ENTRO }} />Entró</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: SALIO }} />Salió</span>
        </div>
        <div className="flex items-end gap-2 h-36 border-b border-[#dde7e0]">
          {meses.map(x => (
            <div key={x.m} className="flex-1 flex items-end justify-center gap-[2px] h-full">
              {[['Entró', x.entro, ENTRO], ['Salió', x.salio, SALIO]].map(([t, v, c]) => (
                <div key={t as string} title={`${nombreMes(x.m, true)} · ${t}: ${clp(v as number)}`}
                  className="w-1/3 max-w-5 rounded-t hover:opacity-80" style={{ height: `${(v as number) / maxMes * 100}%`, background: c as string, minHeight: (v as number) ? 2 : 0 }} />
              ))}
            </div>
          ))}
        </div>
        <div className="flex gap-2 mt-1">
          {meses.map(x => <span key={x.m} className={`flex-1 text-center text-xs capitalize ${x.m === mes ? 'font-bold text-[#06513a]' : 'text-[#5a6b61]'}`}>{nombreMes(x.m)}</span>)}
        </div>
        {/* La tabla: los mismos datos, para leerlos exactos */}
        <table className="w-full text-sm mt-4">
          <thead><tr className="text-xs text-[#5a6b61] text-right"><th className="text-left font-semibold">Mes</th><th className="font-semibold">Entró</th><th className="font-semibold">Salió</th><th className="font-semibold">Ahorro</th></tr></thead>
          <tbody>
            {[...meses].reverse().map(x => (
              <tr key={x.m} className={`text-right border-t border-[#f1f4f2] ${x.m === mes ? 'font-bold' : ''}`}>
                <td className="text-left capitalize py-1">{nombreMes(x.m)}</td>
                <td>{clp(x.entro)}</td><td>{clp(x.salio)}</td>
                <td className={x.entro - x.salio < 0 ? 'text-[#c2621a]' : 'text-[#06513a]'}>{clp(x.entro - x.salio)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {salio > 0 && porPersona.length > 1 && (
        <>
          <p className={titulo}>Quién anotó los gastos</p>
          <div className={caja}>
            <div className="flex h-4 rounded overflow-hidden gap-[2px]">
              {porPersona.filter(p => p.total).map(p => (
                <div key={p.id} title={`${p.nombre}: ${clp(p.total)}`} style={{ width: `${p.total / salio * 100}%`, background: p.color }} />
              ))}
            </div>
            <div className="flex justify-between mt-3 text-sm">
              {porPersona.map(p => (
                <span key={p.id} className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm" style={{ background: p.color }} />
                  <span className="text-[#16241c] font-semibold">{p.nombre}</span>
                  <span className="text-[#5a6b61]">{clp(p.total)} · {pct(p.total, salio)}%</span>
                </span>
              ))}
            </div>
          </div>
        </>
      )}

      {grandes.length > 0 && (
        <>
          <p className={titulo}>Los gastos más grandes</p>
          <div className={`${caja} divide-y divide-[#eef2ef] py-1`}>
            {grandes.map((x, n) => (
              <div key={n} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="w-6 text-center font-bold text-[#5a6b61]">{n + 1}</span>
                <span className="flex-1 min-w-0 truncate"><b className="text-[#16241c]">{x.categoria}</b>{x.comentario && <span className="text-[#5a6b61]"> · {x.comentario}</span>}</span>
                <span className="font-bold text-[#16241c]">{clp(x.monto)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}
