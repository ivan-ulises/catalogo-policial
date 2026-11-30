# Historial de Cambios (Changelog)

Todas las modificaciones notables a este proyecto se documentan en este archivo.
Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/).

## [1.5.7] — 2026-11-30
### Modificado
* **Eliminación de Desglose y Etiquetas de IVA en Cotización, PDF, Impresión y Catálogo:**
  * Se eliminó la columna `IVA 16%` y las filas `Subtotal s/IVA` / `IVA (16%)` del modal de cotización, del PDF vectorial Carta (`_buildInvoicePDF`), de la hoja de impresión (`_printClientOnly`) y del correo de notificación (`netlify/functions/orders.js`).
  * Ahora los precios unitarios y subtotales se muestran directamente a precio neto (`PRECIO U.` y `SUBTOTAL` → `TOTAL`), conservando al final la leyenda obligatoria: *"Nota: Los precios no incluyen IVA, en caso de requerir factura se cobrará el IVA."*
  * Se retiraron las etiquetas `"IVA Incluido"` de tarjetas, ficha técnica, matriz de tallas, carrito y mensaje de WhatsApp.

---

## [1.5.6] — 2026-11-30
### Añadido & Modificado
* **Marca de Agua Centrada y Leyenda de IVA en PDF e Impresión (`utils/orders.js`):**
  * **Marca de agua del escudo oficial:** Logotipo `Imagenes/logo_suministros_a_r.png` semitransparente y grande centrado detrás de la tabla tanto en el PDF Carta (`jsPDF`, pre-procesado en canvas para compatibilidad universal) como en la vista de impresión (`_printClientOnly`), con filas translúcidas para no obstruir la marca de agua.
  * **Leyenda final sobre IVA y facturación:** Se añadió al final del documento la leyenda destacada *"Nota: Los precios no incluyen IVA, en caso de requerir factura se cobrará el IVA."*
  * **Limpieza de impresión (`@page { margin: 0 }`):** Eliminación de encabezados/pies automáticos del navegador (`about:blank`, fecha/hora) en la hoja impresa.

---

## [1.5.5] — 2026-11-30
### Añadido & Modificado
* **Datos Oficiales del Solicitante Opcionales (`utils/orders.js`, `netlify/functions/orders.js`):**
  * Todos los campos de municipio, dependencia, titular, teléfono, correo y domicilio son ahora opcionales para permitir generar, imprimir o enviar cotizaciones generales sin bloquear al usuario cuando no cuenta con los datos completos.
  * El backend asigna `'Cotización General'` por defecto si no se envía municipio, manteniendo todas las validaciones de seguridad, idempotencia y recálculo oficial en servidor.
* **Membrete Formal con Logotipo Oficial (`Imagenes/logo_suministros_a_r.png`):**
  * **Hoja de Impresión (`_printClientOnly`):** Nuevo membrete institucional azul marino (`#0A192F`) con filete dorado (`#FFD700`) y logotipo oficial de Suministros A. R., con impresión fiel de colores (`print-color-adjust: exact`) y espera de carga de imagen antes de imprimir.
  * **PDF Vectorial Carta (`_buildInvoicePDF`):** Inyección optimizada del logotipo oficial redimensionado en canvas offscreen (ligero, `< 1 MB`) dentro del membrete superior y bloque de destinatario adaptable para cotizaciones generales.

---

## [1.5.4] — 2026-11-30
### Añadido & Modificado
* **Activación de Precios Fijos Oficiales en Catálogo, Cotizador y PDF (`SHOW_PRICES = true`):**
  * Reactivación del interruptor maestro `SHOW_PRICES = true` en `utils/format.js` para mostrar precios unitarios, subtotales, IVA 16% y totales en MXN en toda la plataforma.
  * **Actualización de Precios Fijos Institucionales (`api/supabaseClient.js` y `netlify/functions/orders.js`):**
    * **Gorra** (Gabardina y Licra): **$170.00 MXN**
    * **Chamarra** (SWAT todas las variantes): **$730.00 MXN**
    * **Playera** (Tipo Polo, Polo Normal y Rápida Táctica): **$390.00 MXN**
    * **Pantalón** (Aviador y Mando): **$740.00 MXN**
    * **Botas** (Tácticas Policiales todas las variantes): **$1,420.00 MXN**
  * Sincronización automática en frontend y servidor serverless para asegurar que las cotizaciones PDF, WhatsApp y órdenes registradas reflejen exactamente los precios fijos autorizados.

