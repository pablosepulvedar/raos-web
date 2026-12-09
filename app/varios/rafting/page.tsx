'use client'

// Configuración de rafting (NCh2991): tamaño de las balsas (cupo de grado III, 4.6.2.2),
// qué debe traer el cliente (4.6.1 c, va en el WhatsApp de la reserva) y la ficha técnica
// de cada programa (4.2.1). Un programa = un servicio de Valores.
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Volver from '@/components/Volver'
import Cargando from '@/components/Cargando'
import { BALSAS, ROMANO, reglasGrado } from '@/lib/rafting'

const sb = createClient()
const ROPA_SUGERIDA = 'traje de baño o ropa deportiva sintética (no algodón), zapatillas que se puedan mojar y amarrar bien, ropa seca y toalla para después, bloqueador y lentes con amarra si usas.'

type Ficha = {
  valor_id: number; descripcion: string | null; lugar: string | null; temporada: string | null; duracion: string | null
  grado: number | null; minimo: number | null; maximo: number | null; edad_minima: number | null; clima: string | null
  transporte: string | null; incluye: string | null; no_incluye: string | null; seguros: string | null; equipo: string | null
}
// Campos de texto de la ficha, en el orden de la norma (4.2.1)
const TEXTOS: [keyof Ficha, string, string][] = [
  ['descripcion', 'Descripción y objetivos', 'Bajada guiada por rápidos clase III del río…'],
  ['lugar', 'Lugar de referencia (en la ficha del cliente manda el sitio de la reserva, Varios > Sitios)', 'Río Maipo, de San Alfonso a El Toyo'],
  ['temporada', 'Época del año', 'Todo el año; de mayo a agosto según caudal'],
  ['duracion', 'Duración', '1 h en el río, 3 h el programa completo'],
  ['clima', 'Condiciones meteorológicas', 'Agua fría todo el año; en invierno, bajo 10 °C'],
  ['transporte', 'Transporte terrestre y náutico', 'Traslado en van desde la base; balsas de 14 pies'],
  ['incluye', 'Incluye', 'Guía, equipo completo (traje, chaleco, casco, remo), charla de seguridad'],
  ['no_incluye', 'No incluye', 'Fotos y video, comida'],
  ['seguros', 'Seguros', ''],
  ['equipo', 'Ropa y equipo sugerido', ROPA_SUGERIDA],
]

const campo = 'w-full border border-[#b0cce8] rounded-lg p-3 text-sm bg-white'
const etiqueta = 'block text-[#1e5a96] font-bold text-sm mb-1'

