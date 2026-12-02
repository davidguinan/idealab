// ---- Detalle de los avisos de ventas: al tocar el aviso amarillo, dice en qué hoja y en qué fila
// están las ventas repetidas y las filas sin fecha válida, para poder ir a corregirlas.
// Lee las hojas de ClicChat del archivo VEN 2026 (compartido con enlace) tal como se ven y
// usa las mismas reglas del servidor (repetida = misma fecha con hora, mismo valor, mismo AD ID y mismo número de cliente que una fila anterior).
(() => {
  const VENTAS_ID = '1LV6ubaW7XlUn79u7Zu6uD4DjVOiI-IymxKAWokwBNjY';
  const $ = (id) => document.getElementById(id);
  const t = (s) => String(s == null ? '' : s).trim();
  const fechaOk = (s) => /^(\d{4})-(\d{1,2})-(\d{1,2})/.test(t(s)) || /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.test(t(s));
  const valorNum = (texto) => {
    let s = String(texto || '').replace(/[^\d.,-]/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/\.\d{3}$/.test(s) || (s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };
  const csv = (txt) => {
    const filas = []; let fila = [], c = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { fila.push(c); c = ''; }
      else if (ch === '\n') { fila.push(c); filas.push(fila); fila = []; c = ''; }
      else if (ch !== '\r') c += ch;
    }
    if (c || fila.length) { fila.push(c); filas.push(fila); }
    return filas;
  };
  const BASE = 'https://docs.google.com/spreadsheets/d/' + VENTAS_ID + '/';
  // Número interno (gid) de cada pestaña, para bajarla tal cual se ve y para abrir la fila con un toque
  let gids = null;
  const leerGids = async () => {
    if (gids) return gids;
    const r = await fetch(BASE + 'htmlview', { cache: 'no-store' });
    const html = await r.text(); gids = {};
    for (const m of html.matchAll(/\{name:\s*"((?:[^"\\]|\\.)*)"[^}]*?gid:\s*"(\d+)"/g)) { try { gids[JSON.parse('"' + m[1] + '"')] = m[2]; } catch (e) { gids[m[1]] = m[2]; } }
    return gids;
  };
  const leerHoja = async (nombre) => {
    const gid = (await leerGids())[nombre];
    if (gid == null) throw new Error('no se encontró la pestaña');
    const r = await fetch(BASE + 'export?format=csv&gid=' + gid, { cache: 'no-store' });
    if (!r.ok) throw new Error('no se pudo abrir');
    return csv(await r.text()).slice(1); // sin encabezado: el índice 0 es la fila 2 de la hoja
  };
  const enlaceFila = (hoja, fila) => (gids && gids[hoja] != null ? BASE + 'edit#gid=' + gids[hoja] + '&range=A' + fila + ':J' + fila : null);
  // Columnas de las hojas de ClicChat: A estado, B nombre, C fecha, D número, E pago depurado, F banco, G ad id
  const venta = (r, fila) => ({ fila, nombre: t(r[1]), fecha: t(r[2]), numero: t(r[3]), valor: t(r[4]), ad_id: t(r[6]).replace(/\D/g, '') });

  const analizar = async (J) => {
    const hojas = [...new Set((J.ventas || []).filter((v) => !/zapdata/i.test(v.fuente || '')).map((v) => v.hoja))];
    return Promise.all(hojas.map(async (h) => {
      try {
        const filas = (await leerHoja(h)).map((r, i) => venta(r, i + 2));
        // Sin fecha válida: tienen valor pero la fecha no se puede leer
        const ilegibles = filas.filter((f) => valorNum(f.valor) > 0 && !fechaOk(f.fecha));
        // Repetidas: la misma regla del servidor (misma fecha con hora, valor, AD ID y número que una fila anterior)
        const vistas = {}, repetidas = [];
        filas.forEach((f) => {
          if (!/\d:\d\d/.test(f.fecha)) return;
          const k = f.fecha + '|' + f.valor + '|' + f.ad_id + '|' + f.numero; // igual que el servidor: incluye el número del cliente
          const o = vistas[k];
          if (!o) { vistas[k] = f; return; }
          repetidas.push({ ...f, igual_a: o.fila, otra: o, distinta: (f.numero && o.numero && f.numero !== o.numero) || (f.nombre && o.nombre && f.nombre !== o.nombre) });
        });
        return { hoja: h, ilegibles, repetidas };
      } catch (e) { return { hoja: h, error: String(e.message || e), ilegibles: [], repetidas: [] }; }
    }));
  };

  // ---- Ventana con el detalle
  const css = document.createElement('style');
  css.textContent = `
    .ag-aviso-datos.tocable { cursor: pointer; }
    .ag-aviso-datos.tocable:hover { background: rgba(251,191,36,.2); }
    .ag-aviso-datos .av-ver { margin-left: 6px; text-decoration: underline; white-space: nowrap; font-weight: 600; }
    .avd { position: fixed; inset: 0; z-index: 95; display: grid; place-items: center; padding: 16px; background: rgba(5,9,18,.6); backdrop-filter: blur(3px); }
    .avd[hidden] { display: none; }
    .avd-box { width: min(860px, 100%); max-height: 86vh; overflow: auto; background: var(--ag-panel, #0F1729); color: var(--ag-fg, #E8EDF7); border: 1px solid rgba(251,191,36,.35); border-radius: 14px; padding: 18px 20px; box-shadow: 0 20px 60px rgba(0,0,0,.45); }
    .avd-cab { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 6px; }
    .avd-cab h3 { margin: 0; font-size: 16px; }
    .avd-x { background: none; border: 1px solid rgba(141,154,179,.4); color: inherit; border-radius: 8px; padding: 4px 10px; cursor: pointer; font: inherit; }
    .avd-sub { margin: 0 0 12px; font-size: 12.5px; opacity: .75; }
    .avd h4 { margin: 16px 0 6px; font-size: 13.5px; color: var(--ag-warn, #fbbf24); }
    .avd table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    .avd th, .avd td { text-align: left; padding: 5px 8px; border-bottom: 1px solid rgba(141,154,179,.18); vertical-align: top; }
    .avd th { font-weight: 600; opacity: .7; }
    .avd td.fila { font-weight: 700; white-space: nowrap; }
    .avd .avd-nota { font-size: 12px; opacity: .75; margin: 6px 0 0; }
    .avd .avd-ok { color: var(--ag-ok, #34d399); font-size: 13px; }
    .avd a { color: inherit; }
  `;
  document.head.appendChild(css);

  const caja = document.createElement('div');
  caja.className = 'avd'; caja.hidden = true; caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true');
  caja.innerHTML = '<div class="avd-box"><div class="avd-cab"><h3>Detalle de los avisos de ventas</h3><button type="button" class="avd-x">Cerrar</button></div><p class="avd-sub">Archivo <a target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/' + VENTAS_ID + '/edit">VEN 2026</a>. Toca el número de fila para abrir la hoja justo ahí.</p><div class="avd-cuerpo"></div></div>';
  const cerrar = () => { caja.hidden = true; };
  caja.addEventListener('click', (e) => { if (e.target === caja || e.target.closest('.avd-x')) cerrar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !caja.hidden) cerrar(); });

  const el = (tag, txt, cls) => { const x = document.createElement(tag); if (txt != null) x.textContent = txt; if (cls) x.className = cls; return x; };
  // La primera columna es el número de fila: se vuelve enlace que abre la hoja justo en esa fila
  const tabla = (hoja, cols, filas) => {
    const tb = el('table'); const hr = tb.createTHead().insertRow();
    cols.forEach((c) => hr.appendChild(el('th', c)));
    const body = tb.createTBody();
    filas.forEach((f) => {
      const r = body.insertRow();
      f.forEach((v, i) => {
        const c = r.insertCell();
        const url = (i === 0 || (i === 1 && /^Fila \d+$/.test(v || ''))) && enlaceFila(hoja, String(v).replace(/\D/g, ''));
        if (url && v) { const a = el('a', v); a.href = url; a.target = '_blank'; a.rel = 'noopener'; c.appendChild(a); } else c.textContent = v || '—';
        if (i === 0) c.className = 'fila';
      });
    });
    return tb;
  };

  const abrir = async () => {
    const J = window.idealabUltimosDatos; if (!J) return;
    const cuerpo = caja.querySelector('.avd-cuerpo');
    cuerpo.replaceChildren(el('p', 'Buscando las filas en las hojas de ventas…', 'avd-nota'));
    try { caja.style.fontFamily = getComputedStyle($('aviso-datos')).fontFamily; } catch (e) {}
    caja.hidden = false;
    const ca = J.calidad || {};
    let res;
    try { res = await analizar(J); } catch (e) { cuerpo.replaceChildren(el('p', 'No se pudieron leer las hojas de ventas: ' + (e.message || e), 'avd-nota')); return; }
    cuerpo.replaceChildren();

    // Repetidas
    const rep = res.filter((r) => r.repetidas.length);
    const totRep = rep.reduce((s, r) => s + r.repetidas.length, 0);
    cuerpo.appendChild(el('h4', 'Ventas repetidas exactas (no se sumaron): ' + (ca.repetidas_quitadas || 0) + ' en ClicChat'));
    if (rep.length) {
      rep.forEach((r) => {
        cuerpo.appendChild(el('p', 'Hoja ' + r.hoja, 'avd-nota'));
        cuerpo.appendChild(tabla(r.hoja, ['Fila que no se sumó', 'Se tomó como igual a', 'Nombre (las dos)', 'Número (las dos)', 'Fecha', 'Valor', 'AD ID', '¿Es la misma venta?'], r.repetidas.map((f) => ['Fila ' + f.fila, 'Fila ' + f.igual_a, f.nombre + ' / ' + f.otra.nombre, f.numero + ' / ' + f.otra.numero, f.fecha, f.valor, f.ad_id, f.distinta ? '⚠ Parece otra persona' : 'Sí, parece copiada'])));
      });
      if (rep.some((r) => r.repetidas.some((f) => f.distinta))) cuerpo.appendChild(el('p', '⚠ Las marcadas como «otra persona» tienen distinto nombre o número: seguramente son dos compras reales que coincidieron en el mismo minuto, con el mismo valor y el mismo anuncio, y una de ellas no se está sumando. Para que cuente, cámbiale la hora a esa fila (por ejemplo un minuto más).', 'avd-nota'));
      cuerpo.appendChild(el('p', 'Si de verdad es la misma venta copiada dos veces, borra la fila repetida.', 'avd-nota'));
    } else if (ca.repetidas_quitadas) cuerpo.appendChild(el('p', 'Ya no aparecen en las hojas (quizá ya las corregiste). Toca «Actualizar» para que el aviso se refresque.', 'avd-nota'));
    else cuerpo.appendChild(el('p', '✓ No hay ventas repetidas.', 'avd-ok'));
    if (totRep && ca.repetidas_quitadas != null && totRep !== ca.repetidas_quitadas) cuerpo.appendChild(el('p', 'Ojo: aquí se ubicaron ' + totRep + ' y el servidor contó ' + ca.repetidas_quitadas + '. Toca «Actualizar» por si la hoja cambió.', 'avd-nota'));
    if (ca.zapdata_repetidas) cuerpo.appendChild(el('p', 'Además, ' + ca.zapdata_repetidas + ' venta(s) de ZapData repetidas (mismo N.º de operación): esas se revisan en ZapData.', 'avd-nota'));

    // Sin fecha válida
    const il = res.filter((r) => r.ilegibles.length);
    cuerpo.appendChild(el('h4', 'Filas con valor pero sin fecha válida (no se cuentan): ' + il.reduce((s, r) => s + r.ilegibles.length, 0)));
    if (il.length) {
      il.forEach((r) => {
        const srv = ca.ilegibles && ca.ilegibles[r.hoja];
        cuerpo.appendChild(el('p', 'Hoja ' + r.hoja + ' · ' + r.ilegibles.length + ' fila(s)' + (srv != null && srv !== r.ilegibles.length ? ' (el servidor contó ' + srv + ')' : ''), 'avd-nota'));
        cuerpo.appendChild(tabla(r.hoja, ['Fila', 'Lo que dice la fecha', 'Nombre', 'Número', 'Valor', 'AD ID'], r.ilegibles.map((f) => ['Fila ' + f.fila, f.fecha ? '«' + f.fecha + '»' : '(vacía)', f.nombre, f.numero, f.valor, f.ad_id])));
      });
      cuerpo.appendChild(el('p', 'La fecha debe ir en la columna C como 25/11/2026 (o 25/11/2026 14:30). Si la fila no es una venta (un título o una nota), deja vacía la columna E de esa fila.', 'avd-nota'));
    } else cuerpo.appendChild(el('p', '✓ Todas las filas de ventas tienen fecha válida.', 'avd-ok'));

    const err = res.filter((r) => r.error);
    if (err.length) cuerpo.appendChild(el('p', 'No se pudo revisar: ' + err.map((r) => r.hoja + ' (' + r.error + ')').join(', '), 'avd-nota'));
  };

  // ---- El aviso amarillo se vuelve tocable cuando trae problemas de ventas
  const marcar = () => {
    const av = $('aviso-datos'); if (!av) return;
    const ca = (window.idealabUltimosDatos || {}).calidad || {};
    const hay = !av.hidden && (ca.repetidas_quitadas || ca.zapdata_repetidas || Object.keys(ca.ilegibles || {}).length);
    av.classList.toggle('tocable', !!hay);
    if (hay) { av.title = 'Toca para ver en qué filas están'; if (!av.querySelector('.av-ver')) av.appendChild(el('span', 'Ver filas', 'av-ver')); }
    else av.removeAttribute('title');
  };
  const arrancar = () => {
    document.body.appendChild(caja);
    const av = $('aviso-datos');
    if (av) {
      av.addEventListener('click', () => { if (av.classList.contains('tocable')) abrir(); });
      // El aviso se reescribe en cada carga: se vuelve a marcar cada vez
      new MutationObserver(() => { if (!av.querySelector('.av-ver') || av.hidden) marcar(); }).observe(av, { childList: true, attributes: true, attributeFilter: ['hidden'] });
    }
    document.addEventListener('idealab-datos', () => setTimeout(marcar, 0));
    marcar();
  };
  window.idealabDetalleAvisos = abrir;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
