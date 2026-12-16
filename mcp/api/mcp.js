// IdeaLab · MCP del dashboard «Rentabilidad Meta Ads»
// Conector remoto para Claude (escritorio, web, celular y tareas programadas).
// Habla con el servidor de Apps Script usando MCP_CLAVE, que solo permite leer ventas del Excel,
// leer tareas del equipo y leer/escribir informes de los agentes de Analítica.
//
// Variables de entorno en Vercel:
//   IDEALAB_MCP_CLAVE  = la clave que da la función configurarMcp del Apps Script (obligatoria)
//   IDEALAB_SERVIDOR   = URL /exec del Apps Script (opcional; por defecto la de la app)
//
// URL del conector en Claude:  https://<tu-proyecto>.vercel.app/api/mcp?k=<IDEALAB_MCP_CLAVE>

const SERVIDOR_DEF = 'https://script.google.com/macros/s/AKfycbyE1mFlAslIAeAguL1hAoJD9TrVC85szu3RqJNE-J8-wIHAFl7ZPseecNb7IHNbJw3c/exec';
const VERSION_PROTOCOLO = '2025-06-18';
const AGENTES = ['luis', 'paula', 'jose', 'gaby'];
const AG_TXT = 'luis (Excel), paula (Vexxa), jose (Espi, Biblioteca de anuncios) o gaby (Campañas de Meta)';

async function servidor(body) {
  const url = process.env.IDEALAB_SERVIDOR || SERVIDOR_DEF;
  const r = await fetch(url, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, mcp: process.env.IDEALAB_MCP_CLAVE }) });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch (e) { throw new Error('El servidor de IdeaLab no respondió bien (' + r.status + ').'); }
  if (!j.ok) throw new Error(j.error || 'Error del servidor de IdeaLab');
  return j;
}

const hoyBog = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
const fecha = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'AAAA-MM-DD, hora de Colombia' };