---

## [1.5.3] — 2026-11-05
### Corregido & Mejorado
* **Carga Resiliente en Cascada del Catálogo y Recuperación de Accesorios (`api/supabaseClient.js`):**
  * **Diagnóstico:** La instancia de Supabase (`gqjwdoaielmywbqyirso.supabase.co`) dejó de resolver DNS (proyecto pausado por inactividad del plan gratuito) y, además, las filas de productos/accesorios provenientes del CSV original carecían de `id_producto` explícito, lo que provocaba que el filtro `.filter(p => p.id && p.name)` descartara los accesorios y artículos sin ID.
  * **Arquitectura de 3 Niveles de Alta Disponibilidad:**
    1. Consulta primaria a Supabase REST API con timeout de 3.5s.
    2. Respaldo automático en vivo hacia el Google Sheet CSV oficial publicado (`pub?output=csv`).
    3. Catálogo Maestro Integrado (`FALLBACK_CATALOG`) con las 14 partidas oficiales (Uniformes, Calzado y Accesorios Tácticos: Bastón Policial, Silbato, Lámpara Táctica, Radio Kenwood y Fornitura Completa).
  * **Autogeneración de IDs y Clasificación Inteligente:** Generación de IDs canónicos (`PROD-01`..`PROD-14`), parseo de variantes (`variantes_precio`), compartimientos extra de fornitura (`$85`) y clasificación automática en categorías (`Uniformes`, `Calzado`, `Accesorios y Equipo Táctico`).
  * **Fichas Técnicas de Accesorios (`components/catalog.js`):** Especificaciones técnicas dedicadas para Silbato Táctico y Radio Kenwood Portátil, y detección limpia de productos `Unitalla` / `Única`.
  * **Resiliencia en Backend Serverless (`netlify/functions/orders.js`):** Respaldo de catálogo en servidor (`SERVER_FALLBACK_CATALOG`) para que la generación de folios y envío de cotizaciones por correo (Resend) continúe operando sin interrupciones aunque Supabase esté en pausa.

---

## [1.5.2] — 2026-10-11
### Añadido & Modificado
* **Interruptor Maestro de Visibilidad de Precios (`SHOW_PRICES`):**
  * Centralización en `utils/format.js` de la constante booleana `SHOW_PRICES = false`.
  * Ocultamiento preventivo de precios provisionales en el catálogo público mientras se definen precios fijos institucionales.
  * Mantenimiento integral del 100% de la funcionalidad de la plataforma: búsqueda, filtros por categoría/talla, fichas técnicas oficiales, matriz táctica de tallas por lote, carrito de requisición, persistencia y generación de expedientes.
  * **Catálogo & Tarjetas:** Las tarjetas muestran badge institucional *"Precio a cotizar / PIEZA"* y *"Cotización Formal"* en sustitución de importes monetarios. En selectores de variantes se omiten los costos numéricos.
  * **Fichas Técnicas & Matriz de Lotes:** Encabezados y sumatorias adaptados para mostrar *"Precio a cotizar"* y *"Total Piezas: X pzas"* preservando el flujo de pedido.
  * **Panel de Requisición (Carrito):** Desglose de partidas con estatus *"A cotizar"* y resumen con total de piezas solicitadas en lugar de importe en MXN.
  * **Expediente Documental (PDF Vectorial Carta):** Generación de *"Requisición y Solicitud de Cotización"* con partidas oficiales, tallas y cantidades sin mostrar precios provisionales.
  * **Mensajería WhatsApp:** Formateo formal de solicitudes indicando piezas requeridas y cotización formal institucional.
  * **Restauración inmediata:** Conmutar `SHOW_PRICES = true` en `utils/format.js` restaura de forma instantánea todos los precios, subtotales, IVA 16% y montos totales en la plataforma.

---

## [1.5.1] — 2026-10-05
### Corregido & Mejorado
* **Restauración del Tema Institucional Azul Policía (`#0A192F`):**
  * Subsanado cierre de etiqueta `<script>` en `index.html` para la configuración corporativa de Tailwind CDN (`navy`, `navy-light`, `gold`, `gold-hover`), restituyendo la paleta táctica institucional en encabezado, banner y tarjetas.
