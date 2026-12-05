'use client'

// Anotar un gasto, un ingreso o una transferencia (?tipo=...), o corregir uno (?id=...).
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import Cargando from '@/components/Cargando'
import InputMonto from '@/components/InputMonto'
import { Aviso, CATEGORIAS, Pantalla, btn, btnSec, campo, clp, etiqueta, hoy, utmDe, type Cuenta, type Movimiento } from '../ui'

const supabase = createClient()
type Tipo = Movimiento['tipo']
const TIPOS: { tipo: Tipo; texto: string; color: string }[] = [
  { tipo: 'gasto', texto: 'Gasto', color: '#d9534f' },
  { tipo: 'ingreso', texto: 'Ingreso', color: '#24914c' },
  { tipo: 'transferencia', texto: 'Transferencia', color: '#2e8fb4' },
]

export default function AnotarMovimiento() {
  const router = useRouter()
  const [id, setId] = useState<number | null>(null)
  const [cuentas, setCuentas] = useState<Cuenta[] | null>(null)
  const [usadas, setUsadas] = useState<string[]>([])  // categorías ya anotadas, para sugerirlas
  const [tipo, setTipo] = useState<Tipo>('gasto')
  const [monto, setMonto] = useState('')
  const [cuenta, setCuenta] = useState('')
  const [destino, setDestino] = useState('')
  const [fecha, setFecha] = useState(hoy())
  const [categoria, setCategoria] = useState('')
  const [comentario, setComentario] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [calculo, setCalculo] = useState<string | null>(null)

  useEffect(() => {
    (async () => {
      const q = new URLSearchParams(location.search)
      const [c, cats] = await Promise.all([
        supabase.from('caja_saldos').select('*').eq('activa', true).order('orden').order('nombre'),
        supabase.from('caja_movimientos').select('categoria').not('categoria', 'is', null).order('creado_at', { ascending: false }).limit(300),
      ])
      if (c.error) return setMsg(c.error.message)
      const lista = c.data as Cuenta[]
      setUsadas([...new Set((cats.data ?? []).map(x => x.categoria as string))])
      const editar = Number(q.get('id'))
      if (editar) {
        const { data: m, error } = await supabase.from('caja_movimientos').select('*').eq('id', editar).single()
        if (error) return setMsg(error.message)
        const mov = m as Movimiento
        // Si la cuenta del movimiento está desactivada igual tiene que aparecer
        const faltan = [mov.cuenta_id, mov.cuenta_destino_id].filter(x => x && !lista.some(l => l.id === x))
        if (faltan.length) {
          const { data: extra } = await supabase.from('caja_saldos').select('*').in('id', faltan)
          lista.push(...((extra ?? []) as Cuenta[]))
        }
        setId(mov.id); setTipo(mov.tipo); setMonto(String(mov.monto)); setCuenta(String(mov.cuenta_id))
        setDestino(mov.cuenta_destino_id ? String(mov.cuenta_destino_id) : ''); setFecha(mov.fecha)
        setCategoria(mov.categoria ?? ''); setComentario(mov.comentario ?? '')
      } else {
        const t = q.get('tipo') as Tipo | null
        if (t && TIPOS.some(x => x.tipo === t)) setTipo(t)
        const c0 = q.get('cuenta') ?? String(lista[0]?.id ?? '')
        setCuenta(c0)
        setDestino(String(lista.find(l => String(l.id) !== c0)?.id ?? ''))
      }
      setCuentas(lista)
    })()
  }, [])

  // Categoría en UTM (Pensión): monto = UTM × valor de la UTM del mes de la fecha, según el SII.
  // Al corregir uno ya anotado no se pisa el monto: solo se muestra el cálculo.
  useEffect(() => {
    const utm = tipo === 'gasto' ? utmDe(categoria) : null
    if (!utm) return setCalculo(null)
    let vigente = true
    setCalculo('Buscando la UTM en el SII…')
    fetch(`/utm?mes=${fecha.slice(0, 7)}`).then(r => r.json()).then(j => {
      if (!vigente) return
      if (j.error) return setCalculo(`${j.error}: escribe el monto a mano.`)
      const total = Math.round(utm * j.valor)
      if (!id) setMonto(String(total))
      const mes = new Date(`${j.mes}-15T12:00`).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })
      setCalculo(`${utm.toLocaleString('es-CL', { maximumFractionDigits: 5 })} UTM × ${clp(j.valor)} (UTM de ${mes}, SII) = ${clp(total)}`)
    }).catch(() => vigente && setCalculo('No se pudo leer la UTM: escribe el monto a mano.'))
    return () => { vigente = false }
  }, [tipo, categoria, fecha, id])

  // Vuelve a donde estaba (inicio o la lista); si entró directo, al inicio
  const volver = () => (history.length > 1 ? router.back() : router.push('/'))

  const guardar = async () => {
    setMsg(null)
    if (!Number(monto)) return setMsg('Falta el monto.')
    if (!cuenta) return setMsg('Elige la cuenta.')
    if (tipo === 'transferencia' && (!destino || destino === cuenta)) return setMsg('Elige a qué otra cuenta va.')
    setOcupado(true)
    const datos = {
      tipo, monto: Number(monto), cuenta_id: Number(cuenta), fecha,
      cuenta_destino_id: tipo === 'transferencia' ? Number(destino) : null,
      categoria: tipo === 'transferencia' ? null : categoria.trim() || null,
      comentario: comentario.trim() || null,
    }
    const { error } = id
      ? await supabase.from('caja_movimientos').update(datos).eq('id', id)
      : await supabase.from('caja_movimientos').insert(datos)
    setOcupado(false)
    if (error) return setMsg(error.message)
    volver()
  }

  const borrar = async () => {
    if (!id || !confirm('¿Borrar este movimiento?')) return
    const { error } = await supabase.from('caja_movimientos').delete().eq('id', id)
    if (error) return setMsg(error.message)
    volver()
  }

  const color = TIPOS.find(t => t.tipo === tipo)!.color
  const sugeridas = [...new Set([...usadas, ...CATEGORIAS[tipo]])]

  return (
    <Pantalla titulo={id ? 'Corregir movimiento' : 'Anotar'}>
      {!cuentas && !msg && <Cargando />}
      {msg && <Aviso>{msg}</Aviso>}
      {cuentas && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1 bg-white rounded-xl p-1 border border-[#dde7e0]">
            {TIPOS.map(t => (
              <button key={t.tipo} onClick={() => setTipo(t.tipo)}
                className="py-2.5 rounded-lg text-sm font-bold transition"
                style={tipo === t.tipo ? { background: t.color, color: '#fff' } : { color: '#5a6b61' }}>
                {t.texto}
              </button>
            ))}
          </div>

          <div>
            <label className={etiqueta}>Monto</label>
            <InputMonto className={`${campo} text-3xl font-extrabold text-center`} style={{ color }} value={monto} onChange={setMonto}
              placeholder="0" autoFocus={!id} inputMode="numeric" />
            {calculo && <p className="text-xs text-[#5a6b61] mt-1.5 text-center">{calculo}</p>}
          </div>

          <div className={tipo === 'transferencia' ? 'grid grid-cols-2 gap-3' : ''}>
            <div>
              <label className={etiqueta}>{tipo === 'transferencia' ? 'Sale de' : tipo === 'ingreso' ? 'Entra a' : 'Pagado con'}</label>
              <select className={campo} value={cuenta} onChange={e => setCuenta(e.target.value)}>
                {cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </div>
            {tipo === 'transferencia' && (
              <div>
                <label className={etiqueta}>Va a</label>
                <select className={campo} value={destino} onChange={e => setDestino(e.target.value)}>
                  <option value="">—</option>
                  {cuentas.filter(c => String(c.id) !== cuenta).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
            )}
          </div>

          {tipo !== 'transferencia' && (
            <div>
              <label className={etiqueta}>Categoría</label>
              <input className={campo} list="categorias" value={categoria} onChange={e => setCategoria(e.target.value)} placeholder="Supermercado, Casa..." />
              <datalist id="categorias">{sugeridas.map(c => <option key={c} value={c} />)}</datalist>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {sugeridas.slice(0, 8).map(c => (
                  <button key={c} type="button" onClick={() => setCategoria(c)}
                    className={`text-xs px-2.5 py-1 rounded-full border ${categoria === c ? 'bg-[#06513a] text-[#c6ff3a] border-[#06513a]' : 'border-[#b9d8c5] text-[#06513a] bg-white'}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={etiqueta}>Fecha</label>
              <input type="date" className={campo} value={fecha} onChange={e => setFecha(e.target.value)} />
            </div>
            <div>
              <label className={etiqueta}>Comentario</label>
              <input className={campo} value={comentario} onChange={e => setComentario(e.target.value)} placeholder="Opcional" />
            </div>
          </div>

          <button className={`${btn} w-full text-lg`} disabled={ocupado} onClick={guardar}>
            {ocupado ? 'Guardando…' : id ? 'Guardar cambios' : 'Anotar'}
          </button>
          {id && <button className={`${btnSec} w-full !text-red-700 !border-red-200`} onClick={borrar}>Borrar movimiento</button>}
        </div>
      )}
    </Pantalla>
  )
}
