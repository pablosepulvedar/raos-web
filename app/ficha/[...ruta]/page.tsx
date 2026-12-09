'use client'

import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import {
  COMO_CONOCIO, FICHA_CHECK, PREVISION, TALLAS, saludItems,
  fichaTexto, versionFicha, type Idioma, type Salud, type SaludKey,
} from '@/lib/ficha-texto'
import { faltantesFicha } from '@/lib/ficha-obligatorios'
import { ROMANO, reglasGrado } from '@/lib/rafting'

type Ficha = {
  empresa: string; registro_sernatur: string | null
  fecha: string; horario: number | null; aceptada_at: string | null
  nombre: string | null; edad: number | null; nombre_fijo?: boolean; rubro: string | null; grado: number | null
  // D.S. 19 art. 34, 2.2 b): de la ficha técnica del servicio de la reserva
  programa?: string | null; lugar?: string | null; duracion?: string | null
}
// Un pasajero en el link de la reserva
type Opcion = { ficha_token: string | null; nombre: string; firmada: boolean; generico: boolean }

const T = {
  es: {
    titulo: 'Ficha de inscripción y aceptación del riesgo', vuelo: 'Vuelo', programa: 'Programa', lugar: 'Lugar y trayecto', duracion: 'Duración estimada',
    datos: '1. Datos personales', nombre: 'Nombre y apellido', documento: 'RUT o pasaporte',
    edad: 'Edad', peso: 'Peso (kg)', nacionalidad: 'Nacionalidad', giftCard: 'N° Gift Card (si tienes)',
    urgencia: '2. Contacto en caso de urgencia', eNombre: 'Nombre y apellido',
    eTelefono: 'Teléfono', eParentesco: 'Parentesco',
    experiencia: '3. Declaración de experiencia',
    experienciaP: '¿Has volado en parapente antes?',
    saludT: '4. Declaración de salud', prevision: 'Previsión',
    detalle: 'Especificar', si: 'Sí', no: 'No',
    imagen: '¿Autorizas usar tus fotos, video y audio en redes sociales?',
    instagram: 'Tu Instagram para etiquetarte (sin @)',
    tutor: 'Tus datos (padre, madre o tutor)',
    tNombre: 'Tu nombre y apellido', tDocumento: 'Tu RUT o pasaporte',
    quien: '¿Quién completa esta ficha?',
    quienAdulto: 'Soy el pasajero (18 años o más)',
    quienTutor: 'Soy padre, madre o tutor de un menor',
    datosMenor: '1. Datos del menor', nombreMenor: 'Nombre y apellido del menor',
    avisoMenor: 'Los menores de 18 no pueden firmar: la ficha la completa y acepta su padre, madre o tutor.',
    noEsMenor: 'Marcaste que es menor de edad, pero la edad es de 18 o más.',
    comoT: '¿Cómo nos conociste?',
    declaracion: '5. Seguros, fotos y aceptación del riesgo',
    enviar: 'Confirmar', enviando: 'Enviando...',
    listoTitulo: '¡Listo!', listoTexto: 'Tu ficha quedó registrada. Nos vemos en el despegue.',
    faltan: 'Faltan datos obligatorios: están marcados en rojo.',
    quienEres: '¿Quién eres?', eligeNombre: 'Elige tu nombre de la lista y completa tu ficha. Cada pasajero llena la suya.',
    yaFirmo: 'ya firmó', sinNombre: 'escribir mi nombre', noEstoy: 'No estoy en la lista (agregarme)',
    volverLista: 'Volver a la lista', otraFicha: 'Llenar la ficha de otro pasajero',
    nombreFijo: 'Nombre registrado en la reserva. Si no eres tú, pide tu propio link.',
    todasFirmadas: 'Todas las fichas de esta reserva ya están firmadas.',
    obligatorio: 'Obligatorio', telefonoCorto: 'Obligatorio: teléfono con al menos 8 dígitos',
    pesoMal: 'Obligatorio: tu peso en kilos, sin decimales',
  },
  en: {
    titulo: 'Registration and risk acceptance form', vuelo: 'Flight', programa: 'Programme', lugar: 'Place and route', duracion: 'Estimated duration',
    datos: '1. Personal details', nombre: 'Full name', documento: 'ID or passport',
    edad: 'Age', peso: 'Weight (kg)', nacionalidad: 'Nationality', giftCard: 'Gift card no. (if you have one)',
    urgencia: '2. Emergency contact', eNombre: 'Full name',
    eTelefono: 'Phone', eParentesco: 'Relationship',
    experiencia: '3. Experience declaration',
    experienciaP: 'Have you flown a paraglider before?',
    saludT: '4. Health declaration', prevision: 'Health insurance',
    detalle: 'Details', si: 'Yes', no: 'No',
    imagen: 'Do you allow us to use your photos, video and audio on social media?',
    instagram: 'Your Instagram so we can tag you (no @)',
    tutor: 'Your details (parent or guardian)',
    tNombre: 'Your full name', tDocumento: 'Your ID or passport',
    quien: 'Who is filling in this form?',
    quienAdulto: 'I am the passenger (18 or older)',
    quienTutor: 'I am the parent or guardian of a minor',
    datosMenor: "1. Minor's details", nombreMenor: "Minor's full name",
    avisoMenor: 'Minors under 18 cannot sign: their parent or guardian fills in and accepts the form.',
    noEsMenor: 'You marked a minor, but the age is 18 or over.',
    comoT: 'How did you hear about us?',
    declaracion: '5. Insurance, photos and risk acceptance',
    enviar: 'Confirm', enviando: 'Sending...',
    listoTitulo: 'All set!', listoTexto: 'Your form has been recorded. See you at take-off.',
    faltan: 'Some required fields are missing: they are marked in red.',
    quienEres: 'Who are you?', eligeNombre: 'Pick your name from the list and fill in your form. Each passenger fills in their own.',
    yaFirmo: 'already signed', sinNombre: 'type my name', noEstoy: "I'm not on the list (add me)",
    volverLista: 'Back to the list', otraFicha: "Fill in another passenger's form",
    nombreFijo: 'Name registered in the booking. If this is not you, ask for your own link.',
    todasFirmadas: 'Every form in this booking is already signed.',
    obligatorio: 'Required', telefonoCorto: 'Required: phone with at least 8 digits',
    pesoMal: 'Required: your weight in kg, no decimals',
  },
}

