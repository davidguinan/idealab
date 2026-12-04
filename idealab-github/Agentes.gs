/**
 * IdeaLab · Agentes de Analítica (Luis, Paula, José) y entrada del MCP.
 *
 * Los agentes son tareas programadas de Claude que leen datos por el MCP de IdeaLab (Vercel)
 * y dejan su informe aquí, en la pestaña «Agentes». La app los muestra en Analítica.
 *
 * El MCP entra con su propia clave, MCP_CLAVE (Propiedades del script), distinta de APP_CLAVE.
 * Con ella solo puede: leer ventas del Excel, leer y escribir informes de agentes y leer tareas.
 * Nunca puede apagar anuncios, cambiar presupuestos ni tocar gastos.
 * Para crear la clave la primera vez: ejecuta la función configurarMcp y copia la clave del registro.
 */

const AGENTES = ['luis', 'paula', 'jose'];
const COLS_AGENTES = ['id', 'fecha', 'agente', 'titulo', 'resumen', 'detalle', 'estado', 'datos'];

function configurarMcp() {
  const pr = PropertiesService.getScriptProperties();
  let c = pr.getProperty('MCP_CLAVE');
  if (!c) { c = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); pr.setProperty('MCP_CLAVE', c); }
  hojaAgentes_();
  Logger.log('MCP_CLAVE (cópiala en Vercel como variable IDEALAB_MCP_CLAVE): ' + c);
}

function hojaAgentes_() {
  const libro = SpreadsheetApp.openById(HOJA_ID);
  let h = libro.getSheetByName('Agentes');
  if (!h) { h = libro.insertSheet('Agentes'); h.getRange(1, 1, 1, COLS_AGENTES.length).setValues([COLS_AGENTES]).setFontWeight('bold'); h.setFrozenRows(1); }
  return h;
}

// Lo usa la app (socios) y el MCP
function agentes_(body) {
  const h = hojaAgentes_();
  if (body.accion === 'agentes_leer') {
    const lim = Math.min(Number(body.limite) || 25, 100);
    const filas = h.getLastRow() > 1 ? h.getRange(2, 1, h.getLastRow() - 1, COLS_AGENTES.length).getValues() : [];
    const por = {};
    for (let i = filas.length - 1; i >= 0; i--) {
      const r = filas[i]; const a = String(r[2]);
      if (body.agente && body.agente !== a) continue;
      por[a] = por[a] || [];
      if (por[a].length >= lim) continue;
      let datos = null; try { datos = r[7] ? JSON.parse(r[7]) : null; } catch (e) {}
      por[a].push({ id: String(r[0]), fecha: r[1] instanceof Date ? r[1].toISOString() : String(r[1]), agente: a, titulo: String(r[3]), resumen: String(r[4]), detalle: String(r[5]), estado: String(r[6] || 'ok'), datos });
    }
    return { agentes: por };
  }
  if (body.accion === 'agentes_informe') {
    const a = String(body.agente || '').toLowerCase();
    if (AGENTES.indexOf(a) < 0) throw new Error('Agente desconocido: ' + a + ' (usa luis, paula o jose).');
    if (!body.titulo || !body.resumen) throw new Error('El informe necesita título y resumen.');
    const est = ['ok', 'alerta', 'error'].indexOf(body.estado) >= 0 ? body.estado : 'ok';
    const id = Utilities.getUuid().slice(0, 8);
    const corta = (t, n) => String(t || '').slice(0, n);
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      h.appendRow([id, new Date().toISOString(), a, corta(body.titulo, 200), corta(body.resumen, 2000), corta(body.detalle, 45000), est, body.datos ? corta(JSON.stringify(body.datos), 45000) : '']);
    } finally { lock.releaseLock(); }
    return { id };
  }
  if (body.accion === 'agentes_borrar') {
    const filas = h.getLastRow() > 1 ? h.getRange(2, 1, h.getLastRow() - 1, 1).getValues() : [];
    const i = filas.findIndex((r) => String(r[0]) === String(body.id));
    if (i < 0) throw new Error('No encontré ese informe.');
    h.deleteRow(i + 2);
    return { borrado: true };
  }
  throw new Error('Acción desconocida: ' + body.accion);
}

