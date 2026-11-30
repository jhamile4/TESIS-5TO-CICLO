// Configuración de PM2: mantiene la API encendida en el servidor y la reinicia si falla.
// Una sola copia, porque la tarea de publicaciones programadas corre dentro de la API.
module.exports = {
  apps: [
    {
      name: 'crecio-api',
      cwd: __dirname + '/..',
      script: 'index.js',
      instances: 1,
      autorestart: true,
      max_memory_restart: '400M', // si pasa de 400 MB (el servidor tiene 1 GB), se reinicia
      env_production: {
        NODE_ENV: 'production',
      },
    },
  ],
}
