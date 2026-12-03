# Despliegue de CRECIO en línea

CRECIO tiene tres partes que se publican por separado:

| Parte | Carpeta | Dónde se publica | Costo |
|---|---|---|---|
| API (backend) | `crecio/backend-publico` | **AWS EC2** (servidor propio, sección 7) | Capa gratuita |
| Sitio público (tiendas) | `crecio/frontend-publico` | **Vercel** | Gratis |
| Panel del negocio | `crecio/frontend-panel` | **Vercel** | Gratis |
| Base de datos y archivos | — | **Supabase** (ya está en línea) | Gratis |
| Dominio | — | **Namecheap** | ~US$ 12/año |

**Cómo está publicado hoy (producción):**

| Dirección | Qué es | Dónde está |
|---|---|---|
| `https://crecioperu.com` | Sitio público | Vercel |
| `https://panel.crecioperu.com` | Panel del negocio | Vercel |
| `https://api.crecioperu.com` | API | AWS EC2 (Nginx + PM2) |

> Las secciones 1 a 4 explican la primera versión, con la API en **Render**. Render ya
> está **suspendido**: la API corre ahora en AWS EC2 (sección 7). Se dejan esos pasos
> como alternativa gratuita.
>
> El orden importa: primero la API (para tener su URL), luego los dos frontends,
> y al final se vuelve a la API para autorizar los dominios de los frontends.

---

## 0. Antes de empezar

1. **El código debe estar en GitHub.** Render y Vercel lo descargan desde ahí.
   El repositorio actual está en la organización `Tecsupsoft` (GitHub Classroom).
   Si Render o Vercel no pueden verlo, haz un *fork* a tu cuenta personal o pide
   acceso a la organización.
