import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { slugDelHost } from '@/lib/empresa-host'

// Reserva desde la página pública del cliente (/reservar). Sin sesión: la empresa
// sale del subdominio, nunca de lo que mande el navegador. Toda la validación vive
// en reserva_web() (la base).

const error = (texto: string, status = 400) => NextResponse.json({ error: texto }, { status })

async function empresaDe(request: Request) {
  const slug = slugDelHost(request.headers.get('host'))
  if (!slug) return null
  const admin = createAdminClient()
  const [{ data: pub }, { data: id }] = await Promise.all([
    admin.rpc('empresa_publica', { p_slug: slug }),
    admin.rpc('empresa_por_slug', { p_slug: slug }),
  ])
  const e = (pub as { nombre: string; logo_url: string | null; color: string | null }[] | null)?.[0]
  if (!e || !id) return null   // empresa_publica solo devuelve las activas
  return { admin, slug, id: id as string, ...e }
}

// GET ?fecha=YYYY-MM-DD -> horarios con lugares libres y servicios
export async function GET(request: Request) {
  const emp = await empresaDe(request)
  if (!emp) return error('No existe', 404)
  const fecha = new URL(request.url).searchParams.get('fecha') ?? ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return error('fecha debe ser YYYY-MM-DD')

  const { data, error: err } = await emp.admin.rpc('reserva_web_catalogo', { p_empresa: emp.id, p_fecha: fecha })
  if (err) return error('No se pudo leer la disponibilidad', 500)
  return NextResponse.json({
    empresa: { nombre: emp.nombre, logo_url: emp.logo_url, color: emp.color },
    ...data,
  })
}

// POST { nombre, telefono, fecha, horario_id, cantidad, servicios: [{id, cantidad}] }
export async function POST(request: Request) {
  const emp = await empresaDe(request)
  if (!emp) return error('No existe', 404)
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') return error('Datos inválidos')

  const { data, error: err } = await emp.admin.rpc('reserva_web', {
    p_empresa: emp.id,
    p_datos: {
      nombre: body.nombre, telefono: body.telefono, fecha: body.fecha,
      horario_id: body.horario_id, cantidad: body.cantidad, servicios: body.servicios,
    },
  })
  // P0001 = mensaje de validación de reserva_web, escrito para el cliente
  if (err) return error(err.code === 'P0001' ? err.message : 'No se pudo guardar la reserva', err.code === 'P0001' ? 400 : 500)
  const { id, total } = data as { id: number; total: number }
  return NextResponse.json({ id, total }, { status: 201 })
}
