'use client'

// Finanzas personales (cuentas.reservaps.cl). Por ahora solo comprueba que el ruteo
// y el RLS funcionan: lista las cuentas con su saldo. Las pantallas de verdad vienen después.
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Cargando from '@/components/Cargando'

const supabase = createClient()
const clp = (n: number) => `$${n.toLocaleString('es-CL')}`

type Cuenta = { id: number; nombre: string; tipo: string; saldo: number; activa: boolean }

export default function Cuentas() {
  const [cuentas, setCuentas] = useState<Cuenta[] | null>(null)
  const [miembro, setMiembro] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      supabase.rpc('es_miembro_caja'),
      supabase.from('caja_saldos').select('id, nombre, tipo, saldo, activa').order('orden').order('nombre'),
    ]).then(([m, c]) => {
      if (m.error || c.error) return setError((m.error ?? c.error)!.message)
      setMiembro(!!m.data)
      setCuentas(c.data as Cuenta[])
    })
  }, [])

  return (
    <main className="max-w-xl mx-auto w-full px-5 py-8">
      <h1 className="text-2xl font-bold text-[#0d2b5c] mb-5">Cuentas</h1>
      {error && <p className="p-3 rounded-lg bg-red-100 text-red-700 text-sm">{error}</p>}
      {!error && miembro === null && <Cargando />}
      {miembro === false && <p className="text-gray-600">Esta sección es privada.</p>}
      {miembro && cuentas?.length === 0 && <p className="text-gray-600">Todavía no hay cuentas.</p>}
      {miembro && cuentas?.map(c => (
        <div key={c.id} className="flex justify-between bg-white border border-[#d4e6f5] rounded-xl p-4 mb-2">
          <span className="font-semibold text-[#0d2b5c]">{c.nombre} <span className="text-xs text-gray-500 font-normal">{c.tipo}</span></span>
          <span className={`font-bold ${c.saldo < 0 ? 'text-red-700' : 'text-[#0d2b5c]'}`}>{clp(c.saldo)}</span>
        </div>
      ))}
    </main>
  )
}
