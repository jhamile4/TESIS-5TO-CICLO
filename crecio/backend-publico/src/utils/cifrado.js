const crypto = require('crypto')

// Cifra los tokens de Facebook/Instagram antes de guardarlos en la base de datos.
// Si alguien lee la tabla (una copia filtrada, un acceso indebido), solo ve texto sin sentido.
// AES-256-GCM: cifrado estándar que además detecta si el texto fue alterado.

const PREFIJO = 'v1:'

// La clave sale de TOKENS_KEY. Si no está, se deriva de JWT_SECRET para no romper el despliegue,
// pero lo correcto es definir TOKENS_KEY aparte (ver DESPLIEGUE.md).
const obtenerClave = () => {
  const base = process.env.TOKENS_KEY || process.env.JWT_SECRET
  if (!base) throw new Error('Falta TOKENS_KEY para cifrar los tokens')
  return crypto.createHash('sha256').update(base).digest() // 32 bytes
}

const cifrar = (texto) => {
  if (!texto) return ''
  const iv       = crypto.randomBytes(12)
  const cipher   = crypto.createCipheriv('aes-256-gcm', obtenerClave(), iv)
  const cifrado  = Buffer.concat([cipher.update(String(texto), 'utf8'), cipher.final()])
  const etiqueta = cipher.getAuthTag()
  return PREFIJO + [iv, etiqueta, cifrado].map((b) => b.toString('base64')).join(':')
}

// Los tokens guardados antes de este cambio están en texto plano: se devuelven tal cual
const descifrar = (valor) => {
  if (!valor || !valor.startsWith(PREFIJO)) return valor || ''
  const [iv, etiqueta, cifrado] = valor.slice(PREFIJO.length).split(':').map((p) => Buffer.from(p, 'base64'))
  const decipher = crypto.createDecipheriv('aes-256-gcm', obtenerClave(), iv)
  decipher.setAuthTag(etiqueta)
  return Buffer.concat([decipher.update(cifrado), decipher.final()]).toString('utf8')
}

const estaCifrado = (valor) => Boolean(valor) && valor.startsWith(PREFIJO)

module.exports = { cifrar, descifrar, estaCifrado }
