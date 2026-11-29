'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toCanvas } from 'html-to-image'
import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { createClient } from '@/lib/supabase-browser'
import Volver from '@/components/Volver'
import Cargando from '@/components/Cargando'
import InputMonto from '@/components/InputMonto'

const supabase = createClient()

// Herramienta de ParapenteAndino: en las demás empresas la pantalla no existe
const EMPRESA_GIFTCARDS = 'parapenteandino'

type Giftcard = {
  id: number; codigo: string; empresa_id: string; servicio: string; monto: number | null
  para: string | null; de: string | null; mensaje: string | null; vence: string
  canjeada_at: string | null; canje_nota: string | null; creada_at: string
}

const clp = (n: number) => `$${n.toLocaleString('es-CL')}`
const dia = (iso: string) => new Date(iso.length === 10 ? iso + 'T12:00' : iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })
const hoy = () => new Date().toLocaleDateString('sv-SE')
const enUnAnio = () => { const d = new Date(); d.setFullYear(d.getFullYear() + 1); return d.toLocaleDateString('sv-SE') }
const estado = (g: Giftcard) =>
  g.canjeada_at ? { texto: 'Canjeada', color: 'bg-gray-200 text-gray-700' }
  : g.vence < hoy() ? { texto: 'Vencida', color: 'bg-red-100 text-red-700' }
  : { texto: 'Vigente', color: 'bg-green-100 text-green-700' }
const caja = 'bg-white border border-[#d4e6f5] rounded-xl p-4'
const campo = 'w-full border border-[#b0cce8] rounded-lg p-2 text-sm bg-white'
const etiqueta = 'block text-xs font-bold text-[#2e6db4] mb-1'
const btn = 'bg-[#1e5a96] text-white font-semibold py-2 px-4 rounded-lg hover:bg-[#174a82] disabled:opacity-60 text-sm'
const btnSec = 'border border-[#1e5a96] text-[#1e5a96] font-semibold py-2 px-3 rounded-lg hover:bg-[#e8f0f7] text-sm'

export default function Giftcards() {
  const [permitido, setPermitido] = useState<boolean | null>(null)
  const [cards, setCards] = useState<Giftcard[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [buscar, setBuscar] = useState('')
  const [nueva, setNueva] = useState(false)
  const [abrir, setAbrir] = useState<string | null>(null) // código de la que se muestra abierta

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from('giftcards').select('*').order('creada_at', { ascending: false })
    if (error) setError(error.message)
    else setCards(data as Giftcard[])
  }, [])
  // Solo ParapenteAndino, y dentro solo quien administra (el RLS lo exige igual)
  useEffect(() => {
    Promise.all([supabase.from('empresas').select('slug').maybeSingle(), supabase.rpc('puedo_administrar')])
      .then(([{ data }, { data: admin }]) => {
        const ok = data?.slug === EMPRESA_GIFTCARDS && !!admin
        setPermitido(ok)
        if (!ok) return
        // Llegó escaneando el QR de una giftcard: se muestra esa, lista para canjear
        const qr = new URLSearchParams(location.search).get('codigo')?.toUpperCase()
        if (qr) { setBuscar(qr); setAbrir(qr) }
        cargar()
      })
  }, [cargar])

  const q = buscar.trim().toLowerCase()
  const vistas = (cards ?? []).filter(g => !q || [g.codigo, g.para, g.de, g.servicio].some(t => t?.toLowerCase().includes(q)))

  return (
    <div className="min-h-screen bg-[#f8f9fa]">
      <header className="bg-[#0d2b5c] px-5 py-5 flex items-center gap-4">
        <Volver href="/" className="text-white" />
        <h1 className="text-white text-xl font-bold flex-1 text-center">🎁 Giftcards</h1>
        <div className="w-10" />
      </header>

      <main className="max-w-3xl mx-auto px-5 py-6 space-y-4">
        {error && <p className="p-3 rounded-lg bg-red-100 text-red-700 text-sm">{error}</p>}
        {permitido === false && <p className="text-sm text-gray-500 text-center py-6">Esta herramienta no está disponible.</p>}
        {permitido !== false && !cards && !error && <Cargando />}

        {cards && (
          <>
            {nueva
              ? <Nueva alCerrar={() => setNueva(false)} alGuardar={g => { setNueva(false); setAbrir(g.codigo); cargar() }} />
              : <button className={btn} onClick={() => setNueva(true)}>+ Nueva giftcard</button>}

            <input className={campo} placeholder="Buscar por código, nombre o servicio" value={buscar} onChange={e => setBuscar(e.target.value)} />

            {vistas.length === 0 && <p className="text-sm text-gray-500 text-center py-6">{q ? 'Ninguna calza con la búsqueda.' : 'Todavía no hay giftcards.'}</p>}
            {vistas.map(g => <Fila key={g.id} g={g} recien={g.codigo === abrir} alCambiar={cargar} />)}
          </>
        )}
      </main>
    </div>
  )
}

