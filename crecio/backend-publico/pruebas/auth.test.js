const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const jwt    = require('jsonwebtoken')
const { db, levantarApp } = require('./ayuda')

let api
const hash = bcrypt.hashSync('Clave-Correcta-1', 4)

// Simula la tabla "cliente" con una sola usuaria y su negocio
const usuaria = (extra = {}) => ({ pk_id: 7, nombre: 'Rosa', email: 'rosa@prueba.test', password: hash, email_verificado: true, ...extra })
const responderCon = (cliente) => (sql) => {
  if (sql.includes('FROM cliente WHERE email')) return { rows: cliente ? [cliente] : [] }
  if (sql.includes('FROM negocio WHERE fk_cliente_id')) return { rows: [{ pk_id: 3, nombre: 'Bodega Rosa' }] }
  return { rows: [] }
}

before(async () => { api = await levantarApp() })
after(() => api.cerrar())
beforeEach(() => { db.responder = responderCon(usuaria()) })

// Cada prueba usa una IP distinta para que el límite de intentos de una no afecte a otra
let ip = 1
const desde = () => ({ 'X-Forwarded-For': `10.0.0.${ip++}` })

test('login correcto: devuelve token de 24 horas y la cookie de sesión', async () => {
  const res = await api.pedir('POST', '/api/auth/login', { email: 'rosa@prueba.test', password: 'Clave-Correcta-1' }, desde())
  assert.equal(res.status, 200)
  assert.equal(res.body.cliente.negocioId, 3)
  const datos = jwt.verify(res.body.token, process.env.JWT_SECRET)
  assert.equal(datos.id, 7)
  assert.equal((datos.exp - datos.iat) / 3600, 24)
  assert.match(res.headers.get('set-cookie'), /panel_token=.*HttpOnly.*Max-Age=86400/)
})

test('login con contraseña incorrecta: 400 y no dice si el correo existe', async () => {
  const res = await api.pedir('POST', '/api/auth/login', { email: 'rosa@prueba.test', password: 'otra' }, desde())
  assert.equal(res.status, 400)
  assert.equal(res.body.message, 'Email o contraseña incorrectos')
  assert.equal(res.body.token, undefined)
})

test('login con correo que no existe: mismo mensaje que contraseña incorrecta', async () => {
  db.responder = responderCon(null)
  const res = await api.pedir('POST', '/api/auth/login', { email: 'nadie@prueba.test', password: 'x' }, desde())
  assert.equal(res.status, 400)
  assert.equal(res.body.message, 'Email o contraseña incorrectos')
})

test('login sin verificar el correo: 403', async () => {
  db.responder = responderCon(usuaria({ email_verificado: false }))
  const res = await api.pedir('POST', '/api/auth/login', { email: 'rosa@prueba.test', password: 'Clave-Correcta-1' }, desde())
  assert.equal(res.status, 403)
})

test('después de 10 intentos fallidos la IP queda bloqueada (429)', async () => {
  const misma = desde()
  for (let i = 0; i < 10; i++) {
    const res = await api.pedir('POST', '/api/auth/login', { email: 'rosa@prueba.test', password: 'mala' }, misma)
    assert.equal(res.status, 400)
  }
  const bloqueado = await api.pedir('POST', '/api/auth/login', { email: 'rosa@prueba.test', password: 'Clave-Correcta-1' }, misma)
  assert.equal(bloqueado.status, 429)
})

test('los logins correctos no cuentan para el bloqueo', async () => {
  const misma = desde()
  for (let i = 0; i < 12; i++) {
    const res = await api.pedir('POST', '/api/auth/login', { email: 'rosa@prueba.test', password: 'Clave-Correcta-1' }, misma)
    assert.equal(res.status, 200)
  }
})

test('rutas privadas sin token o con token falso: 401', async () => {
  assert.equal((await api.pedir('GET', '/api/auth/session')).status, 401)
  const falso = jwt.sign({ id: 7 }, 'otro-secreto')
  assert.equal((await api.pedir('GET', '/api/auth/session', null, { Authorization: `Bearer ${falso}` })).status, 401)
})

test('la API envía cabeceras de seguridad (helmet)', async () => {
  const res = await api.pedir('GET', '/')
  assert.equal(res.headers.get('x-powered-by'), null)
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
})
