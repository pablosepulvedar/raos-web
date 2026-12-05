import assert from 'node:assert/strict'
import { utmDelMes } from './utm.ts'

const html = `<tr><th>Noviembre</th>\n <td>72.440</td><td>869.280</td></tr><tr><th>Diciembre</th>\n <td>72.802</td></tr><tr><th>Enero</th>\n <td>&nbsp;</td></tr>`
assert.equal(utmDelMes(html, '2026-11'), 72440)
assert.equal(utmDelMes(html, '2026-12'), 72802)
assert.equal(utmDelMes(html, '2026-01'), null)  // mes sin publicar
console.log('utm ok')