// Lo que cambia en rafting (NCh2991): la actividad, la experiencia, saber nadar y la edad mínima
const RAFTING = {
  es: {
    vuelo: 'Bajada', experienciaP: '¿Has hecho rafting antes?', listoTexto: 'Tu ficha quedó registrada. Nos vemos en el río.',
    nadar: '¿Sabes nadar?', nadarMal: 'Para bajar el río hay que saber nadar (norma NCh2991). Si no sabes, habla con la empresa antes de la bajada.',
    edadMal: 'Obligatorio. Edad mínima: 8 años (de 8 a 13, con autorización del padre, madre o tutor)', peso: 'Peso (kg, opcional)',
    talla: 'Talla de traje (para el neopreno)', calzado: 'N° de calzado (opcional)',
    grado: 'Grado', edadMalAlto: 'Obligatorio. En un río de grado IV o más la edad mínima es 14 años (14 y 15, con autorización del padre, madre o tutor)',
    experienciaAlta: '¿Has bajado antes ríos de grado III?', experienciaMal: 'En un río de grado IV o más hay que tener experiencia en ríos de grado III (norma NCh2991). Si no la tienes, habla con la empresa.',
  },
  en: {
    vuelo: 'Descent', experienciaP: 'Have you been rafting before?', listoTexto: 'Your form has been recorded. See you at the river.',
    nadar: 'Can you swim?', nadarMal: 'You must be able to swim to go rafting (Chilean standard NCh2991). If you cannot, talk to the company before the descent.',
    edadMal: 'Required. Minimum age: 8 (ages 8 to 13 need a parent or guardian authorisation)', peso: 'Weight (kg, optional)',
    talla: 'Suit size (for the wetsuit)', calzado: 'Shoe size (optional)',
    grado: 'Class', edadMalAlto: 'Required. On class IV rivers or above the minimum age is 14 (ages 14 and 15 need a parent or guardian authorisation)',
    experienciaAlta: 'Have you rafted class III rivers before?', experienciaMal: 'Class IV rivers or above require previous class III experience (Chilean standard NCh2991). If you do not have it, talk to the company.',
  },
}

