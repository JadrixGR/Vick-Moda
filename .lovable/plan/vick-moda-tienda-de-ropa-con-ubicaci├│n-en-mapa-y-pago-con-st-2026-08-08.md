# Vick Moda — Tienda de ropa con ubicación en mapa y pago con Stripe

Tienda online estilo Saga Falabella: catálogo con categorías, fichas de producto, carrito y un checkout donde el cliente marca su ubicación exacta en Google Maps antes de pagar, para que los deliveristas sepan a dónde llevar el pedido.

## Lo que se construye

**Tienda (público, compra como invitado)**
- Portada tipo retail: barra superior, buscador, menú de categorías (Mujer, Hombre, Niños, Accesorios…), banner principal, carruseles de "Nuevo", "Ofertas" y grillas de productos con precio, precio tachado y % de descuento.
- Listado por categoría con filtros (talla, color, precio, marca) y orden por precio/novedad.
- Ficha de producto: galería de imágenes, selector de talla y color, stock, botón agregar al carrito.
- Carrito lateral y página de carrito con subtotal, envío y total.

**Checkout con ubicación en el mapa**
1. Datos de contacto (nombre, teléfono, email).
2. Dirección: buscador de direcciones con autocompletado de Google + mapa interactivo donde el cliente arrastra el pin a su puerta exacta. Se guardan latitud/longitud, dirección formateada y referencias ("casa reja verde, 2do piso").
3. Resumen y pago con Stripe (tarjetas, pago seguro alojado por Stripe). El pedido solo se crea como pagado cuando Stripe confirma el pago.
4. Página de confirmación con número de pedido y mapa de la entrega.

**Panel de administración (login privado)**
- Productos: crear/editar/eliminar, imágenes, precios, descuentos, tallas, colores, stock, categoría, destacado.
- Categorías y banners de la portada.
- Pedidos: lista con estado (pagado, preparando, en camino, entregado), detalle del cliente, productos y **botón "Abrir en Google Maps"** con las coordenadas exactas para el deliverista.
- Configuración de envío: costo fijo y monto para envío gratis.

## Decisiones ya tomadas
- Compra como invitado (sin registro para el cliente). Login solo para el administrador.
- Marca: Vick Moda. Podrás subir tu logo y lo integro en la barra superior, favicon y correos/confirmación.
- Envío: parte con Lima Metropolitana, costo fijo editable desde el panel y envío gratis sobre un monto configurable. Se ajusta cuando me digas tus zonas reales.

## Detalles técnicos
- **Lovable Cloud** para base de datos (productos, categorías, pedidos, items, configuración), autenticación del admin con tabla de roles separada y RLS, y almacenamiento de imágenes de producto.
- **Google Maps** vía el conector de Lovable: Places Autocomplete en el navegador y geocodificación por el servidor; el mapa usa marcador arrastrable y guarda `lat`/`lng` en el pedido.
- **Stripe** con la integración de pagos incorporada de Lovable (no necesitas crear cuenta ni pegar claves): sesión de Checkout creada en el servidor y webhook que marca el pedido como pagado. Se empieza en entorno de prueba y luego se activa el modo real.
- Precios en soles (PEN), montos en céntimos para evitar errores de redondeo.
- El catálogo público es de solo lectura para visitantes; escrituras de productos y pedidos solo desde el servidor o con rol admin.

## Orden de trabajo
1. Diseño base y tokens de marca Vick Moda + portada y catálogo con datos de ejemplo.
2. Lovable Cloud: tablas, roles, RLS y panel de administración.
3. Carrito y checkout con Google Maps.
4. Stripe: productos, checkout y webhook; prueba de compra completa.
5. Panel de pedidos con ruta para el deliverista.
