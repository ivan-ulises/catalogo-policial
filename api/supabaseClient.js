/**
 * @file api/supabaseClient.js
 * @description Conexión resiliente al catálogo de productos de Suministros A. R.
 *
 * Estrategia de carga en cascada (3 niveles de alta disponibilidad):
 *  1. Supabase REST API (`public.products`)
 *  2. Google Sheets CSV publicado en vivo (CMS espejo)
 *  3. Catálogo Oficial Integrado (Static Fallback 100% disponible)
 */

const SUPABASE_URL = 'https://gqjwdoaielmywbqyirso.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdxandkb2FpZWxteXdicXlpcnNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEyMTc4MDEsImV4cCI6MjEwNjc5MzgwMX0.N7xJzFvWcM1sSqDIgdiFti0WMUFyT09zZMlAndhok3E';

const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTUxZeThjcRTBI6FXcUfUBU1RV5ZJwGN3pPMhK_ZyFIviNEICU-38NXCGfQNDCg3NFxCYOYP76r70V8/pub?gid=0&single=true&output=csv';

/**
 * Catálogo maestro de respaldo (14 productos oficiales: uniformes, calzado y accesorios tácticos).
 * Garantiza disponibilidad inmediata si la instancia de Supabase está en pausa o sin red.
 */
export const FALLBACK_CATALOG = [
  {
    id_producto: 'PROD-01',
    sku: 'GOR-GAB-01',
    partida_fortamun: 'Uniformes',
    nombre_bien: 'Gorra Gabardina',
    descripcion: 'Gorra acrílica táctica fabricada en tela gabardina de alta resistencia con 1 bordado institucional incluido.',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'Unitalla',
    precio_unitario: 170,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963391/gorra_gabardina_1x1_dxikls.webp',
    variantes_precio: '',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-02',
    sku: 'GOR-LIC-02',
    partida_fortamun: 'Uniformes',
    nombre_bien: 'Gorra Lycra',
    descripcion: 'Gorra policial de lycra deportiva de ajuste ergonómico con bordado institucional de alta definición.',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'Unitalla',
    precio_unitario: 170,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963392/gorra_licra_1x1_j7oafk.webp',
    variantes_precio: '',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'POLO-01',
    sku: 'POLO-01',
    partida_fortamun: 'Uniformes',
    nombre_bien: 'Playera tipo Polo',
    descripcion: 'Confeccionada en Poliéster o Algodón de alta densidad con paneles de velcro para sectores y escudos.',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'CH, M, G, XG',
    precio_unitario: 390,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963395/playera_tipo_polo_polyester_1x1_hb98oo.webp, https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963394/playera_tipo_polo_algodon_1x1_dpk5xi.webp',
    variantes_precio: 'M. Corta (Algodón):390, M. Corta (Poliéster):390',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-04',
    sku: 'POLO-NOR-04',
    partida_fortamun: 'Uniformes',
    nombre_bien: 'Playera tipo Polo Normal',
    descripcion: 'Playera tipo polo institucional confeccionada en Poliéster o Algodón para servicio operativo.',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'CH, M, G, XG',
    precio_unitario: 390,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963394/playera_normal_polyester_algodon_1x1_u5y1xv.webp',
    variantes_precio: '',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-05',
    sku: 'PLA-RAP-05',
    partida_fortamun: 'Uniformes',
    nombre_bien: 'Playera Rápida Táctica',
    descripcion: 'Playera táctica manga larga de materiales combinados (torso transpirable y mangas ripstop con bolsas).',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'CH, M, G, XG',
    precio_unitario: 390,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963394/playera_rapida_1x1_no05ey.webp',
    variantes_precio: '',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-06',
    sku: 'PAN-AVI-06',
    partida_fortamun: 'Uniformes',
    nombre_bien: 'Pantalón de Aviador',
    descripcion: 'Pantalón táctico operativo corte aviador (ligeramente entubado) con múltiples bolsas cargo y refuerzos.',
    unidad_medida: 'Pieza',
    tallas_disponibles: '30, 32, 34, 36, 38, 40, 42',
    precio_unitario: 740,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963393/pantalon_de_aviador_1x1_fx5bcd.webp',
    variantes_precio: '',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-07',
    sku: 'PAN-MAN-07',
    partida_fortamun: 'Uniformes',
    nombre_bien: 'Pantalón Mando',
    descripcion: 'Pantalón táctico corte holgado tipo Mando Único en tela ripstop antidesgarre e hidro-repelente.',
    unidad_medida: 'Pieza',
    tallas_disponibles: '30, 32, 34, 36, 38, 40, 42',
    precio_unitario: 740,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963393/pantalon_mando_unico_1x1_pr1pnb.webp',
    variantes_precio: '',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-08',
    sku: 'CHA-SWAT-08',
    partida_fortamun: 'Uniformes',
    nombre_bien: 'Chamarra SWAT',
    descripcion: 'Chamarra térmica operativa disponible en tres estilos: con gorro, sin gorro y versión desmontable que se hace chaleco.',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'CH, M, G, XG',
    precio_unitario: 730,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963391/chamarra_swat_sin_gorro_1x1_fw3tti.webp, https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963391/chamarra_swat_con_gorro_1x1_hpjzoz.webp, https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963391/chamarra_swat_chaleco_1x1_preer9.webp',
    variantes_precio: 'Con Gorro:730, Sin Gorro:730, Con Chaleco Desmontable:730',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-09',
    sku: 'BOT-TAC-09',
    partida_fortamun: 'Calzado',
    nombre_bien: 'Botas Tácticas Policiales',
    descripcion: 'Calzado táctico de uso rudo disponible en modelos TRS / Gladiador, Duty Gear y 5.11 con suela antiderrapante.',
    unidad_medida: 'Par',
    tallas_disponibles: '24, 25, 26, 27, 28, 29',
    precio_unitario: 1420,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963391/bota_duty_gear_1x1_anmwag.webp, https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963391/bota_511_1x1_sjr94e.webp, https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963391/bota_trs_o_gladiador_1x1_n6iloc.webp',
    variantes_precio: 'Gladiador TRS:1420, Duty Gear:1420, 5.11 Táctica:1420',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-10',
    sku: 'ACC-BAS-10',
    partida_fortamun: 'Accesorios y Equipo Táctico',
    nombre_bien: 'Bastón Policial',
    descripcion: 'Bastón policial de defensa y control disponible en versión PR-24 de policarbonato o Bastón Retráctil metálico.',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'Única',
    precio_unitario: 370,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963390/baston_pr_1x1_rrxumr.webp, https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963391/baston_retractil_1x1_m2lpr1.webp',
    variantes_precio: 'Retráctil:370, PR-24:370',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-11',
    sku: 'ACC-SIL-11',
    partida_fortamun: 'Accesorios y Equipo Táctico',
    nombre_bien: 'Silbato Táctico Policial',
    descripcion: 'Silbato preventivo de alta potencia acústica para control vial y operaciones de vigilancia municipal.',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'Única',
    precio_unitario: 95,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963395/silbato_1x1_zpiq02.webp',
    variantes_precio: '',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-12',
    sku: 'ACC-LAM-12',
    partida_fortamun: 'Accesorios y Equipo Táctico',
    nombre_bien: 'Lámpara Táctica Recargable',
    descripcion: 'Lámpara LED de aluminio de grado militar resistente a impactos: versión de 10 horas de autonomía o compacta.',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'Única',
    precio_unitario: 400,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963392/lampara_10_horas_1x1_e2czx0.webp, https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963393/lampara_de_aluminio_1x1_cji6b5.webp',
    variantes_precio: 'Compacta Aluminio:400, Trupper 10 Horas:470',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-13',
    sku: 'ACC-RAD-13',
    partida_fortamun: 'Accesorios y Equipo Táctico',
    nombre_bien: 'Radio Kenwood Portátil',
    descripcion: 'Radio transceptor portátil de uso rudo especial para comunicación táctica en zonas montañosas o zonas rectas.',
    unidad_medida: 'Pieza',
    tallas_disponibles: 'Única',
    precio_unitario: 4900,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963395/radio_kenwood_1x1_m8q7py.webp',
    variantes_precio: 'Zona Montañosa:4900, Zona Recta:4900',
    precio_compartimiento_extra: null
  },
  {
    id_producto: 'PROD-14',
    sku: 'ACC-FOR-14',
    partida_fortamun: 'Accesorios y Equipo Táctico',
    nombre_bien: 'Fornitura Táctica Completa',
    descripcion: 'Fornitura policial en nylon balístico de alta resistencia. Incluye cinturón rígido y 5 porta-accesorios base.',
    unidad_medida: 'Juego',
    tallas_disponibles: 'Única',
    precio_unitario: 700,
    imagen_url: 'https://res.cloudinary.com/ds67nmhwl/image/upload/q_auto/f_auto/v1775963391/fornitura_1x1_l1ru2q.webp',
    variantes_precio: '',
    precio_compartimiento_extra: 85
  }
];

