'use client'

// Equipos y su mantención (NCh2991 4.4.3 en rafting; sirve igual para velas, arneses,
// cascos...). Avisa lo que lleva más de un año sin revisión y lo marcado para revisar.
import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Volver from '@/components/Volver'
import Cargando from '@/components/Cargando'
import { useJerga } from '@/lib/jerga'

const sb = createClient()
type Equipo = { id: number; tipo: string; nombre: string | null; talla: string | null; revision: string | null; estado: 'ok' | 'revisar' | 'baja'; nota: string | null }
type Form = Omit<Equipo, 'id'> & { id?: number }

const TIPOS: Record<string, string[]> = {
  rafting: ['Balsa', 'Remo', 'Chaleco salvavidas', 'Casco', 'Traje de neopreno', 'Chaqueta', 'Kayak de seguridad', 'Cuerda de rescate', 'Botiquín'],
  parapente: ['Vela', 'Arnés', 'Paracaídas de emergencia', 'Casco', 'Radio', 'Botiquín'],
}
const ESTADOS = { ok: 'En uso', revisar: 'Para revisar', baja: 'De baja' }
const VACIO: Form = { tipo: '', nombre: '', talla: '', revision: '', estado: 'ok', nota: '' }
const campo = 'w-full border border-[#b0cce8] rounded-lg p-2.5 text-sm bg-white'
const haceUnAnio = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d.toLocaleDateString('sv-SE') }
const fmt = (f: string) => new Date(f + 'T12:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })

export default function Equipos() {
  const j = useJerga()
  const [lista, setLista] = useState<Equipo[] | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [verBaja, setVerBaja] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cargar = async () => {
    const { data } = await sb.from('equipos').select('*').order('tipo').order('nombre')
    setLista((data ?? []) as Equipo[])
  }
  useEffect(() => { cargar() }, [])

  const limite = haceUnAnio()
  const vencido = (e: Equipo) => e.estado !== 'baja' && (!e.revision || e.revision < limite)
  const visibles = useMemo(() => (lista ?? []).filter(e => verBaja || e.estado !== 'baja'), [lista, verBaja])
  const porTipo = useMemo(() => {
    const m = new Map<string, Equipo[]>()
    visibles.forEach(e => m.set(e.tipo, [...(m.get(e.tipo) ?? []), e]))
    return [...m]
  }, [visibles])
  const alertas = (lista ?? []).filter(e => vencido(e) || e.estado === 'revisar').length

  const guardar = async () => {
    if (!form?.tipo.trim()) return setError('Falta el tipo')
    const datos = { tipo: form.tipo.trim(), nombre: form.nombre?.trim() || null, talla: form.talla?.trim() || null,
      revision: form.revision || null, estado: form.estado, nota: form.nota?.trim() || null }
    const r = form.id ? await sb.from('equipos').update(datos).eq('id', form.id).select('id') : await sb.from('equipos').insert(datos).select('id')
    const error = r.error ?? (r.data?.length ? null : { message: 'row-level' })
    if (error) return setError(error.message.includes('row-level') ? 'Solo el admin puede cambiar los equipos.' : error.message)
    setForm(null); setError(null); cargar()
  }
  const borrar = async () => {
    if (!form?.id || !confirm('¿Borrar este equipo? Si ya no se usa, mejor márcalo "De baja".')) return
    const { error } = await sb.from('equipos').delete().eq('id', form.id)
    if (error) return setError(error.message)
    setForm(null); cargar()
  }
  const revisadoHoy = async (e: Equipo) => {
    const r = await sb.from('equipos').update({ revision: new Date().toLocaleDateString('sv-SE'), estado: e.estado === 'revisar' ? 'ok' : e.estado }).eq('id', e.id).select('id')
    const error = r.error ?? (r.data?.length ? null : { message: 'row-level' })
    if (error) return setError(error.message.includes('row-level') ? 'Solo el admin puede cambiar los equipos.' : error.message)
    cargar()
  }

  const formulario = form && (
    <div className="bg-white border-2 border-[#2e6db4]/40 rounded-xl p-4 flex flex-col gap-3">
      <input list="tipos-equipo" className={campo} placeholder="Tipo (balsa, chaleco, vela...)" value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })} />
      <datalist id="tipos-equipo">{(TIPOS[j.codigo] ?? [...TIPOS.rafting, ...TIPOS.parapente]).map(t => <option key={t} value={t} />)}</datalist>
      <div className="flex gap-2">
        <input className={campo} placeholder="Código o marca" value={form.nombre ?? ''} onChange={e => setForm({ ...form, nombre: e.target.value })} />
        <input className={campo + ' max-w-[6rem]'} placeholder="Talla" value={form.talla ?? ''} onChange={e => setForm({ ...form, talla: e.target.value })} />
      </div>
      <label className="text-xs text-[#1e5a96] font-bold">Última revisión
        <input type="date" className={campo + ' mt-1'} value={form.revision ?? ''} onChange={e => setForm({ ...form, revision: e.target.value })} />
      </label>
      <div className="grid grid-cols-3 gap-1.5">
        {(Object.keys(ESTADOS) as Equipo['estado'][]).map(s => (
          <button key={s} onClick={() => setForm({ ...form, estado: s })}
            className={`py-2 rounded-lg text-xs font-bold ${form.estado === s ? 'bg-[#2e6db4] text-white' : 'bg-[#eef4fb] text-[#0d2b5c]'}`}>{ESTADOS[s]}</button>
        ))}
      </div>
      <textarea rows={2} className={campo} placeholder="Notas: qué se revisó, reparaciones..." value={form.nota ?? ''} onChange={e => setForm({ ...form, nota: e.target.value })} />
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
        <h1 className="text-white text-xl font-bold flex-1 text-center">🦺 Equipos</h1>
        <button onClick={() => { setError(null); setForm({ ...VACIO }) }} aria-label="Agregar equipo"
          className="w-10 h-10 rounded-full bg-[#ffd700] text-[#0d2b5c] text-2xl font-bold">+</button>
      </header>

      <main className="max-w-lg mx-auto px-5 py-6 flex flex-col gap-3">
        <p className="text-xs text-gray-500">El inventario y su mantención: una revisión al año como mínimo (plan de mantención, NCh2991 4.4.3).</p>
        {alertas > 0 && <p className="p-3 rounded-lg bg-amber-100 text-amber-900 text-sm">{alertas} {alertas === 1 ? 'equipo necesita' : 'equipos necesitan'} revisión.</p>}
        {error && <p className="p-3 rounded-lg bg-red-100 text-red-800 text-sm">{error}</p>}
        {form && !form.id && formulario}
        {!lista && <Cargando />}
        {lista?.length === 0 && !form && <p className="text-sm text-gray-500 text-center py-6">Todavía no hay equipos. Agrégalos con el +.</p>}
        {porTipo.map(([tipo, es]) => (
          <div key={tipo}>
            <p className="text-xs font-bold text-[#1e5a96] uppercase tracking-wide mb-1.5">{tipo} · {es.length}</p>
            <div className="flex flex-col gap-1.5">
              {es.map(e => form?.id === e.id ? <div key={e.id}>{formulario}</div> : (
                <div key={e.id} className={`bg-white border rounded-xl px-4 py-2.5 flex items-center gap-2 ${e.estado === 'baja' ? 'opacity-50' : ''} ${vencido(e) || e.estado === 'revisar' ? 'border-amber-300' : 'border-[#d4e6f5]'}`}>
                  <button className="flex-1 text-left min-w-0" onClick={() => { setError(null); setForm({ ...e }) }}>
                    <p className="text-sm font-bold text-[#0d2b5c] truncate">{e.nombre || e.tipo}{e.talla && ` · ${e.talla}`}</p>
                    <p className={`text-xs ${vencido(e) || e.estado === 'revisar' ? 'text-amber-700' : 'text-gray-500'}`}>
                      {ESTADOS[e.estado]} · {e.revision ? `revisado ${fmt(e.revision)}` : 'sin revisión anotada'}{vencido(e) && e.revision ? ' (hace más de un año)' : ''}
                    </p>
                  </button>
                  {e.estado !== 'baja' && <button onClick={() => revisadoHoy(e)} className="text-xs font-bold text-[#2e6db4] border border-[#2e6db4]/40 rounded-lg px-2 py-1.5 shrink-0">✓ Revisado hoy</button>}
                </div>
              ))}
            </div>
          </div>
        ))}
        {(lista ?? []).some(e => e.estado === 'baja') && (
          <button onClick={() => setVerBaja(v => !v)} className="text-xs text-[#2e6db4] underline">{verBaja ? 'Esconder' : 'Ver'} los de baja</button>
        )}
      </main>
    </div>
  )
}
