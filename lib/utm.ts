// Valor de la UTM de un mes, leído de la tabla anual del SII
// (https://www.sii.cl/valores_y_fechas/utm/utm<año>.htm). mes = 'YYYY-MM'.
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

export const urlUtm = (mes: string) => `https://www.sii.cl/valores_y_fechas/utm/utm${mes.slice(0, 4)}.htm`

// null si el SII todavía no publica ese mes (la celda viene vacía)
export function utmDelMes(html: string, mes: string): number | null {
  const nombre = MESES[Number(mes.slice(5, 7)) - 1]
  const m = html.match(new RegExp(`<th>${nombre}</th>\\s*<td>([\\d.]+)</td>`))
  return m ? Number(m[1].replace(/\./g, '')) : null
}
