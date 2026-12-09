'use client'

// Dónde se hace la reserva (reservas.sitio_id). Solo aparece si la empresa tiene más de un
// sitio activo: con uno solo, la ficha toma ese. Vacío = el sitio del día o el de siempre.
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'

type Sitio = { id: number; nombre: string; comuna: string | null; region: string | null; predeterminado: boolean }

export default function SelectorSitio({ value, onChange, disabled, className, style, labelClassName }: {
  value: number | null; onChange: (id: number | null) => void; disabled?: boolean
  className?: string; style?: React.CSSProperties; labelClassName?: string
}) {
  const [sitios, setSitios] = useState<Sitio[]>([])
  useEffect(() => {
    createClient().from('sitios').select('id, nombre, comuna, region, predeterminado').eq('activo', true)
      .order('predeterminado', { ascending: false }).order('nombre')
      .then(({ data }) => setSitios((data ?? []) as Sitio[]))
  }, [])
  if (sitios.length < 2 && !value) return null
  const siempre = sitios.find(s => s.predeterminado)
  return (
    <div className="mb-3">
      <label className={labelClassName}>Lugar</label>
      <select value={value ?? ''} disabled={disabled} onChange={e => onChange(e.target.value ? Number(e.target.value) : null)}
        className={className} style={style}>
        <option value="">{siempre ? `El de siempre (${siempre.nombre})` : 'Sin definir'}</option>
        {sitios.map(s => (
          <option key={s.id} value={s.id}>{s.nombre}{s.comuna || s.region ? ` · ${s.comuna ?? s.region}` : ''}</option>
        ))}
      </select>
    </div>
  )
}
