// Reglas de NCh2991.Of2006 (descenso en balsa o rafting) que dependen del grado del río.
// grado null = sin definir: se trata como III, el caso más común.

export const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V']

// Tamaños de balsa de la tabla 4.6.2.2 (config_rafting.balsa)
export const BALSAS = [
  { valor: '14', texto: '14 pies' },
  { valor: '15-3', texto: '15 pies, 3 pontones' },
  { valor: '15-4', texto: '15 pies, 4 pontones' },
  { valor: '16', texto: '16 pies' },
]

export function reglasGrado(grado: number | null | undefined, balsa: string | null = '14') {
  const g = grado ?? 3
  const alto = g >= 4
  return {
    grado: g,
    // 4.6.2.2: clientes por guía. Grado III: 8, o 10 con balsa de 16 pies o de 15 con 4 pontones; IV o más: 6
    cupo: alto ? 6 : balsa === '16' || balsa === '15-4' ? 10 : 8,
    // 4.7 b) y c): edad mínima, y desde qué edad no hace falta autorización escrita del tutor
    edadMinima: alto ? 14 : 8,
    edadSinAutorizacion: alto ? 16 : 14,
    // 4.7 d): grado IV o más, experiencia en ríos grado III
    exigeExperiencia: alto,
  }
}

// 4.6.3: embarcaciones de seguridad (kayak, cataraft o balsa) mínimas según grado y balsas.
// Hasta grado III la norma solo pide (4.6.2.1) dos balsas o una de seguridad.
export function seguridadMinima(grado: number | null | undefined, balsas: number) {
  const g = grado ?? 3
  if (balsas <= 0) return 0
  if (g >= 5) return balsas <= 3 ? 2 : 3  // la tabla llega a 4 balsas; más allá, al menos 3
  if (g === 4) return balsas <= 2 ? 1 : balsas <= 5 ? 2 : 2 + Math.ceil((balsas - 5) / 5)  // una más cada 5 balsas
  return balsas < 2 ? 1 : 0
}
