/**
 * @file netlify/functions/orders.js
 * @description Manejador serverless hardened para recepción, validación,
 * recálculo en servidor e idempotencia de pedidos/cotizaciones B2B.
 */

// Memoria simple de Rate Limiting por IP (Ventana deslizante de 1 minuto)
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 10;

// Catálogo maestro de respaldo en servidor para garantizar validación oficial
// incluso si Supabase se encuentra temporalmente en mantenimiento o sin conexión.
const SERVER_FALLBACK_CATALOG = new Map([
  ['PROD-01', { id_producto: 'PROD-01', nombre_bien: 'Gorra Gabardina', precio_unitario: 170 }],
  ['PROD-968euheuw', { id_producto: 'PROD-968euheuw', nombre_bien: 'Gorra Gabardina', precio_unitario: 170 }],
  ['PROD-02', { id_producto: 'PROD-02', nombre_bien: 'Gorra Licra', precio_unitario: 170 }],
  ['PROD-8jircxm3c', { id_producto: 'PROD-8jircxm3c', nombre_bien: 'Gorra Lira', precio_unitario: 170 }],
  ['POLO-01', { id_producto: 'POLO-01', nombre_bien: 'Playera tipo Polo', precio_unitario: 390 }],
  ['PROD-03', { id_producto: 'PROD-03', nombre_bien: 'Playera tipo Polo', precio_unitario: 390 }],
  ['PROD-04', { id_producto: 'PROD-04', nombre_bien: 'Playera tipo Polo Normal', precio_unitario: 390 }],
  ['PROD-9jofm3c56', { id_producto: 'PROD-9jofm3c56', nombre_bien: 'Playera tipo Polo Normal', precio_unitario: 390 }],
  ['PROD-05', { id_producto: 'PROD-05', nombre_bien: 'Playera Rápida Táctica', precio_unitario: 390 }],
  ['PROD-zdevvzev6', { id_producto: 'PROD-zdevvzev6', nombre_bien: 'Playera Rapida', precio_unitario: 390 }],
  ['PROD-06', { id_producto: 'PROD-06', nombre_bien: 'Pantalón de Aviador', precio_unitario: 740 }],
  ['PROD-vejo8dd8a', { id_producto: 'PROD-vejo8dd8a', nombre_bien: 'Pantalón de Aviador', precio_unitario: 740 }],
  ['PROD-07', { id_producto: 'PROD-07', nombre_bien: 'Pantalón Mando', precio_unitario: 740 }],
  ['PROD-6qjv5j3en', { id_producto: 'PROD-6qjv5j3en', nombre_bien: 'Pantalón Mando', precio_unitario: 740 }],
  ['PROD-08', { id_producto: 'PROD-08', nombre_bien: 'Chamarra SWAT', precio_unitario: 730 }],
  ['PROD-6z3izkd55', { id_producto: 'PROD-6z3izkd55', nombre_bien: 'Chamarra Swat', precio_unitario: 730 }],
  ['PROD-09', { id_producto: 'PROD-09', nombre_bien: 'Botas Tácticas Policiales', precio_unitario: 1420 }],
  ['PROD-zw1dzh5s6', { id_producto: 'PROD-zw1dzh5s6', nombre_bien: 'Botas', precio_unitario: 1420 }],
  ['PROD-10', { id_producto: 'PROD-10', nombre_bien: 'Bastón Policial', precio_unitario: 370 }],
  ['PROD-q6xp7hd8f', { id_producto: 'PROD-q6xp7hd8f', nombre_bien: 'Baston', precio_unitario: 370 }],
  ['PROD-11', { id_producto: 'PROD-11', nombre_bien: 'Silbato Táctico Policial', precio_unitario: 95 }],
  ['PROD-vnqvj0nq1', { id_producto: 'PROD-vnqvj0nq1', nombre_bien: 'Silbato', precio_unitario: 95 }],
  ['PROD-12', { id_producto: 'PROD-12', nombre_bien: 'Lámpara Táctica Recargable', precio_unitario: 400 }],
  ['PROD-j8m9l2u4d', { id_producto: 'PROD-j8m9l2u4d', nombre_bien: 'Lampara', precio_unitario: 400 }],
  ['PROD-13', { id_producto: 'PROD-13', nombre_bien: 'Radio Kenwood Portátil', precio_unitario: 4900 }],
  ['PROD-e4fhzxf8x', { id_producto: 'PROD-e4fhzxf8x', nombre_bien: 'Radio Kenwood', precio_unitario: 4900 }],
  ['PROD-14', { id_producto: 'PROD-14', nombre_bien: 'Fornitura Táctica Completa', precio_unitario: 700 }],
  ['PROD-t6tr1t74b', { id_producto: 'PROD-t6tr1t74b', nombre_bien: 'Fornitura', precio_unitario: 700 }]
]);

