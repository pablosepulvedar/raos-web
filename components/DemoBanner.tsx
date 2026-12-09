'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'

type Rubro = { codigo: string; nombre: string }

// Aviso fijo del sitio de demostración. Solo aparece en el subdominio 'demo'.
// En el teléfono va en una línea: el texto completo se abre al tocarlo.
// Con sesión trae además el selector de rubro: la demo se puede ver como la vería una
// empresa de rafting, cabalgatas, etc. (demo_cambiar_rubro: solo la demo, solo su admin).
export default function DemoBanner() {
  const [esDemo, setEsDemo] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const [rubros, setRubros] = useState<Rubro[]>([])
  const [rubro, setRubro] = useState('')
  const [cambiando, setCambiando] = useState(false)

  useEffect(() => {
    if (window.location.hostname.split('.')[0] !== 'demo') return
    setEsDemo(true)
    const sb = createClient()
    // El banner vive en el layout y no se vuelve a montar al entrar: se recarga con la sesión
    const { data: { subscription } } = sb.auth.onAuthStateChange((_, sesion) => {
      if (!sesion) return setRubros([])  // sin sesión: solo el aviso
      setTimeout(() => Promise.all([sb.from('rubros').select('codigo, nombre').order('orden'), sb.rpc('mi_jerga')]).then(([r, j]) => {
        if (!r.data?.length || !j.data) return
        setRubros(r.data)
        setRubro((j.data as { codigo: string }).codigo)
      }))
    })
    return () => subscription.unsubscribe()
  }, [])
  if (!esDemo) return null

  const cambiar = async (codigo: string) => {
    setCambiando(true)
    const { error } = await createClient().rpc('demo_cambiar_rubro', { p_rubro: codigo })
    if (error) {
      setCambiando(false)
      return alert(error.message === 'sin permiso' ? 'Solo el usuario Admin de la demo puede cambiar el rubro.' : error.message)
    }
    location.reload()
  }

  return (
    <div className="w-full bg-[#ffd700] text-[#0d2b5c] text-xs sm:text-sm font-semibold px-4 py-2 flex items-center justify-center gap-3 flex-wrap print:hidden">
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className="min-w-0 text-center">
        {abierto ? (
          <span>
            Versión de demostración: todo lo que cargues aquí se borra cada 5 días. Si te sirve el
            sistema, escríbenos y lo dejamos funcionando para tu empresa.
          </span>
        ) : (
          <span className="flex items-center justify-center gap-1.5">
            <span className="truncate">Demo: se borra cada 5 días</span>
            <span aria-hidden className="opacity-70">▾</span>
          </span>
        )}
      </button>
      {rubros.length > 0 && (
        <label className="flex items-center gap-1.5 shrink-0">
          <span>Rubro:</span>
          <select value={rubro} disabled={cambiando} onChange={(e) => cambiar(e.target.value)}
            className="bg-white/70 border border-[#0d2b5c]/30 rounded-md px-1.5 py-0.5 font-semibold disabled:opacity-50">
            {rubros.map((r) => <option key={r.codigo} value={r.codigo}>{r.nombre}</option>)}
          </select>
        </label>
      )}
    </div>
  )
}
