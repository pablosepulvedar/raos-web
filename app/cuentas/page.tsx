'use client'

// Inicio de las finanzas personales (cuentas.reservaps.cl): cuánto hay, lo del mes,
// los atajos para anotar y el menú. Mismo esqueleto que el inicio de Reservaps.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import Cargando from '@/components/Cargando'
import { Cupo, FLUOR, LETRA, TIPOS_CUENTA, VERDE, VERDE_2, clp, type Cuenta } from './ui'

const supabase = createClient()

const menu = [
  { href: '/movimientos', emoji: '📒', titulo: 'Movimientos', descripcion: 'Todo lo anotado, mes a mes', from: '#24914c', to: '#136637', sombra: 'rgba(36,145,76,0.35)' },
  { href: '/mis-cuentas', emoji: '🏦', titulo: 'Mis cuentas', descripcion: 'Bancos, efectivo y tarjetas', from: '#2e8fb4', to: '#1d6a8a', sombra: 'rgba(46,143,180,0.35)' },
  { href: '/deudas', emoji: '🧾', titulo: 'Deudas', descripcion: 'Lo que se debe y sus abonos', from: '#e8833a', to: '#c2621a', sombra: 'rgba(232,131,58,0.35)' },
  { href: '/reportes', emoji: '📊', titulo: 'Reportes', descripcion: 'Ahorro, en qué se va y cómo vamos', from: '#8a5cc2', to: '#6a3fa0', sombra: 'rgba(138,92,194,0.35)' },
]

const atajos = [
  { tipo: 'gasto', emoji: '−', texto: 'Gasto', color: '#d9534f' },
  { tipo: 'ingreso', emoji: '+', texto: 'Ingreso', color: '#24914c' },
  { tipo: 'transferencia', emoji: '⇄', texto: 'Transferir', color: '#2e8fb4' },
]

