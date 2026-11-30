'use client'

// Deudas y sus abonos. Un abono pagado desde una cuenta descuenta de esa cuenta
// (caja_saldos): no hay que anotar además un gasto, o se cuenta dos veces.
import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Cargando from '@/components/Cargando'
import InputMonto from '@/components/InputMonto'
import { Aviso, Pantalla, btn, btnSec, caja, campo, clp, dia, etiqueta, hoy, type Cuenta } from '../ui'

const supabase = createClient()

type Deuda = { id: number; nombre: string; acreedor: string | null; total: number; fecha: string; comentario: string | null; abonado: number; saldo: number }
type Abono = { id: number; deuda_id: number; fecha: string; monto: number; cuenta_id: number | null; comentario: string | null }

export default function Deudas() {
  const [deudas, setDeudas] = useState<Deuda[] | null>(null)
  const [abonos, setAbonos] = useState<Abono[]>([])
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [abierta, setAbierta] = useState<number | null>(null)
  const [editando, setEditando] = useState<Deuda | 'nueva' | null>(null)
  const [verPagadas, setVerPagadas] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    const [d, a, c] = await Promise.all([
      supabase.from('caja_deudas_saldo').select('*').order('fecha', { ascending: false }),
      supabase.from('caja_deuda_abonos').select('*').order('fecha', { ascending: false }),
      supabase.from('caja_cuentas').select('*').order('orden').order('nombre'),
    ])
    const err = d.error ?? a.error ?? c.error
    if (err) return setError(err.message)
    setDeudas(d.data as Deuda[]); setAbonos(a.data as Abono[]); setCuentas(c.data as Cuenta[])
  }, [])
  useEffect(() => { cargar() }, [cargar])

  const pendientes = (deudas ?? []).filter(d => Number(d.saldo) > 0)
  const pagadas = (deudas ?? []).filter(d => Number(d.saldo) <= 0)
  const totalPendiente = pendientes.reduce((s, d) => s + Number(d.saldo), 0)

  const tarjeta = (d: Deuda) => {
    const pct = Math.min(100, Math.round(Number(d.abonado) / Number(d.total) * 100))
    if (editando !== 'nueva' && editando?.id === d.id)
      return <FormDeuda key={d.id} deuda={d} alCerrar={() => setEditando(null)} alGuardar={() => { setEditando(null); cargar() }} />
    return (
      <div key={d.id} className={caja}>
        <button className="w-full text-left" onClick={() => setAbierta(abierta === d.id ? null : d.id)}>
          <div className="flex items-baseline gap-2">
            <p className="font-bold text-[#16241c] flex-1 truncate">{d.nombre}</p>
            <p className={`font-extrabold ${Number(d.saldo) > 0 ? 'text-[#c2621a]' : 'text-[#24914c]'}`}>{Number(d.saldo) > 0 ? clp(Number(d.saldo)) : 'Pagada ✓'}</p>
          </div>
          <p className="text-xs text-[#5a6b61]">{d.acreedor && <>{d.acreedor} · </>}abonado {clp(Number(d.abonado))} de {clp(Number(d.total))}</p>
          <div className="h-2 rounded-full bg-[#eef2ef] mt-2 overflow-hidden">
            <div className="h-full rounded-full bg-[#24914c]" style={{ width: `${pct}%` }} />
          </div>
        </button>
        {abierta === d.id && (
          <div className="mt-4 space-y-3">
            {Number(d.saldo) > 0 && <FormAbono deuda={d} cuentas={cuentas.filter(c => c.activa)} alGuardar={cargar} />}
            {d.comentario && <p className="text-sm text-[#5a6b61] italic">{d.comentario}</p>}
            <div className="divide-y divide-[#eef2ef]">
              {abonos.filter(a => a.deuda_id === d.id).map(a => (
                <div key={a.id} className="flex items-center gap-2 py-2 text-sm">
                  <span className="text-[#5a6b61] w-24 shrink-0 capitalize">{dia(a.fecha)}</span>
                  <span className="flex-1 truncate text-[#5a6b61]">{[cuentas.find(c => c.id === a.cuenta_id)?.nombre, a.comentario].filter(Boolean).join(' · ') || '—'}</span>
                  <span className="font-bold text-[#24914c]">{clp(Number(a.monto))}</span>
                  <button className="text-red-700 px-1" aria-label="Borrar abono" onClick={async () => {
                    if (!confirm('¿Borrar este abono?')) return
                    const { error } = await supabase.from('caja_deuda_abonos').delete().eq('id', a.id)
                    if (error) alert(error.message); else cargar()
                  }}>✕</button>
                </div>
              ))}
            </div>
            <button className={`${btnSec} w-full`} onClick={() => setEditando(d)}>Editar deuda</button>
          </div>
        )}
      </div>
    )
  }

  return (
    <Pantalla titulo="Deudas" accion={
      <button onClick={() => setEditando('nueva')} aria-label="Nueva deuda"
        className="w-10 h-10 rounded-full bg-[#c6ff3a] text-[#06513a] text-2xl font-bold flex items-center justify-center shadow">+</button>
    }>
      {error && <Aviso>{error}</Aviso>}
      {!deudas && !error && <Cargando />}
      {deudas && (
        <>
          <div className="bg-white rounded-2xl border border-[#dde7e0] p-4 mb-4 text-center">
            <p className="text-xs uppercase tracking-wider text-[#5a6b61] font-semibold">Falta pagar</p>
            <p className="text-3xl font-extrabold text-[#c2621a]">{clp(totalPendiente)}</p>
            <p className="text-xs text-[#5a6b61]">{pendientes.length} {pendientes.length === 1 ? 'deuda' : 'deudas'}</p>
          </div>
          {editando === 'nueva' && <FormDeuda alCerrar={() => setEditando(null)} alGuardar={() => { setEditando(null); cargar() }} />}
          {deudas.length === 0 && editando !== 'nueva' && <p className="text-center text-[#5a6b61] py-6">Sin deudas anotadas. 🎉</p>}
          <div className="flex flex-col gap-2">{pendientes.map(tarjeta)}</div>
          {pagadas.length > 0 && (
            <>
              <button className="text-sm font-semibold text-[#24914c] mt-5 mb-2" onClick={() => setVerPagadas(!verPagadas)}>
                {verPagadas ? '▲' : '▼'} Pagadas ({pagadas.length})
              </button>
              {verPagadas && <div className="flex flex-col gap-2">{pagadas.map(tarjeta)}</div>}
            </>
          )}
        </>
      )}
    </Pantalla>
  )
}

