'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Volver from '@/components/Volver'
import { useJerga } from '@/lib/jerga'
import { ROMANO, reglasGrado } from '@/lib/rafting'

const supabase = createClient()

type Horario = { id: number; horario: number; created_at: string; grado: number | null; cupo_web: number | null }

const formatHorario = (value: number) => {
  const s = String(value).padStart(4, '0')
  return `${s.slice(0, 2)}:${s.slice(2)}`
}

export default function Horarios() {
  // En rafting cada horario lleva el grado del río de esa salida (NCh2991)
  const rafting = useJerga().codigo === 'rafting'
  const [grado, setGrado] = useState<number | null>(3)
  const [cupo, setCupo] = useState('')   // personas que acepta la página de reservas; vacío = sin límite
  const [horarios, setHorarios] = useState<Horario[]>([])
  const [hour, setHour] = useState('12')
  const [minute, setMinute] = useState('00')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const fetchHorarios = async () => {
    setLoading(true)
    const { data } = await supabase.from('horarios').select('*').order('horario')
    setHorarios(data || [])
    setLoading(false)
  }

  useEffect(() => { fetchHorarios() }, [])

  const resetForm = () => { setHour('12'); setMinute('00'); setGrado(3); setCupo(''); setEditingId(null); setError(null) }

  const saveHorario = async () => {
    setError(null)
    const h = hour.padStart(2, '0')
    const m = minute.padStart(2, '0')
    if (Number(h) > 23 || Number(m) > 59 || !hour || !minute) {
      return setError('Ingresa una hora válida (00-23) y minutos (00-59)')
    }
    const horarioInt = Number(`${h}${m}`)
    const cupo_web = cupo ? Number(cupo) : null
    if (cupo_web !== null && cupo_web < 1) return setError('El cupo debe ser mayor que 0, o vacío para no limitar')
    const datos: { horario: number; cupo_web: number | null; grado?: number | null } =
      rafting ? { horario: horarioInt, cupo_web, grado } : { horario: horarioInt, cupo_web }
    setSaving(true)
    try {
      if (editingId) {
        const { error } = await supabase.from('horarios').update(datos).eq('id', editingId)
        if (error) throw error
        setSuccess('Horario actualizado correctamente')
      } else {
        const { error } = await supabase.from('horarios').insert(datos)
        if (error) throw error
        setSuccess('Horario agregado correctamente')
      }
      resetForm()
      await fetchHorarios()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el horario')
    } finally {
      setSaving(false)
    }
  }

  const deleteHorario = async (item: Horario) => {
    if (!confirm(`¿Eliminar horario ${formatHorario(item.horario)}?`)) return
    const { error } = await supabase.from('horarios').delete().eq('id', item.id)
    if (error) {
      setError('No se pudo eliminar el horario')
    } else {
      await fetchHorarios()
    }
  }

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <header className="bg-[#0d2b5c] px-5 py-5 flex items-center gap-4">
        <Volver href="/varios" className="text-[#ffd700]" />
        <h1 className="text-white text-xl font-bold flex-1 text-center">🕒 Horarios</h1>
        <div className="w-16" />
      </header>

      <div className="max-w-lg mx-auto px-5 py-6 flex flex-col gap-4">
        {success && (
          <div className="p-3 bg-green-100 border border-green-400 text-green-800 rounded-lg flex justify-between text-sm">
            <span>{success}</span>
            <button onClick={() => setSuccess(null)} className="font-bold ml-2">×</button>
          </div>
        )}

        {/* Lista */}
        <div>
          <p className="text-[#333] text-sm font-semibold mb-3">Horarios guardados</p>
          {loading ? (
            <div className="flex items-center gap-2 py-2">
              <div className="w-4 h-4 rounded-full border-2 border-[#2e6db4] border-t-transparent animate-spin" />
              <p className="text-[#2e6db4] text-sm">Cargando...</p>
            </div>
          ) : horarios.length === 0 ? (
            <p className="text-gray-500 text-sm">No hay horarios registrados.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {horarios.map((item) => (
                <div key={item.id} className="bg-white border border-[#d4e6f5] rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[#0d2b5c] font-bold text-xl tabular-nums">
                      {formatHorario(item.horario)}
                      {rafting && (
                        <span className="ml-2 text-sm font-semibold text-[#2e6db4]">
                          {item.grado ? `Grado ${ROMANO[item.grado]}` : 'Grado sin definir'}
                        </span>
                      )}
                    </p>
                    {item.cupo_web && <p className="text-xs text-[#2e6db4]">Página de reservas: hasta {item.cupo_web} personas</p>}
                    <p className="text-gray-400 text-xs mt-1">
                      Creado: {item.created_at ? new Date(item.created_at).toLocaleString('es-CL') : '---'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const raw = String(item.horario).padStart(4, '0')
                        setHour(raw.slice(0, 2))
                        setMinute(raw.slice(2))
                        setGrado(item.grado)
                        setCupo(item.cupo_web ? String(item.cupo_web) : '')
                        setEditingId(item.id)
                        setError(null)
                      }}
                      className="px-3 py-1.5 bg-[#2e6db4] text-white text-sm font-bold rounded-lg hover:bg-[#255d9a]"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => deleteHorario(item)}
                      className="px-3 py-1.5 bg-[#d9534f] text-white text-sm font-bold rounded-lg hover:bg-[#c9302c]"
                    >
                      Borrar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Formulario */}
        <div className="bg-white border border-[#d4e6f5] rounded-xl p-5">
          <p className="text-[#0d2b5c] font-bold text-base mb-4">{editingId ? 'Editar horario' : 'Agregar horario'}</p>
          {error && (
            <div className="mb-3 p-3 bg-red-100 border border-red-400 text-red-800 rounded-lg text-sm">{error}</div>
          )}
          <div className="flex gap-4 mb-4">
            <div className="flex-1">
              <label className="block text-[#1e5a96] font-bold text-sm mb-1">Hora</label>
              <input
                className="w-full border border-[#b0cce8] rounded-lg p-3 text-sm text-center tabular-nums bg-white"
                placeholder="12"
                value={hour}
                maxLength={2}
                onChange={(e) => setHour(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))}
              />
            </div>
            <div className="flex items-end pb-3 text-[#0d2b5c] font-bold text-2xl">:</div>
            <div className="flex-1">
              <label className="block text-[#1e5a96] font-bold text-sm mb-1">Minutos</label>
              <input
                className="w-full border border-[#b0cce8] rounded-lg p-3 text-sm text-center tabular-nums bg-white"
                placeholder="00"
                value={minute}
                maxLength={2}
                onChange={(e) => setMinute(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))}
              />
            </div>
          </div>
          <div className="mb-4">
            <label className="block text-[#1e5a96] font-bold text-sm mb-1">Cupo en la página de reservas</label>
            <input
              className="w-full border border-[#b0cce8] rounded-lg p-3 text-sm bg-white"
              placeholder="Sin límite"
              inputMode="numeric"
              value={cupo}
              onChange={(e) => setCupo(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
            />
            <p className="text-xs text-gray-500 mt-1">
              Cuántas personas pueden pedir este horario por la web en un mismo día. Las que cargas tú también cuentan, pero a ti no te frena.
            </p>
          </div>
          {rafting && (
            <div className="mb-4">
              <label className="block text-[#1e5a96] font-bold text-sm mb-1">Grado del río</label>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map(g => (
                  <button key={g} type="button" onClick={() => setGrado(g)}
                    className={`py-2.5 rounded-lg font-bold text-sm ${grado === g ? 'bg-[#2e6db4] text-white' : 'bg-[#eef4fb] text-[#0d2b5c]'}`}>
                    {ROMANO[g]}
                  </button>
                ))}
              </div>
              {(() => {
                const r = reglasGrado(grado)
                return (
                  <p className="text-xs text-gray-500 mt-2">
                    Según NCh2991: hasta {r.cupo} por balsa más el guía, edad mínima {r.edadMinima} años
                    {r.exigeExperiencia ? ', experiencia en ríos grado III y embarcaciones de seguridad según la cantidad de balsas' : ', y mínimo dos balsas o una embarcación de seguridad'}.
                  </p>
                )
              })()}
            </div>
          )}
          <button
            onClick={saveHorario}
            disabled={saving}
            className="w-full bg-[#2e6db4] text-white font-bold py-3 rounded-xl hover:bg-[#255d9a] transition-colors disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editingId ? 'Actualizar horario' : 'Agregar horario'}
          </button>
          {editingId && (
            <button
              onClick={resetForm}
              className="w-full mt-3 bg-[#f0f0f0] text-[#0d2b5c] font-bold py-3 rounded-xl hover:bg-gray-200 transition-colors"
            >
              Cancelar edición
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
