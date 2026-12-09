import assert from 'node:assert/strict'
import { reglasGrado, seguridadMinima } from './rafting.ts'

assert.equal(reglasGrado(null).cupo, 8)
assert.equal(reglasGrado(4).cupo, 6)
assert.equal(reglasGrado(3, '16').cupo, 10)
assert.equal(reglasGrado(3, '15-3').cupo, 8)
assert.equal(reglasGrado(4, '16').cupo, 6)
assert.equal(reglasGrado(3).edadMinima, 8)
assert.equal(reglasGrado(5).edadMinima, 14)
assert.equal(reglasGrado(4).exigeExperiencia, true)
assert.equal(seguridadMinima(3, 1), 1)   // una sola balsa: necesita una de seguridad
assert.equal(seguridadMinima(3, 2), 0)
assert.equal(seguridadMinima(4, 2), 1)
assert.equal(seguridadMinima(4, 3), 2)
assert.equal(seguridadMinima(4, 5), 2)
assert.equal(seguridadMinima(4, 6), 3)
assert.equal(seguridadMinima(5, 1), 2)
assert.equal(seguridadMinima(5, 4), 3)
console.log('rafting ok')
