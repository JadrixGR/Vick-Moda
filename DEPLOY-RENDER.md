# Desplegar Vick Moda en Render

El proyecto es una app **TanStack Start (SSR)**. Para Render se construye con el
preset **node-server** de Nitro y se arranca con Node. No cambia nada de la
tienda: mismas rutas, mismo diseño, mapa gratuito y checkout con tarjeta/Yape.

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

| Variable                                                    | Para qué                                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `NITRO_PRESET`                                              | `node-server`                                                                                                |
| `NODE_VERSION`                                              | `22`                                                                                                         |
| `BUN_VERSION`                                               | `1.3.14`                                                                                                     |
| `VITE_SUPABASE_URL`, `SUPABASE_URL`                         | Backend                                                                                                      |
| `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PUBLISHABLE_KEY` | Backend (clave pública)                                                                                      |
| `VITE_SUPABASE_PROJECT_ID`                                  | Backend                                                                                                      |
| `SUPABASE_SERVICE_ROLE_KEY`                                 | Clave `service_role` de Legacy API Keys; también se admite `SUPABASE_SECRET_KEY` con una clave `sb_secret_…` |
| `VITE_CULQI_PUBLIC_KEY`                                     | Llave pública Culqi (`pk_test_…` / `pk_live_…`)                                                              |
| `CULQI_SECRET_KEY`                                          | Llave privada Culqi (`sk_test_…` / `sk_live_…`)                                                              |

No se utiliza `LOVABLE_API_KEY` ni ningún gateway de Lovable. Las credenciales de
Culqi deben pertenecer al comercio de la propietaria de la tienda. El checkout
habilita exclusivamente tarjeta y Yape.
El mapa usa OpenStreetMap y no requiere claves ni una cuenta de facturación. El
cliente marca el punto exacto y escribe la dirección en el campo del checkout.

## 3. Configurar Culqi

Afilia el comercio en Culqi y copia las llaves desde CulqiPanel → Desarrollo →
API Keys. Usa primero `pk_test_…` y `sk_test_…`; para cobrar realmente reemplázalas
por las llaves `pk_live_…` y `sk_live_…` de la misma cuenta.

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
