require('dotenv').config()
const { Pool } = require('pg')

const pool = new Pool({
  host:     process.env.DB_HOST,
  port:     process.env.DB_PORT,
  database: process.env.DB_NAME,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl:      { rejectUnauthorized: false },
})

pool.on('error', (err) => {
  console.error('⚠️ Error en cliente inactivo de PostgreSQL:', err.message)
})

pool.connect()
  .then((cliente) => {
    cliente.release() // devolver la conexión al pool; antes quedaba ocupada para siempre
    console.log('Conectado a PostgreSQL - Supabase')
  })
  .catch(err => console.error('Error conectando:', err.message))

module.exports = pool
