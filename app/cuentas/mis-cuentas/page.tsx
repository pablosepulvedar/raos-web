'use client'

// Bancos, efectivo y tarjetas. El saldo lo calcula la base (caja_saldos): acá se
// define el saldo con que parte cada una y se ordenan. ?nueva=1 abre el formulario.
import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Cargando from '@/components/Cargando'
import InputMonto from '@/components/InputMonto'
import { Aviso, Cupo, Pantalla, TIPOS_CUENTA, btn, btnSec, caja, campo, clp, etiqueta, type Cuenta } from '../ui'

const supabase = createClient()

export default function MisCuentas() {
  const [cuentas, setCuentas] = useState<Cuenta[] | null>(null)
  const [editando, setEditando] = useState<Cuenta | 'nueva' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from('caja_saldos').select('*').order('orden').order('nombre')
    if (error) setError(error.message)
    else setCuentas(data as Cuenta[])
  }, [])
  useEffect(() => {
    if (new URLSearchParams(location.search).has('nueva')) setEditando('nueva')
    cargar()
  }, [cargar])

  // Sube o baja una cuenta: renumera todas para que el orden quede parejo
  const mover = async (i: number, d: number) => {
    const lista = [...cuentas!]
    ;[lista[i], lista[i + d]] = [lista[i + d], lista[i]]
    setCuentas(lista)
    await Promise.all(lista.map((c, n) => supabase.from('caja_cuentas').update({ orden: n }).eq('id', c.id)))
  }

  return (
    <Pantalla titulo="Mis cuentas" accion={
      <button onClick={() => setEditando('nueva')} aria-label="Nueva cuenta"
        className="w-10 h-10 rounded-full bg-[#c6ff3a] text-[#06513a] text-2xl font-bold flex items-center justify-center shadow">+</button>
    }>
      {error && <Aviso>{error}</Aviso>}
      {!cuentas && !error && <Cargando />}
      {editando === 'nueva' && <Formulario alCerrar={() => setEditando(null)} alGuardar={() => { setEditando(null); cargar() }} orden={cuentas?.length ?? 0} />}

      {cuentas?.length === 0 && editando !== 'nueva' && <p className="text-center text-[#5a6b61] py-8">Todavía no hay cuentas. Crea la primera con el +.</p>}
      <div className="flex flex-col gap-2 mt-2">
        {cuentas?.map((c, i) => editando !== 'nueva' && editando?.id === c.id
          ? <Formulario key={c.id} cuenta={c} alCerrar={() => setEditando(null)} alGuardar={() => { setEditando(null); cargar() }} orden={c.orden} />
          : (
            <div key={c.id} className={`${caja} flex items-center gap-3 ${c.activa ? '' : 'opacity-50'}`}>
              <div className="flex flex-col">
                <button disabled={i === 0} onClick={() => mover(i, -1)} className="text-[#24914c] disabled:opacity-20 leading-none px-1" aria-label="Subir">▲</button>
                <button disabled={i === cuentas.length - 1} onClick={() => mover(i, 1)} className="text-[#24914c] disabled:opacity-20 leading-none px-1" aria-label="Bajar">▼</button>
              </div>
              <button className="flex-1 text-left min-w-0" onClick={() => setEditando(c)}>
                <p className="font-bold text-[#16241c] truncate">{c.nombre}{!c.activa && ' (desactivada)'}</p>
                <p className="text-xs text-[#5a6b61]">{TIPOS_CUENTA[c.tipo]} · partió con {clp(Number(c.saldo_inicial))}</p>
                <Cupo c={c} />
              </button>
              <span className={`font-extrabold ${c.saldo < 0 ? 'text-[#d9534f]' : 'text-[#06513a]'}`}>{clp(Number(c.saldo))}</span>
            </div>
          ))}
      </div>
    </Pantalla>
  )
}

