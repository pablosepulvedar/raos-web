'use client'

// Libro de descensos del guía de rafting (NCh2991 5.3 i). Los del sistema salen solos
// de sus salidas (una salida = fecha + horario, con todos los tripulantes que llevó) en
// todas sus empresas; la duración, de la hora de inicio y término que se marca en Hoy.
// Los hechos con empresas que no usan Reservaps se anotan a mano.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { ROMANO } from '@/lib/rafting'
import Cargando from '@/components/Cargando'
import Volver from '@/components/Volver'
import Rango, { mesActual, type Periodo } from '../reporte/Rango'

type Descenso = {
  origen: 'interno' | 'externo'; ref: number | null; fecha: string; empresa: string
  horario: number | null; grado: number | null; tripulantes: number | null; nombres: string | null
  inicio: string | null; termino: string | null; minutos: number | null; rio: string | null; nota: string | null
}
type Form = { fecha: string; empresa: string; rio: string; grado: string; tripulantes: string; minutos: string; nota: string }

const hoyStr = () => new Date().toLocaleDateString('sv-SE')
const fmtDia = (f: string) =>
  new Date(f + 'T12:00').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const fmtH = (v: number) => `${String(v).padStart(4, '0').slice(0, 2)}:${String(v).padStart(4, '0').slice(2)}`