* **Rediseño Intuitivo de Matriz de Tallas por Lote:**
  * Reemplazo de acordeón oculto por **Selector Segmentado Directo (Tabs)** en la tarjeta: `🔘 INDIVIDUAL` vs `📦 MATRIZ POR LOTE`.
  * **Panel Táctico Azul Policía y Dorado:** Fondo en gradiente `navy`/`navy-light` con reborde dorado, steppers táctiles de alto contraste (`−` y `+`), y atajo `+5` por talla.
  * **Botones de Llenado Rápido por Escuadra:** Atajos de asignación masiva `+5 c/u`, `+10 c/u`, `+20 c/u` y botón `Limpiar`.
  * **Resaltado Activo con Resplandor Dorado:** Las tallas seleccionadas con cantidad > 0 activan halo dorado (`ring-2 ring-gold border-gold`), badge dorado y cifras en negrita.
  * **Modal de Matriz Ampliada en Pantalla Completa:** Opción `Ampliar` para visualizar la matriz completa con diseño amplio y selector de color integrado.
  * Recálculo en tiempo real de piezas totales, subtotal estimado en MXN y actualización dinámica de la etiqueta del botón de pedido.

---

## [1.5.0] — 2026-10-05
### Añadido
* **Fase 3 (UX B2B Municipal y Documental):**
  * **Matriz de tallas por prenda en lote:** Tabla interactiva por tarjeta con campos numéricos para cada talla (CH, M, G, XG, XXG, 28-40), contador de piezas y subtotal en vivo. Emite eventos desacoplados `product:add` 100% compatibles con `cart.js`.
  * **Datos del solicitante ampliados:** Captura en el modal de cotización de Municipio/Corporación, Dependencia/Área, Nombre y Cargo del Titular, Teléfono, Correo Oficial, RFC, Domicilio Fiscal y Domicilio de Entrega. Persistencia local con esquema versionado (`ep_b2b_applicant_v2`).
  * **PDF Institucional Enriquecido:** Tamaño Carta vectorial con membrete, datos completos del solicitante, desglose de partidas AutoTable, vigencia formal de 15 días naturales, tiempos de entrega (21 días hábiles en maquila), condiciones de pago (50/50), garantía de 90 días naturales y leyendas fiscales.
  * **Carrito persistente y enlace compartible:** Persistencia de borrador de requisición con indicador visual y generador de URL compartible (`?cart=...`) para cotizaciones colaborativas entre áreas municipales.
  * **Ficha técnica por producto:** Modal accesible e institucional (`#tech-sheet-modal`) con galería, composición, gramaje, refuerzos de confección, colores institucionales y tiempos de entrega.
  * **Pantalla de éxito interactiva:** Modal de confirmación con folio oficial en tipografía monoespaciada, botón para copiar folio, descarga directa del PDF Carta, estatus del expediente y botón para continuar por WhatsApp con mensaje preformateado.
  * **Pulido de UX y accesibilidad:** Skeletons de carga animados en el grid de productos mientras conecta con Supabase, botón "Deshacer" (undo) al eliminar ítems en el carrito, trampa de foco y navegación por teclado (Escape) en modales, y filtro por talla en la barra superior.
  * **Carga diferida (Lazy Loading) de jsPDF:** Eliminación de scripts bloqueantes en `index.html`; carga bajo demanda de `jsPDF` y `AutoTable` únicamente al interactuar con la cotización o descarga documental.
  * **Migración SQL aditiva:** `supabase/migrations/20261005_fase3_solicitante_orders.sql` para la columna `applicant_info` (JSONB) e índice GIN con rollback documentado.

---

## [1.4.0] — 2026-10-05
### Añadido
* **Fase 2 (Panel Administrativo B2B y Gestión de Requisiciones):**
  * Portal `/admin.html` con arquitectura Vanilla JS ES6 modular desacoplada mediante constantes `EVT`.
  * Integración con Supabase Auth (correo/contraseña y magic links) y validación de permisos en la tabla `public.admin_users`.
  * Políticas de Row Level Security (RLS) para lectura/actualización de `orders` y CRUD completo de `products` restringido a administradores verificados vía función `public.is_admin()`.
  * Módulo de requisiciones: filtros por búsqueda, estatus y fechas, paginación, visualización de partidas y actualización de estados (`nueva`, `en revisión`, `cotizada`, `aprobada`, `rechazada`, `entregada`).
  * Notas internas y bitácora de auditoría histórica inmutable en `public.order_audit_logs`.
  * Endpoint serverless protegido `netlify/functions/admin-resend.js` para reenvío administrativo de cotizaciones con PDF adjunto.
  * Regeneración y descarga client-side de PDF formal Carta idéntico al emitido al cliente a partir de los datos en base de datos.
  * Exportación de requisiciones a CSV compatible con Excel.
  * Módulo CRUD de catálogo maestro de productos con validaciones de formulario.
  * Dashboard con métricas de cotizaciones del mes, monto total, tasa de aprobación, municipios recurrentes y productos más solicitados.
  * Cabeceras de seguridad en `netlify.toml` con directiva `X-Robots-Tag: noindex, nofollow, noarchive` para la ruta `/admin*`.
  * Migración SQL aditiva en `supabase/migrations/20261005_fase2_admin_panel.sql` con script de rollback documentado.

