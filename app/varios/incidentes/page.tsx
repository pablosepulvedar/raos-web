'use client'

// Incidentes, accidentes (NCh2991 4.2.4.3: archivo actualizado) y reclamos (4.2.6: registro
// de los reclamos orales y escritos, con su fecha). Cualquiera de la empresa los anota
// (?nuevo=1 abre el formulario, lo usa el botón de Hoy); corregir y cerrar es del admin.
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Volver from '@/components/Volver'
import Cargando from '@/components/Cargando'

const sb = createClient()
type Tipo = 'incidente' | 'accidente' | 'reclamo'
type Registro = {
  id: number; fecha: string; tipo: Tipo; descripcion: string; involucrados: string | null
  acciones: string | null; cerrado: boolean; autor: string | null; creado_at: string
}
const TIPOS: Record<Tipo, { texto: string; color: string; ayuda: string }> = {
  incidente: { texto: 'Incidente', color: '#c2621a', ayuda: 'Algo que pudo terminar mal: una caída al agua, un volcamiento sin heridos, equipo que falló.' },
  accidente: { texto: 'Accidente', color: '#d9534f', ayuda: 'Alguien resultó herido o hubo que atenderlo.' },
  reclamo: { texto: 'Reclamo', color: '#2e6db4', ayuda: 'Un cliente reclamó, de palabra o por escrito.' },
}
const campo = 'w-full border border-[#b0cce8] rounded-lg p-2.5 text-sm bg-white'
const hoy = () => new Date().toLocaleDateString('sv-SE')
const fmt = (f: string) => new Date(f + 'T12:00').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export default function Incidentes() {
  const [lista, setLista] = useState<Registro[] | null>(null)
  const [nombres, setNombres] = useState<Record<string, string>>({})
  const [form, setForm] = useState<Partial<Registro> | null>(null)
  const [filtro, setFiltro] = useState<Tipo | 'abiertos' | ''>('')
  const [error, setError] = useState<string | null>(null)

  const cargar = async () => {
    const { data } = await sb.from('incidentes').select('*').order('fecha', { ascending: false }).order('id', { ascending: false })
    const l = (data ?? []) as Registro[]
    setLista(l)
    const ids = [...new Set(l.map(x => x.autor).filter(Boolean))] as string[]
    if (ids.length) {
      const { data: p } = await sb.from('perfiles').select('id, nombre').in('id', ids)
      setNombres(Object.fromEntries((p ?? []).map(x => [x.id, x.nombre])))
    }
  }
  useEffect(() => {
    if (new URLSearchParams(location.search).has('nuevo')) setForm({ tipo: 'incidente', fecha: hoy() })
    cargar()
  }, [])

  const guardar = async () => {
    if (!form?.descripcion?.trim()) return setError('Cuenta qué pasó')
    const datos = { fecha: form.fecha || hoy(), tipo: form.tipo ?? 'incidente', descripcion: form.descripcion.trim(),
      involucrados: form.involucrados?.trim() || null, acciones: form.acciones?.trim() || null, cerrado: !!form.cerrado }
    let error
    if (form.id) {
      const r = await sb.from('incidentes').update(datos).eq('id', form.id).select('id')
      error = r.error ?? (r.data?.length ? null : { message: 'row-level' })
    }
    else {
      const { data: u } = await sb.auth.getUser()
      ;({ error } = await sb.from('incidentes').insert({ ...datos, autor: u.user?.id }))
    }
    if (error) return setError(error.message.includes('row-level') ? 'Solo el admin puede corregir o cerrar un registro.' : error.message)
    setForm(null); setError(null); cargar()
  }
  const borrar = async () => {
    if (!form?.id || !confirm('¿Borrar este registro? La norma pide mantener el archivo: mejor ciérralo.')) return
    const r = await sb.from('incidentes').delete().eq('id', form.id).select('id')
    const error = r.error ?? (r.data?.length ? null : { message: 'row-level' })
    if (error) return setError(error.message.includes('row-level') ? 'Solo el admin puede borrar.' : error.message)
    setForm(null); cargar()
  }

  const visibles = (lista ?? []).filter(x => !filtro || (filtro === 'abiertos' ? !x.cerrado : x.tipo === filtro))
  const tipo = (form?.tipo ?? 'incidente') as Tipo

  const formulario = form && (
    <div className="bg-white border-2 border-[#2e6db4]/40 rounded-xl p-4 flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-1.5">
        {(Object.keys(TIPOS) as Tipo[]).map(t => (
          <button key={t} onClick={() => setForm({ ...form, tipo: t })} className="py-2 rounded-lg text-xs font-bold"
            style={tipo === t ? { background: TIPOS[t].color, color: '#fff' } : { background: '#eef4fb', color: '#0d2b5c' }}>{TIPOS[t].texto}</button>
        ))}
      </div>
      <p className="text-xs text-gray-500 -mt-1">{TIPOS[tipo].ayuda}</p>
      <input type="date" className={campo} value={form.fecha ?? hoy()} onChange={e => setForm({ ...form, fecha: e.target.value })} />
      <textarea rows={3} className={campo} placeholder={tipo === 'reclamo' ? '¿Qué reclamó? ¿De palabra o por escrito?' : '¿Qué pasó, dónde y a qué hora?'}
        value={form.descripcion ?? ''} onChange={e => setForm({ ...form, descripcion: e.target.value })} />
      <input className={campo} placeholder={tipo === 'reclamo' ? 'Quién reclamó (nombre, contacto)' : 'Quiénes estaban (clientes, guías)'}
        value={form.involucrados ?? ''} onChange={e => setForm({ ...form, involucrados: e.target.value })} />
      <textarea rows={2} className={campo} placeholder={tipo === 'reclamo' ? 'Respuesta que se le dio' : 'Qué se hizo (atención, aviso, rescate...)'}
        value={form.acciones ?? ''} onChange={e => setForm({ ...form, acciones: e.target.value })} />
      {form.id && (
        <label className="flex items-center gap-2 text-sm text-[#0d2b5c]">
          <input type="checkbox" className="w-5 h-5" checked={!!form.cerrado} onChange={e => setForm({ ...form, cerrado: e.target.checked })} /> Cerrado (resuelto)
        </label>
      )}
      {error && <p className="p-2 rounded-lg bg-red-100 text-red-800 text-sm">{error}</p>}
      <div className="flex gap-2">
        <button onClick={() => { setForm(null); setError(null) }} className="flex-1 bg-[#f0f0f0] text-[#0d2b5c] font-bold py-2.5 rounded-xl text-sm">Cerrar</button>
        {form.id && <button onClick={borrar} className="bg-red-50 text-red-700 font-bold py-2.5 px-3 rounded-xl text-sm">Borrar</button>}
        <button onClick={guardar} className="flex-1 bg-[#2e6db4] text-white font-bold py-2.5 rounded-xl text-sm">Guardar</button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <header className="bg-[#0d2b5c] px-5 py-5 flex items-center gap-4">
        <Volver href="/varios" className="text-[#ffd700]" />
        <h1 className="text-white text-xl font-bold flex-1 text-center">⚠️ Incidentes y reclamos</h1>
        <button onClick={() => { setError(null); setForm({ tipo: 'incidente', fecha: hoy() }) }} aria-label="Anotar"
          className="w-10 h-10 rounded-full bg-[#ffd700] text-[#0d2b5c] text-2xl font-bold shrink-0">+</button>
      </header>

      <main className="max-w-lg mx-auto px-5 py-6 flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          {([['', 'Todos'], ['abiertos', 'Abiertos'], ['incidente', 'Incidentes'], ['accidente', 'Accidentes'], ['reclamo', 'Reclamos']] as const).map(([v, t]) => (
            <button key={v} onClick={() => setFiltro(v)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold ${filtro === v ? 'bg-[#0d2b5c] text-white' : 'bg-white border border-[#d4e6f5] text-[#0d2b5c]'}`}>{t}</button>
          ))}
        </div>
        {form && !form.id && formulario}
        {!lista && <Cargando />}
        {lista && !visibles.length && !form && <p className="text-sm text-gray-500 text-center py-6">Nada anotado.</p>}
        {visibles.map(x => form?.id === x.id ? <div key={x.id}>{formulario}</div> : (
          <button key={x.id} onClick={() => { setError(null); setForm({ ...x }) }} className="bg-white border border-[#d4e6f5] rounded-xl px-4 py-3 text-left">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-white rounded px-1.5 py-0.5" style={{ background: TIPOS[x.tipo].color }}>{TIPOS[x.tipo].texto}</span>
              <span className="flex-1 text-xs text-gray-500">{fmt(x.fecha)}{x.autor && nombres[x.autor] && ` · anotó ${nombres[x.autor].split(' ')[0]}`}</span>
              <span className={`text-xs font-bold ${x.cerrado ? 'text-[#2e9e52]' : 'text-amber-700'}`}>{x.cerrado ? '✓ cerrado' : 'abierto'}</span>
            </div>
            <p className="text-sm text-[#0d2b5c] mt-1">{x.descripcion}</p>
            {x.acciones && <p className="text-xs text-gray-500 mt-0.5">→ {x.acciones}</p>}
          </button>
        ))}
      </main>
    </div>
  )
}
