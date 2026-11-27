const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { db, levantarApp } = require('./ayuda')

let api
before(async () => { api = await levantarApp() })
after(() => api.cerrar())
beforeEach(() => { db.consultas = []; db.responder = () => ({ rows: [] }) })

const insertados = () => db.consultas.filter((c) => c.sql.includes('INSERT INTO pedido_whatsapp'))

test('pedido por WhatsApp válido: se guarda', async () => {
  const res = await api.pedir('POST', '/api/pedidos/publico', { fk_negocio_id: 3, mensaje_generado: 'Hola, quiero 2 panes' })
  assert.equal(res.status, 200)
  assert.deepEqual(insertados()[0].params, [3, 'Hola, quiero 2 panes'])
})

test('pedido sin negocio, con negocio inválido o sin mensaje: 400 y no se guarda', async () => {
  for (const cuerpo of [
    { mensaje_generado: 'hola' },
    { fk_negocio_id: 'abc', mensaje_generado: 'hola' },
    { fk_negocio_id: -1, mensaje_generado: 'hola' },
    { fk_negocio_id: 3, mensaje_generado: '   ' },
    { fk_negocio_id: 3, mensaje_generado: 'x'.repeat(5001) },
  ]) {
    const res = await api.pedir('POST', '/api/pedidos/publico', cuerpo)
    assert.equal(res.status, 400, JSON.stringify(cuerpo).slice(0, 60))
  }
  assert.equal(insertados().length, 0)
})