---

## [1.3.0] — 2026-10-05
### Añadido
* **Fase 1 (Blindaje Serverless y Base de Datos):**
  * Recálculo financiero forzoso en el servidor (`netlify/functions/orders.js`) consultando la tabla `products` de Supabase; rechazo de montos manipulados por cliente.
  * Snapshot inmutable por partida (`items_snapshot` en formato JSONB) preservando precios y especificaciones ante cambios futuros de catálogo.
  * Idempotencia estricta mediante `idempotency_key` con restricción `UNIQUE` en PostgreSQL para mitigar duplicados por doble clic o reintentos de red.
  * Generador de folios canónicos en servidor con restricción `UNIQUE(folio)` (`COT-YYYY-XXXXXXX`).
  * Mecanismos de protección anti-abuso: rate limiting en memoria por IP (ventana deslizante de 10 req/min), campo honeypot oculto y soporte condicional para Cloudflare Turnstile.
  * Resiliencia transaccional con Resend: aislamiento de fallos de correo para no bloquear la persistencia del pedido (`email_status: 'pending'|'sent'|'failed'`).
  * Suite de pruebas unitarias automatizada en `tests/orders_validation.test.js`.
  * Migración SQL aditiva y versionada en `supabase/migrations/20261005_fase1_blindaje_orders.sql` con script de rollback documentado.

---

## [1.2.0] — 2026-10-05
### Añadido
* Motor de generación documental vectorial client-side utilizando `jsPDF (v2.5.1)` y `jsPDF-AutoTable (v3.8.2)`.
* Paginación inteligente (`Página X de Y`), encabezados repetidos por página y protección contra saltos de fila (`rowPageBreak: 'avoid'`).
* Folio unificado sincronizado (`COT-XXXX`) generado en el cliente y compartido idéntico en el PDF, correo y registro de base de datos.
* Documentación de arquitectura técnica e integración en `docs/ARCHITECTURE.md`, `docs/FILE_MAP.md`, `docs/EVENTS.md`, `docs/DATA_MODEL.md`, `docs/ENV_VARS.md`, `docs/RUNBOOK.md` y `docs/AGENT_ROLES.md`.
* Protocolo permanente de desarrollo para sistemas en producción en `.agent/rules/05-contexto-y-despliegue.md`.
* Skills especializadas y workflows operativos en `.agent/skills/` y `.agent/workflows/`.

### Modificado
* Eliminada dependencia de renderizado basada en capturas de pantalla HTML (`html2pdf.js` / `html2canvas`) para evitar textos truncados o imágenes en blanco.
* Limpieza del repositorio eliminando archivos locales de catálogo pesado, PDFs y hojas de cálculo confidenciales del seguimiento de Git (`.gitignore` actualizado).

---

## [1.1.0] — 2026-10-05
### Añadido
* Migración de backend: reemplazado Google Sheets y Google Apps Script (GAS) por PostgreSQL alojado en Supabase (`products` y `orders`).
* Endpoint serverless en Netlify Functions (`netlify/functions/orders.js`) con integración directa a Resend API.
* Despliegue automático CI/CD en Netlify conectado al nuevo repositorio en GitHub.

### Modificado
* `api/supabaseClient.js`: Lectura de productos optimizada reduciendo tiempos de respuesta de ~3s (Google Sheets) a ~50ms.
* `utils/orders.js`: Envío de cotizaciones con adjunto Base64 hacia Netlify Functions.

---

## [1.0.0] — 2026-04-14
### Añadido
* Lanzamiento inicial del catálogo interactivo B2B para Suministros A. R.
* Arquitectura Vanilla JS ES6 modular orientada a eventos (`CustomEvent`).
* Integración de carrito interactivo con tallas y cantidades.
* Envío de requisiciones hacia WhatsApp y Google Sheets vía Google Apps Script.