// ---------------------------------------------------------------- Entrada del MCP

// Se llama al principio de doPost. Si la petición no trae la clave del MCP, devuelve null y sigue lo normal.
function entradaMcp_(e) {
  let body = null;
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return null; }
  if (!body || !body.mcp) return null;
  return responder(() => {
    const real = PropertiesService.getScriptProperties().getProperty('MCP_CLAVE');
    if (!real || body.mcp !== real) throw new Error('Clave del MCP incorrecta.');
    const acc = String(body.accion || '');
    if (acc === 'agentes_leer' || acc === 'agentes_informe') return agentes_(body);
    if (acc === 'mcp_ventas') return ventasMcp_(body.desde, body.hasta, body.producto);
    if (acc === 'mcp_tareas') return tareas_({ accion: 'tareas_leer' }, { nombre: 'Agente', rol: 'socios' });
    throw new Error('El MCP no tiene permiso para: ' + acc);
  });
}

const agFecha_ = (s) => {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return null;
};
const agValor_ = (t) => {
  let s = String(t || '').replace(/[^\d.,-]/g, '');
  if (!s) return null;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/\.\d{3}$/.test(s) || (s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  const n = Number(s); return isFinite(n) ? n : null;
};

// Ventas del libro de ventas (VEN 2026) entre dos fechas, sin números de teléfono
function ventasMcp_(desde, hasta, producto) {
  const hoy = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd');
  hasta = hasta || hoy; desde = desde || hasta;
  const h = SpreadsheetApp.openById(HOJA_ID).getSheetByName('Productos');
  const productos = h ? h.getDataRange().getDisplayValues() : [];
  const tasas = (() => { const t = SpreadsheetApp.openById(HOJA_ID).getSheetByName('Tasas'); return t ? t.getDataRange().getDisplayValues() : []; })();
  const filas = ventas_(productos)
    .map((v) => ({ fecha: agFecha_(v.fecha), producto: v.producto, pais: v.pais, moneda: v.moneda, valor: agValor_(v.valor), hoja: v.hoja, ad_id: v.ad_id || '' }))
    .filter((v) => v.fecha && v.fecha >= desde && v.fecha <= hasta && (!producto || String(v.producto).toLowerCase().indexOf(String(producto).toLowerCase()) >= 0));
  return { desde, hasta, n: filas.length, ventas: filas.slice(0, 3000), tasas: tasas.slice(0, 400), aviso: filas.length > 3000 ? 'Hay más de 3000 ventas: pide un rango más corto.' : '' };
}

// Prueba del MCP sin salir del editor: lee ventas de ayer y hoy y los informes
function probarMcp() {
  const k = PropertiesService.getScriptProperties().getProperty('MCP_CLAVE');
  const hoy = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd');
  const ayer = Utilities.formatDate(new Date(Date.now() - 864e5), 'America/Bogota', 'yyyy-MM-dd');
  const p = (b) => JSON.parse(entradaMcp_({ postData: { contents: JSON.stringify(Object.assign({ mcp: k }, b)) } }).getContent());
  const v = p({ accion: 'mcp_ventas', desde: ayer, hasta: hoy });
  Logger.log('ventas ok=' + v.ok + ' n=' + v.n + ' ' + (v.error || '') + ' ejemplo=' + JSON.stringify((v.ventas || []).slice(-2)));
  const t = p({ accion: 'mcp_tareas' });
  Logger.log('tareas ok=' + t.ok + ' ' + (t.error || Object.keys(t).join(',')));
  Logger.log('bloqueo ok=' + p({ accion: 'meta_apagar' }).ok);
}
