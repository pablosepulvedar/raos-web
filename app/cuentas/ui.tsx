'use client'

// Piezas compartidas de las finanzas personales (cuentas.reservaps.cl).
// Mismo esqueleto que Reservaps (cabecera con degradado, volver redondo, tarjetas
// de color) pero con los colores de la marca Reservaps: esmeralda y flúor.
import Volver from '@/components/Volver'

export const VERDE = '#06513a'
export const VERDE_2 = '#04402e'
export const FLUOR = '#c6ff3a'
// La de la landing de Reservaps. Va explícita: en globals.css --font-sans se apunta a sí
// misma y el navegador cae en Times.
export const LETRA = { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }

export type Cuenta = { id: number; nombre: string; tipo: 'banco' | 'efectivo' | 'credito'; saldo_inicial: number; orden: number; activa: boolean; saldo: number; cupo: number | null }
export type Movimiento = {
  id: number; fecha: string; tipo: 'gasto' | 'ingreso' | 'transferencia'; monto: number
  cuenta_id: number; cuenta_destino_id: number | null; categoria: string | null; comentario: string | null; autor: string
}

export const TIPOS_CUENTA = { banco: '🏦 Banco', efectivo: '💵 Efectivo', credito: '💳 Crédito' } as const

// Las de siempre, para partir; el campo acepta cualquier otra y después la sugiere
export const CATEGORIAS = {
  gasto: ['Pensión', 'Supermercado', 'Casa', 'Cuentas básicas', 'Transporte', 'Bencina', 'Salud', 'Comida fuera', 'Mascotas', 'Ropa', 'Ocio', 'Regalos', 'Educación', 'Otros'],
  ingreso: ['Sueldo', 'Honorarios', 'Ventas', 'Devolución', 'Otros'],
  transferencia: [],
}

// Gastos fijos en UTM: al elegir la categoría el monto se calcula con la UTM del mes (SII)
export const EN_UTM: Record<string, number> = { 'Pensión': 6.17351 }
const llano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()
export const utmDe = (categoria: string) => Object.entries(EN_UTM).find(([k]) => llano(k) === llano(categoria))?.[1] ?? null

export const clp = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('es-CL')}`
export const hoy = () => new Date().toLocaleDateString('sv-SE')
export const dia = (iso: string) => new Date(iso + 'T12:00').toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' })

export const campo = 'w-full border border-[#b9d8c5] rounded-xl p-3 text-base bg-white focus:outline-none focus:border-[#24914c] focus:ring-2 focus:ring-[#24914c]/20'
export const etiqueta = 'block text-xs font-bold text-[#06513a] mb-1 uppercase tracking-wide'
export const caja = 'bg-white border border-[#dde7e0] rounded-2xl p-4 shadow-sm'
export const btn = `bg-[#06513a] text-[#c6ff3a] font-bold py-3 px-5 rounded-xl hover:bg-[#04402e] active:scale-[0.98] transition disabled:opacity-50`
export const btnSec = 'border-2 border-[#06513a]/25 text-[#06513a] font-semibold py-2.5 px-4 rounded-xl hover:bg-[#eafff1] transition'

// Cabecera de las pantallas internas: volver, título y (opcional) un botón a la derecha
export function Pantalla({ titulo, volver = '/', accion, children }: {
  titulo: string; volver?: string; accion?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <div className="flex-1 bg-[#eef6f1]" style={LETRA}>
      <header style={{ background: `linear-gradient(135deg, ${VERDE} 0%, ${VERDE_2} 100%)` }} className="px-5 py-5 shadow-lg">
        <div className="max-w-lg mx-auto flex items-center gap-4">
          <Volver href={volver} className="text-white" />
          <h1 className="text-white text-xl font-bold flex-1 text-center">{titulo}</h1>
          <div className="w-10 flex justify-end">{accion}</div>
        </div>
      </header>
      <main className="max-w-lg mx-auto px-5 py-6 pb-24">{children}</main>
    </div>
  )
}

export function Aviso({ ok, children }: { ok?: boolean; children: React.ReactNode }) {
  return <p className={`p-3 rounded-xl text-sm mb-4 ${ok ? 'bg-[#eafff1] text-[#06513a]' : 'bg-red-100 text-red-700'}`}>{children}</p>
}

// Tarjeta de crédito: cuánto del cupo está ocupado (el saldo negativo) y cuánto queda
export function Cupo({ c }: { c: Cuenta }) {
  if (c.tipo !== 'credito' || !c.cupo) return null
  const ocupado = Math.max(0, -Number(c.saldo)), cupo = Number(c.cupo)
  return (
    <span className="block mt-1.5">
      <span className="block h-2 rounded-full bg-[#e3ece6] overflow-hidden">
        <span className="block h-full rounded-full" style={{ width: `${Math.min(100, ocupado / cupo * 100)}%`, background: ocupado > cupo ? '#d9534f' : '#c2621a' }} />
      </span>
      <span className="block text-xs text-[#5a6b61] mt-1">
        Ocupado <b className="text-[#c2621a]">{clp(ocupado)}</b> · Disponible <b className="text-[#06513a]">{clp(cupo - ocupado)}</b> de {clp(cupo)}
      </span>
    </span>
  )
}
