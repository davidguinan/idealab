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

const AGENTES = ['luis', 'paula', 'jose', 'gaby'];
const COLS_AGENTES = ['id', 'fecha', 'agente', 'titulo', 'resumen', 'detalle', 'estado', 'datos', 'revisado', 'feedback', 'feedback_por', 'feedback_fecha', 'feedback_visto'];
const COLS_SOLICITUDES = ['id', 'fecha', 'agente', 'pedido_por', 'estado', 'tomada'];
const COLS_MEMORIA = ['fecha', 'agente', 'texto'];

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
  if (!h) { h = libro.insertSheet('Agentes'); h.setFrozenRows(1); }
  // Encabezados al día (las columnas de retroalimentación se agregaron después)
  if (h.getLastColumn() < COLS_AGENTES.length || String(h.getRange(1, COLS_AGENTES.length).getValue()) !== COLS_AGENTES[COLS_AGENTES.length - 1]) h.getRange(1, 1, 1, COLS_AGENTES.length).setValues([COLS_AGENTES]).setFontWeight('bold');
  return h;
}

function hojaAg_(nombre, cols) {
  const libro = SpreadsheetApp.openById(HOJA_ID);
  let h = libro.getSheetByName(nombre);
  if (!h) { h = libro.insertSheet(nombre); h.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold'); h.setFrozenRows(1); }
  return h;
}
const filasAg_ = (h, n) => (h.getLastRow() > 1 ? h.getRange(2, 1, h.getLastRow() - 1, n).getValues() : []);
const isoAg_ = (d) => (d instanceof Date ? d.toISOString() : String(d || ''));

// Solicitudes de informe hechas desde la app que siguen sin hacerse, por agente
function solicitudesPend_() {
  const out = {};
  filasAg_(hojaAg_('Solicitudes', COLS_SOLICITUDES), COLS_SOLICITUDES.length).forEach((r) => {
    if (r[4] === 'pendiente' || r[4] === 'tomada') out[String(r[2])] = { id: String(r[0]), fecha: isoAg_(r[1]), pedido_por: String(r[3]), estado: String(r[4]) };
  });
  return out;
}

// Lo usa la app (socios) y el MCP
function agentes_(body) {
  const h = hojaAgentes_();
  if (body.accion === 'agentes_leer') {
    const lim = Math.min(Number(body.limite) || 25, 100);
    const filas = filasAg_(h, COLS_AGENTES.length);
    const por = {};
    for (let i = filas.length - 1; i >= 0; i--) {
      const r = filas[i]; const a = String(r[2]);
      if (body.agente && body.agente !== a) continue;
      por[a] = por[a] || [];
      if (por[a].length >= lim) continue;
      let datos = null; try { datos = r[7] ? JSON.parse(r[7]) : null; } catch (e) {}
      por[a].push({ id: String(r[0]), fecha: isoAg_(r[1]), agente: a, titulo: String(r[3]), resumen: String(r[4]), detalle: String(r[5]), estado: String(r[6] || 'ok'), datos,
        revisado: r[8] === true || String(r[8]).toUpperCase() === 'TRUE', feedback: String(r[9] || ''), feedback_por: String(r[10] || ''), feedback_fecha: isoAg_(r[11]) });
    }
    return { agentes: por, pendientes: solicitudesPend_() };
  }
  if (body.accion === 'agentes_informe') {
    const a = String(body.agente || '').toLowerCase();
    if (AGENTES.indexOf(a) < 0) throw new Error('Agente desconocido: ' + a + ' (usa luis, paula, jose o gaby).');
    if (!body.titulo || !body.resumen) throw new Error('El informe necesita título y resumen.');
    const est = ['ok', 'alerta', 'error'].indexOf(body.estado) >= 0 ? body.estado : 'ok';
    const id = Utilities.getUuid().slice(0, 8);
    const corta = (t, n) => String(t || '').slice(0, n);
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      h.appendRow([id, new Date().toISOString(), a, corta(body.titulo, 200), corta(body.resumen, 2000), corta(body.detalle, 45000), est, body.datos ? corta(JSON.stringify(body.datos), 45000) : '', false, '', '', '', '']);
      // Un informe nuevo del agente cumple las solicitudes que tenía pendientes
      const hs = hojaAg_('Solicitudes', COLS_SOLICITUDES);
      filasAg_(hs, COLS_SOLICITUDES.length).forEach((r, i) => { if (String(r[2]) === a && (r[4] === 'pendiente' || r[4] === 'tomada')) hs.getRange(i + 2, 5).setValue('hecha'); });
    } finally { lock.releaseLock(); }
    return { id };
  }
  // Botón «Solicitar informe»: Luis lo hace al instante; Paula, José y Gaby quedan en cola y los despierta la tarea «Despachador»
  if (body.accion === 'agentes_solicitar') {
    const a = String(body.agente || '').toLowerCase();
    if (AGENTES.indexOf(a) < 0) throw new Error('Agente desconocido: ' + a);
    if (a === 'luis') return agentes_({ accion: 'agentes_luis_ya' });
    const pend = solicitudesPend_()[a];
    if (pend) return { en_cola: true, solicitud: pend };
    const id = Utilities.getUuid().slice(0, 8);
    hojaAg_('Solicitudes', COLS_SOLICITUDES).appendRow([id, new Date().toISOString(), a, String(body.quien || 'Socios').slice(0, 60), 'pendiente', '']);
    return { en_cola: true, solicitud: { id, estado: 'pendiente' } };
  }
  // Retroalimentación: marcar revisado y dejarle observaciones al agente (las lee en su próxima tarea)
  if (body.accion === 'agentes_feedback') {
    const filas = filasAg_(h, 1);
    const i = filas.findIndex((r) => String(r[0]) === String(body.id));
    if (i < 0) throw new Error('No encontré ese informe.');
    const f = i + 2;
    if (body.revisado !== undefined) h.getRange(f, 9).setValue(!!body.revisado);
    if (body.feedback !== undefined) {
      h.getRange(f, 10, 1, 4).setValues([[String(body.feedback || '').slice(0, 5000), String(body.quien || 'Socios').slice(0, 60), new Date().toISOString(), '']]);
      if (String(body.feedback || '').trim()) h.getRange(f, 9).setValue(true);
    }
    return { ok: true };
  }
  // Memoria del agente: lo que aprendió + observaciones de los socios que aún no había leído (quedan marcadas como vistas)
  if (body.accion === 'agentes_memoria') {
    const a = String(body.agente || '').toLowerCase();
    const mem = filasAg_(hojaAg_('MemoriaAgentes', COLS_MEMORIA), 3).filter((r) => String(r[1]) === a).map((r) => ({ fecha: isoAg_(r[0]), texto: String(r[2]) }));
    const filas = filasAg_(h, COLS_AGENTES.length);
    const nuevas = [], todas = [];
    filas.forEach((r, i) => {
      if (String(r[2]) !== a || !String(r[9] || '').trim()) return;
      const fb = { informe_id: String(r[0]), informe_fecha: isoAg_(r[1]), titulo: String(r[3]), feedback: String(r[9]), por: String(r[10]), fecha: isoAg_(r[11]) };
      todas.push(fb);
      if (!r[12]) { nuevas.push(fb); h.getRange(i + 2, 13).setValue(new Date().toISOString()); }
    });
    return { agente: a, aprendizajes: mem.slice(-80), feedback_nuevo: nuevas, feedback_reciente: todas.slice(-15) };
  }
  if (body.accion === 'agentes_memoria_guardar') {
    const a = String(body.agente || '').toLowerCase();
    if (AGENTES.indexOf(a) < 0) throw new Error('Agente desconocido: ' + a);
    const t = String(body.texto || '').trim();
    if (!t) throw new Error('No hay nada que guardar.');
    hojaAg_('MemoriaAgentes', COLS_MEMORIA).appendRow([new Date().toISOString(), a, t.slice(0, 3000)]);
    return { guardado: true };
  }
  // Cola de solicitudes para el despachador
  if (body.accion === 'agentes_solicitudes') {
    const hs = hojaAg_('Solicitudes', COLS_SOLICITUDES);
    return { pendientes: filasAg_(hs, COLS_SOLICITUDES.length).filter((r) => r[4] === 'pendiente').map((r) => ({ id: String(r[0]), fecha: isoAg_(r[1]), agente: String(r[2]), pedido_por: String(r[3]) })) };
  }
  if (body.accion === 'agentes_solicitud_tomar') {
    const hs = hojaAg_('Solicitudes', COLS_SOLICITUDES);
    const i = filasAg_(hs, 1).findIndex((r) => String(r[0]) === String(body.id));
    if (i < 0) throw new Error('No encontré esa solicitud.');
    hs.getRange(i + 2, 5, 1, 2).setValues([['tomada', new Date().toISOString()]]);
    return { tomada: true };
  }
  // Botón «Solicitar reporte» de la app: Luis hace el reporte de hoy en este momento
  if (body.accion === 'agentes_luis_ya') {
    const inf = informeLuis_();
    return agentes_(Object.assign({ accion: 'agentes_informe', agente: 'luis' }, inf));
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
    if (['agentes_leer', 'agentes_informe', 'agentes_memoria', 'agentes_memoria_guardar', 'agentes_solicitudes', 'agentes_solicitud_tomar'].indexOf(acc) >= 0) return agentes_(body);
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
// Hora de la venta (HH:MM:SS) si la fecha del Excel la trae
const agHora_ = (s) => { const m = String(s || '').match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] + ':' + (m[3] || '00') : ''; };
const agSeg_ = (v) => { if (!v.hora) return null; const p = v.hora.split(':').map(Number); return Date.parse(v.fecha + 'T00:00:00Z') / 1000 + p[0] * 3600 + p[1] * 60 + p[2]; };

// Repetida = mismo número, mismo nombre y a no más de 1 minuto de otra venta (el anuncio puede ser el mismo o no).
// Marca la segunda (y siguientes) con repetida: true y repetida_de: hora de la primera.
function marcarRepetidas_(ventas) {
  const grupos = {};
  ventas.forEach((v) => { if (v._num && v._nom) (grupos[v._num + '|' + v._nom] = grupos[v._num + '|' + v._nom] || []).push(v); });
  Object.keys(grupos).forEach((k) => {
    const l = grupos[k].filter((v) => agSeg_(v) !== null).sort((a, b) => agSeg_(a) - agSeg_(b));
    for (let i = 1; i < l.length; i++) {
      if (agSeg_(l[i]) - agSeg_(l[i - 1]) <= 60) { l[i].repetida = true; l[i].repetida_de = l[i - 1].hora; l[i - 1].repetida_base = true; }
    }
  });
}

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
  const todas = ventas_(productos)
    .map((v) => ({ fecha: agFecha_(v.fecha), hora: agHora_(v.fecha), producto: v.producto, pais: v.pais, moneda: v.moneda, valor: agValor_(v.valor), hoja: v.hoja, ad_id: v.ad_id || '', order: !v.ad_id, cliente: clienteCod_(v.numero), _num: String(v.numero || '').replace(/\D/g, ''), _nom: String(v.nombre || '').trim().toLowerCase() }))
    .filter((v) => v.fecha && v.fecha >= desde && v.fecha <= hasta && (!producto || String(v.producto).toLowerCase().indexOf(String(producto).toLowerCase()) >= 0));
  marcarRepetidas_(todas);
  const filas = todas.map((v) => { delete v._num; delete v._nom; return v; });
  const tu = tasaUnicaMcp_(hasta, tasas);
  return { desde, hasta, n: filas.length, ventas: filas.slice(0, 3000), tasas: tu.tasas, tasas_con_colchon: true, tasa_unica: tu.unica, aviso: filas.length > 3000 ? 'Hay más de 3000 ventas: pide un rango más corto.' : '' };
}

