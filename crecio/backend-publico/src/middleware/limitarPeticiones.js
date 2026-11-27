const rateLimit = require('express-rate-limit')

// Límites de peticiones por IP. Si alguien las supera, recibe 429 y debe esperar.
// Evitan que un atacante pruebe miles de contraseñas o gaste la cuota de la IA.
const crear = (ventanaMin, max, message, extra = {}) =>
  rateLimit({
    windowMs: ventanaMin * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message },
    ...extra,
  })

// Uso normal de toda la API: holgado para que navegar el directorio nunca lo toque
const general = crear(15, 1000, 'Demasiadas peticiones. Espera unos minutos.')

// Login: solo cuentan los intentos fallidos, así una red compartida (colegio, oficina) no se bloquea
const login = crear(15, 10, 'Demasiados intentos fallidos. Espera 15 minutos.', {
  skipSuccessfulRequests: true,
})

// Registro, códigos de verificación y recuperación de contraseña (envían correos)
const cuenta = crear(15, 10, 'Demasiados intentos. Espera 15 minutos.')

// Chatbots y generación con IA
const ia = crear(1, 15, 'Estás usando la IA muy rápido. Espera un minuto.')

module.exports = { general, login, cuenta, ia }