const enHoras = (min: number) => {
  const h = Math.floor(min / 60), m = min % 60
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`
}
const campo = 'w-full mt-1 border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-800 bg-white'
const etiqueta = 'text-xs text-gray-500 font-semibold'

export default function Descensos() {
  const sb = useRef(createClient()).current
  const [lista, setLista] = useState<Descenso[] | null>(null)
  const [periodo, setPeriodo] = useState<Periodo>(mesActual)
  const [form, setForm] = useState<Form | null>(null)
  const [editando, setEditando] = useState<number | null>(null)  // id del de fuera que se corrige
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cargar = async () => {
    const { data, error } = await sb.rpc('mis_descensos')
    if (error) setError(error.message)
    setLista((data as Descenso[]) ?? [])
  }
  useEffect(() => { cargar() }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  const enRango = useMemo(() => (lista ?? []).filter(d => d.fecha >= periodo.desde && d.fecha <= periodo.hasta), [lista, periodo])
  const suma = (ds: Descenso[]) => ({
    n: ds.length,
    trip: ds.reduce((s, d) => s + (d.tripulantes ?? 0), 0),
    min: ds.reduce((s, d) => s + (d.minutos ?? 0), 0),
  })
  const rango = suma(enRango), total = suma(lista ?? [])
  // Para el libro: cuántos descensos en cada grado, desde siempre
  const porGrado = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of lista ?? []) { const k = d.grado ? `Grado ${ROMANO[d.grado]}` : 'Sin grado'; m.set(k, (m.get(k) ?? 0) + 1) }
    return [...m].sort((a, b) => a[0].localeCompare(b[0]))
  }, [lista])

  const set = (k: keyof Form) => (v: string) => setForm(f => f && { ...f, [k]: v })
  const abrir = (d?: Descenso) => {
    setError(null)
    setEditando(d?.ref ?? null)
    setForm(d
      ? { fecha: d.fecha, empresa: d.empresa, rio: d.rio ?? '', grado: d.grado ? String(d.grado) : '', tripulantes: d.tripulantes != null ? String(d.tripulantes) : '', minutos: d.minutos ? String(d.minutos) : '', nota: d.nota ?? '' }
      : { fecha: hoyStr(), empresa: '', rio: '', grado: '3', tripulantes: '', minutos: '', nota: '' })
  }
  const guardar = async () => {
    if (!form) return
    if (!form.empresa.trim()) return setError('Falta la empresa')
    const min = form.minutos ? Number(form.minutos) : null
    if (min !== null && (min < 1 || min > 1440)) return setError('Los minutos van entre 1 y 1440')
    setGuardando(true)
    const datos = {
      fecha: form.fecha, empresa: form.empresa.trim(), rio: form.rio.trim() || null,
      grado: form.grado ? Number(form.grado) : null, tripulantes: form.tripulantes ? Number(form.tripulantes) : null,
      minutos: min, nota: form.nota.trim() || null,
    }
    const { error } = editando
      ? await sb.from('mis_descensos_fuera').update(datos).eq('id', editando)
      : await sb.from('mis_descensos_fuera').insert(datos)
    setGuardando(false)
    if (error) return setError('No se pudo guardar: ' + error.message)
    if (form.fecha < periodo.desde || form.fecha > periodo.hasta) setPeriodo(p => ({ desde: form.fecha < p.desde ? form.fecha : p.desde, hasta: form.fecha > p.hasta ? form.fecha : p.hasta }))
    setForm(null); setEditando(null); cargar()
  }
  const borrar = async () => {
    if (!editando || !confirm('¿Borrar este descenso?')) return
    const { error } = await sb.from('mis_descensos_fuera').delete().eq('id', editando)
    if (error) return setError(error.message)
    setForm(null); setEditando(null); cargar()
  }

  const formulario = form && (
    <div className="bg-white rounded-2xl shadow-sm p-4 flex flex-col gap-3">
      <p className="text-xs font-bold text-[#1a4a85] uppercase">{editando ? 'Corregir descenso' : 'Descenso con otra empresa'}</p>
      <div className="flex gap-3">
        <label className={etiqueta + ' flex-1'}>Fecha<input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={campo} /></label>
        <label className={etiqueta + ' flex-1'}>Empresa<input value={form.empresa} onChange={e => set('empresa')(e.target.value)} className={campo} /></label>
      </div>
      <label className={etiqueta}>Río y tramo<input value={form.rio} onChange={e => set('rio')(e.target.value)} placeholder="Maipo, tramo San Alfonso" className={campo} /></label>
      <div>
        <p className={etiqueta}>Grado</p>
        <div className="grid grid-cols-5 gap-1.5 mt-1">
          {[1, 2, 3, 4, 5].map(g => (
            <button key={g} type="button" onClick={() => set('grado')(String(g))}
              className={`py-2 rounded-lg text-sm font-bold ${form.grado === String(g) ? 'bg-[#1a4a85] text-white' : 'bg-[#eef4fb] text-[#0d2b5c]'}`}>{ROMANO[g]}</button>
          ))}
        </div>
      </div>
      <div className="flex gap-3">
        <label className={etiqueta + ' flex-1'}>Tripulantes<input inputMode="numeric" value={form.tripulantes} onChange={e => set('tripulantes')(e.target.value.replace(/\D/g, ''))} className={campo} /></label>
        <label className={etiqueta + ' flex-1'}>Minutos<input inputMode="numeric" value={form.minutos} onChange={e => set('minutos')(e.target.value.replace(/\D/g, ''))} className={campo} /></label>
      </div>
      <label className={etiqueta}>Observaciones<textarea rows={2} value={form.nota} onChange={e => set('nota')(e.target.value)} placeholder="Caudal, incidentes, rescates…" className={campo} /></label>
      <div className="flex gap-2">
        <button onClick={() => { setForm(null); setEditando(null) }} className="flex-1 bg-[#eef4fb] text-[#1a4a85] font-bold py-2.5 rounded-xl text-sm">Cerrar</button>
        {editando && <button onClick={borrar} className="bg-[#ffeef0] text-[#c0392b] font-bold py-2.5 px-4 rounded-xl text-sm">Borrar</button>}
        <button onClick={guardar} disabled={guardando} className="flex-1 bg-[#1a4a85] text-white font-bold py-2.5 rounded-xl text-sm disabled:opacity-50">{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </div>
  )

  return (
    <div className="flex-1" style={{ background: 'linear-gradient(160deg, #e8f2ff 0%, #d0e6ff 100%)' }}>
      <header style={{ background: 'linear-gradient(135deg, #0d2b5c 0%, #1a4a85 100%)' }} className="px-5 py-5 shadow-lg">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Volver href="/" />
          <div>
            <h1 className="text-white text-lg font-extrabold">Mi libro de descensos</h1>
            <p className="text-[#7aafd4] text-xs">Tus bajadas, de todas tus empresas (NCh2991)</p>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-5 py-5 flex flex-col gap-4">
        <Rango valor={periodo} onCambiar={setPeriodo} conAnios />
        <div className="bg-white rounded-2xl p-4 shadow-sm grid grid-cols-3 gap-2 text-center">
          {[['Descensos', rango.n], ['Tripulantes', rango.trip], ['En el río', rango.min ? enHoras(rango.min) : '—']].map(([t, v]) => (
            <div key={t as string}>
              <p className="text-[11px] text-gray-500 font-semibold uppercase tracking-wide">{t}</p>
              <p className="text-xl font-extrabold text-[#0d2b5c]">{v}</p>
            </div>
          ))}
        </div>
        {lista && lista.length > 0 && (
          <p className="text-xs text-[#2e6db4] -mt-2 px-1">
            Desde siempre: <b>{total.n} descensos</b> · <b>{total.trip} tripulantes</b>
            {porGrado.length > 0 && <> · {porGrado.map(([g, n]) => `${g}: ${n}`).join(' · ')}</>}
          </p>
        )}

        {error && <p className="bg-[#ffeef0] text-[#c0392b] text-sm rounded-xl px-4 py-2">{error}</p>}
        {formulario ?? (
          <button onClick={() => abrir()} className="bg-[#1a4a85] text-white font-bold py-3 rounded-2xl text-sm">+ Agregar un descenso con otra empresa</button>
        )}

        {lista === null && <Cargando />}
        {lista && !enRango.length && <p className="text-sm text-gray-500 text-center py-6">No hay descensos en estas fechas.</p>}
        {enRango.map((d, i) => (
          <button key={`${d.origen}-${d.ref ?? i}-${d.fecha}-${d.horario}`} disabled={d.origen === 'interno'} onClick={() => abrir(d)}
            className="bg-white rounded-2xl shadow-sm px-4 py-3 text-left disabled:cursor-default">
            <div className="flex items-center gap-2">
              <p className="flex-1 text-sm font-bold text-[#0d2b5c]">
                {fmtDia(d.fecha)}{d.horario != null && ` · ${fmtH(d.horario)}`}
                {d.origen === 'externo' && <span className="ml-2 text-[10px] font-bold text-[#b45309] bg-[#fde68a] rounded px-1.5 py-0.5">fuera</span>}
              </p>
              {d.grado && <span className="text-xs font-bold text-[#1a4a85] bg-[#eef4fb] rounded-lg px-2 py-1">Grado {ROMANO[d.grado]}</span>}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {d.empresa}{d.rio && ` · ${d.rio}`} · {d.tripulantes ?? '?'} {d.tripulantes === 1 ? 'tripulante' : 'tripulantes'}
              {d.inicio && ` · ${d.inicio.slice(0, 5)}–${d.termino?.slice(0, 5) ?? '…'}`}
              {d.minutos ? ` · ${enHoras(d.minutos)}` : ''}
            </p>
            {d.nombres && <p className="text-xs text-gray-400 mt-0.5 truncate">{d.nombres}</p>}
            {d.nota && <p className="text-xs text-gray-600 mt-0.5">{d.nota}</p>}
          </button>
        ))}
      </main>
    </div>
  )
}