// Sirve para crear (sin `g`) y para editar una existente
function Nueva({ g, alCerrar, alGuardar }: { g?: Giftcard; alCerrar: () => void; alGuardar: (g: Giftcard) => void }) {
  const [servicio, setServicio] = useState(g?.servicio ?? '')
  const [monto, setMonto] = useState(g?.monto != null ? String(g.monto) : '')
  const [para, setPara] = useState(g?.para ?? '')
  const [de, setDe] = useState(g?.de ?? '')
  const [mensaje, setMensaje] = useState(g?.mensaje ?? '')
  const [vence, setVence] = useState(g?.vence ?? enUnAnio())
  const [msg, setMsg] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const guardar = async () => {
    if (!servicio.trim()) return setMsg('Falta qué se regala.')
    setOcupado(true)
    const datos = {
      servicio: servicio.trim(), monto: monto ? Number(monto) : null,
      para: para.trim() || null, de: de.trim() || null, mensaje: mensaje.trim() || null, vence,
    }
    const { data, error } = await (g
      ? supabase.from('giftcards').update(datos).eq('id', g.id)
      : supabase.from('giftcards').insert(datos)).select().single()
    setOcupado(false)
    if (error) return setMsg(error.message)
    alGuardar(data as Giftcard)
  }

  return (
    <div className={`${caja} space-y-3`}>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className={etiqueta}>Qué regala</label>
          <input className={campo} placeholder="Vuelo biplaza" value={servicio} onChange={e => setServicio(e.target.value)} />
        </div>
        <div>
          <label className={etiqueta}>Valor (opcional)</label>
          <InputMonto className={campo} value={monto} onChange={setMonto} />
        </div>
        <div>
          <label className={etiqueta}>Vence</label>
          <input type="date" className={campo} value={vence} min={g ? undefined : hoy()} onChange={e => setVence(e.target.value)} />
        </div>
        <div>
          <label className={etiqueta}>Para</label>
          <input className={campo} value={para} onChange={e => setPara(e.target.value)} />
        </div>
        <div>
          <label className={etiqueta}>De parte de</label>
          <input className={campo} value={de} onChange={e => setDe(e.target.value)} />
        </div>
      </div>
      <div>
        <label className={etiqueta}>Mensaje</label>
        <textarea className={campo} rows={2} value={mensaje} onChange={e => setMensaje(e.target.value)} />
      </div>
      {msg && <p className="text-sm text-red-700">{msg}</p>}
      <div className="flex gap-2 justify-end">
        <button className={btnSec} onClick={alCerrar}>Cancelar</button>
        <button className={btn} disabled={ocupado} onClick={guardar}>{ocupado ? 'Guardando…' : g ? 'Guardar' : 'Generar'}</button>
      </div>
    </div>
  )
}

