const { test, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { db } = require('./ayuda')
const limites = require('../src/services/limitesPlan')

// La base falsa responde que el negocio ya tiene `total` productos, usos de IA o fotos
const conTotal = (total) => { db.responder = () => ({ rows: [{ total: String(total) }] }) }
beforeEach(() => conTotal(0))

const gratis   = { pk_id: 1, plan: 'gratis', plan_expira: null }
const pro      = { pk_id: 1, plan: 'pro', plan_expira: new Date(Date.now() + 86400000).toISOString() }
const vencido  = { pk_id: 1, plan: 'pro', plan_expira: new Date(Date.now() - 86400000).toISOString() }

const esLimiteDePlan = (err) => err.status === 402 && err.codigo === 'PLAN_LIMITE'

test('un Pro vencido vuelve a Gratis', () => {
  assert.equal(limites.planVigente(pro), 'pro')
  assert.equal(limites.planVigente(vencido), 'gratis')
  assert.equal(limites.planVigente(gratis), 'gratis')
})

test('Gratis: hasta 20 productos; el 21 se rechaza', async () => {
  conTotal(19)
  await limites.exigirCupoProductos(gratis)
  conTotal(20)
  await assert.rejects(limites.exigirCupoProductos(gratis), esLimiteDePlan)
})

test('Pro: productos sin límite', async () => {
  conTotal(5000)
  await limites.exigirCupoProductos(pro)
})

test('IA: Gratis 10 al mes, Pro 300 al mes', async () => {
  conTotal(10)
  await assert.rejects(limites.exigirCupoIa(gratis), esLimiteDePlan)
  await limites.exigirCupoIa(pro)
  conTotal(300)
  await assert.rejects(limites.exigirCupoIa(pro), (err) => err.message.includes('se renueva el próximo mes'))
})

test('publicar en redes es solo del Pro (y no de un Pro vencido)', () => {
  limites.exigirPublicarEnRedes(pro)
  assert.throws(() => limites.exigirPublicarEnRedes(gratis), esLimiteDePlan)
  assert.throws(() => limites.exigirPublicarEnRedes(vencido), esLimiteDePlan)
})

test('galería: Gratis 3 fotos, Pro 8', async () => {
  await assert.rejects(limites.exigirCupoFotos(gratis, 3), esLimiteDePlan)
  await limites.exigirCupoFotos(pro, 7)
  await assert.rejects(limites.exigirCupoFotos(pro, 8), (err) => err.status === 400)
})
