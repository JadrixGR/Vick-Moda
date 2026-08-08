# Desplegar Vick Moda en Render

El proyecto es una app **TanStack Start (SSR)**. Para Render se construye con el
preset **node-server** de Nitro y se arranca con Node. No cambia nada de la
tienda: mismas rutas, mismo diseño, mismo checkout con mapa y Stripe.

## 1. Crear el servicio

Opción A (recomendada): sube el repo a GitHub/GitLab y en Render usa
**New → Blueprint**; detecta el archivo `render.yaml` incluido.

Opción B (manual): **New → Web Service**

- Runtime: **Node**
- Build Command: `bun install --frozen-lockfile && bun run build:node`
- Start Command: `npm run start`
- Health Check Path: `/`

## 2. Variables de entorno

En Render → Environment, agrega estas variables (las `VITE_*` se incrustan en el
build, así que deben existir **antes** de construir):

| Variable | Para qué |
| --- | --- |
| `NITRO_PRESET` | `node-server` |
| `NODE_VERSION` | `22` |
| `BUN_VERSION` | `1.3.14` |
| `VITE_SUPABASE_URL`, `SUPABASE_URL` | Backend |
| `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PUBLISHABLE_KEY` | Backend (clave pública) |
| `VITE_SUPABASE_PROJECT_ID` | Backend |
| `SUPABASE_SERVICE_ROLE_KEY` | Operaciones de admin en el servidor |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Clave pública directa de Stripe (`pk_test_…` / `pk_live_…`) |
| `STRIPE_SECRET_KEY` | Clave secreta directa de Stripe (`sk_test_…` / `sk_live_…`) |
| `STRIPE_WEBHOOK_SECRET` | Secreto del endpoint de webhook (`whsec_…`) |
| `VITE_GOOGLE_MAPS_API_KEY` | Clave de navegador para Maps JavaScript API |
| `GOOGLE_MAPS_API_KEY` | Clave de servidor para Geocoding API |

No se utiliza `LOVABLE_API_KEY` ni ningún gateway de Lovable. Las tres claves de
Stripe deben pertenecer a la misma cuenta y al mismo modo (prueba o producción).
Para Google se recomiendan dos claves: la de navegador restringida por dominio y
la de servidor restringida a Geocoding API.

## 3. Webhook de Stripe

Ya en producción, en el panel de Stripe apunta el webhook a:

```
https://TU-APP.onrender.com/api/public/payments/webhook
```

Suscribe el endpoint a `checkout.session.completed`,
`checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed` y `checkout.session.expired`. Copia su
secreto de firma a `STRIPE_WEBHOOK_SECRET`.

## 4. Notas

- Render inyecta `PORT`; el servidor Node de Nitro lo respeta automáticamente.
- La salida del build queda en `.output/` (ya está en `.gitignore`).
- `server.js` es una entrada de compatibilidad: permite arrancar tanto con
  `npm run start` como con `node server.js` y carga el servidor generado en
  `.output/server/index.mjs`.
- Ejecutar en local igual que en Render:
  `bun install --frozen-lockfile && bun run build:node && bun run start`.