function getOfficialServerPrice(name, dbPrice) {
  const n = (name || '').toLowerCase();
  if (n.includes('gorra')) return 170;
  if (n.includes('chamarra')) return 730;
  if (n.includes('playera') || n.includes('polo')) return 390;
  if (n.includes('pantalon') || n.includes('pantalón')) return 740;
  if (n.includes('bota')) return 1420;
  const num = Number(dbPrice);
  if (num > 0) return num;
  if (n.includes('lampara') || n.includes('lámpara')) return 400;
  return 0;
}

function checkRateLimit(ip) {
  if (!ip) return true;
  const now = Date.now();
  const record = rateLimitMap.get(ip) || { count: 0, startTime: now };

  if (now - record.startTime > RATE_LIMIT_WINDOW_MS) {
    record.count = 1;
    record.startTime = now;
  } else {
    record.count += 1;
  }

  rateLimitMap.set(ip, record);

  // Limpiar entradas antiguas ocasionalmente
  if (rateLimitMap.size > 1000) {
    for (const [key, val] of rateLimitMap.entries()) {
      if (now - val.startTime > RATE_LIMIT_WINDOW_MS) rateLimitMap.delete(key);
    }
  }

  return record.count <= RATE_LIMIT_MAX_REQUESTS;
}

/**
 * Generador de Folio Canónico en Servidor: COT-YYYY-XXXXXXX
 */
function generateServerFolio() {
  const year = new Date().getFullYear();
  const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
  const timeStr = Date.now().toString(36).slice(-3).toUpperCase();
  return `COT-${year}-${randomStr}${timeStr}`;
}