function Formulario({ cuenta, orden, alCerrar, alGuardar }: { cuenta?: Cuenta; orden: number; alCerrar: () => void; alGuardar: () => void }) {
  const [nombre, setNombre] = useState(cuenta?.nombre ?? '')
  const [tipo, setTipo] = useState<Cuenta['tipo']>(cuenta?.tipo ?? 'banco')
  // En una tarjeta de crédito se escribe lo que se debe (positivo) y se guarda negativo
  const [saldo, setSaldo] = useState(String(Math.abs(Number(cuenta?.saldo_inicial ?? 0)) || ''))
  const [cupo, setCupo] = useState(String(cuenta?.cupo ?? ''))
  const [activa, setActiva] = useState(cuenta?.activa ?? true)
  const [msg, setMsg] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const guardar = async () => {
    if (!nombre.trim()) return setMsg('Ponle un nombre.')
    setOcupado(true)
    const datos = { nombre: nombre.trim(), tipo, activa, saldo_inicial: (tipo === 'credito' ? -1 : 1) * Number(saldo || 0), cupo: tipo === 'credito' && cupo ? Number(cupo) : null }
    const { error } = cuenta
      ? await supabase.from('caja_cuentas').update(datos).eq('id', cuenta.id)
      : await supabase.from('caja_cuentas').insert({ ...datos, orden })
    setOcupado(false)
    if (error) return setMsg(error.code === '23505' ? 'Ya hay una cuenta con ese nombre.' : error.message)
    alGuardar()
  }
  const borrar = async () => {
    if (!cuenta || !confirm(`¿Borrar la cuenta ${cuenta.nombre}?`)) return
    const { error } = await supabase.from('caja_cuentas').delete().eq('id', cuenta.id)
    if (error) return setMsg(error.code === '23503' ? 'Tiene movimientos anotados: desactívala en vez de borrarla.' : error.message)
    alGuardar()
  }

  return (
    <div className={`${caja} space-y-3 mb-2 border-[#24914c]/40`}>
      <div>
        <label className={etiqueta}>Nombre</label>
        <input className={campo} value={nombre} onChange={e => setNombre(e.target.value)} placeholder="BancoEstado, Billetera, Visa..." autoFocus />
      </div>
      <div>
        <label className={etiqueta}>Tipo</label>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(TIPOS_CUENTA) as Cuenta['tipo'][]).map(t => (
            <button key={t} type="button" onClick={() => setTipo(t)}
              className={`py-2.5 rounded-xl text-sm font-semibold border ${tipo === t ? 'bg-[#06513a] text-[#c6ff3a] border-[#06513a]' : 'bg-white text-[#06513a] border-[#b9d8c5]'}`}>
              {TIPOS_CUENTA[t]}
            </button>
          ))}
        </div>
      </div>
      {tipo === 'credito' && (
        <div>
          <label className={etiqueta}>Cupo</label>
          <InputMonto className={campo} value={cupo} onChange={setCupo} placeholder="0" />
          <p className="text-xs text-[#5a6b61] mt-1">El cupo total de la tarjeta.</p>
        </div>
      )}
      <div>
        <label className={etiqueta}>{tipo === 'credito' ? 'Deuda (lo ocupado hoy)' : 'Saldo al empezar'}</label>
        <InputMonto className={campo} value={saldo} onChange={setSaldo} placeholder="0" />
        <p className="text-xs text-[#5a6b61] mt-1">
          {tipo === 'credito' ? 'Lo ocupado de la tarjeta al empezar. Después suben los gastos con ella y bajan los pagos.' : 'Lo que había en la cuenta antes del primer movimiento anotado.'}
        </p>
      </div>
      {cuenta && (
        <label className="flex items-center gap-2 text-sm text-[#16241c]">
          <input type="checkbox" checked={activa} onChange={e => setActiva(e.target.checked)} className="w-5 h-5 accent-[#24914c]" />
          Activa (las desactivadas no se ofrecen al anotar)
        </label>
      )}
      {msg && <Aviso>{msg}</Aviso>}
      <div className="flex gap-2">
        {cuenta && <button className="text-red-700 text-sm font-semibold px-2" onClick={borrar}>Borrar</button>}
        <button className={`${btnSec} ml-auto`} onClick={alCerrar}>Cancelar</button>
        <button className={btn} disabled={ocupado} onClick={guardar}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </div>
  )
}
