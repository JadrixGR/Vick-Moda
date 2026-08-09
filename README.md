# Vick Moda

Tienda virtual de ropa para Tarapoto, Peru. Incluye catalogo, carrito, entrega con mapa de OpenStreetMap, pago manual por Yape y un panel privado para inventario, pedidos, costos y ganancias.

## Arquitectura

- Aplicacion: React + TanStack Start + TypeScript + Tailwind CSS.
- Servidor: funciones privadas de TanStack Start desplegadas en Render.
- Datos, usuarios y sesiones: PostgreSQL administrado por Render.
- Pagos: Yape manual. El cliente registra la operacion y envia la captura por WhatsApp; la administradora valida el abono desde el panel.
- Mapas: OpenStreetMap, sin clave ni facturacion de Google Maps.

No se requiere Supabase ni un servicio de desarrollo visual para ejecutar la aplicacion.

## Desarrollo local

1. Instala Node.js 22, Bun 1.3.14 y PostgreSQL.
2. Copia `.env.example` como `.env` y ajusta sus valores.
3. Crea la base `vick_moda`.
4. Ejecuta:

```sh
bun install
bun run dev
```

La primera peticion crea las tablas y el catalogo inicial automaticamente.

## Produccion

Consulta [DEPLOY-RENDER.md](./DEPLOY-RENDER.md). El panel administrativo queda disponible en `/admin`.
