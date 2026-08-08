# Publicar Vick Moda en Render

El archivo `render.yaml` define los dos recursos necesarios dentro de Render:

- `vick-moda`: aplicacion web.
- `vick-moda-db`: PostgreSQL para productos, inventario, usuarios, pedidos y ganancias.

## Primera publicacion con Blueprint

1. Sube estos cambios a GitHub.
2. En Render abre **New > Blueprint** y conecta el repositorio.
3. Render detectara `render.yaml` y mostrara la web y la base PostgreSQL.
4. Introduce las variables privadas solicitadas:

| Variable                | Valor                                                |
| ----------------------- | ---------------------------------------------------- |
| `ADMIN_EMAIL`           | Correo con el que tu novia entrara al panel.         |
| `ADMIN_PASSWORD`        | Contrasena privada de al menos 10 caracteres.        |
| `VITE_CULQI_PUBLIC_KEY` | Clave publica de Culqi (`pk_test_...` para pruebas). |
| `CULQI_SECRET_KEY`      | Clave privada de Culqi (`sk_test_...` para pruebas). |

`DATABASE_URL` se enlaza automaticamente entre los dos recursos de Render. Nunca la copies al codigo ni a GitHub.

La primera peticion crea las tablas y carga el catalogo, las categorias y las zonas de entrega iniciales. No debes ejecutar SQL manualmente.

## Si la web ya existe en Render

Lo mas seguro es crear un Blueprint nuevo desde el repositorio para que Render administre tambien PostgreSQL. Si conservas el servicio actual, crea `vick-moda-db` en **New > Postgres** y agrega su **Internal Database URL** como variable privada `DATABASE_URL` del servicio web. Agrega tambien las cuatro variables privadas de la tabla anterior y realiza **Manual Deploy > Deploy latest commit**.

Cuando el despliegue termine, comprueba:

- `/`: catalogo e imagenes.
- `/auth`: registro e inicio de sesion de clientes.
- `/checkout`: mapa gratuito, tarjeta y Yape.
- `/admin`: acceso administrativo, stock, costos, pedidos y ganancias.

## Acceso administrativo

Abre `https://TU-SITIO.onrender.com/admin` e inicia sesion con `ADMIN_EMAIL` y `ADMIN_PASSWORD`. La cuenta se crea automaticamente. Si cambias la contrasena en Render, la nueva se aplica en el siguiente inicio de sesion.

## Datos y seguridad

- El plan PostgreSQL indicado es `basic-256mb`, pensado para conservar datos reales. Activa copias de seguridad segun el plan elegido.
- No publiques `DATABASE_URL`, `ADMIN_PASSWORD` ni `CULQI_SECRET_KEY`.
- Despues de verificar el nuevo despliegue puedes borrar del servicio web las antiguas variables cuyo nombre empiece por `SUPABASE_` o `VITE_SUPABASE_`.
- Para cobrar dinero real, cambia ambas claves de Culqi de prueba por las de produccion en Render.