exports.handler = async (event, context) => {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || '*';
  const headers = {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'Content-Type, X-Turnstile-Token',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Método no permitido' }) };
  }

  const clientIp = event.headers['x-forwarded-for'] || event.headers['client-ip'] || 'unknown';

  // 1. Rate Limiting por IP
  if (!checkRateLimit(clientIp)) {
    console.warn(`[RateLimit] IP ${clientIp} excedió el límite de peticiones.`);
    return {
      statusCode: 429,
      headers,
      body: JSON.stringify({ error: 'Demasiadas solicitudes. Por favor, espera un minuto.' })
    };
  }

  try {
    // 2. Parseo y tamaño del body
    if (!event.body || event.body.length > 7 * 1024 * 1024) { // Límite 7MB
      return { statusCode: 413, headers, body: JSON.stringify({ error: 'Cuerpo de solicitud demasiado grande.' }) };
    }

    let body;
    try {
      body = JSON.parse(event.body);
    } catch {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Formato JSON inválido.' }) };
    }

    const { payload, pdfBase64, honeypot, turnstileToken } = body;

    // 3. Honeypot check (campo oculto que solo llenan bots)
    if (honeypot && String(honeypot).trim() !== '') {
      console.warn(`[Bot bloqueado por Honeypot] IP: ${clientIp}`);
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, folio: 'COT-BOT-IGNORED' }) };
    }

    // 4. Turnstile opcional (si TURNSTILE_SECRET_KEY está configurada en Netlify)
    if (process.env.TURNSTILE_SECRET_KEY) {
      if (!turnstileToken) {
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'Verificación de seguridad requerida.' }) };
      }
      const tsRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `secret=${encodeURIComponent(process.env.TURNSTILE_SECRET_KEY)}&response=${encodeURIComponent(turnstileToken)}&remoteip=${encodeURIComponent(clientIp)}`
      });
      const tsData = await tsRes.json();
      if (!tsData.success) {
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'Verificación anti-abuso fallida.' }) };
      }
    }

    // 5. Validación de estructura de payload
    if (!payload || typeof payload !== 'object') {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Datos de cotización faltantes.' }) };
    }

    const DEFAULT_MUNICIPIO = 'Cotización General';
    const rawApplicant = payload.applicant && typeof payload.applicant === 'object' ? payload.applicant : {};
    const rawMunicipio = String(rawApplicant.municipio || payload.municipio || '').trim();
    if (rawMunicipio.length > 150) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'El nombre del Municipio o Dependencia no puede exceder 150 caracteres.' }) };
    }
    const municipio = rawMunicipio.length >= 2 ? rawMunicipio : DEFAULT_MUNICIPIO;

    const applicant = {
      municipio: municipio,
      dependencia: String(rawApplicant.dependencia || '').trim().slice(0, 150),
      solicitante: String(rawApplicant.solicitante || '').trim().slice(0, 150),
      cargo: String(rawApplicant.cargo || '').trim().slice(0, 100),
      telefono: String(rawApplicant.telefono || '').trim().slice(0, 30),
      email: String(rawApplicant.email || '').trim().slice(0, 120),
      rfc: String(rawApplicant.rfc || '').trim().toUpperCase().slice(0, 20),
      domicilio_fiscal: String(rawApplicant.domicilio_fiscal || '').trim().slice(0, 250),
      domicilio_entrega: String(rawApplicant.domicilio_entrega || '').trim().slice(0, 250)
    };

    if (!Array.isArray(payload.items) || payload.items.length === 0 || payload.items.length > 100) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'La lista de productos es inválida o está vacía.' }) };
    }

    const idempotencyKey = payload.idempotency_key ? String(payload.idempotency_key).trim().slice(0, 80) : null;

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_KEY;
    const hasSupabaseConfig = Boolean(supabaseUrl && supabaseKey);

    // 6. Verificar Idempotencia en Base de Datos (si Supabase está accesible)
    if (hasSupabaseConfig && idempotencyKey) {
      try {
        const checkRes = await fetch(`${supabaseUrl}/rest/v1/orders?idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&select=id,folio,total_mxn,status`, {
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`
          }
        });
        if (checkRes.ok) {
          const existing = await checkRes.json();
          if (existing && existing.length > 0) {
            console.info(`[Idempotencia] Reintento detectado para key ${idempotencyKey}. Retornando folio previo.`);
            return {
              statusCode: 200,
              headers,
              body: JSON.stringify({ ok: true, folio: existing[0].folio, duplicate: true })
            };
          }
        }
      } catch (idemErr) {
        console.warn('[orders.js] No se pudo verificar idempotencia en Supabase (continuando con respaldo):', idemErr.message);
      }
    }

    // 7. Recálculo en SERVIDOR: Consultar catálogo oficial en Supabase con respaldo en SERVER_FALLBACK_CATALOG
    const productIds = [...new Set(payload.items.map(i => String(i.productId || i.id || '').trim()).filter(Boolean))];
    if (productIds.length === 0) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Ítems no contienen identificador válido.' }) };
    }

    const catalogMap = new Map(SERVER_FALLBACK_CATALOG);

    if (hasSupabaseConfig) {
      try {
        const idsQuery = productIds.map(id => `"${id}"`).join(',');
        const catalogRes = await fetch(`${supabaseUrl}/rest/v1/products?id_producto=in.(${idsQuery})&select=id_producto,nombre_bien,precio_unitario,tallas_disponibles`, {
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`
          }
        });

        if (catalogRes.ok) {
          const catalogRows = await catalogRes.json();
          for (const row of catalogRows) {
            catalogMap.set(row.id_producto, row);
          }
        }
      } catch (catErr) {
        console.warn('[orders.js] Supabase inaccesible al consultar productos; utilizando catálogo maestro de respaldo en servidor:', catErr.message);
      }
    }

    // 8. Construir Snapshot de Partidas y Recalcular Montos Oficiales
    let computedTotalMXN = 0;
    let totalPiezas = 0;
    const itemsSnapshot = [];
    const detallesList = [];

    for (const rawItem of payload.items) {
      const pId = String(rawItem.productId || rawItem.id || '').trim();
      const product = catalogMap.get(pId);

      if (!product) {
        console.warn(`[Seguridad] Producto no encontrado o inactivo: ${pId}`);
        return { statusCode: 400, headers, body: JSON.stringify({ error: `Uno de los productos seleccionados (${rawItem.name || pId}) ya no está disponible.` }) };
      }

      const qty = parseInt(rawItem.qty, 10);
      if (isNaN(qty) || qty < 1 || qty > 10000) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Cantidad de producto fuera de rango permitido (1 - 10,000).' }) };
      }

      // PRECIO OFICIAL OBTENIDO DEL SERVIDOR (Se ignora cualquier precio enviado por el cliente)
      const officialUnitPrice = getOfficialServerPrice(product.nombre_bien, product.precio_unitario);
      const subtotalItem = officialUnitPrice * qty;

      computedTotalMXN += subtotalItem;
      totalPiezas += qty;

      const size = String(rawItem.size || 'Unitalla').slice(0, 50);
      const color = rawItem.color ? String(rawItem.color).slice(0, 50) : null;
      const variant = rawItem.variant ? String(rawItem.variant).slice(0, 100) : null;

      itemsSnapshot.push({
        id_producto: product.id_producto,
        nombre: product.nombre_bien,
        talla: size,
        color: color,
        variante: variant,
        cantidad: qty,
        precio_unitario: officialUnitPrice,
        subtotal: subtotalItem
      });

      detallesList.push(`${qty}x ${product.nombre_bien}${size !== 'Unitalla' ? ` (${size})` : ''}`);
    }

    // Cálculos Fiscales
    const computedSubtotalSinIVA = Number((computedTotalMXN / 1.16).toFixed(2));
    const computedIVA = Number((computedTotalMXN - computedSubtotalSinIVA).toFixed(2));
    computedTotalMXN = Number(computedTotalMXN.toFixed(2));

    // Folio Canónico del Servidor
    const folioReal = generateServerFolio();

    // 9. Guardar en Base de Datos (Insert Seguro con Resiliencia)
    const orderRow = {
      folio: folioReal,
      fecha: new Date().toISOString(),
      municipio: municipio,
      detalles_pedido: detallesList.join(' | ').slice(0, 1000),
      num_partidas: itemsSnapshot.length,
      total_piezas: totalPiezas,
      total_mxn: computedTotalMXN,
      status: 'pendiente',
      idempotency_key: idempotencyKey || null,
      items_snapshot: itemsSnapshot,
      email_status: 'pending',
      applicant_info: applicant
    };

    let insertedId = null;

    if (hasSupabaseConfig) {
      try {
        let insertRes = await fetch(`${supabaseUrl}/rest/v1/orders`, {
          method: 'POST',
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
          },
          body: JSON.stringify(orderRow)
        });

        if (!insertRes.ok && orderRow.applicant_info) {
          const fallbackRow = { ...orderRow };
          delete fallbackRow.applicant_info;
          const retryRes = await fetch(`${supabaseUrl}/rest/v1/orders`, {
            method: 'POST',
            headers: {
              'apikey': supabaseKey,
              'Authorization': `Bearer ${supabaseKey}`,
              'Content-Type': 'application/json',
              'Prefer': 'return=representation'
            },
            body: JSON.stringify(fallbackRow)
          });
          if (retryRes.ok) {
            insertRes = retryRes;
          }
        }

        if (insertRes.ok) {
          const insertedRows = await insertRes.json();
          insertedId = insertedRows[0]?.id;
        } else {
          const errText = await insertRes.text();
          console.error('[Supabase Insert Error]', errText);
        }
      } catch (dbInsertErr) {
        console.warn('[orders.js] Supabase no disponible para insertar orden, continuando con despacho de correo Resend:', dbInsertErr.message);
      }
    }

    // 10. Resiliencia de Correo con Resend (Si Resend o DB fallan independientemente, continúa el flujo)
    const resendKey = process.env.RESEND_API_KEY;
    const destinatario = process.env.ORDERS_NOTIFICATION_EMAIL || 'terminalasuncion.1@gmail.com';
    const sender = process.env.RESEND_FROM_EMAIL || 'Sistema Suministros A.R. <onboarding@resend.dev>';
    const replyTo = process.env.RESEND_REPLY_TO || undefined;

    let emailStatus = 'pending';
    let emailErrorMsg = null;

    if (resendKey) {
      try {
        const isGeneralQuote = municipio === DEFAULT_MUNICIPIO;
        const applicantLines = [
          !isGeneralQuote ? `<p><strong>Municipio / Corporación:</strong> ${municipio}</p>` : '',
          applicant.dependencia ? `<p><strong>Dependencia:</strong> ${applicant.dependencia}</p>` : '',
          applicant.solicitante ? `<p><strong>Titular / Solicitante:</strong> ${applicant.solicitante}${applicant.cargo ? ` (${applicant.cargo})` : ''}</p>` : '',
          applicant.telefono ? `<p><strong>Teléfono:</strong> ${applicant.telefono}</p>` : '',
          applicant.email ? `<p><strong>Correo Oficial:</strong> ${applicant.email}</p>` : '',
          applicant.rfc ? `<p><strong>RFC:</strong> ${applicant.rfc}</p>` : '',
          applicant.domicilio_fiscal ? `<p><strong>Domicilio Fiscal:</strong> ${applicant.domicilio_fiscal}</p>` : '',
          applicant.domicilio_entrega ? `<p><strong>Domicilio de Entrega:</strong> ${applicant.domicilio_entrega}</p>` : ''
        ].filter(Boolean);

        const emailHeading = isGeneralQuote && applicantLines.length === 0
          ? 'Nueva Cotización General'
          : 'Nueva Requisición / Cotización Municipal';

        const applicantSectionHtml = applicantLines.length > 0
          ? applicantLines.join('\n          ')
          : '<p><strong>Modalidad:</strong> Cotización General (sin datos institucionales capturados)</p>';

        const emailHtml = `
          <h2>${emailHeading}</h2>
          <p><strong>Folio Oficial:</strong> ${folioReal}</p>
          ${applicantSectionHtml}
          <hr/>
          <p><strong>Total de Piezas:</strong> ${totalPiezas}</p>
          <p><strong>Detalle de Partidas:</strong> ${detallesList.join(' | ')}</p>
          <p><strong>Subtotal s/IVA:</strong> $${computedSubtotalSinIVA.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN</p>
          <p><strong>IVA (16%):</strong> $${computedIVA.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN</p>
          <p><strong>Total Oficial (c/IVA):</strong> $${computedTotalMXN.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN</p>
          <hr/>
          <p>Adjunto encontrarás el documento formal en PDF para expediente y validación técnica.</p>
        `;

        const attachments = [];
        if (pdfBase64 && typeof pdfBase64 === 'string') {
          const cleanBase64 = pdfBase64.replace(/^data:.*base64,/, '');
          const safeFilenameLabel = municipio
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9]/g, '_');
          attachments.push({
            filename: `${folioReal}_${safeFilenameLabel}.pdf`,
            content: cleanBase64
          });
        }

        const emailPayload = {
          from: sender,
          to: [destinatario],
          subject: `Cotización ${folioReal} - ${municipio}`,
          html: emailHtml,
          attachments: attachments
        };
        if (replyTo) emailPayload.reply_to = replyTo;

        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(emailPayload)
        });

        if (resendRes.ok) {
          emailStatus = 'sent';
          console.info(`[Resend] Correo enviado exitosamente para folio ${folioReal}`);
        } else {
          emailStatus = 'failed';
          const errText = await resendRes.text();
          emailErrorMsg = `Resend status ${resendRes.status}: ${errText.slice(0, 200)}`;
          console.error('[Resend Error]', emailErrorMsg);
        }
      } catch (mailErr) {
        emailStatus = 'failed';
        emailErrorMsg = mailErr.message ? mailErr.message.slice(0, 200) : 'Error desconocido al enviar correo';
        console.error('[Resend Exception]', mailErr);
      }

      if (hasSupabaseConfig && insertedId) {
        fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${insertedId}`, {
          method: 'PATCH',
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email_status: emailStatus, email_error: emailErrorMsg })
        }).catch(e => console.error('[Supabase Status Update Error]', e));
      }
    } else {
      console.warn('[Resend] RESEND_API_KEY no configurada. Correo omitido.');
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        ok: true,
        folio: folioReal,
        total: computedTotalMXN,
        email_status: emailStatus
      })
    };

  } catch (error) {
    console.error('[Server Error in orders.js]', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Hubo un inconveniente al procesar tu cotización. Por favor reintenta.' })
    };
  }
};
