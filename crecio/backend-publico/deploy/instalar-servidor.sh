#!/usr/bin/env bash
# Instala la API de CRECIO en un servidor Ubuntu 24.04 (AWS EC2 u otro VPS).
# Uso, dentro del servidor:
#   bash instalar-servidor.sh                    → instala todo (sin HTTPS todavía)
#   bash instalar-servidor.sh api.tudominio.com  → además activa HTTPS para ese dominio
# Se puede ejecutar varias veces: lo que ya está instalado no se repite.
set -euo pipefail

DOMINIO="${1:-}"
REPO="https://github.com/jhamile4/TESIS-5TO-CICLO.git"
RAMA="rama-prueba"
CARPETA="$HOME/crecio-repo"
API="$CARPETA/crecio/backend-publico"

paso() { echo; echo "==> $1"; }

paso "1/7 Actualizar Ubuntu"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get upgrade -y

paso "2/7 Memoria extra (swap de 1 GB: el servidor solo tiene 1 GB de RAM)"
if [ ! -f /swapfile ]; then
  sudo fallocate -l 1G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
fi

paso "3/7 Instalar Node.js 22, Git, Nginx y PM2"
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1)" != "v22" ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo apt-get install -y git nginx
command -v pm2 >/dev/null || sudo npm install -g pm2

paso "4/7 Descargar el código desde GitHub"
if [ -d "$CARPETA/.git" ]; then
  git -C "$CARPETA" fetch origin "$RAMA"
  git -C "$CARPETA" checkout "$RAMA"
  git -C "$CARPETA" pull --ff-only origin "$RAMA"
else
  git clone --branch "$RAMA" "$REPO" "$CARPETA"
fi
cd "$API"
npm ci --omit=dev

paso "5/7 Variables de entorno (.env)"
if [ ! -f "$API/.env" ]; then
  cp "$API/.env.example" "$API/.env"
  chmod 600 "$API/.env"
  echo
  echo "Falta completar el archivo .env con tus claves. Ejecuta:"
  echo "   nano $API/.env"
  echo "Pon NODE_ENV=production y PORT=3001, guarda (Ctrl+O, Enter, Ctrl+X)"
  echo "y vuelve a ejecutar este script."
  exit 1
fi
chmod 600 "$API/.env"

paso "6/7 Encender la API con PM2 (se reinicia sola si falla o si se reinicia el servidor)"
pm2 startOrReload "$API/deploy/ecosystem.config.js" --env production
pm2 save
sudo env PATH="$PATH" pm2 startup systemd -u "$USER" --hp "$HOME" >/dev/null

paso "7/7 Configurar Nginx (recibe las visitas y se las pasa a la API)"
NOMBRE="${DOMINIO:-_}"
sed "s/__DOMINIO__/$NOMBRE/" "$API/deploy/nginx-crecio-api.conf" | sudo tee /etc/nginx/sites-available/crecio-api >/dev/null
sudo ln -sf /etc/nginx/sites-available/crecio-api /etc/nginx/sites-enabled/crecio-api
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

if [ -n "$DOMINIO" ]; then
  paso "Extra: HTTPS gratis con Let's Encrypt para $DOMINIO"
  sudo apt-get install -y certbot python3-certbot-nginx
  sudo certbot --nginx -d "$DOMINIO" --non-interactive --agree-tos --register-unsafely-without-email --redirect
fi

echo
echo "Listo. Prueba en el navegador: http://$(curl -s https://checkip.amazonaws.com)"
[ -n "$DOMINIO" ] && echo "y también: https://$DOMINIO"
echo "Ver registros de la API: pm2 logs crecio-api"
