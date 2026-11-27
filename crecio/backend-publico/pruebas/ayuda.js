// Preparación común de las pruebas (npm test): nunca se toca la base de datos real ni Stripe.
// Se reemplazan por versiones falsas ("mocks") que responden lo que cada prueba necesita.

// Valores de prueba. dotenv no pisa variables ya definidas, así que el .env real no se usa
Object.assign(process.env, {
  NODE_ENV: 'test',
  JWT_SECRET: 'secreto-solo-para-pruebas',
  TOKENS_KEY: 'clave-de-tokens-solo-para-pruebas',
  STRIPE_SECRET_KEY: 'sk_test_falsa',
  GROQ_API_KEY: 'gsk_falsa',
  SUPABASE_URL: 'http://localhost:54321',
  SUPABASE_SERVICE_KEY: 'falsa',
  DB_HOST: '127.0.0.1',
})

const path = require('path')

const reemplazarModulo = (ruta, exportado) => {
  const archivo = require.resolve(ruta)
  require.cache[archivo] = { id: archivo, filename: archivo, loaded: true, exports: exportado }
}

// Base de datos falsa: cada prueba define `db.responder = (sql, params) => ({ rows: [...] })`
const db = {
  responder: () => ({ rows: [] }),
  consultas: [],
  query: async (sql, params) => {
    db.consultas.push({ sql, params })
    return db.responder(sql, params)
  },
  connect: async () => ({ query: db.query, release: () => {} }),
  on: () => {},
  end: async () => {},
}
reemplazarModulo(path.join(__dirname, '../src/config/db'), db)

// Stripe falso: cada prueba define `stripe.pago` (lo que devuelve "retrieve")
const stripe = { pago: null, actualizados: [] }
class StripeFalso {
  constructor() {
    this.paymentIntents = {
      create: async (datos) => ({ id: 'pi_falso', client_secret: 'cs_falso', ...datos }),
      retrieve: async () => stripe.pago,
      update: async (id, datos) => { stripe.actualizados.push({ id, datos }) },
    }
  }
}
reemplazarModulo('stripe', StripeFalso)

// Enciende la app en un puerto libre y devuelve una función para hacer peticiones
const levantarApp = async () => {
  const app = require('../app')
  const servidor = await new Promise((ok) => { const s = app.listen(0, () => ok(s)) })
  const base = `http://127.0.0.1:${servidor.address().port}`
  const pedir = async (metodo, ruta, cuerpo, cabeceras = {}) => {
    const res = await fetch(base + ruta, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...cabeceras },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    })
    return { status: res.status, headers: res.headers, body: await res.json().catch(() => null) }
  }
  return { pedir, cerrar: () => servidor.close() }
}

module.exports = { db, stripe, levantarApp }
