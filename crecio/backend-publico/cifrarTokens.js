// Cifra los tokens de Meta que se guardaron antes en texto plano. Se ejecuta una sola vez:
//   npm run cifrar-tokens            → solo cuenta cuántos faltan
//   npm run cifrar-tokens -- --aplicar → los cifra
require('dotenv').config()
const pool = require('./src/config/db')
const { cifrar, estaCifrado } = require('./src/utils/cifrado')

const main = async () => {
  const aplicar = process.argv.includes('--aplicar')
  const { rows } = await pool.query(
    `SELECT pk_id, access_token FROM red_social_cuenta WHERE access_token IS NOT NULL AND access_token <> ''`
  )
  const pendientes = rows.filter((fila) => !estaCifrado(fila.access_token))
  console.log(`Tokens guardados: ${rows.length}. Sin cifrar: ${pendientes.length}.`)

  if (aplicar) {
    for (const fila of pendientes)
      await pool.query('UPDATE red_social_cuenta SET access_token = $1 WHERE pk_id = $2', [cifrar(fila.access_token), fila.pk_id])
    console.log(`Cifrados: ${pendientes.length}.`)
  } else if (pendientes.length) {
    console.log('Para cifrarlos ejecuta: npm run cifrar-tokens -- --aplicar')
  }
  await pool.end()
}

main().catch((err) => { console.error(err.message || err); process.exit(1) })
