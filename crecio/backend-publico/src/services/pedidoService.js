const pedidoModel = require('../models/pedidoModel')

const MAX_MENSAJE = 5000 // un pedido por WhatsApp con muchos productos cabe de sobra

const registrarPedidoPublico = async (negocioId, mensajeGenerado) => {
  // La ruta es pública: se valida antes de tocar la base de datos
  const id = Number(negocioId)
  if (!Number.isInteger(id) || id <= 0)
    throw { status: 400, message: 'Negocio no válido' }
  const mensaje = typeof mensajeGenerado === 'string' ? mensajeGenerado.trim() : ''
  if (!mensaje || mensaje.length > MAX_MENSAJE)
    throw { status: 400, message: 'El mensaje del pedido está vacío o es demasiado largo' }

  await pedidoModel.createWhatsapp(id, mensaje)
  return { message: 'Pedido registrado correctamente' }
}

module.exports = { registrarPedidoPublico }
