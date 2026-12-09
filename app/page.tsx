'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { May, useJerga } from '@/lib/jerga'
import { createClient } from '@/lib/supabase-browser'
import Cargando from '@/components/Cargando'
import { PERMISOS_REPORTE } from './reporte/reportes'

const menuItems = [
  {
    href: '/usuarios',
    emoji: '👥',
    titulo: 'Usuarios',
    descripcion: 'Agregar y gestionar usuarios',
    from: '#4fa3ff',
    to: '#2e6db4',
    texto: '#fff',
    subtexto: '#dceeff',
    sombra: 'rgba(79,163,255,0.35)',
  },
  {
    href: '/reservas',
    permiso: 'reservas',
    emoji: '📅',
    titulo: 'Reservas',
    descripcion: 'Ver y gestionar reservas',
    from: '#ffd700',
    to: '#e6a800',
    texto: '#0d2b5c',
    subtexto: '#2a4f85',
    sombra: 'rgba(255,215,0,0.35)',
  },
  {
    href: '/pilotos',
    permiso: 'pilotos',
    emoji: '🪂',
    titulo: 'Pilotos',
    descripcion: 'Ver y gestionar pagos de pilotos',
    from: '#2e6db4',
    to: '#1a4a85',
    texto: '#fff',
    subtexto: '#c8ddf5',
    sombra: 'rgba(46,109,180,0.4)',
  },
  {
    href: '/varios',
    permiso: 'varios',
    emoji: '⚙️',
    titulo: 'Varios',
    descripcion: 'Horarios, valores y roles',
    from: '#1a4a85',
    to: '#0d2b5c',
    texto: '#fff',
    subtexto: '#7aafd4',
    sombra: 'rgba(13,43,92,0.4)',
  },
  {
    href: '/calendar',
    permiso: 'calendar',
    emoji: '🗓️',
    titulo: 'Importar Calendar',
    descripcion: 'Importar reservas desde Google Calendar',
    from: '#34a853',
    to: '#1e7e34',
    texto: '#fff',
    subtexto: '#c8f0d4',
    sombra: 'rgba(52,168,83,0.35)',
  },
  {
    href: '/reporte',
    // Cada reporte es un permiso aparte: basta tener uno para ver la tarjeta
    permisos: PERMISOS_REPORTE,
    emoji: '📊',
    titulo: 'Reportería',
    descripcion: 'Cuadre del día, resúmenes por período y por piloto',
    from: '#b45309',
    to: '#78350f',
    texto: '#fff',
    subtexto: '#fde68a',
    sombra: 'rgba(180,83,9,0.35)',
  },
  {
    // La bitácora es de cada uno: no hace falta permiso, nadie ve la del otro.
    // Parapente: libro de vuelo. Rafting: libro de descensos (NCh2991). Los demás, aún no.
    href: '/mis-vuelos',
    propio: true,
    soloRubro: ['parapente', 'rafting'],
    emoji: '📒',
    titulo: 'Mi bitácora',
    descripcion: 'Tus vuelos, los de fuera y tus horas',
    from: '#0ea5e9',
    to: '#0369a1',
    texto: '#fff',
    subtexto: '#bae6fd',
    sombra: 'rgba(14,165,233,0.35)',
  },
  {
    // Herramienta propia de RAOS: en las demás empresas la tarjeta no existe
    href: '/porosidad',
    soloEmpresa: 'raos',
    soloAdmin: true,
    emoji: '🧪',
    titulo: 'Test de porosidad',
    descripcion: 'Genera el PDF del test para el cliente',
    from: '#7c3aed',
    to: '#5b21b6',
    texto: '#fff',
    subtexto: '#e9d5ff',
    sombra: 'rgba(124,58,237,0.35)',
  },
  {
    // Herramienta propia de ParapenteAndino: en las demás empresas la tarjeta no existe
    href: '/giftcards',
    soloEmpresa: 'parapenteandino',
    soloAdmin: true,
    emoji: '🎁',
    titulo: 'Giftcards',
    descripcion: 'Genera giftcards para regalar y márcalas al canjear',
    from: '#f08a3c',
    to: '#c2621a',
    texto: '#fff',
    subtexto: '#ffe4cc',
    sombra: 'rgba(240,138,60,0.35)',
  },
  {
    href: '/admin',
    emoji: '🛠️',
    titulo: 'Panel de empresas',
    descripcion: 'Empresas, usuarios y soporte (solo superadmin)',
    from: '#374151',
    to: '#111827',
    texto: '#fff',
    subtexto: '#d1d5db',
    sombra: 'rgba(17,24,39,0.35)',
    superOnly: true,
  },
]

