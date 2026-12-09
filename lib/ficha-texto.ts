// Texto de la ficha de aceptación de riesgo. {empresa} se reemplaza por el nombre
// de la empresa dueña de la reserva. Hay un texto por versión: al firmar se guarda la
// versión y el hash del texto aceptado, y la ficha firmada se muestra siempre con el
// texto de SU versión. Cualquier cambio a un texto obliga a crear una versión nueva.
// - FICHA_VERSION: parapente, literal de la ficha de papel de Parapente RAOS
//   (registro Sernatur 79723). La usan también los rubros que aún no tienen la suya.
// - FICHA_VERSION_RAFTING: descenso en balsa, armado sobre NCh2991 (4.2.4.5 y 4.7).
//   PENDIENTE de revisión de un abogado, igual que el contrato.
export const FICHA_VERSION = '2026-10-v2'
export const FICHA_VERSION_RAFTING = 'rafting-2026-12-v1'
export const versionFicha = (rubro?: string | null) => (rubro === 'rafting' ? FICHA_VERSION_RAFTING : FICHA_VERSION)

export type Idioma = 'es' | 'en'

const PARAPENTE: Record<Idioma, string> = {
  es: `SEGUROS: Esta actividad NO cuenta con seguros comprometidos.

Las fotos y videos NO son parte de la actividad principal. En caso de daños y/o pérdida, sólo se hará la devolución si fue pagado este ítem (una vez entregado el link o memoria micro SD, está bajo la responsabilidad del pasajero).

DE CONOCIMIENTO Y DE LA ACEPTACIÓN DEL RIESGO QUE INVOLUCRA LA ACTIVIDAD O PROGRAMA

Declaro conocer, aceptar y entender los riesgos que envuelve la participación en este tipo de actividades, el cual no puede ser completamente eliminado, aun cuando exista el cumplimiento de estándares de seguridad acreditados por el prestador, los cuales tienen por finalidad disminuir los riesgos que el parapente involucra. Será deber del prestador informar de las condiciones y requisitos para el desarrollo de la actividad, como asimismo, es deber de los participantes, informarse adecuadamente de las condiciones en que se presta el servicio, de las condiciones mínimas que el participante debe poseer antes de efectuar la actividad y acatar las instrucciones que los instructores a cargo de la actividad indiquen. Eximo a {empresa}, como organizador de la actividad, o a cualquier persona física o Jurídica vinculada con la organización, de cualquier daño físico o material, así como de las responsabilidades derivadas de cualquier accidente que ocurra durante mi participación en ésta.

NOTA: Los tiempos de espera son inherentes al vuelo, debe haber un proceso previo de carácter informativo, administrativo y operacional. Luego subiremos a la cima de un cerro en un vehículo 4x4 desde donde despegaremos. El vuelo debería durar entre 15 min aprox. Pero podría durar menos. En caso de lluvia o mal tiempo los vuelos se suspenden. Como en toda actividad deportiva, en todo este proceso podría haber imponderables que podrían ocasionar lesiones a los participantes.`,

  en: `INSURANCE: This activity does NOT include any committed insurance.

Photos and videos are NOT part of the main activity. In the event of damage and/or loss, a refund will only be made if this item was paid for (once the link or micro SD card has been handed over, it is the passenger's responsibility).

KNOWLEDGE AND ACCEPTANCE OF THE RISK INVOLVED IN THE ACTIVITY OR PROGRAMME

I declare that I know, accept and understand the risks involved in taking part in this type of activity, which cannot be entirely eliminated even when the operator complies with accredited safety standards, whose purpose is to reduce the risks that paragliding involves. It is the operator's duty to inform me of the conditions and requirements of the activity, and it is likewise the participant's duty to become properly informed about the conditions under which the service is provided and about the minimum conditions the participant must meet before carrying out the activity, and to follow the instructions given by the instructors in charge. I release {empresa}, as organiser of the activity, and any natural or legal person connected with the organisation, from any physical or material harm, as well as from liability arising from any accident occurring during my participation in it.

NOTE: Waiting times are inherent to the flight; there is a prior informative, administrative and operational process. We then drive to the top of a hill in a 4x4 vehicle, from where we take off. The flight should last around 15 minutes, but it may be shorter. Flights are suspended in case of rain or bad weather. As in any sporting activity, throughout this process there may be unforeseen events that could cause injury to participants.`,
}

