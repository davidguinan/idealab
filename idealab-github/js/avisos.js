// ---------- Barra de avisos (todas las secciones), panel «Te toca hoy» y calidad de los datos ----------
// Junta lo que ya calcula la app: reglas de campañas, facturas, tareas, números y avisos de datos. No cambia nada por su cuenta.
(() => {
  const $ = (id) => document.getElementById(id);
  const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  const hora = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', hour12: false }).format(new Date())) % 24;
  const mas = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fecha = (f) => Number(f.slice(8, 10)) + ' ' + MES[Number(f.slice(5, 7)) - 1];
  const pl = (n, uno, varios) => num.format(n) + ' ' + (n === 1 ? uno : varios);
  const nombres = (l) => l.slice(0, 3).join(', ') + (l.length > 3 ? ' y ' + num.format(l.length - 3) + ' más' : '');

  // Problema de un número de WhatsApp según su estado en la hoja y los anuncios que Meta tiene mandando a él
  window.idealabNumProblema = (f) => {
    if (f.pautando && f.estado_hoja === 'BLOQUEADO') return { niv: 'rojo', t: 'Bloqueado y con anuncios activos' };
    if (f.pautando && f.estado_hoja === 'PAUSADO') return { niv: 'rojo', t: 'Pausado y con anuncios activos' };
    if (f.pautando && f.msg_hoy === 0 && hora() >= 10) return { niv: 'ambar', t: 'Pautando y sin mensajes hoy' };
    if (f.estado_hoja === 'BLOQUEADO') return { niv: 'gris', t: 'Bloqueado' };
    return null;
  };

  // ---- Avisos de los datos: errores (algo no llegó) y advertencias (algo por corregir)
  const deDatos = () => (window.idealabAvisosDatos || []).map((t) => ({ t, error: /no respondi|No se pudo|Faltan los datos cerrados/i.test(t) }));

  const lista = () => {
    const L = [], prod = window.idealabProducto ? window.idealabProducto.efectivo() : 'todos';
    const de = { arte: ' de Arte', peque: ' de Devo', hilo: ' de Hilo' }[prod] || '';
    const C = dash.data('meta_campanas'), D = dash.data('meta_dias'), V = dash.data('ventas_cop');
    if (C.status === 'ok' && D.status === 'ok' && V.status === 'ok' && window.idealabRegla) {
      const g = {};
      C.data.filter((c) => c.estado === 'ACTIVE').forEach((c) => { const r = window.idealabRegla(c.campana_id, c.campana); if (r) (g[r.accion] = g[r.accion] || []).push(c.campana); });
      const poner = (k, niv, uno, varios, corto, d) => { const l = g[k] || []; if (l.length) L.push({ niv, corto: pl(l.length, ...corto), t: pl(l.length, uno, varios), d: d + ' ' + nombres(l) + '.', ir: ['campanas', 't-campanas'], b: 'Ver campañas' }); };
      poner('Apagar', 'rojo', 'campaña' + de + ' por apagar', 'campañas' + de + ' por apagar', ['por apagar', 'por apagar'], 'ROAS de 1,1 o menos tres días seguidos:');
      poner('Escalar', 'verde', 'campaña' + de + ' lista para escalar', 'campañas' + de + ' listas para escalar', ['por escalar', 'por escalar'], 'ROAS de 2 o más tres días seguidos:');
      poner('Subir presupuesto', 'verde', 'campaña' + de + ' para subir presupuesto', 'campañas' + de + ' para subir presupuesto', ['para subir', 'para subir'], 'ROAS de 2 o más dos días seguidos:');
    }
    const N = dash.data('numeros_uso');
    if (N.status === 'ok') {
      const p = N.data.map((f) => ({ f, p: window.idealabNumProblema(f) })).filter((x) => x.p && x.p.niv !== 'gris');
      ['rojo', 'ambar'].forEach((niv) => { const l = p.filter((x) => x.p.niv === niv); if (l.length) L.push({ niv, corto: pl(l.length, 'número por revisar', 'números por revisar'), t: pl(l.length, 'número de WhatsApp por revisar', 'números de WhatsApp por revisar'), d: l.slice(0, 4).map((x) => x.f.codigo + ': ' + x.p.t.toLowerCase()).join(' · ') + (l.length > 4 ? ' y ' + num.format(l.length - 4) + ' más' : '') + '.', ir: ['numeros', 't-numeros'], b: 'Ver números' }); });
    }
    if (window.idealabFacturasPend) {
      const F = window.idealabFacturasPend(), lim = mas(hoy(), -15), v = F.filter((x) => x.creada && x.creada <= lim), n = F.filter((x) => !v.includes(x));
      const sum = (l) => cop.format(l.reduce((a, x) => a + (x.valor || 0), 0));
      if (v.length) L.push({ niv: 'ambar', corto: pl(v.length, 'factura atrasada', 'facturas atrasadas'), t: pl(v.length, 'factura pendiente hace más de 15 días', 'facturas pendientes hace más de 15 días'), d: sum(v) + ' en ' + nombres(v.map((x) => x.concepto)) + '.', ir: ['contabilidad', 't-facturas'], b: 'Ver facturas' });
      if (n.length) L.push({ niv: 'gris', t: pl(n.length, 'factura por pagar', 'facturas por pagar'), d: sum(n) + ' en ' + nombres(n.map((x) => x.concepto)) + '.', ir: ['contabilidad', 't-facturas'], b: 'Ver facturas' });
    }
    if (window.idealabNotas && window.idealabNotas.pendientes) {
      const T = window.idealabNotas.pendientes();
      if (T.length) L.push({ niv: 'gris', t: pl(T.length, 'tarea para ti', 'tareas para ti'), d: nombres(T.map((x) => (x.texto || '').replace(/\s+/g, ' ').slice(0, 60))) + '.', ir: ['notas', 'nt-lista'], b: 'Ver tareas' });
    }
    const A = deDatos(), er = A.filter((x) => x.error).length;
    if (A.length) L.push({ niv: er ? 'rojo' : 'ambar', corto: pl(A.length, 'aviso de datos', 'avisos de datos'), t: pl(A.length, 'aviso sobre los datos', 'avisos sobre los datos'), d: er ? 'Algo no llegó completo: revisa antes de decidir con estas cifras.' : 'Hay filas o nombres por corregir en tus hojas.', ir: ['resumen', 'calidad'], b: 'Ver el detalle' });
    const o = { rojo: 0, ambar: 1, verde: 2, gris: 3 };
    return L.sort((a, b) => o[a.niv] - o[b.niv]);
  };

  const ir = ([v, id]) => {
    abierta = false; pintar(); window.idealabIrA(v);
    // Las facturas solo se ven en Global
    if (id === 't-facturas' && window.idealabProducto.efectivo() !== 'todos') window.idealabProducto.elegir('todos');
    setTimeout(() => { const e = $(id); if (e) (e.closest('.ag-card') || e).scrollIntoView({ block: 'start' }); }, 120);
  };
  const fila = (x) => {
    const r = el('div', 'bz-f bz-' + x.niv), t = el('div', 'bz-t'); t.append(el('b', '', x.t), el('span', '', x.d));
    const b = el('button', 'ag-btn', x.b); b.type = 'button'; b.addEventListener('click', () => ir(x.ir)); r.append(el('i'), t, b); return r;
  };

  let abierta = false, vista = 'resumen', firma = '';
  const listo = () => !!window.idealabUltimosDatos && dash.data('resumen').status === 'ok';
  const calidad = () => {
    const c = $('cal-lista'); if (!c) return;
    const A = deDatos(), e = A.filter((x) => x.error).length, tot = dash.data('resumen').data.find((x) => x.nivel === 'total');
    $('cal-n').replaceChildren(...[[e, 'error', 'errores', 'r-Apagar'], [A.length - e, 'advertencia', 'advertencias', 'r-Mantener']].map(([n, u, v, k]) => el('span', 'ag-pill ' + (n ? k : 'r-Sin'), pl(n, u, v))));
    c.replaceChildren();
    if (!A.length) c.append(el('p', 'cal-ok', '✓ Sin alertas: los datos se ven completos.'));
    A.forEach((x) => { const p = el('p', 'cal-f ' + (x.error ? 'cal-e' : 'cal-a')); p.append(el('b', '', x.error ? 'Error' : 'Advertencia'), document.createTextNode(x.t)); c.append(p); });
    if (tot && tot.dif_fuente) { const p = el('p', 'cal-f cal-a'); p.append(el('b', '', 'Advertencia'), document.createTextNode('El gasto día a día y el total que da Meta para este rango difieren en ' + cop.format(Math.abs(tot.dif_fuente)) + '.')); c.append(p); }
    const ca = (window.idealabUltimosDatos || {}).calidad || {};
    $('cal-filas').hidden = !(ca.repetidas_quitadas || ca.zapdata_repetidas || Object.keys(ca.ilegibles || {}).length);
    // Estado por cuenta publicitaria
    const J = window.idealabUltimosDatos || {}, H = hoy(), g = {}, d7 = mas(H, -6), vistos = new Set();
    // Meta_diario guarda el nombre viejo de dos cuentas: se juntan con el actual para que no salgan dos veces
    const HOYN = { Vzla: 'ARTE', COLOMBIA: 'PEQUE' }, sumar = (r, f) => { const n = HOYN[r.cuenta] || r.cuenta || 'Sin nombre', x = (g[n] = g[n] || { ult: '', hoy: 0, sem: 0 }); if (!(r.gasto > 0) || !f) return; if (f > x.ult) x.ult = f; if (f === H) x.hoy += r.gasto; if (f >= d7) x.sem += r.gasto; };
    dash.crudo('meta_vivo').forEach((r) => { vistos.add(r.fecha); sumar(r, r.fecha); });
    const VR = window.idealabVivoRango;
    dash.crudo('meta_diario').forEach((r) => { if (r.fecha !== H && !(VR && r.fecha >= VR.desde && r.fecha <= VR.hasta)) sumar(r, r.fecha); });
    dash.crudo('meta_hoy').forEach((r) => sumar(r, r.rango_desde || H));
    dash.crudo('meta_campanas').forEach((r) => sumar(r, ''));
    (J.incompleto || []).forEach((n) => { if (!g[n]) g[n] = { ult: '', hoy: 0, sem: 0 }; });
    const t = $('cal-t'); t.replaceChildren(); const h = t.createTHead().insertRow();
    [['Cuenta publicitaria'], ['Estado'], ['Último día con gasto'], ['Gasto hoy con IVA', 'num'], ['Últimos 7 días con IVA', 'num']].forEach(([x, k]) => { const th = el('th', k || '', x); h.append(th); });
    const tb = t.createTBody(), IVA = window.IDEALAB_REGLAS.IVA;
    Object.keys(g).sort().forEach((n) => { const x = g[n], mal = (J.incompleto || []).includes(n), r = tb.insertRow(); [[n], [mal ? 'No respondió' : 'Al día', mal ? 'ag-neg' : 'ag-pos'], [x.ult ? (x.ult === H ? 'Hoy' : fecha(x.ult)) : 'Sin gasto guardado'], [cop.format(x.hoy * IVA), 'num'], [cop.format(x.sem * IVA), 'num']].forEach(([v, k]) => { const td = r.insertCell(); td.textContent = v; if (k) td.className = k; }); });
    $('cal-hora').textContent = (J.generado ? 'Datos traídos ' + new Date(J.generado).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).replace(/\.$/, '') + '. ' : '') + (window.idealabVivoOk === false ? 'La pauta en vivo de Meta no respondió: se usa la guardada.' : '');
  };

  const pintar = () => {
    const b = $('bz-barra'); if (!b || window.idealabRol === 'creativos') return;
    const ok = listo(), L = ok ? lista() : [], urg = L.filter((x) => x.corto);
    const f = JSON.stringify([ok, abierta, vista, L]); 
    if (f !== firma) {
      firma = f;
      b.dataset.niv = !ok ? 'espera' : urg.length ? urg[0].niv : 'bien';
      $('bz-tit').textContent = !ok ? 'Revisando…' : urg.length ? 'Por revisar' : 'Todo en orden';
      $('bz-chips').replaceChildren(...urg.slice(0, 4).map((x) => { const c = el('button', 'bz-c bz-' + x.niv, x.corto); c.type = 'button'; c.title = x.t; c.addEventListener('click', () => ir(x.ir)); return c; }));
      const v = $('bz-ver'); v.hidden = !L.length; v.textContent = vista === 'resumen' ? 'Ver lista' : abierta ? 'Ocultar' : 'Ver lista'; v.setAttribute('aria-expanded', String(abierta));
      $('bz-det').hidden = !abierta || !L.length; $('bz-det').replaceChildren(...(abierta ? L.map(fila) : []));
      const t = $('toca'); t.replaceChildren(...(ok ? (L.length ? L.map(fila) : [el('p', 'cal-ok', '✓ No tienes nada pendiente por ahora.')]) : [el('p', 'ag-empty', 'Revisando campañas, números, facturas y tareas…')]));
      $('toca-n').textContent = ok && L.length ? pl(L.length, 'pendiente', 'pendientes') : '';
    }
    if (vista === 'resumen' && ok) calidad();
  };
  $('bz-ver').addEventListener('click', () => { if (vista === 'resumen') { $('toca').closest('.ag-card').scrollIntoView({ block: 'start' }); return; } abierta = !abierta; pintar(); });
  $('cal-filas').addEventListener('click', () => { if (window.idealabDetalleAvisos) window.idealabDetalleAvisos(); });
  let t = 0; const pedir = () => { clearTimeout(t); t = setTimeout(() => { try { pintar(); } catch (e) { console.error('avisos', e); } }, 60); };
  document.addEventListener('idealab-vista', (e) => { vista = e.detail; abierta = false; pedir(); });
  document.addEventListener('idealab-datos', pedir); document.addEventListener('idealab-tareas', pedir);
  dash.onData(pedir);
})();
