import { NextResponse, type NextRequest } from 'next/server'
import { hostConocido } from '@/lib/hosts'
import { anularSesion, leerSesion, sesionVencida } from '@/lib/sesion'

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname

  // Un subdominio que no es de nadie no merece ejecutar la aplicación
  if (!(await hostConocido(request.headers.get('host') ?? ''))) {
    return new NextResponse('No existe', { status: 404 })
  }
  const isLoginPage = path === '/login'

  // cuentas.<dominio> son las finanzas personales de Pablo y Bárbara, no una empresa.
  // Ese host solo sirve /cuentas/* (y el login); desde un host de empresa esas rutas no existen.
  const esCuentas = (request.headers.get('host') ?? '').split('.')[0] === 'cuentas'
  if (!esCuentas && (path === '/cuentas' || path.startsWith('/cuentas/'))) {
    return new NextResponse('No existe', { status: 404 })
  }

  // La ficha de riesgo la abre el pasajero sin sesión, con su token
  if (path.startsWith('/ficha/') || path === '/api/ficha') return NextResponse.next()

  // El alta de una empresa nueva: el cliente todavía no tiene cuenta, entra con su token
  if (path.startsWith('/alta/') || path === '/api/alta') return NextResponse.next()

  // API pública de integración: autentica con su propio token Bearer, no con sesión.
  // Su documentación es pública para que el desarrollador del cliente la lea sin cuenta.
  if (path.startsWith('/api/v1/') || path === '/docs/api') return NextResponse.next()

  // La vuelta de Google llega a un host fijo y sin cookie de sesión: la empresa
  // viene en el state firmado (lib/google-calendar.ts)
  if (path === '/api/auth/google/callback') return NextResponse.next()

  // Mercado Pago avisa los pagos sin sesión; la empresa sale del subdominio
  if (path.startsWith('/api/pagos/webhook/')) return NextResponse.next()

  // La cookie de sesión de Supabase tiene el formato sb-<project-ref>-auth-token
  const hasSession = request.cookies.getAll().some(
    (c) => c.name.startsWith('sb-') && c.name.endsWith('-auth-token')
  )

  // admin.<dominio> no es una empresa: entra al panel del superadmin
  const esAdmin = (request.headers.get('host') ?? '').split('.')[0] === 'admin'

  // Pasadas 24 h desde que entró, la sesión se cierra aunque se haya ido renovando
  const sesion = hasSession ? leerSesion(request.cookies.getAll()) : null
  if (sesion && sesionVencida(sesion.access_token)) {
    await anularSesion(sesion)
    const res = path.startsWith('/api/')
      ? NextResponse.json({ error: 'Sesión vencida' }, { status: 401 })
      : NextResponse.redirect(new URL('/login?expirada=1', request.url))
    for (const c of request.cookies.getAll()) if (c.name.startsWith('sb-')) res.cookies.delete(c.name)
    return res
  }

  if (!hasSession && !isLoginPage) {
    // A una llamada de API se le responde, no se le redirige: quien la hizo espera JSON
    if (path.startsWith('/api/')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (hasSession && isLoginPage) {
    return NextResponse.redirect(new URL(esAdmin ? '/admin' : '/', request.url))
  }

  // En cuentas.* la URL queda limpia (cuentas.reservaps.cl/) y por dentro se sirve /cuentas.
  // Todo lo demás de la app (reservas, pilotos, API de empresa) cae en /cuentas/... y no existe.
  if (esCuentas && !isLoginPage && path !== '/cuentas' && !path.startsWith('/cuentas/')) {
    return NextResponse.rewrite(new URL(`/cuentas${path === '/' ? '' : path}${request.nextUrl.search}`, request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|logo.jpg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
