/**
 * IdeaLab servidor · Correcciones de la auditoría (16 dic 2026).
 *
 * 1) Binance: registra cada noche el precio de 1 USDT en bolívares (Binance P2P, vía criptoya)
 *    en la pestaña Binance. Dejó de registrarse el 5 dic 2026 y desde entonces la tasa de
 *    Venezuela salía de la tasa oficial (más alta) en vez de Binance.
 * 2) Meta_diario: cada mañana rehace los últimos 3 días cerrados con el gasto final de Meta,
 *    porque el registro de las 00:45 se hace antes de que Meta cierre el día y queda corto.
 *
 * Para dejarlo andando: guardar y ejecutar UNA vez idcInstalarDisparadores() desde el editor.
 * No usa claves nuevas: usa META_TOKEN de Propiedades del script, HOJA_ID y CUENTAS de Código.gs.
 */

function idcInstalarDisparadores() {
  const mios = ['idcRegistrarBinance', 'idcRehacerMetaDiario'];
  ScriptApp.getProjectTriggers().forEach((t) => { if (mios.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('idcRegistrarBinance').timeBased().everyDays(1).atHour(20).nearMinute(50).inTimezone('America/Bogota').create();
  ScriptApp.newTrigger('idcRehacerMetaDiario').timeBased().everyDays(1).atHour(9).inTimezone('America/Bogota').create();
  const b = idcRegistrarBinance();
  Logger.log('Disparadores listos. Binance hoy: ' + b);
  return b;
}

// ---------------------------------------------------------------- 1) Binance

function idcRegistrarBinance() {
  const fuente = 'criptoya.com/api/binancep2p/USDT/VES/1';
  const r = UrlFetchApp.fetch('https://' + fuente, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Binance (criptoya) respondió ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
  let j = null;
  try { j = JSON.parse(r.getContentText()); } catch (e) { throw new Error('Binance (criptoya) no mandó JSON: ' + r.getContentText().slice(0, 200)); }
  const precio = idcPrecioUsdt_(j);
  if (!(precio > 50 && precio < 10000000)) throw new Error('Precio de Binance no válido: ' + r.getContentText().slice(0, 300));
  const tz = 'America/Bogota', ahora = new Date();
  const fecha = Utilities.formatDate(ahora, tz, 'yyyy-MM-dd');
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const h = SpreadsheetApp.openById(HOJA_ID).getSheetByName('Binance');
    if (!h) throw new Error('No existe la pestaña Binance.');
    const n = h.getLastRow();
    const fechas = n > 1 ? h.getRange(2, 1, n - 1, 1).getDisplayValues().map((x) => String(x[0]).slice(0, 10)) : [];
    const i = fechas.lastIndexOf(fecha);
    const fila = [fecha, Math.round(precio * 1000) / 1000, Utilities.formatDate(ahora, tz, 'yyyy-MM-dd HH:mm') + ' (Bogotá) · ' + fuente];
    const destino = i >= 0 ? i + 2 : n + 1;
    h.getRange(destino, 1, 1, 3).setValues([fila]);
  } finally { lock.releaseLock(); }
  return precio;
}

// Precio de compra de 1 USDT en Bs. criptoya responde { ask, totalAsk, bid, totalBid, time };
// por si algún día manda la lista cruda de Binance ({ data: [ { adv: { price } } ] }), se usa la mediana de los 5 primeros.
function idcPrecioUsdt_(j) {
  const n = (x) => Number(String(x === undefined || x === null ? '' : x).replace(',', '.'));
  if (!j) return null;
  if (n(j.ask) > 0) return n(j.ask);
  if (n(j.totalAsk) > 0) return n(j.totalAsk);
  const d = Array.isArray(j.data) ? j.data : (j.data && Array.isArray(j.data.data) ? j.data.data : null);
  if (d && d.length) {
    const p = d.slice(0, 5).map((a) => n(a && a.adv ? a.adv.price : a && a.price)).filter((x) => x > 0).sort((a, b) => a - b);
    if (p.length) return p[Math.floor(p.length / 2)];
  }
  return null;
}

// ---------------------------------------------------------------- 2) Meta_diario

// Rehace los últimos `dias` días cerrados (por defecto 3: anteayer, ayer y el anterior) con el gasto que Meta da ahora.
// Un día solo se cambia si Meta respondió completo y la suma por anuncio cuadra con el total de la cuenta;
// si no, ese día se deja como estaba y queda anotado en el registro de ejecuciones.
function idcRehacerMetaDiario(dias) {
  dias = Math.min(10, Math.max(1, Number(dias) || 3));
  const tz = 'America/Bogota';
  const hoy = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const antes = (k) => { const t = new Date(hoy + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - k); return t.toISOString().slice(0, 10); };
  const desde = antes(dias), hasta = antes(1);

  const r = metaAnunciosRango_(desde, hasta, true);
  if (r.avisos.length) throw new Error('Meta no respondió completo; no se cambió nada: ' + r.avisos.join(' | '));
  const otra = r.filas.find((f) => f.moneda !== 'COP');
  if (otra) throw new Error('La cuenta ' + otra.cuenta + ' no está en COP; no se cambió nada.');

  // Total por cuenta y día, para comprobar que no falte el gasto de un anuncio borrado
  AVISOS.length = 0;
  const tot = metaLote_({ t: { ruta: (id) => 'act_' + id + '/insights', params: { level: 'account', time_increment: 1, fields: 'spend', time_range: JSON.stringify({ since: desde, until: hasta }), limit: 100 } } });
  if (AVISOS.length) throw new Error('Meta no respondió completo (totales); no se cambió nada: ' + AVISOS.join(' | '));
  const total = {};
  tot.t.forEach(({ id, datos }) => datos.forEach((d) => { total[d.date_start + '|' + id] = Number(d.spend || 0); }));
  const suma = {};
  r.filas.forEach((f) => { const k = f.fecha + '|' + f.cuenta_id; suma[k] = (suma[k] || 0) + f.gasto; });
  const fechasOk = [], fechasNo = [];
  for (let k = dias; k >= 1; k--) {
    const f = antes(k);
    const malas = CUENTAS.filter(([id]) => Math.abs((suma[f + '|' + id] || 0) - (total[f + '|' + id] || 0)) > 1);
    (malas.length ? fechasNo : fechasOk).push(f);
  }
  if (!fechasOk.length) { Logger.log('Ningún día cuadra con el total de la cuenta; no se cambió nada: ' + fechasNo.join(', ')); return { cambiados: [], sin_cambiar: fechasNo }; }

  const registrado = 'corregido con Meta ' + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm') + ' Bogotá';
  const nuevas = r.filas.filter((f) => fechasOk.indexOf(f.fecha) >= 0 && (f.gasto > 0 || f.conversaciones > 0 || f.impresiones > 0))
    .sort((a, b) => (a.fecha + a.cuenta_id + a.ad_id < b.fecha + b.cuenta_id + b.ad_id ? -1 : 1))
    .map((f) => [f.fecha, String(f.cuenta_id), f.cuenta, String(f.campana_id), f.campana, String(f.conjunto_id), f.conjunto, String(f.ad_id), f.anuncio,
      Math.round(f.gasto), f.conversaciones, f.impresiones, f.frecuencia === null ? '' : f.frecuencia, registrado]);

  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const h = SpreadsheetApp.openById(HOJA_ID).getSheetByName('Meta_diario');
    if (!h) throw new Error('No existe la pestaña Meta_diario.');
    // Borra las filas de esos días (de abajo hacia arriba, en bloques seguidos) y escribe las nuevas al final
    const n = h.getLastRow();
    const fechas = n > 1 ? h.getRange(2, 1, n - 1, 1).getDisplayValues().map((x) => String(x[0]).slice(0, 10)) : [];
    let fin = -1;
    for (let i = fechas.length - 1; i >= -1; i--) {
      const borrar = i >= 0 && fechasOk.indexOf(fechas[i]) >= 0;
      if (borrar && fin < 0) fin = i;
      if (!borrar && fin >= 0) { h.deleteRows(i + 3, fin - i); fin = -1; }
    }
    if (nuevas.length) {
      const ini = h.getLastRow() + 1;
      h.getRange(ini, 2, nuevas.length, 8).setNumberFormat('@'); // ids como texto, sin perder dígitos
      h.getRange(ini, 1, nuevas.length, 14).setValues(nuevas);
    }
  } finally { lock.releaseLock(); }
  Logger.log('Meta_diario rehecho: ' + fechasOk.join(', ') + (fechasNo.length ? ' · sin cambiar (no cuadra con la cuenta): ' + fechasNo.join(', ') : ''));
  return { cambiados: fechasOk, sin_cambiar: fechasNo, filas: nuevas.length };
}
