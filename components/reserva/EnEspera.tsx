'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { useJerga } from '@/lib/jerga'
import Cargando from '@/components/Cargando'
import { usePermisos } from '@/lib/permisos'
import { abrirWhatsApp } from '@/lib/whatsapp'

// Reservas por reagendar: la salida no se hizo y hay que moverla de día.
// Mientras están acá no cuentan como vuelo en ningún informe ni se le paga al guía.
// La `fecha` que tienen SIGUE siendo la original: por eso se muestra tal cual.

type Reserva = {
  id: number
  nombre: string
  telefono: number | null
  cantidad: number
  fecha: string
  espera_at: string
  por_confirmar_at: string | null   // la pidió el cliente desde /reservar
  ficha_token: string | null
  horarios: { horario: number } | null
  reserva_pagos: { monto: number }[]
}
type Horario = { id: number; horario: number }

const fmtH = (v: number) => { const s = String(v).padStart(4, '0'); return `${s.slice(0, 2)}:${s.slice(2)}` }
const fmtF = (f: string) => new Date(f + 'T12:00:00').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' })
const slug = (nombre: string) =>
  nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const conPais = (tel: number) => String(tel).length === 9 ? `56${tel}` : String(tel)

// alCambiar: avisa a la página para que recuente el número de la pestaña
export default function EnEspera({ alCambiar }: { alCambiar?: () => void }) {
  const j = useJerga()
  const sb = useRef(createClient()).current
  const [filas, setFilas] = useState<Reserva[]>([])
  const [horarios, setHorarios] = useState<Horario[]>([])
  const [cargando, setCargando] = useState(true)
  const [reagendando, setReagendando] = useState<Reserva | null>(null)
  const [fecha, setFecha] = useState('')
  const [horarioId, setHorarioId] = useState<number | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const { esAdmin, permisos } = usePermisos()
  const puedeReagendar = esAdmin || permisos.has('reagendar')

  const traer = useCallback(async () => {
    setCargando(true)
    const [{ data }, { data: hs }] = await Promise.all([
      sb.from('reservas')
        .select('id, nombre, telefono, cantidad, fecha, espera_at, por_confirmar_at, ficha_token, horarios(horario), reserva_pagos(monto)')
        .not('espera_at', 'is', null)
        .order('por_confirmar_at', { nullsFirst: false })   // las pedidas por la web, arriba
        .order('fecha'),
      sb.from('horarios').select('id, horario').order('horario'),
    ])
    setFilas((data ?? []) as unknown as Reserva[])
    alCambiar?.()
    setHorarios((hs ?? []) as Horario[])
    setCargando(false)
  }, [sb, alCambiar])

  useEffect(() => { traer() }, [traer])

  const abrir = (r: Reserva) => {
    setError('')
    setReagendando(r)
    setFecha('')
    setHorarioId(null)
  }

  const reagendar = async () => {
    if (!reagendando) return
    if (!fecha) return setError('Elige la fecha nueva.')
    setGuardando(true)
    const { error } = await sb.rpc('reserva_reagendar', {
      p_id: reagendando.id, p_fecha: fecha, p_horario_id: horarioId,
    })
    setGuardando(false)
    if (error) return setError(error.message)
    setReagendando(null)
    traer()
  }

  // Pedida desde la página pública: se acepta (entra a la agenda) y se avisa por WhatsApp
  const confirmar = async (r: Reserva) => {
    const { error } = await sb.rpc('reserva_confirmar', { p_id: r.id })
    if (error) return alert(error.message)
    // NCh2991 4.6.1 c): informar al contratar la ropa y el calzado apropiados
    const ropa = j.codigo === 'rafting'
      ? (await sb.from('config_rafting').select('ropa').maybeSingle()).data?.ropa : null
    if (r.telefono) abrirWhatsApp([
      `Hola ${r.nombre}! Tu reserva para el ${fmtF(r.fecha)}${r.horarios ? ` a las ${fmtH(r.horarios.horario)}` : ''} está confirmada.`,
      ...(r.ficha_token ? ['', `Antes de llegar, cada ${j.cliente} completa su ficha de aceptación de riesgo aquí:`,
        `${window.location.origin}/ficha/grupo/${r.ficha_token}/${slug(r.nombre)}`] : []),
      ...(ropa ? ['', `Qué traer: ${ropa}`] : []),
    ].join('\n'), conPais(r.telefono))
    traer()
  }

  const rechazar = async (r: Reserva) => {
    const pagado = r.reserva_pagos.reduce((s, p) => s + p.monto, 0)
    const aviso = pagado ? `\n\nOjo: tiene pagos por $${pagado.toLocaleString('es-CL')}: la devolución va por fuera.` : ''
    if (!confirm(`¿Rechazar la reserva de ${r.nombre}?${aviso}`)) return
    const { error } = await sb.rpc('reserva_cancelar', { p_id: r.id, p_motivo: 'Rechazada (pedida por la web)' })
    if (error) return alert(error.message)
    traer()
  }

  if (cargando) return <div className="py-10"><Cargando /></div>

  if (!filas.length) return (
    <div className="max-w-lg mx-auto px-4 py-10 text-center">
      <p className="text-gray-500">No hay reservas por confirmar ni por reagendar.</p>
      <p className="text-gray-400 text-sm mt-2">
        Acá llegan las que piden tus clientes desde la página de reservas, y las salidas
        que no se hicieron y dejaste en espera.
      </p>
    </div>
  )

  return (
    <div className="max-w-lg mx-auto px-4 py-5 flex flex-col gap-3">
      <p className="text-sm text-gray-600">
        {/* Redacción sin género: la palabra de la actividad cambia con el rubro
            (vuelos, salidas, bajadas…) y "realizadas" no concordaba con todas. */}
        {filas.length} {filas.length === 1 ? 'reserva' : 'reservas'} por confirmar o reagendar. Mientras estén acá
        no cuentan en los informes ni se les paga a los {j.operador_plural}.
      </p>

      {filas.map(r => (
        <div key={r.id} className="bg-white rounded-2xl p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {r.por_confirmar_at && (
                <p className="text-[11px] font-bold text-[#b45309] uppercase tracking-wide">🌐 Pedida por la web · por confirmar</p>
              )}
              <p className="font-bold text-[#0d2b5c]">{r.nombre}</p>
              <p className="text-sm text-gray-600">
                {r.cantidad} {r.cantidad === 1 ? 'persona' : 'personas'}
                {r.telefono && <> · {r.telefono}</>}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {r.por_confirmar_at ? 'Para el' : 'Era el'} {fmtF(r.fecha)}{r.horarios && <> a las {fmtH(r.horarios.horario)}</>}
              </p>
              {r.reserva_pagos.length > 0 && (
                <p className="text-xs font-bold text-[#16a34a] mt-1">
                  Pagó ${r.reserva_pagos.reduce((s, p) => s + p.monto, 0).toLocaleString('es-CL')}
                </p>
              )}
            </div>
            {r.telefono && (
              <a href={`https://wa.me/${conPais(r.telefono)}`} target="_blank" rel="noreferrer"
                className="text-xs font-bold text-[#16a34a] shrink-0 px-2 py-1">WhatsApp</a>
            )}
          </div>

          {r.por_confirmar_at ? (
            <div className="mt-3 flex gap-2">
              <button onClick={() => confirmar(r)}
                className="flex-1 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-bold">Confirmar</button>
              <button onClick={() => rechazar(r)}
                className="px-4 py-2 rounded-xl border border-gray-300 text-sm">Rechazar</button>
            </div>
          ) : reagendando?.id === r.id ? (
            <div className="mt-3 pt-3 border-t border-gray-100 flex flex-col gap-2">
              <div className="flex gap-2">
                <input type="date" value={fecha} onChange={e => setFecha(e.target.value)}
                  className="flex-1 border border-gray-300 rounded-xl px-3 py-2 text-sm" />
                <select value={horarioId ?? ''} onChange={e => setHorarioId(e.target.value ? Number(e.target.value) : null)}
                  className="border border-gray-300 rounded-xl px-3 py-2 text-sm">
                  <option value="">Hora…</option>
                  {horarios.map(h => <option key={h.id} value={h.id}>{fmtH(h.horario)}</option>)}
                </select>
              </div>
              {error && <p className="text-red-600 text-sm" role="alert">{error}</p>}
              <div className="flex gap-2">
                <button onClick={reagendar} disabled={guardando}
                  className="flex-1 py-2 rounded-xl bg-[#1a4a85] text-white text-sm font-bold disabled:opacity-50">
                  {guardando ? 'Guardando…' : 'Confirmar'}
                </button>
                <button onClick={() => setReagendando(null)}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-sm">Cancelar</button>
              </div>
              <p className="text-xs text-gray-500">
                Vuelve a la agenda en la fecha nueva. Acuérdate de asignarle {j.operador}.
              </p>
            </div>
          ) : (
            puedeReagendar ? (
              <button onClick={() => abrir(r)}
                className="mt-3 w-full py-2 rounded-xl bg-[#1a4a85] text-white text-sm font-bold">
                Reagendar
              </button>
            ) : (
              <p className="mt-3 text-xs text-gray-500">Tu rol no puede reagendar salidas.</p>
            )
          )}
        </div>
      ))}
    </div>
  )
}