/**
 * Clasifica automáticamente la categoría / partida si viene vacía en la fuente de datos.
 * @param {string} name
 * @param {string} rawPartida
 * @returns {string}
 */
function resolveCategory(name, rawPartida) {
  const cleanedPartida = rawPartida ? rawPartida.trim() : '';
  if (cleanedPartida !== '' && cleanedPartida.toLowerCase() !== 'general') {
    return cleanedPartida;
  }
  const n = (name || '').toLowerCase();
  if (n.includes('bota') || n.includes('calzado') || n.includes('zapato')) {
    return 'Calzado';
  }
  if (
    n.includes('baston') ||
    n.includes('bastón') ||
    n.includes('silbato') ||
    n.includes('lampara') ||
    n.includes('lámpara') ||
    n.includes('radio') ||
    n.includes('fornitura') ||
    n.includes('esposas') ||
    n.includes('chaleco')
  ) {
    return 'Accesorios y Equipo Táctico';
  }
  return 'Uniformes';
}

/**
 * Limpia una cadena numérica con símbolos de moneda o comas (ej. "$4,900.00" -> 4900).
 * @param {string|number} val
 * @returns {number}
 */
function parsePriceValue(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  const cleaned = String(val).replace(/[^0-9.]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

/**
 * Parsea la cadena de variantes (ej. "Gladiador TRS:950, Duty:1400" o "Retractil, PR 24").
 * @param {string|Array} rawVariants
 * @param {number} defaultPrice
 * @returns {Array<{label: string, price: number}>|null}
 */
function parseVariants(rawVariants, defaultPrice) {
  if (Array.isArray(rawVariants) && rawVariants.length > 0) return rawVariants;
  if (!rawVariants || typeof rawVariants !== 'string' || !rawVariants.trim()) return null;

  // Ignorar si solo es la nota de accesorio extra de fornitura
  if (rawVariants.toLowerCase().includes('accesorio extra')) return null;

  const parts = rawVariants.split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  const variants = parts.map(part => {
    if (part.includes(':')) {
      const [label, priceStr] = part.split(':');
      const vPrice = parsePriceValue(priceStr);
      return {
        label: label.trim(),
        price: vPrice > 0 ? vPrice : defaultPrice
      };
    }
    return {
      label: part.trim(),
      price: defaultPrice
    };
  });

  return variants.length > 0 ? variants : null;
}

/**
 * Aplica los precios oficiales autorizados por tipo de prenda (Gorra: 170, Chamarra: 730,
 * Playera: 390, Pantalón: 740, Botas: 1420), garantizando consistencia independientemente
 * de lo que traiga el CSV externo.
 *
 * @param {string} name
 * @returns {number|null}
 */
function getOfficialOverridePrice(name) {
  const n = (name || '').toLowerCase();
  if (n.includes('gorra')) return 170;
  if (n.includes('chamarra')) return 730;
  if (n.includes('playera') || n.includes('polo')) return 390;
  if (n.includes('pantalon') || n.includes('pantalón')) return 740;
  if (n.includes('bota')) return 1420;
  return null;
}

/**
 * Devuelve variantes por defecto cuando la base de datos no almacena la columna `variantes_precio`.
 * @param {string} name
 * @returns {string}
 */
function getDefaultVariantsString(name) {
  const n = (name || '').toLowerCase();
  if (n.includes('playera tipo polo') && !n.includes('normal')) {
    return 'M. Corta (Algodón):390, M. Corta (Poliéster):390';
  }
  if (n.includes('chamarra')) {
    return 'Con Gorro:730, Sin Gorro:730, Con Chaleco Desmontable:730';
  }
  if (n.includes('bota')) {
    return 'Gladiador TRS:1420, Duty Gear:1420, 5.11 Táctica:1420';
  }
  if (n.includes('baston') || n.includes('bastón')) {
    return 'Retráctil:370, PR-24:370';
  }
  if (n.includes('lampara') || n.includes('lámpara')) {
    return 'Compacta Aluminio:400, Trupper 10 Horas:470';
  }
  if (n.includes('radio')) {
    return 'Zona Montañosa:4900, Zona Recta:4900';
  }
  return '';
}

/**
 * Mapeo normalizado de cualquier fila (Supabase, CSV o Fallback) al modelo del frontend.
 * @param {Object} row
 * @param {number} index
 * @returns {Object}
 */
function buildProduct(row, index = 0) {
  const rawName = String(row.nombre_bien || row.name || '').trim();
  const name = rawName.replace(/gorra\s+lira/i, 'Gorra Lycra');

  // Generar ID automático estable si viene vacío en Google Sheets o DB
  const rawId = String(row.id_producto || row.id || '').trim();
  const id = rawId || `PROD-${String(index + 1).padStart(2, '0')}`;
  const sku = String(row.sku || rawId || id).trim();

  // Parsing de tallas (si es accesorio sin talla definida, asigna 'Única')
  let sizes = ['Única'];
  const rawSizes = String(row.tallas_disponibles || '').trim();
  if (rawSizes && rawSizes.toLowerCase() !== 'n/a' && rawSizes.toLowerCase() !== 'unitalla') {
    sizes = rawSizes.split(',').map(s => s.trim()).filter(Boolean);
  } else if (rawSizes.toLowerCase() === 'unitalla') {
    sizes = ['Unitalla'];
  }

  // Parsing de imágenes
  let imageUrls = [];
  if (row.imagen_url && String(row.imagen_url).trim() !== '') {
    imageUrls = String(row.imagen_url)
      .split(',')
      .map(url => url.trim())
      .filter(Boolean);
  }

  // Precio base y variantes con sincronización de precios oficiales
  const overridePrice = getOfficialOverridePrice(name);
  let basePrice = overridePrice !== null ? overridePrice : parsePriceValue(row.precio_unitario);
  const rawVariants = row.variantes_precio || row.variantes || getDefaultVariantsString(name);
  let variants = parseVariants(rawVariants, basePrice);

  if (overridePrice !== null && variants && variants.length > 0) {
    variants = variants.map(v => ({ ...v, price: overridePrice }));
  }

  // Si el producto no tenía precio base directo pero sí precios en sus variantes (ej. Botas o Lámpara)
  if (basePrice === 0 && variants && variants.length > 0) {
    basePrice = variants[0].price || 0;
  }

  // Costo por compartimiento extra (Fornitura)
  let extraSlotPrice = null;
  if (row.precio_compartimiento_extra != null && String(row.precio_compartimiento_extra).trim() !== '') {
    extraSlotPrice = parsePriceValue(row.precio_compartimiento_extra);
  } else if (name.toLowerCase().includes('fornitura')) {
    extraSlotPrice = 85;
  }

  return {
    id,
    sku,
    partida: resolveCategory(name, row.partida_fortamun || row.categoria),
    name,
    description: String(row.descripcion || 'Equipamiento táctico y policial de especificación institucional.').trim(),
    unit: String(row.unidad_medida || 'Pieza').trim(),
    sizes,
    price: basePrice,
    variants,
    imageUrls,
    extraSlotPrice
  };
}

/**
 * Parsea texto CSV respetando comillas dobles y comas internas.
 * @param {string} csvText
 * @returns {Array<Object>}
 */
function parseCSV(csvText) {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter(l => l.trim() !== '');

  if (lines.length < 2) return [];

  const splitCSVRow = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  };

  const headers = splitCSVRow(lines[0]).map(h => h.trim());
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitCSVRow(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] !== undefined ? values[idx].trim() : '';
    });
    rows.push(obj);
  }
  return rows;
}

