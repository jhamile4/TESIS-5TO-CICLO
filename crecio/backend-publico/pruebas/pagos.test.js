const { test, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { db, stripe } = require('./ayuda')
const planService = require('../src/services/planService')

// Un pago de Stripe correcto para el plan Pro mensual de la usuaria 7
const pagoBueno = (extra = {}) => ({
  status: 'succeeded', amount: 3900, currency: 'pen',
  metadata: { tipo: 'plan', planId: 'pro', clienteId: '7' },
  ...extra,
})

let planActual
beforeEach(() => {
  stripe.actualizados = []
  db.consultas = []
  planActual = { plan: 'gratis', plan_expira: null }
  db.responder = (sql) => (sql.includes('SELECT plan, plan_expira') ? { rows: [planActual] } : { rows: [] })
})

const guardado = () => db.consultas.find((c) => c.sql.includes('UPDATE negocio SET plan'))

test('pago correcto: activa Pro por 1 mes y marca el pago como usado', async () => {
  stripe.pago = pagoBueno()
  const res = await planService.confirmarPlan('pi_1', 'pro', 7)
  assert.equal(res.plan, 'pro')
  const [plan, expira, cliente] = guardado().params
  assert.equal(plan, 'pro')
  assert.equal(cliente, 7)
  const dias = (expira - Date.now()) / 86400000
  assert.ok(dias > 27 && dias < 32)
  assert.equal(stripe.actualizados[0].datos.metadata.aplicado, 'true')
})

test('renovar antes de que venza suma el mes a lo que le queda', async () => {
  const venceEn = new Date(Date.now() + 10 * 86400000)
  planActual = { plan: 'pro', plan_expira: venceEn.toISOString() }
  stripe.pago = pagoBueno()
  await planService.confirmarPlan('pi_2', 'pro', 7)
  const dias = (guardado().params[1] - Date.now()) / 86400000
  assert.ok(dias > 37 && dias < 42)
})

test('pago no completado: no activa nada', async () => {
  stripe.pago = pagoBueno({ status: 'requires_payment_method' })
  await assert.rejects(planService.confirmarPlan('pi_3', 'pro', 7), (err) => err.message.includes('no fue completado'))
  assert.equal(guardado(), undefined)
})

test('pago de otra persona, otro monto u otro plan: se rechaza', async () => {
  for (const pago of [
    pagoBueno({ metadata: { tipo: 'plan', planId: 'pro', clienteId: '99' } }),
    pagoBueno({ amount: 100 }),
    pagoBueno({ metadata: { tipo: 'plan', planId: 'pro_anual', clienteId: '7' } }),
  ]) {
    stripe.pago = pago
    await assert.rejects(planService.confirmarPlan('pi_4', 'pro', 7), (err) => err.message.includes('no corresponde'))
  }
  assert.equal(guardado(), undefined)
})

test('un mismo pago no se puede usar dos veces', async () => {
  stripe.pago = pagoBueno({ metadata: { tipo: 'plan', planId: 'pro', clienteId: '7', aplicado: 'true' } })
  await assert.rejects(planService.confirmarPlan('pi_5', 'pro', 7), (err) => err.status === 409)
})

test('plan inexistente: 400', async () => {
  await assert.rejects(planService.confirmarPlan('pi_6', 'premium', 7), (err) => err.status === 400)
})
