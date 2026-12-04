/**
 * IdeaLab · ANÁLISIS: los mensajes de los agentes en el dashboard
 *
 * Los agentes dejan sus mensajes en la pestaña «Analisis» de la hoja del dashboard
 * (Tasas de cambio a COP). La app los muestra en la vista Análisis, en tres áreas:
 *   Excel · Luis   → revisa cada hora el archivo de ventas VEN 2026 (corre aquí, en Apps Script).
 *   Vexxa · Paula  → agente de Claude programado (escribe en la pestaña con el conector de Google Sheets).
 *   Espi  · José   → agente de Claude programado: espía productos nuevos en la Biblioteca de anuncios de Meta.
 *
 * Pestaña Analisis (la crea sola):   Fecha | Área | Agente | Estado | Mensaje | Detalle
 *   Estado: ok (todo bien), alerta (encontró algo), info (dato o hallazgo).
 * Pestaña Analisis_memoria (la crea sola, la usa Luis para recordar lo que ya avisó):
 *   Clave | Agente | Primera vez | Última vez | Texto
 *
 * CÓMO INSTALARLO (una sola vez)
 *  1. En el proyecto de Apps Script del servidor: + → Secuencia de comandos → nómbrala «Analisis» y pega este archivo.
 *  2. En tu doPost, justo DESPUÉS de la línea   validarClave_(body.clave);   agrega:
 *
 *        if (String(body.accion || '').indexOf('analisis_') === 0) return analisis_(body);
 *
 *  3. Arriba, en la lista de funciones, elige «instalarLuis» y pulsa Ejecutar (acepta los permisos).
 *     Eso crea las pestañas, hace la primera revisión y deja a Luis revisando cada hora.
 *  4. Implementar → Gestionar implementaciones → lápiz → Versión: Nueva versión → Implementar.
 */

var ANALISIS_HOJA = '1f0jljK5Pxt908HcQuAO9xorqN9XaVH2PdlkIBLIKLvw';   // dashboard (Tasas de cambio a COP)
var ANALISIS_VENTAS = '1LV6ubaW7XlUn79u7Zu6uD4DjVOiI-IymxKAWokwBNjY'; // VEN 2026
var ANALISIS_COLS = ['Fecha', 'Área', 'Agente', 'Estado', 'Mensaje', 'Detalle'];
var ANALISIS_MAX_FILAS = 3000; // se borran los mensajes más viejos al pasar de aquí

// ---------------------------------------------------------------- Entrada desde la app

function analisis_(body) {
  if (body.accion === 'analisis_leer') {
    var h = analisisHoja_();
    var ult = h.getLastRow();
    var n = Math.min(Math.max(Number(body.limite) || 400, 1), 1500);
    var filas = ult < 2 ? [] : h.getRange(Math.max(2, ult - n + 1), 1, Math.min(n, ult - 1), ANALISIS_COLS.length).getDisplayValues();
    var mensajes = filas.filter(function (r) { return r[4]; }).map(function (r) {
      return { fecha: r[0], area: r[1], agente: r[2], estado: String(r[3] || 'info').toLowerCase(), mensaje: r[4], detalle: r[5] };
    }).reverse();
    return { mensajes: mensajes, pendientes_luis: analisisMemoria_('Luis').length };
  }
  if (body.accion === 'analisis_luis_ahora') { var r = luisRevisar(); return { revision: r }; }
  throw new Error('Acción desconocida: ' + body.accion);
}

// ---------------------------------------------------------------- Pestañas

function analisisHoja_() {
  var libro = SpreadsheetApp.openById(ANALISIS_HOJA);
  var h = libro.getSheetByName('Analisis');
  if (!h) {
    h = libro.insertSheet('Analisis');
    h.getRange(1, 1, 1, ANALISIS_COLS.length).setValues([ANALISIS_COLS]).setFontWeight('bold');
    h.setFrozenRows(1);
    h.setColumnWidth(5, 520); h.setColumnWidth(6, 520);
  }
  return h;
}

function analisisHojaMemoria_() {
  var libro = SpreadsheetApp.openById(ANALISIS_HOJA);
  var h = libro.getSheetByName('Analisis_memoria');
  if (!h) {
    h = libro.insertSheet('Analisis_memoria');
    h.getRange(1, 1, 1, 5).setValues([['Clave', 'Agente', 'Primera vez', 'Última vez', 'Texto']]).setFontWeight('bold');
    h.setFrozenRows(1);
  }
  return h;
}

/** Escribe un mensaje en la pestaña Analisis. Lo pueden usar otros scripts. */
function analisisEscribir(area, agente, estado, mensaje, detalle) {
  var h = analisisHoja_();
  var ahora = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd HH:mm');
  h.appendRow([ahora, area, agente, estado, mensaje, detalle || '']);
  var sobran = h.getLastRow() - 1 - ANALISIS_MAX_FILAS;
  if (sobran > 0) h.deleteRows(2, sobran);
}