export default function ConfigRafting() {
  const [balsa, setBalsa] = useState('14')
  const [ropa, setRopa] = useState('')
  const [programas, setProgramas] = useState<{ id: number; servicio: string }[] | null>(null)
  const [fichas, setFichas] = useState<Record<number, Ficha>>({})
  const [abierto, setAbierto] = useState<number | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)

  useEffect(() => {
    (async () => {
      const [c, v, f] = await Promise.all([
        sb.from('config_rafting').select('balsa, ropa').maybeSingle(),
        sb.from('valores').select('id, servicio').eq('pasajero', true).eq('descuento', false).order('id'),
        sb.from('fichas_tecnicas').select('*'),
      ])
      if (c.data) { setBalsa(c.data.balsa); setRopa(c.data.ropa ?? '') }
      setProgramas(v.data ?? [])
      setFichas(Object.fromEntries(((f.data ?? []) as Ficha[]).map(x => [x.valor_id, x])))
    })()
  }, [])

  const aviso = (ok: boolean, texto: string) => { setMsg({ ok, texto }); setTimeout(() => setMsg(null), 3000) }
  const guardarConfig = async () => {
    const { error } = await sb.from('config_rafting').upsert({ balsa, ropa: ropa.trim() || null }, { onConflict: 'empresa_id' })
    if (error) return aviso(false, error.message.includes('row-level') ? 'Solo el admin puede cambiar esto.' : error.message)
    aviso(true, 'Guardado')
  }
  const guardarFicha = async (id: number) => {
    const f = fichas[id]
    const { error } = await sb.from('fichas_tecnicas').upsert({ ...f, valor_id: id, actualizada: new Date().toISOString() })
    if (error) return aviso(false, error.message.includes('row-level') ? 'Solo el admin puede cambiar esto.' : error.message)
    setAbierto(null); aviso(true, 'Ficha técnica guardada')
  }
  const setF = (id: number, k: keyof Ficha, v: string | number | null) =>
    setFichas(x => ({ ...x, [id]: { ...(x[id] ?? { valor_id: id }), [k]: v } as Ficha }))

  const cupo = reglasGrado(3, balsa).cupo

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <header className="bg-[#0d2b5c] px-5 py-5 flex items-center gap-4">
        <Volver href="/varios" className="text-[#ffd700]" />
        <h1 className="text-white text-xl font-bold flex-1 text-center">🛶 Rafting</h1>
        <div className="w-16" />
      </header>

      <main className="max-w-lg mx-auto px-5 py-6 flex flex-col gap-4">
        {msg && <p className={`p-3 rounded-lg text-sm ${msg.ok ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{msg.texto}</p>}

        <div className="bg-white border border-[#d4e6f5] rounded-xl p-5 flex flex-col gap-4">
          <div>
            <p className={etiqueta}>Tamaño de las balsas</p>
            <div className="grid grid-cols-2 gap-1.5">
              {BALSAS.map(b => (
                <button key={b.valor} onClick={() => setBalsa(b.valor)}
                  className={`py-2.5 rounded-lg text-sm font-bold ${balsa === b.valor ? 'bg-[#2e6db4] text-white' : 'bg-[#eef4fb] text-[#0d2b5c]'}`}>{b.texto}</button>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">Según NCh2991: hasta {cupo} por balsa más el guía en grado III; 6 en grado IV o más, sea cual sea la balsa.</p>
          </div>
          <div>
            <p className={etiqueta}>Qué debe traer el cliente</p>
            <textarea rows={3} className={campo} value={ropa} onChange={e => setRopa(e.target.value)} placeholder={ROPA_SUGERIDA} />
            <p className="text-xs text-gray-500 mt-1">
              Va al final del WhatsApp con el link de las fichas (la norma pide informarlo al contratar).
              {!ropa && <button onClick={() => setRopa(ROPA_SUGERIDA)} className="ml-1 text-[#2e6db4] underline">Usar la sugerida</button>}
            </p>
          </div>
          <button onClick={guardarConfig} className="w-full bg-[#2e6db4] text-white font-bold py-3 rounded-xl">Guardar</button>
        </div>

        <div>
          <p className="text-[#333] text-sm font-semibold mb-1">Fichas técnicas de los programas</p>
          <p className="text-xs text-gray-500 mb-3">La norma (4.2.1) pide una por programa. Cada servicio de Valores es un programa.</p>
          {!programas && <Cargando />}
          {programas?.length === 0 && <p className="text-sm text-gray-500">No hay servicios en Valores.</p>}
          <div className="flex flex-col gap-2">
            {programas?.map(p => {
              const f = fichas[p.id]
              const completa = f && f.descripcion && f.lugar && f.duracion && f.grado && f.maximo
              return (
                <div key={p.id} className="bg-white border border-[#d4e6f5] rounded-xl overflow-hidden">
                  <button onClick={() => setAbierto(abierto === p.id ? null : p.id)} className="w-full px-4 py-3 flex items-center gap-2 text-left">
                    <span className="flex-1 font-bold text-[#0d2b5c]">{p.servicio}</span>
                    {f?.grado && <span className="text-xs font-bold text-[#2e6db4]">Grado {ROMANO[f.grado]}</span>}
                    <span className={`text-xs font-semibold ${completa ? 'text-[#2e9e52]' : 'text-amber-700'}`}>{completa ? '✓ completa' : f ? 'incompleta' : 'sin ficha'}</span>
                  </button>
                  {abierto === p.id && (
                    <div className="px-4 pb-4 flex flex-col gap-3 border-t border-[#eef4fb] pt-3">
                      <div>
                        <p className={etiqueta}>Grado del río</p>
                        <div className="grid grid-cols-5 gap-1.5">
                          {[1, 2, 3, 4, 5].map(g => (
                            <button key={g} onClick={() => setF(p.id, 'grado', g)}
                              className={`py-2 rounded-lg text-sm font-bold ${f?.grado === g ? 'bg-[#2e6db4] text-white' : 'bg-[#eef4fb] text-[#0d2b5c]'}`}>{ROMANO[g]}</button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {([['minimo', 'Mín. personas'], ['maximo', 'Máx. personas'], ['edad_minima', 'Edad mínima']] as [keyof Ficha, string][]).map(([k, t]) => (
                          <label key={k} className="text-xs text-[#1e5a96] font-bold">{t}
                            <input inputMode="numeric" className={campo + ' mt-1'} value={(f?.[k] as number | null) ?? ''}
                              onChange={e => setF(p.id, k, e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null)} />
                          </label>
                        ))}
                      </div>
                      {TEXTOS.map(([k, t, ph]) => (
                        <label key={k} className="text-xs text-[#1e5a96] font-bold">{t}
                          <textarea rows={2} className={campo + ' mt-1 font-normal'} placeholder={ph} value={(f?.[k] as string | null) ?? ''}
                            onChange={e => setF(p.id, k, e.target.value || null)} />
                        </label>
                      ))}
                      <p className="text-xs text-gray-500">Las tarifas salen de Valores.</p>
                      <button onClick={() => guardarFicha(p.id)} className="w-full bg-[#2e6db4] text-white font-bold py-3 rounded-xl">Guardar ficha técnica</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </main>
    </div>
  )
}
