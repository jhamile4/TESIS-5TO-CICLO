const { test } = require('node:test')
const assert = require('node:assert/strict')
require('./ayuda')
const { cifrar, descifrar, estaCifrado } = require('../src/utils/cifrado')

test('el token se guarda cifrado y se recupera igual', () => {
  const token = 'EAAB-token-de-pagina-de-prueba'
  const guardado = cifrar(token)
  assert.ok(estaCifrado(guardado))
  assert.ok(!guardado.includes(token))
  assert.equal(descifrar(guardado), token)
})

test('cifrar dos veces el mismo token da textos distintos', () => {
  assert.notEqual(cifrar('igual'), cifrar('igual'))
})

test('los tokens antiguos en texto plano se siguen leyendo', () => {
  assert.equal(descifrar('EAAviejo'), 'EAAviejo')
  assert.equal(descifrar(''), '')
})

test('si alguien altera el texto cifrado, se detecta', () => {
  const guardado = cifrar('token')
  assert.throws(() => descifrar(guardado.slice(0, -4) + 'AAAA'))
})

test('con otra clave no se puede descifrar', () => {
  const guardado = cifrar('token')
  const original = process.env.TOKENS_KEY
  process.env.TOKENS_KEY = 'otra-clave-distinta'
  assert.throws(() => descifrar(guardado))
  process.env.TOKENS_KEY = original
})