/**
 * Obtiene los productos con alta disponibilidad:
 * 1. Intenta Supabase REST API (con timeout corto de 3.5s)
 * 2. Si falla o está vacío, consulta el Google Sheet publicado en vivo
 * 3. Si no hay conexión, retorna el catálogo oficial integrado (FALLBACK_CATALOG)
 *
 * @returns {Promise<Array>}
 */
export async function fetchProducts() {
  // 1. Intentar desde Supabase
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch(`${SUPABASE_URL}/rest/v1/products?select=*`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      const validProducts = (data || [])
        .filter(r => r.active !== false)
        .map((row, idx) => buildProduct(row, idx))
        .filter(p => p.name);

      if (validProducts.length > 0) {
        console.info(`[Catálogo] ${validProducts.length} productos cargados desde Supabase.`);
        return validProducts;
      }
    }
  } catch (supabaseErr) {
    console.warn('[Catálogo] Supabase no disponible, activando respaldo en vivo (Google Sheets CSV)...', supabaseErr.message);
  }

  // 2. Intentar desde Google Sheets CSV publicado en vivo
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const csvRes = await fetch(SHEET_CSV_URL, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (csvRes.ok) {
      const csvText = await csvRes.text();
      const parsedRows = parseCSV(csvText);
      const sheetProducts = parsedRows
        .map((row, idx) => buildProduct(row, idx))
        .filter(p => p.name);

      if (sheetProducts.length > 0) {
        console.info(`[Catálogo] ${sheetProducts.length} productos cargados desde Google Sheets CSV.`);
        return sheetProducts;
      }
    }
  } catch (csvErr) {
    console.warn('[Catálogo] Google Sheets CSV no disponible, usando catálogo maestro local...', csvErr.message);
  }

  // 3. Respaldo final infalible: Catálogo Oficial Integrado
  console.info(`[Catálogo] Cargando ${FALLBACK_CATALOG.length} productos del catálogo maestro integrado.`);
  return FALLBACK_CATALOG.map((row, idx) => buildProduct(row, idx));
}
