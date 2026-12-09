// Campos obligatorios de la ficha (D.S. 19 art. 34: datos personales, contacto de
// emergencia, declaración de salud y aceptación; menores con padre, madre o tutor,
// NCh3014 6.1.1). Lo usan el formulario, para marcar en rojo, y la API, que no
// confía en el navegador. Devuelve las claves en el orden en que aparecen.
import { saludItems, type Salud } from './ficha-texto.ts'
import { reglasGrado } from './rafting.ts'

export type DatosFicha = {
  nombre: string; documento: string; edad: string | number; peso: string | number; nacionalidad: string
  emergencia_nombre: string; emergencia_telefono: string; emergencia_parentesco: string
  tutor_nombre: string; tutor_documento: string
  salud?: Salud | null; acepta: boolean; esMenor: boolean; rubro?: string | null
  grado?: number | null; experiencia_previa?: boolean  // rafting: grado del río de la salida
}

const vacio = (v: unknown) => !String(v ?? '').trim()

export function faltantesFicha(d: DatosFicha): string[] {
  const edad = Number(d.edad)
  const faltan: string[] = []
  if (vacio(d.nombre)) faltan.push('nombre')
  if (vacio(d.documento)) faltan.push('documento')
  const rafting = d.rubro === 'rafting'
  // NCh2991 4.7: en rafting la edad mínima depende del grado (8 hasta grado III, 14 en IV-V)
  const reglas = reglasGrado(d.grado)
  if (!Number.isInteger(edad) || edad < (rafting ? reglas.edadMinima : 1) || edad > 120) faltan.push('edad')
  // NCh3014: peso del cliente + piloto dentro del rango de la vela. En rafting es opcional.
  const peso = Number(d.peso)
  if (rafting ? !vacio(d.peso) && (!Number.isInteger(peso) || peso < 10 || peso > 250)
              : !Number.isInteger(peso) || peso < 10 || peso > 250) faltan.push('peso')
  if (vacio(d.nacionalidad)) faltan.push('nacionalidad')
  if (d.esMenor) {
    if (vacio(d.tutor_nombre)) faltan.push('tutor_nombre')
    if (vacio(d.tutor_documento)) faltan.push('tutor_documento')
  }
  if (vacio(d.emergencia_nombre)) faltan.push('emergencia_nombre')
  if (String(d.emergencia_telefono ?? '').replace(/\D/g, '').length < 8) faltan.push('emergencia_telefono')
  if (vacio(d.emergencia_parentesco)) faltan.push('emergencia_parentesco')
  // 4.7 d): grado IV o más, experiencia en ríos grado III
  if (rafting && reglas.exigeExperiencia && !d.experiencia_previa) faltan.push('experiencia')
  // Rafting: la talla del traje de neopreno (el calzado es opcional)
  if (rafting && !d.salud?.talla) faltan.push('talla')
  // NCh2991 4.7 a): para todos los grados, saber nadar
  if (rafting && !d.salud?.sabe_nadar?.si) faltan.push('sabe_nadar')
  // Si declara algo de salud, tiene que decir qué
  for (const item of saludItems(d.rubro)) {
    const v = d.salud?.[item.key]
    if (v?.si && vacio(v.detalle)) faltan.push(`salud_${item.key}`)
  }
  if (!d.acepta) faltan.push('acepta')
  return faltan
}