function FormAbono({ deuda, cuentas, alGuardar }: { deuda: Deuda; cuentas: Cuenta[]; alGuardar: () => void }) {
  const [monto, setMonto] = useState('')
  const [cuenta, setCuenta] = useState(String(cuentas[0]?.id ?? ''))
  const [fecha, setFecha] = useState(hoy())
  const [comentario, setComentario] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const abonar = async () => {
    if (!Number(monto)) return setMsg('Falta el monto.')
    setOcupado(true)
    const { error } = await supabase.from('caja_deuda_abonos').insert({
      deuda_id: deuda.id, monto: Number(monto), fecha, cuenta_id: cuenta ? Number(cuenta) : null, comentario: comentario.trim() || null,
    })
    setOcupado(false)
    if (error) return setMsg(error.message)
    setMonto(''); setComentario(''); setMsg(null); alGuardar()
  }

  return (
    <div className="bg-[#f6fbf8] rounded-xl p-3 space-y-2 border border-[#dde7e0]">
      <p className="text-sm font-bold text-[#06513a]">Abonar</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <InputMonto className={campo} value={monto} onChange={setMonto} placeholder="Monto" />
          <button type="button" onClick={() => setMonto(String(deuda.saldo))} className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#24914c]">TODO</button>
        </div>
        <input type="date" className={campo} value={fecha} onChange={e => setFecha(e.target.value)} />
      </div>
      <select className={campo} value={cuenta} onChange={e => setCuenta(e.target.value)}>
        {cuentas.map(c => <option key={c.id} value={c.id}>Sale de {c.nombre}</option>)}
        <option value="">No sale de ninguna cuenta anotada</option>
      </select>
      <input className={campo} value={comentario} onChange={e => setComentario(e.target.value)} placeholder="Comentario (opcional)" />
      {msg && <Aviso>{msg}</Aviso>}
      <button className={`${btn} w-full`} disabled={ocupado} onClick={abonar}>{ocupado ? 'Guardando…' : 'Abonar'}</button>
    </div>
  )
}

function FormDeuda({ deuda, alCerrar, alGuardar }: { deuda?: Deuda; alCerrar: () => void; alGuardar: () => void }) {
  const [nombre, setNombre] = useState(deuda?.nombre ?? '')
  const [acreedor, setAcreedor] = useState(deuda?.acreedor ?? '')
  const [total, setTotal] = useState(deuda ? String(deuda.total) : '')
  const [fecha, setFecha] = useState(deuda?.fecha ?? hoy())
  const [comentario, setComentario] = useState(deuda?.comentario ?? '')
  const [msg, setMsg] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const guardar = async () => {
    if (!nombre.trim()) return setMsg('Ponle un nombre.')
    if (!Number(total)) return setMsg('Falta el total.')
    setOcupado(true)
    const datos = { nombre: nombre.trim(), acreedor: acreedor.trim() || null, total: Number(total), fecha, comentario: comentario.trim() || null }
    const { error } = deuda
      ? await supabase.from('caja_deudas').update(datos).eq('id', deuda.id)
      : await supabase.from('caja_deudas').insert(datos)
    setOcupado(false)
    if (error) return setMsg(error.message)
    alGuardar()
  }
  const borrar = async () => {
    if (!deuda || !confirm(`¿Borrar la deuda ${deuda.nombre} y todos sus abonos?`)) return
    const { error } = await supabase.from('caja_deudas').delete().eq('id', deuda.id)
    if (error) return setMsg(error.message)
    alGuardar()
  }

  return (
    <div className={`${caja} space-y-3 mb-3 border-[#24914c]/40`}>
      <div>
        <label className={etiqueta}>Qué se debe</label>
        <input className={campo} value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Crédito auto, préstamo..." autoFocus />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={etiqueta}>A quién</label>
          <input className={campo} value={acreedor} onChange={e => setAcreedor(e.target.value)} placeholder="Opcional" />
        </div>
        <div>
          <label className={etiqueta}>Total</label>
          <InputMonto className={campo} value={total} onChange={setTotal} placeholder="0" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={etiqueta}>Desde</label>
          <input type="date" className={campo} value={fecha} onChange={e => setFecha(e.target.value)} />
        </div>
        <div>
          <label className={etiqueta}>Comentario</label>
          <input className={campo} value={comentario} onChange={e => setComentario(e.target.value)} placeholder="Opcional" />
        </div>
      </div>
      {msg && <Aviso>{msg}</Aviso>}
      <div className="flex gap-2">
        {deuda && <button className="text-red-700 text-sm font-semibold px-2" onClick={borrar}>Borrar</button>}
        <button className={`${btnSec} ml-auto`} onClick={alCerrar}>Cancelar</button>
        <button className={btn} disabled={ocupado} onClick={guardar}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </div>
  )
}