2. Ten a mano los valores de tu archivo `backend-publico/.env` (no lo subas a GitHub).
3. Crea cuentas gratuitas en [render.com](https://render.com) y [vercel.com](https://vercel.com)
   entrando con tu cuenta de GitHub.

---

## 1. API en Render

1. En Render: **New → Web Service** y elige el repositorio.
2. Configura:
   - **Root Directory:** `crecio/backend-publico`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
3. En **Environment Variables** agrega las mismas variables de tu `.env`
   (la lista completa está en `backend-publico/.env.example`), y además:
   - `NODE_ENV` = `production`
   - `CORS_ORIGINS` = déjalo como `http://localhost:5173` por ahora; lo cambias en el paso 4.
   - No pongas `PORT`: Render lo asigna solo.
   - `TOKENS_KEY` = un texto largo inventado (mínimo 32 caracteres), distinto de `JWT_SECRET`.
     Sirve para cifrar los tokens de Facebook e Instagram en la base de datos (ver paso 4.2).
     **No lo cambies después:** si cambia, hay que volver a conectar las redes.
4. Pulsa **Create Web Service** y espera a que diga *Live*.
5. Abre la URL que te da (por ejemplo `https://crecio-api.onrender.com`).
   Debe mostrar `{"mensaje":"API CRECIO funcionando"}`.

> **Importante para la demo:** en el plan gratis, Render "duerme" la API tras
> 15 minutos sin uso y la primera petición tarda ~50 segundos en despertarla.
> **Abre la URL de la API un par de minutos antes de presentar.**

---

## 2. Sitio público en Vercel

1. En Vercel: **Add New → Project** y elige el repositorio.
2. Configura:
   - **Root Directory:** `crecio/frontend-publico`
   - **Framework Preset:** Vite (lo detecta solo)
3. En **Environment Variables** (lista en `frontend-publico/.env.example`):
   - `VITE_API_URL` = `https://TU-API.onrender.com/api`
   - `VITE_PANEL_URL` = déjalo vacío por ahora; lo completas en el paso 4.
   - `VITE_STRIPE_PUBLIC_KEY` = tu clave pública de Stripe (`pk_test_...`)
4. **Deploy.** Anota la URL (por ejemplo `https://crecio.vercel.app`).

## 3. Panel en Vercel

Igual que el paso 2, pero:
- **Root Directory:** `crecio/frontend-panel`
- Variables (lista en `frontend-panel/.env.example`):
  - `VITE_API_URL` = `https://TU-API.onrender.com/api`
  - `VITE_PUBLIC_URL` = la URL del sitio público del paso 2

Anota la URL (por ejemplo `https://crecio-panel.vercel.app`).

---

## 4. Conectar las tres partes

1. **Render (API):**
   - `CORS_ORIGINS` = `https://crecio.vercel.app,https://crecio-panel.vercel.app`
     (tus dos URLs de Vercel, separadas por coma, sin `/` al final)
   - `PANEL_URL` = `https://crecio-panel.vercel.app`
   - Guarda: Render reinicia la API solo.
2. **Vercel (sitio público):** pon `VITE_PANEL_URL` = la URL del panel y haz
   **Redeploy** (las variables `VITE_` se aplican al construir, no en caliente).

---

## 4.1 Publicaciones programadas (que no se duerma la API)

La API revisa cada minuto si hay publicaciones programadas cuya hora llegó. En el plan gratis
de Render la API se duerme sin visitas, y dormida no revisa. Para evitarlo:

1. En Render agrega la variable `CRON_SECRET` con un texto largo inventado (mínimo 16 caracteres).
2. Crea una cuenta gratis en [cron-job.org](https://cron-job.org) y un trabajo nuevo:
   - **URL:** `https://TU-API.onrender.com/api/tareas/publicaciones-programadas`
   - **Método:** `POST` · **Frecuencia:** cada 5 minutos
   - **Cabecera (Header):** `x-cron-secret` = el mismo valor de `CRON_SECRET`
3. Así la API se despierta y publica lo pendiente (con hasta 5 minutos de diferencia).

---

## 4.2 Seguridad de la API

La API ya trae estas protecciones; solo hay que saber que existen:

- **Límite de intentos:** 10 logins fallidos (o 10 registros / códigos / recuperaciones)
  por IP cada 15 minutos, y 15 usos de IA por minuto. Si se superan, la API responde
  `429` y pide esperar. Los logins correctos no cuentan.
- **Cabeceras de seguridad** con `helmet`.
- **Sesión de 24 horas** (antes 7 días). Se cambia con la variable `SESION_HORAS`.
- **Tokens de Meta cifrados** con AES-256-GCM usando `TOKENS_KEY`.

**Tokens que ya estaban guardados:** los que se conectaron antes de este cambio siguen
funcionando (se leen en texto plano), pero conviene cifrarlos. Hay dos formas:

1. **La más simple:** en el panel, **Marketing → Redes**, desconecta y vuelve a conectar
   Facebook / Instagram. Se guardan ya cifrados.
2. **Con el script:** en tu computadora pon en `backend-publico/.env` el **mismo**
   `TOKENS_KEY` que tiene Render y ejecuta:
   ```
   npm run cifrar-tokens              # solo cuenta cuántos faltan
   npm run cifrar-tokens -- --aplicar # los cifra
   ```
   Hazlo **después** de que Render tenga la versión nueva de la API; si no, la API
   antigua no sabría leerlos.

## 4.3 Pruebas automáticas

Antes de subir cambios, en `backend-publico` ejecuta `npm test`. Las pruebas usan una base
de datos y un Stripe falsos (no tocan Supabase ni cobran nada) y revisan login, límite de
intentos, pagos del plan, pedidos por WhatsApp, límites de los planes y el cifrado.

---

## 5. Comprobar que todo funciona

- [ ] `npm test` en `backend-publico` dice `fail 0`.
- [ ] La URL de la API muestra el mensaje de bienvenida.
- [ ] El sitio público carga el directorio de tiendas (si sale vacío o con error,
      revisa `VITE_API_URL` y `CORS_ORIGINS`).
- [ ] Iniciar sesión, comprar con la tarjeta de prueba `4242 4242 4242 4242`
      (cualquier fecha futura y CVC).
- [ ] "Mi panel" abre el panel con la misma cuenta y el pedido aparece en **Ventas**.
- [ ] Cambiar el estado del pedido y verlo avanzar en el perfil del cliente.
- [ ] "¿Olvidaste tu contraseña?" envía el correo con el código.
- [ ] Recargar la página en una ruta interna (por ejemplo `/perfil`) no da error 404
      (lo resuelven los archivos `vercel.json`).

---

## Notas

- **Base de datos:** las migraciones de `crecio/supabase/migrations` ya están aplicadas
  en Supabase. Si algún día creas un proyecto de Supabase nuevo, ejecútalas en orden
  en el SQL Editor.
- **Correo:** Gmail exige una *contraseña de aplicación* en `EMAIL_PASS`
  (Cuenta de Google → Seguridad → Verificación en dos pasos → Contraseñas de aplicaciones).
- **Pagos:** Stripe no acepta cuentas de empresas peruanas en producción. Para la tesis se
  usa en **modo de prueba**; en un lanzamiento real la pasarela se reemplazaría por
  Culqi, Izipay o Mercado Pago.
- **Facebook / Instagram:** agrega `https://panel.crecioperu.com/marketing` como URI de
  redirección válida en la app de Meta (Inicio de sesión con Facebook → Configuración).
  Debe ser exactamente igual a la dirección del panel; si cambias de dominio, cámbiala también.
  En la app de Meta usa también `https://crecioperu.com/privacidad`,
  `/terminos` y `/eliminacion-datos` como URLs de política, condiciones y eliminación de datos.
- **Permisos de Meta:** la app pide solo `pages_show_list`, `pages_read_engagement`,
  `pages_manage_posts`, `instagram_basic` e `instagram_content_publish`. Si usas
  `META_CONFIG_ID` (Facebook Login for Business), quita `business_management` también de esa
  configuración en el panel de Meta. Mientras Meta no apruebe la app (App Review), solo pueden
  conectar sus redes las personas agregadas como **administradores o testers** de la app
  (Roles de la app → Testers): agrega ahí las cuentas que usarás en la demo.
- **Cada cambio que subas a GitHub** se vuelve a publicar solo en Vercel. En el servidor
  de AWS se actualiza con `actualizar.sh` (sección 7.5).

---

## 6. Pasar a producción (con clientes que pagan)

Los planes gratuitos sirven para la tesis, pero no para vender:

| Parte | Hoy (gratis) | Problema | En producción |
|---|---|---|---|
| API | AWS EC2 `t3.micro` (capa gratuita) | La capa gratuita es temporal; 1 GB de RAM | EC2 de pago (~US$ 8–10/mes) o más grande si crece |
| Base de datos | Supabase Free | Se pausa sin uso; 500 MB | Supabase Pro (~US$ 25/mes) |
| Frontends | Vercel Hobby | No permite uso comercial | Cloudflare Pages (gratis, sí comercial) |
| Pagos | Stripe (modo prueba) | No opera con empresas peruanas | Mercado Pago o Culqi |

Además: usar en `DB_HOST`/`DB_PORT` el *connection pooler* de Supabase (puerto `6543`)
para no agotar conexiones si hay varias copias de la API.
Los precios son aproximados; revísalos en la web de cada servicio.

---

## 7. API en servidor propio (AWS EC2)

Reemplaza a Render: el servidor está encendido siempre, así que la API no se duerme
y Supabase no se pausa (la API consulta la base cada minuto).

**Servidor usado:** EC2 `t3.micro`, Ubuntu Server 24.04 LTS, disco de 20 GiB gp3,
región **US East (Ohio) `us-east-2`**, IP fija (Elastic IP) y grupo de seguridad con
SSH (22) solo desde tu IP, HTTP (80) y HTTPS (443) abiertos. El puerto 3001 de la API
**no** se abre: Nginx recibe las visitas y se las pasa por dentro.

### 7.1 Crear el servidor
1. EC2 → **Lanzar instancia**: nombre `crecio-api`, Ubuntu 24.04, `t3.micro`,
   par de claves nuevo (RSA, `.pem`), red con SSH desde *Mi IP* + HTTP + HTTPS, 20 GiB gp3.
2. EC2 → **Direcciones IP elásticas** → Asignar → Asociar a `crecio-api`.
3. Crea una alerta **Zero spend budget** en Billing → Budgets.

### 7.2 Entrar al servidor desde Windows
Guarda la llave en `C:\Users\<tu-usuario>\.ssh\` y, en PowerShell, deja que solo tú puedas leerla
(si no, SSH la rechaza):
```
icacls "$env:USERPROFILE\.ssh\crecio_key.pem" /inheritance:r /grant:r "$($env:USERNAME):R"
ssh -i "$env:USERPROFILE\.ssh\crecio_key.pem" ubuntu@TU-IP-ELASTICA
```

### 7.3 Instalar la API (dentro del servidor)
```
curl -fsSLO https://raw.githubusercontent.com/jhamile4/TESIS-5TO-CICLO/rama-prueba/crecio/backend-publico/deploy/instalar-servidor.sh
bash instalar-servidor.sh
```
La primera vez se detiene para que completes el `.env` (`nano ~/crecio-repo/crecio/backend-publico/.env`,
con `NODE_ENV=production` y `PORT=3001`). Vuelve a ejecutar `bash instalar-servidor.sh`.
Prueba `http://TU-IP-ELASTICA`: debe responder `{"mensaje":"API CRECIO funcionando"}`.

Qué instala: Node.js 22, Git, Nginx, PM2 (mantiene la API encendida y la reinicia si falla
o si el servidor se reinicia) y 1 GB de memoria swap.

### 7.4 Dominio y HTTPS
Dominio usado: **`crecioperu.com`**, comprado en Namecheap. En Namecheap → Domain List →
Manage → **Advanced DNS** quedan estos registros:

| Tipo | Host | Valor | Para qué |
|---|---|---|---|
| A | `@` | `76.76.21.21` | Sitio público en Vercel |
| CNAME | `panel` | `cname.vercel-dns.com.` | Panel en Vercel |
| A | `api` | `3.132.194.93` (IP elástica de EC2) | API en AWS |

> Vercel sugiere hoy otra IP (`216.198.79.1`), pero algunas redes, como la de Tecsup,
> la bloquean. Por eso se usa la IP clásica de Vercel, `76.76.21.21`, que funciona en todas las redes.

1. **Vercel → cada proyecto → Settings → Domains:** agrega `crecioperu.com` al sitio
   público, y `panel.crecioperu.com` al panel. Vercel activa el HTTPS solo.
2. **HTTPS de la API:** cuando `api.crecioperu.com` ya responda, en el servidor ejecuta
   `bash instalar-servidor.sh api.crecioperu.com`. Activa HTTPS gratis con Let's Encrypt,
   que se renueva solo.
3. **Variables de Vercel:** `VITE_API_URL` = `https://api.crecioperu.com/api`,
   `VITE_PANEL_URL` = `https://panel.crecioperu.com` y `VITE_PUBLIC_URL` = `https://crecioperu.com`.
   Créalas como variables normales, no de tipo *Secret*: Vercel no deja usar
   *Secret* en variables `VITE_`. Después haz **Redeploy**.
4. **`.env` del servidor:**
   `CORS_ORIGINS=https://crecioperu.com,https://panel.crecioperu.com,https://crecio.vercel.app,https://crecio-panel.vercel.app`
   y `PANEL_URL=https://panel.crecioperu.com`. Luego ejecuta `pm2 restart crecio-api --update-env`.
5. **Meta:** cambia la URI de redirección a `https://panel.crecioperu.com/marketing`
   (ver Notas).
6. **Render:** ya está **suspendido**, y el trabajo de cron-job.org ya no hace falta,
   porque en el servidor la API revisa las publicaciones programadas cada minuto.

### 7.5 Mantenimiento
| Tarea | Comando (dentro del servidor) |
|---|---|
| Subir cambios nuevos de GitHub | `bash ~/crecio-repo/crecio/backend-publico/deploy/actualizar.sh` |
| Ver registros | `pm2 logs crecio-api` |
| Ver estado | `pm2 status` |
| Reiniciar la API | `pm2 restart crecio-api` |
| Revisar Nginx | `sudo nginx -t && sudo systemctl status nginx` |
| Actualizar Ubuntu | `sudo apt update && sudo apt upgrade -y` |

Si cambias de red (por ejemplo, datos del celular) y SSH no conecta, actualiza la regla SSH:
EC2 → Grupos de seguridad → `launch-wizard-1` → Editar reglas de entrada → SSH → *Mi IP*.