const fmtH = (v: number | null) => {
  if (v == null) return ''
  const s = String(v).padStart(4, '0')
  return `${s.slice(0, 2)}:${s.slice(2)}`
}

const input = 'w-full px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-white placeholder-white/30 outline-none focus:border-[#ffd700]/60 transition-colors'
const label = 'block text-[#ffd700] text-xs font-bold mb-2 tracking-wider uppercase'

const saludVacia = (rubro?: string | null): Salud => ({
  ...Object.fromEntries(saludItems(rubro).map(i => [i.key, { si: false, detalle: '' }])),
  ...(rubro === 'rafting' ? { sabe_nadar: { si: false, detalle: '' } } : {}),
})

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 bg-[#0d2b5c] px-5 py-8">
      <div className="w-full max-w-lg mx-auto">{children}</div>
    </div>
  )
}

function SiNo({ value, onChange, si, no }: { value: boolean; onChange: (v: boolean) => void; si: string; no: string }) {
  return (
    <div className="flex gap-1 shrink-0">
      {[true, false].map(v => (
        <button key={String(v)} type="button" onClick={() => onChange(v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
            value === v ? 'bg-[#ffd700] text-[#0d2b5c]' : 'bg-white/10 text-[#a8c4e0]'}`}>
          {v ? si : no}
        </button>
      ))}
    </div>
  )
}

const VACIO = {
  nombre: '', documento: '', edad: '', peso: '', nacionalidad: '', gift_card: '',
  emergencia_nombre: '', emergencia_telefono: '', emergencia_parentesco: '',
  instagram: '', tutor_nombre: '', tutor_documento: '',
}

export default function FichaPublica() {
  // /ficha/<token> y tambien /ficha/<token>/<nombre>: el nombre va solo para que
  // se lea de quien es el link cuando se comparte por WhatsApp.
  // /ficha/grupo/<token-de-reserva>/<nombre>: un solo link para toda la reserva,
  // cada pasajero elige su nombre de la lista.
  const ruta = useParams().ruta
  const partes = Array.isArray(ruta) ? ruta : [String(ruta ?? '')]
  const grupo = partes[0] === 'grupo' ? partes[1] ?? '' : null
  const [token, setToken] = useState(grupo !== null ? '' : partes[0])
  const [lista, setLista] = useState<Opcion[] | null>(null)
  const [eligiendo, setEligiendo] = useState(grupo !== null)
  const [nuevo, setNuevo] = useState(false)
  const [nombreFijo, setNombreFijo] = useState(false)
  const [idioma, setIdioma] = useState<Idioma>('es')
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [noExiste, setNoExiste] = useState(false)
  const [listo, setListo] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [acepta, setAcepta] = useState(false)

  const [f, setF] = useState(VACIO)
  const [experiencia, setExperiencia] = useState(false)
  const [prevision, setPrevision] = useState('')
  const [salud, setSalud] = useState<Salud>(() => saludVacia())
  const [autorizaImagen, setAutorizaImagen] = useState(false)
  const [comoConocio, setComoConocio] = useState('')

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF(prev => ({ ...prev, [k]: e.target.value }))
  const setSaludItem = (k: SaludKey | 'sabe_nadar', patch: Partial<NonNullable<Salud[SaludKey]>>) =>
    setSalud(prev => ({ ...prev, [k]: { si: false, detalle: '', ...prev[k], ...patch } }))

  const rubro = ficha?.rubro ?? null
  const rafting = rubro === 'rafting'
  const grado = ficha?.grado ?? null
  const alto = rafting && reglasGrado(grado).exigeExperiencia
  const t = rafting ? { ...T[idioma], ...RAFTING[idioma], ...(alto ? { experienciaP: RAFTING[idioma].experienciaAlta } : {}) } : T[idioma]
  // En la cabecera: "Bajada 2026-12-10 12:00 · Grado IV"
  const gradoTxt = rafting && grado ? ` · ${RAFTING[idioma].grado} ${ROMANO[grado]}` : ''
  // Al saber el rubro, la declaración de salud trae sus preguntas (rafting suma dos)
  useEffect(() => { setSalud(saludVacia(rubro)) }, [rubro])
  const edad = parseInt(f.edad, 10)
  // Lo elige quien llena la ficha; una edad menor a 18 lo fuerza igual
  const [paraMenor, setParaMenor] = useState(false)
  const edadDeMenor = Number.isFinite(edad) && edad < 18
  const esMenor = paraMenor || edadDeMenor
  // Se marcan en rojo recién después del primer intento de enviar
  const [intento, setIntento] = useState(false)
  const faltan = faltantesFicha({ ...f, salud, acepta, esMenor, rubro, grado, experiencia_previa: experiencia })
  const falta = (k: string) => intento && faltan.includes(k)
  const campo = (k: keyof typeof f, placeholder: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="flex-1 min-w-0">
      <input id={`campo-${k}`} {...extra} placeholder={placeholder} value={f[k]} onChange={set(k)}
        aria-invalid={falta(k)}
        className={`${input} ${falta(k) ? '!border-red-400 ring-1 ring-red-400' : ''}`} />
      {falta(k) && <p className="text-red-300 text-xs mt-1">{k === 'emergencia_telefono' ? t.telefonoCorto : k === 'peso' ? t.pesoMal : k === 'edad' && rafting ? (alto ? RAFTING[idioma].edadMalAlto : RAFTING[idioma].edadMal) : t.obligatorio}</p>}
    </div>
  )

  const cargarGrupo = useCallback(async () => {
    const { data } = await createClient().rpc('fichas_de_reserva', { p_token: grupo })
    const row = data?.[0]
    if (!row) return setNoExiste(true)
    setFicha({ ...row, aceptada_at: null, nombre: null, edad: null })
    setLista((data as Opcion[]).filter(o => o.ficha_token))
  }, [grupo])

  useEffect(() => {
    if (grupo !== null) { cargarGrupo(); return }
    createClient().rpc('ficha_por_token', { p_token: token }).then(({ data }) => {
      const row = data?.[0]
      if (!row) return setNoExiste(true)
      setFicha(row)
      if (row.aceptada_at) setListo(true)
      setNombreFijo(!!row.nombre_fijo)
      setF(prev => ({ ...prev, nombre: row.nombre ?? '', edad: row.edad ? String(row.edad) : '' }))
    })
    // el token del link personal no cambia; en el de la reserva lo cambia elegir()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grupo, cargarGrupo])

  // Link de la reserva: el pasajero se elige (o null = no está en la lista y se agrega)
  const elegir = (o: Opcion | null) => {
    setToken(o?.ficha_token ?? '')
    setNuevo(!o)
    setNombreFijo(!!o && !o.generico)
    setF({ ...VACIO, nombre: o && !o.generico ? o.nombre : '' })
    setError(null); setIntento(false); setAcepta(false); setParaMenor(false)
    setEligiendo(false)
    window.scrollTo(0, 0)
  }
  const volverALista = () => { setListo(false); setError(null); cargarGrupo(); setEligiendo(true); window.scrollTo(0, 0) }

  const enviar = async () => {
    setError(null)
    if (faltan.length) {
      setIntento(true)
      setError(t.faltan)
      // Lleva al primero que falta
      const el = document.getElementById(`campo-${faltan[0]}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      if (el instanceof HTMLInputElement) el.focus({ preventScroll: true })
      return
    }
    if (esMenor && !edadDeMenor) {
      setError(t.noEsMenor)
      return
    }

    setEnviando(true)
    const res = await fetch('/api/ficha', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...f, edad, peso: parseInt(f.peso, 10), idioma, acepta,
        ...(nuevo ? { reserva_token: grupo, nuevo: true } : { token }),
        // un adulto que firma por sí mismo no lleva tutor, aunque haya alcanzado a escribirlo
        tutor_nombre: esMenor ? f.tutor_nombre : '', tutor_documento: esMenor ? f.tutor_documento : '',
        experiencia_previa: experiencia, prevision, salud,
        autoriza_imagen: autorizaImagen, como_conocio: comoConocio,
      }),
    })
    const body = await res.json()
    setEnviando(false)
    if (!res.ok) {
      setError(body.error ?? 'Error')
      return
    }
    setListo(true)
  }

  if (noExiste) {
    return <Marco><p className="text-white/70 text-center">Este enlace no es válido. / This link is not valid.</p></Marco>
  }
  if (!ficha) return <Marco><p className="text-white/50 text-center">…</p></Marco>

  if (listo) {
    return (
      <Marco>
        <div className="text-center py-10">
          <div className="text-6xl mb-4">{rafting ? '🛶' : '🪂'}</div>
          <h1 className="text-[#ffd700] text-2xl font-extrabold mb-2">{t.listoTitulo}</h1>
          <p className="text-[#a8c4e0]">{t.listoTexto}</p>
          {grupo !== null && (
            <button onClick={volverALista} className="mt-8 px-5 py-3 rounded-xl bg-white/10 text-white font-semibold">
              {t.otraFicha}
            </button>
          )}
        </div>
      </Marco>
    )
  }

  if (grupo !== null && eligiendo) {
    const pendientes = (lista ?? []).filter(o => !o.firmada)
    return (
      <Marco>
        <div className="flex justify-end gap-1 mb-4">
          {(['es', 'en'] as Idioma[]).map(i => (
            <button key={i} onClick={() => setIdioma(i)}
              className={`px-3 py-1 rounded-lg text-xs font-bold uppercase ${idioma === i ? 'bg-[#ffd700] text-[#0d2b5c]' : 'bg-white/10 text-[#a8c4e0]'}`}>
              {i}
            </button>
          ))}
        </div>
        <h1 className="text-[#ffd700] text-xl font-extrabold leading-snug">{t.titulo}</h1>
        <p className="text-[#a8c4e0] text-sm mt-1 mb-6">{ficha.empresa} · {t.vuelo} {ficha.fecha} {fmtH(ficha.horario)}{gradoTxt}</p>
        <h2 className={label}>{t.quienEres}</h2>
        <p className="text-[#dceeff] text-sm mb-4">{t.eligeNombre}</p>
        {!pendientes.length && <p className="text-[#ffd700] text-sm mb-3">{t.todasFirmadas}</p>}
        <div className="space-y-2">
          {(lista ?? []).map(o => (
            <button key={o.ficha_token} disabled={o.firmada} onClick={() => elegir(o)}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left bg-white/10 text-white font-semibold disabled:opacity-40">
              <span className="flex-1">{o.nombre}{o.generico && !o.firmada && <span className="text-[#a8c4e0] font-normal"> · {t.sinNombre}</span>}</span>
              {o.firmada && <span className="text-xs text-[#a8c4e0]">✓ {t.yaFirmo}</span>}
            </button>
          ))}
          <button onClick={() => elegir(null)}
            className="w-full px-4 py-3.5 rounded-xl text-left border border-dashed border-white/30 text-[#ffd700] font-semibold">
            + {t.noEstoy}
          </button>
        </div>
      </Marco>
    )
  }

  return (
    <Marco>
      {grupo !== null && (
        <button onClick={volverALista} className="text-[#a8c4e0] text-sm mb-2">← {t.volverLista}</button>
      )}
      <div className="flex justify-end gap-1 mb-4">
        {(['es', 'en'] as Idioma[]).map(i => (
          <button key={i} onClick={() => setIdioma(i)}
            className={`px-3 py-1 rounded-lg text-xs font-bold uppercase ${idioma === i ? 'bg-[#ffd700] text-[#0d2b5c]' : 'bg-white/10 text-[#a8c4e0]'}`}>
            {i}
          </button>
        ))}
      </div>

      <h1 className="text-[#ffd700] text-xl font-extrabold leading-snug">{t.titulo}</h1>
      <p className="text-[#a8c4e0] text-sm mt-1">
        {ficha.empresa} · {t.vuelo} {ficha.fecha} {fmtH(ficha.horario)}{gradoTxt}
      </p>
      {(ficha.programa || ficha.lugar || ficha.duracion) && (
        <p className="text-[#a8c4e0] text-xs mt-1 leading-relaxed">
          {[ficha.programa && `${t.programa}: ${ficha.programa}`, ficha.lugar && `${t.lugar}: ${ficha.lugar}`,
            ficha.duracion && `${t.duracion}: ${ficha.duracion}`].filter(Boolean).join(' · ')}
        </p>
      )}
      {ficha.registro_sernatur && (
        <p className="text-[#a8c4e0]/60 text-xs mt-0.5 mb-6">
          N° Registro Sernatur {ficha.registro_sernatur}
        </p>
      )}
      {!ficha.registro_sernatur && <div className="mb-6" />}

      <h2 className={label}>{t.quien}</h2>
      <div className="grid grid-cols-2 gap-2 mb-2">
        {([[false, t.quienAdulto], [true, t.quienTutor]] as const).map(([v, txt]) => (
          <button key={String(v)} type="button" onClick={() => setParaMenor(v)}
            disabled={!v && edadDeMenor}
            className={`px-3 py-3 rounded-xl text-sm font-semibold leading-snug text-left transition-colors disabled:opacity-40 ${
              esMenor === v ? 'bg-[#ffd700] text-[#0d2b5c]' : 'bg-white/10 text-[#dceeff]'}`}>
            {txt}
          </button>
        ))}
      </div>
      {esMenor
        ? <p className="text-[#ffd700] text-xs mb-6">{t.avisoMenor}</p>
        : <div className="mb-6" />}

      {/* 1 */}
      <h2 className={label}>{esMenor ? t.datosMenor : t.datos}</h2>
      <div className="space-y-3 mb-6">
        {campo('nombre', esMenor ? t.nombreMenor : t.nombre, nombreFijo ? { readOnly: true } : {})}
        {nombreFijo && <p className="text-[#a8c4e0] text-xs -mt-2">{t.nombreFijo}</p>}
        {campo('documento', t.documento)}
        <div className="flex gap-3">
          {campo('edad', t.edad, { inputMode: 'numeric' })}
          {campo('peso', rafting ? RAFTING[idioma].peso : t.peso, { inputMode: 'numeric' })}
        </div>
        {campo('nacionalidad', t.nacionalidad)}
        {rafting && (
          <div id="campo-talla" className={`rounded-xl ${falta('talla') ? 'ring-2 ring-red-400 p-2' : ''}`}>
            <p className="text-[#dceeff] text-sm mb-1.5">{RAFTING[idioma].talla}</p>
            <div className="grid grid-cols-6 gap-1">
              {TALLAS.map(x => (
                <button key={x} type="button" onClick={() => setSalud(prev => ({ ...prev, talla: x }))}
                  className={`py-2 rounded-lg text-xs font-bold ${salud.talla === x ? 'bg-[#ffd700] text-[#0d2b5c]' : 'bg-white/10 text-[#a8c4e0]'}`}>{x}</button>
              ))}
            </div>
            {falta('talla') && <p className="text-red-300 text-xs mt-1">{t.obligatorio}</p>}
            <input className={`${input} mt-2`} inputMode="numeric" placeholder={RAFTING[idioma].calzado} value={salud.calzado ?? ''}
              onChange={e => setSalud(prev => ({ ...prev, calzado: e.target.value.replace(/\D/g, '').slice(0, 2) }))} />
          </div>
        )}
        <input className={input} placeholder={t.giftCard} value={f.gift_card} onChange={set('gift_card')} />
      </div>

      {esMenor && (
        <>
          <h2 className={label}>{t.tutor}</h2>
          <div className="flex gap-3 mb-6">
            {campo('tutor_nombre', t.tNombre)}
            {campo('tutor_documento', t.tDocumento)}
          </div>
        </>
      )}

      {/* 2 */}
      <h2 className={label}>{t.urgencia}</h2>
      <div className="space-y-3 mb-6">
        {campo('emergencia_nombre', t.eNombre)}
        <div className="flex gap-3">
          {campo('emergencia_telefono', t.eTelefono, { inputMode: 'tel' })}
          {campo('emergencia_parentesco', t.eParentesco)}
        </div>
      </div>


      {/* 3 */}
      <h2 className={label}>{t.experiencia}</h2>
      <div id="campo-experiencia" className={`flex items-center gap-3 mb-6 rounded-xl ${falta('experiencia') ? 'ring-2 ring-red-400 p-2' : ''}`}>
        <span className="text-[#dceeff] text-sm flex-1">{t.experienciaP}</span>
        <SiNo value={experiencia} onChange={setExperiencia} si={t.si} no={t.no} />
      </div>
      {falta('experiencia') && <p className="text-red-300 text-xs -mt-5 mb-6">{RAFTING[idioma].experienciaMal}</p>}
      {rafting && (
        <div id="campo-sabe_nadar" className={`-mt-3 mb-6 rounded-xl ${falta('sabe_nadar') ? 'ring-2 ring-red-400 p-2' : ''}`}>
          <div className="flex items-center gap-3">
            <span className="text-[#dceeff] text-sm flex-1">{RAFTING[idioma].nadar}</span>
            <SiNo value={!!salud.sabe_nadar?.si} onChange={v => setSaludItem('sabe_nadar', { si: v })} si={t.si} no={t.no} />
          </div>
          {falta('sabe_nadar') && <p className="text-red-300 text-xs mt-1">{RAFTING[idioma].nadarMal}</p>}
        </div>
      )}

      {/* 4 */}
      <h2 className={label}>{t.saludT}</h2>
      <div className="flex flex-wrap gap-1.5 mb-4">
        <span className="text-[#a8c4e0] text-sm mr-1 self-center">{t.prevision}:</span>
        {PREVISION.map(p => (
          <button key={p} type="button" onClick={() => setPrevision(p)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
              prevision === p ? 'bg-[#ffd700] text-[#0d2b5c]' : 'bg-white/10 text-[#a8c4e0]'}`}>
            {p}
          </button>
        ))}
      </div>
      <div className="space-y-3 mb-6">
        {saludItems(rubro).map(item => (
          <div key={item.key}>
            <div className="flex items-start gap-3">
              <span className="text-[#dceeff] text-sm flex-1">{item[idioma]}</span>
              <SiNo value={!!salud[item.key]?.si} onChange={v => setSaludItem(item.key, { si: v })} si={t.si} no={t.no} />
            </div>
            {salud[item.key]?.si && (
              <>
                <input id={`campo-salud_${item.key}`} placeholder={t.detalle}
                  className={`${input} mt-2 ${falta(`salud_${item.key}`) ? '!border-red-400 ring-1 ring-red-400' : ''}`}
                  value={salud[item.key]?.detalle ?? ''}
                  onChange={e => setSaludItem(item.key, { detalle: e.target.value })} />
                {falta(`salud_${item.key}`) && <p className="text-red-300 text-xs mt-1">{t.obligatorio}</p>}
              </>
            )}
          </div>
        ))}

        <div className="flex items-start gap-3 pt-1">
          <span className="text-[#dceeff] text-sm flex-1">{t.imagen}</span>
          <SiNo value={autorizaImagen} onChange={setAutorizaImagen} si={t.si} no={t.no} />
        </div>
        {autorizaImagen && (
          <input className={input} placeholder={t.instagram} value={f.instagram} onChange={set('instagram')} />
        )}
      </div>

      {/* Cómo nos conociste */}
      <h2 className={label}>{t.comoT}</h2>
      <div className="flex flex-wrap gap-1.5 mb-6">
        {COMO_CONOCIO.map(c => (
          <button key={c} type="button" onClick={() => setComoConocio(c)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
              comoConocio === c ? 'bg-[#ffd700] text-[#0d2b5c]' : 'bg-white/10 text-[#a8c4e0]'}`}>
            {c}
          </button>
        ))}
      </div>

      {/* 5 */}
      <h2 className={label}>{t.declaracion}</h2>
      <div className="max-h-64 overflow-y-auto rounded-xl bg-black/20 border border-white/10 p-4 mb-4">
        <p className="text-[#dceeff] text-sm whitespace-pre-line leading-relaxed">
          {fichaTexto(idioma, ficha.empresa, versionFicha(rubro))}
        </p>
      </div>

      <label id="campo-acepta" className={`flex items-start gap-3 mb-6 cursor-pointer rounded-xl ${falta('acepta') ? 'ring-2 ring-red-400 p-2' : ''}`}>
        <input type="checkbox" checked={acepta} onChange={e => setAcepta(e.target.checked)}
          className="mt-0.5 w-5 h-5 shrink-0 accent-[#ffd700]" />
        <span className="text-white text-sm">{FICHA_CHECK[idioma]}</span>
      </label>

      {error && (
        <div className="mb-4 p-3 bg-red-500/20 border border-red-400/40 text-red-200 rounded-lg text-sm">
          <p>{error}</p>
          {grupo !== null && !faltan.length && (
            <button onClick={volverALista} className="mt-2 underline font-semibold">{t.volverLista}</button>
          )}
        </div>
      )}

      <button onClick={enviar} disabled={enviando}
        className="w-full bg-[#ffd700] text-[#0d2b5c] font-extrabold py-4 rounded-xl hover:bg-yellow-400 transition-colors disabled:opacity-70">
        {enviando ? t.enviando : t.enviar}
      </button>
    </Marco>
  )
}
