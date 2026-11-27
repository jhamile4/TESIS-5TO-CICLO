const express = require('express')
const router  = express.Router()
const limitar  = require('../middleware/limitarPeticiones')
const { chatNegocio, chatCrecio } = require('../controllers/chatController')

router.post('/negocio', limitar.ia, chatNegocio)
router.post('/crecio',  limitar.ia, chatCrecio)

module.exports = router