function Fila({ g, recien, alCambiar }: { g: Giftcard; recien: boolean; alCambiar: () => void }) {
  const [abierta, setAbierta] = useState(recien)
  const [ocupado, setOcupado] = useState(false)
  const caras = useRef<HTMLDivElement>(null) // las dos caras juntas (imagen para compartir)
  const carasImpresion = useRef<HTMLDivElement>(null) // igual, con el fondo más claro
  const [vuelta, setVuelta] = useState(false) // la vista muestra el reverso
  const [editando, setEditando] = useState(false)
  const e = estado(g)

  const actualizar = async (cambio: Partial<Giftcard>) => {
    setOcupado(true)
    const { error } = await supabase.from('giftcards').update(cambio).eq('id', g.id)
    setOcupado(false)
    if (error) return alert(error.message)
    alCambiar()
  }
  const canjear = () => {
    const nota = prompt(`Canjear ${g.codigo}. Nota (reserva, fecha, quién vino):`)
    if (nota !== null) actualizar({ canjeada_at: new Date().toISOString(), canje_nota: nota.trim() || null })
  }
  const borrar = async () => {
    if (!confirm(`¿Borrar la giftcard ${g.codigo}? No se puede deshacer.`)) return
    const { error } = await supabase.from('giftcards').delete().eq('id', g.id)
    if (error) return alert(error.message)
    alCambiar()
  }
  const nombre = `Giftcard ParapenteAndino ${g.codigo}`
  const bajar = (archivo: File) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(archivo)
    a.download = archivo.name
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const imagen = async () => {
    const c = await toCanvas(caras.current!, { pixelRatio: 2, backgroundColor: '#ffffff' })
    return new File([await new Promise<Blob>(r => c.toBlob(b => r(b!), 'image/png'))], `${nombre}.png`, { type: 'image/png' })
  }
  // Para imprimir: lo mismo que la imagen (las dos caras, una sobre otra), centrado en una A4.
  // Cada cara sale con 3 mm de sobra por lado (91,6 mm en vez de los 85,6 de una tarjeta):
  // si al recortar se come el borde, igual queda del tamaño de una tarjeta.
  const imprimir = async () => {
    const c = await toCanvas(carasImpresion.current!, { pixelRatio: 4, backgroundColor: '#ffffff' })
    const ancho = c.width / 4 * ((85.6 + 2 * 3) / 514), alto = ancho * c.height / c.width // 514 px = una cara
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    doc.addImage(c.toDataURL('image/jpeg', 0.95), 'JPEG', (210 - ancho) / 2, 25, ancho, alto)
    doc.setFontSize(9).setTextColor(110)
    doc.text('Recorta las dos caras y pégalas por la espalda.', 105, 25 + alto + 8, { align: 'center' })
    const url = URL.createObjectURL(doc.output('blob'))
    // En el teléfono el PDF se abre aparte (desde ahí se imprime o se guarda); en el PC, directo al diálogo de imprimir
    if (matchMedia('(pointer: coarse)').matches) return void window.open(url)
    const marco = document.createElement('iframe')
    marco.style.display = 'none'
    marco.src = url
    marco.onload = () => marco.contentWindow?.print()
    document.body.appendChild(marco)
    setTimeout(() => { marco.remove(); URL.revokeObjectURL(url) }, 60_000) // el diálogo tiene que alcanzar a usarlo
  }
  // Menú del sistema (correo, WhatsApp, Instagram...). Va como imagen: las redes no aceptan PDF.
  // Donde el navegador no sabe compartir archivos (Firefox en PC), la descarga.
  const compartir = async () => {
    const archivo = await imagen()
    if (!navigator.canShare?.({ files: [archivo] })) return bajar(archivo)
    await navigator.share({
      files: [archivo], title: nombre,
      text: `${g.para ? `${g.para}, te` : 'Te'} regalaron ${g.servicio} con ParapenteAndino. Código ${g.codigo}, válido hasta el ${dia(g.vence)}.`,
    }).catch(() => {})
  }

  return (
    <div className={caja}>
      <button className="w-full text-left" onClick={() => setAbierta(!abierta)}>
        <div className="flex items-center gap-2">
          <p className="font-mono font-bold text-[#0d2b5c]">{g.codigo}</p>
          <p className="flex-1 truncate text-sm text-gray-700">{g.servicio}{g.para && <> · para {g.para}</>}</p>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${e.color}`}>{e.texto}</span>
          <span className="text-gray-400 text-sm shrink-0">{abierta ? '▲' : '▼'}</span>
        </div>
        <p className="text-xs text-gray-500 mt-1">
          {g.monto != null && <>{clp(g.monto)} · </>}vence {dia(g.vence)}
          {g.canjeada_at && <> · canjeada {dia(g.canjeada_at)}{g.canje_nota && <> ({g.canje_nota})</>}</>}
        </p>
      </button>

      {abierta && editando && (
        <div className="mt-4"><Nueva g={g} alCerrar={() => setEditando(false)} alGuardar={() => { setEditando(false); alCambiar() }} /></div>
      )}
      {abierta && !editando && (
        <div className="mt-4 space-y-3">
          {/* Vista: una cara a la vez; se da vuelta con los botones o tocándola */}
          <div className="flex justify-center gap-1">
            {['Anverso', 'Reverso'].map((t, i) => (
              <button key={t} onClick={() => setVuelta(i === 1)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold ${vuelta === (i === 1) ? 'bg-[#1e5a96] text-white' : 'text-[#1e5a96] hover:bg-[#e8f0f7]'}`}>{t}</button>
            ))}
          </div>
          {/* Tamaño fijo para que salga igual en el teléfono y en el PC; en pantallas chicas se desliza */}
          <div className="overflow-x-auto -mx-4 px-4 py-2" style={{ perspective: 1400 }}>
            <button onClick={() => setVuelta(!vuelta)} aria-label="Dar vuelta la tarjeta"
              className="block relative w-[514px] h-[324px] mx-auto transition-transform duration-500"
              style={{ transformStyle: 'preserve-3d', transform: `rotateY(${vuelta ? 180 : 0}deg)` }}>
              <div className="absolute inset-0 rounded-[22px] shadow-lg" style={{ backfaceVisibility: 'hidden' }}><Frente g={g} /></div>
              <div className="absolute inset-0 rounded-[22px] shadow-lg" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}><Reverso g={g} /></div>
            </button>
          </div>
          {/* Lo que se imprime y se comparte: las dos caras juntas. Fuera de la pantalla, pero dibujado */}
          <div className="fixed -left-[10000px] top-0" aria-hidden>
            <div ref={caras} className="p-4 flex flex-col gap-4 bg-white">
              <Frente g={g} />
              <Reverso g={g} />
            </div>
            <div ref={carasImpresion} className="p-4 flex flex-col gap-4 bg-white">
              <Frente g={g} impresion />
              <Reverso g={g} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 justify-end">
            <button className={btn} onClick={compartir}>Compartir</button>
            <button className={btnSec} onClick={imprimir}>Imprimir</button>
            <button className={btnSec} onClick={() => setEditando(true)}>Editar</button>
            {g.canjeada_at
              ? <button className={btnSec} disabled={ocupado} onClick={() => actualizar({ canjeada_at: null, canje_nota: null })}>Deshacer canje</button>
              : <button className={btn} disabled={ocupado} onClick={canjear}>Marcar canjeada</button>}
            <button className="text-red-700 text-sm font-semibold px-3" onClick={borrar}>Borrar</button>
          </div>
        </div>
      )}
    </div>
  )
}