// La misma tasa que usa el dashboard (Contabilidad): para cada moneda, la puesta a mano en Tasas_cierre para el
// periodo de cierre (mes desde dic 2026, quincena antes) o, si no hay, la de la pestaña Tasas al cierre (o a hoy)
// rebajada con el «Colchón tasa» de Config (2 % por defecto). También devuelve la pestaña Tasas ya rebajada
// (encabezado + últimos 60 días) para que los agentes nunca usen la tasa sin el descuento.
function tasaUnicaMcp_(fecha, tasas) {
  const libro = SpreadsheetApp.openById(HOJA_ID);
  const num = (x) => { const s = String(x === undefined || x === null ? '' : x).trim(); if (!s) return null; const n = Number(s.indexOf(',') >= 0 ? s.replace(/\./g, '').replace(',', '.') : s); return isFinite(n) ? n : null; };
  const conf = (() => { const h = libro.getSheetByName('Config'); return h ? h.getDataRange().getDisplayValues() : []; })();
  const fc = conf.find((r) => /colch/i.test(String(r[0] || '')));
  const colchon = fc && num(fc[1]) !== null ? Math.min(50, Math.max(0, num(fc[1]))) : 2;
  const k = 1 - colchon / 100;
  const hoy = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd');
  fecha = fecha || hoy;
  const m = fecha.slice(0, 7), fin = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate();
  const q = m >= '2026-12' ? { periodo: m + '-M', hasta: m + '-' + ('0' + fin).slice(-2) }
    : Number(fecha.slice(8, 10)) <= 15 ? { periodo: m + '-Q1', hasta: m + '-15' } : { periodo: m + '-Q2', hasta: m + '-' + ('0' + fin).slice(-2) };
  const corte = q.hasta < hoy ? q.hasta : hoy;
  const enc = tasas[0] || [];
  const ajust = tasas.slice(1).filter((r) => r[0]).map((r) => r.map((v, i) => { if (i === 0) return v; const n = num(v); return n === null ? v : String(Math.round(n * k * 1000000) / 1000000).replace('.', ','); }));
  const tc = (() => { const h = libro.getSheetByName('Tasas_cierre'); return h ? h.getDataRange().getDisplayValues().slice(1) : []; })();
  const paisDe = {}; Object.keys(PAIS_PESTANA).forEach((c) => { paisDe[PAIS_PESTANA[c][1]] = PAIS_PESTANA[c][0]; });
  const monedas = {};
  enc.slice(1).forEach((mon, i) => {
    mon = String(mon || '').trim(); if (!/^[A-Z]{3}$/.test(mon)) return;
    const pais = paisDe[mon] || '';
    const man = tc.find((r) => String(r[0]).trim() === q.periodo && String(r[1]).trim() === pais && num(r[3]));
    if (man) { monedas[mon] = { pais, tasa: num(man[3]), fuente: 'puesta a mano en Contabilidad' }; return; }
    const fila = ajust.filter((r) => String(r[0]).slice(0, 10) <= corte && num(r[i + 1])).pop();
    if (fila) monedas[mon] = { pais, tasa: num(fila[i + 1]), fuente: 'automática del ' + String(fila[0]).slice(0, 10) + ' − ' + colchon + ' %' };
  });
  return { tasas: [enc].concat(ajust.slice(-60)), unica: { periodo: q.periodo, colchon_pct: colchon, monedas, nota: 'COP por 1 unidad de cada moneda. Es la misma tasa del dashboard (Contabilidad); úsala para pasar ventas a pesos.' } };
}