export default function Home() {
  const router = useRouter()
  const j = useJerga()
  const [userName, setUserName] = useState('Usuario')
  const [esAdmin, setEsAdmin] = useState(true)
  // Secciones que sus roles le dejan ver (Varios > Roles). El admin las ve todas.
  const [permisos, setPermisos] = useState<Set<string>>(new Set())
  const [esSuper, setEsSuper] = useState(false)
  // en admin.<dominio> el superadmin opera sobre la empresa que eligio en el panel
  const [enAdmin, setEnAdmin] = useState(false)
  const [empresa, setEmpresa] = useState<{ nombre: string; logo_url: string | null; slug: string } | null>(null)
  // Solo se ofrece cambiar de empresa a quien trabaja en más de una
  const [variasEmpresas, setVariasEmpresas] = useState(false)
  // Las tarjetas dependen del rol: mostrarlas antes de saberlo hace que aparezcan
  // y desaparezcan solas
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const supabase = createClient()
        const { data, error } = await supabase.auth.getUser()
        if (error || !data.user) return

        const { data: profile } = await supabase
          .from('perfiles')
          .select('nombre, es_superadmin, perfil_roles(roles(nombre, restringido, permisos))')
          .eq('id', data.user.id)
          .single()

        // El perfil ya no cuelga de una empresa: la de turno la da el RLS, que
        // deja ver una sola fila en `empresas`.
        const { data: suEmpresa } = await supabase
          .from('empresas')
          .select('nombre, logo_url, slug')
          .maybeSingle()

        setEsSuper(!!profile?.es_superadmin)
        setEmpresa(suEmpresa ?? null)

        const { data: mias } = await supabase.rpc('mis_empresas')
        setVariasEmpresas((mias?.length ?? 0) > 1)
        setUserName(profile?.nombre || data.user.email?.split('@')[0] || 'Usuario')

        // restringido lo marca la tabla roles: no depende de como se llame el rol
        const restringidos: boolean[] = (profile?.perfil_roles ?? [])
          .map((pr: any) => pr.roles?.restringido === true)

        const soloRolesRestringidos =
          restringidos.length > 0 && restringidos.every(Boolean)
        setEsAdmin(!soloRolesRestringidos)
        setPermisos(new Set((profile?.perfil_roles ?? []).flatMap((pr: any) => pr.roles?.permisos ?? [])))
      } catch {
        // Sin acción
      } finally {
        setCargando(false)
      }
    }

    setEnAdmin(window.location.hostname.split('.')[0] === 'admin')
    fetchUser()
  }, [])

  const signOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <div className="flex-1" style={{ background: 'linear-gradient(160deg, #e8f2ff 0%, #d0e6ff 100%)' }}>
      {enAdmin && esSuper && (
        <div className="bg-[#ffd700] text-[#0d2b5c] px-5 py-2 flex items-center gap-3 text-sm">
          <span className="flex-1">
            Administrando <b>{empresa?.nombre ?? '...'}</b>
          </span>
          <Link href="/admin" className="font-bold underline shrink-0">Panel de empresas</Link>
        </div>
      )}

      {/* Header */}
      <header style={{ background: 'linear-gradient(135deg, #0d2b5c 0%, #1a4a85 100%)' }} className="pt-10 pb-8 px-6 shadow-lg">
        <div className="max-w-lg mx-auto flex items-center gap-4">
          <div className="w-16 h-16 rounded-full border-[3px] border-[#ffd700] overflow-hidden shrink-0 shadow-md">
            {empresa?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={empresa.logo_url} alt={`Logo ${empresa.nombre}`} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-white/10 flex items-center justify-center text-[#ffd700] text-2xl font-extrabold">
                {empresa?.nombre?.[0] ?? ''}
              </div>
            )}
          </div>
          <div className="flex-1">
            <p className="text-[#ffd700] text-xs font-bold tracking-widest uppercase">
              {empresa?.nombre ?? ''}
            </p>
            <h1 className="text-white text-xl font-extrabold mt-0.5">Bienvenido</h1>
            <p className="text-[#7aafd4] text-sm">{userName}</p>
            {/* Siempre visible: ahí vive el interruptor del banco de guías, y quien
                trabaja en una sola empresa también tiene que poder llegar */}
            <Link href="/empresas" className="text-[#ffd700] text-xs font-semibold hover:opacity-80">
              {variasEmpresas ? 'Cambiar de empresa →' : 'Mi cuenta →'}
            </Link>
          </div>
          <button
            onClick={signOut}
            className="text-[#7aafd4] text-sm hover:text-white transition-colors shrink-0 border border-[#7aafd4]/40 hover:border-white/60 px-3 py-1.5 rounded-lg"
          >
            Salir →
          </button>
        </div>
      </header>

      {/* Menú */}
      <main className="max-w-lg mx-auto px-5 pt-6 pb-8">
        <p className="text-xs font-bold text-[#2e6db4] mb-4 tracking-wider uppercase">
          Menú principal
        </p>

        {cargando && <Cargando />}

        <div className="flex flex-col gap-3">
          {!cargando && menuItems.map((item) =>
            item.href === '/pilotos'
              ? { ...item, emoji: j.codigo === 'rafting' ? '🛶' : item.emoji, titulo: May(j.operador_plural), descripcion: `Ver y gestionar pagos de ${j.operador_plural}` }
              : item.href === '/mis-vuelos'
              ? j.codigo === 'rafting'
                ? { ...item, titulo: 'Mi libro de descensos', descripcion: 'Tus bajadas en todas tus empresas' }
                : { ...item, descripcion: `Tus ${j.actividad_plural}, los de fuera y tus horas` }
              : item.href === '/reporte'
                ? { ...item, descripcion: `Cuadre del día, resúmenes por período y por ${j.operador}` }
                : item
          ).filter(item => (esAdmin || (item as any).propio || ((item as any).permiso && permisos.has((item as any).permiso))
              || ((item as any).permisos as string[] | undefined)?.some(x => permisos.has(x))) && !((item as any).superOnly && !esSuper)
            && (!(item as any).soloEmpresa || (item as any).soloEmpresa === empresa?.slug)
            && (!(item as any).soloRubro || [(item as any).soloRubro].flat().includes(j.codigo))
            && (!(item as any).soloAdmin || esAdmin)).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              style={{
                background: `linear-gradient(135deg, ${item.from} 0%, ${item.to} 100%)`,
                boxShadow: `0 4px 16px ${item.sombra}`,
              }}
              className="flex items-center gap-4 px-5 py-4 rounded-2xl hover:opacity-95 hover:scale-[1.01] transition-all duration-150"
            >
              <span className="text-3xl">{item.emoji}</span>
              <div className="flex-1">
                <p style={{ color: item.texto }} className="text-base font-bold">
                  {item.titulo}
                </p>
                <p style={{ color: item.subtexto }} className="text-xs mt-0.5">
                  {item.descripcion}
                </p>
              </div>
              <span style={{ color: item.subtexto }} className="text-lg">›</span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  )
}
