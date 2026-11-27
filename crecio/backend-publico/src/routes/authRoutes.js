const express = require('express')
const verifyToken = require('../middleware/verifyToken')
const router  = express.Router()
const {
  register,
  login,
  registroCompleto,
  registroComprador,
  verificarComprador,
  reenviarCodigo,
  verificarEmail,
  getSession,
  solicitarRecuperacion,
  restablecerPassword,
  cambiarPassword,
  logout,
} = require('../controllers/authController')

const limitar = require('../middleware/limitarPeticiones')

router.post('/register',             limitar.cuenta, register)
router.post('/login',                limitar.login, login)
router.get('/session',               verifyToken, getSession)
router.post('/logout',               logout)
router.post('/registro',             limitar.cuenta, registroCompleto)
router.post('/registro-comprador',   limitar.cuenta, registroComprador)
router.post('/verificar-comprador',  limitar.cuenta, verificarComprador)
router.post('/reenviar-codigo',      limitar.cuenta, reenviarCodigo)
router.post('/verificar',            limitar.cuenta, verificarEmail)
router.post('/recuperar',            limitar.cuenta, solicitarRecuperacion)
router.post('/restablecer',          limitar.cuenta, restablecerPassword)
router.put('/contrasena',            verifyToken, limitar.login, cambiarPassword)

module.exports = router