function analisisMemoria_(agente) {
  var h = analisisHojaMemoria_();
  var ult = h.getLastRow();
  if (ult < 2) return [];
  return h.getRange(2, 1, ult - 1, 5).getDisplayValues().filter(function (r) { return r[1] === agente; });
}

function analisisGuardarMemoria_(agente, filas) {
  var h = analisisHojaMemoria_();
  var ult = h.getLastRow();
  var otros = ult < 2 ? [] : h.getRange(2, 1, ult - 1, 5).getDisplayValues().filter(function (r) { return r[1] !== agente; });
  var todas = otros.concat(filas);
  if (ult > 1) h.getRange(2, 1, ult - 1, 5).clearContent();
  if (todas.length) h.getRange(2, 1, todas.length, 5).setValues(todas);
}

// ---------------------------------------------------------------- LUIS · revisión del Excel de ventas

/** Ejecútala UNA vez: crea las pestañas, hace la primera revisión y programa a Luis cada hora. */
function instalarLuis() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'luisRevisar') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('luisRevisar').timeBased().everyHours(1).create();
  analisisHoja_(); analisisHojaMemoria_();
  var r = luisRevisar();
  Logger.log('Luis quedó revisando cada hora. Primera revisión: ' + JSON.stringify(r));
}

/** Quita la revisión automática de Luis. */
function desinstalarLuis() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'luisRevisar') ScriptApp.deleteTrigger(t); });
}

function luisHora_(d) {
  var h = Number(Utilities.formatDate(d, 'America/Bogota', 'H')), m = Utilities.formatDate(d, 'America/Bogota', 'mm');
  return ((h % 12) || 12) + ':' + m + (h < 12 ? ' a. m.' : ' p. m.');
}

function luisEsFecha_(s) {
  s = String(s || '').trim();
  var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/) || s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  var y, mo, d;
  if (m[1].length === 4) { y = +m[1]; mo = +m[2]; d = +m[3]; } else { d = +m[1]; mo = +m[2]; y = +m[3]; }
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
}

