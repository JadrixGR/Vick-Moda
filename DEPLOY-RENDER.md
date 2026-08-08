# Desplegar Vick Moda en Render

El proyecto es una app **TanStack Start (SSR)**. Para Render se construye con el
preset **node-server** de Nitro y se arranca con Node. No cambia nada de la
tienda: mismas rutas, mismo diseño, mapa gratuito y checkout con Mercado Pago.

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
| `MERCADOPAGO_ACCESS_TOKEN` | Access Token de la cuenta peruana que recibirá las ventas |
| `MERCADOPAGO_WEBHOOK_SECRET` | Firma secreta configurada en Webhooks de Mercado Pago |

No se utiliza `LOVABLE_API_KEY` ni ningún gateway de Lovable. Las credenciales de
Mercado Pago deben pertenecer a la cuenta de la propietaria de la tienda.
El mapa usa OpenStreetMap y no requiere claves ni una cuenta de facturación. El
cliente marca el punto exacto y escribe la dirección en el campo del checkout.

## 3. Webhook de Mercado Pago

En Mercado Pago → Tus integraciones → Webhooks, selecciona el evento **Pagos** y usa:

```
https://TU-APP.onrender.com/api/public/payments/webhook
```

Copia la firma secreta generada a `MERCADOPAGO_WEBHOOK_SECRET`. Usa primero las
credenciales de prueba y reemplázalas por las de producción para cobrar realmente.

## 4. Cuenta administradora

La propietaria crea su cuenta desde `/admin`. Después asígnale el rol una sola vez
en Supabase → SQL Editor, reemplazando el correo:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
where email = 'CORREO_DE_LA_PROPIETARIA'
on conflict (user_id, role) do nothing;
```

## 5. Notas

- Render inyecta `PORT`; el servidor Node de Nitro lo respeta automáticamente.
- La salida del build queda en `.output/` (ya está en `.gitignore`).
- `server.js` es una entrada de compatibilidad: permite arrancar tanto con
  `npm run start` como con `node server.js` y carga el servidor generado en
  `.output/server/index.mjs`.
- Ejecutar en local igual que en Render:
  `bun install --frozen-lockfile && bun run build:node && bun run start`.