// Tarjeta de dos caras, a escala de 6 px por mm de una tarjeta de crédito (85,6 x 54 mm).
// Colores y logo de la landing de ParapenteAndino (public/giftcards/).
const TARJETA = 'relative w-[514px] h-[324px] rounded-[22px] overflow-hidden shrink-0'
const LETRA = { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }
type Cara = { g: Giftcard }

// `impresion`: la impresora oscurece los azules y la cordillera se perdía en papel,
// así que para imprimir el fondo va más claro y las montañas más marcadas.
function Frente({ g, impresion }: Cara & { impresion?: boolean }) {
  const servicio = g.servicio.charAt(0).toUpperCase() + g.servicio.slice(1)
  const fondo = impresion ? 'linear-gradient(125deg,#1d4a75 0%,#2c5f93 45%,#5b8cc0 100%)' : 'linear-gradient(125deg,#0b2138 0%,#12304f 40%,#2c5f93 100%)'
  return (
    <div className={`${TARJETA} text-white text-left`} style={{ ...LETRA, background: fondo }}>
      {/* Cordillera, trayectoria y un parapente volando */}
      <svg className="absolute inset-0" viewBox="0 0 514 324" width="514" height="324">
        <path d="M0 324 L0 250 L80 196 L120 222 L190 160 L240 205 L300 170 L370 228 L430 196 L514 240 L514 324Z" fill="#7ea3ce" opacity={impresion ? 0.4 : 0.18} />
        <path d="M176 175 L190 160 L204 173 L196 170 L190 176 Z M292 177 L300 170 L310 178Z" fill="#fff" opacity={impresion ? 0.7 : 0.35} />
        <path d="M150 118 C220 132 280 115 340 82" stroke="#f08a3c" strokeWidth="1.6" strokeDasharray="2 7" strokeLinecap="round" fill="none" />
        <g transform="translate(360 40) rotate(-8)">
          <path d="M0 34 C10 6 90 6 100 34 C88 26 12 26 0 34Z" fill="#f08a3c" />
          <path d="M6 31 L46 76 M30 26 L48 76 M70 26 L52 76 M94 31 L54 76" stroke="#f6d5b8" strokeWidth="1" />
          <circle cx="50" cy="79" r="4" fill="#fff" /><path d="M45.5 83 h9 l-1.5 7 h-6z" fill="#fff" />
        </g>
      </svg>
      <div className="absolute left-[34px] top-[30px] flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/giftcards/andino-logo.svg" alt="" width={48} height={48} className="rounded-full ring-2 ring-white/40" />
        <b className="text-[16px] tracking-tight">ParapenteAndino</b>
      </div>
      <p className="absolute left-[38px] bottom-[62px] text-[50px] leading-none font-semibold tracking-[-1.2px]">Gift Card</p>
      <p className="absolute left-[40px] right-[34px] bottom-[34px] text-[15px] font-medium text-[#c9d9ea] truncate">
        {servicio}{g.monto != null && <> · {clp(g.monto)}</>}
      </p>
    </div>
  )
}

