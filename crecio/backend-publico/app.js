// Arma la aplicación Express sin encenderla: así las pruebas la usan sin abrir un puerto
require('dotenv').config()
const express      = require('express')
const cors         = require('cors')
const helmet       = require('helmet')
const limitar      = require('./src/middleware/limitarPeticiones')
const routes       = require('./src/routes/index')
const errorHandler = require('./src/middleware/errorHandler')
const programadas  = require('./src/jobs/publicacionesProgramadas')

const app  = express()

// Render pone un proxy delante: así la API ve la IP real de cada visitante (la usa el límite de peticiones)
app.set('trust proxy', 1)

// Cabeceras de seguridad (evitan que la API se cargue dentro de otras páginas, ocultan que es Express, etc.)
app.use(helmet())

// Dominios de los frontends que pueden llamar a la API, separados por comas.
// En producción: CORS_ORIGINS=https://crecio.vercel.app,https://crecio-panel.vercel.app
const origenesPermitidos = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map((origen) => origen.trim().replace(/\/$/, ''))
  .filter(Boolean)

app.use(cors({
  origin: origenesPermitidos,
  credentials: true,
}))
app.use(express.json({ limit: '15mb' })) // las imágenes llegan en base64 desde el panel

app.use('/api', limitar.general, routes)

app.post('/api/tareas/publicaciones-programadas', programadas.rutaExterna)

app.get('/', (req, res) => {
  res.json({ mensaje: 'API CRECIO funcionando' })
})

app.use(errorHandler)

module.exports = app