const RAFTING: Record<Idioma, string> = {
  es: `SEGUROS: La información de seguros de esta actividad la entrega {empresa} al contratar el servicio.

Las fotos y videos NO son parte de la actividad principal. En caso de daños y/o pérdida, sólo se hará la devolución si fue pagado este ítem (una vez entregado el link o la memoria, está bajo la responsabilidad del participante).

DE CONOCIMIENTO Y DE LA ACEPTACIÓN DEL RIESGO QUE INVOLUCRA LA ACTIVIDAD O PROGRAMA

Declaro conocer, aceptar y entender los riesgos que envuelve la participación en el descenso en balsa o rafting, los cuales no pueden ser completamente eliminados, aun cuando exista el cumplimiento de estándares de seguridad acreditados por el prestador, los cuales tienen por finalidad disminuir los riesgos que el descenso de ríos involucra, entre otros: caídas al agua, volcamiento de la balsa, golpes contra rocas, la balsa o los remos, atrapamientos, hipotermia y el esfuerzo de nadar en aguas en movimiento.

Declaro saber nadar y no tener impedimentos físicos que me impidan ver, oír o nadar, salvo lo que indico en esta ficha. Me comprometo a asistir a la charla de seguridad, a usar el chaleco salvavidas y el casco durante todo el descenso y a acatar las instrucciones de los guías. Será deber del prestador informar de las condiciones y requisitos para el desarrollo de la actividad, como asimismo, es deber de los participantes, informarse adecuadamente de las condiciones en que se presta el servicio y de las condiciones mínimas que el participante debe poseer antes de efectuar la actividad. Eximo a {empresa}, como organizador de la actividad, o a cualquier persona física o jurídica vinculada con la organización, de cualquier daño físico o material, así como de las responsabilidades derivadas de cualquier accidente que ocurra durante mi participación en ésta.

NOTA: Antes del descenso hay un proceso informativo, administrativo y operacional, que incluye la charla de seguridad y la entrega del equipo. La duración del descenso depende del tramo y del caudal del río. El descenso puede suspenderse o modificarse por el caudal, el clima u otras condiciones que los guías consideren inseguras. Como en toda actividad deportiva, en todo este proceso podría haber imponderables que podrían ocasionar lesiones a los participantes.`,

  en: `INSURANCE: Insurance information for this activity is provided by {empresa} when the service is booked.

Photos and videos are NOT part of the main activity. In the event of damage and/or loss, a refund will only be made if this item was paid for (once the link or memory card has been handed over, it is the participant's responsibility).

KNOWLEDGE AND ACCEPTANCE OF THE RISK INVOLVED IN THE ACTIVITY OR PROGRAMME

I declare that I know, accept and understand the risks involved in taking part in river rafting, which cannot be entirely eliminated even when the operator complies with accredited safety standards, whose purpose is to reduce the risks that river descents involve, among others: falling into the water, the raft flipping, impacts against rocks, the raft or the paddles, entrapment, hypothermia and the effort of swimming in moving water.

I declare that I can swim and that I have no physical impairment preventing me from seeing, hearing or swimming, except as stated in this form. I undertake to attend the safety briefing, to wear the life jacket and helmet throughout the descent and to follow the guides' instructions. It is the operator's duty to inform me of the conditions and requirements of the activity, and it is likewise the participant's duty to become properly informed about the conditions under which the service is provided and about the minimum conditions the participant must meet before carrying out the activity. I release {empresa}, as organiser of the activity, and any natural or legal person connected with the organisation, from any physical or material harm, as well as from liability arising from any accident occurring during my participation in it.

NOTE: Before the descent there is an informative, administrative and operational process, including the safety briefing and the handing out of equipment. The length of the descent depends on the river section and its flow. The descent may be suspended or changed due to river flow, weather or other conditions the guides consider unsafe. As in any sporting activity, throughout this process there may be unforeseen events that could cause injury to participants.`,
}

const PLANTILLAS: Record<string, Record<Idioma, string>> = { [FICHA_VERSION]: PARAPENTE, [FICHA_VERSION_RAFTING]: RAFTING }

// version = la de la ficha (firmada o por firmar); una versión antigua o desconocida cae en parapente
export const fichaTexto = (idioma: Idioma, empresa: string, version: string | null = FICHA_VERSION) =>
  (PLANTILLAS[version ?? ''] ?? PARAPENTE)[idioma].replaceAll('{empresa}', empresa.toUpperCase())

export const FICHA_CHECK: Record<Idioma, string> = {
  es: 'Declaro haber leído y acepto los riesgos de la actividad',
  en: 'I declare that I have read and accept the risks of the activity',
}

// Filas de la declaración de salud, en el mismo orden que la ficha de papel.
export const SALUD_ITEMS = [
  { key: 'alergias', es: 'Declara alergias', en: 'Declares allergies' },
  { key: 'medicamentos', es: 'Declara medicamentos contraindicados', en: 'Declares contraindicated medication' },
  { key: 'regimen', es: 'Régimen alimentario especial', en: 'Special diet' },  // D.S. 19 art. 34, 2.2 e)
  { key: 'enfermedades', es: 'Enfermedades o dolencias', en: 'Illnesses or ailments' },
  { key: 'operaciones', es: 'Operaciones o lesiones recientes', en: 'Recent surgery or injuries' },
  { key: 'embarazo', es: 'Embarazo', en: 'Pregnancy' },
  { key: 'drogas_alcohol', es: '¿Ha consumido algún tipo de droga o alcohol previo a la actividad?', en: 'Have you consumed any drugs or alcohol before the activity?' },
] as const

// Rafting suma lo que pide NCh2991 4.7 e)
export const SALUD_RAFTING = [
  { key: 'impedimento', es: 'Impedimento físico para ver, oír o nadar', en: 'Physical impairment affecting sight, hearing or swimming' },
] as const
export const saludItems = (rubro?: string | null) =>
  rubro === 'rafting' ? [...SALUD_ITEMS, ...SALUD_RAFTING] : [...SALUD_ITEMS]

export type SaludKey = (typeof SALUD_ITEMS)[number]['key'] | (typeof SALUD_RAFTING)[number]['key']
export type SaludItem = { si: boolean; detalle: string }
// sabe_nadar: solo rafting (NCh2991 4.7 a). Va en el mismo jsonb para no tocar firmar_ficha.
// talla y calzado: solo rafting, para tener los trajes de neopreno listos antes de que lleguen
export type Salud = Partial<Record<SaludKey | 'sabe_nadar', SaludItem>> & { talla?: string; calzado?: string }
export const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const

export const PREVISION = ['Fonasa', 'Isapre', 'Otro'] as const
export const COMO_CONOCIO = ['Google', 'Instagram', 'Facebook', 'Tik Tok', 'Otros'] as const
