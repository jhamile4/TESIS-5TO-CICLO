#!/usr/bin/env bash
# Baja los últimos cambios de GitHub y reinicia la API sin cortar el servicio.
# Uso, dentro del servidor:  bash ~/crecio-repo/crecio/backend-publico/deploy/actualizar.sh
set -euo pipefail
CARPETA="$HOME/crecio-repo"
API="$CARPETA/crecio/backend-publico"

git -C "$CARPETA" pull --ff-only
cd "$API"
npm ci --omit=dev
pm2 reload crecio-api
pm2 save
echo "API actualizada. Registros: pm2 logs crecio-api"