/** La revisión: lee cada pestaña de ventas (las que están en Productos) y busca lo que daña las métricas. */
function luisRevisar() {
  var ahora = new Date();
  var hoy = Utilities.formatDate(ahora, 'America/Bogota', 'yyyy-MM-dd');
  var hora = luisHora_(ahora);
  var problemas = {}; // clave → texto
  var add = function (clave, texto) { problemas[clave] = texto; };

  var libroD = SpreadsheetApp.openById(ANALISIS_HOJA);
  var prod = libroD.getSheetByName('Productos').getDataRange().getDisplayValues().slice(1);
  var vistas = {};
  var hojasVentas = [];
  prod.forEach(function (p) { var n = String(p[3] || '').trim(); if (n && !vistas[n]) { vistas[n] = 1; hojasVentas.push(n); } });

  var libroV = SpreadsheetApp.openById(ANALISIS_VENTAS);
  var revisadas = 0, filasRev = 0;
  hojasVentas.forEach(function (nombre) {
    var h = libroV.getSheetByName(nombre);
    if (!h) { add(nombre + '|nohoja', nombre + ': la pestaña está en Productos pero no existe en VEN 2026 (sus ventas no se cuentan).'); return; }
    revisadas++;
    var ult = h.getLastRow();
    if (ult < 2) return;
    var v = h.getRange(2, 1, ult - 1, 7).getDisplayValues(); // A..G
    var grupos = {};
    v.forEach(function (r, i) {
      var fila = i + 2;
      var nom = String(r[1]).trim(), fe = String(r[2]).trim(), num = String(r[3]).replace(/\D/g, ''), pago = String(r[4]).trim(), ad = String(r[6]).trim();
      if (!nom && !fe && !num && !pago && !ad) return; // vacía
      var fecha = luisEsFecha_(fe);
      var tienePago = /\d/.test(pago);
      // separadores escritos a mano («NUEVA TEMPORADA», «YA ME ENVIARON…»): sin fecha, sin número y sin valor
      if (!fecha && !num && !tienePago) return;
      filasRev++;
      var quien = (nom || 'sin nombre') + (num ? ' (' + num + ')' : '');
      var base = nombre + ' fila ' + fila + ' · ' + quien + ': ';
      var k = nombre + '|' + (num || nom) + '|' + fe + '|';
      if (!fe) add(k + 'sinfecha', base + 'le falta la fecha (la venta no se suma en ningún día).');
      else if (!fecha) add(k + 'fecharara', base + 'la fecha «' + fe + '» no se entiende (debe ser día/mes/año).');
      else if (fecha > hoy) add(k + 'futuro', base + 'la fecha ' + fe + ' es posterior a hoy.');
      else if (fecha < '2025-01-01') add(k + 'vieja', base + 'la fecha ' + fe + ' parece mal escrita (año muy viejo).');
      if (!tienePago) add(k + 'sinpago', base + 'le falta el valor en PAGO DEPURADO.');
      if (!ad) add(k + 'sinad', base + 'le falta el ID del anuncio (AD ID): no se puede saber qué anuncio vendió.');
      else if (!/^\d{6,}$/.test(ad.replace(/\s/g, ''))) add(k + 'adraro', base + 'el AD ID «' + ad + '» no es un número de anuncio válido.');
      if (!num) add(k + 'sinnum', base + 'le falta el número de WhatsApp.');
      if (num && fecha && tienePago) {
        var g = num + '|' + fecha + '|' + pago.replace(/\s/g, '');
        (grupos[g] = grupos[g] || []).push({ fila: fila, fe: fe, nom: nom });
      }
    });
    Object.keys(grupos).forEach(function (g) {
      var l = grupos[g]; if (l.length < 2) return;
      var p = g.split('|');
      var misma = l.every(function (x) { return x.fe === l[0].fe; });
      add(nombre + '|dup|' + g, nombre + ' filas ' + l.map(function (x) { return x.fila; }).join(' y ') + ' · ' + (l[0].nom || 'sin nombre') + ': venta al parecer repetida — mismo número ' + p[0] + ', mismo valor ' + p[2] + ' y mismo día ' + p[1] + (misma ? ', a la misma hora exacta' : '') + '. Si fueron dos compras distintas, ignóralo.');
    });
  });

  // memoria: qué ya había avisado, qué es nuevo y qué se corrigió
  var antes = {};
  analisisMemoria_('Luis').forEach(function (r) { antes[r[0]] = r; });
  var sello = Utilities.formatDate(ahora, 'America/Bogota', 'yyyy-MM-dd HH:mm');
  var nuevos = [], siguen = [], memoria = [];
  Object.keys(problemas).forEach(function (k) {
    if (antes[k]) { siguen.push(problemas[k]); memoria.push([k, 'Luis', antes[k][2], sello, problemas[k]]); }
    else { nuevos.push(problemas[k]); memoria.push([k, 'Luis', sello, sello, problemas[k]]); }
  });
  var corregidos = Object.keys(antes).filter(function (k) { return !problemas[k]; }).length;
  var primera = Object.keys(antes).length === 0 && !luisYaReviso_();
  analisisGuardarMemoria_('Luis', memoria);

  var detalle = [];
  var msg;
  if (!nuevos.length && !siguen.length) {
    msg = 'Revisión ' + hora + ': no genera reportes negativos. Revisé ' + revisadas + ' pestañas (' + filasRev + ' ventas) y todo está completo.' + (corregidos ? ' Ya se corrigieron ' + corregidos + ' problema(s) que había avisado.' : '');
  } else if (!nuevos.length) {
    msg = 'Revisión ' + hora + ': sin problemas nuevos.' + (corregidos ? ' Se corrigieron ' + corregidos + '.' : '') + ' Siguen pendientes ' + siguen.length + ' que ya había avisado.';
    detalle = ['Pendientes:'].concat(siguen.slice(0, 200).map(function (t) { return '· ' + t; }));
  } else {
    msg = 'Revisión ' + hora + ': ' + (primera ? 'primera revisión completa, encontré ' + nuevos.length + ' problema(s). ' : 'encontré ' + nuevos.length + ' problema(s) nuevo(s). ') + nuevos.slice(0, 3).join(' ') + (nuevos.length > 3 ? ' (y ' + (nuevos.length - 3) + ' más en el detalle)' : '') + (siguen.length ? ' · Siguen pendientes ' + siguen.length + ' de antes.' : '') + (corregidos ? ' · Se corrigieron ' + corregidos + '.' : '');
    detalle = ['Nuevos:'].concat(nuevos.slice(0, 200).map(function (t) { return '· ' + t; }));
    if (siguen.length) detalle = detalle.concat(['', 'Siguen pendientes:'], siguen.slice(0, 200).map(function (t) { return '· ' + t; }));
  }
  var estado = nuevos.length ? 'alerta' : siguen.length ? 'info' : 'ok';
  analisisEscribir('Excel', 'Luis', estado, msg, detalle.join('\n').slice(0, 45000));
  return { estado: estado, nuevos: nuevos.length, pendientes: siguen.length, corregidos: corregidos, pestanas: revisadas, ventas: filasRev };
}

function luisYaReviso_() {
  var h = analisisHoja_(); var ult = h.getLastRow();
  if (ult < 2) return false;
  return h.getRange(2, 3, ult - 1, 1).getDisplayValues().some(function (r) { return r[0] === 'Luis'; });
}
