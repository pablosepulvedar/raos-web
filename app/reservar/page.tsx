'use client'

import { useEffect, useState } from 'react'

// Página pública de reservas: <empresa>.reservaps.cl/reservar
// El cliente pide; la reserva entra "por confirmar" a la pestaña Espera de la empresa.

type Catalogo = {
  empresa: { nombre: string; logo_url: string | null; color: string | null }
  horarios: { id: number; hora: string; libres: number | null }[]
  servicios: { id: number; servicio: string; monto: number }[]
}

const hoy = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD local
const pesos = (n: number) => '$' + n.toLocaleString('es-CL')

export default function Reservar() {
  const [fecha, setFecha] = useState(hoy())
  const [cat, setCat] = useState<Catalogo | null>(null)
  const [noExiste, setNoExiste] = useState(false)
  const [horarioId, setHorarioId] = useState<number | null>(null)
  const [cantidad, setCantidad] = useState(1)
  const [elegidos, setElegidos] = useState<Record<number, number>>({})
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [listo, setListo] = useState(false)

  useEffect(() => {
    let vivo = true
    fetch(`/api/reservar?fecha=${fecha}`).then(async r => {
      if (!vivo) return
      if (r.status === 404) return setNoExiste(true)
      const d = await r.json()
      if (r.ok) setCat(d)
    })
    return () => { vivo = false }
  }, [fecha])

  const color = cat?.empresa.color || '#2e6db4'
  const total = cat?.servicios.reduce((s, v) => s + v.monto * (elegidos[v.id] ?? 0), 0) ?? 0
  const sumar = (id: number, d: number) =>
    setElegidos(p => ({ ...p, [id]: Math.max(0, Math.min(30, (p[id] ?? 0) + d)) }))

  const enviar = async () => {
    setError('')
    if (!horarioId) return setError('Elige un horario.')
    if (nombre.trim().length < 2) return setError('Escribe tu nombre.')
    if (telefono.replace(/\D/g, '').length < 9) return setError('Escribe tu teléfono de 9 dígitos.')
    setEnviando(true)
    const r = await fetch('/api/reservar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre, telefono, fecha, horario_id: horarioId, cantidad,
        servicios: Object.entries(elegidos).filter(([, n]) => n > 0).map(([id, n]) => ({ id: Number(id), cantidad: n })),
      }),
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) { setEnviando(false); return setError(d.error ?? 'No se pudo enviar. Intenta de nuevo.') }
    setEnviando(false)
    setListo(true)
  }

  if (noExiste) return <p className="p-10 text-center text-gray-500">Esta página no existe.</p>
  if (!cat) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-[3px] border-gray-400 border-t-transparent animate-spin" />
    </div>
  )

  const cabecera = (
    <header className="px-5 py-6 text-center text-white" style={{ background: `color-mix(in srgb, ${color} 70%, #06121b)` }}>
      {cat.empresa.logo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cat.empresa.logo_url} alt="" className="w-16 h-16 rounded-full mx-auto mb-2 object-cover bg-white" />
      )}
      <h1 className="text-xl font-bold">{cat.empresa.nombre}</h1>
      <p className="text-sm opacity-80">Reserva en línea</p>
    </header>
  )

  if (listo) return (
    <div className="min-h-screen bg-[#f6f8fa]">
      {cabecera}
      <main className="max-w-md mx-auto px-5 py-10 text-center">
        <p className="text-4xl mb-3">✅</p>
        <h2 className="text-lg font-bold text-gray-800">¡Recibimos tu reserva!</h2>
        <p className="text-gray-600 mt-2">
          {cat.empresa.nombre} la va a revisar y te confirmará por WhatsApp al {telefono}.
        </p>
      </main>
    </div>
  )

  const etiqueta = 'block text-sm font-bold text-gray-700 mb-1.5'
  const campo = 'w-full border border-gray-300 rounded-xl px-3 py-3 text-base bg-white'

  return (
    <div className="min-h-screen bg-[#f6f8fa]">
      {cabecera}
      <main className="max-w-md mx-auto px-5 py-6 flex flex-col gap-5">
        <div>
          <label className={etiqueta} htmlFor="fecha">Fecha</label>
          <input id="fecha" type="date" min={hoy()} value={fecha}
            onChange={e => { if (e.target.value) { setFecha(e.target.value); setHorarioId(null) } }} className={campo} />
        </div>

        <div>
          <p className={etiqueta}>Horario</p>
          {cat.horarios.length === 0 ? (
            <p className="text-sm text-gray-500">No quedan horarios para este día. Prueba otra fecha.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {cat.horarios.map(h => {
                const completo = h.libres !== null && h.libres < cantidad
                const sel = horarioId === h.id
                return (
                  <button key={h.id} type="button" disabled={completo} onClick={() => setHorarioId(h.id)}
                    className={`min-h-[44px] rounded-xl py-2 font-bold border disabled:opacity-40 ${sel ? 'text-white' : 'bg-white text-gray-800 border-gray-300'}`}
                    style={sel ? { background: color, borderColor: color } : undefined}>
                    {h.hora}
                    {h.libres !== null && (
                      <span className="block text-[11px] font-normal">{h.libres === 0 ? 'Completo' : `${h.libres} libres`}</span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div>
          <p className={etiqueta}>Personas</p>
          <div className="flex items-center gap-4">
            <button type="button" aria-label="Una persona menos" onClick={() => setCantidad(c => Math.max(1, c - 1))}
              className="w-11 h-11 rounded-full border border-gray-300 bg-white text-xl font-bold">−</button>
            <span className="text-xl font-bold w-8 text-center tabular-nums">{cantidad}</span>
            <button type="button" aria-label="Una persona más" onClick={() => setCantidad(c => Math.min(30, c + 1))}
              className="w-11 h-11 rounded-full border border-gray-300 bg-white text-xl font-bold">+</button>
          </div>
        </div>

        {cat.servicios.length > 0 && (
          <div>
            <p className={etiqueta}>¿Qué quieres reservar?</p>
            <div className="flex flex-col gap-2">
              {cat.servicios.map(v => (
                <div key={v.id} className="bg-white border border-gray-200 rounded-xl px-3 py-2 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-800">{v.servicio}</p>
                    <p className="text-sm text-gray-500">{pesos(v.monto)}</p>
                  </div>
                  <button type="button" aria-label={`Quitar ${v.servicio}`} onClick={() => sumar(v.id, -1)}
                    className="w-11 h-11 rounded-full border border-gray-300 text-lg font-bold">−</button>
                  <span className="w-6 text-center font-bold tabular-nums">{elegidos[v.id] ?? 0}</span>
                  <button type="button" aria-label={`Agregar ${v.servicio}`} onClick={() => sumar(v.id, 1)}
                    className="w-11 h-11 rounded-full border border-gray-300 text-lg font-bold">+</button>
                </div>
              ))}
            </div>
            {total > 0 && <p className="text-right font-bold text-gray-800 mt-2">Total {pesos(total)}</p>}
          </div>
        )}

        <div>
          <label className={etiqueta} htmlFor="nombre">Tu nombre</label>
          <input id="nombre" autoComplete="name" value={nombre} onChange={e => setNombre(e.target.value)} className={campo} />
        </div>
        <div>
          <label className={etiqueta} htmlFor="tel">WhatsApp</label>
          <div className="flex items-center gap-2">
            <span className="text-gray-500">+56</span>
            <input id="tel" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="9 1234 5678"
              value={telefono} onChange={e => setTelefono(e.target.value)} className={campo} />
          </div>
        </div>


        {error && <p className="text-red-600 text-sm" role="alert">{error}</p>}

        <button type="button" onClick={enviar} disabled={enviando}
          className="w-full py-4 rounded-xl text-white font-bold text-lg disabled:opacity-60" style={{ background: color }}>
          {enviando ? 'Enviando…' : 'Pedir reserva'}
        </button>
        <p className="text-xs text-gray-500 text-center">
          La reserva queda pendiente hasta que {cat.empresa.nombre} la confirme.
        </p>
      </main>
    </div>
  )
}