const HERRAMIENTAS = [
  {
    name: 'ventas_excel',
    title: 'Ventas del Excel (VEN 2026)',
    description: 'Ventas registradas en el libro de ventas VEN 2026 entre dos fechas (hora de Colombia): totales por producto, país y moneda local (y en pesos, monto_cop, con la tasa única del periodo de cada venta), y por día. Separa ventas del producto principal (con anuncio) y ORDER (sin anuncio) con su porcentaje. Con detalle=true trae también cada venta (sin teléfono; «cliente» es un código del comprador para detectar compras repetidas de la misma persona; order=true si es ORDER; hora de la venta; repetida=true si hay otra venta con el mismo número y nombre a menos de 1 minuto). Con con_tasas=true trae también la tasa única de cada moneda que usa el dashboard (tasa_unica, la de Contabilidad), las tasas por día ya con el descuento del 2 % y el IVA. Productos en el Excel: ArteTerapia (Arte), Devocional mujeres (Devo) e Hilo; el filtro producto acepta parte del nombre (arte, devo, hilo). Por defecto, hoy.',
    inputSchema: { type: 'object', properties: { desde: fecha, hasta: fecha, producto: { type: 'string', description: 'Opcional: arte, devo o hilo (parte del nombre)' }, detalle: { type: 'boolean', description: 'Opcional: incluir la lista de ventas (máx. 500)' }, con_tasas: { type: 'boolean', description: 'Opcional: incluir las tasas de cambio a COP (últimos 20 días) y el IVA' } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'leer_informes',
    title: 'Leer informes de los agentes',
    description: 'Últimos informes que los agentes dejaron en Analítica, con la retroalimentación de los socios (revisado, feedback). agente: ' + AG_TXT + '. Sirve para comparar con el informe anterior y no repetir hallazgos.',
    inputSchema: { type: 'object', properties: { agente: { type: 'string', enum: AGENTES }, limite: { type: 'integer', minimum: 1, maximum: 30, description: 'Cuántos informes (por defecto 5)' } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'publicar_informe',
    title: 'Publicar informe en Analítica',
    description: 'Deja un informe en la pestaña del agente en Analítica del dashboard de IdeaLab. resumen: 2 a 5 líneas con lo importante (cifras y qué hacer). detalle: informe completo en markdown sencillo (títulos #, listas -, tablas |, negritas **). estado: ok (sin novedad), alerta (algo para revisar) o error (no pudo trabajar). Solo datos reales; nunca inventar cifras.',
    inputSchema: {
      type: 'object', required: ['agente', 'titulo', 'resumen'],
      properties: {
        agente: { type: 'string', enum: AGENTES }, titulo: { type: 'string', maxLength: 200 }, resumen: { type: 'string', maxLength: 2000 },
        detalle: { type: 'string', maxLength: 45000 }, estado: { type: 'string', enum: ['ok', 'alerta', 'error'] },
        datos: { type: 'object', description: 'Opcional: cifras clave en JSON para comparar entre informes' },
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  },
  {
    name: 'memoria_agente',
    title: 'Memoria del agente',
    description: 'Lo que el agente aprendió en tareas anteriores y la retroalimentación nueva que los socios le dejaron en sus informes (feedback_nuevo: léela y aplícala; queda marcada como vista). Llámala SIEMPRE al empezar cada tarea. agente: ' + AG_TXT + '.',
    inputSchema: { type: 'object', required: ['agente'], properties: { agente: { type: 'string', enum: AGENTES } } },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: 'guardar_aprendizaje',
    title: 'Guardar aprendizaje del agente',
    description: 'Guarda en la memoria del agente una regla o aprendizaje corto (ej. lo que pidió David en su retroalimentación, o algo que funcionó) para recordarlo en las próximas tareas. Una idea por llamada, en una o dos frases.',
    inputSchema: { type: 'object', required: ['agente', 'texto'], properties: { agente: { type: 'string', enum: AGENTES }, texto: { type: 'string', maxLength: 3000 } } },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: 'solicitudes_pendientes',
    title: 'Solicitudes de informe pendientes',
    description: 'Informes que los socios pidieron desde la app con el botón «Solicitar informe» y que siguen sin hacerse (agente, fecha, quién lo pidió).',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'tomar_solicitud',
    title: 'Tomar una solicitud de informe',
    description: 'Marca una solicitud como tomada (ya se despertó al agente para hacerla). Se marca hecha sola cuando el agente publica su informe.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: 'tareas_equipo',
    title: 'Tareas del equipo',
    description: 'Tareas y pendientes compartidos del equipo en el dashboard (quién la puso, si está hecha).',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
];

function resumirVentas(r, detalle) {
  const tot = {}, dias = {};
  // Misma regla del dashboard: una fila «Sobrante» suma plata pero no es venta (ni principal ni ORDER), y una fila en 0 no cuenta
  const cuenta = (v) => !v.sobrante && Number(v.valor) > 0;
  // A pesos con la tasa única del periodo de CADA venta (mes desde dic 2026, quincena antes), igual que el dashboard
  const tpp = r.tasas_por_periodo || null; let sinTasa = 0;
  const tasaDe = (v) => { if (String(v.moneda || '').toUpperCase() === 'COP') return 1; const p = tpp && tpp[v.periodo_tasa]; const m = p && p.monedas && p.monedas[String(v.moneda || '').toUpperCase()]; const t = m && Number(m.tasa); return t > 0 ? t : null; };
  (r.ventas || []).forEach((v) => {
    const k = [v.producto, v.pais, v.moneda].join(' | ');
    tot[k] = tot[k] || { producto: v.producto, pais: v.pais, moneda: v.moneda, ventas: 0, principal: 0, order: 0, monto_local: 0, monto_order: 0, monto_sobrante: 0 };
    tot[k].monto_local += Number(v.valor) || 0;
    if (tpp && Number(v.valor)) { const t = tasaDe(v); if (t) tot[k].monto_cop = (tot[k].monto_cop || 0) + Number(v.valor) * t; else sinTasa += 1; }
    if (v.sobrante) { tot[k].monto_sobrante += Number(v.valor) || 0; return; }
    if (!cuenta(v)) return;
    tot[k].ventas += 1;
    if (v.ad_id) tot[k].principal += 1; else { tot[k].order += 1; tot[k].monto_order += Number(v.valor) || 0; }
    const d = (dias[v.fecha] = dias[v.fecha] || { fecha: v.fecha, ventas: 0 }); d.ventas += 1;
    const kp = String(v.producto || '').toLowerCase(); d[kp] = (d[kp] || 0) + 1;
  });
  const validas = (r.ventas || []).filter(cuenta);
  const sinAnuncio = validas.filter((v) => !v.ad_id).length;
  const repetidas = validas.filter((v) => v.repetida).length;
  const sobrantes = (r.ventas || []).filter((v) => v.sobrante).length;
  // Si el servidor recortó la lista (más ventas que filas enviadas), se usa su total y se avisa
  const recortada = (r.n || 0) > (r.ventas || []).length;
  const n = recortada ? (r.n || 0) - sobrantes : validas.length, pct = (x) => (n ? Math.round((x / n) * 1000) / 10 : 0);
  // ORDER = venta sin anuncio en el Excel (columna del anuncio vacía); principal = venta que vino de un anuncio
  const out = { desde: r.desde, hasta: r.hasta, total_ventas: n, ventas_principal: n - sinAnuncio, ventas_order: sinAnuncio, pct_principal: pct(n - sinAnuncio), pct_order: pct(sinAnuncio), ventas_sin_anuncio: sinAnuncio, ventas_repetidas: repetidas, por_producto_pais: Object.values(tot).sort((a, b) => b.ventas - a.ventas).map((x) => ({ ...x, monto_local: Math.round(x.monto_local * 100) / 100, monto_order: Math.round(x.monto_order * 100) / 100, monto_sobrante: Math.round(x.monto_sobrante * 100) / 100, ...(x.monto_cop !== undefined ? { monto_cop: Math.round(x.monto_cop) } : {}) })), por_dia: Object.values(dias).sort((a, b) => a.fecha.localeCompare(b.fecha)), nota: tpp ? 'monto_local va en la moneda de cada país; monto_cop es el mismo monto en pesos, con la tasa única del periodo de cada venta (mes desde dic 2026, quincena antes), como el dashboard.' : 'Montos en la moneda local de cada país (no convertidos a COP).' };
  if (sinTasa) out.aviso_tasa = sinTasa + ' venta(s) no tienen tasa de su periodo: su plata no está en monto_cop.';
  if (sobrantes) out.sobrantes = sobrantes + ' fila(s) «Sobrante»: su plata está en monto_local y monto_sobrante, pero no cuentan como venta ni como ORDER (igual que el dashboard).';
  if (recortada) out.aviso_recorte = 'El servidor mandó ' + (r.ventas || []).length + ' de ' + r.n + ' filas: los totales por producto, país y día están incompletos; pide un rango más corto.';
  if (r.aviso) out.aviso = r.aviso;
  if (detalle) out.ventas = (r.ventas || []).slice(-500);
  return out;
}

async function llamar(nombre, a) {
  a = a || {};
  if (nombre === 'ventas_excel') {
    const hasta = a.hasta || hoyBog(), desde = a.desde || hasta;
    if (desde > hasta) throw new Error('«desde» no puede ser después de «hasta».');
    const r = await servidor({ accion: 'mcp_ventas', desde, hasta, producto: a.producto || '' });
    const out = resumirVentas(r, a.detalle);
    if (a.con_tasas) {
      const t = r.tasas || [];
      // El servidor nuevo ya manda las tasas con el colchón de Config (2 %) y la tasa única del cierre; si es el viejo, se rebaja aquí el 2 %.
      const ajusta = (v) => { const n = Number(String(v).replace(/\./g, '').replace(',', '.')); return v === '' || !isFinite(n) ? v : String(Math.round(n * 0.98 * 1e6) / 1e6).replace('.', ','); };
      const filas = t.slice(1).filter((f) => f[0] && f.slice(1).some((v) => v !== '')).slice(-20);
      out.tasas = { encabezado: t[0] || [], filas: r.tasas_con_colchon ? filas : filas.map((f) => f.map((v, i) => (i ? ajusta(v) : v))) };
      if (r.tasa_unica) out.tasa_unica = r.tasa_unica;
      if (r.tasas_por_periodo) out.tasas_por_periodo = r.tasas_por_periodo;
      out.iva = 1.19;
      out.nota_tasas = 'Para pasar ventas a pesos usa la tasa del periodo de cada venta (tasas_por_periodo[periodo_tasa], la misma de Contabilidad: la puesta a mano o la automática −2 %); monto_cop ya viene así. tasa_unica es la del periodo de «hasta». Las filas de tasas ya tienen el −2 %. El dashboard suma el IVA (×1,19) al gasto de Meta.';
    }
    return out;
  }
  if (nombre === 'memoria_agente') { if (!AGENTES.includes(a.agente)) throw new Error('agente no válido.'); const r = await servidor({ accion: 'agentes_memoria', agente: a.agente }); delete r.ok; return r; }
  if (nombre === 'guardar_aprendizaje') { if (!AGENTES.includes(a.agente)) throw new Error('agente no válido.'); await servidor({ accion: 'agentes_memoria_guardar', agente: a.agente, texto: a.texto }); return { guardado: true }; }
  if (nombre === 'solicitudes_pendientes') { const r = await servidor({ accion: 'agentes_solicitudes' }); return { pendientes: r.pendientes || [] }; }
  if (nombre === 'tomar_solicitud') { await servidor({ accion: 'agentes_solicitud_tomar', id: a.id }); return { tomada: true }; }
  if (nombre === 'leer_informes') {
    const r = await servidor({ accion: 'agentes_leer', agente: a.agente || '', limite: Math.min(Number(a.limite) || 5, 30) });
    return r.agentes;
  }
  if (nombre === 'publicar_informe') {
    if (!AGENTES.includes(a.agente)) throw new Error('agente debe ser luis, paula, jose o gaby.');
    const r = await servidor({ accion: 'agentes_informe', agente: a.agente, titulo: a.titulo, resumen: a.resumen, detalle: a.detalle || '', estado: a.estado || 'ok', datos: a.datos || null });
    return { publicado: true, id: r.id, ver_en: 'https://davidguinan.github.io/idealab/idealab-github/ → Analítica' };
  }
  if (nombre === 'tareas_equipo') { const r = await servidor({ accion: 'mcp_tareas' }); delete r.ok; return r; }
  throw new Error('Herramienta desconocida: ' + nombre);
}

async function atender(msg) {
  const { id, method, params } = msg;
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  if (method === 'initialize') return ok({ protocolVersion: (params && params.protocolVersion) || VERSION_PROTOCOLO, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'idealab', title: 'IdeaLab · Dashboard', version: '1.0.0' }, instructions: 'Datos del dashboard de IdeaLab (Rentabilidad Meta Ads): ventas del Excel VEN 2026 por producto (Arte, Devo, Hilo) y país, tareas del equipo, e informes, memoria y solicitudes de los agentes de Analítica (luis = Excel, paula = Vexxa, jose = Espi/Biblioteca de anuncios, gaby = Campañas de Meta). Usa siempre datos reales; si un dato no está, dilo.' });
  if (method === 'ping') return ok({});
  if (method === 'tools/list') return ok({ tools: HERRAMIENTAS });
  if (method === 'tools/call') {
    try {
      const r = await llamar(params && params.name, params && params.arguments);
      return ok({ content: [{ type: 'text', text: JSON.stringify(r, null, 1) }], structuredContent: r && typeof r === 'object' && !Array.isArray(r) ? r : { resultado: r } });
    } catch (e) { return ok({ content: [{ type: 'text', text: 'Error: ' + (e.message || e) }], isError: true }); }
  }
  if (method === 'resources/list') return ok({ resources: [] });
  if (method === 'prompts/list') return ok({ prompts: [] });
  if (id === undefined || id === null) return null; // notificación
  return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Método no soportado: ' + method } };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const clave = process.env.IDEALAB_MCP_CLAVE;
  if (!clave) return res.status(500).json({ error: 'Falta la variable IDEALAB_MCP_CLAVE en Vercel.' });
  const url = new URL(req.url, 'http://x');
  const k = url.searchParams.get('k') || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (k !== clave) return res.status(401).json({ error: 'No autorizado' });
  if (req.method === 'GET') return res.status(405).setHeader('Allow', 'POST').end();
  if (req.method === 'DELETE') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).end();
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { return res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } }); } }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map(atender))).filter(Boolean);
    return out.length ? res.status(200).json(out) : res.status(202).end();
  }
  const r = await atender(body || {});
  if (!r) return res.status(202).end();
  return res.status(200).json(r);
}
