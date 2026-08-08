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
| `VITE_PAYMENTS_CLIENT_TOKEN` | Stripe en el navegador (`pk_test_…` / `pk_live_…`) |
| `STRIPE_SANDBOX_API_KEY` / `STRIPE_LIVE_API_KEY` | Stripe en el servidor |
| `PAYMENTS_SANDBOX_WEBHOOK_SECRET` / `PAYMENTS_LIVE_WEBHOOK_SECRET` | Firma del webhook |
| `LOVABLE_API_KEY` | Gateway de Stripe / Google Maps |
| `GOOGLE_MAPS_API_KEY` | Geocodificación en el servidor |
| `VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY` | Mapa en el navegador |

> Si usas Stripe y Google Maps directamente (sin el gateway de Lovable), pon en
> `STRIPE_*` tu clave secreta y en `GOOGLE_MAPS_API_KEY` tu clave de Google.

## 3. Webhook de Stripe

Ya en producción, en el panel de Stripe apunta el webhook a:

```
https://TU-APP.onrender.com/api/public/payments/webhook?env=live
```

(para pruebas usa `?env=sandbox`) y copia el secreto de firma a
`PAYMENTS_LIVE_WEBHOOK_SECRET` / `PAYMENTS_SANDBOX_WEBHOOK_SECRET`.

## 4. Notas

- Render inyecta `PORT`; el servidor Node de Nitro lo respeta automáticamente.
- La salida del build queda en `.output/` (ya está en `.gitignore`).
- `server.js` es una entrada de compatibilidad: permite arrancar tanto con
  `npm run start` como con `node server.js` y carga el servidor generado en
  `.output/server/index.mjs`.
- Ejecutar en local igual que en Render:
  `bun install --frozen-lockfile && bun run build:node && bun run start`.
