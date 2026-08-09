# Publicar Vick Moda en Render

El archivo `render.yaml` define los dos recursos necesarios dentro de Render:

- `vick-moda`: aplicacion web.
- `vick-moda-db`: PostgreSQL para productos, inventario, usuarios, pedidos y ganancias.

## Primera publicacion con Blueprint

1. Sube estos cambios a GitHub.
2. En Render abre **New > Blueprint** y conecta el repositorio.
3. Render detectara `render.yaml` y mostrara la web y la base PostgreSQL.
4. Introduce las variables privadas solicitadas:

| Variable         | Valor                                                              |
| ---------------- | ------------------------------------------------------------------ |
| `ADMIN_EMAIL`    | Correo con el que tu novia entrara al panel.                       |
| `ADMIN_PASSWORD` | Contrasena privada de al menos 10 caracteres.                      |
| `YAPE_PHONE`     | Numero Yape de 9 digitos, sin espacios ni codigo de pais.          |
| `YAPE_OWNER`     | Nombre de la titular que el cliente debe comprobar antes de pagar. |
| `WHATSAPP_PHONE` | Numero con codigo de pais, sin `+` ni espacios. Ejemplo: `519...`. |
| `YAPE_QR_URL`    | Opcional. URL HTTPS o ruta publica del QR de Yape.                 |

`DATABASE_URL` se enlaza automaticamente entre los dos recursos de Render. Nunca la copies al codigo ni a GitHub.

La primera peticion crea las tablas y carga el catalogo, las categorias y las zonas de entrega iniciales. No debes ejecutar SQL manualmente.

## Si la web ya existe en Render

Lo mas seguro es crear un Blueprint nuevo desde el repositorio para que Render administre tambien PostgreSQL. Si conservas el servicio actual, crea `vick-moda-db` en **New > Postgres** y agrega su **Internal Database URL** como variable privada `DATABASE_URL` del servicio web. Agrega tambien las variables de la tabla anterior y realiza **Manual Deploy > Deploy latest commit**.

Cuando el despliegue termine, comprueba:

- `/`: catalogo e imagenes.
- `/auth`: registro e inicio de sesion de clientes.
- `/checkout`: mapa gratuito y registro del pedido para pagar por Yape.
- `/pedido`: numero o QR de Yape, registro de la operacion y acceso a WhatsApp.
- `/admin`: acceso administrativo, stock, costos, pedidos y ganancias.

## Acceso administrativo

Abre `https://TU-SITIO.onrender.com/admin` e inicia sesion con `ADMIN_EMAIL` y `ADMIN_PASSWORD`. La cuenta se crea automaticamente. Si cambias la contrasena en Render, la nueva se aplica en el siguiente inicio de sesion.

## Datos y seguridad

- El plan PostgreSQL indicado es `basic-256mb`, pensado para conservar datos reales. Activa copias de seguridad segun el plan elegido.
- No publiques `DATABASE_URL` ni `ADMIN_PASSWORD`.
- Despues de verificar el despliegue puedes borrar las variables antiguas `SUPABASE_*`, `VITE_SUPABASE_*`, `VITE_CULQI_PUBLIC_KEY` y `CULQI_SECRET_KEY`.
- La captura de WhatsApp sirve como referencia. Confirma siempre el abono directamente en la aplicacion Yape antes de marcar el pedido como pagado.