function Reverso({ g }: Cara) {
  // El QR abre esta misma pantalla con la giftcard, para canjearla desde el teléfono del instructor
  const [qr, setQr] = useState<string | null>(null)
  useEffect(() => {
    QRCode.toDataURL(`${location.origin}/giftcards?codigo=${g.codigo}`, { margin: 0, width: 300, color: { dark: '#0b2138' } }).then(setQr)
  }, [g.codigo])
  const etq = 'text-[9px] font-bold uppercase tracking-[0.2em] text-[#7a8aa0]'
  return (
    <div className={`${TARJETA} text-left bg-[#f4f7fb] text-[#12304f] border border-[#12304f]/10`} style={LETRA}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/giftcards/andino-logo.svg" alt="" width={34} height={34} className="absolute right-[30px] top-[28px]" />
      <div className="absolute left-[34px] top-[30px] right-[90px]">
        {g.para && <><p className={etq}>Para</p><p className="text-[24px] font-bold tracking-tight truncate">{g.para}</p></>}
        {g.mensaje && <p className="text-[14px] italic text-[#4b5d73] mt-2 line-clamp-3 whitespace-pre-line">“{g.mensaje}”</p>}
        {g.de && <p className="text-[13px] text-[#4b5d73] mt-1">— {g.de}</p>}
      </div>
      <div className="absolute left-[34px] bottom-[30px]">
        <p className={etq}>Código</p>
        <p className="font-mono text-[24px] font-extrabold tracking-[0.12em]">{g.codigo}</p>
        <p className="text-[11px] text-[#7a8aa0] mt-0.5">Válida hasta el {dia(g.vence)} · un solo uso</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {qr && <img src={qr} alt="" width={100} height={100} className="absolute right-[30px] bottom-[30px]" />}
    </div>
  )
}