// Código corto del comprador (no es el teléfono): sirve para ver si la misma persona compró dos veces
function clienteCod_(numero) {
  const d = String(numero || '').replace(/\D/g, '');
  if (d.length < 7) return '';
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, d).slice(0, 4).map((b) => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}

// ---------------------------------------------------------------- Reporte de Luis a pedido

const luisMiles_ = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const luisPct_ = (a, b) => (b ? String(Math.round((a / b) * 1000) / 10).replace('.', ',') : '0') + '%';
const luisCorto_ = (p) => { p = String(p || '').toLowerCase(); return p.indexOf('devo') >= 0 ? 'devo' : p.indexOf('hilo') >= 0 ? 'hilo' : p.indexOf('arte') >= 0 ? 'arte' : p; };

// Ventas de HOY hasta este momento (hora de Colombia): principal vs ORDER, por producto y país, y compras repetidas.
// Solo cuenta lo que está en el Excel; no inventa ni estima nada.
function informeLuis_() {
  const ahora = new Date();
  const hoy = Utilities.formatDate(ahora, 'America/Bogota', 'yyyy-MM-dd');
  const hora = Utilities.formatDate(ahora, 'America/Bogota', 'HH:mm');
  const r = ventasMcp_(hoy, hoy);
  const v = r.ventas || [];
  const n = v.length, nOrd = v.filter((x) => x.order).length, nPri = n - nOrd;
  const prod = { arte: 0, devo: 0, hilo: 0 };
  v.forEach((x) => { const k = luisCorto_(x.producto); prod[k] = (prod[k] || 0) + 1; });

  const g = {};
  v.forEach((x) => {
    const k = x.producto + '|' + x.pais + '|' + x.moneda;
    const t = (g[k] = g[k] || { producto: x.producto, pais: x.pais, moneda: x.moneda, n: 0, pri: 0, ord: 0, monto: 0, mOrd: 0 });
    t.n++; t.monto += x.valor || 0; if (x.order) { t.ord++; t.mOrd += x.valor || 0; } else t.pri++;
  });
  const filas = Object.keys(g).map((k) => g[k]).sort((a, b) => b.n - a.n);

  // Repetidas: mismo número, mismo nombre y a no más de 1 minuto (marcadas en ventasMcp_)
  const repetidas = v.filter((x) => x.repetida);

  const L = [];
  L.push('# Ventas de hoy (' + hoy + ') hasta las ' + hora);
  L.push('Reporte pedido desde la app. Montos en la moneda local de cada país.');
  L.push('');
  L.push('| Tipo | Ventas | % del total |');
  L.push('|---|---|---|');
  L.push('| Producto principal | ' + nPri + ' | ' + luisPct_(nPri, n) + ' |');
  L.push('| ORDER (sin anuncio) | ' + nOrd + ' | ' + luisPct_(nOrd, n) + ' |');
  L.push('| **Total** | **' + n + '** | 100% |');
  L.push('');
  L.push('## Por producto y país');
  if (!filas.length) L.push('Todavía no hay ventas registradas hoy en el Excel.');
  else {
    L.push('| Producto | País | Ventas | Principal | ORDER | Monto |');
    L.push('|---|---|---|---|---|---|');
    filas.forEach((t) => L.push('| ' + t.producto + ' | ' + t.pais + ' | ' + t.n + ' | ' + t.pri + ' | ' + t.ord + ' | ' + luisMiles_(t.monto) + ' ' + t.moneda + ' |'));
  }
  L.push('');
  L.push('## Ventas repetidas');
  L.push('Repetida = mismo número, mismo nombre y a no más de 1 minuto de diferencia.');
  if (!repetidas.length) L.push('No hay ventas repetidas hoy.');
  else repetidas.forEach((x) => L.push('- Cliente ' + x.cliente + ' · ' + x.producto + ' · ' + x.pais + ' · ' + luisMiles_(x.valor) + ' ' + x.moneda + ' a las ' + x.hora + ' (otra venta igual a las ' + x.repetida_de + '). Revisa si es un registro doble.'));
  if (nOrd) {
    L.push('');
    L.push('## Ventas ORDER de hoy');
    v.filter((x) => x.order).forEach((x) => L.push('- ' + x.producto + ' · ' + x.pais + ' · ' + luisMiles_(x.valor) + ' ' + x.moneda));
  }
  L.push('');
  L.push('_La comparación con el día anterior va en el cierre de las 9 p. m._');

  const resumen = n
    ? 'Hoy hasta las ' + hora + ': **' + n + ' ventas** · principal ' + nPri + ' (' + luisPct_(nPri, n) + ') · ORDER ' + nOrd + ' (' + luisPct_(nOrd, n) + ').\n'
      + 'Arte ' + prod.arte + ' · Devo ' + prod.devo + ' · Hilo ' + prod.hilo + '.'
      + (repetidas.length ? '\nOjo: ' + repetidas.length + (repetidas.length === 1 ? ' venta parece repetida' : ' ventas parecen repetidas') + ' (mismo número y nombre en menos de 1 minuto).' : '')
    : 'Hoy hasta las ' + hora + ' todavía no hay ventas registradas en el Excel.';
  return {
    titulo: 'A pedido · hoy hasta las ' + hora + ': ' + n + ' ventas',
    resumen,
    detalle: L.join('\n'),
    estado: repetidas.length ? 'alerta' : 'ok',
    datos: { fecha: hoy, hora, tipo: 'pedido', total_ventas: n, principal: nPri, order: nOrd, por_producto: prod },
  };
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
