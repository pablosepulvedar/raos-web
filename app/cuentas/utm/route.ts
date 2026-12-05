// GET /utm?mes=YYYY-MM (en cuentas.*): la UTM de ese mes según el SII.
// Va por el servidor porque el SII no deja que el navegador lo lea directo (CORS).
import { NextResponse } from 'next/server'
import { urlUtm, utmDelMes } from '@/lib/utm'

export async function GET(req: Request) {
  const mes = new URL(req.url).searchParams.get('mes') ?? ''
  if (!/^\d{4}-\d{2}$/.test(mes)) return NextResponse.json({ error: 'mes inválido' }, { status: 400 })
  const r = await fetch(urlUtm(mes)).catch(() => null)
  if (!r?.ok) return NextResponse.json({ error: 'No se pudo leer el SII' }, { status: 502 })
  const valor = utmDelMes(await r.text(), mes)
  if (!valor) return NextResponse.json({ error: 'El SII aún no publica la UTM de ese mes' }, { status: 404 })
  return NextResponse.json({ mes, valor, fuente: urlUtm(mes) })
}