export default function Inicio() {
  const router = useRouter()
  const [nombre, setNombre] = useState('')
  const [miembro, setMiembro] = useState<boolean | null>(null)
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [mes, setMes] = useState({ gastos: 0, ingresos: 0 })
  const [deuda, setDeuda] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser()
      if (u.user) {
        const { data: p } = await supabase.from('perfiles').select('nombre').eq('id', u.user.id).maybeSingle()
        setNombre(p?.nombre?.split(' ')[0] || u.user.email?.split('@')[0] || '')
      }
      const { data: es, error: e1 } = await supabase.rpc('es_miembro_caja')
      if (e1) return setError(e1.message)
      setMiembro(!!es)
      if (!es) return
      const inicio = new Date().toLocaleDateString('sv-SE').slice(0, 8) + '01'
      const [c, m, d] = await Promise.all([
        supabase.from('caja_saldos').select('*').eq('activa', true).order('orden').order('nombre'),
        supabase.from('caja_movimientos').select('tipo, monto').gte('fecha', inicio).neq('tipo', 'transferencia'),
        supabase.from('caja_deudas_saldo').select('saldo').gt('saldo', 0),
      ])
      const err = c.error ?? m.error ?? d.error
      if (err) return setError(err.message)
      setCuentas(c.data as Cuenta[])
      const suma = (t: string) => (m.data ?? []).filter(x => x.tipo === t).reduce((s, x) => s + Number(x.monto), 0)
      setMes({ gastos: suma('gasto'), ingresos: suma('ingreso') })
      setDeuda((d.data ?? []).reduce((s, x) => s + Number(x.saldo), 0))
    })()
  }, [])

  const salir = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const disponible = cuentas.filter(c => c.tipo !== 'credito').reduce((s, c) => s + Number(c.saldo), 0)
  const tarjetas = cuentas.filter(c => c.tipo === 'credito').reduce((s, c) => s + Number(c.saldo), 0)
  const nombreMes = new Date().toLocaleDateString('es-CL', { month: 'long' })

  return (
    <div className="flex-1 bg-[#eef6f1]" style={LETRA}>
      <header style={{ background: `linear-gradient(135deg, ${VERDE} 0%, ${VERDE_2} 100%)` }} className="pt-10 pb-8 px-6 shadow-lg">
        <div className="max-w-lg mx-auto flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/reservaps-logo.svg" alt="" className="w-16 h-16 rounded-2xl shadow-md shrink-0" />
          <div className="flex-1">
            <p className="text-xs font-bold tracking-widest uppercase" style={{ color: FLUOR }}>Cuentas de la casa</p>
            <h1 className="text-white text-xl font-extrabold mt-0.5">Hola{nombre && `, ${nombre}`}</h1>
            <p className="text-[#a9dcc4] text-sm">Pablo y Bárbara</p>
          </div>
          <button onClick={salir}
            className="text-[#a9dcc4] text-sm hover:text-white transition-colors shrink-0 border border-[#a9dcc4]/40 hover:border-white/60 px-3 py-1.5 rounded-lg">
            Salir →
          </button>
        </div>

        {miembro && (
          <div className="max-w-lg -mx-3 sm:mx-auto mt-6 grid grid-cols-3 gap-1.5 text-center">
            {[
              ['Disponible', disponible],
              ['Tarjetas', tarjetas],
              ['Deudas', -deuda],
            ].map(([t, v]) => (
              <div key={t as string} className="bg-white/10 rounded-xl py-4 px-1">
                <p className="text-[11px] text-[#a9dcc4] uppercase tracking-wider font-semibold">{t}</p>
                <p className="text-[15px] sm:text-lg font-extrabold mt-1 whitespace-nowrap tracking-tight tabular-nums" style={{ color: (v as number) < 0 ? '#ffb4a8' : FLUOR }}>{clp(v as number)}</p>
              </div>
            ))}
          </div>
        )}
      </header>

      <main className="max-w-lg mx-auto px-5 pt-6 pb-10">
        {error && <p className="p-3 rounded-xl bg-red-100 text-red-700 text-sm mb-4">{error}</p>}
        {!error && miembro === null && <Cargando />}
        {miembro === false && <p className="text-[#5a6b61] text-center py-10">Esta sección es privada.</p>}

        {miembro && (
          <>
            {/* Lo que más se hace: anotar */}
            <div className="grid grid-cols-3 gap-3">
              {atajos.map(a => (
                <Link key={a.tipo} href={cuentas.length ? `/movimiento?tipo=${a.tipo}` : '/mis-cuentas?nueva=1'}
                  className="bg-white rounded-2xl py-4 flex flex-col items-center gap-1.5 shadow-sm border border-[#dde7e0] hover:scale-[1.02] transition">
                  <span className="w-11 h-11 rounded-full text-white text-2xl font-bold flex items-center justify-center" style={{ background: a.color }}>{a.emoji}</span>
                  <span className="text-sm font-bold text-[#16241c]">{a.texto}</span>
                </Link>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-[#dde7e0] shadow-sm mt-4 px-4 py-3 flex justify-between text-sm">
              <span className="text-[#5a6b61] capitalize">En {nombreMes}</span>
              <span><span className="text-[#5a6b61]">gastado </span><b className="text-[#d9534f]">{clp(mes.gastos)}</b></span>
              <span><span className="text-[#5a6b61]">entró </span><b className="text-[#24914c]">{clp(mes.ingresos)}</b></span>
            </div>

            <p className="text-xs font-bold text-[#24914c] mt-7 mb-3 tracking-wider uppercase">Menú principal</p>
            <div className="flex flex-col gap-3">
              {menu.map(item => (
                <Link key={item.href} href={item.href}
                  style={{ background: `linear-gradient(135deg, ${item.from} 0%, ${item.to} 100%)`, boxShadow: `0 4px 16px ${item.sombra}` }}
                  className="flex items-center gap-4 px-5 py-4 rounded-2xl hover:opacity-95 hover:scale-[1.01] transition-all duration-150">
                  <span className="text-3xl">{item.emoji}</span>
                  <div className="flex-1">
                    <p className="text-base font-bold text-white">{item.titulo}</p>
                    <p className="text-xs mt-0.5 text-white/80">{item.descripcion}</p>
                  </div>
                  <span className="text-lg text-white/80">›</span>
                </Link>
              ))}
            </div>

            <p className="text-xs font-bold text-[#24914c] mt-7 mb-3 tracking-wider uppercase">Saldos</p>
            {cuentas.length === 0 && (
              <Link href="/mis-cuentas?nueva=1" className="block bg-white rounded-2xl border-2 border-dashed border-[#24914c]/40 p-5 text-center text-[#06513a] font-semibold">
                Crea tu primera cuenta (banco, efectivo o tarjeta) para empezar a anotar →
              </Link>
            )}
            <div className="flex flex-col gap-2">
              {[...cuentas].sort((a, b) => Number(a.tipo === 'credito') - Number(b.tipo === 'credito') || (a.tipo === 'credito' ? Number(a.saldo) - Number(b.saldo) : Number(b.saldo) - Number(a.saldo))).map(c => (
                <Link key={c.id} href={`/movimientos?cuenta=${c.id}`} className="bg-white rounded-xl border border-[#dde7e0] px-4 py-3 flex items-center gap-3 hover:border-[#24914c]/50">
                  <span className="text-xl">{TIPOS_CUENTA[c.tipo].split(' ')[0]}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-[#16241c] truncate">{c.nombre}</span>
                    <Cupo c={c} />
                  </span>
                  <span className={`font-bold ${c.saldo < 0 ? 'text-[#d9534f]' : 'text-[#06513a]'}`}>{clp(Number(c.saldo))}</span>
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
