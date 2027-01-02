(function () {
  const $ = (id) => document.getElementById(id);
  const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const dec = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fLocal = (v, mon) => { if (v === null || v === undefined || !Number.isFinite(v)) return '—'; try { return new Intl.NumberFormat('es-CO', { style: 'currency', currency: mon || 'COP', maximumFractionDigits: mon === 'COP' || mon === 'CLP' ? 0 : 2 }).format(v); } catch (e) { return num.format(v) + ' ' + mon; } };
  const fTasa = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: v < 10 ? 4 : 2 }).format(v));
  const corto = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 });
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Cierres: quincenales hasta noviembre de 2026 (quedan tal como se guardaron) y mensuales desde diciembre de 2026.
  // El cierre de cada mes se revisa y guarda el día 1 del mes siguiente (el 1 de enero, diciembre completo).
  const MENSUAL_DESDE = window.IDEALAB_MENSUAL_DESDE || '2026-12';
  const periodoCierreDe = (f) => { const m = String(f).slice(0, 7); return m >= MENSUAL_DESDE ? m + '-M' : m + (Number(String(f).slice(8, 10)) <= 15 ? '-Q1' : '-Q2'); };
  const nombrePeriodo = (id, conAnio) => { const m = String(id).slice(0, 7), mes = MESES_L[Number(m.slice(5, 7)) - 1] + (conAnio === false ? '' : ' ' + m.slice(0, 4)); return /-Q[12]$/.test(id) ? (id.endsWith('Q1') ? '1.ª' : '2.ª') + ' quincena de ' + mes : 'mes de ' + mes; };
  const fCorta = (f) => (f ? Number(f.slice(8, 10)) + ' ' + MESES[Number(f.slice(5, 7)) - 1] : '');
  const fLarga = (f) => (f ? Number(f.slice(8, 10)) + ' de ' + MESES_L[Number(f.slice(5, 7)) - 1] : '');
  const DINERO = ['gasto', 'gasto_iva', 'ventas_cop', 'ventas_total_cop', 'ganancia', 'costo_conv', 'presupuesto', 'ganancia_3d', 'ventas', 'pauta_iva', 'utilidad', 'comision', 'gastos', 'utilidad_total', 'utilidad_paises', 'proveedores', 'nomina', 'bonos', 'empresa', 'diezmo', 'socio1', 'socio2', 'valor', 'sin_atrib_cop', 'costo_compra'];
  const fmt = (campo, v) => {
    if (v === null || v === undefined || v === '' || (typeof v === 'number' && !Number.isFinite(v))) return '—';
    if (DINERO.includes(campo)) return cop.format(v);
    if (/^roas/.test(campo)) return dec.format(v) + 'x';
    if (campo === 'pct_conv' || campo === 'margen' || campo === 'rentabilidad') return dec.format(v) + '%';
    if (/^pct_/.test(campo)) return num.format(v) + '%';
    if (campo === 'frecuencia') return dec.format(v);
    if (typeof v === 'number') return num.format(v);
    return String(v);
  };
  const enc = (s) => String(s).replace(/[%&=]/g, encodeURIComponent);
  const hoyBog = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  const sumar = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const SVGNS = 'http://www.w3.org/2000/svg';

  // ---------- Fechas ----------
  let HOY = hoyBog();
  const rangoRapido = (k) => {
    if (k === 'hoy') return [HOY, HOY];
    if (k === 'ayer') return [sumar(HOY, -1), sumar(HOY, -1)];
    if (k === 'quincena') return [HOY.slice(0, 8) + (Number(HOY.slice(8)) <= 15 ? '01' : '16'), HOY];
    if (k === 'mes') return [HOY.slice(0, 8) + '01', HOY];
    if (k === 'mesant') { const ini = sumar(HOY.slice(0, 8) + '01', -1).slice(0, 8) + '01'; return [ini, sumar(HOY.slice(0, 8) + '01', -1)]; }
    const n = Number(k) || 7;
    return [sumar(HOY, -(n - 1)), HOY];
  };
  const fijarRango = (d, h) => {
    if (h > HOY) h = HOY;
    if (d > h) d = h;
    dash.setParams({ desde: d, hasta: h, t_rango: JSON.stringify({ since: d, until: h }), t_hoy: JSON.stringify({ since: HOY, until: HOY }) });
  };
  // La app siempre abre en «Hoy» (el día en curso en Colombia)
  const porDefecto = () => { $('r-rapido').value = 'hoy'; fijarRango(...rangoRapido('hoy')); };
  porDefecto();
  const ponerMax = () => { $('f-desde').max = HOY; $('f-hasta').max = HOY; };
  ponerMax();
  // Si la app quedó abierta y cambió el día, HOY se actualiza: el periodo rápido elegido (Hoy, Ayer, 7 días…) se recalcula
  // y si estaba en una fecha personalizada vuelve a «Hoy».
  const revisarDia = () => {
    const h = hoyBog(); if (h === HOY) return;
    HOY = h; ponerMax();
    const k = $('r-rapido').value;
    if (k === 'custom') porDefecto(); else fijarRango(...rangoRapido(k));
    // Día nuevo: también se traen otra vez las ventas, las tasas y el gasto de hoy
    if (window.idealabRol === 'creativos') dash.refresh('creativos'); else FUENTES.forEach((id) => dash.refresh(id));
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) revisarDia(); });
  window.addEventListener('focus', revisarDia);
  setInterval(revisarDia, 60000);
  $('r-rapido').addEventListener('change', (e) => { HOY = hoyBog(); ponerMax(); if (e.target.value !== 'custom') fijarRango(...rangoRapido(e.target.value)); });
  ['f-desde', 'f-hasta'].forEach((id) => {
    const el = $(id);
    el.addEventListener('change', () => {
      if (!el.value || !el.validity.valid) return;
      $('r-rapido').value = 'custom';
      const p = dash.params();
      fijarRango(id === 'f-desde' ? el.value : p.desde, id === 'f-hasta' ? el.value : p.hasta);
    });
    el.addEventListener('blur', () => { el.value = dash.params()[id === 'f-desde' ? 'desde' : 'hasta'] || ''; });
  });
  const FUENTES = ['meta_rango', 'meta_hoy', 'meta_campanas', 'meta_conjuntos', 'meta_diario', 'meta_creativos', 'meta_paginas', 'ventas', 'tasas', 'gastos', 'config', 'cierres', 'cambios', 'numeros'];
  $('actualizar2').addEventListener('click', () => { const t = $('ag-actualizado'); if (t) t.textContent = 'Actualizando…'; if (window.idealabRol === 'creativos') dash.refresh('creativos'); else FUENTES.forEach((id) => dash.refresh(id)); });

  // ---------- Navegación ----------
  let vista = 'resumen';
  const mostrar = (v) => {
    if (v === 'inicio' || v === 'producto') v = 'resumen'; // las vistas Inicio y Producto se quitaron
    if (window.idealabRol === 'creativos' && v !== 'notas') v = 'creativos';
    const cambia = vista !== v;
    vista = v; window.idealabVista = () => vista;
    if (cambia) { window.scrollTo(0, 0); }
    if (window.idealabProducto) window.idealabProducto.vista(v);
    document.querySelectorAll('[data-vista]').forEach((s) => { s.hidden = s.dataset.vista !== v; });
    document.querySelectorAll('#nav button').forEach((b) => { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('rango').style.display = v === 'contabilidad' || v === 'config' || v === 'paginas' || v === 'numeros' || v === 'creativos' || v === 'notas' || v === 'boda' || v === 'analitica' || v === 'dia' ? 'none' : '';
    if (v === 'notas' && window.idealabNotas) window.idealabNotas.abrir();
    if (window.idealabNotas && window.idealabNotas.vista) window.idealabNotas.vista(v);
    if (v === 'boda' && window.idealabBoda) window.idealabBoda.abrir();
    if (v === 'analitica' && window.idealabAnalitica) window.idealabAnalitica.abrir();
    dash.setLink(v);
    document.dispatchEvent(new CustomEvent('idealab-vista', { detail: v }));
    dibujar();
  };
  $('nav').addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) mostrar(b.dataset.v); });
  document.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => mostrar(b.dataset.ir)));

  // ---------- Estado local ----------
  let paisSel = null;
  let metrica = 'ganancia';
  let abierta = null;
  let periodoSel = null;
  let bitMet = 'utilidad';
  let paisCierre = null;
  ['vida-orden', 'vida-estado'].forEach((id) => $(id).addEventListener('change', () => { vidaTodos = false; dibujarSeguro(); }));
  $('vida-mas').addEventListener('click', () => { vidaTodos = !vidaTodos; dibujarSeguro(); });
  $('g-serie').addEventListener('change', dibujarSeguro);
  $('horas-camp').addEventListener('change', (e) => { horasCamp = e.target.value; dibujarSeguro(); });
  $('diag-estado').addEventListener('change', dibujarSeguro);
  $('diag-pais').addEventListener('change', (e) => { paisSel = e.target.value || null; dibujar(); });
  $('liq-periodo').addEventListener('change', (e) => { periodoSel = e.target.value; dibujar(); });
  $('liq-vista').addEventListener('change', (e) => { paisCierre = e.target.value || null; dibujar(); });
  function dibujarSeguro() { dibujar(); }

  const tip = $('tip');
  const mostrarTip = (caja, x, y, html) => {
    const r = caja.getBoundingClientRect(), R = tip.parentElement.getBoundingClientRect();
    tip.replaceChildren();
    html.forEach(([t, cls, color]) => { const d = document.createElement('div'); if (cls) d.className = cls; if (color) { const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:' + color; d.appendChild(i); } d.appendChild(document.createTextNode(t)); tip.appendChild(d); });
    tip.hidden = false;
    const w = tip.offsetWidth;
    let left = r.left - R.left + x + 12; if (left + w > R.width) left = r.left - R.left + x - w - 12;
    tip.style.left = Math.max(0, left) + 'px'; tip.style.top = (r.top - R.top + y - 10) + 'px';
  };
  const ocultarTip = () => { tip.hidden = true; };

  const fallaEn = (el, ids) => {
    const st = ids.map((id) => dash.data(id).status);
    if (st.includes('error') || st.includes('connect') || st.includes('declined')) { el.replaceChildren(); el.classList.remove('dash-skeleton'); const d = document.createElement('div'); d.className = 'ag-fail'; d.textContent = st.includes('connect') ? 'Falta conectar la fuente' : 'No cargó'; el.appendChild(d); return 'fail'; }
    if (st.some((s) => s !== 'ok')) { if (el.offsetHeight) el.style.minHeight = el.offsetHeight + 'px'; el.replaceChildren(); el.classList.add('dash-skeleton'); return 'loading'; }
    el.classList.remove('dash-skeleton'); el.style.minHeight = '';
    return 'ok';
  };
  const tabla = (t, cols, filas, opts = {}) => {
    t.replaceChildren();
    const tr = t.createTHead().insertRow();
    cols.forEach(([c, n, cls]) => { const th = document.createElement('th'); th.dataset.field = c; th.textContent = n; if (cls) th.className = cls; tr.appendChild(th); });
    const tb = t.createTBody();
    filas.forEach((f) => {
      const r = tb.insertRow(); r.dataset.key = f[opts.key || 'clave'];
      if (opts.rowClass) r.className = opts.rowClass(f) || '';
      cols.forEach(([c, , cls]) => {
        const td = r.insertCell(); if (cls) td.className = cls;
        if (opts.celda && opts.celda(td, c, f)) return;
        td.textContent = fmt(c, f[c]);
        if (['ganancia', 'utilidad', 'utilidad_total'].includes(c)) td.classList.add(f[c] > 0 ? 'ag-pos' : f[c] < 0 ? 'ag-neg' : 'x');
      });
      if (opts.despues) opts.despues(r, f, tb);
    });
    return tb;
  };
  const pill = (txt) => { const s = document.createElement('span'); s.className = 'ag-pill r-' + String(txt || 'Sin').split(' ')[0]; s.textContent = txt || '—'; return s; };

  // ---------- Gráfico día a día (claro) ----------
  // Arriba: lo que entró (ventas) junto a lo que costó (pauta con IVA), en pesos y con un solo eje.
  //         Encima de cada día, la utilidad del día (+ verde / − roja).
  // Abajo:  el ROAS de cada día con las dos líneas de la regla (1,1 apagar · 2,0 meta).
  // Todo sale tal cual de los datos del día (sin curvas suavizadas ni valores inventados).
  const combo = (caja, dias, alto) => {
    caja.replaceChildren();
    dias = dias.map((d) => {
      const giva = Number(d.gasto_iva) || 0;
      const v = Number.isFinite(Number(d.ventas_cop)) && d.ventas_cop !== null && d.ventas_cop !== undefined ? Number(d.ventas_cop) : giva + (Number(d.ganancia) || 0);
      return { ...d, gasto_iva: giva, ventas_v: Math.round(v), ganancia: Number(d.ganancia) || 0, roas: d.roas === null || d.roas === undefined || !(giva > 0) ? null : Number(d.roas) };
    });
    const W = Math.max(caja.clientWidth, 300);
    const H1 = alto || 280, H2 = 132, GAP = 20, H = H1 + GAP + H2;
    const angosto = W < 480, m = { t: 26, r: angosto ? 30 : 66, b: 26, l: 66 };
    const svg = d3.select(caja).append('svg').attr('width', '100%').attr('viewBox', [0, 0, W, H]);
    const x = d3.scaleBand(dias.map((d) => d.fecha), [m.l, W - m.r]).padding(0.22);
    const paso = x.step(), cabe = paso >= 34, cabeR = paso >= 30;
    const vmax = Math.max(1, d3.max(dias, (d) => Math.max(d.ventas_v, d.gasto_iva)) || 1);
    const y = d3.scaleLinear([0, vmax * (cabe ? 1.16 : 1.04)], [H1 - m.b, m.t]).nice();
    const muted = tc('#8D9AB3'), linea0 = tc('rgba(255,255,255,.12)');
    const ejeX = (g, y0) => g.attr('transform', `translate(0,${y0})`).call(d3.axisBottom(x).tickValues(dias.filter((d, i) => i % Math.ceil(dias.length / Math.max(1, Math.floor((W - m.l - m.r) / 52))) === 0).map((d) => d.fecha)).tickFormat(fCorta).tickSize(0).tickPadding(9)).attr('font-size', null).attr('font-family', null).call((s) => s.select('.domain').attr('stroke', linea0));
    // Sombreado rojo difuso (sin bordes) en los días que cerraron en pérdida
    const sid = 'perd' + Math.random().toString(36).slice(2, 8);
    const defs = svg.append('defs');
    const gH = defs.append('linearGradient').attr('id', sid + 'h').attr('x1', 0).attr('x2', 1).attr('y1', 0).attr('y2', 0);
    [[0, 0], [0.5, 0.16], [1, 0]].forEach(([o, a]) => gH.append('stop').attr('offset', o).attr('stop-color', '#FB7185').attr('stop-opacity', a));
    const gV = defs.append('linearGradient').attr('id', sid + 'v').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    [[0, 0], [0.25, 1], [0.75, 1], [1, 0]].forEach(([o, a]) => gV.append('stop').attr('offset', o).attr('stop-color', '#fff').attr('stop-opacity', a));
    defs.append('mask').attr('id', sid + 'm').attr('maskContentUnits', 'objectBoundingBox').append('rect').attr('width', 1).attr('height', 1).attr('fill', `url(#${sid}v)`);
    svg.append('g').attr('pointer-events', 'none').selectAll('rect').data(dias.filter((d) => d.gasto_iva > 0 && d.ganancia < 0)).join('rect')
      .attr('x', (d) => x(d.fecha) + x.bandwidth() / 2 - paso * 0.7).attr('width', paso * 1.4).attr('y', m.t - 18).attr('height', H - m.t + 18 - m.b + 6)
      .attr('fill', `url(#${sid}h)`).attr('mask', `url(#${sid}m)`);
    // ----- Panel 1: ventas vs pauta -----
    svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', tc('rgba(255,255,255,.06)'));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => '$' + corto.format(v)).tickSize(0).tickPadding(8)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').remove());
    svg.append('text').attr('x', m.l).attr('y', 11).attr('fill', muted).attr('font-size', 11).attr('font-weight', 600).text('Pesos del día: lo que entró vs. lo que costó');
    svg.append('g').call((g) => ejeX(g, H1 - m.b));
    const bw = Math.max(2, Math.min(26, x.bandwidth() / 2 - 1));
    const g1 = svg.append('g');
    dias.forEach((d) => {
      const cx = x(d.fecha) + x.bandwidth() / 2;
      if (d.ventas_v > 0) g1.append('rect').attr('x', cx - bw - 1).attr('width', bw).attr('y', y(d.ventas_v)).attr('height', Math.max(1, y(0) - y(d.ventas_v))).attr('rx', 3).attr('fill', '#2DD4BF');
      if (d.gasto_iva > 0) g1.append('rect').attr('x', cx + 1).attr('width', bw).attr('y', y(d.gasto_iva)).attr('height', Math.max(1, y(0) - y(d.gasto_iva))).attr('rx', 3).attr('fill', '#F5B800');
      if (cabe && (d.gasto_iva > 0 || d.ventas_v > 0)) {
        const u = Math.round(d.ventas_v - d.gasto_iva);
        g1.append('text').attr('x', cx).attr('y', y(Math.max(d.ventas_v, d.gasto_iva)) - 6).attr('text-anchor', 'middle').attr('font-size', paso >= 52 ? 11 : 9.5).attr('font-weight', 700)
          .attr('style', 'fill:' + (u >= 0 ? '#2DD4BF' : '#FB7185')).text((u >= 0 ? '+' : '−') + '$' + corto.format(Math.abs(u)));
      }
    });
    // ----- Panel 2: ROAS del día -----
    const t2 = H1 + GAP, b2 = H - m.b;
    const rmax = Math.max(2.5, d3.max(dias, (d) => d.roas || 0) || 0);
    const y2 = d3.scaleLinear([0, rmax * (cabeR ? 1.12 : 1)], [b2, t2 + 14]).nice();
    svg.append('text').attr('x', m.l).attr('y', t2 + 4).attr('fill', muted).attr('font-size', 11).attr('font-weight', 600).text('ROAS del día (ventas ÷ pauta con IVA)');
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y2).tickValues([0, 1.1, 2].filter((v) => v <= y2.domain()[1])).tickFormat((v) => (v === 2 ? 'meta 2,0' : v === 1.1 ? 'apagar 1,1' : '0')).tickSize(0).tickPadding(8)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').remove()).call((g) => g.selectAll('text').attr('style', (v) => (v === 2 ? 'fill:#A3E635' : v === 1.1 ? 'fill:#FB7185' : '')));
    // Empate (1,0): lo que entró es igual a lo que costó la pauta. Va rotulado a la derecha para no chocar con «apagar 1,1»
    svg.append('text').attr('x', W - m.r + 6).attr('y', y2(1) + 4).attr('font-size', 11).attr('style', 'fill:' + tc('#E8EDF7')).text(angosto ? '1,0' : 'empate 1,0');
    [[2, '#A3E635'], [1.1, '#FB7185'], [1, tc('#E8EDF7')]].forEach(([v, c]) => svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y2(v)).attr('y2', y2(v)).attr('stroke', c).attr('stroke-opacity', 0.45).attr('stroke-dasharray', '4 4'));
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', b2).attr('y2', b2).attr('stroke', linea0);
    const colR = (r) => (r >= 2 ? '#A3E635' : r <= 1.1 ? '#FB7185' : tc('#E8EDF7'));
    const cxOf = (d) => x(d.fecha) + x.bandwidth() / 2;
    svg.append('path').attr('d', d3.line().defined((d) => d.roas !== null).x(cxOf).y((d) => y2(d.roas))(dias)).attr('fill', 'none').attr('stroke', tc('rgba(232,237,247,.35)')).attr('stroke-width', 1.5);
    const pts = dias.filter((d) => d.roas !== null);
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', cxOf).attr('cy', (d) => y2(d.roas)).attr('r', 4).attr('fill', (d) => colR(d.roas)).attr('stroke', tc('#0A1120')).attr('stroke-width', 1.5);
    if (cabeR) svg.append('g').selectAll('text').data(pts).join('text').attr('x', cxOf).attr('y', (d) => y2(d.roas) - 8).attr('text-anchor', 'middle').attr('font-size', paso >= 52 ? 10.5 : 9).attr('font-weight', 600).attr('style', (d) => 'fill:' + colR(d.roas)).text((d) => dec.format(d.roas));
    // ----- Interacción -----
    const resalte = svg.append('rect').attr('y', m.t - 18).attr('height', H - m.t + 18 - m.b + 6).attr('width', paso).attr('fill', tc('rgba(255,255,255,.05)')).attr('pointer-events', 'none').attr('opacity', 0);
    svg.append('rect').attr('x', m.l).attr('y', 0).attr('width', W - m.l - m.r).attr('height', H - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const [mx] = d3.pointer(ev);
        const d = dias.reduce((b, q) => (Math.abs(cxOf(q) - mx) < Math.abs(cxOf(b) - mx) ? q : b), dias[0]);
        resalte.attr('x', x(d.fecha) - (paso - x.bandwidth()) / 2).attr('opacity', 1);
        const u = Math.round(d.ventas_v - d.gasto_iva);
        mostrarTip(caja, mx * (caja.clientWidth / W), 20, [[fLarga(d.fecha), 'd'], ['Ventas ' + cop.format(d.ventas_v) + (d.ventas_n !== undefined ? ' (' + num.format(d.ventas_n || 0) + ')' : ''), '', '#2DD4BF'], ['Pauta con IVA ' + cop.format(d.gasto_iva), '', '#F5B800'], ['Utilidad ' + (u >= 0 ? '+' : '') + cop.format(u), u >= 0 ? 'ag-pos' : 'ag-neg'], ['ROAS ' + (d.roas === null ? '—' : dec.format(d.roas) + 'x'), '', d.roas === null ? null : colR(d.roas)], ['Conversaciones ' + num.format(d.conversaciones || 0), 'd']]);
      }).on('mouseleave', () => { resalte.attr('opacity', 0); ocultarTip(); });
  };

  // ---------- Gráfico de líneas ----------
  const COLORES = ['#F5B800', '#2DD4BF', '#60A5FA', '#FB7185', '#A3E635', '#C084FC', '#F97316', tc('#E8EDF7')];
  const lineas = (caja, dias, series, campo) => {
    caja.replaceChildren();
    const W = Math.max(caja.clientWidth, 300), H = 320, m = { t: 16, r: 18, b: 30, l: 62 };
    const vals = series.flatMap((s) => s.p.map((p) => p.v).filter((v) => v !== null));
    if (!vals.length) return;
    const y = d3.scaleLinear([Math.min(0, d3.min(vals)), Math.max(0, d3.max(vals))], [H - m.b, m.t]).nice();
    const x = d3.scalePoint(dias, [m.l, W - m.r]).padding(0.3);
    const svg = d3.select(caja).append('svg').attr('width', '100%').attr('viewBox', [0, 0, W, H]);
    const tf = (v) => (DINERO.includes(campo) ? '$' + corto.format(v) : /roas/.test(campo) ? dec.format(v) + 'x' : campo === 'pct_conv' ? num.format(v) + '%' : num.format(v));
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', tc('rgba(255,255,255,.06)'));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(tf).tickSize(0).tickPadding(8)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').remove());
    const cada = Math.ceil(dias.length / Math.max(1, Math.floor((W - m.l - m.r) / 52)));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(dias.filter((d, i) => i % cada === 0)).tickFormat(fCorta).tickSize(0).tickPadding(10)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').attr('stroke', tc('rgba(255,255,255,.12)')));
    series.forEach((s, i) => {
      const l = d3.line().defined((p) => p.v !== null).x((p) => x(p.f)).y((p) => y(p.v));
      svg.append('path').attr('d', l(s.p)).attr('fill', 'none').attr('stroke', COLORES[i % 8]).attr('stroke-width', 2).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round');
      svg.append('g').selectAll('circle').data(s.p.filter((p) => p.v !== null)).join('circle').attr('cx', (p) => x(p.f)).attr('cy', (p) => y(p.v)).attr('r', 2.5).attr('fill', COLORES[i % 8]);
    });
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const [mx] = d3.pointer(ev);
        const f = dias.reduce((b, d) => (Math.abs(x(d) - mx) < Math.abs(x(b) - mx) ? d : b), dias[0]);
        mostrarTip(caja, mx * (caja.clientWidth / W), 20, [[fLarga(f), 'd'], ...series.map((s, i) => { const p = s.p.find((q) => q.f === f); return [s.n + ': ' + fmt(campo, p ? p.v : null), '', COLORES[i % 8]]; })]);
      }).on('mouseleave', ocultarTip);
  };

  // ---------- Mapa (puntos, estilo Vexxa) ----------
  const mapa = window.MapaPuntos && window.MAPA_MUNDO ? window.MapaPuntos.crear($('mapa'), { alElegir: (n) => { paisSel = n; dibujar(); } }) : null;
  $('paises-chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { paisSel = b.dataset.pais || null; dibujar(); } });

  // ---------- Dibujo ----------
  function dibujar() {
    const p = dash.params();
    const fd = $('f-desde'), fh = $('f-hasta');
    if (fd !== document.activeElement) fd.value = p.desde || '';
    if (fh !== document.activeElement) fh.value = p.hasta || '';
    fd.max = HOY; fh.max = HOY;

    const R = dash.data('resumen'), okR = R.status === 'ok';
    const filas = okR ? R.data : [];
    if (okR) { try { aplicarReglasDavid(filas); } catch (e) { console.warn('reglas', e); } }
    const paises = dash.data('paises').status === 'ok' ? dash.data('paises').data : [];
    // Orden fijo de países en todas las pestañas y productos (los que no estén en la lista van al final, en orden alfabético)
    const ORDEN_FIJO = ['Colombia', 'Chile', 'México', 'Argentina', 'Venezuela', 'España'];
    const posPais = (x) => { const i = ORDEN_FIJO.findIndex((o) => o.localeCompare(x, 'es', { sensitivity: 'base' }) === 0); return i < 0 ? 99 : i; };
    const ORDEN = [...new Set(paises.map((x) => x.pais))].sort((a, c) => posPais(a) - posPais(c) || String(a).localeCompare(c, 'es'));
    if (paisSel && !ORDEN.includes(paisSel)) paisSel = null;
    const clave = paisSel ? 'pais|' + paisSel : 'total|todos';
    const sel = filas.find((f) => f.clave === clave);
    const tot = filas.find((f) => f.clave === 'total|todos');
    const rangoTxt = p.desde === p.hasta ? 'el ' + fLarga(p.desde) : 'del ' + fLarga(p.desde) + ' al ' + fLarga(p.hasta);

    // Takeaway
    const tk = $('takeaway'); tk.replaceChildren();
    // Con un país elegido, la frase de arriba habla solo de ese país; sin país, del total
    const tkf = paisSel ? sel : tot;
    const tkProd = { arte: 'Arte', peque: 'Devo', hilo: 'Hilo' }[window.idealabProducto ? window.idealabProducto.efectivo() : ''] || '';
    const tkPre = [tkProd, paisSel].filter(Boolean).join(' · ');
    if (okR && tkf && (tkf.gasto > 0 || tkf.ventas_total_cop > 0)) {
      tk.append((tkPre ? tkPre + ': ' : '') + (tkf.ganancia >= 0 ? 'vas en positivo ' : 'vas en pérdida ').replace(/^v/, tkPre ? 'v' : 'V') + rangoTxt + ': utilidad de ');
      const s = document.createElement('b'); s.dataset.source = 'resumen'; s.dataset.field = 'ganancia'; s.dataset.where = 'clave=' + enc(clave); s.textContent = cop.format(tkf.ganancia); s.className = tkf.ganancia >= 0 ? 'ag-pos' : 'ag-neg'; tk.append(s);
      tk.append(' con ROAS de ');
      const r2 = document.createElement('b'); r2.dataset.source = 'resumen'; r2.dataset.field = 'roas'; r2.dataset.where = 'clave=' + enc(clave); r2.textContent = fmt('roas', tkf.roas); tk.append(r2);
      tk.append('.');
    } else if (okR) tk.textContent = (tkProd ? tkProd + ': s' : 'S') + 'in gasto en Meta ' + (paisSel ? 'en ' + paisSel + ' ' : '') + rangoTxt + '.';
    else { const s = document.createElement('span'); s.className = 'dash-skeleton'; s.textContent = '—'; tk.append(s); }

    // Inicio
    const ar = $('a-res'); ar.classList.toggle('dash-skeleton', !okR); ar.textContent = tot ? 'Utilidad ' + cop.format(tot.ganancia) : '—';
    const camps = filas.filter((f) => f.nivel === 'campana');
    $('a-camp').textContent = okR ? num.format(camps.filter((c) => c.recomendacion === 'Escalar').length) + ' para escalar · ' + num.format(camps.filter((c) => c.recomendacion === 'Apagar').length) + ' para apagar' : '—';
    const PG = dash.data('paginas_uso');
    $('a-pag').textContent = PG.status === 'ok' ? num.format(PG.data.length) + ' páginas · ' + num.format(PG.data.filter((x) => x.pautando === 'Sí').length) + ' pautando' : '—';

    if (vista === 'resumen') dibujarResumen(filas, okR, sel, clave, ORDEN, rangoTxt);
    if (vista === 'campanas') dibujarCampanas(filas, okR, ORDEN, rangoTxt);
    if (vista === 'graficas') dibujarGraficas(ORDEN);
    if (vista === 'paginas' || vista === 'numeros') dibujarPaginas();
    if (vista === 'contabilidad') dibujarContabilidad();
    if (vista === 'config') dibujarConfig();
    if (vista === 'creativos') dibujarCreativos();
    const CRd = dash.data('creativos'); if ($('a-cr')) $('a-cr').textContent = CRd.status === 'ok' ? num.format(CRd.data.filter((x) => x.tipo === 'Imagen').length) + ' imágenes · ' + num.format(CRd.data.filter((x) => x.tipo === 'Video').length) + ' videos' : '—';
  }

  function dibujarResumen(filas, okR, sel, clave, ORDEN, rangoTxt) {
    // Chips
    const ch = $('paises-chips'); ch.replaceChildren();
    [['', 'Todos los países'], ...ORDEN.map((x) => [x, x])].forEach(([v, n]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn'; b.dataset.pais = v; b.textContent = n; b.setAttribute('aria-pressed', String((paisSel || '') === v)); ch.appendChild(b); });
    document.querySelectorAll('[data-k]').forEach((el) => {
      el.dataset.where = 'clave=' + enc(clave);
      el.classList.toggle('dash-skeleton', !okR);
      el.textContent = okR && sel ? fmt(el.dataset.k, sel[el.dataset.k]) : '—';
      if (el.dataset.k === 'ganancia') { el.classList.toggle('ag-pos', !!sel && sel.ganancia > 0); el.classList.toggle('ag-neg', !!sel && sel.ganancia < 0); }
    });
    // Una sola fuente de gasto: si el día a día no cuadra con el total que Meta da para el rango, se avisa en la tarjeta de pauta
    const kg = document.querySelector('[data-k="gasto_iva"]'), sg = kg && kg.parentElement.querySelector('.s'), tg = (filas || []).find((x) => x.nivel === 'total');
    if (sg) { const d = okR && tg && tg.dif_fuente; sg.textContent = d ? '⚠ Meta da ' + num.format(tg.gasto_meta_rango) + ' de gasto para el rango y el día a día ' + num.format(tg.gasto_meta_rango + d) + '. Toca «Actualizar datos».' : 'gasto en Meta × 1,19'; sg.classList.toggle('ag-neg', !!d); }
    // Ventas separadas: producto principal (con anuncio) y ORDER (sin anuncio)
    $('k-ventas-s').textContent = okR && sel ? 'Principal ' + num.format(Math.max(0, (sel.ventas_total_n || 0) - (sel.sin_atrib_n || 0))) + ' · ORDER ' + num.format(sel.sin_atrib_n || 0) + (sel.sin_tasa_n ? ' · ⚠ ' + num.format(sel.sin_tasa_n) + ' sin tasa de cambio (no suman)' : '') : 'número de ventas';
    // Facturación en moneda local y tasa usada (solo con un país elegido que no venda en COP)
    const kl = $('k-fact-local');
    const conLocal = okR && sel && sel.moneda && sel.moneda !== 'COP';
    kl.hidden = !conLocal;
    if (conLocal) {
      kl.dataset.where = 'clave=' + enc(clave);
      $('k-fact-loc-v').textContent = fLocal(sel.ventas_local, sel.moneda);
      $('k-fact-tasa').textContent = sel.tasa ? 'Tasa usada: 1 ' + sel.moneda + ' = ' + fTasa(sel.tasa) + ' COP' + (sel.tasa_real ? ' (hoja ' + fTasa(sel.tasa_real) + ' − ' + num.format(sel.colchon_tasa) + '%)' : '') : 'Sin tasa para ' + sel.moneda + ' en la pestaña Tasas';
    }
    $('k-margen').textContent = 'ventas − pauta con IVA' + (okR && sel && sel.margen !== null ? ' · margen ' + num.format(sel.margen) + ' %' : '');
    // Si se cambió el rango y aún no llega lo de Meta, las cifras en pantalla son del rango anterior: se atenúan hasta que lleguen
    const pr = dash.params();
    window.IdealabResumen.pintar({ p: pr, pais: paisSel, HOY, okR, okV: dash.data('ventas_cop').status === 'ok', sel, rangoTxt, mostrarTip, ocultarTip, espera: okR && !!filas.length && (filas[0].desde !== pr.desde || filas[0].hasta !== pr.hasta) });

    // Combo
    const caja = $('combo');
    const D = dash.data('diario');
    const p = dash.params();
    if (fallaEn(caja, ['diario']) === 'ok') {
      const nivel = paisSel ? 'pais' : 'total', id = paisSel || 'todos';
      const dias = [];
      for (let f = p.desde; f <= p.hasta; f = sumar(f, 1)) {
        const r = D.data.find((x) => x.fecha === f && x.nivel === nivel && x.id === id);
        dias.push(r || { fecha: f, gasto_iva: 0, ganancia: 0, roas: null, conversaciones: 0 });
      }
      combo(caja, dias);
    }
    const lec = $('lectura'); lec.replaceChildren(); const b = document.createElement('b'); b.textContent = 'LECTURA'; lec.append(b);
    if (okR && sel) {
      const sp = document.createElement('span');
      const peor = filas.filter((f) => f.nivel === 'campana' && (!paisSel || f.pais === paisSel) && f.gasto > 0).sort((a, c) => a.ganancia - c.ganancia)[0];
      const mejor = filas.filter((f) => f.nivel === 'campana' && (!paisSel || f.pais === paisSel) && f.gasto > 0).sort((a, c) => c.ganancia - a.ganancia)[0];
      sp.textContent = (paisSel ? paisSel + ': ' : '') + 'utilidad de ' + cop.format(sel.ganancia) + ' con ROAS de ' + fmt('roas', sel.roas) + ' ' + rangoTxt + (sel.ganancia >= 0 ? ' — vas en positivo.' : ' — vas en pérdida.') +
        (sel.conversaciones ? ' De ' + num.format(sel.conversaciones) + ' conversaciones salieron ' + num.format(sel.ventas_n) + ' ventas atribuidas (' + fmt('pct_conv', sel.pct_conv) + ').' : '') +
        (mejor ? ' Mejor campaña: ' + mejor.nombre + ' (' + cop.format(mejor.ganancia) + ').' : '') + (peor && peor !== mejor && peor.ganancia < 0 ? ' La que más pierde: ' + peor.nombre + ' (' + cop.format(peor.ganancia) + ').' : '');
      lec.append(sp);
    } else { const s = document.createElement('span'); s.className = 'dash-skeleton'; s.textContent = '—'; lec.append(s); }

    // Mapa
    if (mapa) mapa.actualizar(okR ? filas.filter((f) => f.nivel === 'pais' && ORDEN.includes(f.pais)) : [], paisSel);

    // Tabla países
    const pf = filas.filter((f) => f.nivel === 'pais').sort((a, c) => ORDEN.indexOf(a.pais) - ORDEN.indexOf(c.pais));
    const t = $('t-paises');
    if (!okR) { t.replaceChildren(); return; }
    const tot = filas.find((f) => f.clave === 'total|todos');
    tabla(t, [['nombre', 'País'], ['ventas_total_n', 'Ventas', 'num'], ['ventas_total_cop', 'Facturación', 'num'], ['ventas_local', 'Facturación local', 'num'], ['tasa', 'Tasa usada (COP)', 'num'], ['gasto_iva', 'Pauta IVA', 'num'], ['ganancia', 'Utilidad', 'num'], ['roas', 'ROAS', 'num'], ['conversaciones', 'Conv.', 'num'], ['pct_conv', '% conv.', 'num']], tot ? [...pf, tot] : pf, {
      rowClass: (f) => (f.nivel === 'total' ? 'tot' : ''),
      celda: (td, c, f) => {
        if (c === 'ventas_local') { td.textContent = f.moneda && f.moneda !== 'COP' ? fLocal(f.ventas_local, f.moneda) : '—'; return true; }
        if (c === 'tasa') { td.textContent = f.moneda && f.moneda !== 'COP' ? fTasa(f.tasa) : '—'; if (f.tasa_real && f.moneda !== 'COP') td.title = 'Hoja: ' + fTasa(f.tasa_real) + ' COP · con colchón de ' + num.format(f.colchon_tasa) + '%'; return true; }
        return false;
      },
    });
    const tr0 = pf.find((f) => f.moneda && f.moneda !== 'COP');
    $('pais-nota').textContent = 'Del periodo elegido. La facturación en pesos usa la misma tasa del cierre que Contabilidad: una sola tasa por país y periodo de cierre (mes desde diciembre de 2026) (la puesta a mano o la de la pestaña Tasas rebajada ' + num.format(tr0 ? tr0.colchon_tasa : 0) + '% al cierre). La utilidad aquí es ventas − pauta con IVA; los gastos se restan en Contabilidad.';
  }

  // ---------- Presupuesto diario editable ----------
  // Dónde vive el presupuesto: en la campaña (CBO) o, si la campaña no tiene, en su único conjunto activo.
  const destinoPresupuesto = (f) => {
    if (f.presupuesto_tipo === 'Conjunto' && f.conjunto_id) return { nivel: 'conjunto', id: f.conjunto_id, nombre: f.conjunto || f.nombre };
    if (f.presupuesto_tipo === 'Campaña') return { nivel: 'campana', id: f.campana_id, nombre: f.nombre };
    const J = dash.data('meta_conjuntos');
    const act = J.status === 'ok' ? J.data.filter((j) => j.campana_id === f.campana_id && j.estado === 'ACTIVE' && j.presupuesto) : [];
    if (act.length === 1) return { nivel: 'conjunto', id: act[0].conjunto_id, nombre: act[0].conjunto };
    return null;
  };
  let presEdicion = null;
  const celdaPresupuesto = (td, f) => {
    const dest = destinoPresupuesto(f);
    if (presEdicion !== f.clave) {
      const v = document.createElement('span'); v.textContent = fmt('presupuesto', f.presupuesto); td.appendChild(v);
      if (dest) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-x ag-edit'; b.textContent = 'Editar'; b.title = 'Cambiar el presupuesto diario' + (dest.nivel === 'conjunto' ? ' del conjunto ' + dest.nombre : '');
        b.addEventListener('click', (ev) => { ev.stopPropagation(); presEdicion = f.clave; dibujar(); });
        td.appendChild(b);
      } else if (f.presupuesto) td.title = 'El presupuesto está repartido en varios conjuntos: cámbialo en Meta o pídemelo en un chat.';
      return;
    }
    const caja = document.createElement('div'); caja.className = 'ag-pres';
    const inp = document.createElement('input'); inp.type = 'number'; inp.min = '1000'; inp.step = '1000'; inp.className = 'ag-in'; inp.value = f.presupuesto || ''; inp.setAttribute('aria-label', 'Nuevo presupuesto diario (COP)');
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = 'Guardar';
    const no = document.createElement('button'); no.type = 'button'; no.className = 'ag-x'; no.textContent = 'Cancelar';
    no.addEventListener('click', () => { presEdicion = null; dibujar(); });
    ok.addEventListener('click', async () => {
      const valor = Math.round(Number(inp.value));
      if (!(valor >= 1000)) { avisar('pres-msg', 'Escribe un presupuesto diario de al menos $1.000.', false); return; }
      if (ok.dataset.seguro !== '1') { ok.dataset.seguro = '1'; ok.textContent = '¿Cambiar a ' + cop.format(valor) + '? Toca otra vez'; setTimeout(() => { ok.dataset.seguro = ''; ok.textContent = 'Guardar'; }, 5000); return; }
      ok.disabled = true; ok.textContent = 'Guardando…';
      await guardarPresupuesto(f, dest, valor);
      presEdicion = null; dibujar();
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok.click(); if (e.key === 'Escape') no.click(); });
    caja.append(inp, ok, no); td.appendChild(caja);
    setTimeout(() => inp.focus(), 0);
  };
  const guardarPresupuesto = async (f, dest, valor) => {
    const anterior = f.presupuesto;
    try {
      // 1) Directo en Meta, si el servidor tiene la acción «presupuesto»
      await window.idealabEnviar({ accion: 'presupuesto', nivel: dest.nivel, id: dest.id, presupuesto: valor, cuenta: f.cuenta || '', nombre: dest.nombre });
      avisar('pres-msg', 'Presupuesto de ' + f.nombre + ' cambiado en Meta: ' + cop.format(anterior || 0) + ' → ' + cop.format(valor) + '.', true);
      dash.refresh('meta_campanas');
      return;
    } catch (e) {
      // Meta rechazó el cambio (ej. presupuesto muy bajo): se muestra tal cual, no se anota
      if (/^Meta:/.test(String(e.message))) { avisar('pres-msg', 'Meta no aceptó el cambio: ' + String(e.message).replace(/^Meta:\s*/, ''), false); return; }
    }
    // 2) El servidor aún no tiene la acción: queda anotado en Cambios_programados para aplicarlo
    try {
      const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
      await escribir('append_values', { range: 'Cambios_programados!A1:J1', values: [[hoy, f.cuenta || '', dest.nivel === 'campana' ? 'campaña' : 'conjunto', dest.id, dest.nombre, 'presupuesto', valor, 'ahora', 'Pendiente', 'desde la app (antes ' + (anterior || '—') + ')']] });
      avisar('pres-msg', 'Anotado en Cambios_programados: ' + f.nombre + ' a ' + cop.format(valor) + '. Se aplica cuando el servidor tenga la función de presupuesto, o pídemelo en un chat.', true);
      dash.refresh('cambios');
    } catch (e2) { avisar('pres-msg', textoError(e2), false); }
  };

  // ---------- Apagar campaña desde la tabla ----------
  // Igual que el presupuesto: botón con doble toque de confirmación; se aplica directo en Meta (acción «meta_apagar» del servidor).
  const apagadas = {};
  const celdaEstado = (td, f) => {
    const off = apagadas[f.campana_id];
    const v = document.createElement('span'); v.textContent = off ? 'Pausada' : f.estado_meta || '—'; td.appendChild(v);
    td.className = f.activa && !off ? 'e-act' : 'e-pau';
    if (!f.activa || off || !f.campana_id) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-x ag-edit ag-apagar'; b.textContent = 'Apagar'; b.title = 'Apagar (pausar) la campaña en Meta';
    b.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = '¿Apagar? Toca otra vez'; setTimeout(() => { if (!b.disabled) { b.dataset.seguro = ''; b.textContent = 'Apagar'; } }, 5000); return; }
      b.disabled = true; b.textContent = 'Apagando…';
      try {
        await window.idealabEnviar({ accion: 'meta_apagar', nivel: 'campana', id: String(f.campana_id), cuenta: f.cuenta || '', nombre: f.nombre || '' });
        apagadas[f.campana_id] = true;
        avisar('pres-msg', 'Campaña ' + f.nombre + ' apagada en Meta.', true);
        dash.refresh('meta_campanas');
        dibujar();
      } catch (e) {
        avisar('pres-msg', 'No se pudo apagar ' + f.nombre + ': ' + String(e.message || e).replace(/^Meta:\s*/, 'Meta dice: '), false);
        b.disabled = false; b.dataset.seguro = ''; b.textContent = 'Apagar';
      }
    });
    td.appendChild(b);
  };

  // ---------- Ventas por hora del día ----------
  const HORAS = [...Array(24).keys()];
  const fHora = (h) => String(h).padStart(2, '0') + ':00';
  const barrasHora = (caja, datos) => {
    caja.replaceChildren();
    const W = Math.max(caja.clientWidth, 300), H = 280, m = { t: 22, r: 16, b: 30, l: 56 };
    const svg = d3.select(caja).append('svg').attr('width', '100%').attr('viewBox', [0, 0, W, H]);
    const x = d3.scaleBand(HORAS, [m.l, W - m.r]).padding(0.22);
    const y = d3.scaleLinear([0, Math.max(1, d3.max(datos, (d) => d.cop) || 1) * 1.1], [H - m.b, m.t]).nice();
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', tc('rgba(255,255,255,.06)'));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => '$' + corto.format(v)).tickSize(0).tickPadding(8)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').remove());
    const cada = W < 520 ? 3 : W < 800 ? 2 : 1;
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(HORAS.filter((h) => h % cada === 0)).tickFormat((h) => String(h).padStart(2, '0') + 'h').tickSize(0).tickPadding(10)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').attr('stroke', tc('rgba(255,255,255,.12)')));
    const top = d3.max(datos, (d) => d.cop) || 0;
    svg.append('g').selectAll('rect').data(datos).join('rect').attr('x', (d) => x(d.h)).attr('width', x.bandwidth()).attr('y', (d) => y(d.cop)).attr('height', (d) => Math.max(d.cop ? 1 : 0, y(0) - y(d.cop))).attr('rx', 3)
      .attr('fill', '#F5B800').attr('fill-opacity', (d) => (top && d.cop === top ? 1 : 0.55));
    svg.append('g').selectAll('text').data(datos.filter((d) => d.n)).join('text').attr('x', (d) => x(d.h) + x.bandwidth() / 2).attr('y', (d) => y(d.cop) - 6).attr('text-anchor', 'middle')
      .attr('font-size', x.bandwidth() >= 14 ? 11 : 9).attr('font-weight', 700).attr('style', 'fill:#2DD4BF').text((d) => num.format(d.n));
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const [mx] = d3.pointer(ev); const i = Math.max(0, Math.min(23, Math.floor((mx - m.l) / x.step())));
        const d = datos[i];
        mostrarTip(caja, mx * (caja.clientWidth / W), 20, [[fHora(d.h) + ' – ' + fHora((d.h + 1) % 24), 'd'], ['Facturación ' + cop.format(d.cop), '', '#F5B800'], ['Ventas ' + num.format(d.n), '', '#2DD4BF']]);
      }).on('mouseleave', ocultarTip);
  };
  let horasCamp = '';
  const dibujarHoras = (filas, rangoTxt) => {
    const sel = $('horas-camp');
    const camps = filas.filter((f) => f.nivel === 'campana' && (!paisSel || f.pais === paisSel) && f.ventas_n > 0).sort((a, b) => b.ventas_cop - a.ventas_cop);
    if (horasCamp && !camps.some((c) => c.campana_id === horasCamp)) horasCamp = '';
    const firma = camps.map((c) => c.campana_id).join(',');
    if (sel.dataset.firma !== firma) { sel.replaceChildren(new Option(paisSel ? 'Todas las campañas de ' + paisSel : 'Todas las campañas', ''), ...camps.map((c) => new Option(c.nombre, c.campana_id))); sel.dataset.firma = firma; }
    sel.value = horasCamp;
    const caja = $('horas');
    if (fallaEn(caja, ['ventas_cop', 'resumen']) !== 'ok') return;
    const p = dash.params();
    const anuncios = {}; filas.filter((f) => f.nivel === 'anuncio').forEach((a) => { anuncios[a.ad_id] = a; });
    const vs = dash.data('ventas_cop').data.filter((v) => v.fecha >= p.desde && v.fecha <= p.hasta && v.valor_cop && (() => {
      const a = anuncios[v.ad_id];
      if (horasCamp) return a && a.campana_id === horasCamp;
      return !paisSel || (a ? a.pais === paisSel : v.pais === paisSel);
    })());
    const conHora = vs.filter((v) => v.hora !== null && v.hora !== undefined);
    const datos = HORAS.map((h) => ({ h, n: 0, cop: 0 }));
    conHora.forEach((v) => { datos[v.hora].n += 1; datos[v.hora].cop += v.valor_cop; });
    const quien = horasCamp ? (camps.find((c) => c.campana_id === horasCamp) || {}).nombre : paisSel ? paisSel : 'todos los países';
    $('horas-nota').textContent = 'Ventas ' + rangoTxt + ' de ' + quien + ', por la hora registrada en la hoja de ventas.' + (vs.length > conHora.length ? ' ' + num.format(vs.length - conHora.length) + ' ventas sin hora no se cuentan.' : '');
    const lec = $('horas-lectura'); lec.replaceChildren(); const b = document.createElement('b'); b.textContent = 'LECTURA'; lec.append(b);
    const sp = document.createElement('span');
    if (!conHora.length) { caja.replaceChildren(); const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = 'Sin ventas con hora en este periodo.'; caja.appendChild(e); sp.textContent = '—'; lec.append(sp); return; }
    barrasHora(caja, datos);
    const mejorN = [...datos].sort((a, c) => c.n - a.n || c.cop - a.cop)[0];
    const mejorC = [...datos].sort((a, c) => c.cop - a.cop)[0];
    // Franja de 3 horas seguidas con más ventas
    let fr = 0, frN = -1; HORAS.forEach((h) => { const s = datos[h].n + datos[(h + 1) % 24].n + datos[(h + 2) % 24].n; if (s > frN) { frN = s; fr = h; } });
    sp.textContent = 'La hora con más ventas es ' + fHora(mejorN.h) + '–' + fHora((mejorN.h + 1) % 24) + ' (' + num.format(mejorN.n) + ' ventas, ' + cop.format(mejorN.cop) + ').' +
      (mejorC.h !== mejorN.h ? ' La que más factura es ' + fHora(mejorC.h) + ' (' + cop.format(mejorC.cop) + ').' : '') +
      ' La mejor franja de 3 horas va de ' + fHora(fr) + ' a ' + fHora((fr + 3) % 24) + ' con ' + num.format(frN) + ' de ' + num.format(conHora.length) + ' ventas (' + num.format(Math.round((frN / conHora.length) * 100)) + '%).';
    lec.append(sp);
  };

  // ---------- Detalle día a día de una campaña (cuando el rango tiene varios días) ----------
  const detalleCampana = (tb, f, filas, ncols) => {
    const p = dash.params();
    if (!p.desde || !p.hasta || p.desde === p.hasta) return;
    const tr = tb.insertRow(); tr.className = 'sub det';
    const td = tr.insertCell(); td.colSpan = ncols;
    const box = document.createElement('div'); box.className = 'cd-box';
    const scroller = td.closest('.ag-scroll');
    if (scroller) box.style.width = Math.max(280, scroller.clientWidth - 24) + 'px';
    td.appendChild(box);
    const D = dash.data('diario');
    if (D.status !== 'ok') { box.textContent = 'Cargando el día a día…'; return; }
    const anuncios = new Set(filas.filter((a) => a.nivel === 'anuncio' && a.campana_id === f.campana_id).map((a) => a.ad_id));
    const ventasDia = {};
    dash.data('ventas_cop').data.filter((v) => anuncios.has(v.ad_id) && v.fecha >= p.desde && v.fecha <= p.hasta && v.valor_cop).forEach((v) => {
      const x = (ventasDia[v.fecha] = ventasDia[v.fecha] || { n: 0, cop: 0, loc: 0 });
      x.n += 1; x.cop += v.valor_cop; x.loc += v.moneda === f.moneda ? v.valor_local : f.tasa ? v.valor_cop / f.tasa : 0;
    });
    const dias = [];
    for (let d = p.desde; d <= p.hasta; d = sumar(d, 1)) {
      const r = D.data.find((x) => x.fecha === d && x.nivel === 'campana' && x.id === f.campana_id) || { fecha: d, gasto: 0, gasto_iva: 0, ganancia: 0, roas: null, conversaciones: 0, ventas_cop: 0, ventas_n: 0, pct_conv: null };
      const v = ventasDia[d] || { n: 0, cop: 0, loc: 0 };
      dias.push({ ...r, fecha: d, ventas_n: Math.max(r.ventas_n || 0, v.n), ventas_local: v.loc, costo_compra: (r.ventas_n || v.n) > 0 ? Math.round(r.gasto_iva / (r.ventas_n || v.n)) : null });
    }
    const h = document.createElement('div'); h.className = 'cd-h';
    const t1 = document.createElement('b'); t1.textContent = 'Día a día · ' + f.nombre;
    const t2 = document.createElement('span'); t2.textContent = fLarga(p.desde) + ' al ' + fLarga(p.hasta);
    h.append(t1, t2); box.appendChild(h);
    const ley = document.createElement('div'); ley.className = 'ag-legend'; ley.innerHTML = '<span><i style="background:var(--ag-teal)"></i>Ventas del día</span><span><i style="background:var(--ag-gold)"></i>Pauta con IVA</span><span>Número encima = utilidad del día</span><span><i style="background:#A3E635"></i>ROAS ≥ 2</span><span><i style="background:#FB7185"></i>ROAS ≤ 1,1 · día en pérdida</span>'; box.appendChild(ley);
    const ch = document.createElement('div'); ch.className = 'ag-chart'; box.appendChild(ch);
    requestAnimationFrame(() => { try { combo(ch, dias); } catch (e) { console.error(e); } });
    // Lectura
    const conG = dias.filter((d) => d.gasto > 0);
    const lec = document.createElement('div'); lec.className = 'ag-lectura'; const lb = document.createElement('b'); lb.textContent = 'LECTURA'; const sp = document.createElement('span'); lec.append(lb, sp);
    if (conG.length) {
      const mejor = [...conG].sort((a, b) => b.ganancia - a.ganancia)[0], peor = [...conG].sort((a, b) => a.ganancia - b.ganancia)[0];
      const pos = conG.filter((d) => d.ganancia > 0).length;
      const mitad = Math.ceil(conG.length / 2), a1 = conG.slice(0, mitad), a2 = conG.slice(mitad);
      const roasDe = (arr) => { const g = arr.reduce((s, x) => s + x.gasto_iva, 0), v = arr.reduce((s, x) => s + x.ventas_cop, 0); return g > 0 ? v / g : null; };
      const r1 = roasDe(a1), r2 = roasDe(a2);
      let tend = '';
      if (a2.length && r1 !== null && r2 !== null) tend = r2 > r1 * 1.1 ? ' Va mejorando: el ROAS pasó de ' + dec.format(r1) + 'x a ' + dec.format(r2) + 'x en la segunda mitad.' : r2 < r1 * 0.9 ? ' Va bajando: el ROAS pasó de ' + dec.format(r1) + 'x a ' + dec.format(r2) + 'x en la segunda mitad (posible desgaste).' : ' Se mantiene estable (ROAS ' + dec.format(r1) + 'x → ' + dec.format(r2) + 'x).';
      sp.textContent = 'Pautó ' + num.format(conG.length) + ' de ' + num.format(dias.length) + ' días y ' + num.format(pos) + ' cerraron en positivo. Mejor día: ' + fLarga(mejor.fecha) + ' (' + cop.format(mejor.ganancia) + ', ROAS ' + fmt('roas', mejor.roas) + ').' + (peor !== mejor && peor.ganancia < 0 ? ' Peor día: ' + fLarga(peor.fecha) + ' (' + cop.format(peor.ganancia) + ').' : '') + tend;
    } else sp.textContent = 'No tuvo gasto en estos días.';
    box.appendChild(lec);
    // Tabla por día
    const sc = document.createElement('div'); sc.className = 'ag-scroll'; const t = document.createElement('table'); t.className = 'ag-table'; sc.appendChild(t); box.appendChild(sc);
    const local = f.moneda && f.moneda !== 'COP';
    tabla(t, [['fecha', 'Día'], ['gasto_iva', 'Pauta IVA', 'num'], ['conversaciones', 'Conv.', 'num'], ['ventas_n', 'Ventas', 'num'], ['pct_conv', '% conv.', 'num'], ['costo_compra', 'Costo/compra', 'num'], ...(local ? [['ventas_local', 'Facturación local', 'num']] : []), ['ventas_cop', 'Facturación COP', 'num'], ['ganancia', 'Utilidad', 'num'], ['roas', 'ROAS', 'num']], [...dias].reverse(), {
      key: 'fecha',
      celda: (c, cc, d) => { if (cc === 'fecha') { c.textContent = fCorta(d.fecha) + ' · ' + ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][new Date(d.fecha + 'T12:00:00Z').getUTCDay()]; return true; } if (cc === 'ventas_local') { c.textContent = fLocal(d.ventas_local, f.moneda); return true; } return false; },
      rowClass: (d) => (d.gasto > 0 ? '' : 'cd-vacio'),
    });
  };

  // ---------- Reglas de David para decidir qué hacer con cada campaña (día a día, no el promedio del rango) ----------
  // Apagar: ROAS ≤ 1,1 los últimos 3 días con gasto (sea testeo o escala).
  // Subir presupuesto: testeo o escala con ROAS ≥ 2 los últimos 2 días · Escalar (sacar escala con ESC): testeo con ROAS ≥ 2 los últimos 3 días.
  // Si no, Mantener. Hoy solo cuenta desde el cierre de las 9 p. m. (antes el día va a medias).
  const REGLA_APAGAR = window.IDEALAB_REGLAS.ROAS_APAGAR, REGLA_ESCALAR = window.IDEALAB_REGLAS.ROAS_META, DIAS_APAGAR = 3, DIAS_ESCALAR = 2;
  const esEscala = (nombre) => /(^|[_\s-])ESC/i.test(nombre || '');
  let idxReglas = null, idxReglasFirma = '';
  const indiceDias = () => {
    const D = dash.data('meta_dias'), V = dash.data('ventas_cop');
    if (D.status !== 'ok' || V.status !== 'ok') return null;
    const firma = D.data.length + '|' + V.data.length + '|' + HOY;
    if (idxReglas && idxReglasFirma === firma) return idxReglas;
    const adCamp = {}, porCamp = {};
    D.data.forEach((r) => {
      adCamp[r.ad_id] = r.campana_id;
      const c = (porCamp[r.campana_id] = porCamp[r.campana_id] || {}); const x = (c[r.fecha] = c[r.fecha] || { gasto: 0, ventas_cop: 0, ventas_n: 0 });
      x.gasto += Number(r.gasto) || 0;
    });
    V.data.forEach((v) => {
      const cid = v.ad_id && adCamp[v.ad_id]; if (!cid || !v.valor_cop) return;
      const x = (porCamp[cid][v.fecha] = porCamp[cid][v.fecha] || { gasto: 0, ventas_cop: 0, ventas_n: 0 }); x.ventas_cop += v.valor_cop; x.ventas_n += 1;
    });
    idxReglas = porCamp; idxReglasFirma = firma; return porCamp;
  };
  const reglaDavid = (campId, nombre) => {
    const idx = indiceDias(); if (!idx) return null;
    const dias = idx[campId] || {};
    const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', hour12: false }).format(new Date()));
    const serie = Object.keys(dias).filter((d) => dias[d].gasto > 0 && (d < HOY || (d === HOY && hora >= 21))).sort()
      .map((d) => { const g = dias[d].gasto * window.IDEALAB_REGLAS.IVA; return { fecha: d, roas: Math.round((dias[d].ventas_cop / g) * 100) / 100 }; });
    const ult = (n) => serie.slice(-n);
    const esc = esEscala(nombre);
    const txt = ult(4).map((d) => fCorta(d.fecha) + ' ' + dec.format(d.roas)).join(' · ');
    let accion = 'Mantener', porque;
    if (serie.length < DIAS_ESCALAR) { accion = 'Datos insuficientes'; porque = 'Lleva menos de ' + DIAS_ESCALAR + ' días cerrados con gasto.'; }
    else if (serie.length >= DIAS_APAGAR && ult(DIAS_APAGAR).every((d) => d.roas <= REGLA_APAGAR)) { accion = 'Apagar'; porque = DIAS_APAGAR + ' días seguidos con ROAS ≤ 1,1.'; }
    else if (!esc && serie.length >= 3 && ult(3).every((d) => d.roas >= REGLA_ESCALAR)) { accion = 'Escalar'; porque = '3 días seguidos con ROAS ≥ 2: sacar la escala (duplicar la campaña con ESC en el nombre) y mantener este testeo en su presupuesto.'; }
    else if (ult(DIAS_ESCALAR).every((d) => d.roas >= REGLA_ESCALAR)) { accion = 'Subir presupuesto'; porque = DIAS_ESCALAR + ' días seguidos con ROAS ≥ 2: subir presupuesto' + (esc ? '.' : ' (es testeo; si cumple 3 días, sacar la escala).'); }
    else {
      let malos = 0; for (let i = serie.length - 1; i >= 0 && serie[i].roas <= REGLA_APAGAR; i--) malos++;
      porque = malos ? malos + ' día' + (malos > 1 ? 's' : '') + ' seguido' + (malos > 1 ? 's' : '') + ' con ROAS ≤ 1,1: si llega a 3, apagar.' : 'No cumple 3 días ≤ 1,1 ni 2 días ≥ 2.';
    }
    return { accion, porque, racha: txt, tipo: esc ? 'Escala' : 'Testeo' };
  };
  // Pone la acción según las reglas en cada campaña (y guarda el porqué para mostrarlo al pasar el mouse)
  const aplicarReglasDavid = (filas) => {
    filas.forEach((f) => {
      if (f.nivel !== 'campana' || !f.campana_id) return;
      const r = reglaDavid(f.campana_id, f.nombre); if (!r) return;
      f.recomendacion = r.accion; f.regla_porque = r.porque; f.regla_racha = r.racha; f.tipo_camp = r.tipo;
    });
  };

  // ---------- Evaluar cada anuncio de una campaña en las fechas que elijas (por ejemplo, un testeo del 3 al 14 de nov) ----------
  // Los datos se piden en vivo a Meta para ese rango exacto (no se estiman) y las ventas se cruzan por Ad ID.
  const evalAds = {}; // campana_id → { desde, hasta, estado: 'cargando'|'ok'|'error', filas, avisos, hora, msg }
  const tasaDel = (mon, fecha) => {
    if (!mon || mon === 'COP') return 1;
    // La misma tasa única de Contabilidad para el periodo de esa fecha (no la del día)
    return window.idealabTasaUnica ? window.idealabTasaUnica(mon, null, fecha) : null;
  };
  const inicioCampana = (campId) => { const D = dash.data('meta_dias'); const fs = D.status === 'ok' ? D.data.filter((r) => r.campana_id === campId && r.gasto > 0).map((r) => r.fecha).sort() : []; return fs[0] || null; };
  const correrEvalAds = async (f, desde, hasta) => {
    const id = f.campana_id;
    const abiertoAntes = evalAds[id] && evalAds[id].abierto;
    evalAds[id] = { desde, hasta, estado: 'cargando', abierto: abiertoAntes }; dibujar();
    try {
      const j = await window.idealabPedir({ accion: 'meta_dia', desde, hasta });
      const filasDia = (j.filas || []).filter((r) => String(r.campana_id) === String(id));
      const ads = {};
      let sinTasa = false;
      filasDia.forEach((r) => {
        const t = tasaDel(r.moneda || 'COP', r.fecha); if (t === null) sinTasa = true;
        const a = (ads[r.ad_id] = ads[r.ad_id] || { clave: r.ad_id, ad_id: r.ad_id, nombre: r.anuncio, conjunto: r.conjunto, gasto: 0, conversaciones: 0, dias: new Set(), primero: null, ultimo: null, porDia: {} });
        const gCop = (Number(r.gasto) || 0) * (t || 0), cv = Number(r.conversaciones) || 0;
        a.gasto += gCop; a.conversaciones += cv;
        if (r.fecha) { const x = (a.porDia[r.fecha] = a.porDia[r.fecha] || { gasto: 0, conversaciones: 0, ventas_n: 0, ventas_cop: 0 }); x.gasto += gCop; x.conversaciones += cv; }
        if (Number(r.gasto) > 0 && r.fecha) { a.dias.add(r.fecha); if (!a.primero || r.fecha < a.primero) a.primero = r.fecha; if (!a.ultimo || r.fecha > a.ultimo) a.ultimo = r.fecha; }
      });
      const V = dash.data('ventas_cop');
      (V.status === 'ok' ? V.data : []).filter((v) => v.ad_id && ads[v.ad_id] && v.fecha >= desde && v.fecha <= hasta && v.valor_cop).forEach((v) => { const a = ads[v.ad_id]; a.ventas_n = (a.ventas_n || 0) + 1; a.ventas_cop = (a.ventas_cop || 0) + v.valor_cop; const x = (a.porDia[v.fecha] = a.porDia[v.fecha] || { gasto: 0, conversaciones: 0, ventas_n: 0, ventas_cop: 0 }); x.ventas_n += 1; x.ventas_cop += v.valor_cop; });
      const IVA = window.IDEALAB_REGLAS.IVA;
      const REGLA = window.idealabReglaRango;
      const filas = Object.values(ads).map((a) => {
        const g = Math.round(a.gasto), giva = Math.round(a.gasto * IVA), vn = a.ventas_n || 0, vc = Math.round(a.ventas_cop || 0);
        const roas = giva > 0 ? Math.round((vc / giva) * 100) / 100 : null;
        return { ...a, dias_n: a.dias.size, gasto: g, gasto_iva: giva, ventas_n: vn, ventas_cop: vc, ganancia: vc - giva, roas, pct_conv: a.conversaciones > 0 ? Math.round((vn / a.conversaciones) * 1000) / 10 : null, costo_conv: a.conversaciones > 0 ? Math.round(giva / a.conversaciones) : null, costo_compra: vn > 0 ? Math.round(giva / vn) : null, recomendacion: REGLA(roas, g) };
      }).sort((a, b) => b.gasto - a.gasto);
      evalAds[id] = { desde, hasta, estado: 'ok', filas, abierto: abiertoAntes, avisos: (j.avisos || []).filter((a) => !/sin permiso|\(#200\)|NOT grant/i.test(a)).concat(sinTasa ? ['Falta la tasa de cambio de una moneda en la pestaña Tasas: ese gasto no se pudo pasar a pesos.'] : []), hora: new Date() };
    } catch (e) { evalAds[id] = { desde, hasta, estado: 'error', msg: String(e.message || e) }; }
    dibujar();
  };
  // Día a día de UN anuncio: cada día por separado (gasto, conversaciones, ventas, ROAS…), del rango elegido
  const diaADiaAnuncio = (padre, a, st) => {
    const IVA = window.IDEALAB_REGLAS.IVA;
    const box = document.createElement('div'); box.className = 'cd-box ea-dia'; padre.appendChild(box);
    const dias = [];
    for (let d = st.desde; d <= st.hasta; d = sumar(d, 1)) {
      const x = a.porDia[d] || { gasto: 0, conversaciones: 0, ventas_n: 0, ventas_cop: 0 };
      const giva = Math.round(x.gasto * IVA), vc = Math.round(x.ventas_cop);
      dias.push({ fecha: d, gasto: Math.round(x.gasto), gasto_iva: giva, conversaciones: x.conversaciones, costo_conv: x.conversaciones > 0 ? Math.round(giva / x.conversaciones) : null, ventas_n: x.ventas_n, pct_conv: x.conversaciones > 0 ? Math.round((x.ventas_n / x.conversaciones) * 1000) / 10 : null, costo_compra: x.ventas_n > 0 ? Math.round(giva / x.ventas_n) : null, ventas_cop: vc, ganancia: vc - giva, roas: giva > 0 ? Math.round((vc / giva) * 100) / 100 : null });
    }
    // Solo desde el primer día que pautó hasta el último (sin días vacíos al principio ni al final)
    const conAlgo = dias.filter((d) => d.gasto > 0 || d.conversaciones > 0 || d.ventas_n > 0);
    const ini = conAlgo.length ? conAlgo[0].fecha : st.desde, fin = conAlgo.length ? conAlgo[conAlgo.length - 1].fecha : st.hasta;
    const serie = dias.filter((d) => d.fecha >= ini && d.fecha <= fin);
    const h = document.createElement('div'); h.className = 'cd-h';
    const t1 = document.createElement('b'); t1.textContent = 'Día a día · ' + a.nombre;
    const t2 = document.createElement('span'); t2.textContent = fLarga(ini) + ' al ' + fLarga(fin) + (a.escala ? ' · escala completa: ' + a.ads.length + ' anuncios sumados (' + a.ads.map((x) => x.ad_id).join(', ') + ')' : ' · Ad ID ' + a.ad_id);
    h.append(t1, t2); box.appendChild(h);
    if (serie.length > 1) {
      const ley = document.createElement('div'); ley.className = 'ag-legend'; ley.innerHTML = '<span><i style="background:var(--ag-teal)"></i>Ventas del día</span><span><i style="background:var(--ag-gold)"></i>Pauta con IVA</span><span>Número encima = utilidad del día</span><span><i style="background:#A3E635"></i>ROAS ≥ 2</span><span><i style="background:#FB7185"></i>ROAS ≤ 1,1 · día en pérdida</span>'; box.appendChild(ley);
      const ch = document.createElement('div'); ch.className = 'ag-chart'; box.appendChild(ch);
      requestAnimationFrame(() => { try { combo(ch, serie); } catch (e) { console.error(e); } });
    }
    // Lectura de los días
    const conG = serie.filter((d) => d.gasto > 0);
    const lec = document.createElement('div'); lec.className = 'ag-lectura'; const lb = document.createElement('b'); lb.textContent = 'LECTURA'; const sp = document.createElement('span'); lec.append(lb, sp);
    if (conG.length) {
      const pos = conG.filter((d) => d.ganancia > 0).length;
      const mejor = [...conG].sort((x, y) => y.ganancia - x.ganancia)[0], peor = [...conG].sort((x, y) => x.ganancia - y.ganancia)[0];
      const masConv = [...conG].sort((x, y) => y.conversaciones - x.conversaciones)[0];
      const u3 = conG.slice(-3), g3 = u3.reduce((s2, x) => s2 + x.gasto_iva, 0), v3 = u3.reduce((s2, x) => s2 + x.ventas_cop, 0);
      sp.textContent = 'Pautó ' + num.format(conG.length) + ' días y ' + num.format(pos) + ' cerraron en positivo. Mejor día: ' + fLarga(mejor.fecha) + ' (' + cop.format(mejor.ganancia) + ', ROAS ' + fmt('roas', mejor.roas) + ').' + (peor !== mejor ? ' Peor día: ' + fLarga(peor.fecha) + ' (' + cop.format(peor.ganancia) + ').' : '') + ' Más conversaciones: ' + fLarga(masConv.fecha) + ' (' + num.format(masConv.conversaciones) + ').' + (conG.length >= 3 ? ' Últimos 3 días con gasto: ROAS ' + (g3 > 0 ? dec.format(v3 / g3) + 'x' : '—') + '.' : '');
    } else sp.textContent = 'No tuvo gasto en estos días.';
    box.appendChild(lec);
    const sc = document.createElement('div'); sc.className = 'ag-scroll'; const t = document.createElement('table'); t.className = 'ag-table'; sc.appendChild(t); box.appendChild(sc);
    tabla(t, [['fecha', 'Día'], ['gasto_iva', 'Pauta IVA', 'num'], ['conversaciones', 'Conv.', 'num'], ['costo_conv', 'Costo/conv.', 'num'], ['ventas_n', 'Ventas', 'num'], ['pct_conv', '% conv.', 'num'], ['costo_compra', 'Costo/compra', 'num'], ['ventas_cop', 'Facturación COP', 'num'], ['ganancia', 'Utilidad', 'num'], ['roas', 'ROAS', 'num']], [...serie].reverse(), {
      key: 'fecha',
      celda: (c, cc, d) => { if (cc === 'fecha') { c.textContent = fCorta(d.fecha) + ' · ' + ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][new Date(d.fecha + 'T12:00:00Z').getUTCDay()] + (d.fecha === HOY ? ' (hoy, en curso)' : ''); return true; } return false; },
      rowClass: (d) => (d.gasto > 0 ? '' : 'cd-vacio'),
    });
  };
  const evaluarAnuncios = (tb, f, ncols) => {
    const tr = tb.insertRow(); tr.className = 'sub det';
    const td = tr.insertCell(); td.colSpan = ncols;
    const box = document.createElement('div'); box.className = 'cd-box ea-box';
    const scroller = td.closest('.ag-scroll');
    if (scroller) box.style.width = Math.max(280, scroller.clientWidth - 24) + 'px';
    td.appendChild(box);
    const st = evalAds[f.campana_id] || {};
    const h = document.createElement('div'); h.className = 'cd-h';
    const t1 = document.createElement('b'); t1.textContent = 'Evaluar cada anuncio por fechas';
    const t2 = document.createElement('span'); t2.textContent = 'Elige desde y hasta cuándo: cada anuncio de ' + f.nombre + ' se mide por separado con datos en vivo de Meta y sus ventas por Ad ID.';
    h.append(t1, t2); box.appendChild(h);
    const fila = document.createElement('div'); fila.className = 'ag-chips ea-fechas';
    const ini = inicioCampana(f.campana_id) || dash.params().desde || HOY;
    const mk = (lb, val) => { const l = document.createElement('label'); l.className = 'ea-lb'; l.textContent = lb; const i = document.createElement('input'); i.type = 'date'; i.className = 'ag-in'; i.max = HOY; i.value = val; l.appendChild(i); fila.appendChild(l); return i; };
    const iD = mk('Desde', st.desde || ini), iH = mk('Hasta', st.hasta || HOY);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ag-btn'; btn.textContent = st.estado === 'cargando' ? 'Consultando a Meta…' : 'Evaluar anuncios'; btn.disabled = st.estado === 'cargando';
    btn.addEventListener('click', () => { if (!iD.value || !iH.value) return; if (iD.value > iH.value) { const x = iD.value; iD.value = iH.value; iH.value = x; } correrEvalAds(f, iD.value, iH.value); });
    fila.appendChild(btn);
    const atajo = (txt, d, hh) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-x'; b.textContent = txt; b.addEventListener('click', () => { iD.value = d; iH.value = hh; correrEvalAds(f, d, hh); }); fila.appendChild(b); };
    atajo('Desde que empezó', ini, HOY); atajo('Últimos 3 días', sumar(HOY, -2), HOY); atajo('Últimos 7 días', sumar(HOY, -6), HOY);
    box.appendChild(fila);
    if (!st.estado) { const p = document.createElement('p'); p.className = 'ag-note'; p.textContent = 'Toca «Evaluar anuncios» para ver el resultado de cada anuncio en esas fechas.'; box.appendChild(p); return; }
    if (st.estado === 'cargando') { const p = document.createElement('p'); p.className = 'ag-note'; p.textContent = 'Pidiendo a Meta el gasto y las conversaciones de cada anuncio del ' + fLarga(st.desde) + ' al ' + fLarga(st.hasta) + '…'; box.appendChild(p); return; }
    if (st.estado === 'error') { const p = document.createElement('p'); p.className = 'ag-msg err'; p.textContent = 'No se pudo consultar a Meta: ' + st.msg + '. No muestro números para no darte datos incompletos; inténtalo de nuevo.'; box.appendChild(p); return; }
    if (st.avisos && st.avisos.length) { const p = document.createElement('p'); p.className = 'ea-aviso'; p.textContent = '⚠ Datos posiblemente incompletos: ' + st.avisos.join(' · '); box.appendChild(p); }
    const res = document.createElement('p'); res.className = 'ag-note';
    // Escalas: varios anuncios con el mismo nombre (mismo creativo, distinto Ad ID) se ven como UNA escala, con su día a día completo
    const unir = (lista) => {
      const grupos = {}; lista.forEach((a) => { (grupos[a.nombre] = grupos[a.nombre] || []).push(a); });
      return Object.entries(grupos).map(([nom, g]) => {
        if (g.length === 1) return g[0];
        const porDia = {}, dias = new Set();
        g.forEach((a) => Object.entries(a.porDia || {}).forEach(([d, x]) => { const y = (porDia[d] = porDia[d] || { gasto: 0, conversaciones: 0, ventas_n: 0, ventas_cop: 0 }); y.gasto += x.gasto; y.conversaciones += x.conversaciones; y.ventas_n += x.ventas_n; y.ventas_cop += x.ventas_cop; if (x.gasto > 0) dias.add(d); }));
        const sum = (k) => g.reduce((t, a) => t + (a[k] || 0), 0);
        const giva = sum('gasto_iva'), vc = sum('ventas_cop'), vn = sum('ventas_n'), cv = sum('conversaciones');
        const prim = g.map((a) => a.primero).filter(Boolean).sort()[0] || null, ult = g.map((a) => a.ultimo).filter(Boolean).sort().pop() || null;
        const roas = giva > 0 ? Math.round((vc / giva) * 100) / 100 : null;
        return { clave: 'esc|' + nom, ad_id: 'esc|' + nom, escala: true, ads: g, nombre: nom, conjunto: 'Escala completa · ' + g.length + ' anuncios', porDia, primero: prim, ultimo: ult, dias_n: dias.size, gasto: sum('gasto'), gasto_iva: giva, conversaciones: cv, ventas_n: vn, ventas_cop: vc, ganancia: vc - giva, roas, pct_conv: cv > 0 ? Math.round((vn / cv) * 1000) / 10 : null, costo_conv: cv > 0 ? Math.round(giva / cv) : null, costo_compra: vn > 0 ? Math.round(giva / vn) : null, recomendacion: f.recomendacion || g[0].recomendacion };
      }).sort((a, b) => b.gasto - a.gasto);
    };
    const hayEscala = new Set(st.filas.map((a) => a.nombre)).size < st.filas.length;
    const rs = hayEscala && !st.separados ? unir(st.filas) : st.filas;
    if (hayEscala) {
      const tg = document.createElement('button'); tg.type = 'button'; tg.className = 'ag-x'; tg.textContent = st.separados ? 'Ver la escala unificada' : 'Ver cada anuncio por separado';
      tg.addEventListener('click', () => { st.separados = !st.separados; st.abierto = null; dibujar(); }); fila.appendChild(tg);
    }
    if (!rs.length) { res.textContent = 'Ningún anuncio de esta campaña tuvo gasto del ' + fLarga(st.desde) + ' al ' + fLarga(st.hasta) + '.'; box.appendChild(res); return; }
    const conG = rs.filter((a) => a.gasto > 0), mejor = [...conG].sort((a, b) => (b.roas || 0) - (a.roas || 0))[0], peor = [...conG].sort((a, b) => (a.roas || 0) - (b.roas || 0))[0];
    res.textContent = 'Del ' + fLarga(st.desde) + ' al ' + fLarga(st.hasta) + ' (consultado a las ' + st.hora.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) + '): ' + (hayEscala && !st.separados ? num.format(st.filas.length) + ' anuncios unidos en ' + num.format(rs.length) + (rs.length === 1 ? ' escala' : ' filas') + ' (mismo creativo = una escala).' : num.format(conG.length) + ' anuncio' + (conG.length === 1 ? '' : 's') + ' con gasto.') + (mejor && conG.length > 1 ? ' Mejor: ' + mejor.nombre + ' (ROAS ' + fmt('roas', mejor.roas) + ', ' + num.format(mejor.ventas_n) + ' ventas).' : '') + (peor && peor !== mejor && conG.length > 1 ? ' Más flojo: ' + peor.nombre + ' (ROAS ' + fmt('roas', peor.roas) + ').' : '') + ' Solo cuentan las ventas que traen el Ad ID del anuncio. Toca un anuncio para ver su día a día.';
    box.appendChild(res);
    const sc = document.createElement('div'); sc.className = 'ag-scroll'; const t = document.createElement('table'); t.className = 'ag-table'; sc.appendChild(t); box.appendChild(sc);
    tabla(t, [['nombre', 'Anuncio'], ['dias_n', 'Días con gasto', 'num'], ['gasto_iva', 'Pauta IVA', 'num'], ['conversaciones', 'Conv.', 'num'], ['costo_conv', 'Costo/conv.', 'num'], ['ventas_n', 'Ventas', 'num'], ['pct_conv', '% conv.', 'num'], ['costo_compra', 'Costo/compra', 'num'], ['ventas_cop', 'Facturación COP', 'num'], ['ganancia', 'Utilidad', 'num'], ['roas', 'ROAS', 'num'], ['recomendacion', 'Acción']], rs, {
      key: 'clave',
      celda: (c, cc, a) => {
        if (cc === 'nombre') {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-x ea-ad'; b.textContent = (st.abierto === a.ad_id ? '▾ ' : '▸ ') + a.nombre;
          b.title = 'Ver el día a día de este anuncio';
          b.addEventListener('click', () => { st.abierto = st.abierto === a.ad_id ? null : a.ad_id; dibujar(); });
          const s = document.createElement('span'); s.className = 'ea-sub'; s.textContent = a.conjunto + (a.escala ? '' : ' · ' + a.ad_id) + (a.primero ? ' · ' + fCorta(a.primero) + (a.ultimo !== a.primero ? '–' + fCorta(a.ultimo) : '') : ''); c.append(b, s); return true;
        }
        if (cc === 'recomendacion') { c.appendChild(pill(a.recomendacion)); return true; }
        return false;
      },
      rowClass: (a) => (st.abierto === a.ad_id ? 'ea-sel' : ''),
    });
    // Día a día del anuncio elegido, debajo de la tabla (con todo el ancho para leerlo cómodo)
    const elegido = rs.find((a) => a.ad_id === st.abierto);
    if (elegido) diaADiaAnuncio(box, elegido, st);
  };

  // Facturación en la moneda del país (para COP no se repite)
  const textoLocal = (f) => (f.moneda && f.moneda !== 'COP' ? (f.ventas_local === null || f.ventas_local === undefined ? '—' : fLocal(f.ventas_local, f.moneda)) : f.moneda === 'COP' ? '(en COP)' : '—');

  function dibujarCampanas(filas, okR, ORDEN, rangoTxt) {
    const dp = $('diag-pais');
    if (dp.options.length !== ORDEN.length + 1) { dp.replaceChildren(new Option('Todos los países', ''), ...ORDEN.map((x) => new Option(x, x))); }
    dp.value = paisSel || '';
    $('diag-nota').textContent = 'Resultados ' + rangoTxt + '. Toca una campaña para ver ' + (dash.params().desde !== dash.params().hasta ? 'su comportamiento día a día y sus anuncios.' : 'sus anuncios.');
    const soloAct = $('diag-estado').value === 'act';
    const camps = filas.filter((f) => f.nivel === 'campana' && (!paisSel || f.pais === paisSel) && (!soloAct || f.activa)).sort((a, b) => b.gasto - a.gasto);
    const chips = $('diag-chips'); chips.replaceChildren();
    ['Escalar', 'Subir presupuesto', 'Mantener', 'Apagar'].forEach((r) => { const s = pill(num.format(camps.filter((c) => c.recomendacion === r).length) + ' ' + r); chips.appendChild(s); });
    const t = $('t-campanas');
    if (!okR) { t.replaceChildren(); return; }
    const cols = [['nombre', 'Campaña'], ['pais', 'País'], ['estado_meta', 'Estado'], ['presupuesto', 'Presupuesto diario', 'num'], ['conversaciones', 'Conv.', 'num'], ['ventas_total_n', 'Ventas', 'num'], ['pct_conv', '% conv.', 'num'], ['costo_compra', 'Costo/compra', 'num'], ['gasto_iva', 'Pauta IVA', 'num'], ['ventas_total_local', 'Facturación local', 'num'], ['ventas_total_cop', 'Facturación COP', 'num'], ['ganancia', 'Utilidad', 'num'], ['roas', 'ROAS', 'num'], ['costo_conv', 'Costo/conv.', 'num'], ['recomendacion', 'Acción']];
    tabla(t, cols, camps, {
      celda: (td, c, f) => {
        if (c === 'recomendacion') { const pp = pill(f.recomendacion); if (f.regla_porque) pp.title = f.tipo_camp + ' · ' + f.regla_porque + (f.regla_racha ? ' ROAS por día: ' + f.regla_racha : ''); td.appendChild(pp); return true; }
        if (c === 'nombre') { const b = document.createElement('button'); b.className = 'ag-x'; b.type = 'button'; b.textContent = (abierta === f.clave ? '▾ ' : '▸ ') + f.nombre; b.addEventListener('click', () => { abierta = abierta === f.clave ? null : f.clave; horasCamp = abierta ? f.campana_id : ''; dibujar(); }); td.appendChild(b); return true; }
        if (c === 'estado_meta') { celdaEstado(td, f); return true; }
        if (c === 'ventas_total_local') { td.textContent = textoLocal(f); return true; }
        if (c === 'presupuesto') { celdaPresupuesto(td, f); return true; }
        return false;
      },
      despues: (tr, f, tb) => {
        if (abierta !== f.clave) return;
        detalleCampana(tb, f, filas, cols.length);
        evaluarAnuncios(tb, f, cols.length);
        filas.filter((a) => a.nivel === 'anuncio' && a.campana_id === f.campana_id).sort((a, b) => b.gasto - a.gasto).forEach((a) => {
          const r = tb.insertRow(); r.className = 'sub'; r.dataset.key = a.clave;
          cols.forEach(([c, , cls]) => {
            const td = r.insertCell(); if (cls) td.className = cls;
            if (c === 'nombre') td.textContent = a.nombre + ' · ' + a.conjunto + ' · ' + a.ad_id;
            else if (c === 'recomendacion') td.appendChild(pill(a.recomendacion));
            else if (c === 'presupuesto') {
              // ABO: cada anuncio va en su conjunto con su propio presupuesto (se edita aquí). CBO: el presupuesto es de la campaña.
              if (f.presupuesto_tipo === 'Campaña') { td.textContent = 'en la campaña (CBO)'; td.title = 'Campaña CBO: el presupuesto se cambia en la campaña'; }
              else {
                const J = dash.data('meta_conjuntos'), cj = J.status === 'ok' ? J.data.find((j) => j.conjunto_id === a.conjunto_id) : null;
                if (cj && cj.presupuesto) celdaPresupuesto(td, { clave: a.clave, nombre: (cj.conjunto || a.conjunto) + ' (' + a.nombre + ')', conjunto: cj.conjunto || a.conjunto, conjunto_id: a.conjunto_id, campana_id: a.campana_id, cuenta: a.cuenta || f.cuenta, presupuesto: cj.presupuesto, presupuesto_tipo: 'Conjunto' });
                else { td.textContent = cj ? (cj.estado === 'ACTIVE' ? '—' : 'conjunto apagado') : '—'; }
              }
            }
            else if (c === 'ventas_total_local') td.textContent = textoLocal(a);
            else { td.textContent = fmt(c, a[c]); if (c === 'ganancia') td.classList.add(a.ganancia > 0 ? 'ag-pos' : a.ganancia < 0 ? 'ag-neg' : 'x'); }
          });
        });
      },
    });
    dibujarHoras(filas, rangoTxt);
    // Escalado
    const E = dash.data('escalado');
    const te = $('t-esc');
    if (E.status === 'ok') {
      const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', hour12: false }).format(new Date()));
      const ventana = hora >= 21 ? 'cierre_hoy' : 'cierre_anterior';
      const filasV = E.data.filter((x) => x.ventana === ventana);
      const ok = filasV.filter((x) => x.cumple).sort((a, b) => b.roas_combinado - a.roas_combinado);
      $('esc-vacio').hidden = ok.length > 0;
      const d0 = filasV[0];
      if (d0) $('esc-nota').textContent = (ventana === 'cierre_hoy' ? 'Corte de hoy (9 p. m.): ' : 'Último corte de las 9 p. m. (el de hoy se evalúa desde las 9 p. m.): ') + fLarga(d0.dia1) + ', ' + fLarga(d0.dia2) + ' y ' + fLarga(d0.dia3) + (ventana === 'cierre_hoy' ? ' (hoy en vivo)' : '') + '. Anuncios con ROAS igual o mayor a 2,0 en cada uno de los 3 días. Nada se cambia solo.';
      tabla(te, [['anuncio', 'Anuncio'], ['ad_id', 'Ad ID'], ['campana', 'Campaña'], ['roas_dia1', d0 ? fCorta(d0.dia1) : 'Día 1', 'num'], ['roas_dia2', d0 ? fCorta(d0.dia2) : 'Día 2', 'num'], ['roas_dia3', d0 ? fCorta(d0.dia3) : 'Día 3', 'num'], ['roas_combinado', 'ROAS 3 días', 'num'], ['ganancia_3d', 'Utilidad 3 días', 'num']], ok, { key: 'clave' });
    } else te.replaceChildren();
    // Cambios
    const C = dash.data('cambios');
    const tc = $('t-cambios');
    if (C.status === 'ok') {
      const pend = C.data.filter((x) => !/aplicado/i.test(x.estado));
      $('cambios-vacio').hidden = pend.length > 0;
      tabla(tc, [['solicitado', 'Pedido'], ['nombre', 'Campaña / anuncio'], ['accion', 'Acción'], ['presupuesto', 'Nuevo presupuesto', 'num'], ['aplicar', 'Cuándo'], ['estado', 'Estado']], pend, { key: 'fila' });
    } else tc.replaceChildren();
  }

  function dibujarGraficas(ORDEN) {
    const grid = $('g-grid');
    if (fallaEn(grid, ['diario']) !== 'ok') { dibujarVida(); return; }
    const p = dash.params();
    const D = dash.data('diario').data.filter((r) => r.fecha >= p.desde && r.fecha <= p.hasta);
    const dias = []; for (let f = p.desde; f <= p.hasta; f = sumar(f, 1)) dias.push(f);
    const porCampana = $('g-serie').value === 'campana';
    const nivel = porCampana ? 'campana' : 'pais';
    let ids;
    if (porCampana) {
      const R = dash.data('resumen').status === 'ok' ? dash.data('resumen').data : [];
      const paisCamp = Object.fromEntries(R.filter((x) => x.nivel === 'campana').map((x) => [x.campana_id, x.pais]));
      const g = {}; D.filter((r) => r.nivel === 'campana' && (!paisSel || paisCamp[r.id] === paisSel)).forEach((r) => { g[r.id] = (g[r.id] || 0) + r.gasto; });
      ids = Object.entries(g).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k);
    } else ids = ORDEN.filter((x) => (!paisSel || x === paisSel) && D.some((r) => r.nivel === 'pais' && r.id === x && (r.gasto > 0 || r.ventas_cop > 0)));
    $('g-nota').textContent = (porCampana ? 'Las 8 campañas con más gasto' + (paisSel ? ' de ' + paisSel : '') : paisSel ? paisSel : 'Cada país') + ': lo que vendió y lo que costó la pauta cada día, la utilidad del día encima y el ROAS abajo.';
    grid.replaceChildren();
    if (!ids.length) { const d = document.createElement('p'); d.className = 'ag-empty'; d.textContent = 'Sin datos en el periodo.'; grid.appendChild(d); dibujarVida(); return; }
    ids.forEach((id) => {
      const serie = dias.map((f) => D.find((x) => x.fecha === f && x.nivel === nivel && x.id === id) || { fecha: f, gasto: 0, gasto_iva: 0, ganancia: 0, roas: null, conversaciones: 0, ventas_cop: 0 });
      const nombre = (D.find((r) => r.nivel === nivel && r.id === id) || {}).nombre || id;
      const g = serie.reduce((s, x) => s + x.gasto_iva, 0), v = serie.reduce((s, x) => s + x.ventas_cop, 0), u = Math.round(v - g);
      const card = document.createElement('div'); card.className = 'g-mini';
      const h = document.createElement('div'); h.className = 'g-mini-h';
      const t = document.createElement('b'); t.textContent = nombre;
      const k = document.createElement('span'); k.innerHTML = '';
      const ku = document.createElement('em'); ku.className = u >= 0 ? 'ag-pos' : 'ag-neg'; ku.textContent = cop.format(u);
      const kr = document.createElement('em'); kr.textContent = 'ROAS ' + (g > 0 ? dec.format(v / g) + 'x' : '—');
      k.append(ku, kr); h.append(t, k); card.appendChild(h);
      const ch = document.createElement('div'); ch.className = 'ag-chart g-mini-c'; card.appendChild(ch);
      grid.appendChild(card);
      requestAnimationFrame(() => { try { combo(ch, serie, 240); } catch (e) { console.error(e); } });
    });
    dibujarVida();
  }

  // ---------- Durabilidad de los anuncios ----------
  let vidaSel = null, vidaTodos = false;
  function dibujarVida() {
    const tl = $('vida-tl'), det = $('vida-det');
    if (fallaEn(tl, ['vida_ads']) !== 'ok') { det.replaceChildren(); return; }
    const p = dash.params();
    const orden = $('vida-orden').value, est = $('vida-estado').value;
    let ads = dash.data('vida_ads').data.filter((a) => a.fin >= p.desde && a.inicio <= p.hasta && (!paisSel || a.pais === paisSel) && (!est || (est === 'act' ? a.activo : !a.activo)));
    const ord = { ventas: (a, b) => b.ventas_cop - a.ventas_cop, dias: (a, b) => b.dias_vida - a.dias_vida, recientes: (a, b) => b.inicio.localeCompare(a.inicio), roas: (a, b) => (b.roas || 0) - (a.roas || 0) };
    ads.sort(ord[orden] || ord.ventas);
    const total = ads.length;
    if (!vidaTodos) ads = ads.slice(0, 15);
    $('vida-mas').hidden = total <= 15; $('vida-mas').textContent = vidaTodos ? 'Ver solo los 15 primeros' : 'Ver los ' + num.format(total) + ' anuncios';
    const vivos = dash.data('vida_ads').data.filter((a) => !a.activo && a.dias_vida > 0);
    const prom = vivos.length ? vivos.reduce((s, a) => s + a.dias_vida, 0) / vivos.length : null;
    $('vida-nota').textContent = 'Anuncios que pautaron ' + (p.desde === p.hasta ? 'el ' + fLarga(p.desde) : 'entre el ' + fLarga(p.desde) + ' y el ' + fLarga(p.hasta)) + (paisSel ? ' en ' + paisSel : '') + '. Cada cuadro es un día de su vida, desde que empezó a pautar hasta que se apagó.' + (prom ? ' Los anuncios ya apagados duraron en promedio ' + dec.format(prom).replace(/,00$/, '') + ' días.' : '') + ' Toca uno para ver su curva.';
    tl.replaceChildren();
    if (!ads.length) { const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = 'Ningún anuncio pautó en este periodo.'; tl.appendChild(e); det.replaceChildren(); return; }
    if (vidaSel && !ads.some((a) => a.ad_id === vidaSel)) vidaSel = null;
    const maxDias = Math.max(...ads.map((a) => a.dias_vida));
    ads.forEach((a) => {
      const row = document.createElement('button'); row.type = 'button'; row.className = 'vida-row' + (vidaSel === a.ad_id ? ' on' : '');
      const lb = document.createElement('div'); lb.className = 'vida-lb';
      const n1 = document.createElement('b'); n1.textContent = a.anuncio || a.ad_id;
      const n2 = document.createElement('span'); n2.textContent = a.campana + ' · ' + fCorta(a.inicio) + ' → ' + (a.activo ? 'hoy' : fCorta(a.fin));
      lb.append(n1, n2);
      const st = document.createElement('div'); st.className = 'vida-strip';
      st.style.gridTemplateColumns = 'repeat(' + maxDias + ', minmax(0, 1fr))';
      const pk = Math.max(1, ...a.serie.map((x) => x.ventas_cop));
      a.serie.forEach((x, i) => {
        const c = document.createElement('i');
        if (x.ventas_cop > 0) { c.style.background = '#F5B800'; c.style.opacity = String(0.35 + 0.65 * (x.ventas_cop / pk)); }
        else if (x.gasto > 0) c.style.background = tc('#2B3A66');
        else c.style.background = tc('rgba(255,255,255,.04)');
        if (a.activo && i === a.serie.length - 1) c.className = 'vivo';
        c.title = fLarga(x.fecha) + ' · ' + num.format(x.ventas_n) + ' ventas · ' + cop.format(x.ventas_cop) + ' · pauta ' + cop.format(Math.round(x.gasto * window.IDEALAB_REGLAS.IVA));
        st.appendChild(c);
      });
      const nums = document.createElement('div'); nums.className = 'vida-n';
      const d1 = document.createElement('b'); d1.textContent = num.format(a.dias_vida) + (a.dias_vida === 1 ? ' día' : ' días');
      const d2 = document.createElement('span'); d2.className = a.ganancia >= 0 ? 'ag-pos' : 'ag-neg'; d2.textContent = num.format(a.ventas_n) + ' ventas · ROAS ' + fmt('roas', a.roas);
      nums.append(d1, d2);
      const pill2 = document.createElement('span'); pill2.className = 'vida-est ' + (a.activo ? 'act' : 'off'); pill2.textContent = a.estado;
      row.append(lb, st, nums, pill2);
      row.addEventListener('click', () => { vidaSel = vidaSel === a.ad_id ? null : a.ad_id; dibujarVida(); });
      tl.appendChild(row);
    });
    // Detalle del anuncio elegido
    det.replaceChildren();
    const a = ads.find((x) => x.ad_id === vidaSel);
    if (!a) return;
    const box = document.createElement('div'); box.className = 'cd-box vida-box';
    const h = document.createElement('div'); h.className = 'cd-h'; const t1 = document.createElement('b'); t1.textContent = a.anuncio + ' · ' + a.ad_id; const t2 = document.createElement('span'); t2.textContent = a.campana + ' · ' + a.pais; h.append(t1, t2); box.appendChild(h);
    const k = document.createElement('div'); k.className = 'vida-kpis';
    [['Vida', num.format(a.dias_vida) + ' días', fCorta(a.inicio) + ' → ' + (a.activo ? 'sigue activo' : 'se apagó el ' + fCorta(a.fin))], ['Primera venta', a.primera_venta ? 'día ' + num.format(a.dias_a_primera_venta) : '—', a.primera_venta ? fLarga(a.primera_venta) : 'nunca vendió'], ['Mejor día', a.pico_fecha ? 'día ' + num.format(a.pico_dia) : '—', a.pico_fecha ? fLarga(a.pico_fecha) + ' · ' + cop.format(a.pico_cop) : ''], ['Ventas', num.format(a.ventas_n), cop.format(a.ventas_cop)], ['Utilidad', cop.format(a.ganancia), 'ROAS ' + fmt('roas', a.roas)]].forEach(([l, v, sub]) => {
      const c = document.createElement('div'); const x1 = document.createElement('span'); x1.textContent = l; const x2 = document.createElement('b'); x2.textContent = v; const x3 = document.createElement('em'); x3.textContent = sub; if (l === 'Utilidad') x2.className = a.ganancia >= 0 ? 'ag-pos' : 'ag-neg'; c.append(x1, x2, x3); k.appendChild(c);
    });
    box.appendChild(k);
    const ley = document.createElement('div'); ley.className = 'ag-legend'; ley.innerHTML = '<span><i style="background:var(--ag-teal)"></i>Ventas del día</span><span><i style="background:var(--ag-gold)"></i>Pauta con IVA</span><span>Número encima = utilidad del día</span><span><i style="background:#A3E635"></i>ROAS ≥ 2</span><span><i style="background:#FB7185"></i>ROAS ≤ 1,1 · día en pérdida</span>'; box.appendChild(ley);
    const ch = document.createElement('div'); ch.className = 'ag-chart'; box.appendChild(ch);
    const serie = a.serie.map((x) => ({ ...x, gasto_iva: Math.round(x.gasto * window.IDEALAB_REGLAS.IVA), ganancia: Math.round(x.ventas_cop - x.gasto * window.IDEALAB_REGLAS.IVA), roas: x.gasto > 0 ? Math.round((x.ventas_cop / (x.gasto * window.IDEALAB_REGLAS.IVA)) * 100) / 100 : null }));
    requestAnimationFrame(() => { try { combo(ch, serie, 260); } catch (e) { console.error(e); } });
    // Lectura del ciclo de vida
    const lec = document.createElement('div'); lec.className = 'ag-lectura'; const lb2 = document.createElement('b'); lb2.textContent = 'LECTURA'; const sp = document.createElement('span'); lec.append(lb2, sp);
    const tramo = (arr) => { const g = arr.reduce((s, x) => s + x.gasto_iva, 0), v = arr.reduce((s, x) => s + x.ventas_cop, 0); return g > 0 ? v / g : null; };
    const ult = serie.filter((x) => x.gasto > 0).slice(-3), prim = serie.filter((x) => x.gasto > 0).slice(0, 3);
    const rU = tramo(ult), rP = tramo(prim);
    let txt = a.primera_venta ? 'Empezó a vender el día ' + num.format(a.dias_a_primera_venta) + ' y tuvo ventas ' + num.format(a.dias_con_ventas) + ' de ' + num.format(a.dias_vida) + ' días.' : 'No registró ventas en ' + num.format(a.dias_vida) + ' días.';
    if (a.pico_fecha) txt += ' Su mejor momento fue el día ' + num.format(a.pico_dia) + ' (' + fLarga(a.pico_fecha) + ').';
    if (serie.filter((x) => x.gasto > 0).length >= 6 && rU !== null && rP !== null) txt += rU < rP * 0.7 ? ' En sus últimos 3 días el ROAS cayó a ' + dec.format(rU) + 'x (empezó en ' + dec.format(rP) + 'x): ' + (a.activo ? 'se está desgastando.' : 'se apagó desgastado.') : rU >= 2 ? ' Sus últimos 3 días siguen fuertes (ROAS ' + dec.format(rU) + 'x).' : ' Sus últimos 3 días: ROAS ' + dec.format(rU) + 'x.';
    sp.textContent = txt; box.appendChild(lec);
    det.appendChild(box);
  }

  const fpGuardadas = {};
  // Pone el título «Producto» en la columna nueva de la hoja (una sola vez por sesión)
  const titulosPuestos = {};
  const fpAntes = (f) => (f.asig_por_id ? antesFila('Fan_pages!A' + f.fila_asig, f.page_id) : antesFila('Fan_pages!B' + f.fila_asig, f.pagina));
  const ponerTitulo = async (celda, texto) => { if (titulosPuestos[celda]) return; await escribir('update_values', { range: celda, values: [[texto || 'Producto']] }); titulosPuestos[celda] = true; };
  const valProd = (pr) => ({ arte: 'Arte', peque: 'Devo', hilo: 'Hilo', ambos: 'Ambos' }[pr] || 'Arte');
  let fpFiltro = 'si', mcFiltro = 'act';
  $('fp-filtro').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { fpFiltro = b.dataset.f; dibujarPaginas(); } });
  $('mc-filtro').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { mcFiltro = b.dataset.f; dibujarMsgCampanas(); } });
  let pxFiltro = 'todas';
  $('px-filtro').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { pxFiltro = b.dataset.f; dibujarPixeles(); } });
  // Pixel: cada fan page con su propio pixel (columnas F «Pixel ID» y G «Pixel» de la pestaña Fan_pages)
  function dibujarPixeles() {
    const P = dash.data('paginas_uso'), t = $('t-pixel');
    if (P.status !== 'ok') return;
    document.querySelectorAll('#px-filtro [data-f]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === pxFiltro)));
    const usos = {}; P.data.forEach((x) => { if (x.pixel_id) (usos[x.pixel_id] = usos[x.pixel_id] || []).push(x.pagina); });
    const sinPauta = P.data.filter((x) => !x.pixel_id && x.pautando === 'Sí').length, sinPx = P.data.filter((x) => !x.pixel_id).length, rep = Object.values(usos).filter((a) => a.length > 1).length;
    $('px-resumen').textContent = (P.data.length - sinPx) + ' de ' + P.data.length + ' páginas tienen pixel.' + (sinPauta ? ' ⚠ ' + sinPauta + (sinPauta === 1 ? ' página pautando no tiene' : ' páginas pautando no tienen') + ' pixel.' : '') + (rep ? ' ⚠ Hay ' + rep + (rep === 1 ? ' pixel repetido' : ' pixeles repetidos') + ' en varias páginas.' : '');
    const filas = P.data.filter((x) => pxFiltro === 'todas' || !x.pixel_id).sort((x, y) => (!y.pixel_id && y.pautando === 'Sí') - (!x.pixel_id && x.pautando === 'Sí') || (y.pautando === 'Sí') - (x.pautando === 'Sí') || x.pagina.localeCompare(y.pagina));
    tabla(t, [['pagina', 'Página'], ['pautando', 'Pautando ahora'], ['pixel_nombre', 'Nombre del pixel'], ['pixel_id', 'ID del pixel'], ['px_estado', 'Estado'], ['px_guardar', '']], filas, { key: 'page_id', celda: (td, c, f) => {
      if (c === 'pautando') { const sp = document.createElement('span'); sp.className = 'ag-pill ' + (f.pautando === 'Sí' ? 'r-Escalar' : 'r-Sin'); sp.textContent = f.pautando; td.appendChild(sp); return true; }
      if (c === 'pixel_nombre' || c === 'pixel_id') {
        const i = document.createElement('input'); i.className = 'ag-in'; i.dataset.px = c; i.value = f[c] || ''; i.style.minWidth = c === 'pixel_id' ? '170px' : '150px';
        if (c === 'pixel_id') { i.inputMode = 'numeric'; i.placeholder = 'Ej. 1234567890123456'; } else i.placeholder = 'Ej. Pixel ' + f.pagina;
        i.setAttribute('aria-label', (c === 'pixel_id' ? 'ID del pixel de ' : 'Nombre del pixel de ') + f.pagina); td.appendChild(i); return true;
      }
      if (c === 'px_estado') {
        const sp = document.createElement('span'); const otras = f.pixel_id ? usos[f.pixel_id].filter((n) => n !== f.pagina) : [];
        if (!f.pixel_id) { sp.className = 'ag-pill ' + (f.pautando === 'Sí' ? 'r-Apagar' : 'r-Sin'); sp.textContent = f.pautando === 'Sí' ? 'Falta pixel' : 'Sin pixel'; }
        else if (otras.length) { sp.className = 'ag-pill r-Mantener'; sp.textContent = 'Repetido'; const w = document.createElement('div'); w.className = 'fp-aviso'; w.textContent = 'También en ' + otras.join(', '); td.append(sp, w); return true; }
        else { sp.className = 'ag-pill r-Escalar'; sp.textContent = '✓ Propio'; }
        td.appendChild(sp); return true;
      }
      if (c === 'px_guardar') {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn'; b.textContent = 'Guardar';
        b.addEventListener('click', async () => {
          const tr = b.closest('tr'), id = (tr.querySelector('[data-px="pixel_id"]').value || '').replace(/\D/g, ''), nom = (tr.querySelector('[data-px="pixel_nombre"]').value || '').trim();
          if (id && (id.length < 10 || id.length > 20)) { avisar('px-msg', 'El ID del pixel son solo números (normalmente 15 o 16). Revisa el de ' + f.pagina + '.', false); return; }
          if (!f.fila_asig && fpGuardadas[f.page_id]) { avisar('px-msg', 'Un momento: todavía se está guardando ' + f.pagina + '.', false); return; }
          b.disabled = true; avisar('px-msg', 'Guardando…', true);
          try {
            if (!titulosPuestos['Fan_pages!F1:G1']) { await escribir('update_values', { range: 'Fan_pages!F1:G1', values: [['Pixel ID', 'Pixel']] }); titulosPuestos['Fan_pages!F1:G1'] = true; }
            const idTxt = id ? "'" + id : ''; // como texto: Sheets redondea números de más de 15 dígitos
            if (f.fila_asig) await escribir('update_values', { range: 'Fan_pages!F' + f.fila_asig + ':G' + f.fila_asig, values: [[idTxt, nom]] }, fpAntes(f));
            else { fpGuardadas[f.page_id] = true; await escribir('append_values', { range: 'Fan_pages!A1:G1', values: [[f.page_id, f.pagina, f.pais_asignado || '', '', { arte: 'Arte', peque: 'Devo', hilo: 'Hilo', ambos: 'Ambos' }[f.producto_asig] || '', idTxt, nom]] }); }
            const otra = id && usos[id] ? usos[id].filter((n) => n !== f.pagina) : [];
            avisar('px-msg', id ? 'Pixel de ' + f.pagina + ' guardado.' + (otra.length ? ' Ojo: ese pixel también está en ' + otra.join(', ') + '.' : '') : f.pagina + ' quedó sin pixel.', !otra.length);
            dash.refresh('fan_pages');
          } catch (e) { avisar('px-msg', textoError(e), false); b.disabled = false; }
        });
        td.appendChild(b); return true;
      }
      return false;
    } });
  }
  // Siempre en orden: Bot 1, Bot 2, Bot 3… Al tocar un bot se despliega el resto de su información
  let numFiltro = 'todos', numAbierto = null;
  const numerosOrden = (l) => l.slice().sort((x, y) => String(x.codigo).localeCompare(String(y.codigo), 'es', { numeric: true }));
  function dibujarPaginas() {
    const P = dash.data('paginas_uso');
    try { dibujarPixeles(); } catch (e) { console.error(e); }
    const t = $('t-paginas');
    if (fallaEn(t, ['paginas_uso']) === 'ok' || P.status === 'ok') {
      document.querySelectorAll('#fp-filtro [data-f]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === fpFiltro)));
      tabla(t, [['pagina', 'Página'], ['producto_asig', 'Producto'], ['pais_asignado', 'País de la página'], ['cuenta', 'Cuenta publicitaria'], ['pautando', 'Pautando ahora'], ['campanas', 'Campañas'], ['paises', 'Países']],
        P.data.filter((x) => fpFiltro === 'todas' || (fpFiltro === 'si') === (x.pautando === 'Sí')).sort((x, y) => (y.pautando === 'Sí') - (x.pautando === 'Sí') || x.pagina.localeCompare(y.pagina)),
        { key: 'page_id', celda: (td, c, f) => {
          if (c === 'pautando') { const sp = document.createElement('span'); sp.className = 'ag-pill ' + (f.pautando === 'Sí' ? 'r-Escalar' : 'r-Sin'); sp.textContent = f.pautando; td.appendChild(sp); return true; }
          if (c === 'campanas') { td.textContent = f.campanas || '—'; td.style.whiteSpace = 'normal'; td.style.minWidth = '220px'; return true; }
          if (c === 'producto_asig') {
            const se = document.createElement('select'); se.className = 'ag-sel fp-pais'; se.setAttribute('aria-label', 'Producto de ' + f.pagina);
            se.appendChild(new Option('— Elegir —', '')); [['Arte', 'Arte'], ['Devo', 'Devo'], ['Hilo', 'Hilo'], ['Ambos', 'Todos los productos']].forEach(([v, n]) => se.appendChild(new Option(n, v)));
            se.value = { arte: 'Arte', peque: 'Devo', hilo: 'Hilo', ambos: 'Ambos' }[f.producto_asig] || '';
            se.addEventListener('change', async () => {
              se.disabled = true;
              try {
                if (!f.fila_asig && fpGuardadas[f.page_id]) { avisar('fp-msg', 'Un momento: todavía se está guardando ' + f.pagina + '.', false); se.disabled = false; return; }
                await ponerTitulo('Fan_pages!E1');
                if (f.fila_asig) await escribir('update_values', { range: 'Fan_pages!E' + f.fila_asig, values: [[se.value]] }, fpAntes(f));
                else { fpGuardadas[f.page_id] = true; await escribir('append_values', { range: 'Fan_pages!A1:E1', values: [[f.page_id, f.pagina, f.pais_asignado || '', '', se.value]] }); }
                avisar('fp-msg', f.pagina + (se.value ? ' quedó para ' + (se.value === 'Ambos' ? 'todos los productos' : se.value) + '.' : ' quedó sin producto elegido.'), true);
                dash.refresh('fan_pages');
              } catch (e) { avisar('fp-msg', textoError(e), false); se.disabled = false; se.value = { arte: 'Arte', peque: 'Devo', hilo: 'Hilo', ambos: 'Ambos' }[f.producto_asig] || ''; }
            });
            td.appendChild(se); return true;
          }
          if (c === 'pais_asignado') {
            const se = document.createElement('select'); se.className = 'ag-sel fp-pais'; se.setAttribute('aria-label', 'País de ' + f.pagina);
            const PA = dash.data('paises'); const lista = PA.status === 'ok' ? [...new Set(PA.data.map((x) => x.pais))] : [];
            se.appendChild(new Option('— Sin asignar —', '')); [...new Set([...lista, ...(f.pais_asignado && !lista.includes(f.pais_asignado) ? [f.pais_asignado] : [])])].forEach((x) => se.appendChild(new Option(x, x)));
            se.value = f.pais_asignado || '';
            se.addEventListener('change', async () => {
              se.disabled = true;
              try {
                const fila = [f.page_id, f.pagina, se.value, '', { arte: 'Arte', peque: 'Devo', hilo: 'Hilo', ambos: 'Ambos' }[f.producto_asig] || ''];
                if (!f.fila_asig && fpGuardadas[f.page_id]) { avisar('fp-msg', 'Un momento: todavía se está guardando ' + f.pagina + '.', false); se.disabled = false; return; }
                if (!f.fila_asig) fpGuardadas[f.page_id] = true;
                if (f.fila_asig) await escribir('update_values', { range: 'Fan_pages!A' + f.fila_asig + ':C' + f.fila_asig, values: [fila.slice(0, 3)] }, fpAntes(f));
                else await escribir('append_values', { range: 'Fan_pages!A1:E1', values: [fila] });
                avisar('fp-msg', f.pagina + (se.value ? ' quedó dedicada a ' + se.value + '.' : ' quedó sin país asignado.'), true);
                dash.refresh('fan_pages');
              } catch (e) { avisar('fp-msg', textoError(e), false); se.disabled = false; se.value = f.pais_asignado || ''; }
            });
            td.appendChild(se);
            const otros = f.paises ? f.paises.split(', ').filter((x) => x && x !== 'Otro' && f.pais_asignado && x !== f.pais_asignado) : [];
            if (otros.length) { const w = document.createElement('div'); w.className = 'fp-aviso'; w.textContent = 'También pauta en ' + otros.join(', '); td.appendChild(w); }
            return true;
          }
          return false;
        } });
    }
    const N = dash.data('numeros_uso');
    const tn = $('t-numeros');
    if (N.status !== 'ok') { tn.replaceChildren(); return; }
    $('numeros-vacio').hidden = N.data.length > 0;
    if (!enEdicion) { $('n-codigo').value = siguienteCodigo(); if (!$('n-inicio').value) $('n-inicio').value = HOY; }
    dibujarMsgCampanas(); dibujarMsgDias();
    // Un dato del número: el mismo dibujo sirve para la fila y para el detalle que se despliega
    const dato = (td, c, f) => {
        if (c === 'producto') {
          const se = document.createElement('select'); se.className = 'ag-sel'; se.style.cssText = 'padding:3px 6px;font-size:11.5px'; se.setAttribute('aria-label', 'Producto de ' + f.codigo);
          [['Arte', 'Arte'], ['Devo', 'Devo'], ['Hilo', 'Hilo'], ['Ambos', 'Todos los productos']].forEach(([v, n]) => se.appendChild(new Option(n, v)));
          const antes = valProd(window.idealabProducto.prodNum(f)); se.value = antes;
          se.addEventListener('change', async () => {
            se.disabled = true;
            try { await ponerTitulo('Numeros!K1'); await escribir('update_values', { range: 'Numeros!K' + f.fila, values: [[se.value]] }, antesFila('Numeros!A' + f.fila, f.codigo)); avisar('n-msg', f.codigo + ' quedó para ' + (se.value === 'Ambos' ? 'todos los productos' : se.value) + '.', true); dash.refresh('numeros'); }
            catch (e) { avisar('n-msg', textoError(e), false); se.value = antes; }
            se.disabled = false;
          });
          td.appendChild(se); return true;
        }
        if (c === 'operador') {
          const se = document.createElement('select'); se.className = 'ag-sel'; se.style.cssText = 'padding:3px 6px;font-size:11.5px'; se.setAttribute('aria-label', 'Operador de ' + f.codigo);
          llenarOperadores(se, f.operador);
          const antes = se.value;
          se.addEventListener('change', async () => {
            se.disabled = true;
            try { await ponerTitulo('Numeros!L1', 'Operador'); await escribir('update_values', { range: 'Numeros!L' + f.fila, values: [[se.value]] }, antesFila('Numeros!A' + f.fila, f.codigo)); avisar('n-msg', f.codigo + (se.value ? ' quedó con operador ' + se.value + '.' : ' quedó sin operador.'), true); dash.refresh('numeros'); }
            catch (e) { avisar('n-msg', textoError(e), false); se.value = antes; }
            se.disabled = false;
          });
          td.appendChild(se); return true;
        }
        if (c === 'estado') {
          const se = document.createElement('select'); se.className = 'ag-sel'; se.style.cssText = 'padding:3px 6px;font-size:11.5px'; se.setAttribute('aria-label', 'Cambiar estado de ' + f.codigo);
          ['CALENTAMIENTO', 'ACTIVO', 'SIN USO', 'PAUSADO', 'BLOQUEADO'].forEach((o) => se.appendChild(new Option(o, o))); se.value = f.estado_hoja || 'CALENTAMIENTO';
          se.addEventListener('change', () => cambiarEstado(f, se.value, se)); td.appendChild(se);
          return true;
        }
        if (c === 'msg_hoy' || c === 'msg_rango') {
          const v = f[c]; td.textContent = v === null || v === undefined ? '—' : (f.msg_fuente === 'pagina' ? '≈ ' : '') + num.format(v);
          td.title = f.msg_fuente === 'numero' ? 'Conversaciones con mensajes iniciadas de los anuncios que mandan a este número' : 'Ningún anuncio detectado manda a este número';
          return true;
        }
        if (c === 'pagina') { td.textContent = f.pagina || '—'; if (f.pais_pagina) { const s2 = document.createElement('div'); s2.className = 'fp-aviso'; s2.textContent = 'Página de ' + f.pais_pagina; td.appendChild(s2); } return true; }
        if (c === 'inicio') { td.textContent = /^\d{4}-\d{2}-\d{2}$/.test(f.inicio) ? fLarga(f.inicio) + ' ' + f.inicio.slice(0, 4) : f.inicio || '—'; return true; }
        if (c === 'campanas') {
          const MC = dash.data('meta_campanas'); const nom = {}; if (MC.status === 'ok') MC.data.forEach((x) => { nom[x.campana_id] = x.campana; });
          td.textContent = f.campanas || '—';
          td.style.whiteSpace = 'normal'; td.style.minWidth = '220px'; return true;
        }
        if (c === 'editar') { const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ag-x'; bt.textContent = 'Editar'; bt.addEventListener('click', () => editarNumero(f)); td.appendChild(bt); return true; }
        td.textContent = f[c] === null || f[c] === undefined || f[c] === '' ? '—' : String(f[c]);
        return true;
    };
    const L = numerosOrden(N.data), pasa = (f, k) => k === 'todos' || f.estado === k;
    const nf = $('num-filtro'), F = [['todos', 'Todos'], ['ACTIVO', 'Activos'], ['CALENTAMIENTO', 'Calentamiento'], ['SIN USO', 'Sin uso'], ['BLOQUEADO', 'Bloqueados'], ['PAUSADO', 'Pausados']].filter(([k]) => k !== 'PAUSADO' || L.some((f) => pasa(f, k)));
    if (!F.some(([k]) => k === numFiltro)) numFiltro = 'todos';
    nf.replaceChildren(...F.map(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn'; b.textContent = n + ' ' + num.format(L.filter((f) => pasa(f, k)).length); b.setAttribute('aria-pressed', String(k === numFiltro)); b.addEventListener('click', () => { numFiltro = k; dibujar(); }); return b; }));
    const ver = L.filter((f) => pasa(f, numFiltro));
    $('num-nada').hidden = !!ver.length || !N.data.length;
    tabla(tn, [['codigo', 'Bot'], ['numero', 'Número'], ['estado', 'Estado'], ['msg_hoy', 'Mensajes hoy', 'num'], ['pais', 'País']], ver, {
      key: 'codigo',
      rowClass: (f) => { const p = window.idealabNumProblema(f); return (p ? 'num-' + p.niv : '') + (numAbierto === f.codigo ? ' num-ab' : ''); },
      celda: (td, c, f) => {
        if (c === 'codigo') { const b = document.createElement('button'), ab = numAbierto === f.codigo; b.type = 'button'; b.className = 'num-b'; b.setAttribute('aria-expanded', String(ab)); b.textContent = String(f.codigo).replace(/^B(\d+)$/i, 'Bot $1'); b.addEventListener('click', () => { numAbierto = ab ? null : f.codigo; dibujar(); }); td.appendChild(b); return true; }
        if (c === 'estado') { const sp = document.createElement('span'); sp.className = 'ag-pill ' + (f.estado === 'ACTIVO' ? 'r-Escalar' : f.estado === 'CALENTAMIENTO' ? 'r-Mantener' : f.estado === 'BLOQUEADO' ? 'r-Apagar' : 'r-Sin'); const t = String(f.estado || '—').toLowerCase(); sp.textContent = t[0].toUpperCase() + t.slice(1); td.appendChild(sp); return true; }
        if (c === 'pais') { td.textContent = f.pais || f.paises_pauta || '—'; return true; }
        return dato(td, c, f);
      },
      despues: (tr, f, tb) => {
        if (numAbierto !== f.codigo) return;
        const r = tb.insertRow(); r.className = 'num-det'; const td = r.insertCell(); td.colSpan = 5;
        const p = window.idealabNumProblema(f); if (p && p.niv !== 'gris') { const d = document.createElement('p'); d.className = 'num-por num-' + p.niv; d.textContent = p.t; td.appendChild(d); }
        const g = document.createElement('div'); g.className = 'num-g';
        [['producto', 'Producto'], ['estado', 'Cambiar estado'], ['celular', 'Celular'], ['operador', 'Operador'], ['portafolio', 'Portafolio'], ['inicio', 'Agregado'], ['pagina', 'Fan page'], ['campanas', 'Campañas activas'], ['nota', 'Nota']].forEach(([c, n]) => { if (c === 'nota' && !f.nota) return; const d = document.createElement('div'), l = document.createElement('small'), v = document.createElement('div'); l.textContent = n; if (c === 'campanas') v.textContent = String(f.campanas || '').split(',').filter((x) => x.trim() && x.trim() !== '—').length; else dato(v, c, f); if (c === 'nota') d.className = 'ancho'; d.append(l, v); g.appendChild(d); });
        td.appendChild(g); const e = document.createElement('div'); dato(e, 'editar', f); e.firstChild.className = 'ag-btn'; e.firstChild.textContent = 'Editar datos'; td.appendChild(e);
      },
    });
  }

  // Conversaciones por campaña, con el número al que manda cada una (detectado de Meta)
  const dibujarMsgCampanas = () => {
    const t = $('t-msg-camp'); if (!t) return;
    const M = dash.data('msg_campanas');
    document.querySelectorAll('#mc-filtro [data-f]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === mcFiltro)));
    if (M.status !== 'ok') { t.replaceChildren(); return; }
    const filas = M.data.filter((x) => mcFiltro === 'todas' || (mcFiltro === 'act') === (x.estado === 'ACTIVE'));
    $('mc-vacio').hidden = filas.length > 0;
    const dg = window.idealabWaDiag, sinDet = M.data.filter((x) => !x.detectado && (x.conv_rango || x.conv_hoy)).length;
    $('mc-nota').textContent = 'La misma columna de Meta Ads. El número sale solo si el nombre de la campaña, del conjunto o del anuncio lleva su código (por ejemplo «CHILE_VD5 QR B3»); si no, elígelo una vez en la lista.' + (sinDet ? ' Faltan ' + sinDet + ' campaña' + (sinDet > 1 ? 's' : '') + ' con mensajes.' : '');
    tabla(t, [['campana', 'Campaña'], ['estado', 'Estado'], ['pagina', 'Fan page'], ['numero', 'Número'], ['conv_hoy', 'Conversaciones hoy', 'num'], ['conv_rango', 'Conversaciones del periodo', 'num']], filas, {
      key: 'campana_id',
      celda: (td, c, f) => {
        if (c === 'estado') { td.textContent = f.estado === 'ACTIVE' ? 'Activa' : f.estado ? 'Apagada' : '—'; td.className = f.estado === 'ACTIVE' ? 'ag-pos' : 'x'; return true; }
        if (c === 'pagina') { td.textContent = f.pagina || '—'; return true; }
        if (c === 'numero') {
          if (f.detectado && f.fuente !== 'manual') { td.textContent = f.numero; td.className = 'ag-gold'; td.style.whiteSpace = 'normal'; return true; }
          const NN = dash.data('numeros'); if (NN.status !== 'ok') { td.textContent = f.numero; return true; }
          const se = document.createElement('select'); se.className = 'ag-sel'; se.style.cssText = 'padding:3px 6px;font-size:12px'; se.setAttribute('aria-label', 'Número de ' + f.campana);
          se.appendChild(new Option('¿A qué número?', ''));
          NN.data.forEach((n) => se.appendChild(new Option(n.codigo + ' · ' + (n.numero || n.celular), n.codigo)));
          se.value = f.fuente === 'manual' ? f.numero : '';
          se.addEventListener('change', () => asignarCampana(f, se.value, se));
          td.appendChild(se); return true;
        }
        if (c === 'conv_hoy' || c === 'conv_rango') { td.textContent = num.format(f[c] || 0); return true; }
        return false;
      },
    });
  };

  async function asignarCampana(f, codigo, se) {
    const N = dash.data('numeros'); if (N.status !== 'ok') return;
    const id = String(f.campana_id), cambios = [];
    N.data.forEach((n) => {
      const l = new Set(n.campanas_asig || []), tenia = l.has(id);
      if (n.codigo === codigo) l.add(id); else l.delete(id);
      if (tenia !== l.has(id)) cambios.push({ fila: n.fila, v: [...l].join(', '), codigo: n.codigo });
    });
    se.disabled = true; avisar('mc-msg', 'Guardando…', true);
    try {
      for (const c of cambios) await escribir('update_values', { range: 'Numeros!J' + c.fila, values: [[c.v]] }, antesFila('Numeros!A' + c.fila, c.codigo));
      avisar('mc-msg', codigo ? f.campana + ' cuenta ahora para ' + codigo + '.' : f.campana + ' quedó sin número.', true);
      dash.refresh('numeros');
    } catch (e) { avisar('mc-msg', textoError(e), false); }
    se.disabled = false;
  }

  // Mensajes en el tiempo: una línea por número
  const sumarDias = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const diasDe = (desde, hasta) => { const o = []; for (let f = desde; f <= hasta && o.length < 400; f = sumarDias(f, 1)) o.push(f); return o; };
  // Barras de mensajes por día con la línea de promedio de 3 días (mismo estilo de Gráficas)
  const barrasMsg = (caja, serie, alto) => {
    caja.replaceChildren();
    const W = Math.max(caja.clientWidth, 300), H = alto || 240, m = { t: 22, r: 16, b: 30, l: 44 };
    const svg = d3.select(caja).append('svg').attr('width', '100%').attr('viewBox', [0, 0, W, H]);
    const x = d3.scaleBand(serie.map((d) => d.fecha), [m.l, W - m.r]).padding(0.28);
    const y = d3.scaleLinear([0, Math.max(5, d3.max(serie, (d) => d.v) || 0)], [H - m.b, m.t]).nice();
    svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', tc('rgba(255,255,255,.06)'));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => num.format(v)).tickSize(0).tickPadding(8)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').remove());
    const cada = Math.ceil(serie.length / Math.max(1, Math.floor((W - m.l - m.r) / 52)));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(serie.filter((d, i) => i % cada === 0).map((d) => d.fecha)).tickFormat(fCorta).tickSize(0).tickPadding(10)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').attr('stroke', tc('rgba(255,255,255,.12)')));
    const bw = Math.min(34, x.bandwidth());
    const g = svg.append('g');
    serie.forEach((d) => {
      const cx = x(d.fecha) + x.bandwidth() / 2;
      g.append('rect').attr('x', cx - bw / 2).attr('width', bw).attr('y', y(d.v)).attr('height', Math.max(d.v ? 1 : 0, y(0) - y(d.v))).attr('rx', 3).attr('fill', d.fecha === HOY ? '#FFD34D' : '#F5B800');
      if (serie.length <= 16 && d.v) g.append('text').attr('x', cx).attr('y', y(d.v) - 5).attr('text-anchor', 'middle').attr('fill', tc('#E8EDF7')).attr('font-size', 10.5).text(num.format(d.v));
    });
    const prom = serie.map((d, i) => { const w = serie.slice(Math.max(0, i - 2), i + 1); return { fecha: d.fecha, v: w.reduce((a, b) => a + b.v, 0) / w.length }; });
    if (serie.length >= 3) {
      const linea = d3.line().x((d) => x(d.fecha) + x.bandwidth() / 2).y((d) => y(d.v)).curve(d3.curveMonotoneX);
      svg.append('path').attr('d', linea(prom)).attr('fill', 'none').attr('stroke', '#2DD4BF').attr('stroke-width', 2).attr('stroke-linecap', 'round').attr('style', 'filter: drop-shadow(0 0 4px #2DD4BF99)');
    }
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const [mx] = d3.pointer(ev); const i = Math.max(0, Math.min(serie.length - 1, Math.floor((mx - m.l) / x.step())));
        const d = serie[i];
        mostrarTip(caja, mx * (caja.clientWidth / W), 20, [[fLarga(d.fecha), 'd'], ['Mensajes ' + num.format(d.v), '', '#F5B800'], ['Promedio 3 días ' + dec.format(prom[i].v), '', '#2DD4BF']]);
      }).on('mouseleave', ocultarTip);
  };
  const fijarAtajo = (r) => {
    let desde = sumarDias(HOY, -9);
    if (r === 'mes') desde = HOY.slice(0, 8) + '01'; else if (r) desde = sumarDias(HOY, -(Number(r) - 1));
    $('md-desde').value = desde; $('md-hasta').value = HOY;
  };
  const dibujarMsgDias = () => {
    const grid = $('md-graf'); if (!grid) return;
    const D = dash.data('msg_dias');
    if (D.status !== 'ok') { grid.textContent = 'Cargando…'; return; }
    if (!$('md-desde').value || !$('md-hasta').value) fijarAtajo('10');
    $('md-desde').max = HOY; $('md-hasta').max = HOY;
    const sel = $('md-num'), v0 = sel.value;
    const nums = [...new Set(D.data.map((r) => r.numero))].sort((a, b) => (a[0] === 'B') === (b[0] === 'B') ? a.localeCompare(b, 'es', { numeric: true }) : a[0] === 'B' ? -1 : 1);
    if (sel.options.length !== nums.length + 1 || nums.some((n, i) => sel.options[i + 1].value !== n)) { sel.replaceChildren(new Option('Todos los números', ''), ...nums.map((n) => new Option(n, n))); sel.value = nums.includes(v0) ? v0 : ''; }
    let desde = $('md-desde').value, hasta = $('md-hasta').value;
    if (desde > hasta) [desde, hasta] = [hasta, desde];
    const dias = diasDe(desde, hasta);
    const val = {}; D.data.forEach((x) => { val[x.fecha + '|' + x.numero] = x.conversaciones; });
    const largo = dias.length, anteriores = diasDe(sumarDias(desde, -largo), sumarDias(desde, -1));
    const N = dash.data('numeros_uso'); const info = {}; if (N.status === 'ok') N.data.forEach((n) => { info[n.codigo] = n; });
    const tarjeta = (titulo, sub, serie, antes) => {
      const t = serie.reduce((a, d) => a + d.v, 0);
      const card = document.createElement('div'); card.className = 'g-mini';
      const h = document.createElement('div'); h.className = 'g-mini-h';
      const b = document.createElement('b'); b.textContent = titulo; if (sub) { const s2 = document.createElement('small'); s2.className = 'fp-aviso'; s2.style.marginLeft = '6px'; s2.textContent = sub; b.appendChild(s2); }
      const k = document.createElement('span');
      const kt = document.createElement('em'); kt.className = 'ag-gold'; kt.textContent = num.format(t) + ' mensajes';
      const kc = document.createElement('em');
      if (largo === 2) kc.textContent = 'hoy ' + num.format(serie[1].v) + ' · ayer ' + num.format(serie[0].v);
      else if (antes) { const pc = Math.round(((t - antes) / antes) * 100); kc.className = pc >= 0 ? 'ag-pos' : 'ag-neg'; kc.textContent = (pc >= 0 ? '+' : '') + pc + '% vs ' + largo + ' días antes'; }
      k.append(kt, kc); h.append(b, k); card.appendChild(h);
      const ch = document.createElement('div'); ch.className = 'ag-chart g-mini-c'; card.appendChild(ch);
      grid.appendChild(card);
      requestAnimationFrame(() => { try { barrasMsg(ch, serie, sel.value ? 300 : 230); } catch (e) { console.error(e); } });
    };
    grid.replaceChildren();
    const elegidos = (sel.value ? [sel.value] : nums).filter((n) => sel.value || dias.some((f) => val[f + '|' + n]));
    $('md-nota').textContent = 'Conversaciones con mensajes iniciadas de cada número, del ' + fLarga(desde) + ' al ' + fLarga(hasta) + '.';
    if (!elegidos.length) { const d = document.createElement('p'); d.className = 'ag-empty'; d.textContent = 'No hay mensajes en estas fechas.'; grid.appendChild(d); return; }
    if (!sel.value && elegidos.length > 1) tarjeta('Todos los números', '', dias.map((f) => ({ fecha: f, v: elegidos.reduce((a, n) => a + (val[f + '|' + n] || 0), 0) })), anteriores.reduce((a, f) => a + nums.reduce((b, n) => b + (val[f + '|' + n] || 0), 0), 0));
    elegidos.forEach((n) => tarjeta(n, info[n] ? [info[n].numero, info[n].pagina].filter(Boolean).join(' · ') : '', dias.map((f) => ({ fecha: f, v: val[f + '|' + n] || 0 })), anteriores.reduce((a, f) => a + (val[f + '|' + n] || 0), 0)));
  };
  $('md-rango').addEventListener('change', () => { const r = $('md-rango').value; if (r) { fijarAtajo(r); $('md-rango').value = ''; } dibujarMsgDias(); });
  ['md-num', 'md-desde', 'md-hasta'].forEach((id) => $(id).addEventListener('change', dibujarMsgDias));

  // ---------- Comprobantes: colores de bandera y qué se muestra por país ----------
  const MSJ_GRACIAS = '¡Gracias por ser parte de IdeaLab! Para nosotros eres importante.';
  // Países cuyo comprobante muestra la utilidad del país; en los demás solo va el % y lo que se le paga.
  // Desde dic 2026 todos los comprobantes son como el de Argentina: solo el % y lo que se le paga.
  const PAISES_CON_UTILIDAD = [];
  const sinTilde = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const verUtilidadEnComprobante = (pais) => PAISES_CON_UTILIDAD.includes(sinTilde(pais));
  const BANDERAS = {
    chile: { c: ['#0039A6', '#FFFFFF', '#D52B1E'], acento: '#E8403A', pdf: [[0, 57, 166], [255, 255, 255], [213, 43, 30]], ac: [232, 64, 58] },
    mexico: { c: ['#006847', '#FFFFFF', '#CE1126'], acento: '#1FA37A', pdf: [[0, 104, 71], [255, 255, 255], [206, 17, 38]], ac: [0, 140, 96] },
    argentina: { c: ['#74ACDF', '#FFFFFF', '#74ACDF'], acento: '#F6B40E', pdf: [[116, 172, 223], [255, 255, 255], [116, 172, 223]], ac: [74, 140, 205], sol: [246, 180, 14] },
    colombia: { c: ['#FCD116', '#003893', '#CE1126'], acento: '#FCD116', pdf: [[252, 209, 22], [0, 56, 147], [206, 17, 38]], ac: [214, 168, 0] },
    venezuela: { c: ['#FFCC00', '#00247D', '#CF142B'], acento: '#FFCC00', pdf: [[255, 204, 0], [0, 36, 125], [207, 20, 43]], ac: [214, 168, 0], estrellas: true },
    peru: { c: ['#D91023', '#FFFFFF', '#D91023'], acento: '#D91023', pdf: [[217, 16, 35], [255, 255, 255], [217, 16, 35]], ac: [217, 16, 35] },
    espana: { c: ['#AA151B', '#F1BF00', '#AA151B'], acento: '#F1BF00', pdf: [[170, 21, 27], [241, 191, 0], [170, 21, 27]], ac: [214, 168, 0] },
  };
  const estrella = (cx, cy, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.4 : r; d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2); } return d + 'Z'; };
  // Banderas dibujadas (SVG fijo, 30×20)
  const SVG_BANDERA = {
    chile: '<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#D52B1E"/><rect width="10" height="10" fill="#0039A6"/><path d="' + estrella(5, 5, 3) + '" fill="#fff"/>',
    mexico: '<rect width="10" height="20" fill="#006847"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#CE1126"/><circle cx="15" cy="10" r="2.6" fill="#8C6A2F"/>',
    argentina: '<rect width="30" height="20" fill="#74ACDF"/><rect y="6.67" width="30" height="6.67" fill="#fff"/><circle cx="15" cy="10" r="2.2" fill="#F6B40E"/>',
    colombia: '<rect width="30" height="10" fill="#FCD116"/><rect y="10" width="30" height="5" fill="#003893"/><rect y="15" width="30" height="5" fill="#CE1126"/>',
    peru: '<rect width="30" height="20" fill="#fff"/><rect width="10" height="20" fill="#D91023"/><rect x="20" width="10" height="20" fill="#D91023"/>',
    espana: '<rect width="30" height="20" fill="#AA151B"/><rect y="5" width="30" height="10" fill="#F1BF00"/><rect x="7" y="7.6" width="4" height="4.8" rx="1.2" fill="#AA151B"/><rect x="7.6" y="6.4" width="2.8" height="1" fill="#AA151B"/>',
    venezuela: '<rect width="30" height="6.67" fill="#FFCC00"/><rect y="6.67" width="30" height="6.67" fill="#00247D"/><rect y="13.33" width="30" height="6.67" fill="#CF142B"/>' + [...Array(8).keys()].map((i) => { const a = Math.PI * (1.1 + (i * 0.8) / 7); return '<path d="' + estrella(15 + 5.2 * Math.cos(a), 12.4 + 5.2 * Math.sin(a), 0.9) + '" fill="#fff"/>'; }).join(''),
  };
  const banderaDe = (pais) => BANDERAS[sinTilde(pais)] || { c: ['#94A3B8', '#CBD5E1', '#94A3B8'], acento: '#94A3B8', pdf: [[148, 163, 184], [203, 213, 225], [148, 163, 184]], ac: [100, 116, 139] }; // sin país: gris neutro, para que no parezca la bandera de ninguno

  // ---------- Descuadres (plata que falta al cruzar cuentas) y nombre de cada proveedor ----------
  // Un descuadre se guarda en la pestaña Avances con la nota «[DESCUADRE] …»: no es plata que llegó,
  // se le descuenta al proveedor de su comisión. En su comprobante solo sale la comisión ya descontada.
  const MARCA_DESC = '[DESCUADRE]';
  const esDescuadre = (a) => /^\s*\[DESCUADRE\]/i.test(String((a && a.nota) || ''));
  const notaSinMarca = (t) => String(t || '').replace(/^\s*\[DESCUADRE\]\s*/i, '');
  const descuadreDe = (periodo, pais) => {
    const A = dash.data('avances');
    const l = A.status === 'ok' ? A.data.filter((a) => a.periodo === periodo && a.pais === pais && esDescuadre(a)) : [];
    return { n: l.length, local: Math.round(l.reduce((x, a) => x + (a.monto || 0), 0) * 100) / 100, cop: Math.round(l.reduce((x, a) => x + (a.cop || 0), 0)) };
  };
  // Comisión que de verdad se le paga: su % de la utilidad − el descuadre (nunca menos de 0)
  const comisionNeta = (r) => {
    const d = descuadreDe(r.periodo, r.pais);
    if (!d.n) return { local: r.comision_local, cop: r.comision, desc: d, falta: 0 };
    const local = r.moneda && r.moneda !== 'COP';
    const base = local ? r.comision_local || 0 : r.comision || 0, desc = local ? d.local : d.cop;
    const neta = Math.max(0, Math.round((base - desc) * 100) / 100);
    return { local: neta, cop: local ? (r.tasa ? Math.round(neta * r.tasa) : 0) : Math.round(neta), desc: d, falta: Math.max(0, Math.round((desc - base) * 100) / 100) };
  };
  // Adelanto que ya se le dio al proveedor (desde tus cuentas) en ese cierre, más lo que deba de antes: en COP y en su moneda
  const adlProv = (r) => {
    const e = adlEstado(r.periodo, '', 'proveedor:' + r.pais), c = (e.adel || 0) + (e.deuda || 0);
    const local = r.moneda && r.moneda !== 'COP';
    return { cop: c, local: local ? (r.tasa ? Math.round((c / r.tasa) * 100) / 100 : 0) : c };
  };
  // ---------- Bonificaciones: las calcula el cierre (filas «bono» de liquidacion), en la moneda de la persona y en pesos ----------
  const bonoLista = (periodo) => { const L = dash.data('liquidacion'); return L.status === 'ok' ? L.data.filter((r) => r.nivel === 'bono' && (!periodo || r.periodo === periodo)) : []; };
  const bonoSuma = (l) => ({ n: l.length, local: Math.round(l.reduce((x, b) => x + b.local, 0) * 100) / 100, cop: l.reduce((x, b) => x + b.cop, 0) });
  const bonoProv = (periodo, pais) => bonoSuma(bonoLista(periodo).filter((b) => b.pais === pais));
  // Solo los que el proveedor tomó de la plata que ya tiene en su cuenta
  const bonoPropio = (periodo, pais) => bonoSuma(bonoLista(periodo).filter((b) => b.pais === pais && b.propia));
  const nombreProv = (pais) => {
    const C = dash.data('config');
    const f = C.status === 'ok' ? C.data.find((c) => c.tipo === 'proveedor' && sinTilde(c.rol) === sinTilde(pais)) : null;
    return f ? f.nombre : '';
  };

  // ---------- Comprobante en PDF para el proveedor de cuentas ----------
  let jspdfProm = null;
  const cargarJsPDF = () => {
    if (window.jspdf) return Promise.resolve(window.jspdf);
    if (!jspdfProm) jspdfProm = new Promise((ok, mal) => {
      const fuentes = ['jspdf.umd.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
      const probar = (i) => {
        if (i >= fuentes.length) { jspdfProm = null; mal(new Error('No se pudo cargar el generador de PDF (revisa la conexión).')); return; }
        const sc = document.createElement('script'); sc.src = fuentes[i];
        sc.onload = () => (window.jspdf ? ok(window.jspdf) : probar(i + 1)); sc.onerror = () => { sc.remove(); probar(i + 1); };
        document.head.appendChild(sc);
      };
      probar(0);
    });
    return jspdfProm;
  };
  let logoProm = null;
  const cargarLogo = () => {
    if (!logoProm) logoProm = fetch('logo-3d.png').then((r) => (r.ok ? r.blob() : null)).then((b) => (b ? new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(null); fr.readAsDataURL(b); }) : null)).catch(() => null);
    return logoProm;
  };
  // Letra DM Sans para el comprobante (base64 para jsPDF); null si no carga
  let fuentesProm = null;
  const cargarFuentesPDF = () => {
    const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    if (!fuentesProm) fuentesProm = Promise.all(['fonts/DMSans-Regular.ttf', 'fonts/DMSans-Bold.ttf'].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).then(b64))).catch(() => { fuentesProm = null; return null; });
    return fuentesProm;
  };
  // jsPDF con letra estándar no trae el signo menos ni algunos espacios: se reemplazan
  const txtPDF = (t) => String(t ?? '').replace(/−/g, '-').replace(/[  ]/g, ' ').replace(/[–—]/g, '-');
  const comprobantePDF = async (r) => {
    // Nunca con la copia guardada en el equipo: solo con los datos recién traídos del Excel y de Meta
    if (document.body.dataset.copia || document.body.classList.contains('cargando')) throw new Error('Espera a que terminen de actualizarse los datos (o toca «Actualizar») y vuelve a generar el PDF.');
    const [{ jsPDF }, logo, fuentes] = await Promise.all([cargarJsPDF(), cargarLogo(), cargarFuentesPDF()]);
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    // Letra DM Sans (si no carga, sigue con Helvetica)
    let F = 'helvetica';
    if (fuentes) { try { doc.addFileToVFS('DMSans-Regular.ttf', fuentes[0]); doc.addFont('DMSans-Regular.ttf', 'DMSans', 'normal'); doc.addFileToVFS('DMSans-Bold.ttf', fuentes[1]); doc.addFont('DMSans-Bold.ttf', 'DMSans', 'bold'); F = 'DMSans'; } catch (e) { F = 'helvetica'; } }
    const W = 210, M = 24, R = W - M;
    const NAVY = [12, 22, 51], INK = [16, 24, 48], MUTED = [92, 104, 132], LINE = [222, 228, 240], CLARO = [196, 204, 224];
    const fl = banderaDe(r.pais);
    const local = r.moneda && r.moneda !== 'COP';
    const cn = comisionNeta(r), adP = adlProv(r), comLoc = Math.max(0, Math.round((cn.local - adP.local) * 100) / 100), comCop = Math.max(0, Math.round(cn.cop - adP.cop)), quienRecibe = nombreProv(r.pais);
    const num_ = 'CP-' + String(r.periodo).replace(/[^0-9A-Za-z]/g, '') + '-' + sinTilde(r.pais).replace(/[^a-z]/g, '').slice(0, 3).toUpperCase();
    const emitido = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    // «Del 1 al 31 de diciembre de 2026»
    const dd = (f) => ({ d: Number(f.slice(8, 10)), m: MESES_L[Number(f.slice(5, 7)) - 1], a: f.slice(0, 4) });
    const a0 = dd(r.desde), a1 = dd(r.hasta);
    const periodoTxt = a0.a !== a1.a ? 'Del ' + a0.d + ' de ' + a0.m + ' de ' + a0.a + ' al ' + a1.d + ' de ' + a1.m + ' de ' + a1.a
      : a0.m !== a1.m ? 'Del ' + a0.d + ' de ' + a0.m + ' al ' + a1.d + ' de ' + a1.m + ' de ' + a1.a
      : 'Del ' + a0.d + ' al ' + a1.d + ' de ' + a1.m + ' de ' + a1.a;
    const mon = local ? r.moneda : 'COP', valor = local ? comLoc : comCop;
    const plata = (v) => '$' + new Intl.NumberFormat('es-CO', { maximumFractionDigits: mon === 'COP' || mon === 'CLP' ? 0 : 2 }).format(v || 0) + ' ' + mon;
    const bn = bonoProv(r.periodo, r.pais), totalTxt = plata((valor || 0) + bn.local);
    const nombreP = quienRecibe || 'Proveedor de ' + r.pais;
    const t = (s, x, y, o) => doc.text(txtPDF(s), x, y, o);
    const fuente = (peso, tam, color) => { doc.setFont(F, peso); doc.setFontSize(tam); doc.setTextColor(...color); };

    // Encabezado azul con la marca
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, 43, 'F');
    if (logo) { try { doc.addImage(logo, 'PNG', M - 1.5, 8.5, 15.5, 15.5); } catch (e) {} }
    fuente('bold', 19.5, [255, 255, 255]); t('IdeaLab', M + 16.5, 19.8);
    fuente('bold', 16.5, [255, 255, 255]); t('Comprobante de pago', M, 33.8);
    fuente('bold', 8.5, [255, 255, 255]); t('N.º ' + num_, R, 15.3, { align: 'right' });
    fuente('normal', 7.5, CLARO); t('Emitido el ' + emitido, R, 21, { align: 'right' });
    // Franja con los colores de la bandera
    fl.pdf.forEach((c, i) => { doc.setFillColor(...c); doc.rect((W / 3) * i, 43, W / 3 + 0.2, 1.5, 'F'); });

    // Proveedor y país
    fuente('normal', 8, MUTED); t('Proveedor', M, 57);
    fuente('bold', 16, INK); t(nombreP, M, 64.6);
    fuente('bold', 10.5, INK); t(r.pais, R, 65, { align: 'right' });
    doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(M, 80.5, R, 80.5);

    // Período y porcentaje
    fuente('normal', 8, MUTED); t('Período de liquidación', M, 88.5); t('Porcentaje aplicado', R, 88.5, { align: 'right' });
    fuente('bold', 11.5, INK); t(periodoTxt + (r.completo ? '' : ' (en curso)'), M, 96); t(num.format(r.pct_prov) + ' %', R, 96, { align: 'right' });

    // Con bonificación: su porcentaje y el bono van aparte, y abajo el total
    let y0 = 107;
    if (bn.n) {
      const motivos = [...new Set(bonoLista(r.periodo).filter((b) => b.pais === r.pais).map((b) => String(b.nota || '').trim()).filter(Boolean))].join(', ');
      doc.setDrawColor(...LINE); doc.line(M, 102, R, 102);
      fuente('normal', 10, MUTED); t('Comisión del período', M, 110.5); t(doc.splitTextToSize(txtPDF('Bonificación' + (motivos ? ' · ' + motivos : '')), 105)[0], M, 118.5);
      fuente('bold', 11, INK); t(plata(valor), R, 110.5, { align: 'right' }); t(plata(bn.local), R, 118.5, { align: 'right' });
      y0 = 126;
    }
    // Total a pagar
    doc.setFillColor(...NAVY); doc.roundedRect(M, y0, R - M, 32.6, 3, 3, 'F');
    fuente('bold', 8.5, [255, 255, 255]); t('Total a pagar', M + 7.2, y0 + 9.4);
    fuente('bold', 23, [255, 255, 255]); t(totalTxt, M + 7.2, y0 + 22.5);

    doc.setDrawColor(...LINE); doc.line(M, y0 + 43, R, y0 + 43);
    fuente('bold', 8.5, INK); t('Gracias por ser parte de IdeaLab.', M, y0 + 50.8);
    const nombre = 'Comprobante_' + String(r.pais).normalize('NFD').replace(/[^A-Za-z0-9]/g, '') + '_' + String(r.periodo) + '.pdf';
    return { blob: doc.output('blob'), nombre };
  };
  const botonesComprobante = (d, r) => {
    const fila = document.createElement('div'); fila.className = 'ag-recibo-acc';
    const msg = document.createElement('span'); msg.className = 'ag-recibo-msg';
    const mk = (txt, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn'; b.textContent = txt; b.addEventListener('click', async () => { b.disabled = true; const t = b.textContent; b.textContent = 'Generando…'; msg.textContent = ''; try { await fn(await comprobantePDF(r)); } catch (e) { if (e && e.name !== 'AbortError') msg.textContent = String((e && e.message) || e); } b.disabled = false; b.textContent = t; }); fila.appendChild(b); };
    const bajar = ({ blob, nombre }) => { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
    mk('Descargar PDF', bajar);
    const prueba = typeof File === 'function' && navigator.canShare ? (() => { try { return navigator.canShare({ files: [new File([''], 'x.pdf', { type: 'application/pdf' })] }); } catch (e) { return false; } })() : false;
    if (prueba) mk('Compartir', async ({ blob, nombre }) => { const f = new File([blob], nombre, { type: 'application/pdf' }); await navigator.share({ files: [f], title: 'Comprobante ' + r.pais, text: 'Comprobante de pago · ' + r.pais + ' · ' + fLarga(r.desde) + ' al ' + fLarga(r.hasta) }); });
    fila.appendChild(msg); d.appendChild(fila);
  };

  // ---------- Creativos ----------
  const CR_ESTADOS = ['Sin publicar', 'En testeo', 'Escalado', 'Apagado', 'Murió en testeo'];
  const CR_CLASE = { 'Sin publicar': 'sp', 'En testeo': 'tt', 'Escalado': 'es', 'Murió en testeo': 'mu', 'Apagado': 'ap', 'Escaló y se apagó': 'ap', 'Subiendo': 'sb' };
  let crSubiendo = false, crPaisForm = null, crNotaEd = null, crHist = {}, crPlay = null, crEnfEd = null, crPend = [];
  // El enfoque va al inicio de la columna Nota («Enfoque: … · resto de la nota»), así no hace falta tocar el servidor
  const crLimpiaEnf = (t) => String(t || '').replace(/[·\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
  const crNotaCon = (enfoque, nota) => [crLimpiaEnf(enfoque) ? 'Enfoque: ' + crLimpiaEnf(enfoque) : '', String(nota || '').trim()].filter(Boolean).join(' · ');
  const crQuien = () => { let q = null; try { q = localStorage.getItem('idealab_quien'); } catch (e) {} return q === 'Alejandra Acosta' ? q : 'Anthony Guiñan'; };
  $('cr-quien-b').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (!b) return; try { localStorage.setItem('idealab_quien', b.dataset.q); } catch (x) {} dibujar(); });
  const crDif = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
  // Días en testeo y en escala de un país: testeo va del inicio al día antes de escalar; escala, del día que escaló al fin (o hoy)
  const crDiasPais = (p) => {
    const finT = p.escala || (p.fin ? null : null);
    const test = p.escala ? crDif(p.inicio, p.escala) : crDif(p.inicio, p.fin || HOY) + 1;
    const esc = p.escala ? crDif(p.escala, p.fin || HOY) + 1 : 0;
    return { test: Math.max(0, test), esc: Math.max(0, esc), total: crDif(p.inicio, p.fin || HOY) + 1, activo: !p.fin, finT };
  };
  const crResultado = (p) => (p.fin ? (p.escala ? 'Escaló y se apagó' : 'Murió en testeo') : p.escala ? 'Escalado' : 'En testeo');
  // Lo que está pautando HOY en Meta (anuncios activos o con gasto hoy). Meta_diario solo trae días cerrados,
  // así que sin esto un creativo que arrancó hoy saldría «Sin publicar» hasta mañana.
  // El producto sale del nombre de la campaña (ART / DEVO / HILO) y el código, del nombre del anuncio (VD_5 = VD5).
  const CR_TOKEN = { arte: /^ART(E)?$/, peque: /^DEVO$/, hilo: /^(HILO|BORDA)$/ };
  const crVivoHoy = () => {
    const out = {}, fuente = (id) => (dash.crudo ? dash.crudo(id) : dash.data(id).data) || [];
    const pon = (campana, anuncio, gasto) => {
      const partes = String(campana || '').toUpperCase().split(/[_\s]+/).filter(Boolean);
      const prod = Object.keys(CR_TOKEN).find((k) => partes.some((t) => CR_TOKEN[k].test(t)));
      const cod = String(anuncio || '').toUpperCase().replace(/[\s_-]+/g, '').match(/^(IMG|VD)\d+/);
      if (!prod || !cod) return;
      const k = prod + '|' + cod[0], v = out[k] || (out[k] = { paises: [], escala: false, gasto: 0 });
      if (partes[0] && !v.paises.includes(partes[0])) v.paises.push(partes[0]);
      if (partes.includes('ESC')) v.escala = true;
      v.gasto += Number(gasto) || 0;
    };
    fuente('meta_creativos').forEach((a) => { if (a.estado === 'ACTIVE') pon(a.campana, a.anuncio, 0); });
    fuente('meta_hoy').forEach((r) => { if ((Number(r.gasto) || 0) > 0) pon(r.campana, r.anuncio, r.gasto); });
    return out;
  };
  const crEstado = (c) => {
    const ps = c.paises || [];
    const rd = c.rendimiento;
    if (!ps.length && c.vivo && !(rd && rd.pautando)) return c.vivo.escala || (rd && rd.escalado) ? 'Escalado' : 'En testeo';
    if (!ps.length && rd) return rd.escalado ? (rd.pautando ? 'Escalado' : 'Escaló y se apagó') : rd.pautando ? 'En testeo' : 'Murió en testeo';
    if (!ps.length) return c.estadoHoja === 'Subiendo' && !c.enlace ? 'Subiendo' : 'Sin publicar';
    if (ps.some((p) => p.escala && !p.fin)) return 'Escalado';
    if (ps.some((p) => !p.escala && !p.fin)) return 'En testeo';
    return ps.some((p) => p.escala) ? 'Apagado' : 'Murió en testeo';
  };
  const nDias = (n) => num.format(n) + (n === 1 ? ' día' : ' días');
  const crMiniatura = (c) => (c.id ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(c.id) + '&sz=w800' : '');
  // Visor grande para imágenes (y videos a pantalla completa)
  const crVisor = (() => {
    const v = document.createElement('div'); v.className = 'cr-visor'; v.hidden = true;
    const cerrar = document.createElement('button'); cerrar.type = 'button'; cerrar.className = 'cr-visor-x'; cerrar.textContent = '✕'; cerrar.setAttribute('aria-label', 'Cerrar');
    const cont = document.createElement('div'); cont.className = 'cr-visor-c';
    const tit = document.createElement('b'); tit.className = 'cr-visor-t';
    v.append(cerrar, tit, cont); document.body.appendChild(v);
    const ocultar = () => { v.hidden = true; cont.replaceChildren(); };
    cerrar.addEventListener('click', ocultar); v.addEventListener('click', (e) => { if (e.target === v) ocultar(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !v.hidden) ocultar(); });
    return (c) => {
      cont.replaceChildren(); tit.textContent = c.codigo;
      if (c.tipo === 'Video') { const f = document.createElement('iframe'); f.src = 'https://drive.google.com/file/d/' + encodeURIComponent(c.id) + '/preview'; f.allow = 'autoplay; fullscreen'; f.allowFullscreen = true; cont.appendChild(f); }
      else { const im = document.createElement('img'); im.alt = c.codigo; im.referrerPolicy = 'no-referrer'; im.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(c.id) + '&sz=w2000'; cont.appendChild(im); }
      v.hidden = false;
    };
  })();
  const crGuardarPais = async (c, p, cambios, msg) => {
    const d = { ...p, ...cambios };
    await window.idealabCreativos.enviar({ accion: 'creativos_pais_guardar', id: p.id || '', codigo: c.codigo, pais: d.pais, inicio: d.inicio, escala: d.escala || '', fin: d.fin || '', nota: d.nota || '' });
    avisar('cr-msg', msg || c.codigo + ' · ' + d.pais + ' guardado.', true);
    await window.idealabCreativos.recargar();
  };
  function formPais(c, p, cont) {
    const lista = (window.idealabCrMeta && window.idealabCrMeta.lista_paises) || [];
    const fm = document.createElement('div'); fm.className = 'cr-form';
    const l0 = document.createElement('label'); l0.textContent = 'País'; const sp = document.createElement('select'); sp.className = 'ag-sel';
    [...new Set([...lista, ...(p && p.pais && !lista.includes(p.pais) ? [p.pais] : [])])].forEach((x) => sp.appendChild(new Option(x, x))); sp.appendChild(new Option('Otro…', '__otro'));
    const otro = document.createElement('input'); otro.className = 'ag-in'; otro.placeholder = 'Escribe el país'; otro.hidden = true;
    sp.value = p ? p.pais : lista[0] || '__otro'; otro.hidden = sp.value !== '__otro';
    sp.addEventListener('change', () => { otro.hidden = sp.value !== '__otro'; if (!otro.hidden) otro.focus(); });
    l0.append(sp, otro);
    const fecha = (lb, val) => { const l = document.createElement('label'); l.textContent = lb; const i = document.createElement('input'); i.type = 'date'; i.className = 'ag-in'; i.value = val || ''; i.max = HOY; l.appendChild(i); fm.appendChild(l); return i; };
    fm.appendChild(l0);
    const fi = fecha('Empezó el testeo', p ? p.inicio : HOY), fe = fecha('Escaló (opcional)', p && p.escala), ff = fecha('Se apagó (opcional)', p && p.fin);
    const l4 = document.createElement('label'); l4.className = 'ancho'; l4.textContent = 'Nota'; const no = document.createElement('input'); no.className = 'ag-in'; no.placeholder = 'Campaña, cuenta, presupuesto…'; no.value = p ? p.nota : ''; l4.appendChild(no); fm.appendChild(l4);
    const dur = document.createElement('p'); dur.className = 'cr-dur'; fm.appendChild(dur);
    const calc = () => { if (!fi.value) { dur.textContent = ''; return; } const d = crDiasPais({ inicio: fi.value, escala: fe.value, fin: ff.value }); dur.textContent = (fe.value ? nDias(d.test) + ' en testeo · ' + nDias(d.esc) + ' en escala' : nDias(d.test) + ' en testeo') + (ff.value ? ' · ya se apagó' : ' · sigue activo'); };
    [fi, fe, ff].forEach((x) => x.addEventListener('change', calc)); calc();
    const bot = document.createElement('div'); bot.className = 'cr-form-b';
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = p ? 'Guardar cambios' : 'Agregar país';
    ok.addEventListener('click', async () => {
      const pais = sp.value === '__otro' ? otro.value.trim() : sp.value;
      if (!pais) { avisar('cr-msg', 'Elige o escribe el país.', false); return; }
      if (!fi.value) { avisar('cr-msg', 'Pon el día en que empezó el testeo.', false); return; }
      if (fe.value && fe.value < fi.value) { avisar('cr-msg', 'El día de escala no puede ser antes del inicio del testeo.', false); return; }
      if (ff.value && ff.value < (fe.value || fi.value)) { avisar('cr-msg', 'El día en que se apagó no puede ser antes del inicio.', false); return; }
      if (!p && (c.paises || []).some((x) => x.pais === pais && !x.fin)) { avisar('cr-msg', c.codigo + ' ya está activo en ' + pais + '. Edita ese registro.', false); return; }
      ok.disabled = true; ok.textContent = 'Guardando…';
      try { crPaisForm = null; await crGuardarPais(c, p || {}, { pais, inicio: fi.value, escala: fe.value, fin: ff.value, nota: no.value.trim() }, c.codigo + ' · ' + pais + ': ' + dur.textContent + '.'); }
      catch (e) { avisar('cr-msg', 'No se pudo guardar: ' + e.message, false); ok.disabled = false; ok.textContent = 'Guardar'; }
    });
    const no2 = document.createElement('button'); no2.type = 'button'; no2.className = 'ag-x'; no2.textContent = 'Cancelar'; no2.addEventListener('click', () => { crPaisForm = null; dibujar(); });
    bot.append(ok, no2);
    if (p && p.id) {
      const del = document.createElement('button'); del.type = 'button'; del.className = 'ag-x'; del.textContent = 'Borrar este país'; del.style.marginLeft = 'auto';
      del.addEventListener('click', async () => {
        if (del.dataset.seguro !== '1') { del.dataset.seguro = '1'; del.textContent = '¿Seguro? Toca otra vez'; del.style.color = 'var(--ag-bad)'; setTimeout(() => { del.dataset.seguro = ''; del.textContent = 'Borrar este país'; del.style.color = ''; }, 4000); return; }
        del.disabled = true;
        try { await window.idealabCreativos.enviar({ accion: 'creativos_pais_borrar', id: p.id }); crPaisForm = null; avisar('cr-msg', p.pais + ' quitado de ' + c.codigo + '.', true); window.idealabCreativos.recargar(); }
        catch (e) { avisar('cr-msg', 'No se pudo borrar: ' + e.message, false); del.disabled = false; }
      });
      bot.appendChild(del);
    }
    fm.appendChild(bot); cont.appendChild(fm);
  }
  // ---------- Histórico de creativos: cuántos se subieron y cuántos se pusieron a pautar por quincena o por mes ----------
  // «Se pautó» = el primer día que salió en un país (lo que se registró con «+ País» o lo que muestran las campañas), dentro del periodo.
  let crhPlay = null;
  const crhAbiertos = new Set();
  const CR_PROD_NOM = { arte: 'Arte', peque: 'Devo', hilo: 'Hilo' };
  const crhPeriodos = (tipo) => {
    const out = []; let y = Number(HOY.slice(0, 4)), m = Number(HOY.slice(5, 7)), d = Number(HOY.slice(8, 10));
    const ult = (yy, mm) => new Date(Date.UTC(yy, mm, 0)).getUTCDate(), f = (yy, mm, dd) => yy + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
    if (tipo === 'm') { for (let k = 0; k < 8; k++) { out.push({ desde: f(y, m, 1), hasta: f(y, m, ult(y, m)), nom: MESES[m - 1] + ' ' + y }); m--; if (!m) { m = 12; y--; } } return out; }
    let q = d <= 15 ? 1 : 2;
    for (let k = 0; k < 12; k++) {
      out.push(q === 1 ? { desde: f(y, m, 1), hasta: f(y, m, 15), nom: '1–15 ' + MESES[m - 1] + ' ' + y } : { desde: f(y, m, 16), hasta: f(y, m, ult(y, m)), nom: '16–' + ult(y, m) + ' ' + MESES[m - 1] + ' ' + y });
      if (q === 2) q = 1; else { q = 2; m--; if (!m) { m = 12; y--; } }
    }
    return out;
  };
  // Por país: desde cuándo y hasta cuándo se pautó (fin vacío = sigue pautando). Junta lo registrado a mano y lo de las campañas.
  const crhPaises = (c) => {
    const m = {};
    const pon = (pais, ini, fin, sigue) => {
      if (!pais || !ini) return;
      const x = m[pais] || (m[pais] = { inicio: ini, fin: '', sigue: false, fins: [] });
      if (ini < x.inicio) x.inicio = ini;
      if (sigue) x.sigue = true; else if (fin) x.fins.push(fin);
    };
    (c.paises || []).forEach((p) => pon(p.pais, p.inicio, p.fin, !p.fin));
    ((c.rendimiento && c.rendimiento.paises) || []).forEach((p) => pon(p.pais, p.inicio, p.ultimo || '', !!p.pautando));
    // Lo que arrancó hoy en Meta y Meta_diario aún no cuenta
    ((c.vivo && c.vivo.paises) || []).forEach((p) => { if (!Object.keys(m).some((k) => k.toUpperCase().startsWith(p.slice(0, 3)))) pon(p, HOY, '', true); });
    Object.values(m).forEach((x) => { x.fin = x.sigue ? '' : x.fins.sort().slice(-1)[0] || ''; });
    return m;
  };
  const crhF = (f) => Number(f.slice(8, 10)) + ' ' + MESES[Number(f.slice(5, 7)) - 1];
  function dibujarHistoricoCr(lista, pr) {
    const tipo = $('crh-tipo').value || 'q', sel = $('crh-per'), pers = crhPeriodos(tipo);
    const firma = tipo + HOY;
    if (sel.dataset.firma !== firma) { const v = sel.value; sel.replaceChildren(...pers.map((x, i) => new Option(x.nom + (i === 0 ? ' (actual)' : ''), x.desde + '|' + x.hasta))); sel.value = pers.some((x) => x.desde + '|' + x.hasta === v) ? v : pers[0].desde + '|' + pers[0].hasta; sel.dataset.firma = firma; }
    const [desde, hasta] = sel.value.split('|'), per = pers.find((x) => x.desde === desde) || pers[0];
    const dentro = (f) => f && f >= desde && f <= hasta;
    const subidos = lista.filter((c) => dentro(String(c.subido || '').slice(0, 10)));
    // Cuenta si estuvo pautando en algún día del periodo (empezó antes y sigue, o empezó/murió dentro)
    const pautados = lista.map((c) => { const m = crhPaises(c); const ps = Object.keys(m).filter((p) => m[p].inicio <= hasta && (m[p].fin || HOY) >= desde).sort((a, b) => m[a].inicio.localeCompare(m[b].inicio)); return ps.length ? { c, ps: ps.map((p) => ({ pais: p, f: m[p].inicio, fin: m[p].fin, nuevo: m[p].inicio >= desde })) } : null; }).filter(Boolean)
      .sort((a, b) => a.ps[0].f.localeCompare(b.ps[0].f));
    const res = $('crh-res'), grid = $('crh-grid'); res.replaceChildren(); grid.replaceChildren();
    const cods = (arr) => arr.map((x) => (pr === 'todos' ? CR_PROD_NOM[x.producto] + ' ' : '') + x.codigo).join(', ');
    const rango = per.nom.replace(/ \d{4}$/, '');
    const l1 = document.createElement('p'); l1.className = 'crh-l';
    const b1 = document.createElement('b'); b1.textContent = 'Se pautaron ' + num.format(pautados.length) + (pautados.length === 1 ? ' creativo' : ' creativos') + ' (' + rango + ')';
    const nuevos = pautados.filter((x) => x.ps.some((p) => p.nuevo)).length;
    l1.append(b1, document.createTextNode(pautados.length ? ': ' + num.format(nuevos) + (nuevos === 1 ? ' empezó' : ' empezaron') + ' en este periodo y ' + num.format(pautados.length - nuevos) + ' ' + (pautados.length - nuevos === 1 ? 'venía' : 'venían') + ' pautando de antes.' : '.'));
    const l2 = document.createElement('p'); l2.className = 'crh-l2';
    l2.textContent = 'Se subieron ' + num.format(subidos.length) + (subidos.length === 1 ? ' creativo' : ' creativos') + (subidos.length ? ': ' + cods(subidos) : '') + '.';
    res.append(l1, l2);
    if (pr === 'todos') {
      const k = document.createElement('div'); k.className = 'crh-prods';
      ['arte', 'peque', 'hilo'].forEach((p) => { const d = document.createElement('span'); d.className = 'crh-chip p-' + p; d.textContent = CR_PROD_NOM[p] + ': ' + num.format(pautados.filter((x) => x.c.producto === p).length) + ' a pautar · ' + num.format(subidos.filter((x) => x.producto === p).length) + ' subidos'; k.appendChild(d); });
      res.appendChild(k);
    }
    // ---- Análisis del periodo: nombre de cada creativo con sus anuncios, pauta, ventas y ROAS (sin videos) ----
    // Dinero (pauta, ventas, facturación, ROAS) solo para los socios Anthony y Alejandra; el resto ve hasta los días pautados
    const sinPlata = !(window.idealabRol === 'socios' && /anthony|alejandra/i.test((window.idealabPersona && window.idealabPersona.nombre) || ''));
    // Código del creativo: VD5, «VD 5», «VD_5», «VD5 - copia» o «VD05» son el mismo VD5 (antes se partían por el nombre completo)
    const normCod = (t) => { const u = String(t || '').toUpperCase(); const m = u.match(/(?:^|[^A-Z])(VD|V|IMG|IM)[\s_.\-]*(\d+)/); if (m) return (m[1] === 'V' ? 'VD' : m[1] === 'IM' ? 'IMG' : m[1]) + Number(m[2]); return u.replace(/[^A-Z0-9]/g, ''); };
    // Producto de la campaña con la misma regla del resto de la app (nombre y cuenta): el Peque anterior no se cuenta como Arte
    const prodCamp = (ad) => (window.idealabProdCampana ? window.idealabProdCampana(ad) : 'arte');
    const VA = dash.data('vida_ads'), hayVida = VA.status === 'ok';
    const porCod = {};
    (hayVida ? VA.data : []).forEach((ad) => {
      const pd = prodCamp(ad); if (pd === 'viejo' || (pr !== 'todos' && pd !== pr)) return;
      const dd = (ad.serie || []).filter((x) => x.fecha >= desde && x.fecha <= hasta);
      const g = dd.reduce((t, x) => t + (x.gasto || 0), 0); if (!(g > 0)) return;
      const k = pd + '|' + normCod(ad.anuncio);
      const r = (porCod[k] = porCod[k] || { ads: [], gasto: 0, n: 0, cop: 0, conv: 0, dias: new Set(), vivo: false, paises: new Set(), codigo: normCod(ad.anuncio), producto: pd });
      r.ads.push(ad); r.gasto += g; r.n += dd.reduce((t, x) => t + (x.ventas_n || 0), 0); r.cop += dd.reduce((t, x) => t + (x.ventas_cop || 0), 0); r.conv += dd.reduce((t, x) => t + (x.conversaciones || 0), 0);
      dd.filter((x) => x.gasto > 0).forEach((x) => r.dias.add(x.fecha)); if (ad.activo) r.vivo = true; if (ad.pais) r.paises.add(ad.pais);
    });
    const filasA = pautados.map(({ c, ps }) => {
      const k = (c.producto || pr) + '|' + normCod(c.codigo), v = porCod[k]; if (v) v.usado = true;
      return { c, ps, v };
    });
    // Anuncios que pautaron con un código que no está en la biblioteca: también cuentan
    Object.values(porCod).filter((v) => !v.usado).forEach((v) => filasA.push({ c: { codigo: v.codigo || '(sin código)', producto: v.producto, sinFicha: true }, ps: [...v.paises].map((pa) => ({ pais: pa, f: v.ads.filter((a) => a.pais === pa).map((a) => a.inicio).sort()[0], fin: v.ads.some((a) => a.pais === pa && a.activo) ? '' : v.ads.filter((a) => a.pais === pa).map((a) => a.fin).sort().slice(-1)[0], nuevo: true })), v }));
    const IVA = window.IDEALAB_REGLAS.IVA;
    const estadoDe = (c, ps, v) => {
      const sigue = ps.some((p) => !p.fin) || (v && v.vivo);
      const rd = c.rendimiento || {};
      const esc = !!rd.escalado || (v && v.ads.some((a) => /(^|[^A-Z])ESC/i.test(a.campana || '')));
      if (sigue) return esc ? ['Escalado · sigue', 'ok'] : ['En testeo · sigue', 'vivo'];
      return esc ? ['Escaló y se apagó', 'off'] : ['Murió en testeo', 'muerto'];
    };
    filasA.forEach((f) => { f.est = estadoDe(f.c, f.ps, f.v); f.giva = f.v ? Math.round(f.v.gasto * IVA) : 0; f.cop = f.v ? Math.round(f.v.cop) : 0; f.roas = f.giva > 0 ? f.cop / f.giva : null; });
    filasA.sort((x, y) => (y.cop - x.cop) || (y.giva - x.giva) || String(x.c.codigo).localeCompare(String(y.c.codigo)));
    const nAds = filasA.reduce((t, f) => t + (f.v ? f.v.ads.length : 0), 0);
    const cuenta = (t) => filasA.filter((f) => f.est[0] === t).length;
    const tG = filasA.reduce((t, f) => t + f.giva, 0), tV = filasA.reduce((t, f) => t + f.cop, 0), tN = filasA.reduce((t, f) => t + (f.v ? f.v.n : 0), 0);
    const kp = document.createElement('div'); kp.className = 'crh-kpis';
    const kpi = (n, l, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; const b = document.createElement('b'); b.textContent = n; const sp = document.createElement('span'); sp.textContent = l; d.append(b, sp); kp.appendChild(d); };
    kpi(hayVida ? num.format(nAds) : '—', 'anuncios montados en Meta');
    kpi(num.format(filasA.length), 'creativos pautados');
    kpi(num.format(cuenta('En testeo · sigue') + cuenta('Escalado · sigue')), 'siguen pautando', 'vivo');
    kpi(num.format(cuenta('Escalado · sigue') + cuenta('Escaló y se apagó')), 'escalaron', 'ok');
    kpi(num.format(cuenta('Murió en testeo')), 'murieron en testeo', 'muerto');
    if (!sinPlata && hayVida) { kpi(cop.format(tG), 'pauta con IVA'); kpi(num.format(tN) + ' · ' + cop.format(tV), 'ventas atribuidas'); kpi(tG > 0 ? dec.format(tV / tG) + 'x' : '—', 'ROAS del periodo', tG > 0 && tV / tG >= 2 ? 'ok' : tG > 0 && tV / tG <= 1.1 ? 'muerto' : ''); }
    res.appendChild(kp);
    if (!filasA.length) { const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = 'Ningún creativo salió a pautar en este periodo.'; grid.appendChild(e); return; }
    const sc = document.createElement('div'); sc.className = 'ag-scroll'; sc.style.maxHeight = 'none';
    const t = document.createElement('table'); t.className = 'ag-table crh-tabla'; sc.appendChild(t); grid.appendChild(sc);
    const cols = [['Creativo', ''], ['Resultado', ''], ['Países y fechas', ''], ['Días pautados', 'num']];
    const tr = t.createTHead().insertRow(); cols.forEach(([n, cl]) => { const th = document.createElement('th'); th.textContent = n; if (cl) th.className = cl; tr.appendChild(th); });
    const tb = t.createTBody();
    filasA.forEach(({ c, ps, v, est, giva, cop: fc, roas }) => {
      const key = (c.producto || pr) + '|' + c.codigo, abierto = crhAbiertos.has(key);
      const r = tb.insertRow(); r.className = 'crh-fila' + (abierto ? ' on' : ''); r.title = abierto ? 'Toca para cerrar' : 'Toca para ver el detalle';
      const td0 = r.insertCell(); const fl = document.createElement('span'); fl.className = 'crh-flecha'; fl.textContent = abierto ? '▾' : '▸'; td0.appendChild(fl);
      const nb = document.createElement('b'); nb.textContent = c.codigo; td0.appendChild(nb);
      if (c.tipo) td0.append(' ', Object.assign(document.createElement('small'), { textContent: c.tipo }));
      if (pr === 'todos' && CR_PROD_NOM[c.producto]) { const pc = document.createElement('span'); pc.className = 'crh-chip p-' + c.producto; pc.style.marginLeft = '6px'; pc.textContent = CR_PROD_NOM[c.producto]; td0.appendChild(pc); }
      const sub = document.createElement('div'); sub.className = 'crh-sub'; sub.textContent = c.sinFicha ? 'No está en la biblioteca (nombre del anuncio en Meta)' : (c.enfoque ? '🎯 ' + c.enfoque : 'sin enfoque') + (c.por ? ' · subido por ' + c.por : ''); td0.appendChild(sub);
      const td1 = r.insertCell(); const pe = document.createElement('span'); pe.className = 'crh-est ' + est[1]; pe.textContent = est[0]; td1.appendChild(pe);
      const td2 = r.insertCell(); const pl = document.createElement('div'); pl.className = 'crh-ps';
      ps.forEach((p) => { const x = document.createElement('span'); x.textContent = p.pais + ' · ' + (p.f ? crhF(p.f) : '—') + ' – ' + (p.fin ? crhF(p.fin) : 'sigue'); if (!p.fin) x.className = 'vivo'; pl.appendChild(x); }); td2.appendChild(pl);
      const td3 = r.insertCell(); td3.className = 'num';
      if (v) td3.textContent = num.format(v.dias.size);
      else { // Sin datos de Meta (ej. sesión de creativos): días entre su inicio y su fin dentro del periodo
        const dset = new Set(); ps.forEach((q) => { if (!q.f) return; let d0 = q.f > desde ? q.f : desde; const d1 = (q.fin || HOY) < hasta ? (q.fin || HOY) : hasta; for (; d0 <= d1; d0 = sumar(d0, 1)) dset.add(d0); });
        td3.textContent = dset.size ? num.format(dset.size) : '—';
      }
      r.addEventListener('click', () => { if (crhAbiertos.has(key)) crhAbiertos.delete(key); else crhAbiertos.add(key); dibujarHistoricoCr(lista, pr); });
      if (!abierto) return;
      // ---- Detalle desplegado ----
      const rd = tb.insertRow(); rd.className = 'crh-det'; const tdd = rd.insertCell(); tdd.colSpan = cols.length;
      const box = document.createElement('div'); box.className = 'crh-box'; tdd.appendChild(box);
      const kk = document.createElement('div'); kk.className = 'crh-kpis';
      const k1 = (n, l, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; const b = document.createElement('b'); b.textContent = n; const sp = document.createElement('span'); sp.textContent = l; d.append(b, sp); kk.appendChild(d); };
      if (v) {
        const camps = new Set(v.ads.map((a) => a.campana_id || a.campana)), paisesN = new Set(v.ads.map((a) => a.pais)), activos = v.ads.filter((a) => a.activo).length;
        k1(num.format(v.ads.length) + (v.ads.length === 1 ? ' vez' : ' veces'), 'subido a Meta');
        k1(num.format(camps.size), camps.size === 1 ? 'campaña' : 'campañas'); k1(num.format(paisesN.size), paisesN.size === 1 ? 'país' : 'países'); k1(num.format(activos), activos === 1 ? 'anuncio activo' : 'anuncios activos', activos ? 'vivo' : 'muerto');
        if (!sinPlata) { k1(cop.format(giva), 'pauta con IVA'); k1(num.format(v.n), 'ventas'); k1(cop.format(fc), 'facturación'); k1(roas === null ? '—' : dec.format(roas) + 'x', 'ROAS', roas === null ? '' : roas >= 2 ? 'ok' : roas <= 1.1 ? 'muerto' : ''); }
        box.appendChild(kk);
        // Una fila por campaña donde estuvo, con lo de los días del periodo
        const pc = {};
        v.ads.forEach((a) => {
          const k = a.campana_id || a.campana, x = (pc[k] = pc[k] || { campana: a.campana, pais: a.pais, n_ads: 0, activo: false, g: 0, n: 0, cop: 0, d1: '', d2: '' });
          x.n_ads += 1; if (a.activo) x.activo = true;
          (a.serie || []).filter((q) => q.fecha >= desde && q.fecha <= hasta).forEach((q) => { x.g += q.gasto || 0; x.n += q.ventas_n || 0; x.cop += q.ventas_cop || 0; if (q.gasto > 0) { if (!x.d1 || q.fecha < x.d1) x.d1 = q.fecha; if (!x.d2 || q.fecha > x.d2) x.d2 = q.fecha; } });
        });
        const sc2 = document.createElement('div'); sc2.className = 'ag-scroll'; const t2 = document.createElement('table'); t2.className = 'ag-table'; sc2.appendChild(t2); box.appendChild(sc2);
        const c2 = [['Campaña', ''], ['País', ''], ['Pautó', ''], ['Estado', ''], ...(sinPlata ? [] : [['Pauta IVA', 'num'], ['Ventas', 'num'], ['Facturación', 'num'], ['ROAS', 'num']])];
        const h2 = t2.createTHead().insertRow(); c2.forEach(([n, cl]) => { const th = document.createElement('th'); th.textContent = n; if (cl) th.className = cl; h2.appendChild(th); });
        const b2 = t2.createTBody();
        Object.values(pc).sort((x, y) => y.cop - x.cop || y.g - x.g).forEach((x) => {
          const rr = b2.insertRow(); const gi = Math.round(x.g * IVA), ro = gi > 0 ? x.cop / gi : null;
          const cell = (txt, cl) => { const d = rr.insertCell(); if (cl) d.className = cl; d.textContent = txt; return d; };
          cell(x.campana); cell(x.pais); cell(x.d1 ? crhF(x.d1) + ' – ' + (x.activo && x.d2 >= HOY ? 'sigue' : crhF(x.d2)) : '—');
          const ce = rr.insertCell(); const ps2 = document.createElement('span'); ps2.className = 'crh-est ' + (x.activo ? 'vivo' : 'off'); ps2.textContent = x.activo ? 'Activa' : 'Apagada'; ce.appendChild(ps2);
          if (!sinPlata) { cell(cop.format(gi), 'num'); cell(num.format(x.n), 'num'); cell(cop.format(Math.round(x.cop)), 'num'); cell(ro === null ? '—' : dec.format(ro) + 'x', 'num ' + (ro === null ? '' : ro >= 2 ? 'ag-pos' : ro <= 1.1 ? 'ag-neg' : '')); }
        });
      } else {
        const cs = [...new Set(((c.rendimiento && c.rendimiento.paises) || []).flatMap((q) => q.campanas || []))];
        k1(cs.length ? num.format(cs.length) : '—', cs.length === 1 ? 'campaña' : 'campañas'); box.appendChild(kk);
        if (cs.length) { const ul = document.createElement('div'); ul.className = 'crh-ps'; ul.style.marginTop = '8px'; cs.forEach((n) => { const x = document.createElement('span'); x.textContent = n; ul.appendChild(x); }); box.appendChild(ul); }
      }
    });
    const nt = document.createElement('p'); nt.className = 'ag-note'; nt.style.marginTop = '8px';
    nt.textContent = 'Cuenta todo lo que pautó en ' + rango + ', aunque se haya apagado en el testeo. Toca un creativo para ver el detalle: «subido a Meta» = cuántas veces se montó como anuncio en el periodo (cada testeo, cada escala y cada duplicado en otro país cuenta una vez) y en qué campañas estuvo.' + (sinPlata ? '' : ' Pauta, ventas y ROAS son solo de los días del periodo, con las ventas atribuidas por AD ID en VEN 2026.');
    grid.appendChild(nt);
  }
  ['crh-tipo', 'crh-per'].forEach((id) => $(id).addEventListener('change', () => { if (id === 'crh-tipo') $('crh-per').dataset.firma = ''; crhPlay = null; try { const C = dash.data('creativos'); if (C.status === 'ok') dibujarHistoricoCr(C.data, window.idealabCreativos ? window.idealabCreativos.producto() : 'arte'); } catch (e) { console.error(e); } }));
  function dibujarCreativos() {
    const C = dash.data('creativos'), grid = $('cr-grid'), res = $('cr-res'), nx = $('cr-next');
    {
      const L = window.idealabCrRend, box = $('cr-linea');
      box.replaceChildren(); box.hidden = !L || !(L.referencias || []).length;
      if (L && (L.referencias || []).length) {
        const h = document.createElement('h3'); h.textContent = '🎯 Qué está vendiendo: haz más por esta línea'; box.appendChild(h);
        const p = document.createElement('p'); p.className = 'cr-linea-t';
        const enfDe = {}; (dash.data('creativos').data || []).forEach((c) => { if (c.enfoque) enfDe[c.codigo] = c.enfoque; });
        p.textContent = L.referencias.map((r) => r.codigo + (enfDe[r.codigo] ? ' («' + enfDe[r.codigo] + '»)' : '') + ': ' + r.paises).join(' · '); box.appendChild(p);
        if ((L.evitar || []).length) { const e = document.createElement('p'); e.className = 'cr-linea-e'; e.textContent = 'No funcionaron (cambia de enfoque frente a estos): ' + L.evitar.map((k) => k + (enfDe[k] ? ' («' + enfDe[k] + '»)' : '')).join(', '); box.appendChild(e); }
        const n = document.createElement('small'); n.textContent = 'Según las campañas hasta el ' + (L.hasta ? Number(L.hasta.slice(8, 10)) + ' ' + MESES[Number(L.hasta.slice(5, 7)) - 1] : 'último día') + '. Toca «✦ Analizar con ONY» en un creativo para ver su mensaje, dolor, solución y público.'; box.appendChild(n);
      }
    }
    { const pr = window.idealabCreativos ? window.idealabCreativos.producto() : 'arte';
      const info = { arte: ['Arte', 'ArteTerapia', 'IdeaLab · Creativos'], peque: ['Devo', 'Devo (devocional artístico para mujeres)', 'IdeaLab · Creativos Devo'], hilo: ['Hilo', 'Hilo (figuras con hilo)', 'IdeaLab · Creativos Hilo'] }[pr] || ['Arte', 'ArteTerapia', 'IdeaLab · Creativos'];
      $('cr-titulo').textContent = 'Creativos · ' + (pr === 'todos' ? 'Global' : info[0]);
      // En Global solo se consulta el histórico de los tres productos juntos
      $('cr-subir-card').hidden = pr === 'todos'; $('cr-bib-card').hidden = pr === 'todos';
      $('cr-sub').textContent = 'Sube imágenes y videos de ' + info[1] + ': cada uno recibe su código consecutivo y queda guardado en Google Drive (carpeta «' + info[2] + '»).'; }
    const se = $('cr-est'); if (se.options.length === 1) CR_ESTADOS.forEach((e) => se.appendChild(new Option(e, e)));
    if (C.status === 'error') {
      nx.replaceChildren(); res.replaceChildren(); grid.replaceChildren();
      const e = document.createElement('p'); e.className = 'ag-note f-aviso';
      e.textContent = C.message === 'sin_servidor_peque' ? 'Los creativos de Devo e Hilo se guardan aparte (su propia pestaña, su carpeta en Drive y su propio conteo). Para activarlo hay que publicar en Apps Script el servidor nuevo (Código.gs).' : C.message === 'sin_servidor' ? 'Para subir y ver los creativos hay que publicar en Apps Script la versión nueva del servidor (Código.gs).' : 'No se pudieron cargar los creativos: ' + C.message;
      grid.appendChild(e); return;
    }
    if (C.status !== 'ok') { grid.replaceChildren(); const e = document.createElement('span'); e.className = 'dash-skeleton'; e.textContent = 'Cargando creativos…'; grid.appendChild(e); return; }
    const vivoHoy = crVivoHoy(), prVivo = window.idealabCreativos ? window.idealabCreativos.producto() : 'arte';
    const todos = C.data.map((c) => { const x = { ...c, vivo: vivoHoy[(c.producto || prVivo) + '|' + c.codigo] || null }; x.estado = crEstado(x); return x; });
    { const prH = window.idealabCreativos ? window.idealabCreativos.producto() : 'arte'; try { dibujarHistoricoCr(todos, prH); } catch (e) { console.error('histórico', e); } if (prH === 'todos') return; }
    const meta = window.idealabCrMeta || {};
    nx.replaceChildren();
    [['Imágenes', meta.consecutivos && meta.consecutivos.IMG], ['Videos', meta.consecutivos && meta.consecutivos.VD]].forEach(([l, k]) => {
      const d = document.createElement('div'); const a = document.createElement('span'); a.textContent = l; const b = document.createElement('b'); b.textContent = k ? 'Sigue ' + k.siguiente : '—'; const s = document.createElement('em'); s.textContent = k ? 'vamos en ' + k.actual : ''; d.append(a, b, s); nx.appendChild(d);
    });
    // Quién sube (los socios eligen su nombre si entraron con la clave general)
    const esTrab = window.idealabRol === 'creativos', yo = window.idealabPersona && window.idealabPersona.nombre;
    $('cr-quien').hidden = esTrab || !!yo;
    document.querySelectorAll('#cr-quien-b [data-q]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.q === crQuien())));
    // Resumen
    res.replaceChildren();
    const regs = todos.flatMap((c) => (c.paises || []).map((p) => ({ ...p, d: crDiasPais(p) })));
    const prom = (arr, k) => (arr.length ? Math.round((arr.reduce((s, x) => s + x.d[k], 0) / arr.length) * 10) / 10 : null);
    const pf = (n) => dec.format(n).replace(/,0+$/, '');
    const muertos = regs.filter((p) => p.fin && !p.escala), escalados = regs.filter((p) => p.escala);
    [['Total', num.format(todos.length), (() => { const i = todos.filter((c) => c.tipo === 'Imagen').length, v = todos.length - i; return num.format(i) + (i === 1 ? ' imagen' : ' imágenes') + ' · ' + num.format(v) + (v === 1 ? ' video' : ' videos'); })(), ''],
      ['Escalados ahora', num.format(todos.filter((c) => c.estado === 'Escalado').length), escalados.length ? 'tardan ' + pf(prom(escalados, 'test')) + ' días en escalar · duran ' + pf(prom(escalados, 'esc')) + ' en escala' : 'aún sin escalados', 'es'],
      ['En testeo', num.format(todos.filter((c) => c.estado === 'En testeo').length), 'pautando ahora', 'tt'],
      ['Murieron en testeo', num.format(todos.filter((c) => c.estado === 'Murió en testeo').length), muertos.length ? 'duran ' + pf(prom(muertos, 'test')) + ' días en promedio' : '', 'mu'],
      ['Sin publicar', num.format(todos.filter((c) => c.estado === 'Sin publicar').length), 'listos para usar', 'sp'],
    ].forEach(([l, v, sub, k]) => { const d = document.createElement('div'); if (k) d.className = 'cr-k-' + k; const a = document.createElement('span'); a.textContent = l; const b = document.createElement('b'); b.textContent = v; const c2 = document.createElement('em'); c2.textContent = sub; d.append(a, b, c2); res.appendChild(d); });
    // Filtros
    const sp = $('cr-por'), personas = [...new Set(todos.map((c) => c.por).filter(Boolean))].sort();
    if (sp.dataset.firma !== personas.join('|')) { const v = sp.value; sp.replaceChildren(new Option('Todas las personas', ''), ...personas.map((x) => new Option('Subido por ' + x, x))); sp.value = personas.includes(v) ? v : ''; sp.dataset.firma = personas.join('|'); }
    const spa = $('cr-pais'), paisesUs = [...new Set(regs.map((p) => p.pais))].sort();
    if (spa.dataset.firma !== paisesUs.join('|')) { const v = spa.value; spa.replaceChildren(new Option('Todos los países', ''), ...paisesUs.map((x) => new Option(x, x))); spa.value = paisesUs.includes(v) ? v : ''; spa.dataset.firma = paisesUs.join('|'); }
    const sen = $('cr-enf'), enfoques = [...new Set(todos.map((c) => c.enfoque).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    if (sen.dataset.firma !== enfoques.join('|')) { const v = sen.value; sen.replaceChildren(new Option('Todos los enfoques', ''), new Option('Sin enfoque', '-'), ...enfoques.map((x) => new Option(x, x))); sen.value = v === '-' || enfoques.includes(v) ? v : ''; sen.dataset.firma = enfoques.join('|'); $('cr-enf-l').replaceChildren(...enfoques.map((x) => new Option(x))); }
    const ft = $('cr-tipo').value, fe = se.value, fp = sp.value, fpa = spa.value, fen = sen.value, fb = $('cr-buscar').value.trim().toUpperCase();
    const numDe = (c) => Number((c.codigo.match(/\d+/) || [0])[0]);
    const lista = todos.filter((c) => (!ft || c.tipo === ft) && (!fe || c.estado === fe) && (!fp || c.por === fp) && (!fpa || (c.paises || []).some((p) => p.pais === fpa)) && (!fen || (fen === '-' ? !c.enfoque : c.enfoque === fen)) && (!fb || c.codigo.includes(fb) || c.original.toUpperCase().includes(fb) || c.enfoque.toUpperCase().includes(fb) || c.nota.toUpperCase().includes(fb)))
      .sort((a, b) => (a.tipo === b.tipo ? numDe(b) - numDe(a) : a.tipo === 'Video' ? -1 : 1));
    $('cr-nota').textContent = num.format(lista.length) + (lista.length === 1 ? ' creativo' : ' creativos') + (ft || fe || fp || fpa || fen || fb ? ' con este filtro' : '') + '. Toca la imagen o el video para verlo; con «+ País» registras dónde se testeó, cuándo escaló y cuándo se apagó.';
    grid.replaceChildren();
    if (!lista.length) { const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = todos.length ? 'Ningún creativo coincide con el filtro.' : 'Todavía no hay creativos: sube el primero arriba.'; grid.appendChild(e); return; }
    lista.forEach((c) => {
      const card = document.createElement('article'); card.className = 'cr-card';
      // Imagen o video: se ve y se reproduce aquí mismo
      const th = document.createElement('div'); th.className = 'cr-th';
      if (crPlay === c.codigo && c.id && c.tipo === 'Video') {
        const f = document.createElement('iframe'); f.src = 'https://drive.google.com/file/d/' + encodeURIComponent(c.id) + '/preview'; f.allow = 'autoplay; fullscreen'; f.allowFullscreen = true; f.title = c.codigo; th.classList.add('play'); th.appendChild(f);
      } else {
        const url = crMiniatura(c);
        if (url) { const im = document.createElement('img'); im.loading = 'lazy'; im.alt = c.codigo; im.referrerPolicy = 'no-referrer'; im.src = url; im.onerror = () => { im.remove(); th.classList.add('sin'); }; th.appendChild(im); } else th.classList.add('sin');
        const ic = document.createElement('span'); ic.className = 'cr-ic' + (c.tipo === 'Video' ? ' vid' : ''); ic.textContent = c.tipo === 'Video' ? '▶' : '⤢'; th.appendChild(ic);
        if (c.id) { th.classList.add('click'); th.title = c.tipo === 'Video' ? 'Reproducir ' + c.codigo : 'Ver ' + c.codigo + ' en grande'; th.addEventListener('click', () => { if (c.tipo === 'Video') { crPlay = c.codigo; dibujar(); } else crVisor(c); }); }
      }
      const cod = document.createElement('b'); cod.className = 'cr-cod'; cod.textContent = c.codigo; th.appendChild(cod);
      card.appendChild(th);
      const bd = document.createElement('div'); bd.className = 'cr-bd';
      const f1 = document.createElement('div'); f1.className = 'cr-f1';
      const pill = document.createElement('span'); pill.className = 'cr-est ' + (CR_CLASE[c.estado] || 'sp'); pill.textContent = c.estado === 'Subiendo' ? 'Subida incompleta' : c.estado; f1.appendChild(pill);
      const tot = (c.paises || []).length; if (tot) { const tp = document.createElement('span'); tp.className = 'cr-dias'; tp.textContent = num.format(tot) + (tot === 1 ? ' país' : ' países'); f1.appendChild(tp); }
      bd.appendChild(f1);
      const meta1 = document.createElement('div'); meta1.className = 'cr-meta';
      meta1.textContent = c.tipo + ' subida ' + (c.subido && /^\d{4}-/.test(c.subido) ? fCorta(c.subido) : c.subido) + (c.por ? ' por ' + c.por : '');
      bd.appendChild(meta1);
      // Enfoque del creativo (a quién va y qué muestra)
      if (crEnfEd === c.codigo) {
        const w = document.createElement('div'); w.className = 'cr-nota-ed'; const i = document.createElement('input'); i.className = 'ag-in'; i.value = c.enfoque; i.setAttribute('list', 'cr-enf-l'); i.placeholder = 'Ej.: mujer deseando conectar con Dios'; i.maxLength = 120;
        const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = 'Guardar';
        const guardar = async () => { const v = crLimpiaEnf(i.value); if (v.length < 3) { i.classList.add('mal'); i.focus(); return; } ok.disabled = true; try { await window.idealabCreativos.enviar({ accion: 'creativos_actualizar', fila: c.fila, codigo: c.codigo, nota: crNotaCon(v, c.nota) }); crEnfEd = null; avisar('cr-msg', 'Enfoque de ' + c.codigo + ' guardado.', true); window.idealabCreativos.recargar(); } catch (e) { avisar('cr-msg', 'No se pudo guardar: ' + e.message, false); ok.disabled = false; } };
        ok.addEventListener('click', guardar); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') guardar(); if (e.key === 'Escape') { crEnfEd = null; dibujar(); } });
        w.append(i, ok); bd.appendChild(w); setTimeout(() => i.focus(), 0);
      } else {
        const en = document.createElement('div'); en.className = 'cr-enf' + (c.enfoque ? '' : ' falta');
        const eb = document.createElement('b'); eb.textContent = '🎯 Enfoque:'; const et = document.createElement('span'); et.textContent = c.enfoque || 'sin enfoque';
        const ee = document.createElement('button'); ee.type = 'button'; ee.className = 'ag-x'; ee.textContent = c.enfoque ? 'Cambiar' : '+ Poner enfoque'; ee.addEventListener('click', () => { crEnfEd = c.codigo; dibujar(); });
        en.append(eb, et, ee); bd.appendChild(en);
      }
      // Países: testeo, escala y fin de cada uno
      const pl = document.createElement('div'); pl.className = 'cr-paises';
      (c.paises || []).slice().sort((a, b) => (a.fin ? 1 : 0) - (b.fin ? 1 : 0) || String(b.inicio).localeCompare(String(a.inicio))).forEach((p) => {
        const d = crDiasPais(p), r = crResultado(p);
        const row = document.createElement('div'); row.className = 'cr-p ' + (CR_CLASE[r] || 'tt');
        const top = document.createElement('div'); top.className = 'cr-p-t';
        const n = document.createElement('b'); n.textContent = p.pais; const e = document.createElement('span'); e.className = 'cr-p-e'; e.textContent = r; top.append(n, e);
        const txt = document.createElement('div'); txt.className = 'cr-p-d';
        txt.textContent = 'Testeo ' + fCorta(p.inicio) + ' · ' + nDias(d.test) + (p.escala ? ' → escaló ' + fCorta(p.escala) + ' · ' + nDias(d.esc) + ' en escala' : '') + (p.fin ? ' · se apagó ' + fCorta(p.fin) : d.activo ? (p.escala ? ' (sigue escalado)' : ' (sigue en testeo)') : '');
        row.append(top, txt);
        if (p.nota) { const pn = document.createElement('div'); pn.className = 'cr-p-n'; pn.textContent = p.nota; row.appendChild(pn); }
        const acc = document.createElement('div'); acc.className = 'cr-p-a';
        const mk = (t, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-x'; b.textContent = t; b.addEventListener('click', async () => { b.disabled = true; try { await fn(); } catch (er) { avisar('cr-msg', 'No se pudo guardar: ' + er.message, false); b.disabled = false; } }); acc.appendChild(b); };
        if (!p.fin && !p.escala) mk('Escaló hoy', () => crGuardarPais(c, p, { escala: HOY }, c.codigo + ' escaló hoy en ' + p.pais + ' después de ' + nDias(crDif(p.inicio, HOY)) + ' de testeo.'));
        if (!p.fin) mk('Se apagó hoy', () => crGuardarPais(c, p, { fin: HOY }, c.codigo + ' se apagó hoy en ' + p.pais + '.'));
        mk('Editar', () => { crPaisForm = c.codigo + '|' + p.id; dibujar(); });
        if (p.bitacora.length) mk((crHist[p.id] ? 'Ocultar' : 'Historial') + ' (' + p.bitacora.length + ')', () => { crHist[p.id] = !crHist[p.id]; dibujar(); });
        row.appendChild(acc);
        if (crHist[p.id]) { const hl = document.createElement('ul'); hl.className = 'cr-hist'; p.bitacora.slice().reverse().forEach((l) => { const li = document.createElement('li'); li.textContent = l; hl.appendChild(li); }); row.appendChild(hl); }
        if (crPaisForm === c.codigo + '|' + p.id) formPais(c, p, row);
        pl.appendChild(row);
      });
      bd.appendChild(pl);
      if (crPaisForm === c.codigo + '|nuevo') formPais(c, null, bd);
      // Rendimiento según las campañas (Meta_diario + ventas): el equipo de creativos ve mensajes, los socios también los valores
      {
        const rd = c.rendimiento, w = document.createElement('div'); w.className = 'cr-rend';
        const h = document.createElement('div'); h.className = 'cr-rend-h'; h.textContent = 'Según las campañas';
        if (rd) { const n = document.createElement('span'); n.className = 'cr-niv n-' + rd.nivel.replace(/\s/g, ''); n.textContent = rd.nivel; h.appendChild(n); }
        w.appendChild(h);
        // Países donde pauta hoy y que Meta_diario aún no cuenta (el día no ha cerrado)
        const vivoNuevo = c.vivo ? c.vivo.paises.filter((p) => !(rd && rd.paises.some((x) => x.pautando && String(x.pais).toUpperCase().startsWith(p.slice(0, 3))))) : [];
        if (vivoNuevo.length) { const e = document.createElement('p'); e.className = 'cr-rend-m'; e.textContent = '🟢 Pautando hoy en ' + vivoNuevo.join(', ') + (c.vivo.gasto && !esTrab ? ' · gasto de hoy ' + cop.format(c.vivo.gasto) : '') + '. Sus ventas y ROAS salen aquí mañana, cuando Meta cierre el día.'; w.appendChild(e); }
        if (!rd) { if (!vivoNuevo.length) { const e = document.createElement('p'); e.className = 'cr-rend-m'; e.textContent = 'Aún no se ha pautado en ninguna campaña.'; w.appendChild(e); } }
        else {
          const fd = (f) => (f ? Number(f.slice(8, 10)) + ' ' + MESES[Number(f.slice(5, 7)) - 1] : '');
          rd.paises.forEach((x) => {
            const l = document.createElement('div'); l.className = 'cr-rend-p';
            const t = document.createElement('b'); t.textContent = x.pais; l.appendChild(t);
            l.appendChild(document.createTextNode(' · desde ' + fd(x.inicio) + (x.escalado ? ' · ✓ escaló ' + fd(x.inicio_escala) : '') + (x.pautando ? ' · pautando' : ' · hasta ' + fd(x.ultimo))));
            if (x.roas !== undefined) { const v = document.createElement('small'); v.textContent = 'Gasto ' + cop.format(x.gasto_iva) + ' · ' + num.format(x.ventas_n) + (x.ventas_n === 1 ? ' venta' : ' ventas') + ' · ' + cop.format(x.ventas_cop) + ' · ROAS ' + (x.roas === null ? '—' : dec.format(x.roas)) + ' · utilidad ' + cop.format(x.utilidad); l.appendChild(v); }
            const m = document.createElement('small'); m.className = 'cr-rend-m'; m.textContent = x.mensaje; l.appendChild(m);
            w.appendChild(l);
          });
          if (rd.consejo) { const k = document.createElement('p'); k.className = 'cr-rend-k'; k.textContent = '💡 ' + rd.consejo; w.appendChild(k); }
        }
        bd.appendChild(w);
      }
      if (c.nota || crNotaEd === c.codigo) {
        if (crNotaEd === c.codigo) {
          const w = document.createElement('div'); w.className = 'cr-nota-ed'; const i = document.createElement('input'); i.className = 'ag-in'; i.value = c.nota; i.placeholder = 'Nota general del creativo';
          const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = 'Guardar';
          ok.addEventListener('click', async () => { ok.disabled = true; try { await window.idealabCreativos.enviar({ accion: 'creativos_actualizar', fila: c.fila, codigo: c.codigo, nota: crNotaCon(c.enfoque, i.value) }); crNotaEd = null; avisar('cr-msg', 'Nota de ' + c.codigo + ' guardada.', true); window.idealabCreativos.recargar(); } catch (e) { avisar('cr-msg', 'No se pudo guardar: ' + e.message, false); ok.disabled = false; } });
          w.append(i, ok); bd.appendChild(w);
        } else { const nn = document.createElement('p'); nn.className = 'cr-nota'; nn.textContent = c.nota; bd.appendChild(nn); }
      }
      const acc = document.createElement('div'); acc.className = 'cr-acc';
      const bp = document.createElement('button'); bp.type = 'button'; bp.className = 'ag-btn'; bp.textContent = '+ País'; bp.title = 'Registrar en qué país se testeó'; bp.addEventListener('click', () => { crPaisForm = crPaisForm === c.codigo + '|nuevo' ? null : c.codigo + '|nuevo'; dibujar(); }); acc.appendChild(bp);
      const bn = document.createElement('button'); bn.type = 'button'; bn.className = 'ag-x'; bn.textContent = 'Nota'; bn.addEventListener('click', () => { crNotaEd = crNotaEd === c.codigo ? null : c.codigo; dibujar(); }); acc.appendChild(bn);
      if (c.id) { const dl = document.createElement('a'); dl.className = 'ag-x'; dl.href = 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(c.id); dl.target = '_blank'; dl.rel = 'noopener'; dl.textContent = 'Descargar'; acc.appendChild(dl); }
      // Reemplazar: sube una versión mejorada con el mismo código y conserva el historial
      const rp = document.createElement('label'); rp.className = 'ag-x cr-rep'; rp.textContent = 'Reemplazar';
      const ri = document.createElement('input'); ri.type = 'file'; ri.accept = c.tipo === 'Video' ? 'video/*' : 'image/*'; ri.hidden = true;
      ri.addEventListener('change', () => { if (ri.files[0]) subirCreativos([ri.files[0]], c); ri.value = ''; });
      rp.appendChild(ri); acc.appendChild(rp);
      const puedeBorrar = !esTrab || (c.por && yo && c.por.toLowerCase() === yo.toLowerCase());
      if (puedeBorrar) {
        const del = document.createElement('button'); del.type = 'button'; del.className = 'ag-x'; del.textContent = 'Eliminar';
        del.addEventListener('click', async () => {
          if (del.dataset.seguro !== '1') { del.dataset.seguro = '1'; del.textContent = '¿Borrar ' + c.codigo + '?'; del.style.color = 'var(--ag-bad)'; setTimeout(() => { del.dataset.seguro = ''; del.textContent = 'Eliminar'; del.style.color = ''; }, 4000); return; }
          del.disabled = true;
          try { await window.idealabCreativos.enviar({ accion: 'creativos_borrar', fila: c.fila, codigo: c.codigo }); avisar('cr-msg', c.codigo + ' eliminado (el archivo quedó en la papelera de Drive, por si lo necesitas).', true); window.idealabCreativos.recargar(); }
          catch (e) { avisar('cr-msg', 'No se pudo eliminar: ' + e.message, false); del.disabled = false; }
        });
        acc.appendChild(del);
      }
      bd.appendChild(acc);
      card.appendChild(bd); grid.appendChild(card);
    });
  }
  // Subida por partes (5 MB) a Drive a través del servidor. Con «reemplazo» se sube una nueva versión del mismo código.
  const CR_PARTE = 5 * 1024 * 1024;
  const aBase64 = (blob) => new Promise((ok, mal) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = () => mal(fr.error); fr.readAsDataURL(blob); });
  const fTam = (b) => (b >= 1048576 ? dec.format(b / 1048576) + ' MB' : num.format(Math.ceil(b / 1024)) + ' KB');
  const subirCreativos = async (files, reemplazo, enfoques) => {
    const lista = [...files].filter((f) => /^(image|video)\//.test(f.type));
    if (!lista.length) { avisar('cr-msg', 'Solo se pueden subir imágenes o videos.', false); return; }
    if (dash.data('creativos').status === 'error') { avisar('cr-msg', 'Primero hay que publicar en Apps Script la versión nueva del servidor.', false); return; }
    if (reemplazo && (reemplazo.tipo === 'Video') !== lista[0].type.startsWith('video')) { avisar('cr-msg', reemplazo.codigo + ' es ' + (reemplazo.tipo === 'Video' ? 'un video' : 'una imagen') + ': reemplázalo con ' + (reemplazo.tipo === 'Video' ? 'otro video.' : 'otra imagen.'), false); return; }
    const cola = $('cr-cola');
    crSubiendo = true;
    if (reemplazo) document.getElementById('creativos').scrollIntoView({ behavior: 'smooth', block: 'start' });
    for (const [k, f] of lista.entries()) {
      const enf = reemplazo ? '' : crLimpiaEnf(enfoques && enfoques[k]);
      const it = document.createElement('div'); it.className = 'cr-item';
      const nm = document.createElement('span'); nm.className = 'cr-item-n'; nm.textContent = (reemplazo ? 'Nueva versión de ' + reemplazo.codigo + ': ' : '') + f.name + ' · ' + fTam(f.size) + (enf ? ' · 🎯 ' + enf : '');
      const st = document.createElement('b'); st.textContent = 'Preparando…';
      const bar = document.createElement('i'); const fill = document.createElement('u'); bar.appendChild(fill);
      it.append(nm, st, bar); cola.prepend(it);
      try {
        const ini = await window.idealabCreativos.enviar({ accion: 'creativos_subir_inicio', tipo: f.type.startsWith('video') ? 'video' : 'imagen', nombre: f.name, mime: f.type, tam: f.size, ...(enf ? { nota: crNotaCon(enf, '') } : {}), quien: window.idealabRol === 'creativos' ? '' : (window.idealabPersona && window.idealabPersona.nombre) || crQuien(), ...(reemplazo ? { reemplazar_fila: reemplazo.fila, codigo: reemplazo.codigo } : {}) });
        st.textContent = ini.codigo + ' · subiendo…';
        let desde = 0, fin = null;
        while (desde < f.size) {
          const parte = f.slice(desde, Math.min(f.size, desde + CR_PARTE));
          const datos = await aBase64(parte);
          let r, intento = 0;
          for (;;) { try { r = await window.idealabCreativos.enviar({ accion: 'creativos_subir_parte', token: ini.token, desde, datos }); break; } catch (e) { if (++intento >= 3) throw e; await new Promise((x) => setTimeout(x, 1500 * intento)); } }
          desde += parte.size;
          fill.style.width = Math.round((desde / f.size) * 100) + '%';
          st.textContent = ini.codigo + ' · ' + Math.round((desde / f.size) * 100) + '%';
          if (r.completo) { fin = r; break; }
        }
        // Por si el servidor no guardó la nota al crear la fila, se escribe el enfoque al terminar
        if (enf && ini.fila) { try { await window.idealabCreativos.enviar({ accion: 'creativos_actualizar', fila: ini.fila, codigo: (fin && fin.codigo) || ini.codigo, nota: crNotaCon(enf, '') }); } catch (e) {} }
        it.classList.add('ok'); st.textContent = '✓ ' + (reemplazo ? 'Reemplazado ' : 'Guardado como ') + (fin ? fin.codigo : ini.codigo);
      } catch (e) { it.classList.add('mal'); st.textContent = 'No se pudo subir: ' + (e.message || e); }
      await window.idealabCreativos.recargar();
    }
    crSubiendo = false;
  };
  // Antes de subir: cada archivo pide su enfoque (a quién va y qué muestra)
  const crDibujarPend = () => {
    const box = $('cr-pend'); box.replaceChildren(); box.hidden = !crPend.length;
    if (!crPend.length) return;
    const h = document.createElement('h3'); h.textContent = crPend.length === 1 ? '¿Cuál es el enfoque de este creativo?' : '¿Cuál es el enfoque de cada creativo?';
    const ay = document.createElement('p'); ay.textContent = 'Describe a quién va y qué muestra. Ej.: «mujer deseando conectar con Dios», «mujer regalándolo a sus niñas», «mamá orando con su hijo».';
    box.append(h, ay);
    const inputs = crPend.map((x, k) => {
      const row = document.createElement('div'); row.className = 'cr-pf';
      const m = document.createElement(x.file.type.startsWith('video') ? 'video' : 'img'); m.className = 'cr-pf-m'; m.src = x.url; if (m.tagName === 'VIDEO') { m.muted = true; m.preload = 'metadata'; } else m.alt = '';
      const d = document.createElement('div'); d.className = 'cr-pf-d';
      const n = document.createElement('small'); n.textContent = (x.file.type.startsWith('video') ? 'Video' : 'Imagen') + ' · ' + x.file.name + ' · ' + fTam(x.file.size);
      const i = document.createElement('input'); i.className = 'ag-in'; i.value = x.enfoque; i.setAttribute('list', 'cr-enf-l'); i.maxLength = 120; i.placeholder = 'Enfoque: ej. mujer deseando conectar con Dios'; i.setAttribute('aria-label', 'Enfoque de ' + x.file.name);
      i.addEventListener('input', () => { x.enfoque = i.value; i.classList.remove('mal'); });
      i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); (inputs[k + 1] || sub).focus(); } });
      d.append(n, i);
      const q = document.createElement('button'); q.type = 'button'; q.className = 'ag-x'; q.textContent = 'Quitar'; q.addEventListener('click', () => { URL.revokeObjectURL(x.url); crPend.splice(k, 1); crDibujarPend(); });
      row.append(m, d, q); box.appendChild(row); return i;
    });
    const bb = document.createElement('div'); bb.className = 'cr-pend-b';
    if (crPend.length > 1) { const mi = document.createElement('button'); mi.type = 'button'; mi.className = 'ag-x'; mi.textContent = 'Usar el primer enfoque en todos'; mi.addEventListener('click', () => { const v = crPend[0].enfoque; crPend.forEach((x) => { x.enfoque = v; }); crDibujarPend(); }); bb.appendChild(mi); }
    const can = document.createElement('button'); can.type = 'button'; can.className = 'ag-btn'; can.textContent = 'Cancelar'; can.addEventListener('click', () => { crPend.forEach((x) => URL.revokeObjectURL(x.url)); crPend = []; crDibujarPend(); });
    const sub = document.createElement('button'); sub.type = 'button'; sub.className = 'ag-btn pri'; sub.textContent = crPend.length === 1 ? 'Subir' : 'Subir los ' + crPend.length;
    sub.addEventListener('click', () => {
      const malos = inputs.filter((i, k) => crLimpiaEnf(crPend[k].enfoque).length < 3);
      if (malos.length) { malos.forEach((i) => i.classList.add('mal')); malos[0].focus(); avisar('cr-msg', 'Falta escribir el enfoque' + (malos.length > 1 ? ' de ' + malos.length + ' archivos.' : '.'), false); return; }
      const listos = crPend; crPend = []; crDibujarPend();
      subirCreativos(listos.map((x) => x.file), null, listos.map((x) => x.enfoque)).finally(() => listos.forEach((x) => URL.revokeObjectURL(x.url)));
    });
    bb.append(can, sub); box.appendChild(bb);
    const vacio = inputs.find((i) => !i.value.trim()); if (vacio) setTimeout(() => vacio.focus(), 0);
  };
  const crElegir = (files) => {
    const nuevos = [...files].filter((f) => /^(image|video)\//.test(f.type));
    if (!nuevos.length) { avisar('cr-msg', 'Solo se pueden subir imágenes o videos.', false); return; }
    if (dash.data('creativos').status === 'error') { avisar('cr-msg', 'Primero hay que publicar en Apps Script la versión nueva del servidor.', false); return; }
    nuevos.forEach((f) => crPend.push({ file: f, url: URL.createObjectURL(f), enfoque: '' }));
    crDibujarPend(); $('cr-pend').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  $('cr-file').addEventListener('change', (e) => { crElegir(e.target.files); e.target.value = ''; });
  const drop = $('cr-drop');
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('sobre'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('sobre'); }));
  drop.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files) crElegir(e.dataTransfer.files); });
  ['cr-tipo', 'cr-est', 'cr-por', 'cr-pais', 'cr-enf'].forEach((id) => $(id).addEventListener('change', dibujarSeguro));
  $('cr-buscar').addEventListener('input', dibujarSeguro);
  window.addEventListener('beforeunload', (e) => { if (crSubiendo || crPend.length) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- Facturas por pagar ----------
  // Aquí va todo lo que falta pagar: las facturas (pestaña Facturas) y los gastos anotados como pendientes.
  // Al pagarlo pasa a «Gastos del periodo». Todo se descuenta en el cierre del periodo de su fecha de creación (quincena hasta nov 2026, mes desde dic 2026).
  let fFiltro = 'per', fPagando = null, perCont = null;
  const QUIENES = ['Empresa', 'Anthony Guiñan', 'Alejandra Acosta'];
  const pendientesTodos = () => {
    const F = dash.data('facturas'), G = dash.data('gastos');
    const out = [];
    if (F.status === 'ok') F.data.filter((x) => x.estado !== 'Pagado').forEach((x) => out.push({ clave: 'F' + x.fila, tipo: 'factura', fila: x.fila, creada: x.creada, concepto: x.concepto, valor: x.valor || 0, pagar_a: x.pagar_a, nota: x.nota, se_carga: 'General', filas: [x.fila] }));
    if (G.status === 'ok') {
      const grupos = {};
      G.data.filter((g) => g.estado_pago !== 'Pagado').forEach((g) => {
        const k = /^Repartido de/i.test(g.nota || '') ? [g.fecha, g.concepto, g.pagado_por, g.nota].join('|') : 'fila' + g.fila;
        if (!grupos[k]) { grupos[k] = { clave: 'G' + g.fila, tipo: 'gasto', fila: g.fila, creada: g.fecha, concepto: g.concepto, valor: 0, pagar_a: g.pagado_por, nota: /^Repartido de/i.test(g.nota || '') ? '' : g.nota === 'desde el dashboard' ? '' : g.nota, paises: [], filas: [], pagado_por: g.pagado_por }; out.push(grupos[k]); }
        grupos[k].valor += g.valor; grupos[k].filas.push(g.fila); grupos[k].paises.push(g.pais);
      });
      Object.values(grupos).forEach((x) => { x.se_carga = x.paises.length > 1 ? num.format(x.paises.length) + ' países' : x.paises[0]; });
    }
    return out;
  };
  function dibujarFacturas() {
    const F = dash.data('facturas'), G = dash.data('gastos'), t = $('t-facturas'), res = $('f-res');
    res.replaceChildren();
    if (F.status !== 'ok' && F.status !== 'error' || G.status !== 'ok') { t.replaceChildren(); const e = document.createElement('span'); e.className = 'dash-skeleton'; e.textContent = 'Cargando…'; res.appendChild(e); return; }
    const per = perCont || { desde: HOY.slice(0, 8) + '01', hasta: HOY, nombre: 'este mes' };
    const enPer = (f) => f && f >= per.desde && f <= per.hasta;
    const pend = pendientesTodos(), pendPer = pend.filter((x) => enPer(x.creada));
    const suma = (l) => l.reduce((s, x) => s + (x.valor || 0), 0);
    const pagPer = G.data.filter((g) => g.estado_pago === 'Pagado' && enPer(g.fecha));
    const kpi = (lb, v, sub, cls) => { const d = document.createElement('div'); const a = document.createElement('span'); a.textContent = lb; const b = document.createElement('b'); b.textContent = v; if (cls) b.className = cls; const c = document.createElement('em'); c.textContent = sub; d.append(a, b, c); res.appendChild(d); };
    kpi('Pendiente de pago', cop.format(suma(pend)), num.format(pend.length) + (pend.length === 1 ? ' factura' : ' facturas') + (pendPer.length !== pend.length ? ' · ' + cop.format(suma(pendPer)) + ' de este periodo' : ''), pend.length ? 'ag-gold' : '');
    kpi('Pagado', cop.format(suma(pagPer)), 'facturas y gastos pagados · ' + per.nombre, 'ag-pos');
    const vencida = pend.filter((x) => x.creada && x.creada <= sumar(HOY, -15));
    if (vencida.length) kpi('Con más de 15 días', num.format(vencida.length), 'pendientes hace tiempo', 'ag-neg');
    if (F.status === 'error') { const e = document.createElement('p'); e.className = 'ag-note f-aviso'; e.textContent = 'No se pudo leer la pestaña Facturas; se muestran solo los gastos pendientes.'; res.appendChild(e); }
    const lista = pend.slice().sort((a, b) => String(b.creada).localeCompare(String(a.creada)));
    $('facturas-vacio').hidden = lista.length > 0;
    tabla(t, [['creada', 'Fecha'], ['concepto', 'Concepto'], ['pagar_a', 'Quién la paga'], ['se_carga', 'Se carga a'], ['valor', 'Valor', 'num'], ['quincena', 'Se descuenta en'], ['acc', '']], lista, {
      key: 'clave',
      celda: (td, c, f) => {
        if (c === 'creada') { td.textContent = f.creada ? fCorta(f.creada) + ' ' + String(f.creada).slice(0, 4) : '—'; return true; }
        if (c === 'concepto') { td.textContent = f.concepto; if (f.nota) { const n = document.createElement('div'); n.className = 'f-nota'; n.textContent = f.nota; td.appendChild(n); } return true; }
        if (c === 'pagar_a') { td.textContent = f.pagar_a || '—'; return true; }
        if (c === 'quincena') { const n = f.creada ? nombrePeriodo(periodoCierreDe(f.creada), false) : '—'; td.textContent = n.charAt(0).toUpperCase() + n.slice(1); return true; }
        if (c === 'acc') {
          const w = document.createElement('div'); w.className = 'f-acc';
          const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn'; b.textContent = fPagando === f.clave ? 'Cancelar' : 'Marcar pagada'; b.addEventListener('click', () => { fPagando = fPagando === f.clave ? null : f.clave; dibujar(); }); w.appendChild(b);
          const del = document.createElement('button'); del.type = 'button'; del.className = 'ag-x'; del.textContent = 'Eliminar';
          del.addEventListener('click', async () => {
            if (del.dataset.seguro !== '1') { del.dataset.seguro = '1'; del.textContent = '¿Seguro?'; del.style.color = 'var(--ag-bad)'; setTimeout(() => { del.dataset.seguro = ''; del.textContent = 'Eliminar'; del.style.color = ''; }, 4000); return; }
            del.disabled = true;
            try {
              if (f.tipo === 'factura') await escribir('batch_clear_values', { ranges: ['Facturas!A' + f.fila + ':I' + f.fila] }, antesFila('Facturas!B' + f.fila, f.concepto));
              else await escribir('batch_clear_values', { ranges: f.filas.map((n) => 'Gastos!A' + n + ':J' + n) }, f.filas.map((n) => antesFila('Gastos!B' + n, f.concepto)));
              avisar('fa-msg', 'Eliminada: ' + f.concepto + '.', true); dash.refresh(f.tipo === 'factura' ? 'facturas' : 'gastos');
            } catch (e) { avisar('fa-msg', textoError(e), false); del.disabled = false; }
          });
          w.appendChild(del); td.appendChild(w); return true;
        }
        return false;
      },
      despues: (tr, f, tb) => {
        if (fPagando !== f.clave) return;
        const r = tb.insertRow(); r.className = 'sub'; const td = r.insertCell(); td.colSpan = 7;
        const fm = document.createElement('div'); fm.className = 'f-pago';
        const l1 = document.createElement('label'); l1.textContent = 'Fecha de pago'; const i1 = document.createElement('input'); i1.type = 'date'; i1.className = 'ag-in'; i1.value = HOY; l1.appendChild(i1);
        // Quién paga ya quedó al crearla; solo se pregunta en facturas viejas que no lo tienen
        const l2 = document.createElement('label'); l2.textContent = 'Quién lo pagó'; const i2 = document.createElement('select'); i2.className = 'ag-sel'; QUIENES.forEach((q) => i2.appendChild(new Option(q, q))); if (f.pagado_por && QUIENES.includes(f.pagado_por)) i2.value = f.pagado_por; l2.appendChild(i2);
        if (f.tipo !== 'factura') l2.hidden = true;
        const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = 'Guardar pago de ' + cop.format(f.valor || 0);
        ok.addEventListener('click', async () => {
          if (!i1.value) { avisar('fa-msg', 'Elige la fecha de pago.', false); return; }
          ok.disabled = true; ok.textContent = 'Guardando…';
          try {
            if (f.tipo === 'factura') {
              // Pasa a Gastos (con su fecha de creación, para que siga en el mismo periodo de cierre) y la factura queda marcada
              // Si un intento anterior ya pasó la factura a Gastos y falló al marcarla, no se vuelve a anotar (antes quedaba el gasto doble)
              const huella = 'fac|' + f.fila + '|' + f.concepto + '|' + Math.round(f.valor || 0) + '|' + (f.creada || '');
              const hechas = (() => { try { return JSON.parse(sessionStorage.getItem('idealab_fac_en_gastos') || '[]'); } catch (e) { return []; } })();
              if (!hechas.includes(huella)) {
                await escribir('append_values', { range: 'Gastos!A1:J1', values: [[f.creada || i1.value, f.concepto, '', f.valor, i2.value, 'Factura pagada' + (f.pagar_a ? ' a ' + f.pagar_a : '') + (f.nota ? ' · ' + f.nota : ''), 'General', 'Pagado', i1.value, 'Arte']] });
                try { sessionStorage.setItem('idealab_fac_en_gastos', JSON.stringify([...hechas, huella].slice(-50))); } catch (e) {}
              }
              await escribir('update_values', { range: 'Facturas!E' + f.fila + ':G' + f.fila, values: [['Pagado', i1.value, i2.value]] }, antesFila('Facturas!B' + f.fila, f.concepto));
              dash.refresh('facturas');
            } else {
              for (const n of f.filas) await escribir('update_values', { range: 'Gastos!H' + n + ':I' + n, values: [['Pagado', i1.value]] }, antesFila('Gastos!B' + n, f.concepto));
            }
            avisar('fa-msg', 'Pagada: ' + f.concepto + ' · ' + cop.format(f.valor || 0) + ' el ' + fLarga(i1.value) + '. Ya está en «Pagos efectuados».', true);
            fPagando = null; dash.refresh('gastos');
          } catch (e) { avisar('fa-msg', textoError(e), false); ok.disabled = false; ok.textContent = 'Guardar pago'; }
        });
        const no = document.createElement('button'); no.type = 'button'; no.className = 'ag-x'; no.textContent = 'Cancelar'; no.addEventListener('click', () => { fPagando = null; dibujar(); });
        const av = document.createElement('span'); av.className = 'f-nota'; av.textContent = 'Una vez pagada no se puede volver a pendiente.';
        fm.append(l1, l2, ok, no, av); td.appendChild(fm);
      },
    });
  }

  // ---------- Desprendible de pago (socios y trabajadores): solo periodo y total, sin porcentajes ----------
  const desprendiblePDF = async (p) => {
    const [{ jsPDF }, logo] = await Promise.all([cargarJsPDF(), cargarLogo()]);
    const doc = new jsPDF({ unit: 'mm', format: 'a5' });
    const W = 148, M = 14;
    const NAVY = [11, 21, 48], NAVY2 = [20, 34, 72], INK = [24, 31, 48], MUTED = [104, 114, 138], LINE = [226, 230, 238], GOLD = [245, 184, 0];
    const emitido = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    const ini = sinTilde(p.nombre).split(/\s+/).map((x) => x[0] || '').join('').toUpperCase().slice(0, 3);
    const numero = 'DP-' + String(p.periodo).replace(/[^0-9A-Za-z]/g, '') + '-' + ini;
    const largo = (f) => Number(f.slice(8, 10)) + ' de ' + MESES_L[Number(f.slice(5, 7)) - 1] + ' de ' + f.slice(0, 4);
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, 36, 'F');
    doc.setFillColor(...NAVY2); doc.circle(W - 10, -4, 26, 'F');
    if (logo) { try { doc.addImage(logo, 'PNG', M, 8, 20, 20); } catch (e) {} }
    const xT = logo ? M + 25 : M;
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.text('IdeaLab', xT, 18);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(200, 208, 228); doc.text('Desprendible de pago', xT, 24.5);
    doc.setFontSize(8.5); doc.setTextColor(230, 234, 245); doc.text(txtPDF('N.º ' + numero), W - M, 15, { align: 'right' }); doc.text(txtPDF('Emitido el ' + emitido), W - M, 21, { align: 'right' });
    doc.setFillColor(...GOLD); doc.rect(0, 36, W, 2, 'F');
    let y = 52;
    const campo = (lb, v) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED); doc.text(lb.toUpperCase(), M, y); doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.setTextColor(...INK); doc.text(txtPDF(v), M, y + 6.5); y += 17; };
    campo('Pagado a', p.nombre);
    campo('Concepto', p.rol === 'socio' ? 'Participación de utilidades del periodo' : 'Pago por el trabajo del periodo');
    campo('Periodo', 'Del ' + largo(p.desde) + ' al ' + largo(p.hasta));
    if (p.bono) campo('Pago del periodo + bonificación', cop.format(Math.round(p.bruto || 0)) + ' + ' + cop.format(Math.round(p.bono)));
    else if (p.adelanto) campo('Le corresponde en el periodo', cop.format(Math.round(p.bruto || 0)));
    if (p.adelanto) { campo('Adelantos ya recibidos', '− ' + cop.format(Math.round(p.adelanto))); }
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(M, y - 6, W - M, y - 6);
    y += 2;
    doc.setFillColor(...NAVY); doc.roundedRect(M, y, W - 2 * M, 28, 3, 3, 'F');
    doc.setFillColor(...GOLD); doc.rect(M + 3, y, W - 2 * M - 6, 1.4, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(200, 208, 228); doc.text('TOTAL A RECIBIR', M + 7, y + 10);
    doc.setFontSize(22); doc.setTextColor(255, 214, 102); doc.text(txtPDF(cop.format(Math.round(p.valor))), M + 7, y + 21.5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(170, 180, 205); doc.text('Pesos colombianos (COP)', W - M - 7, y + 21.5, { align: 'right' });
    y += 46;
    doc.setDrawColor(...MUTED); doc.setLineWidth(0.3);
    const cw = (W - 2 * M - 12) / 2;
    doc.line(M, y, M + cw, y); doc.line(M + cw + 12, y, W - M, y);
    doc.setFontSize(8.5); doc.setTextColor(...MUTED); doc.text('Entrega: IdeaLab', M, y + 5); doc.text(txtPDF('Recibe: ' + p.nombre), M + cw + 12, y + 5);
    doc.setFontSize(8); doc.setTextColor(...MUTED); doc.text(txtPDF('Gracias por tu trabajo y compromiso con IdeaLab.'), W / 2, 200, { align: 'center' });
    return { blob: doc.output('blob'), nombre: 'Desprendible ' + sinTilde(p.nombre).replace(/[^a-z0-9]+/g, '-') + ' ' + p.periodo + '.pdf' };
  };
  const botonDesprendible = (cont, p) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn rep-dp'; b.textContent = '📄 Desprendible';
    b.title = 'PDF con el periodo y el total a recibir (sin porcentajes)';
    b.addEventListener('click', async () => {
      b.disabled = true; const t0 = b.textContent; b.textContent = 'Generando…';
      try {
        const { blob, nombre } = await desprendiblePDF(p);
        const f = typeof File === 'function' ? new File([blob], nombre, { type: 'application/pdf' }) : null;
        let compartido = false;
        if (f && navigator.canShare && /Android|iPhone|iPad/i.test(navigator.userAgent)) { try { if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Desprendible de pago', text: 'Desprendible de pago · ' + p.nombre }); compartido = true; } } catch (e) {} }
        if (!compartido) { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
      } catch (e) { alertaSuave(b, 'No se pudo generar: ' + (e.message || e)); }
      b.disabled = false; b.textContent = t0;
    });
    cont.appendChild(b);
  };
  const alertaSuave = (el, txt) => { const s0 = document.createElement('small'); s0.style.display = 'block'; s0.style.color = 'var(--ag-bad)'; s0.textContent = txt; el.after(s0); setTimeout(() => s0.remove(), 6000); };

  // ---------- Meta de utilidad libre para los socios ----------
  let metaModo = 'mes', metaSel = null;
  function dibujarMeta(tots) {
    const caja = $('meta-graf'); if (!caja) return;
    const MT = dash.data('metas'), metas = MT.status === 'ok' ? MT.data : [];
    const metaDe = (per) => (metas.find((m) => m.periodo === per) || {}).valor || null;
    document.querySelectorAll('#meta-modo [data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === metaModo)));
    // Socios por periodo de cierre (quincenas hasta nov 2026, meses desde dic 2026; cierre guardado o cálculo de hoy) y su reparto por día según la utilidad de cada día
    const quinc = tots.filter((t) => t.tipo === 'Quincena' || t.mensual);
    const D0 = dash.data('diario'), dia = D0.status === 'ok' ? D0.data.filter((r) => r.nivel === 'total') : [];
    const G0 = dash.data('gastos'), F0 = dash.data('facturas_cont'), gDia = {};
    [...(G0.status === 'ok' ? G0.data : []), ...(F0.status === 'ok' ? F0.data.map((f) => ({ fecha: f.creada, valor: f.valor })) : [])].forEach((g) => { if (g.fecha) gDia[g.fecha] = (gDia[g.fecha] || 0) + (g.valor || 0); });
    const uDia = {}; dia.forEach((r) => { uDia[r.fecha] = (uDia[r.fecha] || 0) + (r.ventas_cop || 0) - (r.gasto_iva || 0); }); Object.keys(gDia).forEach((f) => { uDia[f] = (uDia[f] || 0) - gDia[f]; });
    const sociosDia = {}, s1Dia = {}, s2Dia = {}; // fecha -> socios ganado ese día (juntos, Anthony, Alejandra)
    quinc.forEach((q) => {
      const tot = (q.socio1 || 0) + (q.socio2 || 0), fin = q.hasta < HOY ? q.hasta : HOY;
      const dias = []; for (let f = q.desde; f <= fin; f = new Date(Date.parse(f + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10)) dias.push(f);
      const uTot = dias.reduce((s0, f) => s0 + (uDia[f] || 0), 0);
      // Cada socio con lo que de verdad le tocó en ese cierre (55/45 hoy; algunas quincenas guardadas fueron 50/50 o 60/40)
      dias.forEach((f) => { const k = uTot ? (uDia[f] || 0) / uTot : 1 / dias.length; sociosDia[f] = tot * k; s1Dia[f] = (q.socio1 || 0) * k; s2Dia[f] = (q.socio2 || 0) * k; });
    });
    const anios = [...new Set(quinc.map((q) => q.periodo.slice(0, 4)))], meses = [...new Set(quinc.map((q) => q.periodo.slice(0, 7)))];
    const opts = metaModo === 'mes' ? meses : anios;
    const actual = metaModo === 'mes' ? HOY.slice(0, 7) : HOY.slice(0, 4);
    if (!opts.includes(actual)) opts.push(actual);
    if (!metaSel || !opts.includes(metaSel) || metaSel.length !== actual.length) metaSel = actual;
    const sel = $('meta-sel'), firma = metaModo + opts.join();
    const nomMes = (ym) => MESES_L[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4);
    if (sel.dataset.v !== firma) { sel.replaceChildren(...[...opts].sort().reverse().map((o) => new Option(metaModo === 'mes' ? nomMes(o).charAt(0).toUpperCase() + nomMes(o).slice(1) : o, o))); sel.dataset.v = firma; }
    sel.value = metaSel;
    const meta = metaDe(metaSel);
    $('meta-lb').textContent = metaModo === 'mes' ? nomMes(metaSel) : 'el año ' + metaSel;
    if (document.activeElement !== $('meta-valor')) $('meta-valor').value = meta ? num.format(meta) : '';
    // Serie acumulada
    let puntos = [], total = 0, nPasos = 0, pasoHoy = 0, etqX;
    if (metaModo === 'mes') {
      const y0 = Number(metaSel.slice(0, 4)), m0 = Number(metaSel.slice(5, 7)), finM = new Date(Date.UTC(y0, m0, 0)).getUTCDate();
      nPasos = finM; etqX = (d) => 'día ' + d;
      let acc = 0;
      for (let d = 1; d <= finM; d++) { const f = metaSel + '-' + String(d).padStart(2, '0'); if (f > HOY) break; acc += sociosDia[f] || 0; puntos.push({ x: d, v: acc }); }
      pasoHoy = puntos.length; total = acc;
    } else {
      nPasos = 12; etqX = (m) => MESES[m - 1];
      let acc = 0;
      for (let m = 1; m <= 12; m++) { const ym = metaSel + '-' + String(m).padStart(2, '0'); if (ym > HOY.slice(0, 7)) break; Object.keys(sociosDia).forEach((f) => { if (f.slice(0, 7) === ym) acc += sociosDia[f]; }); puntos.push({ x: m, v: acc }); }
      pasoHoy = puntos.length; total = acc;
    }
    const esActual = metaSel === actual;
    let ritmo = pasoHoy ? total / pasoHoy : 0, proy = total, faltanPasos = Math.max(0, nPasos - pasoHoy);
    if (esActual && metaModo === 'anio') {
      // Ritmo por mes contando solo desde el primer mes con datos; el mes actual cuenta por la fracción de días que van
      const conDatos = Object.keys(sociosDia).filter((f) => f.slice(0, 4) === metaSel).sort();
      const m1 = conDatos.length ? Number(conDatos[0].slice(5, 7)) : Number(HOY.slice(5, 7));
      const mAct = Number(HOY.slice(5, 7)), finAct = new Date(Date.UTC(Number(metaSel), mAct, 0)).getUTCDate();
      const transcurridos = mAct - m1 + Number(HOY.slice(8, 10)) / finAct;
      ritmo = transcurridos > 0 ? total / transcurridos : 0;
      faltanPasos = 12 - mAct + (1 - Number(HOY.slice(8, 10)) / finAct);
      proy = Math.round(total + ritmo * faltanPasos);
    } else if (esActual) proy = Math.round(ritmo * nPasos);
    // Tarjetas
    const res = $('meta-res'); res.replaceChildren();
    const tarjeta = (lb, v, s, pct) => { const c = document.createElement('div'); c.className = 'meta-k'; const a = document.createElement('span'); a.className = 'lb'; a.textContent = lb; const b = document.createElement('span'); b.className = 'v'; b.textContent = v; c.append(a, b); if (pct !== undefined) { const br = document.createElement('div'); br.className = 'meta-bar'; const i = document.createElement('i'); i.style.width = Math.max(0, Math.min(100, pct)) + '%'; br.appendChild(i); c.appendChild(br); } if (s) { const e = document.createElement('span'); e.className = 's'; e.textContent = s; c.appendChild(e); } res.appendChild(c); };
    const pct = meta ? (total / meta) * 100 : null;
    const enRango = (f) => f <= HOY && f.slice(0, metaSel.length) === metaSel;
    const sumaDe = (o) => Object.keys(o).filter(enRango).reduce((s0, f) => s0 + o[f], 0);
    const ganS1 = sumaDe(s1Dia), ganS2 = sumaDe(s2Dia);
    // % de cada socio para la meta: el del cierre más reciente del rango (Configuración de hoy si está en curso)
    const ultQ = quinc.filter((q) => q.periodo.slice(0, metaSel.length) === metaSel).sort((a, b) => a.desde.localeCompare(b.desde)).pop();
    // Periodo en curso: el % de Configuración; periodo cerrado: lo que de verdad le tocó a cada uno en esos cierres
    const dec1 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
    // Sin cierres en el rango (mes recién empezado): el % de Configuración, el mismo que usa el Reparto
    const pctConfig = ((quinc.filter((q) => !q.guardado).pop() || {}).pct_s1) || 50;
    const pctS1 = !esActual && ganS1 + ganS2 > 0 ? Math.round((ganS1 / (ganS1 + ganS2)) * 1000) / 10 : ultQ && ultQ.pct_s1 ? ultQ.pct_s1 : pctConfig, pctS2 = Math.round((100 - pctS1) * 10) / 10;
    // Lo que hace falta desde hoy (contando hoy) para llegar a la meta: una sola cifra por día para todo
    const hoyGan = sociosDia[HOY] || 0;
    const diasQuedan = esActual && metaModo === 'mes' ? nPasos - pasoHoy + 1 : 0;
    const necesarioDia = meta && diasQuedan > 0 ? (meta - (total - hoyGan)) / diasQuedan : 0;
    tarjeta('Meta', meta ? cop.format(meta) : 'Sin meta', meta ? 'Para los dos socios juntos' : 'Escríbela abajo y guárdala');
    tarjeta('Llevamos', cop.format(Math.round(total)), meta ? num.format(Math.round(pct)) + '% de la meta' + (esActual ? ' · ' + (metaModo === 'mes' ? 'día ' + pasoHoy + ' de ' + nPasos : MESES_L[pasoHoy - 1]) : '') : 'Libre para los socios', meta ? pct : undefined);
    if (meta) {
      const falta = meta - total;
      let sub;
      if (falta <= 0) sub = 'Por encima de la meta';
      else if (!esActual) sub = 'Quedó por debajo de la meta';
      else if (metaModo === 'mes') sub = 'Desde hoy, ' + cop.format(Math.round(necesarioDia)) + ' por día (' + diasQuedan + (diasQuedan === 1 ? ' día' : ' días') + ' contando hoy)';
      else if (faltanPasos >= 1) sub = cop.format(Math.round(falta / faltanPasos)) + ' por mes en lo que queda del año';
      else sub = 'Todo eso en lo que queda del año';
      tarjeta(falta <= 0 ? '¡Meta cumplida!' : esActual ? 'Nos falta' : 'Quedó faltando', cop.format(Math.round(Math.abs(falta))), sub);
    }
    if (esActual) tarjeta('A este ritmo cerraríamos en', cop.format(proy), meta ? (proy >= meta ? '✓ alcanzaría la meta' : 'quedaría un ' + num.format(Math.round((proy / meta) * 100)) + '% de la meta') : 'Proyección con el promedio de ' + (metaModo === 'mes' ? 'cada día' : 'cada mes'));
    // Meta de hoy y de lo que queda de la semana (solo en el mes en curso): con lo que hace falta por día desde hoy,
    // la misma cifra de «Nos falta», para no tener dos metas por día distintas
    if (meta && esActual && metaModo === 'mes' && necesarioDia > 0) {
      const fd = (f) => Number(f.slice(8, 10)) + ' ' + MESES[Number(f.slice(5, 7)) - 1];
      const faltaHoy = necesarioDia - hoyGan;
      tarjeta('Meta de hoy', cop.format(Math.round(necesarioDia)), (faltaHoy > 0 ? 'Llevamos ' + cop.format(Math.round(hoyGan)) + ' en lo que va del día · faltan ' + cop.format(Math.round(faltaHoy)) : '✓ Cumplida: llevamos ' + cop.format(Math.round(hoyGan)) + ' (' + cop.format(Math.round(-faltaHoy)) + ' de más)'), (hoyGan / necesarioDia) * 100);
      // Semana de lunes a domingo: los días que quedan desde hoy y caen en este mes
      const b0 = new Date(HOY + 'T12:00:00Z'), lunes = new Date(b0.getTime() - ((b0.getUTCDay() + 6) % 7) * 864e5);
      const diasSem = []; for (let k = 0; k < 7; k++) { const f = new Date(lunes.getTime() + k * 864e5).toISOString().slice(0, 10); if (f.slice(0, 7) === metaSel && f >= HOY) diasSem.push(f); }
      if (diasSem.length > 1) {
        const metaSem = necesarioDia * diasSem.length, faltaSem = metaSem - hoyGan;
        tarjeta('Meta de lo que queda de la semana', cop.format(Math.round(metaSem)), (faltaSem > 0 ? 'Llevamos ' + cop.format(Math.round(hoyGan)) + ' · faltan ' + cop.format(Math.round(faltaSem)) : '✓ Cumplida: llevamos ' + cop.format(Math.round(hoyGan))) + ' · ' + fd(diasSem[0]) + ' al ' + fd(diasSem[diasSem.length - 1]), (hoyGan / metaSem) * 100);
      }
    }
    tarjeta('Anthony', cop.format(Math.round(ganS1)), meta ? 'Su meta (' + dec1.format(pctS1) + ' %): ' + cop.format(Math.round((meta * pctS1) / 100)) : 'Lo que le toca hasta hoy');
    tarjeta('Alejandra', cop.format(Math.round(ganS2)), meta ? 'Su meta (' + dec1.format(pctS2) + ' %): ' + cop.format(Math.round((meta * pctS2) / 100)) : 'Lo que le toca hasta hoy');
    // Gráfica: gris = camino a la meta (de 0 a la meta), verde = lo que llevamos, verde claro = proyección
    caja.replaceChildren();
    const W = Math.max(caja.clientWidth, 300), H = 250, m = { t: 16, r: 70, b: 28, l: 64 };
    const x = d3.scaleLinear([metaModo === 'mes' ? 1 : 1, nPasos], [m.l, W - m.r]);
    const hi = Math.max(1, meta || 0, d3.max(puntos, (p) => p.v) || 0, esActual ? proy : 0), lo = Math.min(0, d3.min(puntos, (p) => p.v) || 0);
    const y = d3.scaleLinear([lo, hi], [H - m.b, m.t]).nice();
    const svg = d3.select(caja).append('svg').attr('width', '100%').attr('viewBox', [0, 0, W, H]);
    svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', tc('rgba(255,255,255,.06)'));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => '$' + corto.format(v)).tickSize(0).tickPadding(8)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').remove());
    const tv = metaModo === 'mes' ? [1, 5, 10, 15, 20, 25, nPasos] : d3.range(1, 13);
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(tv).tickFormat(etqX).tickSize(0).tickPadding(10)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').attr('stroke', tc('rgba(255,255,255,.12)')));
    const GRIS = tc('rgba(148,163,184,.85)'), VERDE = '#22C55E';
    if (meta) {
      svg.append('line').attr('x1', x(1)).attr('x2', x(nPasos)).attr('y1', y(meta / nPasos)).attr('y2', y(meta)).attr('stroke', GRIS).attr('stroke-width', 2).attr('stroke-dasharray', '6 5');
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(meta)).attr('y2', y(meta)).attr('stroke', GRIS).attr('stroke-opacity', 0.35);
      svg.append('text').attr('x', W - m.r + 6).attr('y', y(meta) + 4).attr('font-size', 11).attr('fill', GRIS).text('Meta $' + corto.format(meta));
    }
    if (puntos.length) {
      const ln = d3.line().x((p) => x(p.x)).y((p) => y(p.v));
      svg.append('path').datum([{ x: 1, v: 0 }, ...puntos].filter((p, i, a) => i > 0 || a.length < 2 || a[1].x !== 1)).attr('d', ln).attr('fill', 'none').attr('stroke', VERDE).attr('stroke-width', 3);
      const u = puntos[puntos.length - 1];
      if (esActual && u.x < nPasos) svg.append('line').attr('x1', x(u.x)).attr('y1', y(u.v)).attr('x2', x(nPasos)).attr('y2', y(proy)).attr('stroke', VERDE).attr('stroke-opacity', 0.45).attr('stroke-width', 2).attr('stroke-dasharray', '3 4');
      svg.append('circle').attr('cx', x(u.x)).attr('cy', y(u.v)).attr('r', 4.5).attr('fill', VERDE);
      svg.append('text').attr('x', x(u.x) + 7).attr('y', y(u.v) - 6).attr('font-size', 11.5).attr('font-weight', 700).attr('fill', VERDE).text('$' + corto.format(u.v));
      svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
        .on('mousemove', (ev) => { const [mx, my] = d3.pointer(ev, caja); const k = Math.max(1, Math.min(nPasos, Math.round(x.invert(d3.pointer(ev)[0])))); const p = puntos.find((z) => z.x === k); mostrarTip(caja, mx, my, [[metaModo === 'mes' ? 'Día ' + k : MESES_L[k - 1], 'd'], ['Llevamos ' + (p ? cop.format(Math.round(p.v)) : '—'), '', VERDE], ...(meta ? [['Camino a la meta ' + cop.format(Math.round((meta * k) / nPasos)), '', GRIS]] : [])]); })
        .on('mouseleave', ocultarTip);
    }
  }
  $('meta-modo').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { metaModo = b.dataset.m; metaSel = null; dibujar(); } });
  $('meta-sel').addEventListener('change', (e) => { metaSel = e.target.value; dibujar(); });
  $('meta-guardar').addEventListener('click', async () => {
    const t = String($('meta-valor').value).replace(/[^\d]/g, ''), valor = Number(t) || 0;
    const b = $('meta-guardar'); b.disabled = true; const el = $('meta-msg'); el.className = 'ag-msg ok'; el.textContent = 'Guardando…';
    const quien = (() => { try { return localStorage.getItem('idealab_nombre') || ''; } catch (e) { return ''; } })();
    try { await window.idealabEnviar({ accion: 'meta_guardar', periodo: metaSel, valor, quien }); el.textContent = valor ? 'Meta guardada: ' + cop.format(valor) + '.' : 'Meta quitada.'; dash.refresh('metas'); }
    catch (e) { el.className = 'ag-msg err'; el.textContent = 'No se pudo guardar: ' + (e.message || e); }
    b.disabled = false;
  });

  // ---------- Avances de proveedores ----------
  let avPer = null, avPais = null;
  const leerNum = (t) => { const s0 = String(t || '').trim().replace(/\s/g, ''); if (!s0) return null; let s1 = s0; if (s1.includes(',')) s1 = s1.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s1)) s1 = s1.replace(/\./g, ''); const n = Number(s1); return Number.isFinite(n) && n > 0 ? n : null; };
  // Periodo de cierre de una fecha: quincena hasta nov 2026, mes desde dic 2026
  const quincenaDe = periodoCierreDe;
  // «Queda en su cuenta» de un proveedor en un periodo: ventas − avances enviados − descuadres − bonificaciones que tomó de ahí (en su moneda)
  function quedaEnCuenta(periodo, pais, filasLP) {
    const A = dash.data('avances'), av = A.status === 'ok' ? A.data : [];
    const r = filasLP.find((x) => x.periodo === periodo && x.pais === pais);
    const todos = av.filter((a) => a.periodo === periodo && a.pais === pais);
    const ventasL = r ? r.ventas_local || 0 : 0;
    const enviado = todos.filter((a) => !esDescuadre(a)).reduce((s0, a) => s0 + (a.monto || 0), 0);
    const desc = todos.filter(esDescuadre).reduce((s0, a) => s0 + (a.monto || 0), 0);
    return Math.round((ventasL - enviado - desc - bonoPropio(periodo, pais).local) * 100) / 100;
  }
  // Tasa de un avance: la única de Contabilidad para ese cierre y país (no la que se escribía en cada avance)
  function tasaAvance(periodo, pais, moneda, filasLP) {
    if (!moneda || moneda === 'COP') return 1;
    const r = (filasLP || []).find((x) => x.periodo === periodo && x.pais === pais);
    if (r && r.tasa) return r.tasa;
    const f = /^\d{4}-\d{2}-(M|Q1)$/.test(periodo) ? periodo.slice(0, 7) + '-01' : /^\d{4}-\d{2}-Q2$/.test(periodo) ? periodo.slice(0, 7) + '-16' : null;
    return window.idealabTasaUnica ? window.idealabTasaUnica(moneda, pais, f) : null;
  }
  function dibujarAvances(tots, filasLP, etq) {
    const A = dash.data('avances'), PA = dash.data('paises');
    const av = A.status === 'ok' ? A.data : [];
    const paisesL = PA.status === 'ok' ? [...new Map(PA.data.map((x) => [x.pais, x])).values()] : [];
    const quin = tots.filter((t) => t.tipo === 'Quincena' || t.mensual);
    const hoyQ = quincenaDe(HOY);
    if (!avPer || !quin.find((t) => t.periodo === avPer)) avPer = quin.find((t) => t.periodo === hoyQ) ? hoyQ : (quin[quin.length - 1] || {}).periodo;
    const sp = $('av-periodo'), opts = [...quin].reverse();
    const firma = opts.map((o) => o.periodo + o.completo).join();
    if (sp.dataset.v !== firma) { sp.replaceChildren(...opts.map((t) => new Option(etq(t), t.periodo))); sp.dataset.v = firma; const sp2 = $('av-per'); const v2 = sp2.value; sp2.replaceChildren(...opts.map((t) => new Option(etq(t), t.periodo))); if (v2) sp2.value = v2; }
    sp.value = avPer;
    const tq = quin.find((t) => t.periodo === avPer); if (!tq) return;
    // Saldos por país
    const box = $('av-saldos'); box.replaceChildren();
    paisesL.forEach((p) => {
      const r = filasLP.find((x) => x.periodo === avPer && x.pais === p.pais);
      const todos = av.filter((a) => a.periodo === avPer && a.pais === p.pais);
      if (!r && !todos.length) return;
      const mios = todos.filter((a) => !esDescuadre(a)), descs = todos.filter(esDescuadre);
      const mon = (r && r.moneda) || p.moneda || 'COP';
      const ventasL = r ? r.ventas_local || 0 : 0, enviado = mios.reduce((s0, a) => s0 + (a.monto || 0), 0), tU = tasaAvance(avPer, p.pais, mon, filasLP), enviadoCop = Math.round(enviado * (tU || 0));
      const desc = Math.round(descs.reduce((s0, a) => s0 + (a.monto || 0), 0) * 100) / 100;
      // El descuadre es plata que el proveedor ya no tiene: sale de su cuenta y se le descuenta de la comisión
      const bnP = bonoPropio(avPer, p.pais), restante = Math.round((ventasL - enviado - desc - bnP.local) * 100) / 100, comBruta = r ? r.comision_local || 0 : 0, com = Math.max(0, Math.round((comBruta - desc) * 100) / 100), adP = r ? adlProv(r) : { cop: 0, local: 0 }, aEnviar = Math.round((restante - com + adP.local) * 100) / 100;
      const c = document.createElement('div'); c.className = 'av-c';
      const h = document.createElement('h4'); h.textContent = p.pais; const sm = document.createElement('small'); sm.textContent = (r ? num.format(r.ventas_n || 0) : 0) + ' ventas · ' + mon; h.appendChild(sm); c.appendChild(h);
      const ln = (lb, v, sub) => { const l = document.createElement('div'); l.className = 'av-l'; const a = document.createElement('span'); a.textContent = lb; const b = document.createElement('b'); b.textContent = v; if (sub) { const e = document.createElement('em'); e.textContent = sub; b.appendChild(e); } l.append(a, b); c.appendChild(l); };
      ln('Entró por ventas', fLocal(ventasL, mon), r && r.sobrante_local ? 'incluye ' + fLocal(r.sobrante_local, mon) + ' de sobrante sin registro de venta' : 'lo que hay en la cuenta del proveedor');
      ln('− Avances enviados (' + mios.length + ')', fLocal(enviado, mon), enviado ? 'llegaron ' + cop.format(enviadoCop) : '');
      if (desc) ln('− Descuadre (' + descs.length + ')', fLocal(desc, mon), 'plata que falta: se descuenta de su comisión');
      if (bnP.n) ln('− Bonificación (' + bnP.n + ')', fLocal(bnP.local, mon), 'se la queda de la plata de su cuenta');
      ln('= Queda en su cuenta', fLocal(restante, mon));
      ln('− Comisión ' + num.format(r ? r.pct_prov : 10) + '% sobre la utilidad' + (desc ? ' (ya descontada)' : ''), fLocal(com, mon), (desc ? 'era ' + fLocal(comBruta, mon) + (desc > comBruta ? ' · el descuadre la supera por ' + fLocal(Math.round((desc - comBruta) * 100) / 100, mon) : '') : '') + (tq.completo ? '' : (desc ? ' · ' : '') + 'estimada: el periodo sigue abierto'));
      if (adP.cop) ln('+ Adelanto que ya le diste', fLocal(adP.local, mon), cop.format(adP.cop) + ' desde tus cuentas: esa parte de su comisión ya la recibió');
      const t = document.createElement('div'); t.className = 'av-tot' + (aEnviar < 0 ? ' neg' : '');
      const a1 = document.createElement('span'); a1.textContent = aEnviar >= 0 ? (tq.completo ? 'Debe enviar' : 'Le quedaría por enviar') : 'Se le debe al proveedor';
      const b1 = document.createElement('b'); b1.textContent = fLocal(Math.abs(aEnviar), mon) + (r && r.tasa && mon !== 'COP' ? ' ≈ ' + cop.format(Math.round(Math.abs(aEnviar) * r.tasa)) : '');
      t.append(a1, b1); c.appendChild(t);
      box.appendChild(c);
    });
    if (!box.children.length) { const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = 'Sin ventas ni avances en este periodo.'; box.appendChild(e); }
    // Formulario
    const sel = $('av-pais');
    if (sel.options.length !== paisesL.length) { sel.replaceChildren(...paisesL.map((p) => new Option(p.pais + ' (' + p.moneda + ')', p.pais))); }
    if (!$('av-fecha').value) $('av-fecha').value = HOY;
    if (!$('av-per').value) $('av-per').value = quincenaDe($('av-fecha').value || HOY);
    const pSel = paisesL.find((p) => p.pais === sel.value);
    $('av-mon').textContent = '(' + (pSel ? pSel.moneda : 'moneda local') + ')';
    // Tabla del periodo
    const VC = dash.data('ventas_cop'), monDe = Object.fromEntries(paisesL.map((p) => [p.pais, p.moneda]));
    const sobr = VC.status === 'ok' ? VC.data.filter((v) => v.sobrante && v.fecha >= tq.desde && v.fecha <= tq.hasta).map((v) => ({ id: 'SOB|' + v.hoja + '|' + v.fila, tipo: 'Sobrante', fecha: v.fecha, pais: v.pais, moneda: v.moneda || monDe[v.pais], monto: v.valor_local, tasa: v.tasa, cop: Math.round(v.valor_cop || 0), nota: 'En el Excel: ' + v.hoja, quien: '', hoja: v.hoja, fila: v.fila })) : [];
    const filas = [...av.filter((a) => a.periodo === avPer).map((a) => { const tU = tasaAvance(a.periodo, a.pais, a.moneda || monDe[a.pais], filasLP); return { ...a, tasa: tU, cop: tU ? Math.round((a.monto || 0) * tU) : 0, tipo: esDescuadre(a) ? 'Descuadre' : 'Avance', nota: notaSinMarca(a.nota) }; }), ...sobr].sort((a, b) => b.fecha.localeCompare(a.fecha));
    $('avances-vacio').hidden = filas.length > 0 || A.status !== 'ok';
    tabla($('t-avances'), [['fecha', 'Fecha'], ['tipo', 'Tipo'], ['pais', 'País'], ['monto', 'Monto', 'num'], ['tasa', 'Tasa', 'num'], ['cop', 'En pesos', 'num'], ['nota', 'Nota'], ['quien', 'Registró'], ['borrar', '']], filas, {
      key: 'id',
      celda: (td, c, f) => {
        if (c === 'fecha') { td.textContent = fCorta(f.fecha) + ' ' + f.fecha.slice(0, 4); return true; }
        if (c === 'tipo') { td.textContent = f.tipo; if (f.tipo === 'Descuadre') td.className = 'ag-neg'; else if (f.tipo === 'Sobrante') td.className = 'ag-pos'; return true; }
        if (c === 'monto') { td.textContent = (f.tipo === 'Descuadre' ? '−' : f.tipo === 'Sobrante' ? '+' : '') + fLocal(f.monto, f.moneda); return true; }
        if (c === 'tasa') { td.textContent = f.tasa ? fTasa(f.tasa) : '—'; return true; }
        if (c === 'cop') { td.textContent = cop.format(f.cop || 0); return true; }
        if (c !== 'borrar') return false;
        const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ag-x'; bt.textContent = 'Eliminar';
        bt.addEventListener('click', async () => {
          if (bt.dataset.seguro !== '1') { bt.dataset.seguro = '1'; bt.textContent = '¿Seguro? Toca otra vez'; bt.style.color = 'var(--ag-bad)'; setTimeout(() => { bt.dataset.seguro = ''; bt.textContent = 'Eliminar'; bt.style.color = ''; }, 4000); return; }
          bt.disabled = true;
          try {
            if (f.tipo === 'Sobrante') { await window.idealabEnviar({ accion: 'sobrante_eliminar', hoja: f.hoja, fila: f.fila }); avisar('av-msg', 'Sobrante eliminado del Excel.', true); dash.refresh('ventas'); }
            else { await window.idealabEnviar({ accion: 'avance_eliminar', id: f.id }); avisar('av-msg', f.tipo + ' eliminado.', true); dash.refresh('avances'); }
          } catch (e) { avisar('av-msg', 'No se pudo eliminar: ' + (e.message || e), false); bt.disabled = false; }
        });
        td.appendChild(bt); return true;
      },
    });
  }
  const avCalc = () => { const m = leerNum($('av-monto').value), t = leerNum($('av-tasa').value); $('av-cop').value = m && t ? cop.format(Math.round(m * t)) : ''; };
  const avTasaSugerida = () => {
    const pais = $('av-pais').value, per = $('av-per').value;
    const LP = dash.data('liquidacion_paises'); const r = LP.status === 'ok' ? LP.data.find((x) => x.pais === pais && x.periodo === per) || LP.data.filter((x) => x.pais === pais).pop() : null;
    const PA = dash.data('paises'); const p = PA.status === 'ok' ? PA.data.find((x) => x.pais === pais) : null;
    $('av-mon').textContent = '(' + (p ? p.moneda : 'moneda local') + ')';
    // La tasa a la que llegó ESTE envío se escribe aquí (se sugiere la del cierre): la más baja de los avances del mes
    // pasa a ser la tasa del país en todo el dashboard (regla de dic 2026)
    const tU = p ? tasaAvance(per, pais, p.moneda, LP.status === 'ok' ? LP.data : []) : null;
    $('av-tasa').value = p && p.moneda === 'COP' ? '1' : tU ? String(tU).replace('.', ',') : '';
    avCalc();
  };
  $('av-periodo').addEventListener('change', (e) => { avPer = e.target.value; dibujar(); });
  $('av-pais').addEventListener('change', avTasaSugerida);
  $('av-fecha').addEventListener('change', () => { if ($('av-fecha').value) $('av-per').value = quincenaDe($('av-fecha').value); avTasaSugerida(); });
  $('av-per').addEventListener('change', avTasaSugerida);
  $('av-monto').addEventListener('input', avCalc);
  $('av-tasa').addEventListener('input', avCalc);
  // Tipo: avance (plata que llega), descuadre (plata que falta) o sobrante (plata de más sin venta, va al Excel)
  const avTipo = () => {
    const t = $('av-tipo').value;
    $('av-prod-l').hidden = t !== 'sobrante';
    document.querySelectorAll('#avances-card .av-solo-tasa').forEach((l) => { l.hidden = t === 'sobrante'; });
    $('av-fecha-t').textContent = t === 'avance' ? 'Fecha de envío' : t === 'descuadre' ? 'Fecha del descuadre' : 'Fecha del sobrante';
    $('av-monto-t').textContent = t === 'avance' ? 'Monto enviado' : t === 'descuadre' ? 'Plata que falta' : 'Plata de más';
    $('av-guardar').textContent = t === 'avance' ? 'Registrar avance' : t === 'descuadre' ? 'Registrar descuadre' : 'Registrar sobrante';
  };
  $('av-tipo').addEventListener('change', avTipo);
  $('av-guardar').addEventListener('click', async () => {
    const tipo = $('av-tipo').value;
    const pais = $('av-pais').value, PA = dash.data('paises'), p = PA.status === 'ok' ? PA.data.find((x) => x.pais === pais) : null;
    const monto = leerNum($('av-monto').value), tasa = leerNum($('av-tasa').value), fecha = $('av-fecha').value, periodo = $('av-per').value;
    const quien = (() => { try { return localStorage.getItem('idealab_nombre') || ''; } catch (e) { return ''; } })();
    if (tipo === 'sobrante') {
      if (!fecha || !pais || !monto) { avisar('av-msg', 'Falta la fecha, el país o el valor del sobrante.', false); return; }
      const b = $('av-guardar'); b.disabled = true; avisar('av-msg', 'Guardando en el Excel…', true);
      try {
        const r = await window.idealabEnviar({ accion: 'sobrante_guardar', fecha, pais, producto: $('av-prod').value, valor: monto, nota: $('av-nota').value.trim(), quien });
        avisar('av-msg', 'Sobrante de ' + fLocal(monto, p ? p.moneda : 'COP') + ' anotado en ' + (r.hoja || 'el Excel') + '. Suma a las ventas de ' + pais + ' sin contar como venta.', true);
        $('av-monto').value = ''; $('av-nota').value = ''; dash.refresh('ventas');
      } catch (e) { avisar('av-msg', 'No se pudo guardar: ' + (e.message || e), false); }
      b.disabled = false; return;
    }
    if (!fecha || !pais || !monto || !tasa || !periodo) { avisar('av-msg', !tasa && fecha && pais && monto && periodo ? 'Escribe la tasa a la que llegó este envío (pesos por 1 ' + (p ? p.moneda : '') + ').' : 'Falta la fecha, el país, el monto o el cierre.', false); return; }
    const b = $('av-guardar'); b.disabled = true; avisar('av-msg', 'Guardando…', true);
    const notaT = $('av-nota').value.trim(), nota = tipo === 'descuadre' ? (MARCA_DESC + ' ' + notaT).trim() : notaT;
    try {
      await window.idealabEnviar({ accion: 'avance_guardar', fecha, pais, moneda: p ? p.moneda : '', monto, tasa, periodo, nota, quien });
      avisar('av-msg', (tipo === 'descuadre' ? 'Descuadre registrado: se le descuentan ' + fLocal(monto, p ? p.moneda : 'COP') + ' de la comisión al proveedor de ' + pais + '.' : 'Avance registrado: ' + fLocal(monto, p ? p.moneda : 'COP') + ' de ' + pais + ' = ' + cop.format(Math.round(monto * tasa)) + '.'), true);
      $('av-monto').value = ''; $('av-nota').value = ''; $('av-cop').value = ''; avPer = periodo; dash.refresh('avances');
    } catch (e) { avisar('av-msg', 'No se pudo guardar: ' + (e.message || e), false); }
    b.disabled = false;
  });
  $('bit-met').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { bitMet = b.dataset.m; dibujar(); } });

  // ---- Cuadre de caja: dónde está la plata hoy (bancos + cuentas de los proveedores) frente a lo que sale en el reparto ----
  // Se guarda en Config!M:Q (cuenta, monto, moneda, tasa, actualizado) para que los dos socios vean lo mismo.
  // Solo se guarda cuando tocas «Guardar» (mientras tanto queda un respaldo en este navegador por si se cierra).
  // Proveedores: su saldo se pasa a pesos con la tasa única de Contabilidad (no se escribe aquí).
  // Solo Global 66 en dólares usa la tasa del año (fila «Tasa AAAA USD» en el mismo bloque).
  const CQ_BANCOS = ['Daviplata', 'Nequi', 'Bancolombia', 'Global 66'];
  const CQ_LS = 'idealab_cuadre_borrador';
  const CQ_MON_NOM = { CLP: 'Pesos chilenos', MXN: 'Pesos mexicanos', ARS: 'Pesos argentinos', VES: 'Bolívares', EUR: 'Euros', USD: 'Dólares', PEN: 'Soles' };
  const cqBorr = {}; let cqProvAbierto = false, cqFirma = '', cqCtx = null, cqPend = false, cqTimer = null, cqGuardando = false, cqOtraVez = false;
  let cqPintores = [];
  // El respaldo de este navegador solo se recupera si es reciente (menos de 15 min) y se marca «viejo»: al guardarlo,
  // si alguien guardó esa cuenta después (otro celular, otra pestaña o la socia), se descarta en vez de pisar lo nuevo.
  try { const d = JSON.parse(localStorage.getItem(CQ_LS) || 'null'); if (d && d.b && Date.now() - (d.t || 0) < 15 * 60000) Object.keys(d.b).forEach((k) => { cqBorr[k] = { ...d.b[k], viejo: true }; }); else localStorage.removeItem(CQ_LS); } catch (e) { /* sin respaldo */ }
  // Lo que se acaba de guardar se sigue mostrando aunque la hoja tarde en devolverlo (o devuelva una copia vieja)
  const cqHecho = {};
  const cqNum = (x) => { let s = String(x === null || x === undefined ? '' : x).trim().replace(/[^\d.,-]/g, ''); if (!s) return 0; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, ''); const n = Number(s); return Number.isFinite(n) ? n : 0; };
  const cqMiles = (n) => (n ? num.format(n) : '');
  const cqTasaTxt = (n) => (n ? n.toLocaleString('es-CO', { maximumFractionDigits: 4 }) : '');
  function cqGuardados() {
    const C = dash.data('config'); const m = {}; if (C.status === 'ok') C.data.filter((r) => r.tipo === 'cuadre').forEach((r) => { m[r.nombre] = r; });
    Object.keys(cqHecho).forEach((k) => { const h = cqHecho[k]; const n = m[k] ? m[k].nota || '' : ''; if (n === h.nota || (n && n !== h.prev)) { delete cqHecho[k]; return; } m[k] = { ...(m[k] || {}), ...h.fila, nombre: k, fila: (m[k] && m[k].fila) || h.fila.fila }; });
    return m;
  }
  const cqAnio = () => (cqCtx && cqCtx.t && cqCtx.t.periodo ? String(cqCtx.t.periodo).slice(0, 4) : String(HOY).slice(0, 4));
  const cqClaveTasa = (mon) => 'Tasa ' + cqAnio() + ' ' + mon;
  function cqTasaAnual(mon) {
    const k = cqClaveTasa(mon), b = cqBorr[k];
    if (b && b.tasa !== undefined) return cqNum(b.tasa);
    const g = cqGuardados()[k]; return g && g.valor ? g.valor : 0;
  }
  function cqCuentas() {
    if (!cqCtx) return [];
    const G = cqGuardados();
    const bancos = CQ_BANCOS.map((b) => ({ clave: b, nombre: b, sub: '', grupo: 'banco', moneda: (G[b] && G[b].rol) || 'COP', tasaDef: 0 }));
    const C = dash.data('config'), provs = C.status === 'ok' ? C.data.filter((r) => r.tipo === 'proveedor') : [];
    const PA = dash.data('paises'), mon = {}; if (PA.status === 'ok') PA.data.forEach((x) => { if (x.moneda) mon[x.pais] = x.moneda; });
    const prov = cqCtx.paises.filter((p) => (mon[p] || 'COP') !== 'COP').map((p) => {
      const pr = provs.find((r) => String(r.rol).localeCompare(p, 'es', { sensitivity: 'base' }) === 0);
      const lp = cqCtx.filasLP.find((r) => r.periodo === cqCtx.t.periodo && r.pais === p);
      return { clave: 'Proveedor ' + p, nombre: p, sub: pr ? pr.nombre : '', grupo: 'prov', moneda: mon[p], tasaDef: lp && lp.tasa ? lp.tasa : 0, auto: quedaEnCuenta(cqCtx.t.periodo, p, cqCtx.filasLP) };
    });
    return [...bancos, ...prov];
  }
  // Monedas que necesitan tasa: la de cada país con proveedor + USD (Global 66)
  function cqMonedas() { const s = []; cqCuentas().forEach((c) => { if (c.grupo === 'prov' && c.moneda && !s.includes(c.moneda)) s.push(c.moneda); }); if (!s.includes('USD')) s.push('USD'); return s; }
  function cqValor(c) {
    const G = cqGuardados()[c.clave] || {}, b = cqBorr[c.clave] || {};
    const moneda = b.moneda || (c.grupo === 'prov' ? c.moneda : G.rol || 'COP');
    // Proveedores: el saldo y la tasa se calculan siempre con los datos de ahora (los mismos de la tarjeta
    // de Avances de proveedores), no con los que había cuando se armó la fila
    const cp = c.grupo === 'prov' ? cqCuentas().find((x) => x.clave === c.clave) || c : c;
    // Proveedores: el saldo sale solo de Avances de proveedores («Queda en su cuenta» del cierre elegido)
    const monto = c.grupo === 'prov' ? cp.auto || 0 : b.monto !== undefined ? cqNum(b.monto) : G.valor || 0;
    let tasa = 1, fuente = 'cop';
    if (c.grupo === 'prov' && moneda !== 'COP') { tasa = cp.tasaDef || 0; fuente = tasa ? 'contabilidad' : 'nada'; }
    else if (moneda !== 'COP') { const a = cqTasaAnual(moneda); if (a) { tasa = a; fuente = 'anual'; } else { tasa = G.tasa || c.tasaDef || 0; fuente = tasa ? 'cierre' : 'nada'; } }
    return { moneda, monto, tasa, fuente, cop: Math.round(monto * tasa) };
  }
  function cqFila(c, cont) {
    const row = document.createElement('div'); row.className = 'cq-fila';
    const a = document.createElement('div'); a.textContent = c.nombre; const sm = document.createElement('small'); a.appendChild(sm);
    const ins = document.createElement('div'); ins.className = 'cq-ins';
    const vv = cqValor(c);
    const inp = document.createElement('input'); inp.className = 'ag-in'; inp.type = 'text'; inp.inputMode = 'decimal'; inp.placeholder = '0';
    inp.value = c.grupo === 'prov' ? new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(vv.monto) : cqBorr[c.clave] && cqBorr[c.clave].monto !== undefined ? cqBorr[c.clave].monto : cqMiles(vv.monto);
    if (c.grupo === 'prov') { inp.readOnly = true; inp.tabIndex = -1; inp.classList.add('cq-auto'); inp.title = 'Automático: lo que «Queda en su cuenta» en Avances de proveedores'; }
    inp.setAttribute('aria-label', 'Saldo en ' + c.nombre);
    const cop = document.createElement('div'); cop.className = 'cq-cop';
    // Tasa del año de esta moneda, al lado de su saldo (una por moneda, sirve todo el año)
    const tas = document.createElement('input'); tas.className = 'ag-in cq-tasa'; tas.type = 'text'; tas.inputMode = 'decimal'; tas.placeholder = 'tasa ' + cqAnio();
    if (c.grupo === 'prov') { tas.readOnly = true; tas.tabIndex = -1; tas.classList.add('cq-auto'); }
    const ponerTasa = () => { const m = cqValor(c).moneda; if (m === 'COP') { tas.hidden = true; return; } if (c.grupo === 'prov') { tas.hidden = false; if (document.activeElement !== tas) tas.value = cqTasaTxt(cqValor(c).tasa); return; } tas.hidden = false; const k = cqClaveTasa(m); tas.title = 'Tasa ' + cqAnio() + ': pesos por 1 ' + m; tas.setAttribute('aria-label', tas.title); if (document.activeElement !== tas) tas.value = cqBorr[k] && cqBorr[k].tasa !== undefined ? cqBorr[k].tasa : cqTasaTxt(cqTasaAnual(m)); };
    tas.addEventListener('input', () => { const k = cqClaveTasa(cqValor(c).moneda), g = cqGuardados()[k]; cqBorr[k] = { tasa: tas.value, base: (cqBorr[k] && cqBorr[k].base) || (g && g.nota) || '' }; cqPintores.forEach((f) => f()); cqTotales(); cqCambio(); });
    const pintar = () => {
      ponerTasa();
      const v = cqValor(c);
      if (c.grupo === 'prov') {
        // Igual de limpio que las cuentas en pesos: nombre, moneda y en una línea saldo · tasa · pesos
        sm.textContent = (c.sub ? c.sub + ' · ' : '') + v.moneda; a.title = (c.sub ? c.nombre + ' · ' + c.sub + ' · ' : '') + (CQ_MON_NOM[v.moneda] || v.moneda);
        inp.value = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(v.monto);
        tas.value = cqTasaTxt(v.tasa);
        tas.classList.toggle('cq-falta', v.fuente === 'nada');
        tas.title = v.fuente === 'contabilidad' ? 'Tasa de Contabilidad para ' + c.nombre + ': la misma en todo el dashboard. Se cambia solo en el cierre del país (✏️ Cambiar tasa).' : 'Falta la tasa de ' + c.nombre + ' en Contabilidad';
        cop.textContent = cop_.format(v.cop); cop.hidden = false;
        return;
      }
      sm.textContent = v.moneda === 'COP' ? 'Pesos (COP)' : v.moneda + ' · ' + (v.fuente === 'anual' ? 'saldo y tasa ' + cqAnio() : v.fuente === 'cierre' ? 'sin tasa ' + cqAnio() + ', usa la última: ' + cqTasaTxt(v.tasa) : 'falta la tasa ' + cqAnio());
      cop.textContent = v.moneda === 'COP' ? '' : '= ' + cop_.format(v.cop); cop.hidden = v.moneda === 'COP';
    };
    const set = (k, val) => { const g = cqGuardados()[c.clave]; cqBorr[c.clave] = cqBorr[c.clave] || { base: (g && g.nota) || '' }; delete cqBorr[c.clave].viejo; cqBorr[c.clave][k] = val; pintar(); cqTotales(); cqCambio(); };
    inp.addEventListener('input', () => set('monto', inp.value));
    inp.addEventListener('blur', () => { if (inp.value.trim()) { const n = cqNum(inp.value); inp.value = cqMiles(n); set('monto', inp.value); } });
    if (c.grupo === 'banco' && c.clave === 'Global 66') {
      const mo = document.createElement('select'); mo.className = 'ag-sel'; mo.append(new Option('COP', 'COP'), new Option('USD', 'USD')); mo.value = vv.moneda === 'USD' ? 'USD' : 'COP';
      mo.addEventListener('change', () => set('moneda', mo.value)); ins.append(mo);
    }
    if (c.grupo === 'prov') { cop.className = 'cq-copbox'; ins.append(inp, tas, cop); row.classList.add('cq-fila-prov'); row.append(a, ins); }
    else { ins.append(inp, tas); row.append(a, ins, cop); } cont.appendChild(row); cqPintores.push(pintar); pintar();
  }
  const cop_ = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  // Foto del cuadre: al tocar «Guardar» se congela lo que tenías y lo que deberías tener en ese momento.
  // Así el faltante o sobrante queda fijo: las ventas, cobros o pauta que lleguen después no lo mueven
  // (esa plata entra a las cuentas y a la utilidad por igual). Solo cambia cuando vuelves a guardar saldos.
  const CQ_FOTO = 'Foto cuadre';
  function cqMedir() {
    let bancos = 0, prov = 0; const sinTasa = [];
    cqCuentas().forEach((c) => { const v = cqValor(c); if (v.monto && !v.tasa) sinTasa.push(c.nombre); if (c.grupo === 'banco') bancos += v.cop; else prov += v.cop; });
    return { bancos, prov, tengo: bancos + prov, sinTasa };
  }
  function cqFoto() {
    const f = cqGuardados()[CQ_FOTO]; if (!f || !cqCtx) return null;
    const [per, bancos] = String(f.rol || '').split('|');
    if (per !== cqCtx.t.periodo) return null;
    return { debo: f.valor || 0, tengo: f.tasa || 0, bancos: Number(bancos) || 0, nota: f.nota || '' };
  }
  function cqTotales() {
    if (!cqCtx) return;
    const md = cqMedir(), foto = Object.keys(cqBorr).length ? null : cqFoto();
    const sinTasa = md.sinTasa;
    const bancos = foto ? foto.bancos : md.bancos, prov = foto ? foto.tengo - foto.bancos : md.prov;
    const tengo = foto ? foto.tengo : md.tengo, debo = foto ? foto.debo : cqCtx.esperado, dif = tengo - debo;
    const res = $('cq-res'); res.replaceChildren();
    const kpi = (t, v, sub, cls) => { const d = document.createElement('div'); d.className = 'cq-kpi ' + (cls || ''); const s = document.createElement('span'); s.textContent = t; const b = document.createElement('b'); b.textContent = v; d.append(s, b); if (sub) { const m = document.createElement('small'); m.textContent = sub; d.appendChild(m); } res.appendChild(d); };
    kpi('En mis cuentas', cop_.format(bancos), CQ_BANCOS.join(' · '));
    kpi('En cuentas de proveedores', cop_.format(prov), 'Pasado a pesos');
    kpi('Total que tengo', cop_.format(tengo));
    // Mientras llega la pauta real de Meta, la utilidad sale con Meta_diario (incompleto) y el resultado saltaría: se espera
    if (!foto && !window.idealabVivoListo) { kpi('Debería tener', 'Calculando…', 'Esperando la pauta real de Meta'); return; }
    if (foto) kpi('Debería tener', cop_.format(debo), 'Medido al guardar: ' + foto.nota.split(' · ')[0] + '. Queda fijo hasta que vuelvas a guardar saldos.');
    else kpi('Debería tener', cop_.format(debo), 'Utilidad ' + cop_.format(cqCtx.t.utilidad_total || 0) + ' + base ' + cop_.format(cqCtx.base) + (cqCtx.cruzado ? ' − descuadres ' + cop_.format(cqCtx.cruzado) : '') + (cqCtx.adelantos ? ' − adelantos ' + cop_.format(cqCtx.adelantos) : '') + (cqCtx.bonos ? ' − bonificaciones ' + cop_.format(cqCtx.bonos) : ''));
    const cuadra = Math.abs(dif) < 1000;
    kpi(cuadra ? 'Cuadra' : dif > 0 ? 'Sobra' : 'Falta', cop_.format(Math.abs(dif)), cuadra ? 'La plata está completa' : dif > 0 ? 'Tienes más de lo que sale en el reparto' : 'Falta plata frente al reparto', cuadra ? 'ok' : dif < 0 ? 'mal' : '');
    if (sinTasa.length) { const m = document.createElement('p'); m.className = 'ag-msg err'; m.style.gridColumn = '1 / -1'; m.textContent = 'Falta la tasa de: ' + sinTasa.join(', ') + ' (no se está sumando).'; res.appendChild(m); }
  }
  function cqTextoAct() {
    const act = Object.values(cqGuardados()).map((r) => r.nota).filter(Boolean).sort().pop();
    return act ? 'Guardado: ' + act : 'Todavía no se han guardado saldos.';
  }
  function dibujarCuadre(t, filasLP, paises, pagos) {
    const card = $('cuadre-card'); if (!card) return;
    if (!t) { cqCtx = null; return; }
    const C0 = dash.data('config'), fb = C0.status === 'ok' ? C0.data.find((r) => r.tipo === 'base') : null;
    const base = fb && fb.valor ? fb.valor : 0;
    // Comisión de cada proveedor ya con su descuadre restado (puede quedar negativa si se quedó con más que su comisión):
    // eso es lo que de verdad le queda guardado, así que el total de proveedores ya sale neto
    const provPais = paises.map((p) => {
      const r = filasLP.find((x) => x.periodo === t.periodo && x.pais === p); if (!r) return null;
      const d = descuadreDe(r.periodo, r.pais), loc = r.moneda && r.moneda !== 'COP';
      const bruta = Math.round(r.comision || 0);
      const desc = d.n ? (loc ? (r.tasa ? Math.round(d.local * r.tasa) : d.cop) : d.cop) : 0;
      const netaLoc = loc ? Math.round(((r.comision_local || 0) - (d.n ? d.local : 0)) * 100) / 100 : null;
      const neta = loc && r.tasa ? Math.round(netaLoc * r.tasa) : bruta - desc;
      if (!bruta && !desc) return null;
      return { pais: p, nombre: nombreProv(p), moneda: loc ? r.moneda : 'COP', bruta, desc, neta, netaLoc, brutaLoc: loc ? r.comision_local || 0 : null, descLoc: loc ? d.local : null };
    }).filter(Boolean);
    const cruzado = provPais.reduce((x, c) => x + (c.bruta - c.neta), 0);
    const provNeto = Math.round((t.proveedores || 0) - cruzado);
    const adelantos = adlTotal(t.periodo), bonos = t.bonos || 0;
    // Adelantos de este cierre a cada persona: se descuentan de su propia línea del reparto
    const adlDe = (pred) => adlLista().filter((a) => a.periodo === t.periodo && pred(a)).reduce((s0, a) => s0 + (a.valor || 0), 0);
    let adlUsado = 0;
    provPais.forEach((c) => { c.adel = adlDe((a) => adlClave(a.nombre, a.rol) === adlClave('', 'proveedor:' + c.pais)); adlUsado += c.adel; });
    const provAdel = provPais.reduce((x, c) => x + c.adel, 0);
    cqCtx = { t, filasLP, paises, base, provPais, provNeto, cruzado, adelantos, bonos, pagos: (cqCtx && cqCtx.pagos) || [], esperado: Math.round((t.utilidad_total || 0) + base - cruzado - adelantos - bonos) };
    const etiq = t.mensual || t.tipo === 'Mes' ? 'el cierre de ' + MESES_L[Number(t.periodo.slice(5, 7)) - 1] + ' ' + t.periodo.slice(0, 4) : 'la ' + (t.periodo.endsWith('Q1') ? '1.ª' : '2.ª') + ' quincena de ' + MESES_L[Number(t.periodo.slice(5, 7)) - 1];
    $('cq-nota').textContent = 'Anota cuánto hay hoy en cada cuenta y lo que siguen guardando los proveedores. Al tocar «Guardar» se mide el cuadre en ese momento y el resultado queda fijo (las ventas o la pauta que lleguen después no lo mueven) hasta que vuelvas a guardar. Se compara con lo que sale en el reparto de ' + etiq + (t.completo ? '' : ' (en curso)') + ': utilidad + base.';
    // Lo que debería tener: cada línea del reparto + la base
    const esp = $('cq-esperado'); esp.replaceChildren();
    const lin = (n, v, sub) => { const r = document.createElement('div'); r.className = 'row'; const a = document.createElement('div'); a.textContent = n; if (sub) { const s = document.createElement('small'); s.textContent = sub; a.appendChild(s); } const b = document.createElement('div'); b.className = 'v' + (v < 0 ? ' ag-neg' : ''); b.textContent = cop_.format(v || 0); r.append(a, b); esp.appendChild(r); };
    // Proveedores de cuentas: se toca y muestra cuánto es de cada país (ya con el descuadre)
    {
      const r = document.createElement('div'); r.className = 'row cq-prov-tot'; r.tabIndex = 0; r.setAttribute('role', 'button');
      const a = document.createElement('div'); a.textContent = (cqProvAbierto ? '▾ ' : '▸ ') + 'Proveedores de cuentas';
      const s = document.createElement('small'); s.textContent = 'Su comisión, ya con descuadres' + (provAdel ? ' y adelantos' : '') + ' · toca para ver cada país'; a.appendChild(s);
      const b = document.createElement('div'); b.className = 'v' + (cqCtx.provNeto - provAdel < 0 ? ' ag-neg' : ''); b.textContent = cop_.format(cqCtx.provNeto - provAdel);
      r.append(a, b); r.setAttribute('aria-expanded', String(cqProvAbierto));
      const det = document.createElement('div'); det.className = 'cq-prov-det'; det.hidden = !cqProvAbierto;
      const fmtL = (m, v) => m + ' ' + new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(v);
      if (!cqCtx.provPais.length) { const e = document.createElement('small'); e.textContent = 'Ningún proveedor tiene comisión en este periodo.'; det.appendChild(e); }
      cqCtx.provPais.forEach((c) => {
        const f = document.createElement('div'); f.className = 'cq-prov-pais';
        const n = document.createElement('div'); n.textContent = c.pais + (c.nombre ? ' · ' + c.nombre : '');
        const sm = document.createElement('small');
        if (c.desc) sm.textContent = c.moneda !== 'COP' ? 'Comisión ' + fmtL(c.moneda, c.brutaLoc) + ' − descuadre ' + fmtL(c.moneda, c.descLoc) + ' = ' + fmtL(c.moneda, c.netaLoc) : 'Comisión ' + cop_.format(c.bruta) + ' − descuadre ' + cop_.format(c.desc);
        else sm.textContent = c.moneda !== 'COP' ? 'Comisión ' + fmtL(c.moneda, c.brutaLoc) : 'Comisión 10 %';
        if (c.adel) sm.textContent += ' − adelanto ' + cop_.format(c.adel);
        n.appendChild(sm);
        const v = document.createElement('div'); v.className = 'v' + (c.neta - c.adel < 0 ? ' ag-neg' : ''); v.textContent = cop_.format(c.neta - c.adel);
        f.append(n, v); det.appendChild(f);
      });
      const tg = () => { cqProvAbierto = !cqProvAbierto; det.hidden = !cqProvAbierto; r.setAttribute('aria-expanded', String(cqProvAbierto)); a.firstChild.textContent = (cqProvAbierto ? '▾ ' : '▸ ') + 'Proveedores de cuentas'; };
      r.addEventListener('click', tg); r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tg(); } });
      esp.append(r, det);
    }
    const conAdl = (v, ad, sub) => [v - ad, (sub || '') + (ad ? (sub ? ' · ' : '') + 'menos adelanto ' + cop_.format(ad) : '')];
    if (pagos.length) pagos.forEach((w) => { const ad = adlDe((a) => !/^proveedor|^socio$/i.test(a.rol || '') && sinTilde(a.nombre) === sinTilde(w.nombre)); adlUsado += ad; const [v, sb] = conAdl(w.pago, ad, 'Trabajador'); lin(w.nombre, v, sb); });
    else lin('Nómina trabajadores', t.nomina);
    lin('Empresa (ahorro e inversión)', t.empresa);
    if (t.diezmo) lin('Diezmo', t.diezmo);
    {
      const a2 = adlDe((a) => a.rol === 'socio' && /alejandra/i.test(a.nombre)), a1 = adlDe((a) => a.rol === 'socio' && !/alejandra/i.test(a.nombre)); adlUsado += a1 + a2;
      const [v1, s1] = conAdl(t.socio1, a1), [v2, s2] = conAdl(t.socio2, a2);
      lin('Anthony Guiñan', v1, s1); lin('Alejandra Acosta', v2, s2);
    }
    lin('Base', base, 'Valor fijo del reparto');
    // Lo que no se pudo asignar a una línea (por ejemplo, alguien que ya no está en el reparto)
    if (adelantos - adlUsado) lin('Otros adelantos entregados', -(adelantos - adlUsado), 'Ya salieron de las cuentas');
    const tot = document.createElement('div'); tot.className = 'cq-sub'; const t1 = document.createElement('span'); t1.textContent = 'Total que debería tener'; const t2 = document.createElement('span'); t2.textContent = cop_.format(cqCtx.esperado); tot.append(t1, t2); esp.appendChild(tot);
    // Las casillas solo se vuelven a armar si cambian las cuentas o lo guardado, y nunca mientras estás escribiendo en una
    const cs = cqCuentas(), G = cqGuardados();
    const firma = cqAnio() + '|' + cs.map((c) => c.clave + ':' + c.tasaDef + ':' + (c.auto || 0)).join('|') + '#' + JSON.stringify(G);
    if (firma !== cqFirma) {
      // Mientras haya saldos sin guardar o estés escribiendo, las casillas no se tocan
      // (los saldos de proveedores sí se ponen al día: son automáticos y nadie los escribe)
      if (cqFirma && (Object.keys(cqBorr).length || (card.contains(document.activeElement) && document.activeElement.tagName !== 'BUTTON'))) { cqPend = true; cqPintores.forEach((f) => f()); }
      else {
        cqFirma = firma; cqPend = false; cqPintores = [];
        const bq = $('cq-bancos'), pq = $('cq-prov'); bq.replaceChildren(); pq.replaceChildren();
        cs.forEach((c) => cqFila(c, c.grupo === 'banco' ? bq : pq));
        if (!cs.some((c) => c.grupo === 'prov')) { const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = 'No hay países con moneda distinta al peso.'; pq.appendChild(e); }
        if (!cqTimer && !cqGuardando) $('cq-act').textContent = Object.keys(cqBorr).length ? 'Hay cambios sin guardar: toca «Guardar».' : cqTextoAct();
      }
    }
    cqTotales();
  }
  // Cuando sales de las casillas, se arma lo que quedó pendiente (por ejemplo, lo que guardó tu socia)
  $('cuadre-card') && $('cuadre-card').addEventListener('focusout', () => setTimeout(() => {
    const card = $('cuadre-card'); if (cqPend && cqCtx && !Object.keys(cqBorr).length && !card.contains(document.activeElement)) { cqFirma = ''; dibujarCuadre(cqCtx.t, cqCtx.filasLP, cqCtx.paises, cqCtx.pagos || []); }
  }, 50));
  function cqRespaldo() { try { if (Object.keys(cqBorr).length) localStorage.setItem(CQ_LS, JSON.stringify({ b: cqBorr, t: Date.now() })); else localStorage.removeItem(CQ_LS); } catch (e) { /* sin almacenamiento */ } }
  function cqProgramar(ms) { clearTimeout(cqTimer); cqTimer = setTimeout(() => { cqTimer = null; cqGuardar(true); }, ms); }
  function cqCambio() { cqRespaldo(); $('cq-act').textContent = 'Cambios sin guardar: toca «Guardar» cuando termines.'; }
  async function cqGuardar(solo) {
    if (!cqCtx) return;
    if (cqGuardando) { cqOtraVez = true; return; }
    clearTimeout(cqTimer); cqTimer = null;
    const b = $('cq-guardar');
    const cs = cqCuentas(), G = cqGuardados();
    const quien = (window.idealabPersona && (window.idealabPersona.apodo || window.idealabPersona.nombre)) || '';
    const ahora = new Date().toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + (quien ? ' · ' + quien : '');
    const txt = (n) => "'" + String(Math.round(n * 10000) / 10000).replace('.', ',');
    // Solo se escriben las cuentas que TÚ cambiaste, cada una en su propia fila: las demás no se tocan,
    // así otro celular o pestaña con datos viejos nunca pisa lo que anotaste.
    Object.keys(cqBorr).forEach((k) => { const d = cqBorr[k]; if (d.viejo && G[k] && (G[k].nota || '') !== (d.base || '')) delete cqBorr[k]; });
    cqRespaldo();
    let sig = Math.max(1, ...Object.values(G).map((r) => r.fila || 0)) + 1;
    const cambios = [];
    Object.keys(cqBorr).forEach((k) => {
      let fila;
      const mt = /^Tasa (\d{4}) (\w+)$/.exec(k);
      if (mt) { const ta = cqNum(cqBorr[k].tasa); fila = [k, txt(ta), mt[2], txt(ta), ahora]; }
      else { const c = cs.find((x) => x.clave === k); if (!c || c.grupo === 'prov') { delete cqBorr[k]; return; } const v = cqValor(c); fila = [k, txt(v.monto), v.moneda, v.moneda === 'COP' ? txt(1) : txt(v.tasa || 0), ahora]; }
      const ya = !!(G[k] && G[k].fila), n = ya ? G[k].fila : sig++;
      cambios.push({ k, n, fila, ya });
    });
    // La foto del momento (lo que tengo y lo que debería tener) para que el faltante quede fijo
    // Solo se congela con datos completos y recientes de esta página; si no, la foto vieja se anula (se ve el cálculo en vivo)
    // y se avisa, para no dejar fijo un cuadre medido con datos viejos o a medias.
    let sinFoto = '';
    if (window.idealabVivoListo) {
      const md = cqMedir(), fr = window.idealabDatosFrescos || null;
      sinFoto = window.idealabVivoOk === false ? 'no llegó la pauta real de Meta' : !fr || !fr.completos ? 'los datos de esta página llegaron incompletos' : Date.now() - fr.en > 20 * 60e3 ? 'los datos de esta página tienen más de 20 minutos' : md.sinTasa.length ? 'falta la tasa de ' + md.sinTasa.join(', ') : '';
      const yaF = !!(G[CQ_FOTO] && G[CQ_FOTO].fila), nF = yaF ? G[CQ_FOTO].fila : 0;
      if (!sinFoto) cambios.push({ k: CQ_FOTO, ya: yaF, n: yaF ? nF : sig++, fila: [CQ_FOTO, txt(cqCtx.esperado), cqCtx.t.periodo + '|' + Math.round(md.bancos), txt(md.tengo), ahora] });
      else if (yaF && cambios.length) cambios.push({ k: CQ_FOTO, ya: true, n: nF, fila: [CQ_FOTO, '', 'pendiente|0', '', ahora] });
    } else if (!solo) { avisar('cq-msg', 'Espera a que cargue la pauta real de Meta para medir el cuadre y vuelve a tocar «Guardar».', false); if (!cambios.length) return; }
    if (!cambios.length) { $('cq-act').textContent = cqTextoAct(); return; }
    const foto = JSON.stringify(cqBorr);
    cqGuardando = true; b.disabled = true; $('cq-act').textContent = 'Guardando…'; if (!solo) avisar('cq-msg', 'Guardando…', true);
    try {
      for (const ch of cambios) await escribir('update_values', { range: 'Config!M' + ch.n + ':Q' + ch.n, values: [ch.fila] }, ch.ya ? antesFila('Config!M' + ch.n, ch.k) : vacia('Config!M' + ch.n));
      cambios.forEach((ch) => { cqHecho[ch.k] = { t: Date.now(), nota: ahora, prev: (G[ch.k] && G[ch.k].nota) || '', fila: { valor: cqNum(ch.fila[1]), rol: ch.fila[2], tasa: cqNum(ch.fila[3]), nota: ahora, fila: ch.n } }; });
      // Solo se suelta lo que no cambió mientras se guardaba
      const antes = JSON.parse(foto);
      Object.keys(antes).forEach((k) => { if (JSON.stringify(cqBorr[k]) === JSON.stringify(antes[k])) delete cqBorr[k]; });
      cqRespaldo();
      $('cq-act').textContent = 'Guardado solo: ' + ahora;
      if (sinFoto) avisar('cq-msg', 'Saldos guardados, pero el cuadre no quedó fijo porque ' + sinFoto + '. Actualiza la página y vuelve a tocar «Guardar».', false);
      else if (!solo) avisar('cq-msg', 'Saldos guardados. Los ven igual los dos socios.', true); else $('cq-msg').textContent = '';
      // Ya no se recarga todo el dashboard después de cada saldo (eso era el «Actualizando…» que frenaba):
      // lo guardado se ve al instante y la socia lo recibe en la próxima carga normal.
    } catch (e) { avisar('cq-msg', 'No se pudo guardar (lo anotado sigue aquí; toca «Guardar» otra vez): ' + textoError(e), false); $('cq-act').textContent = 'Sin guardar en el servidor'; cqOtraVez = false; cqGuardando = false; b.disabled = false; return; }
    cqGuardando = false; b.disabled = false; cqTotales();
    if (cqOtraVez) { cqOtraVez = false; cqGuardar(false); }
    else if (Object.keys(cqBorr).length) $('cq-act').textContent = 'Cambios sin guardar: toca «Guardar» cuando termines.';
    // Si mientras tenías cambios llegó algo nuevo (por ejemplo, de tu socia), se arma ahora
    else if (cqPend && cqCtx) { cqFirma = ''; dibujarCuadre(cqCtx.t, cqCtx.filasLP, cqCtx.paises, cqCtx.pagos || []); }
  }
  $('cq-guardar') && $('cq-guardar').addEventListener('click', () => cqGuardar(false));
  $('cq-limpiar') && $('cq-limpiar').addEventListener('click', () => {
    if (!window.confirm('¿Poner en cero todos los saldos del cuadre? Las tasas del año no se borran.')) return;
    cqCuentas().filter((c) => c.grupo !== 'prov').forEach((c) => { cqBorr[c.clave] = { ...(cqBorr[c.clave] || {}), monto: '' }; });
    cqFirma = ''; if (cqCtx) dibujarCuadre(cqCtx.t, cqCtx.filasLP, cqCtx.paises, cqCtx.pagos || []);
    cqCambio(); avisar('cq-msg', 'Casillas en cero. Toca «Guardar» para dejarlo así.', true);
  });
  window.addEventListener('beforeunload', (e) => { if (Object.keys(cqBorr).length) { cqRespaldo(); e.preventDefault(); e.returnValue = ''; } });

  // ---------- Adelantos: plata que se le da antes del cierre a un socio, trabajador(a) o proveedor ----------
  // Se guardan en la pestaña Config, columnas S:AA (S id · T fecha · U persona · V grupo · W monto COP · X cuenta de donde sale ·
  // Y cierre al que se descuenta · Z nota · AA registrado). Grupo: «socio», «trabajador» o «proveedor:<país>».
  // Al cierre se le resta de lo que le toca; si el adelanto supera lo suyo, lo que falta se le descuenta en el cierre siguiente.
  let adlPer = null;
  const adlLista = () => { const C = dash.data('config'); return C.status === 'ok' ? C.data.filter((r) => r.tipo === 'adelanto') : []; };
  // Adelantos y bonificaciones comparten las columnas S:AA: la primera fila que no use ninguno
  const adlFilaLibre = () => { const C = dash.data('config'), us = new Set((C.status === 'ok' ? C.data : []).filter((r) => r.tipo === 'adelanto' || r.tipo === 'bono').map((r) => r.fila)); let f = 2; while (us.has(f)) f++; return f; };
  const adlClave = (nombre, grupo) => (/^proveedor/i.test(grupo || '') ? 'prov:' + sinTilde(String(grupo).split(':')[1] || '') : 'p:' + sinTilde(nombre));
  const adlPeriodos = () => { const L = dash.data('liquidacion'); return L.status === 'ok' ? L.data.filter((r) => r.nivel === 'total' && (r.tipo === 'Quincena' || r.mensual)).sort((a, b) => a.desde.localeCompare(b.desde)) : []; };
  // Lo que le toca a la persona en el cierre (a la fecha si sigue abierto)
  function adlGanado(periodo, nombre, grupo) {
    const L = dash.data('liquidacion'); if (L.status !== 'ok') return 0;
    const t = L.data.find((r) => r.nivel === 'total' && r.periodo === periodo); if (!t) return 0;
    if (/^proveedor/i.test(grupo || '')) {
      const pais = sinTilde(String(grupo).split(':')[1] || ''), LP = dash.data('liquidacion_paises');
      const r = LP.status === 'ok' ? LP.data.find((x) => x.periodo === periodo && sinTilde(x.pais) === pais) : null;
      return r ? Math.max(0, comisionNeta(r).cop || 0) : 0;
    }
    if (grupo === 'socio') return Math.max(0, (/alejandra/i.test(nombre) ? t.socio2 : t.socio1) || 0);
    const w = L.data.find((r) => r.nivel === 'trabajador' && r.periodo === periodo && sinTilde(r.nombre) === sinTilde(nombre));
    return Math.max(0, (w && w.pago) || 0);
  }
  // Estado de una persona en un cierre: le toca, adelantos de este cierre, lo que quedó debiendo de antes y lo que se le paga
  function adlEstado(periodo, nombre, grupo) {
    const k = adlClave(nombre, grupo), mios = adlLista().filter((a) => adlClave(a.nombre, a.rol) === k);
    const pers = adlPeriodos(), iSel = pers.findIndex((t) => t.periodo === periodo);
    const suma = (p) => mios.filter((a) => a.periodo === p).reduce((s0, a) => s0 + (a.valor || 0), 0);
    let deuda = 0;
    if (iSel > 0 && mios.length) {
      const iIni = Math.min(...mios.map((a) => pers.findIndex((t) => t.periodo === a.periodo)).filter((i) => i >= 0), iSel);
      for (let i = iIni; i < iSel; i++) { const s0 = adlGanado(pers[i].periodo, nombre, grupo) - suma(pers[i].periodo) - deuda; deuda = s0 < 0 ? -s0 : 0; }
    }
    const ganado = adlGanado(periodo, nombre, grupo), adel = suma(periodo);
    return { ganado, adel, n: mios.filter((a) => a.periodo === periodo).length, deuda: Math.round(deuda), neto: Math.round(ganado - adel - deuda) };
  }
  // Total de adelantos entregados en un cierre (para el cuadre de caja)
  const adlTotal = (periodo) => adlLista().filter((a) => a.periodo === periodo).reduce((s0, a) => s0 + (a.valor || 0), 0);
  // Texto corto para el reparto: «adelantos −X · a pagar Y»
  const adlTxt = (periodo, nombre, grupo) => { const e = adlEstado(periodo, nombre, grupo); if (!e.adel && !e.deuda) return ''; return ' · adelantos −' + cop.format(e.adel + e.deuda) + ' → ' + (e.neto >= 0 ? 'a pagar ' + cop.format(e.neto) : 'queda debiendo ' + cop.format(-e.neto)); };
  // Personas a las que se les puede dar un adelanto
  function adlPersonas() {
    const C = dash.data('config'), cf = C.status === 'ok' ? C.data : [];
    const out = [{ nombre: 'Anthony Guiñan', grupo: 'socio', lb: 'Anthony Guiñan (socio)' }, { nombre: 'Alejandra Acosta', grupo: 'socio', lb: 'Alejandra Acosta (socia)' }];
    cf.filter((r) => r.tipo === 'trabajador' && r.nombre).forEach((r) => { if (!out.find((o) => sinTilde(o.nombre) === sinTilde(r.nombre))) out.push({ nombre: r.nombre, grupo: 'trabajador', lb: r.nombre + ' (nómina)' }); });
    const PA = dash.data('paises'), paises = PA.status === 'ok' ? [...new Set(PA.data.map((x) => x.pais))] : [];
    paises.forEach((p) => { const n = nombreProv(p); out.push({ nombre: n || 'Proveedor de ' + p, grupo: 'proveedor:' + p, lb: 'Proveedor ' + p + (n ? ' · ' + n : '') }); });
    return out;
  }
  function adlDisponible() {
    const el = $('adl-disp'); if (!el) return;
    const o = adlPersonas()[Number($('adl-quien').value)], per = $('adl-per').value;
    if (!o || !per) { el.textContent = ''; return; }
    const e = adlEstado(per, o.nombre, o.grupo), m = leerNum($('adl-monto').value) || 0;
    const t = adlPeriodos().find((x) => x.periodo === per);
    let txt = o.nombre + ' lleva ' + cop.format(e.ganado) + (t && !t.completo ? ' a la fecha' : '') + ' en ese cierre';
    if (e.adel) txt += ', ya recibió ' + cop.format(e.adel) + ' en ' + e.n + (e.n === 1 ? ' adelanto' : ' adelantos');
    if (e.deuda) txt += ', y debe ' + cop.format(e.deuda) + ' de un cierre anterior';
    txt += '. Disponible: ' + cop.format(Math.max(0, e.neto)) + '.';
    if (m && m > e.neto) txt += ' Este adelanto se pasa por ' + cop.format(m - Math.max(0, e.neto)) + ': esa parte se le descuenta en el cierre siguiente.';
    el.textContent = txt; el.style.color = m && m > e.neto ? 'var(--ag-bad)' : '';
  }
  function dibujarAdelantos(tots, etq, periodoSel) {
    const card = $('adelantos-card'); if (!card) return;
    const quin = tots.filter((t) => t.tipo === 'Quincena' || t.mensual);
    if (!adlPer || !quin.find((t) => t.periodo === adlPer)) adlPer = periodoSel;
    const sp = $('adl-periodo'), sp2 = $('adl-per'), opts = [...quin].reverse(), firma = opts.map((o) => o.periodo + o.completo).join();
    if (sp.dataset.v !== firma) { const v2 = sp2.value; sp.replaceChildren(...opts.map((t) => new Option(etq(t), t.periodo))); sp2.replaceChildren(...opts.map((t) => new Option(etq(t), t.periodo))); sp.dataset.v = firma; if (v2) sp2.value = v2; }
    sp.value = adlPer;
    if (!$('adl-fecha').value) $('adl-fecha').value = HOY;
    if (!sp2.value || !opts.find((o) => o.periodo === sp2.value)) sp2.value = periodoCierreDe($('adl-fecha').value || HOY);
    const per = adlPersonas(), sq = $('adl-quien'), fq = per.map((o) => o.lb).join('|');
    if (sq.dataset.v !== fq) { const v = sq.value; sq.replaceChildren(...per.map((o, i) => new Option(o.lb, String(i)))); sq.dataset.v = fq; if (v) sq.value = v; }
    // Saldos de cada persona con adelantos en el cierre elegido (o deuda que viene de antes)
    const box = $('adl-saldos'); box.replaceChildren();
    per.forEach((o) => {
      const e = adlEstado(adlPer, o.nombre, o.grupo); if (!e.adel && !e.deuda) return;
      const t = quin.find((x) => x.periodo === adlPer);
      const c = document.createElement('div'); c.className = 'av-c';
      const h = document.createElement('h4'); h.textContent = o.nombre; const sm = document.createElement('small'); sm.textContent = o.lb.replace(o.nombre, '').replace(/[()]/g, '').trim() || o.grupo; h.appendChild(sm); c.appendChild(h);
      const ln = (lb, v, sub) => { const l = document.createElement('div'); l.className = 'av-l'; const a = document.createElement('span'); a.textContent = lb; const b = document.createElement('b'); b.textContent = v; if (sub) { const em = document.createElement('em'); em.textContent = sub; b.appendChild(em); } l.append(a, b); c.appendChild(l); };
      ln('Le toca en el cierre', cop.format(e.ganado), t && !t.completo ? 'a la fecha: el cierre sigue abierto' : '');
      if (e.deuda) ln('− Debe de un cierre anterior', cop.format(e.deuda));
      ln('− Adelantos (' + e.n + ')', cop.format(e.adel));
      const tt = document.createElement('div'); tt.className = 'av-tot' + (e.neto < 0 ? ' neg' : '');
      const a1 = document.createElement('span'); a1.textContent = e.neto >= 0 ? (t && t.completo ? 'Se le paga al cierre' : 'Le quedaría por recibir') : 'Pasa al cierre siguiente';
      const b1 = document.createElement('b'); b1.textContent = cop.format(Math.abs(e.neto)); tt.append(a1, b1); c.appendChild(tt);
      box.appendChild(c);
    });
    if (!box.children.length) { const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = 'Nadie tiene adelantos en este cierre.'; box.appendChild(e); }
    // Tabla de los adelantos del cierre
    const filas = adlLista().filter((a) => a.periodo === adlPer).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    $('adl-vacio').hidden = filas.length > 0;
    tabla($('t-adelantos'), [['fecha', 'Fecha'], ['nombre', 'Para'], ['valor', 'Monto', 'num'], ['cuenta', 'Salió de'], ['nota', 'Nota'], ['registrado', 'Registró'], ['borrar', '']], filas, {
      key: 'id',
      celda: (td, c, f) => {
        if (c === 'fecha') { td.textContent = f.fecha ? fCorta(f.fecha) + ' ' + f.fecha.slice(0, 4) : '—'; return true; }
        if (c === 'nombre') { td.textContent = f.nombre + (/^proveedor/i.test(f.rol) ? ' · ' + f.rol.split(':')[1] : ''); return true; }
        if (c === 'valor') { td.textContent = cop.format(f.valor || 0); return true; }
        if (c !== 'borrar') return false;
        const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ag-x'; bt.textContent = 'Eliminar';
        bt.addEventListener('click', async () => {
          if (bt.dataset.seguro !== '1') { bt.dataset.seguro = '1'; bt.textContent = '¿Seguro? Toca otra vez'; bt.style.color = 'var(--ag-bad)'; setTimeout(() => { bt.dataset.seguro = ''; bt.textContent = 'Eliminar'; bt.style.color = ''; }, 4000); return; }
          bt.disabled = true;
          try { await escribir('batch_clear_values', { ranges: ['Config!S' + f.fila + ':AA' + f.fila] }, antesFila('Config!S' + f.fila, f.id)); avisar('adl-msg', 'Adelanto eliminado.', true); dash.refresh('config'); }
          catch (e) { avisar('adl-msg', 'No se pudo eliminar: ' + textoError(e), false); bt.disabled = false; }
        });
        td.appendChild(bt); return true;
      },
    });
    adlDisponible();
  }
  $('adl-periodo') && $('adl-periodo').addEventListener('change', (e) => { adlPer = e.target.value; dibujarContabilidad(); });
  $('adl-fecha') && $('adl-fecha').addEventListener('change', () => { if ($('adl-fecha').value) $('adl-per').value = periodoCierreDe($('adl-fecha').value); adlDisponible(); });
  ['adl-quien', 'adl-per'].forEach((id) => $(id) && $(id).addEventListener('change', adlDisponible));
  $('adl-monto') && $('adl-monto').addEventListener('input', adlDisponible);
  $('adl-monto') && $('adl-monto').addEventListener('blur', () => { const n = leerNum($('adl-monto').value); if (n) $('adl-monto').value = new Intl.NumberFormat('es-CO').format(Math.round(n)); });
  $('adl-guardar') && $('adl-guardar').addEventListener('click', async () => {
    const o = adlPersonas()[Number($('adl-quien').value)], fecha = $('adl-fecha').value, monto = Math.round(leerNum($('adl-monto').value) || 0), cuenta = $('adl-cuenta').value, periodo = $('adl-per').value;
    if (!o || !fecha || !monto || !periodo) { avisar('adl-msg', 'Falta la persona, la fecha, el monto o el cierre.', false); return; }
    const e = adlEstado(periodo, o.nombre, o.grupo), b = $('adl-guardar');
    if (monto > e.neto && b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = 'Se pasa de lo que lleva: toca otra vez para registrar'; setTimeout(() => { b.dataset.seguro = ''; b.textContent = 'Registrar adelanto'; }, 6000); return; }
    b.dataset.seguro = ''; b.textContent = 'Registrar adelanto';
    const fila = adlFilaLibre();
    const quien = (window.idealabPersona && (window.idealabPersona.apodo || window.idealabPersona.nombre)) || '';
    const ahora = new Date().toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + (quien ? ' · ' + quien : '');
    const id = 'ADL-' + Date.now().toString(36).toUpperCase();
    b.disabled = true; avisar('adl-msg', 'Guardando…', true);
    try {
      await escribir('update_values', { range: 'Config!S1:AA1', values: [['Adelanto · id', 'Fecha', 'Para', 'Grupo', 'Monto (COP)', 'Sale de', 'Cierre', 'Nota', 'Registrado']] });
      await escribir('update_values', { range: 'Config!S' + fila + ':AA' + fila, values: [[id, "'" + fecha, o.nombre, o.grupo, monto, cuenta, periodo, $('adl-nota').value.trim(), ahora]] }, vacia('Config!S' + fila));
      avisar('adl-msg', 'Adelanto registrado: ' + cop.format(monto) + ' para ' + o.nombre + '. Se le descuenta en el cierre.', true);
      $('adl-monto').value = ''; $('adl-nota').value = ''; adlPer = periodo; dash.refresh('config');
    } catch (err) { avisar('adl-msg', 'No se pudo guardar: ' + textoError(err), false); }
    b.disabled = false;
  });

  // ---------- Bonificaciones: un detalle para un proveedor o una trabajadora, en su moneda y en el cierre que elijas ----------
  // Se guardan en las mismas columnas de los adelantos (Config!S:AA) con id «BON-…»: W = monto en la moneda de la persona,
  // X = «MONEDA · de dónde sale». Un cierre ya guardado no acepta ni suelta bonificaciones.
  const BON_PROPIA = 'Su misma cuenta', BON_CUENTAS = ['Daviplata', 'Nequi', 'Bancolombia', 'Global 66', 'Efectivo', 'Otra'];
  let bonPerVisto = null;
  const bonPersonas = () => {
    const PA = dash.data('paises'), mon = {}; if (PA.status === 'ok') PA.data.forEach((x) => { if (!mon[x.pais]) mon[x.pais] = x.moneda || 'COP'; });
    return adlPersonas().filter((o) => o.grupo !== 'socio').map((o) => { const pais = /^proveedor:/.test(o.grupo) ? o.grupo.split(':')[1] : ''; return { ...o, pais, moneda: pais ? mon[pais] || 'COP' : 'COP' }; }).sort((a, b) => (b.pais ? 1 : 0) - (a.pais ? 1 : 0));
  };
  const bonSel = () => bonPersonas()[Number($('bon-quien').value)];
  const bonTasa = (o, per) => { const LP = dash.data('liquidacion_paises'); return !o || !o.pais ? 1 : tasaAvance(per, o.pais, o.moneda, LP.status === 'ok' ? LP.data : []); };
  function bonPinta() {
    const o = bonSel(), el = $('bon-disp'); if (!o) { el.textContent = ''; return; }
    $('bon-mon').textContent = '(' + o.moneda + ')';
    const sc = $('bon-cuenta'), ops = o.pais ? [BON_PROPIA, ...BON_CUENTAS] : BON_CUENTAS;
    if (sc.dataset.v !== ops.join()) { sc.replaceChildren(...ops.map((x) => new Option(x === BON_PROPIA ? 'La plata que ya tiene en su cuenta' : x, x))); sc.dataset.v = ops.join(); }
    const m = leerNum($('bon-monto').value), tU = bonTasa(o, $('bon-per').value);
    if (!m) { el.textContent = ''; return; }
    el.textContent = !tU ? 'No hay tasa de ' + o.moneda + ' para ese cierre: ponla en Contabilidad antes de registrar.' : o.moneda === 'COP' ? 'Salen ' + cop.format(m) + ' antes del ahorro, el diezmo y los socios.' : fLocal(m, o.moneda) + ' × ' + fTasa(tU) + ' = ' + cop.format(Math.round(m * tU)) + ', que salen antes del ahorro, el diezmo y los socios.';
  }
  function dibujarBonos(tots, etq, perSel) {
    if (!$('bonos-card')) return;
    const quin = tots.filter((t) => t.tipo === 'Quincena' || t.mensual), sp = $('bon-per');
    const abiertos = [...quin].reverse().filter((t) => !t.guardado), firma = abiertos.map((t) => t.periodo + t.completo).join();
    if (sp.dataset.v !== firma) { const v = sp.value; sp.replaceChildren(...abiertos.map((t) => new Option(etq(t), t.periodo))); sp.dataset.v = firma; if (abiertos.some((t) => t.periodo === v)) sp.value = v; }
    // Por defecto, el mismo cierre que estás viendo arriba
    if (bonPerVisto !== perSel) { bonPerVisto = perSel; if (abiertos.some((t) => t.periodo === perSel)) sp.value = perSel; }
    if (!$('bon-fecha').value) $('bon-fecha').value = HOY;
    const per = bonPersonas(), sq = $('bon-quien'), fq = per.map((o) => o.lb + o.moneda).join('|');
    if (sq.dataset.v !== fq) { const v = sq.value; sq.replaceChildren(...per.map((o, i) => new Option(o.lb + ' (' + o.moneda + ')', String(i)))); sq.dataset.v = fq; if (v) sq.value = v; }
    const tP = quin.find((t) => t.periodo === perSel), filas = bonoLista(perSel).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    $('bon-tit').textContent = tP ? 'Registradas en ' + etq(tP) : 'Registradas';
    $('bon-vacio').hidden = filas.length > 0;
    tabla($('t-bonos'), [['fecha', 'Fecha'], ['nombre', 'Para'], ['local', 'Monto', 'num'], ['cop', 'En pesos', 'num'], ['cuenta', 'Sale de'], ['nota', 'Motivo'], ['registrado', 'Registró'], ['borrar', '']], filas, {
      key: 'id',
      celda: (td, c, f) => {
        if (c === 'fecha') { td.textContent = f.fecha ? fCorta(f.fecha) + ' ' + f.fecha.slice(0, 4) : '—'; return true; }
        if (c === 'nombre') { td.textContent = f.nombre + (f.pais ? ' · ' + f.pais : ''); return true; }
        if (c === 'local') { td.textContent = fLocal(f.local, f.moneda); return true; }
        if (c === 'cop') { td.textContent = cop.format(f.cop); return true; }
        if (c !== 'borrar') return false;
        if (tP && tP.guardado) { td.textContent = '🔒'; td.title = 'El cierre ya está guardado'; return true; }
        const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ag-x'; bt.textContent = 'Eliminar';
        bt.addEventListener('click', async () => {
          if (bt.dataset.seguro !== '1') { bt.dataset.seguro = '1'; bt.textContent = '¿Seguro? Toca otra vez'; bt.style.color = 'var(--ag-bad)'; setTimeout(() => { bt.dataset.seguro = ''; bt.textContent = 'Eliminar'; bt.style.color = ''; }, 4000); return; }
          bt.disabled = true;
          try { await escribir('batch_clear_values', { ranges: ['Config!S' + f.fila + ':AA' + f.fila] }, antesFila('Config!S' + f.fila, f.id)); avisar('bon-msg', 'Bonificación eliminada.', true); dash.refresh('config'); }
          catch (e) { avisar('bon-msg', textoError(e), false); bt.disabled = false; }
        });
        td.appendChild(bt); return true;
      },
    });
    bonPinta();
  }
  ['bon-quien', 'bon-per'].forEach((id) => $(id).addEventListener('change', bonPinta));
  $('bon-monto').addEventListener('input', bonPinta);
  $('bon-guardar').addEventListener('click', async () => {
    const o = bonSel(), fecha = $('bon-fecha').value, periodo = $('bon-per').value, monto = Math.round((leerNum($('bon-monto').value) || 0) * 100) / 100;
    if (!o || !fecha || !monto || !periodo) { avisar('bon-msg', 'Falta la persona, la fecha, el monto o el cierre.', false); return; }
    if (!bonTasa(o, periodo)) { avisar('bon-msg', 'No hay tasa de ' + o.moneda + ' para ese cierre.', false); return; }
    const quien = (window.idealabPersona && (window.idealabPersona.apodo || window.idealabPersona.nombre)) || '';
    const ahora = new Date().toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + (quien ? ' · ' + quien : '');
    const id = 'BON-' + Date.now().toString(36).toUpperCase(), fila = adlFilaLibre(), b = $('bon-guardar');
    b.disabled = true; avisar('bon-msg', 'Guardando…', true);
    try {
      await escribir('update_values', { range: 'Config!S' + fila + ':AA' + fila, values: [[id, "'" + fecha, o.nombre, o.grupo, monto, o.moneda + ' · ' + $('bon-cuenta').value, periodo, $('bon-nota').value.trim(), ahora]] }, vacia('Config!S' + fila));
      avisar('bon-msg', 'Bonificación registrada: ' + fLocal(monto, o.moneda) + ' para ' + o.nombre + '.', true);
      $('bon-monto').value = ''; $('bon-nota').value = ''; dash.refresh('config');
    } catch (err) { avisar('bon-msg', textoError(err), false); }
    b.disabled = false;
  });

  let baseEditando = false, baseBorrador = null;
  function dibujarContabilidad() {
    const L = dash.data('liquidacion');
    const sel = $('liq-periodo');
    if (L.status !== 'ok') { sel.replaceChildren(); return; }
    const tots = L.data.filter((r) => r.nivel === 'total');
    const enProd = !!(window.idealabProducto && window.idealabProducto.efectivo() !== 'todos');
    // El periodo solo se elige en «Global»; Arte, Devo e Hilo usan ese mismo periodo
    sel.disabled = enProd; sel.title = enProd ? 'El periodo se elige en «Global»' : '';
    // Periodo por defecto: el cierre en curso; pero si el anterior ya terminó y no se ha guardado (el día 1, el mes que se cierra), ese
    const hoyQ = periodoCierreDe(HOY);
    const tHoy = tots.find((t) => t.periodo === hoyQ), tAnt = tHoy ? tots.find((t) => t.periodo === periodoCierreDe(sumar(tHoy.desde, -1))) : null;
    const porDef = tAnt && tAnt.completo && !tAnt.guardado ? tAnt.periodo : tHoy ? hoyQ : (tots[tots.length - 1] || {}).periodo;
    if (!periodoSel || (!enProd && !tots.find((t) => t.periodo === periodoSel))) periodoSel = porDef;
    const etq = (t) => (t.mensual ? MESES_L[Number(t.periodo.slice(5, 7)) - 1].replace(/^./, (c) => c.toUpperCase()) + ' ' + t.periodo.slice(0, 4) + ' · cierre mensual' : t.tipo === 'Mes' ? 'Mes de ' + MESES_L[Number(t.periodo.slice(5, 7)) - 1] + ' ' + t.periodo.slice(0, 4) : (t.periodo.endsWith('Q1') ? '1.ª' : '2.ª') + ' quincena de ' + MESES_L[Number(t.periodo.slice(5, 7)) - 1]) + (t.completo ? '' : ' (en curso)');
    const opts = [...tots].reverse();
    if (sel.options.length !== opts.length || sel.dataset.v !== opts.map((o) => o.periodo + o.completo).join()) { sel.replaceChildren(...opts.map((t) => new Option(etq(t), t.periodo))); sel.dataset.v = opts.map((o) => o.periodo + o.completo).join(); }
    sel.value = periodoSel;
    let tg = tots.find((x) => x.periodo === periodoSel);
    if (!tg && enProd && periodoSel) {
      // El producto no tiene nada en ese periodo: se muestra en ceros (nunca las cifras de otra pestaña)
      const m = periodoSel.slice(0, 7), [y, mm] = m.split('-').map(Number), fin = String(new Date(Date.UTC(y, mm, 0)).getUTCDate()).padStart(2, '0');
      const ref = tots[0] || {}, q = /Q[12]$/.test(periodoSel) ? periodoSel.slice(8) : '';
      tg = { nivel: 'total', clave: periodoSel, periodo: periodoSel, tipo: q ? 'Quincena' : 'Mes', mensual: !q && m >= MENSUAL_DESDE, desde: m + (q === 'Q2' ? '-16' : '-01'), hasta: m + '-' + (q === 'Q1' ? '15' : fin), completo: (m + '-' + (q === 'Q1' ? '15' : fin)) < HOY, ventas: 0, ventas_n: 0, pauta_iva: 0, gastos: 0, utilidad_total: 0, proveedores: 0, nomina: 0, empresa: 0, diezmo: 0, socio1: 0, socio2: 0, rentabilidad: null, roas: null, pct_prov: ref.pct_prov || 0, pct_trab: ref.pct_trab || 0, pct_emp: ref.pct_emp || 0, pct_diezmo: ref.pct_diezmo || 0, pct_s1: ref.pct_s1 || 0, pct_s2: ref.pct_s2 || 0 };
    }
    if (!tg) return;
    const LP = dash.data('liquidacion_paises');
    const PA = dash.data('paises');
    const ORD = PA.status === 'ok' ? [...new Set(PA.data.map((x) => x.pais))] : [];
    const sv = $('liq-vista');
    if (sv.options.length !== ORD.length + 1) sv.replaceChildren(new Option('Global (todos los países)', ''), ...ORD.map((x) => new Option('Cierre de ' + x, x)));
    sv.value = paisCierre || '';
    const filasLP = LP.status === 'ok' ? LP.data : [];
    const vacia = (pais) => ({ clave: periodoSel + '|' + pais, pais, ventas: 0, ventas_n: 0, pauta_iva: 0, gastos: 0, utilidad_total: 0, proveedores: 0, nomina: 0, empresa: 0, diezmo: 0, socio1: 0, socio2: 0, rentabilidad: null, roas: null, pct_prov: tg.pct_prov, pct_trab: tg.pct_trab, pct_emp: tg.pct_emp, pct_diezmo: tg.pct_diezmo, pct_s1: tg.pct_s1, pct_s2: tg.pct_s2, moneda: 'COP', tasa: 1 });
    const t = paisCierre ? filasLP.find((r) => r.periodo === periodoSel && r.pais === paisCierre) || vacia(paisCierre) : tg;
    const fuente = paisCierre ? 'liquidacion_paises' : 'liquidacion';
    const enLocal = (v) => (paisCierre && t.moneda && t.moneda !== 'COP' && t.tasa ? ' · ' + fLocal(v / t.tasa, t.moneda) : '');
    const prodEf = window.idealabProducto ? window.idealabProducto.efectivo() : 'todos', prodNom = { arte: 'Arte', peque: 'Devo', hilo: 'Hilo' }[prodEf];
    $('liq-titulo').textContent = (paisCierre ? 'Cierre de ' + paisCierre : 'Cierre global') + (prodNom ? ' · ' + prodNom : '');
    { const k = window.idealabProducto ? window.idealabProducto.pctCompartido() : 50, kp = prodEf === 'peque' ? k : 100 - k;
      $('liq-prod-aviso').textContent = prodNom ? 'Solo ' + prodNom + ': sus ventas, su pauta (campañas ' + ({ peque: 'con DEVO en el nombre', hilo: 'con HILO en el nombre', arte: 'sin DEVO, PEQ ni HILO en el nombre ni de la cuenta PEQUE' }[prodEf]) + ') y su parte de los gastos (un gasto de varios productos se reparte en partes iguales). Lo del Peque anterior (niños) solo suma en «Global». Aquí solo ves el cierre de este producto; el reparto, la meta, el detalle por país, los comprobantes, los avances, las facturas, los pagos y la bitácora están en «Global».' : ''; }
    $('liq-nota').textContent = 'Del ' + fLarga(tg.desde) + ' al ' + fLarga(tg.hasta) + (tg.completo ? '.' : ' — en curso, cifras parciales.') + (tg.parcial ? ' La pauta día a día solo está desde el ' + fLarga(tg.datos_desde) + '.' : '') + (paisCierre ? ' Incluye solo los gastos cargados a ' + paisCierre + '; los gastos «General» van al cierre global.' : '');
    document.querySelectorAll('[data-l]').forEach((el) => { el.dataset.source = fuente; el.dataset.where = 'clave=' + enc(t.clave); el.textContent = fmt(el.dataset.l, t[el.dataset.l]); if (el.dataset.l === 'utilidad_total') el.className = 'v ' + (t.utilidad_total >= 0 ? 'ag-pos' : 'ag-neg'); });
    $('liq-rent').textContent = 'Rentabilidad sobre pauta: ' + fmt('rentabilidad', t.rentabilidad) + ' · ROAS ' + fmt('roas', t.roas) + enLocal(t.utilidad_total);
    // Los cierres guardados antes del reparto en cascada sacaban la empresa de la utilidad completa: el texto dice la regla con la que se calculó cada uno
    const enCascada = Math.abs(Math.round((Math.max((t.utilidad_total || 0) - (t.proveedores || 0) - (t.nomina || 0) - (t.bonos || 0), 0) * (t.pct_emp || 0)) / 100) - (t.empresa || 0)) <= 2;
    $('rep-nota').textContent = (paisCierre ? 'Reparto de lo que deja ' + paisCierre + ': proveedor ' + t.pct_prov + '% de su utilidad · ' : 'Proveedores ' + t.pct_prov + '% de la utilidad de cada país · ') + (enCascada ? 'trabajadores ' + num.format(t.pct_trab) + '% de lo que queda tras proveedores' + (t.bonos ? ' · luego las bonificaciones' : '') + ' · empresa ' + t.pct_emp + '% de lo que queda tras proveedores' + (t.bonos ? ', nómina y bonificaciones' : ' y nómina') + (t.pct_diezmo ? ' · diezmo ' + num.format(t.pct_diezmo) + '% de lo que queda tras la empresa' : '') : 'trabajadores ' + num.format(t.pct_trab) + '%, empresa ' + t.pct_emp + '%' + ' de la utilidad' + (t.pct_diezmo ? ' · diezmo ' + num.format(t.pct_diezmo) + '% de lo que queda tras proveedores y trabajadoras' : '')) + ' · el resto, ' + t.pct_s1 + '/' + t.pct_s2 + ' entre los socios.';
    const rep = $('reparto'); rep.replaceChildren(); rep.dataset.source = fuente;
    const base = Math.max(1, Math.abs(t.utilidad_total));
    const filaRep = (n, sub, valor, col, src, campo, claveR) => {
      const row = document.createElement('div'); row.className = 'row';
      const a = document.createElement('div'); a.textContent = n; const sm = document.createElement('small'); sm.textContent = sub + enLocal(valor); a.appendChild(sm);
      const v = document.createElement('div'); v.className = 'v ' + (valor < 0 ? 'ag-neg' : ''); v.dataset.source = src; v.dataset.field = campo; v.dataset.where = 'clave=' + enc(claveR); v.textContent = cop.format(valor);
      const bar = document.createElement('div'); bar.className = 'bar'; const i = document.createElement('i'); i.style.width = Math.min(100, (Math.abs(valor) / base) * 100) + '%'; i.style.background = col; bar.appendChild(i);
      row.append(a, v, bar); rep.appendChild(row); return a;
    };
    // Lo que de verdad se les paga: la misma comisión neta (ya con descuadres) del comprobante y del cuadre de caja
    {
      const filasProv = paisCierre ? [t] : filasLP.filter((r) => r.periodo === periodoSel);
      const netaProv = filasProv.reduce((x, r) => x + (r.comision ? comisionNeta(r).cop || 0 : 0), 0);
      const descProv = Math.round((t.proveedores || 0) - netaProv);
      filaRep(paisCierre ? 'Proveedor de cuentas de ' + paisCierre : 'Proveedores de cuentas', t.pct_prov + '% utilidad ' + (paisCierre ? 'del país' : 'por país') + (descProv > 0 ? ' · se paga ' + cop.format(netaProv) + ' (descuadre −' + cop.format(descProv) + ')' : ''), t.proveedores, '#60A5FA', fuente, 'proveedores', t.clave);
    }
    const pagos = paisCierre ? [] : L.data.filter((r) => r.nivel === 'trabajador' && r.periodo === periodoSel);
    const dp = (cel, nombre, rol, valor) => {
      if (paisCierre || !(valor > 0)) return;
      // Con adelantos: el desprendible muestra lo que ya recibió y lo que se le paga al cierre
      const e = adlEstado(t.periodo, nombre, rol), bw = rol === 'trabajador' ? bonoSuma(bonoLista(t.periodo).filter((b) => b.rol === 'trabajador' && sinTilde(b.nombre) === sinTilde(nombre))).cop : 0;
      if (e.adel || e.deuda) { const sm = cel.querySelector('small'); if (sm) sm.textContent += adlTxt(t.periodo, nombre, rol); }
      botonDesprendible(cel, { nombre, rol, valor: (e.adel || e.deuda ? Math.max(0, e.neto) : valor) + bw, bruto: valor, bono: bw, adelanto: e.adel + e.deuda, periodo: t.periodo, desde: t.desde, hasta: t.hasta });
    };
    if (pagos.length) pagos.forEach((w) => dp(filaRep(w.nombre, (w.pct === null || w.pct === undefined ? '' : num.format(w.pct) + (enCascada ? '% de lo que queda tras proveedores' : '% de la utilidad')) + (w.fuera ? ' · no trabajó este periodo' : (w.desde ? ' desde el ' + fLarga(w.desde) : '') + (w.hasta ? ' hasta el ' + fLarga(w.hasta) : '') + (w.desde || w.hasta ? ' (' + cop.format(w.base || 0) + ')' : '')), w.pago, '#C084FC', 'liquidacion', 'pago', w.clave), w.nombre, 'trabajador', w.pago));
    else filaRep('Nómina trabajadores', num.format(t.pct_trab) + (enCascada ? '% de lo que queda tras proveedores' : '% de la utilidad'), t.nomina, '#C084FC', fuente, 'nomina', t.clave);
    if (t.bonos) {
      const bl = bonoLista(t.periodo).filter((b) => !paisCierre || b.pais === paisCierre);
      filaRep('Bonificaciones', bl.map((b) => b.nombre + ' ' + (b.moneda !== 'COP' ? fLocal(b.local, b.moneda) + ' ≈ ' : '') + cop.format(b.cop)).join(' · ') + ' · no es gasto: sale del ahorro, el diezmo y los socios', t.bonos, '#FB923C', fuente, 'bonos', t.clave);
    }
    filaRep('Empresa (ahorro e inversión)', t.pct_emp + (enCascada ? '% de lo que queda tras proveedores' + (t.bonos ? ', nómina y bonificaciones' : ' y nómina') : '% utilidad'), t.empresa, '#2DD4BF', fuente, 'empresa', t.clave);
    if (t.pct_diezmo || t.diezmo) filaRep('Diezmo', num.format(t.pct_diezmo || 0) + (enCascada ? '% de lo que queda tras la empresa' : '% después de proveedores y trabajadoras'), t.diezmo || 0, '#F472B6', fuente, 'diezmo', t.clave);
    dp(filaRep('Anthony Guiñan', t.pct_s1 + '% del resto', t.socio1, '#F5B800', fuente, 'socio1', t.clave), 'Anthony Guiñan', 'socio', t.socio1);
    dp(filaRep('Alejandra Acosta', t.pct_s2 + '% del resto', t.socio2, '#F5B800', fuente, 'socio2', t.clave), 'Alejandra Acosta', 'socio', t.socio2);
    // Base: valor fijo que se decide a mano (por ejemplo 500.000). Se guarda en Config!H2 y lo ven igual todos
    {
      const C0 = dash.data('config'), fb = C0.status === 'ok' ? C0.data.find((r) => r.tipo === 'base') : null;
      const vb = fb && fb.valor !== null ? fb.valor : 0;
      const celB = filaRep('Base', 'Valor fijo que tú decides · toca ✎ para cambiarlo', vb, '#94A3B8', 'config', 'valor', 'base');
      const vEl = celB.parentElement.children[1]; vEl.dataset.where = 'parametro=base';
      const pintar = () => {
        vEl.replaceChildren();
        if (baseEditando) {
          const inp = document.createElement('input'); inp.type = 'number'; inp.className = 'ag-in'; inp.min = '0'; inp.step = '1000'; inp.style.width = '130px'; inp.value = baseBorrador !== null ? baseBorrador : vb;
          inp.addEventListener('input', () => { baseBorrador = inp.value; });
          const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = 'Guardar'; ok.style.marginLeft = '6px';
          const no = document.createElement('button'); no.type = 'button'; no.className = 'ag-btn'; no.textContent = 'Cancelar'; no.style.marginLeft = '4px';
          const msg = document.createElement('small'); msg.style.display = 'block';
          no.addEventListener('click', () => { baseEditando = false; baseBorrador = null; pintar(); });
          const guardar = async () => {
            const n = Number(inp.value);
            if (inp.value === '' || !Number.isFinite(n) || n < 0) { msg.textContent = 'Escribe un valor en pesos (0 o más).'; return; }
            ok.disabled = true; no.disabled = true; msg.textContent = 'Guardando…';
            try {
              await escribir('update_values', { range: 'Config!H1:H2', values: [['Base del reparto (COP)'], [Math.round(n)]] }, antesFila('Config!H1', 'Base'));
              baseEditando = false; baseBorrador = null; dash.refresh('config');
              fb ? (fb.valor = Math.round(n)) : null; dibujarContabilidad();
            } catch (e) { msg.textContent = textoError(e); ok.disabled = false; no.disabled = false; }
          };
          ok.addEventListener('click', guardar);
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') guardar(); if (e.key === 'Escape') no.click(); });
          vEl.append(inp, ok, no, msg);
          if (!vEl.dataset.foco) { vEl.dataset.foco = '1'; setTimeout(() => inp.focus(), 0); }
        } else {
          const tx = document.createElement('span'); tx.textContent = cop.format(vb);
          const ed = document.createElement('button'); ed.type = 'button'; ed.className = 'ag-btn'; ed.textContent = '✎'; ed.title = 'Cambiar la base'; ed.style.marginLeft = '8px'; ed.style.padding = '2px 8px';
          ed.addEventListener('click', () => { baseEditando = true; baseBorrador = null; pintar(); });
          vEl.append(tx, ed);
        }
      };
      pintar();
    }
    // Cuadre de caja: solo en «Global» y con el cierre global (no el de un país)
    { const pagosG = L.data.filter((r) => r.nivel === 'trabajador' && r.periodo === periodoSel); dibujarCuadre(enProd ? null : tg, filasLP, ORD, pagosG); if (cqCtx) cqCtx.pagos = pagosG; }

    const filasP = filasLP.filter((r) => r.periodo === periodoSel && (!paisCierre || r.pais === paisCierre));
    tabla($('t-liq-paises'), [['pais', 'País'], ['ventas_n', 'Ventas', 'num'], ['ventas', 'Facturación COP', 'num'], ['pauta_iva', 'Pauta IVA COP', 'num'], ['gastos', 'Gastos COP', 'num'], ['utilidad', 'Utilidad COP', 'num'], ['comision', 'Comisión COP', 'num'], ['moneda', 'Moneda'], ['ventas_local', 'Facturación local', 'num'], ['pauta_local', 'Pauta local', 'num'], ['utilidad_local', 'Utilidad local', 'num'], ['comision_local', 'Comisión local', 'num']], filasP, {
      celda: (td, c, f) => { if (/_local$/.test(c)) { td.textContent = fLocal(f[c], f.moneda); if (c === 'utilidad_local') td.className = 'num ' + (f[c] > 0 ? 'ag-pos' : f[c] < 0 ? 'ag-neg' : ''); return true; } return false; },
    });
    const rc = $('recibos'); rc.replaceChildren();
    // Los comprobantes son del cierre oficial (todos los productos juntos): en las pestañas Arte o Devo no se generan,
    // para que el PDF nunca salga con la utilidad de un solo producto
    if (prodNom) {
      const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = 'Los comprobantes se generan con el cierre completo del país (todos los productos). ';
      const bj = document.createElement('button'); bj.type = 'button'; bj.className = 'ag-btn'; bj.textContent = 'Ir a «Global»'; bj.addEventListener('click', () => window.idealabProducto && window.idealabProducto.elegir('todos'));
      e.appendChild(bj); rc.appendChild(e);
    }
    (prodNom ? [] : filasP).filter((r) => r.ventas_n || r.sobrante_local || r.pauta_iva || r.gastos).forEach((r) => {
      const fl = banderaDe(r.pais);
      const d = document.createElement('div'); d.className = 'ag-recibo';
      d.style.setProperty('--fl1', fl.c[0]); d.style.setProperty('--fl2', fl.c[1]); d.style.setProperty('--fl3', fl.c[2]); d.style.setProperty('--fl-ac', fl.acento);
      const cab = document.createElement('div'); cab.className = 'rc-cab';
      const fr = document.createElement('div'); fr.className = 'rc-flag';
      const svgB = SVG_BANDERA[sinTilde(r.pais)];
      if (svgB) fr.innerHTML = '<svg viewBox="0 0 30 20" width="34" height="23" aria-hidden="true">' + svgB + '</svg>';
      else fl.c.forEach((c) => { const i2 = document.createElement('i'); i2.style.background = c; fr.appendChild(i2); });
      const tt0 = document.createElement('div'); const h = document.createElement('h3'); h.textContent = r.pais; { const nP = nombreProv(r.pais); if (nP) { const sn = document.createElement('span'); sn.className = 'rc-prov-n'; sn.textContent = ' - ' + nP; h.appendChild(sn); } } const per = document.createElement('span'); per.textContent = fLarga(r.desde) + ' – ' + fLarga(r.hasta) + (r.completo ? '' : ' · en curso'); tt0.append(h, per);
      cab.append(fr, tt0); d.appendChild(cab);
      const local = r.moneda && r.moneda !== 'COP';
      const lineaDoble = (lb, vCop, vLoc, campo) => {
        const l = document.createElement('div'); l.className = 'rc-ln';
        const a = document.createElement('span'); a.className = 'rc-lb'; a.textContent = lb;
        const b = document.createElement('span'); b.className = 'rc-v';
        if (local) { const x1 = document.createElement('b'); x1.textContent = vLoc; const x2 = document.createElement('em'); x2.textContent = vCop; b.append(x1, x2); } else { const x1 = document.createElement('b'); x1.textContent = vCop; b.append(x1); }
        if (campo) { b.dataset.source = 'liquidacion_paises'; b.dataset.field = campo; b.dataset.where = 'clave=' + enc(r.clave); }
        l.append(a, b); d.appendChild(l);
      };
      // En la app se ve el cierre completo del país (el PDF para el proveedor sigue mostrando solo lo que le corresponde)
      // Mismo orden que el cierre a mano: ventas exactas del Excel → tasa → gastos del país → pauta con IVA → utilidad → proveedor → utilidad final
      const lineaTxt = (lb, v1, v2) => { const l = document.createElement('div'); l.className = 'rc-ln'; const a = document.createElement('span'); a.className = 'rc-lb'; a.textContent = lb; const b = document.createElement('span'); b.className = 'rc-v'; const x1 = document.createElement('b'); x1.textContent = v1; b.appendChild(x1); if (v2) { const x2 = document.createElement('em'); x2.textContent = v2; b.appendChild(x2); } l.append(a, b); d.appendChild(l); return l; };
      lineaDoble('Ventas del periodo · ' + num.format(r.ventas_n || 0) + (r.ventas_n === 1 ? ' venta' : ' ventas'), cop.format(r.ventas), fLocal(r.ventas_local, r.moneda), 'ventas');
      if (r.sobrante_local) lineaTxt('Incluye sobrante sin registro de venta', fLocal(r.sobrante_local, r.moneda), local && r.tasa ? '≈ ' + cop.format(Math.round(r.sobrante_local * r.tasa)) : '');
      if (local) {
        const lt = lineaTxt('Tasa de cambio', r.tasa ? '1 ' + r.moneda + ' = ' + fTasa(r.tasa) + ' COP' : '—', r.tasa_manual ? 'puesta a mano' + (r.tasa_quien ? ' por ' + r.tasa_quien : '') + ' · automática ' + fTasa(r.tasa_auto) : r.tasa_avances ? 'la más baja de ' + r.tasa_avances + (r.tasa_avances === 1 ? ' avance' : ' avances') + ' del mes · la de la hoja era ' + fTasa(r.tasa_auto) : r.tasa_real ? (r.colchon_tasa ? 'tasa real ' + fTasa(r.tasa_real) + ' − colchón ' + num.format(r.colchon_tasa) + '%' : 'tasa real del ' + fLarga(r.fecha_tasa || '')) : '');
        // Cambiar la tasa de este cierre (queda guardada en la pestaña Tasas_cierre). Un cierre guardado ya no se toca: su tasa quedó fija.
        if (r.guardado) { const fx = document.createElement('small'); fx.className = 'rc-tasa-msg'; fx.textContent = '🔒 Tasa fija del cierre guardado: ya no se cambia.'; d.appendChild(fx); }
        else {
        const ed = document.createElement('div'); ed.className = 'rc-tasa-ed';
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ag-btn'; btn.textContent = '✏️ Cambiar tasa';
        const form = document.createElement('div'); form.className = 'rc-tasa-f'; form.hidden = true;
        const inp = document.createElement('input'); inp.type = 'text'; inp.inputMode = 'decimal'; inp.className = 'ag-in'; inp.placeholder = 'COP por 1 ' + r.moneda; inp.value = r.tasa ? String(r.tasa).replace('.', ',') : '';
        const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = 'Guardar';
        const auto = document.createElement('button'); auto.type = 'button'; auto.className = 'ag-btn'; auto.textContent = 'Usar automática'; auto.hidden = !r.tasa_manual;
        const msg = document.createElement('small'); msg.className = 'rc-tasa-msg';
        const prev = document.createElement('small'); prev.className = 'rc-tasa-msg';
        const aviso = document.createElement('small'); aviso.className = 'rc-tasa-msg'; aviso.textContent = 'Escríbela ya con el colchón descontado: la tasa puesta a mano se usa tal cual y no se le resta el % otra vez.';
        const leer = () => { const n = Number(String(inp.value).trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
        inp.addEventListener('input', () => { const n = leer(); prev.textContent = n ? 'Con ' + fTasa(n) + ': ventas ' + cop.format(Math.round(r.ventas_local * n)) + ' · a pagar ' + fLocal(Math.max(0, Math.round(((r.ventas_local - r.pauta_iva / n - (r.gastos || 0) / n) * r.pct_prov)) / 100), r.moneda) : ''; });
        const guardar = async (tasa) => {
          ok.disabled = auto.disabled = true; msg.textContent = 'Guardando…';
          try { await window.idealabEnviar({ accion: 'tasa_cierre_guardar', periodo: r.periodo, pais: r.pais, moneda: r.moneda, tasa: tasa || 0, quien: (() => { try { return localStorage.getItem('idealab_nombre') || ''; } catch (e) { return ''; } })() }); msg.textContent = tasa ? 'Tasa guardada. Recalculando…' : 'Vuelve a la tasa automática. Recalculando…'; dash.refresh('tasas_cierre'); }
          catch (e) { msg.textContent = 'No se pudo guardar: ' + (e.message || e); ok.disabled = auto.disabled = false; }
        };
        btn.addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) inp.focus(); });
        ok.addEventListener('click', () => { const n = leer(); if (!n) { msg.textContent = 'Escribe una tasa válida, por ejemplo 3,05.'; return; } guardar(n); });
        auto.addEventListener('click', () => guardar(0));
        form.append(inp, ok, auto, aviso, prev, msg); ed.append(btn, form); d.appendChild(ed);
        if (r.tasa_manual) lt.querySelector('.rc-v b').insertAdjacentText('beforeend', ' ✏️');
        }
      }
      lineaDoble('− Gastos del país', cop.format(r.gastos || 0), fLocal(r.gastos_local || 0, r.moneda), 'gastos');
      lineaDoble('− Pauta Meta con IVA', cop.format(r.pauta_iva), fLocal(r.pauta_local, r.moneda), 'pauta_iva');
      lineaDoble('= Utilidad del país', cop.format(r.utilidad), fLocal(r.utilidad_local, r.moneda), 'utilidad');
      d.lastChild.classList.add('rc-fuerte'); d.lastChild.querySelector('.rc-v b').className = r.utilidad >= 0 ? 'ag-pos' : 'ag-neg';
      lineaDoble('− Proveedor (' + num.format(r.pct_prov) + '%)', cop.format(r.comision), fLocal(r.comision_local, r.moneda), 'comision');
      lineaDoble('= Utilidad final del país', cop.format(r.utilidad_final), fLocal(r.utilidad_final_local, r.moneda), 'utilidad_final');
      d.lastChild.classList.add('rc-fuerte'); d.lastChild.querySelector('.rc-v b').className = r.utilidad_final >= 0 ? 'ag-pos' : 'ag-neg';
      // Descuadre: lo que faltó al cruzar cuentas se le descuenta de la comisión (solo se ve aquí, no en su PDF)
      const cn = comisionNeta(r);
      if (cn.desc.n) {
        lineaTxt('− Descuadre (' + cn.desc.n + ')', local ? fLocal(cn.desc.local, r.moneda) : cop.format(cn.desc.cop), cn.falta ? 'supera la comisión por ' + (local ? fLocal(cn.falta, r.moneda) : cop.format(cn.falta)) : 'se descuenta de su comisión');
        d.lastChild.querySelector('.rc-v b').className = 'ag-neg';
      }
      const adP = adlProv(r);
      if (adP.cop) { lineaTxt('− Adelanto ya entregado', local ? fLocal(adP.local, r.moneda) : cop.format(adP.cop), local ? cop.format(adP.cop) : ''); d.lastChild.querySelector('.rc-v b').className = 'ag-neg'; }
      const bn = bonoProv(r.periodo, r.pais);
      if (bn.n) { lineaTxt('+ Bonificación' + (bn.n > 1 ? ' (' + bn.n + ')' : ''), local ? fLocal(bn.local, r.moneda) : cop.format(bn.cop), local ? cop.format(bn.cop) : ''); d.lastChild.querySelector('.rc-v b').className = 'ag-pos'; }
      const pagL = Math.round((cn.local - adP.local + bn.local) * 100) / 100, pagC = Math.round(cn.cop - adP.cop + bn.cop);
      const tot = document.createElement('div'); tot.className = 'rc-tot';
      const tl = document.createElement('span'); tl.textContent = (pagC < 0 ? 'Queda debiendo (se descuenta en el cierre siguiente)' : 'A pagar al proveedor') + (cn.desc.n || adP.cop ? ' (ya con ' + [cn.desc.n ? 'el descuadre' : '', adP.cop ? 'el adelanto' : ''].filter(Boolean).join(' y ') + ')' : '');
      const tv = document.createElement('b'); tv.dataset.source = 'liquidacion_paises'; tv.dataset.field = local ? 'comision_local' : 'comision'; tv.dataset.where = 'clave=' + enc(r.clave); tv.textContent = local ? fLocal(Math.abs(pagL), r.moneda) : cop.format(Math.abs(pagC));
      tot.append(tl, tv);
      if (local) { const te = document.createElement('em'); te.textContent = 'Equivale a ' + cop.format(Math.abs(pagC)); tot.appendChild(te); }
      d.appendChild(tot);
      botonesComprobante(d, r);
      rc.appendChild(d);
    });
    if (!rc.children.length) { const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = 'Ningún país tuvo ventas ni pauta en este periodo.'; rc.appendChild(e); }

    // Gastos del periodo
    if (gPaisesLista.join('|') !== ORD.join('|')) { gPaisesLista = ORD; gSel = gSel.filter((x) => ORD.includes(x)); pintarRepartoGasto(); }
    const G = dash.data('gastos');
    perCont = { desde: tg.desde, hasta: tg.hasta, nombre: etq(tg) };
    const gs0 = G.status === 'ok' ? G.data.filter((g) => g.estado_pago === 'Pagado' && g.fecha >= tg.desde && g.fecha <= tg.hasta && (!paisCierre || g.pais === paisCierre)) : [];
    // Un gasto repartido entre países se ve como una sola factura; tocando el valor se ve cuánto se cargó a cada país
    const gs = [];
    if (paisCierre) gs0.forEach((g) => gs.push({ ...g, filas: [g.fila], partes: null }));
    else {
      const grupos = {};
      gs0.forEach((g) => {
        if (!/^Repartido de/i.test(g.nota || '')) { gs.push({ ...g, filas: [g.fila], partes: null }); return; }
        const k = [g.fecha, g.concepto, g.pagado_por, g.nota].join('|');
        if (!grupos[k]) { grupos[k] = { ...g, clave_g: k, filas: [], partes: [], valor: 0 }; gs.push(grupos[k]); }
        grupos[k].filas.push(g.fila); grupos[k].partes.push({ pais: g.pais, valor: g.valor, estado_pago: g.estado_pago }); grupos[k].valor += g.valor;
        if (g.estado_pago !== 'Pagado') grupos[k].estado_pago = 'Pendiente';
        if (g.fecha_pago && (!grupos[k].fecha_pago || g.fecha_pago > grupos[k].fecha_pago)) grupos[k].fecha_pago = g.fecha_pago;
      });
      gs.forEach((g) => {
        if (!g.partes) return;
        if (g.partes.length === 1) { g.pais = g.partes[0].pais; g.partes = null; return; }
        g.partes.forEach((x) => { const m = String(g.nota).match(new RegExp(x.pais.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+([\\d.,]+)\\s*%')); x.pct = m ? Number(m[1].replace(',', '.')) : g.valor ? Math.round((x.valor / g.valor) * 1000) / 10 : null; });
        g.pais = num.format(g.partes.length) + ' países';
      });
    }
    gs.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.filas[0] - a.filas[0]);
    $('gastos-vacio').hidden = gs.length > 0 || G.status !== 'ok';
    $('g-nota').textContent = 'Facturas y gastos ya pagados de ' + perCont.nombre.replace(/^Mes de/, 'el mes de').replace(/^(\d)/, 'la $1') + (paisCierre ? ' cargados a ' + paisCierre : '') + ': ' + num.format(gs.length) + ' · ' + cop.format(gs.reduce((a, x) => a + x.valor, 0)) + '.';
    tabla($('t-gastos'), [['fecha', 'Fecha'], ['concepto', 'Concepto'], ['pagado_por', 'Pagado por'], ['pais', 'Se carga a'], ['pago', 'Pago'], ['valor', 'Valor', 'num'], ['borrar', '']], gs, {
      key: 'fila',
      celda: (td, c, f) => {
        if (c === 'pago') {
          const b = document.createElement('span'); b.className = 'g-pago ok';
          b.textContent = '✓ Pagado' + (f.fecha_pago ? ' · ' + fCorta(f.fecha_pago) + ' ' + f.fecha_pago.slice(0, 4) : '');
          td.appendChild(b); return true;
        }
        if (c === 'pais' && f.partes) { const sp = document.createElement('span'); sp.className = 'g-multi'; sp.textContent = f.pais; sp.title = f.partes.map((x) => x.pais).join(', '); td.appendChild(sp); return true; }
        if (c === 'valor' && f.partes) {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-x g-val'; b.textContent = (gExp === f.clave_g ? '▾ ' : '▸ ') + cop.format(f.valor);
          b.title = 'Ver cuánto se cargó a cada país';
          b.addEventListener('click', () => { gExp = gExp === f.clave_g ? null : f.clave_g; dibujar(); });
          td.appendChild(b); return true;
        }
        if (c !== 'borrar') return false;
        const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ag-x'; bt.textContent = 'Eliminar';
        bt.addEventListener('click', async () => {
          if (bt.dataset.seguro !== '1') { bt.dataset.seguro = '1'; bt.textContent = f.filas.length > 1 ? '¿Borrar los ' + f.filas.length + ' países? Toca otra vez' : '¿Seguro? Toca otra vez'; bt.style.color = 'var(--ag-bad)'; setTimeout(() => { bt.dataset.seguro = ''; bt.textContent = 'Eliminar'; bt.style.color = ''; }, 4000); return; }
          bt.disabled = true; bt.textContent = 'Eliminando…';
          try { await escribir('batch_clear_values', { ranges: f.filas.map((n) => 'Gastos!A' + n + ':J' + n) }, f.filas.map((n) => antesFila('Gastos!B' + n, f.concepto))); avisar('g-msg', 'Gasto eliminado: ' + f.concepto + ' · ' + cop.format(f.valor) + '.', true); dash.refresh('gastos'); }
          catch (e) { avisar('g-msg', textoError(e), false); bt.disabled = false; bt.textContent = 'Eliminar'; }
        });
        td.appendChild(bt); return true;
      },
      despues: (tr, f, tb) => {
        if (!f.partes || gExp !== f.clave_g) return;
        f.partes.forEach((x) => {
          const r = tb.insertRow(); r.className = 'sub g-sub';
          r.insertCell(); const c2 = r.insertCell(); c2.colSpan = 2; c2.textContent = '↳ ' + x.pais;
          const c3 = r.insertCell(); c3.textContent = x.pct === null ? '—' : num.format(x.pct) + '%';
          r.insertCell();
          const c4 = r.insertCell(); c4.className = 'num'; c4.textContent = cop.format(x.valor);
          r.insertCell();
        });
      },
    });
    if (!$('g-fecha').value) $('g-fecha').value = HOY;
    dibujarFacturas();

    // ---------- Revisión antes de guardar un cierre ----------
    // «bloquea»: el cierre saldría con números incompletos; «revisar»: conviene mirarlo, pero se puede guardar.
    const revisarCierre = (t, paises) => {
      const bloquea = [], revisar = [];
      const J = window.idealabUltimosDatos;
      if (document.body.dataset.copia) bloquea.push('estás viendo ' + document.body.dataset.copia + ': toca «Actualizar datos» para traer lo último');
      if (!J) bloquea.push('aún no llegan los datos del servidor');
      if (J && J.incompleto && J.incompleto.length) bloquea.push('Meta no respondió para ' + J.incompleto.join(', ') + ' (la pauta no está completa)');
      const sinTasa = paises.filter((c) => c.moneda && c.moneda !== 'COP' && (c.ventas_n > 0 || c.ventas_local > 0) && !(c.tasa > 0)).map((c) => c.pais);
      if (sinTasa.length) bloquea.push('falta la tasa de ' + sinTasa.join(', '));
      if ((window.idealabErroresCarga || []).length) bloquea.push('no se pudieron leer: ' + window.idealabErroresCarga.join('; '));
      if (J && J.hojas && t.desde && t.hasta) {
        const fechas = new Set((J.hojas.meta_diario || []).slice(1).map((r) => String(r[0] || '').slice(0, 10)));
        const faltan = [];
        for (let d = t.desde; d <= t.hasta && faltan.length < 16; d = new Date(Date.parse(d + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10)) if (!fechas.has(d)) faltan.push(Number(d.slice(8, 10)));
        if (faltan.length) revisar.push('Meta_diario no tiene el día ' + faltan.join(', ') + ' (si ese día no hubo pauta, está bien)');
      }
      const ca = J && J.calidad;
      if (ca && ca.posibles_dobles && ca.posibles_dobles.some((x) => x.fecha >= t.desde && x.fecha <= t.hasta)) revisar.push('hay posibles ventas registradas en ClicChat y en ZapData a la vez en este periodo');
      if (ca && ca.ilegibles && Object.keys(ca.ilegibles).length) revisar.push('hay filas de ventas sin fecha válida que no se cuentan (' + Object.keys(ca.ilegibles).map((h) => ca.ilegibles[h] + ' en ' + h).join(', ') + ')');
      if (J && J.cuadre && !J.cuadre.ok && J.cuadre.dia >= t.desde && J.cuadre.dia <= t.hasta) revisar.push('el cuadre del ' + J.cuadre.dia + ' encontró diferencias (mira Configuración → Revisión de los datos)');
      return { bloquea, revisar };
    };

    // ---------- Guardar el cierre (lo deja fijo: ya no cambia con porcentajes, tasas o datos nuevos) ----------
    const lg = $('liq-guardar'); lg.replaceChildren();
    const txtG = document.createElement('span');
    // Periodo que se guarda y se paga: la quincena hasta nov 2026; desde dic 2026, el mes completo (se cierra el día 1 del mes siguiente)
    const esCierre = tg.tipo === 'Quincena' || !!tg.mensual, nomCierre = tg.mensual ? 'Este mes' : 'Esta quincena';
    if (!esCierre) txtG.textContent = 'Mes anterior a diciembre de 2026: se muestra como la suma de sus dos quincenas; lo que se guardó y se pagó son las quincenas.';
    else if (tg.guardado) { txtG.innerHTML = ''; const okS = document.createElement('span'); okS.className = 'ok'; okS.textContent = '🔒 Cierre guardado y bloqueado'; txtG.append(okS, document.createTextNode(' · ' + (tg.registrado || '') + '. Así quedó y ya no cambia aunque cambien los porcentajes, las tasas o los datos.')); }
    else if (tg.completo) txtG.textContent = nomCierre + ' ya terminó. Revísalo (tasas, gastos, porcentajes) y guárdalo para dejarlo fijo.';
    else txtG.textContent = (tg.mensual ? 'Mes en curso' : 'Quincena en curso') + ': usa los porcentajes actuales de Configuración. ' + (tg.mensual ? 'El día 1 del mes siguiente revísalo y guárdalo.' : 'Cuando termine, revísala y guárdala.');
    lg.appendChild(txtG);
    { const cz = window.idealabColchonTasa ? window.idealabColchonTasa() : 0; const sc = document.createElement('small'); sc.className = 'liq-colchon'; sc.textContent = ' Tasas: ' + (cz > 0 ? 'con colchón de ' + String(cz).replace('.', ',') + ' %' : 'reales, sin colchón') + ' (fila «Colchón tasa» de Config). Una tasa puesta a mano ya va con el colchón y se usa tal cual.'; lg.appendChild(sc); }
    // Un cierre guardado queda bloqueado (consultar quincenas pasadas nunca cambia sus montos) y solo se guarda desde «Global» → Global (todos los países).
    const esJuntosGlobal = prodEf === 'todos' && !paisCierre;
    if (esCierre && tg.completo && !tg.guardado && !esJuntosGlobal) {
      const avG = document.createElement('small'); avG.textContent = ' Para guardar el cierre ve a la pestaña «Global» y «Global (todos los países)».'; lg.appendChild(avG);
    }
    if (esCierre && tg.completo && !tg.guardado && esJuntosGlobal) {
      const bG = document.createElement('button'); bG.type = 'button'; bG.className = 'ag-btn pri'; bG.textContent = 'Guardar este cierre';
      const msgG = document.createElement('small');
      bG.addEventListener('click', async () => {
        if ((window.idealabProducto ? window.idealabProducto.efectivo() : 'todos') !== 'todos' || paisCierre) { msgG.textContent = 'El cierre solo se guarda desde «Global» → Global (todos los países).'; return; }
        const rev = revisarCierre(tg.calculado || tg, filasLP.filter((r) => r.periodo === tg.periodo).map((r) => r.calculado || r));
        if (rev.bloquea.length) { msgG.textContent = '⛔ Aún no se puede guardar: ' + rev.bloquea.join(' · ') + '.'; return; }
        if (bG.dataset.seguro !== '1') { bG.dataset.seguro = '1'; bG.textContent = '¿Guardar y bloquear este cierre? Toca otra vez'; msgG.textContent = rev.revisar.length ? '⚠ Antes de guardar revisa: ' + rev.revisar.join(' · ') + '.' : '✓ Datos completos y al día' + (window.idealabUltimosDatos && window.idealabUltimosDatos.sello ? ' (#' + window.idealabUltimosDatos.sello + ')' : '') + '.'; setTimeout(() => { bG.dataset.seguro = ''; bG.textContent = 'Guardar este cierre'; }, rev.revisar.length ? 20000 : 6000); return; }
        bG.disabled = true; msgG.textContent = 'Guardando…';
        const base = tg.calculado || tg;
        const paisesG = filasLP.filter((r) => r.periodo === tg.periodo).map((r) => { const c = r.calculado || r; return { pais: c.pais, moneda: c.moneda, tasa: c.tasa, ventas_n: c.ventas_n, ventas_local: c.ventas_local, ventas: c.ventas, gastos: c.gastos, pauta_iva: c.pauta_iva, utilidad: c.utilidad, pct_prov: c.pct_prov, comision: c.comision, comision_local: c.comision_local, utilidad_final: c.utilidad_final, gastos_local: c.gastos_local, pauta_local: c.pauta_local, utilidad_local: c.utilidad_local, utilidad_final_local: c.utilidad_final_local }; });
        const quien = (() => { try { return localStorage.getItem('idealab_nombre') || ''; } catch (e) { return ''; } })();
        try { await window.idealabEnviar({ accion: 'cierre_guardar', quien, global: { id: base.periodo, tipo: base.tipo, desde: base.desde, hasta: base.hasta, ventas: base.ventas, pauta_iva: base.pauta_iva, utilidad_paises: base.utilidad_paises, gastos: base.gastos, detalle_gastos: base.detalle_gastos, utilidad_total: base.utilidad_total, proveedores: base.proveedores, pct_trab: base.pct_trab, nomina: base.nomina, pct_emp: base.pct_emp, empresa: base.empresa, socio1: base.socio1, socio2: base.socio2, rentabilidad: base.rentabilidad, roas: base.roas, ventas_n: base.ventas_n }, paises: paisesG });
          msgG.textContent = 'Cierre guardado. Recargando…'; dash.refresh('cierres'); }
        catch (e) { msgG.textContent = 'No se pudo guardar: ' + (e.message || e); bG.disabled = false; }
      });
      lg.append(bG, msgG);
    }

    // ---------- Bitácora ----------
    const D0 = dash.data('diario'), dia = D0.status === 'ok' ? D0.data.filter((r) => r.nivel === (paisCierre ? 'pais' : 'total') && (!paisCierre || r.id === paisCierre)) : [];
    const G0 = dash.data('gastos'), F0 = dash.data('facturas_cont');
    const gastoDia = {};
    [...(G0.status === 'ok' ? G0.data : []), ...(F0.status === 'ok' ? F0.data.map((f) => ({ fecha: f.creada, valor: f.valor, pais: 'General' })) : [])].forEach((g) => { if (!g.fecha || (paisCierre && g.pais !== paisCierre)) return; gastoDia[g.fecha] = (gastoDia[g.fecha] || 0) + (g.valor || 0); });
    const porDia = {}; dia.forEach((r) => { porDia[r.fecha] = r; });
    const mesAct = HOY.slice(0, 7), dHoy = Number(HOY.slice(8, 10));
    const mesAnt = (() => { const y = Number(mesAct.slice(0, 4)), m = Number(mesAct.slice(5, 7)); return m === 1 ? (y - 1) + '-12' : y + '-' + String(m - 1).padStart(2, '0'); })();
    const finMes = (ym) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
    const serie = (ym, hasta) => { let v = 0, c = 0, u = 0, n = 0, g = 0; const out = []; for (let d = 1; d <= hasta; d++) { const f = ym + '-' + String(d).padStart(2, '0'); const r = porDia[f] || {}; v += r.ventas_cop || 0; c += (r.gasto_iva || 0) + (gastoDia[f] || 0); g += r.gasto || 0; n += r.ventas_n || 0; u = v - c; out.push({ d, f, ventas: v, costos: c, utilidad: u, ventas_n: n, gasto: g }); } return out; };
    const sAct = serie(mesAct, dHoy), sAnt = serie(mesAnt, finMes(mesAnt));
    const aHoy = sAct[sAct.length - 1] || { ventas: 0, costos: 0, utilidad: 0, ventas_n: 0, gasto: 0 };
    const antMismo = sAnt[Math.min(dHoy, sAnt.length) - 1] || { ventas: 0, costos: 0, utilidad: 0, ventas_n: 0, gasto: 0 };
    const antFull = sAnt[sAnt.length - 1] || antMismo;
    const nomMes = (ym) => MESES_L[Number(ym.slice(5, 7)) - 1];
    $('bit-tit').textContent = nomMes(mesAct).charAt(0).toUpperCase() + nomMes(mesAct).slice(1) + ' (1 al ' + dHoy + ') frente a ' + nomMes(mesAnt) + ' al mismo día' + (paisCierre ? ' · ' + paisCierre : '');
    const bk = $('bit-kpis'); bk.replaceChildren();
    const roasDe = (x) => (x.gasto > 0 ? x.ventas / (x.gasto * window.IDEALAB_REGLAS.IVA) : null);
    [['Ventas', 'ventas', cop], ['Pauta + gastos', 'costos', cop, true], ['Utilidad', 'utilidad', cop], ['N.º de ventas', 'ventas_n', num], ['ROAS', 'roas', null]].forEach(([lb, k, fmt_, alReves]) => {
      const a = k === 'roas' ? roasDe(aHoy) : aHoy[k], b = k === 'roas' ? roasDe(antMismo) : antMismo[k], full = k === 'roas' ? roasDe(antFull) : antFull[k];
      const fx = (v) => (v === null || v === undefined ? '—' : fmt_ ? fmt_.format(Math.round(v)) : dec.format(v));
      const c = document.createElement('div'); c.className = 'bit-k';
      const l1 = document.createElement('span'); l1.className = 'lb'; l1.textContent = lb;
      const v1 = document.createElement('span'); v1.className = 'v'; v1.textContent = fx(a);
      const s1 = document.createElement('span'); s1.className = 's';
      if (b) { const pc = ((a - b) / Math.abs(b)) * 100; const sp = document.createElement('span'); const bueno = alReves ? pc <= 0 : pc >= 0; sp.className = bueno ? 'up' : 'dn'; sp.textContent = (pc >= 0 ? '▲ ' : '▼ ') + num.format(Math.abs(Math.round(pc))) + '%'; s1.append(sp, document.createTextNode(' vs ' + fx(b) + ' en ' + nomMes(mesAnt) + ' al día ' + Math.min(dHoy, sAnt.length))); }
      else s1.textContent = 'Sin datos de ' + nomMes(mesAnt) + ' al mismo día';
      const s2 = document.createElement('span'); s2.className = 's'; s2.style.display = 'block'; s2.textContent = nomMes(mesAnt).charAt(0).toUpperCase() + nomMes(mesAnt).slice(1) + ' completo: ' + fx(full);
      c.append(l1, v1, s1, s2); bk.appendChild(c);
    });
    // Línea acumulada: mes actual vs mes anterior, por día del mes
    const ba = $('bit-acum'); ba.replaceChildren();
    document.querySelectorAll('#bit-met [data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === bitMet)));
    const COLA = '#F5B800', COLB = tc('rgba(148,163,184,.85)');
    $('bit-leg').innerHTML = '<span><i style="background:' + COLA + '"></i>' + nomMes(mesAct) + ' (en curso)</span><span><i style="background:' + COLB + '"></i>' + nomMes(mesAnt) + '</span>';
    $('bit-acum-nota').textContent = (bitMet === 'utilidad' ? 'Ventas − pauta con IVA − gastos' : bitMet === 'ventas' ? 'Ventas en pesos' : 'Pauta con IVA + gastos') + ', sumando desde el día 1 de cada mes. Así ves si este mes va por encima o por debajo del anterior.';
    if (sAnt.length || sAct.length) {
      const W = Math.max(ba.clientWidth, 300), H = 240, m = { t: 14, r: 60, b: 28, l: 64 };
      const x = d3.scaleLinear([1, 31], [m.l, W - m.r]);
      const vals = [...sAct, ...sAnt].map((r) => r[bitMet]);
      const y = d3.scaleLinear([Math.min(0, d3.min(vals) || 0), Math.max(1, d3.max(vals) || 1)], [H - m.b, m.t]).nice();
      const svg = d3.select(ba).append('svg').attr('width', '100%').attr('viewBox', [0, 0, W, H]);
      svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', tc('rgba(255,255,255,.06)'));
      svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => '$' + corto.format(v)).tickSize(0).tickPadding(8)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').remove());
      svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues([1, 5, 10, 15, 20, 25, 31]).tickFormat((d) => 'día ' + d).tickSize(0).tickPadding(10)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').attr('stroke', tc('rgba(255,255,255,.12)')));
      if (y.domain()[0] < 0) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', tc('rgba(255,255,255,.25)'));
      svg.append('line').attr('x1', x(15.5)).attr('x2', x(15.5)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', tc('rgba(255,255,255,.12)')).attr('stroke-dasharray', '3 4');
      const ln = d3.line().x((r) => x(r.d)).y((r) => y(r[bitMet]));
      svg.append('path').datum(sAnt).attr('d', ln).attr('fill', 'none').attr('stroke', COLB).attr('stroke-width', 2).attr('stroke-dasharray', '5 4');
      svg.append('path').datum(sAct).attr('d', ln).attr('fill', 'none').attr('stroke', COLA).attr('stroke-width', 3);
      const fin = (s, col, nombre) => { const r = s[s.length - 1]; if (!r) return; svg.append('circle').attr('cx', x(r.d)).attr('cy', y(r[bitMet])).attr('r', 4).attr('fill', col); svg.append('text').attr('x', x(r.d) + 6).attr('y', y(r[bitMet]) + 4).attr('font-size', 11).attr('fill', col).text('$' + corto.format(r[bitMet])); };
      fin(sAnt, COLB); fin(sAct, COLA);
      svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
        .on('mousemove', (ev) => { const [mx, my] = d3.pointer(ev, ba); const d = Math.max(1, Math.min(31, Math.round(x.invert(d3.pointer(ev)[0])))); const a = sAct[d - 1], b = sAnt[d - 1]; mostrarTip(ba, mx, my, [['Día ' + d, 'd'], [nomMes(mesAct) + ': ' + (a ? cop.format(a[bitMet]) : '—'), '', COLA], [nomMes(mesAnt) + ': ' + (b ? cop.format(b[bitMet]) : '—'), '', COLB], ...(a && b ? [['Diferencia: ' + cop.format(a[bitMet] - b[bitMet]), 'd']] : [])]); })
        .on('mouseleave', ocultarTip);
    }

    // Barras por periodo de cierre: quincenas hasta nov 2026 y meses desde dic 2026 (desde el primer cierre guardado), con su valor encima
    const hc = $('hist-chart');
    const C = dash.data('cierres');
    const ci = C.status === 'ok' ? C.data.filter((c) => /-(Q[12]|M)$/.test(c.id)) : [];
    const primera = ci.length ? ci.map((c) => c.id).sort()[0] : null;
    let quinc = tots.filter((x) => (x.tipo === 'Quincena' || x.mensual) && (!primera || x.periodo >= primera));
    if (!primera) quinc = quinc.slice(-4);
    const hist = paisCierre ? quinc.map((x) => filasLP.find((r) => r.periodo === x.periodo && r.pais === paisCierre) || { ...vacia(paisCierre), periodo: x.periodo, tipo: x.tipo, mensual: x.mensual, completo: x.completo }) : quinc;
    hc.replaceChildren();
    hc.dataset.source = paisCierre ? 'liquidacion_paises' : 'liquidacion';
    if (hist.length) {
      const W = Math.max(hc.clientWidth, 300), H = 270, m = { t: 26, r: 10, b: 40, l: 60 };
      const SER = [['ventas', '#F5B800'], ['costos', '#60A5FA'], ['util', '#2DD4BF']];
      const datos = hist.map((h) => ({ ...h, costos: (h.pauta_iva || 0) + (h.gastos || 0), util: paisCierre ? h.utilidad : h.utilidad_total }));
      const x0 = d3.scaleBand(datos.map((h) => h.periodo), [m.l, W - m.r]).padding(0.25);
      const x1 = d3.scaleBand(SER.map((z) => z[0]), [0, x0.bandwidth()]).padding(0.12);
      const lo = Math.min(0, d3.min(datos, (h) => h.util)), hi = Math.max(1, d3.max(datos, (h) => Math.max(h.ventas, h.costos, h.util)));
      const y = d3.scaleLinear([lo, hi], [H - m.b, m.t]).nice();
      const svg = d3.select(hc).append('svg').attr('width', '100%').attr('viewBox', [0, 0, W, H]);
      svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', tc('rgba(255,255,255,.06)'));
      svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => '$' + corto.format(v)).tickSize(0).tickPadding(8)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').remove());
      const etqQ = (k) => (k.endsWith('-M') ? 'Mes ' + MESES[Number(k.slice(5, 7)) - 1] + ' ' + k.slice(2, 4) : (k.endsWith('Q1') ? '1–15 ' : '16–fin ') + MESES[Number(k.slice(5, 7)) - 1]);
      svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x0).tickFormat(etqQ).tickSize(0).tickPadding(10)).attr('font-size', null).attr('font-family', null).call((g) => g.select('.domain').attr('stroke', tc('rgba(255,255,255,.12)')));
      svg.append('g').selectAll('text').data(datos).join('text').attr('x', (h) => x0(h.periodo) + x0.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').attr('font-size', 10.5).attr('fill', tc('rgba(255,255,255,.5)')).text((h) => (h.guardado ? '✓ guardado' : h.completo ? 'sin guardar' : 'en curso'));
      const grp = svg.append('g').selectAll('g').data(datos).join('g').attr('transform', (h) => `translate(${x0(h.periodo)},0)`);
      const bw = Math.min(34, x1.bandwidth());
      grp.selectAll('rect').data((h) => SER.map(([k, col]) => ({ h, k, col, v: h[k] || 0 }))).join('rect')
        .attr('x', (d) => x1(d.k) + (x1.bandwidth() - bw) / 2).attr('width', bw).attr('y', (d) => y(Math.max(0, d.v))).attr('height', (d) => Math.max(1, Math.abs(y(d.v) - y(0)))).attr('rx', 4)
        .attr('fill', (d) => (d.k === 'util' && d.v < 0 ? '#FB7185' : d.col)).attr('fill-opacity', (d) => (d.h.completo ? 1 : 0.45))
        .on('mousemove', (ev, d) => { const [mx, my] = d3.pointer(ev, hc); mostrarTip(hc, mx, my, [[etq(d.h) + (paisCierre ? ' · ' + paisCierre : ''), 'd'], ['Ventas ' + cop.format(d.h.ventas), '', '#F5B800'], ['Pauta + gastos ' + cop.format(d.h.costos), '', '#60A5FA'], ['Utilidad ' + cop.format(d.h.util), '', '#2DD4BF'], ...(paisCierre ? [] : [['Cada socio ' + cop.format(d.h.socio1), 'd']])]); })
        .on('mouseleave', ocultarTip);
      grp.selectAll('text.vl').data((h) => SER.map(([k]) => ({ h, k, v: h[k] || 0 }))).join('text').attr('class', 'vl')
        .attr('x', (d) => x1(d.k) + x1.bandwidth() / 2).attr('y', (d) => y(Math.max(0, d.v)) - 5).attr('text-anchor', 'middle').attr('font-size', 10.5).attr('font-weight', 600).attr('fill', tc('rgba(255,255,255,.85)')).text((d) => corto.format(d.v));
    }
    // Tabla de cierres guardados (quincenas hasta nov 2026 y meses desde dic 2026; lo que realmente se pagó)
    $('cierres-vacio').hidden = ci.length > 0 || C.status !== 'ok';
    const nomQ = (id) => { const n = nombrePeriodo(id); return n.charAt(0).toUpperCase() + n.slice(1); };
    tabla($('t-cierres'), [['id', 'Cierre'], ['ventas', 'Ventas', 'num'], ['pauta_iva', 'Pauta IVA', 'num'], ['gastos', 'Gastos', 'num'], ['utilidad_total', 'Utilidad', 'num'], ['proveedores', 'Proveedores', 'num'], ['nomina', 'Nómina', 'num'], ['bonos', 'Bonificaciones', 'num'], ['empresa', 'Empresa', 'num'], ['diezmo', 'Diezmo', 'num'], ['socio1', 'Anthony', 'num'], ['socio2', 'Alejandra', 'num'], ['pcts', '% usados']], [...ci].sort((a, b) => b.id.localeCompare(a.id)), {
      key: 'id',
      celda: (td, c, f) => { if (c === 'id') { td.textContent = nomQ(f.id); return true; } if (c === 'pcts') { td.textContent = 'Nómina ' + num.format(f.pct_trab || 0) + '% · Empresa ' + num.format(f.pct_emp || 0) + '%' + (f.pct_diezmo ? ' · Diezmo ' + num.format(f.pct_diezmo) + '%' : ''); td.style.whiteSpace = 'nowrap'; return true; } return false; },
    });

    // ---------- Avances de proveedores ----------
    dibujarAvances(tots, filasLP, etq);
    dibujarAdelantos(tots, etq, periodoSel);
    dibujarBonos(tots, etq, periodoSel);
    dibujarMeta(tots);
  }

  function dibujarConfig() {
    const C = dash.data('config');
    if (C.status !== 'ok') return;
    tabla($('t-config'), [['nombre', 'Parámetro'], ['valor', 'Porcentaje', 'num'], ['nota', 'Cómo se aplica']], C.data.filter((r) => r.tipo === 'porcentaje'), { key: 'parametro', celda: (td, c, f) => { if (c === 'valor') { td.textContent = f.valor === null ? '—' : num.format(f.valor) + '%'; return true; } return false; } });
    tabla($('t-equipo'), [['nombre', 'Persona'], ['rol', 'Rol'], ['acceso', 'Usuario en la app'], ['acc', '']], C.data.filter((r) => r.tipo === 'equipo'), {
      key: 'parametro',
      celda: (td, c, f) => {
        if (c === 'acceso') { const sp = document.createElement('span'); const ok = f.usuario_cr && f.huella_cr; sp.className = 'ag-pill ' + (ok ? 'r-Escalar' : 'r-Sin'); sp.textContent = ok ? 'Usuario: ' + f.usuario_cr : 'Sin usuario propio'; td.appendChild(sp); if (f.apodo) { const ap = document.createElement('div'); ap.className = 'f-nota'; ap.textContent = 'Saludo: Hola, ' + f.apodo; td.appendChild(ap); } return true; }
        if (c !== 'acc') return false;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-x'; b.textContent = eqEdicion === f.fila ? 'Cerrar' : f.usuario_cr ? 'Cambiar' : 'Crear usuario';
        b.addEventListener('click', () => { eqEdicion = eqEdicion === f.fila ? null : f.fila; dibujar(); }); td.appendChild(b); return true;
      },
      despues: (tr, f, tb) => {
        if (eqEdicion !== f.fila) return;
        const r = tb.insertRow(); r.className = 'sub'; const td = r.insertCell(); td.colSpan = 4;
        const fm = document.createElement('div'); fm.className = 'f-pago';
        const mk = (lb, tipo, val, ph) => { const l = document.createElement('label'); l.textContent = lb; const i = document.createElement('input'); i.className = 'ag-in'; i.type = tipo; i.value = val || ''; i.placeholder = ph || ''; i.autocomplete = 'off'; i.spellcheck = false; l.appendChild(i); fm.appendChild(l); return i; };
        const iu = mk('Usuario', 'text', f.usuario_cr || sinTilde(f.nombre).split(/\s+/)[0], 'ej. anthony');
        const ic = mk('Clave' + (f.huella_cr ? ' (vacía = no cambiarla)' : ''), 'text', '', 'mínimo 6 caracteres');
        const ia = mk('Apodo para el saludo', 'text', f.apodo || sugerirApodo(f.nombre), 'ej. Thony');
        const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = 'Guardar';
        ok.addEventListener('click', async () => {
          const u = iu.value.trim().toLowerCase(), cl = ic.value, apo = ia.value.trim();
          if (u && !/^[a-z0-9._-]{3,30}$/.test(u)) { avisar('eq-msg', 'El usuario debe tener de 3 a 30 letras o números, sin espacios ni tildes.', false); return; }
          if (cl && cl.length < 6) { avisar('eq-msg', 'La clave debe tener al menos 6 caracteres.', false); return; }
          if (u && !cl && !f.huella_cr) { avisar('eq-msg', 'Ponle una clave.', false); return; }
          const ocupadoPor = C.data.find((x) => (x.tipo === 'equipo' || x.tipo === 'trabajador') && x.fila !== f.fila && (x.usuario_cr || '').toLowerCase() === u && u);
          if (ocupadoPor) { avisar('eq-msg', 'Ese usuario ya lo tiene ' + ocupadoPor.nombre + '.', false); return; }
          ok.disabled = true; ok.textContent = 'Guardando…';
          try {
            const huella = !u ? '' : cl ? await huellaClave(cl) : f.huella_cr;
            await escribir('update_values', { range: 'Config!D' + f.fila + ':F' + f.fila, values: [[u, huella, apo]] }, antesFila('Config!A' + f.fila, f.nombre));
            avisar('eq-msg', f.nombre + (u ? ' entra con el usuario «' + u + '»' + (cl ? ' y la clave que pusiste' : '') + '; el saludo dirá «Hola, ' + (apo || f.nombre.split(' ')[0]) + '».' : ': sin usuario propio (sigue entrando con la clave de siempre).'), true);
            eqEdicion = null; dash.refresh('config');
          } catch (e) { avisar('eq-msg', textoError(e), false); ok.disabled = false; ok.textContent = 'Guardar'; }
        });
        fm.appendChild(ok); td.appendChild(fm);
      },
    });
    const trabs = C.data.filter((r) => r.tipo === 'trabajador');
    const suma = trabs.reduce((x, r) => x + (r.valor || 0), 0);
    $('trab-vacio').hidden = trabs.length > 0;
    $('trab-nota').textContent = trabs.length ? 'Nómina total: ' + num.format(suma) + '% de lo que queda tras pagar a los proveedores (suma de los % de cada trabajador).' : 'Cada trabajador cobra su % de lo que queda tras pagar a los proveedores. La nómina total es la suma de esos %.';
    tabla($('t-trab'), [['nombre', 'Trabajador'], ['valor', '% de pago', 'num'], ['desde', 'Empezó'], ['hasta', 'Salida'], ['nota', 'Nota'], ['creativos', 'Acceso a Creativos'], ['acciones', '']], trabs, {
      key: 'parametro',
      celda: (td, c, f) => {
        if (c === 'valor') { td.textContent = f.valor === null ? '—' : num.format(f.valor) + '%' + (f.valor === 0 ? ' · no cobra' : ''); return true; }
        if (c === 'desde' || c === 'hasta') { td.textContent = f[c] ? fLarga(f[c]) + ' ' + f[c].slice(0, 4) : '—'; return true; }
        if (c === 'creativos') { const sp = document.createElement('span'); const ok = f.usuario_cr && f.huella_cr; sp.className = 'ag-pill ' + (ok ? 'r-Escalar' : 'r-Sin'); sp.textContent = ok ? 'Usuario: ' + f.usuario_cr : f.usuario_cr ? 'Falta la clave' : 'Sin acceso'; td.appendChild(sp); if (f.apodo) { const ap = document.createElement('div'); ap.className = 'f-nota'; ap.textContent = 'Saludo: Hola, ' + f.apodo; td.appendChild(ap); } return true; }
        if (c !== 'acciones') return false;
        const ed = document.createElement('button'); ed.type = 'button'; ed.className = 'ag-x'; ed.textContent = 'Editar'; ed.style.marginRight = '12px';
        ed.addEventListener('click', () => { trabEdicion = f; $('w-nombre').value = f.nombre; $('w-pct').value = f.valor ?? ''; $('w-desde').value = f.desde || ''; $('w-hasta').value = f.hasta || ''; $('w-nota').value = f.nota || ''; $('w-usuario').value = f.usuario_cr || ''; $('w-clave').value = ''; $('w-apodo').value = f.apodo || ''; $('w-apodo').dataset.auto = ''; $('w-clave-op').textContent = f.huella_cr ? '(déjala vacía para no cambiarla)' : '(opcional)'; $('w-guardar').textContent = 'Guardar cambios'; $('w-cancelar').hidden = false; });
        const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ag-x'; bt.textContent = 'Eliminar';
        bt.addEventListener('click', async () => {
          if (bt.dataset.seguro !== '1') { bt.dataset.seguro = '1'; bt.textContent = '¿Seguro? Toca otra vez'; bt.style.color = 'var(--ag-bad)'; setTimeout(() => { bt.dataset.seguro = ''; bt.textContent = 'Eliminar'; bt.style.color = ''; }, 4000); return; }
          bt.disabled = true;
          try { await escribir('batch_clear_values', { ranges: ['Config!A' + f.fila + ':H' + f.fila] }, antesFila('Config!A' + f.fila, f.nombre)); avisar('w-msg', f.nombre + ' eliminado.', true); dash.refresh('config'); }
          catch (e) { avisar('w-msg', textoError(e), false); bt.disabled = false; }
        });
        td.append(ed, bt); return true;
      },
    });
    // Proveedores de cuentas: país, % y nombre (el nombre sale en las tarjetas y en el comprobante)
    {
      const fP = C.data.find((r) => r.tipo === 'porcentaje' && /proveedor/i.test(r.parametro)); const pctP = fP && fP.valor !== null ? fP.valor : null;
      const guardados = C.data.filter((r) => r.tipo === 'proveedor');
      const PA = dash.data('paises'); const enDatos = PA.status === 'ok' ? PA.data.map((x) => x.pais) : [];
      const FIJOS = ['Chile', 'México', 'Argentina', 'Venezuela', 'Colombia'];
      const vistos = new Set(); const lista = [];
      [...FIJOS, ...enDatos, ...guardados.map((g) => g.rol)].forEach((p) => { const k = sinTilde(p); if (p && !vistos.has(k)) { vistos.add(k); lista.push(p); } });
      const filasP = lista.map((p) => ({ pais: p, pct: pctP, nombre: nombreProv(p) }));
      tabla($('t-prov'), [['pais', 'País'], ['pct', '% de la utilidad del país', 'num'], ['nombre', 'Proveedor'], ['acc', '']], filasP, {
        key: 'pais',
        celda: (td, c, f) => {
          if (c === 'pct') { td.textContent = f.pct === null ? '—' : num.format(f.pct) + '%'; return true; }
          if (c === 'nombre') { td.textContent = f.nombre || 'Sin nombre'; if (!f.nombre) td.style.opacity = '.55'; return true; }
          if (c !== 'acc') return false;
          const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-x'; b.textContent = provEdicion === f.pais ? 'Cerrar' : f.nombre ? 'Editar' : 'Poner nombre';
          b.addEventListener('click', () => { provEdicion = provEdicion === f.pais ? null : f.pais; dibujar(); }); td.appendChild(b); return true;
        },
        despues: (tr, f, tb) => {
          if (provEdicion !== f.pais) return;
          const r = tb.insertRow(); r.className = 'sub'; const td = r.insertCell(); td.colSpan = 4;
          const fm = document.createElement('div'); fm.className = 'f-pago';
          const l = document.createElement('label'); l.textContent = 'Nombre del proveedor de ' + f.pais;
          const i = document.createElement('input'); i.className = 'ag-in'; i.value = f.nombre || ''; i.placeholder = 'ej. Daniela Osorio'; i.autocomplete = 'off'; l.appendChild(i); fm.appendChild(l);
          const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = 'Guardar';
          ok.addEventListener('click', async () => {
            const nom = i.value.trim(); ok.disabled = true; ok.textContent = 'Guardando…';
            try {
              const C2 = dash.data('config'); const filasC = C2.status === 'ok' ? C2.data.filter((c) => c.tipo === 'proveedor') : [];
              const ya = filasC.find((c) => sinTilde(c.rol) === sinTilde(f.pais));
              if (!ya && !nom) { provEdicion = null; dibujar(); return; }
              const fila = ya ? ya.fila : Math.max(1, ...filasC.map((c) => c.fila)) + 1;
              // Los títulos J1:K1 solo hace falta escribirlos la primera vez (si ya hay proveedores, ya están): una llamada menos al servidor
              if (!filasC.length) await escribir('update_values', { range: 'Config!J1:K1', values: [['Proveedor (país)', 'Nombre del proveedor']] });
              await escribir('update_values', { range: 'Config!J' + fila + ':K' + fila, values: [[nom ? f.pais : '', nom]] }, ya ? antesFila('Config!J' + fila, ya.rol) : vacia('Config!J' + fila));
              avisar('prov-msg', nom ? f.pais + ': sus tarjetas y su comprobante saldrán a nombre de ' + nom + '.' : f.pais + ': nombre borrado.', true);
              provEdicion = null;
              // El nombre solo se muestra (tarjetas, comprobante, cuadre): no mueve cifras. Se pone en memoria igual a como lo
              // leería la hoja, en vez de volver a traer todos los datos del servidor (casi un minuto).
              const puesto = dash.parchar('config', (rows) => {
                const otras = rows.filter((c) => !(c.tipo === 'proveedor' && c.fila === fila));
                if (!nom) return otras;
                const nueva = { tipo: 'proveedor', parametro: 'prov:' + f.pais, nombre: nom, valor: null, rol: f.pais, correo: '', nota: 'Config!J' + fila, fila, usuario_cr: '', huella_cr: '', apodo: '' };
                const i = otras.findIndex((c) => c.tipo === 'proveedor' && c.fila > fila), j = i >= 0 ? i : (() => { let k = -1; otras.forEach((c, n) => { if (c.tipo === 'proveedor') k = n; }); return k >= 0 ? k + 1 : otras.findIndex((c) => c.tipo === 'cuadre' || c.tipo === 'adelanto' || c.tipo === 'base'); })();
                otras.splice(j >= 0 ? j : otras.length, 0, nueva); return otras;
              });
              if (!puesto) dash.refresh('config');
            } catch (e) { avisar('prov-msg', textoError(e), false); ok.disabled = false; ok.textContent = 'Guardar'; }
          });
          i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ok.click(); });
          fm.appendChild(ok); td.appendChild(fm); setTimeout(() => i.focus(), 0);
        },
      });
    }
    const pcts = C.data.filter((r) => r.tipo === 'porcentaje');
    const val = (re, i) => { const f = re ? pcts.find((r) => re.test(r.parametro)) : pcts.filter((r) => /^socio/i.test(r.parametro))[i]; return f ? f.valor : null; };
    [['c-prov', val(/proveedor/i)], ['c-trab', trabs.length ? suma : val(/trabajador/i)], ['c-emp', val(/empresa/i)], ['c-diez', pcts.find((r) => /diezmo/i.test(r.parametro)) ? val(/diezmo/i) : 10], ['c-s1', val(null, 0)], ['c-s2', val(null, 1)]].forEach(([id, v]) => { const el = $(id); if (el !== document.activeElement && !el.dataset.sucio) el.value = v ?? ''; });
    $('c-trab').readOnly = trabs.length > 0;
    $('c-trab-l').firstChild.textContent = trabs.length ? 'Trabajadores (suma de la lista de abajo)' : 'Trabajadoras (% de lo que queda tras proveedores)';
  }

  // ---------- Producto del gasto: uno, varios o los tres (se reparte en partes iguales entre los elegidos) ----------
  let gProds = [];
  const pintarProdGasto = () => {
    const c = $('g-producto'); if (!c) return; c.replaceChildren();
    const mk = (txt, activo, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn'; b.textContent = txt; b.setAttribute('aria-pressed', String(activo)); b.addEventListener('click', fn); c.appendChild(b); };
    [['arte', 'Arte'], ['peque', 'Devo'], ['hilo', 'Hilo']].forEach(([k, n]) => mk(n, gProds.includes(k), () => { gProds = gProds.includes(k) ? gProds.filter((x) => x !== k) : [...gProds, k].sort((a, b) => ['arte', 'peque', 'hilo'].indexOf(a) - ['arte', 'peque', 'hilo'].indexOf(b)); pintarProdGasto(); }));
    mk('Los tres', gProds.length === 3, () => { gProds = ['arte', 'peque', 'hilo']; pintarProdGasto(); });
  };
  window.idealabGastoProd = (ef) => { gProds = ef && ef !== 'todos' ? [ef] : []; pintarProdGasto(); };
  pintarProdGasto();

  // ---------- Reparto de un gasto entre países ----------
  let gPaisesLista = [], gSel = [], gPct = {};
  let gExp = null, gPagoEd = null;
  // Reparte un valor entero según porcentajes; la última parte absorbe el redondeo para que sumen exacto
  const repartir = (valor, pcts) => { let acum = 0; return pcts.map((p, i) => { if (i === pcts.length - 1) return valor - acum; const v = Math.round((valor * p) / 100); acum += v; return v; }); };
  const igualar = () => { const n = gSel.length; if (!n) return; const base = Math.floor((100 / n) * 100) / 100; gSel.forEach((x, i) => { gPct[x] = i === n - 1 ? Math.round((100 - base * (n - 1)) * 100) / 100 : base; }); };
  const pintarRepartoGasto = (soloValores) => {
    const ch = $('g-paises'), cj = $('g-pcts');
    if (!soloValores) {
      ch.replaceChildren();
      const mk = (txt, activo, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn'; b.textContent = txt; b.setAttribute('aria-pressed', String(activo)); b.addEventListener('click', fn); ch.appendChild(b); };
      mk('General', !gSel.length, () => { gSel = []; gPct = {}; pintarRepartoGasto(); });
      gPaisesLista.forEach((x) => mk(x, gSel.includes(x), () => { gSel = gSel.includes(x) ? gSel.filter((y) => y !== x) : [...gSel, x]; igualar(); pintarRepartoGasto(); }));
      if (gPaisesLista.length > 1) mk('Todos los países', gSel.length === gPaisesLista.length, () => { gSel = [...gPaisesLista]; igualar(); pintarRepartoGasto(); });
    }
    cj.hidden = gSel.length < 1;
    if (!gSel.length) { cj.replaceChildren(); return; }
    const valor = Math.round(Number($('g-valor').value)) || 0;
    const partes = repartir(valor, gSel.map((x) => Number(gPct[x]) || 0));
    if (!soloValores || cj.querySelectorAll('.g-fila').length !== gSel.length) {
      cj.replaceChildren();
      gSel.forEach((x) => {
        const f = document.createElement('label'); f.className = 'g-fila';
        const n = document.createElement('span'); n.className = 'g-n'; n.textContent = x;
        const inp = document.createElement('input'); inp.type = 'number'; inp.className = 'ag-in'; inp.min = '0'; inp.max = '100'; inp.step = '0.5'; inp.value = gPct[x]; inp.dataset.pais = x; inp.setAttribute('aria-label', '% de ' + x);
        inp.addEventListener('input', () => { gPct[x] = inp.value === '' ? '' : Number(inp.value); pintarRepartoGasto(true); });
        const pc = document.createElement('span'); pc.className = 'g-pc'; pc.textContent = '%';
        const v = document.createElement('span'); v.className = 'g-v'; v.dataset.pais = x;
        f.append(n, inp, pc, v); cj.appendChild(f);
      });
      const pie = document.createElement('div'); pie.className = 'g-pie'; cj.appendChild(pie);
      if (gSel.length > 1) { const eq = document.createElement('button'); eq.type = 'button'; eq.className = 'ag-x'; eq.textContent = 'Repartir en partes iguales'; eq.addEventListener('click', () => { igualar(); pintarRepartoGasto(); }); cj.appendChild(eq); }
    }
    gSel.forEach((x, i) => { const v = cj.querySelector('.g-v[data-pais="' + x + '"]'); if (v) v.textContent = valor ? cop.format(partes[i]) : '—'; });
    const tot = gSel.reduce((s, x) => s + (Number(gPct[x]) || 0), 0);
    const pie = cj.querySelector('.g-pie'); pie.textContent = 'Total ' + dec.format(tot) + '%' + (valor ? ' · ' + cop.format(valor) : '') + (Math.abs(tot - 100) > 0.01 ? ' — debe sumar 100%' : ' ✓');
    pie.className = 'g-pie ' + (Math.abs(tot - 100) > 0.01 ? 'ag-neg' : 'ag-pos');
  };

  // ---------- Escritura en la hoja (con los conectores del visor) ----------
  const HOJA = '1f0jljK5Pxt908HcQuAO9xorqN9XaVH2PdlkIBLIKLvw';
  let mcpProm = null;
  const conMcp = () => {
    if (!mcpProm) mcpProm = window.claude && typeof window.claude.use === 'function' ? Promise.resolve(window.claude.use('mcp')).catch(() => null) : Promise.resolve(null);
    return mcpProm;
  };
  // Comprobación previa (antes): el servidor solo guarda o borra si la celda clave de esa fila sigue diciendo
  // lo mismo que cuando se abrió la página. Si otra persona movió o borró la fila, frena y pide actualizar.
  const antesFila = (rango, valor) => { const v = String(valor === undefined || valor === null ? '' : valor).replace(/\s+/g, ' ').trim(); return v ? { rango, prefijo: v } : null; };
  const vacia = (rango) => ({ rango, valor: '' });
  const escribir = async (tool, input, antes) => {
    const m = await conMcp();
    if (!m) { const e = new Error('sin_mcp'); e.code = 'sin_mcp'; throw e; }
    const a = (Array.isArray(antes) ? antes : [antes]).filter(Boolean);
    const extra = a.length && m.esServidor ? { antes: a } : {}; // solo por el servidor de la app (el conector de Sheets no conoce «antes»)
    const r = await m.callTool('Google Sheets', tool, { spreadsheetId: HOJA, ...input, ...extra }, { cache: false });
    return r && r.payload;
  };
  const textoError = (e) => {
    const c = e && e.code;
    if (c === 'sin_mcp') return 'Este visor no deja escribir desde el dashboard. Anótalo en la hoja o pídemelo en un chat.';
    if (c === 'not_in_manifest' || c === 'not_granted' || c === 'denied' || c === 'consent_denied') return 'Hay que permitir que el dashboard use Google Sheets (se pide al guardar). Si lo rechazaste, ábrelo de nuevo y acepta.';
    if (c === 'server_not_connected' || c === 'needs_reauth') return 'Conecta (o vuelve a conectar) Google Sheets en tu cuenta de Claude.';
    return 'No se pudo guardar: ' + ((e && (e.message || c)) || 'error desconocido');
  };
  const avisar = (id, txt, ok) => { const el = $(id); el.textContent = txt; el.className = 'ag-msg ' + (ok ? 'ok' : 'err'); };
  const ocupado = (btn, si) => { btn.disabled = si; btn.style.opacity = si ? '.5' : ''; };

  // Gastos: se cargan a General, a un país o repartidos entre varios con el % de cada uno.
  // Un gasto repartido se guarda como una fila por país (con su parte en COP), así el cierre de cada país lo descuenta.
  const pctsDe = () => Object.fromEntries(gSel.map((x) => [x, Number(gPct[x])]));
  $('g-guardar').addEventListener('click', async (ev) => {
    const fecha = $('g-fecha').value, concepto = $('g-concepto').value.trim(), valor = Math.round(Number($('g-valor').value));
    if (!fecha || !concepto || !(valor > 0)) { avisar('g-msg', 'Completa fecha, concepto, quién lo pagó y un valor mayor a 0.', false); return; }
    const quien = $('g-quien').value;
    const pagado = $('g-estado').value === 'Pagado', fpago = pagado ? $('g-fpago').value || HOY : '';
    if (pagado && fpago < fecha) { avisar('g-msg', 'La fecha de pago no puede ser antes de la fecha de la factura.', false); return; }
    const notaUsd = ''; // los gastos van siempre en pesos colombianos
    let filasG;
    const prodG = gProds.map((k) => ({ arte: 'Arte', peque: 'Devo', hilo: 'Hilo' }[k])).join('+');
    if (!prodG) { avisar('g-msg', 'Elige de qué producto es el gasto: Arte, Devo, Hilo o varios (se reparte en partes iguales).', false); return; }
    if (!gSel.length) filasG = [[fecha, concepto, '', valor, quien, notaUsd || 'desde el dashboard', 'General', pagado ? 'Pagado' : 'Pendiente', fpago, prodG]];
    else {
      const pc = pctsDe();
      const total = gSel.reduce((s, x) => s + (Number.isFinite(pc[x]) ? pc[x] : NaN), 0);
      if (!Number.isFinite(total) || gSel.some((x) => !(pc[x] > 0))) { avisar('g-msg', 'Pon un porcentaje mayor a 0 para cada país elegido.', false); return; }
      if (Math.abs(total - 100) > 0.01) { avisar('g-msg', 'Los porcentajes suman ' + dec.format(total) + '%: deben sumar 100%.', false); return; }
      const partes = repartir(valor, gSel.map((x) => pc[x]));
      const nota = (gSel.length > 1 ? 'Repartido de ' + cop.format(valor) + ': ' + gSel.map((x) => x + ' ' + num.format(pc[x]) + '%').join(' · ') : 'desde el dashboard') + (notaUsd ? ' · ' + notaUsd : '');
      filasG = gSel.map((x, i) => [fecha, concepto, '', partes[i], quien, nota, x, pagado ? 'Pagado' : 'Pendiente', fpago, prodG]);
    }
    ocupado(ev.target, true); avisar('g-msg', 'Guardando…', true);
    try {
      await escribir('append_values', { range: 'Gastos!A1:J1', values: filasG });
      avisar('g-msg', (pagado ? 'Pagada y guardada en «Pagos efectuados»: ' : 'Guardada en «Pendiente de pago»: ') + concepto + ' · ' + cop.format(valor) + ' · ' + 'de ' + prodG + ' · ' + (filasG.length > 1 ? filasG.map((f) => f[6] + ' ' + cop.format(f[3])).join(' · ') : 'cargado a ' + filasG[0][6]) + '.', true);
      $('g-concepto').value = ''; $('g-valor').value = ''; gSel = []; gPct = {}; pintarRepartoGasto();
      dash.refresh('gastos');
    } catch (e) { avisar('g-msg', textoError(e), false); }
    ocupado(ev.target, false);
  });
  $('g-valor').addEventListener('input', () => pintarRepartoGasto(true));
  if (!$('g-fpago').value) $('g-fpago').value = HOY;

  // Estado del pago y moneda del formulario
  const syncPagoG = () => { const p = $('g-estado').value === 'Pagado'; $('g-fpago-l').hidden = !p; if (p && !$('g-fpago').value) $('g-fpago').value = HOY; };
  $('g-estado').addEventListener('change', syncPagoG); syncPagoG();

  // Porcentajes
  ['c-prov', 'c-trab', 'c-emp', 'c-s1', 'c-s2', 'c-diez'].forEach((id) => $(id).addEventListener('input', () => { $(id).dataset.sucio = '1'; }));
  $('c-guardar').addEventListener('click', async (ev) => {
    const v = ['c-prov', 'c-trab', 'c-emp', 'c-s1', 'c-s2'].map((id) => Number($(id).value));
    if (v.some((x) => !Number.isFinite(x) || x < 0 || x > 100)) { avisar('c-msg', 'Cada porcentaje debe estar entre 0 y 100.', false); return; }
    if (Math.abs(v[3] + v[4] - 100) > 0.001) { avisar('c-msg', 'Los porcentajes de los dos socios deben sumar 100.', false); return; }
    const diez = Number($('c-diez').value);
    if (!Number.isFinite(diez) || diez < 0 || diez > 100) { avisar('c-msg', 'El diezmo debe estar entre 0 y 100.', false); return; }
    if (v[1] + v[2] + diez >= 100) { avisar('c-msg', 'Trabajadores + empresa + diezmo deben sumar menos de 100.', false); return; }
    ocupado(ev.target, true); avisar('c-msg', 'Guardando…', true);
    try {
      await escribir('update_values', { range: 'Config!B2:B6', values: v.map((x) => [x]) }, [antesFila('Config!A2', 'Proveedores'), antesFila('Config!A3', 'Trabajador'), antesFila('Config!A4', 'Empresa'), antesFila('Config!A5', 'Socio'), antesFila('Config!A6', 'Socio')]);
      // El diezmo vive en la fila 7 de Config (la fila libre antes de «Equipo con acceso»)
      const Cf = dash.data('config'), fD = Cf.status === 'ok' ? Cf.data.find((r) => r.tipo === 'porcentaje' && /diezmo/i.test(r.parametro)) : null;
      if (fD) await escribir('update_values', { range: 'Config!B' + fD.fila + ':B' + fD.fila, values: [[diez]] }, antesFila('Config!A' + fD.fila, 'Diezmo'));
      else await escribir('update_values', { range: 'Config!A7:C7', values: [['Diezmo', diez, '% de lo que queda después de pagar proveedores, trabajadoras y el ahorro de la empresa (principio bíblico). Se descuenta antes de repartir entre los socios']] }, vacia('Config!A7'));
      ['c-prov', 'c-trab', 'c-emp', 'c-s1', 'c-s2', 'c-diez'].forEach((id) => { delete $(id).dataset.sucio; });
      avisar('c-msg', 'Porcentajes guardados. El reparto ya los usa.', true);
      dash.refresh('config');
    } catch (e) { avisar('c-msg', textoError(e), false); }
    ocupado(ev.target, false);
  });

  // Trabajadores
  let trabEdicion = null, eqEdicion = null, provEdicion = null;
  const APODOS = { natalia: 'Nati', alejandra: 'Alejis', anthony: 'Thony', antonio: 'Toño', valentina: 'Vale', daniela: 'Dani', daniel: 'Dani', gabriela: 'Gabi', mariana: 'Mari', maria: 'Mari', catalina: 'Cata', carolina: 'Caro', alejandro: 'Alejo', sebastian: 'Sebas', juliana: 'Juli', julian: 'Juli', camila: 'Cami', isabella: 'Isa', isabel: 'Isa', andrea: 'Andre', fernanda: 'Fer', fernando: 'Fer', francisco: 'Pacho', jose: 'Pepe', guadalupe: 'Lupe', manuela: 'Manu', manuel: 'Manu', santiago: 'Santi', nicolas: 'Nico', nicole: 'Nicol', laura: 'Lau', paula: 'Pau', sofia: 'Sofi', luisa: 'Lui', ana: 'Anita', diana: 'Didi', estefania: 'Tefa', stephania: 'Tefa', jessica: 'Jessi', johana: 'Joha', viviana: 'Vivi', veronica: 'Vero', patricia: 'Pati', claudia: 'Clau', alexandra: 'Alexa', tatiana: 'Tati', katherine: 'Kathe', carlos: 'Carlitos', andres: 'Andy', felipe: 'Pipe', ricardo: 'Richi', eduardo: 'Lalo', roberto: 'Beto', alberto: 'Beto', rodrigo: 'Rodri', ignacio: 'Nacho', guillermo: 'Memo', enrique: 'Quique', mauricio: 'Mao', natalie: 'Nati', nara: 'Nari' };
  const sugerirApodo = (n) => { const p = sinTilde(n).split(/\s+/)[0]; if (!p) return ''; return APODOS[p] || (p.length > 5 ? p.charAt(0).toUpperCase() + p.slice(1, 4) + 'i' : p.charAt(0).toUpperCase() + p.slice(1)); };
  const huellaClave = async (clave) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('idealab|' + clave)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); };
  const usuarioDe = (n) => sinTilde(n).split(/\s+/)[0].replace(/[^a-z0-9._-]/g, '');
  $('w-nombre').addEventListener('input', () => { const a = $('w-apodo'); if (!a.value || a.dataset.auto === '1') { a.value = sugerirApodo($('w-nombre').value); a.dataset.auto = '1'; } });
  $('w-apodo').addEventListener('input', () => { $('w-apodo').dataset.auto = ''; });
  $('w-nombre').addEventListener('input', () => { const u = $('w-usuario'); if (!trabEdicion && (!u.value || u.dataset.auto === '1') && $('w-clave').value) { u.value = usuarioDe($('w-nombre').value); u.dataset.auto = '1'; } });
  $('w-usuario').addEventListener('input', () => { $('w-usuario').dataset.auto = ''; });
  $('w-clave').addEventListener('input', () => { const u = $('w-usuario'); if (!u.value && $('w-nombre').value) { u.value = usuarioDe($('w-nombre').value); u.dataset.auto = '1'; } });
  const limpiarTrab = () => { trabEdicion = null; ['w-nombre', 'w-pct', 'w-desde', 'w-hasta', 'w-nota', 'w-usuario', 'w-clave', 'w-apodo'].forEach((id) => { $(id).value = ''; }); $('w-clave-op').textContent = '(opcional)'; $('w-guardar').textContent = 'Agregar trabajador'; $('w-cancelar').hidden = true; };
  $('w-cancelar').addEventListener('click', limpiarTrab);
  $('w-guardar').addEventListener('click', async (ev) => {
    const nombre = $('w-nombre').value.trim(), pctW = Number($('w-pct').value);
    if (!nombre) { avisar('w-msg', 'Escribe el nombre del trabajador.', false); return; }
    if ($('w-pct').value.trim() === '' || !Number.isFinite(pctW) || pctW < 0 || pctW > 100) { avisar('w-msg', 'Escribe el % de pago, de 0 a 100 (0 si este mes no trabajó).', false); return; }
    const C = dash.data('config');
    const otros = C.status === 'ok' ? C.data.filter((r) => r.tipo === 'trabajador' && (!trabEdicion || r.fila !== trabEdicion.fila)) : [];
    const emp = C.status === 'ok' ? (C.data.find((r) => r.tipo === 'porcentaje' && /empresa/i.test(r.parametro)) || {}).valor || 0 : 0;
    const fDz = C.status === 'ok' ? C.data.find((r) => r.tipo === 'porcentaje' && /diezmo/i.test(r.parametro)) : null, dz = fDz ? fDz.valor || 0 : 10;
    if (otros.reduce((x, r) => x + (r.valor || 0), 0) + pctW + emp + dz >= 100) { avisar('w-msg', 'Con este % la nómina + empresa + diezmo llegaría a 100% o más de la utilidad.', false); return; }
    const usuario = $('w-usuario').value.trim().toLowerCase(), clave = $('w-clave').value;
    if (usuario && !/^[a-z0-9._-]{3,30}$/.test(usuario)) { avisar('w-msg', 'El usuario debe tener de 3 a 30 letras o números, sin espacios ni tildes.', false); return; }
    if (clave && clave.length < 6) { avisar('w-msg', 'La clave para Creativos debe tener al menos 6 caracteres.', false); return; }
    if (usuario && !clave && !(trabEdicion && trabEdicion.huella_cr)) { avisar('w-msg', 'Ponle una clave para que pueda entrar a Creativos.', false); return; }
    if (usuario && otros.some((r) => (r.usuario_cr || '').toLowerCase() === usuario)) { avisar('w-msg', 'Ese usuario ya lo tiene otra persona.', false); return; }
    ocupado(ev.target, true); avisar('w-msg', 'Guardando…', true);
    try {
      const huella = !usuario ? '' : clave ? await huellaClave(clave) : trabEdicion ? trabEdicion.huella_cr : '';
      const desdeW = $('w-desde').value, hastaW = $('w-hasta').value;
      if (desdeW && hastaW && hastaW < desdeW) { avisar('w-msg', 'La fecha de salida no puede ser antes de la de inicio.', false); ocupado(ev.target, false); return; }
      const fila = [nombre, pctW, $('w-nota').value.trim(), usuario, huella, $('w-apodo').value.trim() || sugerirApodo(nombre), desdeW ? "'" + desdeW : '', hastaW ? "'" + hastaW : ''];
      if (trabEdicion) await escribir('update_values', { range: 'Config!A' + trabEdicion.fila + ':H' + trabEdicion.fila, values: [fila] }, antesFila('Config!A' + trabEdicion.fila, trabEdicion.nombre));
      else await escribir('append_values', { range: 'Config!A12:H12', values: [fila] });
      avisar('w-msg', (trabEdicion ? 'Cambios guardados: ' : 'Trabajador agregado: ') + nombre + ' · ' + num.format(pctW) + '%' + (pctW === 0 ? ' (este periodo no cobra)' : '') + ($('w-desde').value ? ' · desde el ' + fLarga($('w-desde').value) : '') + ($('w-hasta').value ? ' · hasta el ' + fLarga($('w-hasta').value) : '') + (usuario ? ' · entra a Creativos con el usuario «' + usuario + '»' + (clave ? ' y la clave que pusiste.' : '.') : '.'), true);
      limpiarTrab();
      dash.refresh('config');
    } catch (e) { avisar('w-msg', textoError(e), false); }
    ocupado(ev.target, false);
  });

  // Números
  let enEdicion = null;
  // Operador de cada número (columna L de la pestaña Numeros)
  const OPERADORES = ['Claro', 'Tigo', 'Movistar', 'WOM', 'Virgin Mobile', 'Móvil Éxito', 'ETB'];
  function llenarOperadores(se, actual) {
    se.replaceChildren(new Option('— Sin operador —', ''));
    const v = String(actual || '').trim(); const igual = OPERADORES.find((o) => o.toLowerCase() === v.toLowerCase());
    [...OPERADORES, ...(v && !igual ? [v] : [])].forEach((o) => se.appendChild(new Option(o, o)));
    se.value = igual || v;
  }
  llenarOperadores($('n-operador'), '');
  // Un solo conteo para los dos productos: B1, B2, B3… (el producto va aparte, en la columna K)
  const siguienteCodigo = () => { const pref = 'B'; const todosN = window.idealabProducto && window.idealabProducto.crudo('numeros'); const N = todosN ? { status: 'ok', data: todosN } : dash.data('numeros'); const usados = N.status === 'ok' ? N.data.filter((x) => String(x.codigo).trim().toUpperCase().startsWith(pref)).map((x) => Number(String(x.codigo).replace(/\D/g, '')) || 0) : []; return pref + (Math.max(0, ...usados) + 1); };
  // Las campañas de un número ya no se marcan a mano (se detectan solas); se conserva lo que haya en la columna J
  let nCamps = new Set();
  const limpiarNum = () => {
    enEdicion = null; nCamps = new Set(); delete $('n-prod').dataset.editando;
    { const ef = window.idealabProducto.efectivo(); $('n-prod').value = { peque: 'Devo', hilo: 'Hilo' }[ef] || 'Arte'; }
    ['n-numero', 'n-celular', 'n-pais', 'n-portafolio', 'n-nota'].forEach((id) => { $(id).value = ''; });
    $('n-estado').value = 'CALENTAMIENTO'; $('n-inicio').value = HOY; $('n-codigo').value = siguienteCodigo(); $('n-operador').value = '';
    document.querySelectorAll('.n-ed').forEach((l) => { l.hidden = true; });
    $('n-guardar').textContent = 'Agregar número'; $('n-limpiar').hidden = true;
  };
  function editarNumero(f) {
    enEdicion = f;
    $('n-prod').value = valProd(window.idealabProducto.prodNum(f)); $('n-prod').dataset.editando = '1';
    $('n-codigo').value = f.codigo; $('n-numero').value = f.numero; $('n-celular').value = f.celular; llenarOperadores($('n-operador'), f.operador); $('n-pais').value = f.pais; $('n-portafolio').value = f.portafolio;
    $('n-estado').value = f.estado_hoja || 'CALENTAMIENTO'; $('n-inicio').value = /^\d{4}-\d{2}-\d{2}$/.test(f.inicio) ? f.inicio : ''; $('n-nota').value = f.nota || '';
    nCamps = new Set(f.campanas_asig || []);
    document.querySelectorAll('.n-ed').forEach((l) => { l.hidden = false; });
    $('n-guardar').textContent = 'Guardar cambios de ' + f.codigo; $('n-limpiar').hidden = false;
    $('f-num').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  async function cambiarEstado(f, estado, sel) {
    sel.disabled = true;
    try { await escribir('update_values', { range: 'Numeros!F' + f.fila, values: [[estado]] }, antesFila('Numeros!A' + f.fila, f.codigo)); avisar('n-msg', f.codigo + ' quedó en ' + estado + '.', true); dash.refresh('numeros'); }
    catch (e) { avisar('n-msg', textoError(e), false); sel.value = f.estado_hoja; }
    sel.disabled = false;
  }
  $('n-limpiar').addEventListener('click', limpiarNum);
  $('n-guardar').addEventListener('click', async (ev) => {
    const numero = $('n-numero').value.trim();
    if (!numero) { avisar('n-msg', 'Escribe el número business.', false); return; }
    if (!$('n-celular').value.trim()) { avisar('n-msg', 'Escribe en qué celular está.', false); return; }
    const codigo = enEdicion ? enEdicion.codigo : siguienteCodigo();
    const fila = [codigo, numero, $('n-celular').value.trim(), $('n-pais').value.trim().toUpperCase(), $('n-portafolio').value.trim().toUpperCase(), enEdicion ? $('n-estado').value : 'CALENTAMIENTO', $('n-inicio').value || HOY, enEdicion ? enEdicion.fan_page || '' : '', $('n-nota').value.trim(), [...nCamps].join(', '), $('n-prod').value, $('n-operador').value];
    ocupado(ev.target, true); avisar('n-msg', 'Guardando…', true);
    try {
      await ponerTitulo('Numeros!K1'); await ponerTitulo('Numeros!L1', 'Operador');
      if (enEdicion) await escribir('update_values', { range: 'Numeros!A' + enEdicion.fila + ':L' + enEdicion.fila, values: [fila] }, antesFila('Numeros!A' + enEdicion.fila, enEdicion.codigo));
      else await escribir('append_values', { range: 'Numeros!A1:L1', values: [fila] });
      avisar('n-msg', (enEdicion ? 'Cambios guardados en ' : 'Número agregado como ') + codigo + (enEdicion ? '.' : ' en CALENTAMIENTO.'), true);
      limpiarNum();
      dash.refresh('numeros');
    } catch (e) { avisar('n-msg', textoError(e), false); }
    ocupado(ev.target, false);
  });


  // ---------- Logo 3D: se gira arrastrando y se enciende la luz al tocarlo ----------
  (function logo3D() {
    const stage = $('l3-stage'), obj = $('l3-obj'), host = $('logo3d'), sombra = $('l3-sombra');
    if (!stage) return;
    // Mientras carga el 3D de verdad (o si el equipo no tiene WebGL) se ve esta versión por capas
    const CAPAS = 26, PROF = 0.85, MITAD = (CAPAS * PROF) / 2;
    for (let i = 1; i < CAPAS; i++) { const z = MITAD - i * PROF, t = Math.abs(i - CAPAS / 2) / (CAPAS / 2); const c = document.createElement('div'); c.className = 'canto'; c.style.transform = 'translateZ(' + z.toFixed(2) + 'px)'; c.style.filter = 'brightness(' + (0.55 + 0.4 * t).toFixed(2) + ')'; obj.appendChild(c); }
    [MITAD, -MITAD].forEach((z) => { const im = document.createElement('img'); im.src = 'logo-3d.png'; im.alt = ''; im.draggable = false; im.className = 'cara'; im.style.transform = 'translateZ(' + z + 'px)'; obj.appendChild(im); });

    const quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rx = -8, ry = 24, vx = 0, vy = 0, luz = 0, arr = null, movio = 0, t0 = performance.now(), ultimo = 0, gl = null;
    const pintar = (t) => {
      const flota = quieto ? 0 : Math.sin((t || 0) / 900) * 5;
      const atras = Math.cos((ry * Math.PI) / 180) < 0;
      if (gl) gl.pintar(rx, ry, flota, luz, atras, t || 0);
      else obj.style.transform = 'translateY(' + flota.toFixed(2) + 'px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)' + (atras ? ' scaleX(-1)' : '');
      sombra.style.transform = 'scaleX(' + (1 - flota / 40).toFixed(3) + ')'; sombra.style.opacity = String(0.8 - flota / 25);
      host.style.setProperty('--luz', luz.toFixed(3));
      host.style.setProperty('--sh', ((((ry % 360) + 360) % 180) / 180).toFixed(3));
    };
    const paso = (t) => {
      const dt = Math.min(50, t - (paso.t || t)); paso.t = t;
      if (!arr) {
        ry += vy * dt / 16; rx += vx * dt / 16; vy *= 0.955; vx *= 0.94;
        if (!quieto && Math.abs(vy) < 0.06 && Math.abs(vx) < 0.06) { const k = (t - t0) / 1000; ry += 0.14 * dt / 16; rx += (-8 + Math.sin(k * 0.7) * 9 - rx) * 0.02; }
        rx = Math.max(-60, Math.min(60, rx));
      }
      luz = Math.max(0, luz - dt / 3200);
      pintar(t);
      if (host.offsetParent !== null) requestAnimationFrame(paso); else paso.corriendo = false;
    };
    const arrancar = () => { if (!paso.corriendo) { paso.corriendo = true; paso.t = 0; requestAnimationFrame(paso); } };
    const chispas = () => {
      const o = document.createElement('div'); o.className = 'l3-onda'; stage.appendChild(o); setTimeout(() => o.remove(), 900);
      for (let i = 0; i < 14; i++) {
        const c = document.createElement('i'); c.className = 'l3-chispa';
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4, d = 70 + Math.random() * 80;
        c.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px'); c.style.setProperty('--dy', (Math.sin(a) * d).toFixed(0) + 'px');
        c.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's'; const tam = 5 + Math.random() * 7; c.style.width = c.style.height = tam.toFixed(0) + 'px';
        stage.appendChild(c); setTimeout(() => c.remove(), 1200);
      }
    };
    stage.addEventListener('pointerdown', (e) => { arr = { x: e.clientX, y: e.clientY, rx, ry }; movio = 0; ultimo = performance.now(); vx = vy = 0; stage.setPointerCapture(e.pointerId); arrancar(); });
    stage.addEventListener('pointermove', (e) => {
      if (!arr) return;
      const dx = e.clientX - arr.x, dy = e.clientY - arr.y; movio = Math.max(movio, Math.abs(dx) + Math.abs(dy));
      const nry = arr.ry + dx * 0.65, nrx = Math.max(-60, Math.min(60, arr.rx - dy * 0.5));
      const ahora = performance.now(), d = Math.max(8, ahora - ultimo); vy = ((nry - ry) / d) * 16; vx = ((nrx - rx) / d) * 16; ultimo = ahora;
      ry = nry; rx = nrx;
    });
    const soltar = () => { if (!arr) return; if (movio < 6) { luz = Math.min(1, luz + 0.5); vy += 4; if (!quieto) chispas(); } arr = null; t0 = performance.now(); };
    stage.addEventListener('pointerup', soltar); stage.addEventListener('pointercancel', soltar);
    const brand = document.querySelector('.ag-brand img'); if (brand) brand.addEventListener('click', () => { const b = document.querySelector('nav [data-v="resumen"]'); if (b) b.click(); });
    pintar(0);
    dash.onData(() => { if (host.offsetParent !== null) arrancar(); });
    new MutationObserver(() => { if (host.offsetParent !== null) arrancar(); }).observe($('inicio'), { attributes: true, attributeFilter: ['hidden'] });

    // ---- Versión 3D real con Three.js: pieza extruida con bisel dorado, luces y reflejos ----
    const FORMA = [{"o":[[-0.0889,-0.4214],[-0.0881,-0.4278],[-0.0794,-0.4437],[-0.0659,-0.4571],[-0.0524,-0.4651],[-0.0397,-0.4683],[-0.0214,-0.4683],[-0.0087,-0.4651],[0.0032,-0.4579],[0.0198,-0.4413],[0.0278,-0.423],[0.0262,-0.4167],[0.0175,-0.4127],[-0.0786,-0.4127],[-0.0857,-0.4151]],"h":[]},{"o":[[-0.1222,-0.3722],[-0.1222,-0.377],[-0.119,-0.3841],[-0.1111,-0.3921],[-0.1016,-0.3952],[0.0421,-0.3944],[0.0532,-0.3897],[0.0611,-0.3762],[0.0611,-0.3706],[0.0556,-0.3611],[0.0516,-0.3571],[0.0397,-0.3532],[-0.0984,-0.3532],[-0.1119,-0.3571],[-0.1183,-0.3635]],"h":[]},{"o":[[-0.1571,-0.3008],[-0.1563,-0.3127],[-0.1524,-0.3206],[-0.1397,-0.331],[-0.1302,-0.3333],[0.0746,-0.3325],[0.0849,-0.3262],[0.0897,-0.3214],[0.0952,-0.3135],[0.096,-0.3103],[0.096,-0.2976],[0.0944,-0.2929],[0.0841,-0.281],[0.0714,-0.2746],[-0.1317,-0.2746],[-0.1389,-0.277],[-0.146,-0.2817],[-0.1532,-0.2889],[-0.1556,-0.2929]],"h":[]},{"o":[[-0.1643,-0.0079],[-0.1643,-0.0373],[-0.1619,-0.05],[-0.1571,-0.0587],[-0.1548,-0.0675],[-0.1444,-0.0849],[-0.123,-0.1119],[-0.1119,-0.1294],[-0.0929,-0.1476],[-0.0794,-0.1571],[-0.0738,-0.1587],[-0.0611,-0.1659],[-0.0357,-0.1706],[-0.023,-0.1706],[0.0032,-0.1659],[0.0159,-0.1587],[0.0214,-0.1571],[0.0413,-0.1421],[0.054,-0.1294],[0.0659,-0.1111],[0.0865,-0.0857],[0.0944,-0.073],[0.0984,-0.0619],[0.1032,-0.054],[0.1063,-0.0389],[0.1063,-0.0079],[0.1024,0.004],[0.0905,0.0159],[0.0857,0.0183],[0.073,0.0206],[0.0659,0.0206],[0.0452,0.0167],[0.0294,0.0079],[0.0,-0.0151],[-0.0048,-0.0159],[-0.0143,-0.0206],[-0.027,-0.023],[-0.0437,-0.0206],[-0.0579,-0.0151],[-0.0881,0.0087],[-0.0944,0.0111],[-0.0992,0.0151],[-0.1071,0.0183],[-0.1135,0.0183],[-0.123,0.0206],[-0.1444,0.0183],[-0.1492,0.0159],[-0.1611,0.0024]],"h":[]},{"o":[[-0.0278,0.0667],[-0.0365,0.0635],[-0.0468,0.0563],[-0.0532,0.046],[-0.0548,0.0413],[-0.0548,0.0349],[-0.0524,0.0286],[-0.0437,0.0167],[-0.0325,0.0103],[-0.023,0.0095],[-0.0167,0.0119],[-0.0048,0.0198],[0.0024,0.0333],[0.0024,0.0421],[-0.0032,0.054],[-0.0071,0.0587],[-0.0183,0.0651]],"h":[]},{"o":[[-0.0524,0.1206],[-0.0619,0.1159],[-0.0651,0.1095],[-0.0651,0.1048],[-0.0635,0.1008],[-0.0571,0.0944],[-0.054,0.0929],[-0.0492,0.0929],[-0.0381,0.1024],[-0.0373,0.1095],[-0.0397,0.1143],[-0.0452,0.119]],"h":[]},{"o":[[0.0048,0.123],[0.0,0.1222],[-0.0119,0.1159],[-0.0206,0.1024],[-0.0206,0.0952],[-0.0151,0.0849],[-0.0071,0.077],[0.0016,0.0738],[0.0063,0.0738],[0.0159,0.077],[0.0262,0.0881],[0.0294,0.0984],[0.0278,0.1056],[0.0214,0.1151],[0.0143,0.1198]],"h":[]},{"o":[[0.1722,0.1873],[0.1683,0.181],[0.1675,0.1421],[0.1698,0.1341],[0.1754,0.131],[0.2167,0.131],[0.2214,0.1333],[0.2254,0.1413],[0.2254,0.1786],[0.223,0.1841],[0.219,0.1881],[0.2143,0.1897],[0.1794,0.1897]],"h":[]},{"o":[[0.1008,0.2746],[0.0968,0.2683],[0.096,0.2302],[0.0992,0.223],[0.104,0.219],[0.1087,0.2175],[0.1429,0.2175],[0.1508,0.2198],[0.1556,0.2278],[0.1556,0.269],[0.1524,0.2746],[0.1492,0.2762],[0.1071,0.277]],"h":[]},{"o":[[0.2198,0.2913],[0.2167,0.2873],[0.2151,0.2825],[0.2151,0.2294],[0.219,0.2214],[0.2262,0.2175],[0.2762,0.2175],[0.2833,0.2198],[0.2881,0.2254],[0.2873,0.2881],[0.2841,0.2913],[0.2786,0.2929],[0.2238,0.2929]],"h":[]},{"o":[[-0.104,0.3143],[-0.1127,0.3071],[-0.1183,0.2944],[-0.1183,0.2881],[-0.1135,0.2762],[-0.1024,0.2675],[-0.0968,0.2611],[-0.0984,0.2548],[-0.0984,0.2206],[-0.1048,0.1992],[-0.1151,0.1833],[-0.1833,0.1159],[-0.204,0.0921],[-0.2198,0.0667],[-0.2286,0.0429],[-0.2302,0.031],[-0.2286,0.0087],[-0.219,-0.0143],[-0.2079,-0.0278],[-0.2048,-0.0349],[-0.2016,-0.0381],[-0.1976,-0.0397],[-0.1921,-0.0397],[-0.1897,-0.0373],[-0.1897,-0.0143],[-0.1849,0.0111],[-0.1778,0.0302],[-0.1722,0.0389],[-0.1675,0.05],[-0.1643,0.0532],[-0.1595,0.0619],[-0.1429,0.0825],[-0.1286,0.0976],[-0.0786,0.146],[-0.0706,0.1548],[-0.0619,0.1675],[-0.0532,0.1873],[-0.0492,0.2119],[-0.05,0.2611],[-0.0444,0.2659],[-0.0071,0.2659],[-0.0024,0.2619],[-0.0024,0.2095],[0.0032,0.1841],[0.0095,0.173],[0.0119,0.1659],[0.0254,0.1484],[0.0849,0.0865],[0.1087,0.0556],[0.1135,0.0444],[0.1198,0.0341],[0.127,0.0151],[0.1325,-0.0151],[0.1325,-0.0373],[0.1357,-0.0397],[0.1413,-0.0397],[0.1452,-0.0373],[0.15,-0.0286],[0.1619,-0.0135],[0.1706,0.0071],[0.173,0.0262],[0.1706,0.05],[0.1643,0.0635],[0.1619,0.0722],[0.1444,0.0984],[0.1214,0.1246],[0.0659,0.1825],[0.0563,0.1968],[0.05,0.219],[0.05,0.2524],[0.0484,0.2603],[0.05,0.2651],[0.0603,0.2754],[0.0643,0.2825],[0.0651,0.2952],[0.0619,0.3048],[0.054,0.3127],[0.0476,0.3167],[0.0333,0.3183],[-0.0913,0.3183],[-0.0984,0.3175]],"h":[]},{"o":[[0.2937,0.3984],[0.2897,0.3905],[0.2897,0.3532],[0.2921,0.3468],[0.2976,0.3421],[0.3341,0.3413],[0.3413,0.3421],[0.346,0.3468],[0.3484,0.3571],[0.3484,0.3865],[0.346,0.3968],[0.3413,0.4008],[0.2976,0.4008]],"h":[]},{"o":[[0.1143,0.3976],[0.1127,0.3937],[0.1119,0.3159],[0.1135,0.3103],[0.119,0.3048],[0.1262,0.3016],[0.204,0.3024],[0.2119,0.3071],[0.2135,0.3111],[0.2135,0.3952],[0.2127,0.3984],[0.2103,0.4008],[0.2016,0.404],[0.1246,0.404],[0.1175,0.4008]],"h":[]},{"o":[[0.0524,0.4238],[0.0302,0.427],[0.0143,0.427],[0.004,0.4286],[-0.0254,0.4286],[-0.0698,0.4246],[-0.0841,0.4198],[-0.104,0.4167],[-0.1222,0.4095],[-0.131,0.4079],[-0.1405,0.4024],[-0.1484,0.4008],[-0.1603,0.3937],[-0.1651,0.3929],[-0.173,0.3873],[-0.1841,0.3825],[-0.2032,0.369],[-0.2087,0.3667],[-0.2294,0.3508],[-0.2524,0.3302],[-0.2786,0.3008],[-0.2952,0.2786],[-0.3103,0.2532],[-0.331,0.2087],[-0.331,0.2048],[-0.3381,0.1881],[-0.3389,0.1786],[-0.346,0.1563],[-0.3468,0.1389],[-0.3492,0.127],[-0.3492,0.0746],[-0.3444,0.0373],[-0.3389,0.0222],[-0.3381,0.0143],[-0.3317,0.0008],[-0.3286,-0.0103],[-0.3238,-0.0175],[-0.3198,-0.0278],[-0.2952,-0.0643],[-0.2802,-0.081],[-0.2405,-0.1198],[-0.2159,-0.15],[-0.2,-0.1762],[-0.196,-0.1873],[-0.1905,-0.1968],[-0.1873,-0.2087],[-0.177,-0.2262],[-0.1683,-0.2365],[-0.1524,-0.2484],[-0.1333,-0.2548],[0.0087,-0.2548],[0.0254,-0.2563],[0.0698,-0.2563],[0.0865,-0.2516],[0.1008,-0.2429],[0.1135,-0.2302],[0.1198,-0.2214],[0.1397,-0.1746],[0.1587,-0.1444],[0.1802,-0.119],[0.2222,-0.0778],[0.246,-0.0476],[0.2627,-0.0167],[0.2722,0.0095],[0.273,0.0167],[0.2802,0.0421],[0.2817,0.069],[0.2794,0.0722],[0.273,0.0722],[0.2651,0.0683],[0.2595,0.0675],[0.2476,0.0611],[0.2349,0.0579],[0.2222,0.0516],[0.2183,0.0468],[0.2127,0.031],[0.2095,0.0167],[0.204,0.0063],[0.2016,-0.0024],[0.1849,-0.0302],[0.1603,-0.0603],[0.1198,-0.1016],[0.1048,-0.119],[0.0873,-0.1429],[0.0841,-0.15],[0.0786,-0.1571],[0.0754,-0.1651],[0.0706,-0.1714],[0.0675,-0.1802],[0.0619,-0.1881],[0.054,-0.1952],[0.0452,-0.1992],[0.0294,-0.2],[0.0008,-0.204],[-0.019,-0.204],[-0.0262,-0.2063],[-0.0563,-0.2056],[-0.1056,-0.2],[-0.1151,-0.196],[-0.127,-0.1841],[-0.1286,-0.1786],[-0.1357,-0.1667],[-0.1381,-0.1563],[-0.1437,-0.1468],[-0.146,-0.1373],[-0.1508,-0.1302],[-0.1548,-0.1198],[-0.1595,-0.1143],[-0.1706,-0.0952],[-0.1944,-0.069],[-0.2254,-0.0413],[-0.2444,-0.0206],[-0.2603,0.004],[-0.2611,0.0087],[-0.2683,0.0206],[-0.2714,0.0341],[-0.277,0.0468],[-0.2794,0.0603],[-0.2794,0.0722],[-0.2817,0.0841],[-0.2817,0.1135],[-0.2794,0.1254],[-0.2794,0.1365],[-0.2762,0.1532],[-0.2714,0.1635],[-0.269,0.1762],[-0.2627,0.1881],[-0.2603,0.1976],[-0.2556,0.204],[-0.2516,0.2143],[-0.2468,0.2198],[-0.2444,0.2262],[-0.2357,0.2389],[-0.2143,0.2651],[-0.1897,0.2889],[-0.1683,0.3056],[-0.1627,0.3079],[-0.1548,0.3143],[-0.1222,0.3317],[-0.1135,0.3341],[-0.0992,0.3413],[-0.0921,0.3421],[-0.0738,0.3492],[-0.0619,0.35],[-0.0452,0.3548],[-0.019,0.3579],[0.0286,0.3579],[0.0349,0.3643],[0.0611,0.4016],[0.0698,0.4111],[0.0698,0.4159],[0.0683,0.4183]],"h":[]},{"o":[[0.2246,0.4667],[0.2214,0.4627],[0.2206,0.4238],[0.223,0.4159],[0.2325,0.4111],[0.2675,0.4111],[0.2738,0.4135],[0.2778,0.4175],[0.2786,0.4206],[0.2786,0.4603],[0.277,0.4651],[0.2698,0.469],[0.2302,0.469]],"h":[]}];
    const cargarThree = () => new Promise((ok, mal) => {
      if (window.THREE) return ok(window.THREE);
      const fuentes = ['three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js'];
      const probar = (i) => { if (i >= fuentes.length) return mal(new Error('sin three')); const sc = document.createElement('script'); sc.src = fuentes[i]; sc.onload = () => (window.THREE ? ok(window.THREE) : probar(i + 1)); sc.onerror = () => { sc.remove(); probar(i + 1); }; document.head.appendChild(sc); };
      probar(0);
    });
    const hayWebGL = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };
    if (!hayWebGL()) return;
    cargarThree().then((THREE) => new Promise((ok, mal) => { new THREE.TextureLoader().load('logo-tex.jpg', (tex) => ok([THREE, tex]), undefined, mal); })).then(([THREE, tex]) => {
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
      renderer.setClearColor(0x000000, 0);
      const cv = renderer.domElement; cv.className = 'l3-gl'; stage.appendChild(cv);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20); camera.position.set(0, 0, 3.1);
      // Entorno para los reflejos del dorado: estudio oscuro con dos luces cálidas y una fría
      const pm = new THREE.PMREMGenerator(renderer);
      const env = new THREE.Scene();
      env.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.05, 0.1), side: THREE.BackSide })));
      const caja = (w, h, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
      caja(4, 2, -2, 3, 3, new THREE.Color(3.2, 2.6, 1.6)); caja(2, 4, 3.5, 0.5, 2, new THREE.Color(2.4, 1.5, 0.6)); caja(3, 1.2, 0, -3, 2.5, new THREE.Color(0.5, 0.8, 1.6)); caja(2, 3, -3, -1, -3, new THREE.Color(1.2, 1.4, 2.2));
      scene.environment = pm.fromScene(env, 0.035).texture;
      // Geometría: el contorno del logo extruido con bisel
      const shapes = FORMA.map((f) => { const sh = new THREE.Shape(f.o.map(([x, y]) => new THREE.Vector2(x, y))); f.h.forEach((h) => sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))))); return sh; });
      const PROFUNDIDAD = 0.13, BISEL = 0.034;
      const geo = new THREE.ExtrudeGeometry(shapes, { depth: PROFUNDIDAD, bevelEnabled: true, bevelThickness: BISEL, bevelSize: 0.009, bevelOffset: 0, bevelSegments: 7, curveSegments: 6 });
      geo.translate(0, 0, -PROFUNDIDAD / 2);
      geo.computeVertexNormals();
      tex.encoding = THREE.sRGBEncoding; tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.offset.set(0.5, 0.5);
      const cara = new THREE.MeshPhysicalMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.04, metalness: 0.05, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.18, envMapIntensity: 0.45 });
      const canto = new THREE.MeshPhysicalMaterial({ color: 0xF2A10C, metalness: 1, roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.2, emissive: 0xff6a00, emissiveIntensity: 0.04, envMapIntensity: 1.25 });
      const pieza = new THREE.Mesh(geo, [cara, canto]);
      const grupo = new THREE.Group(); grupo.add(pieza); scene.add(grupo);
      // Luces: principal cálida, contraluz fría y la luz del bombillo que se enciende al tocar
      scene.add(new THREE.AmbientLight(0xffffff, 0.25));
      const key = new THREE.DirectionalLight(0xfff1d6, 1.6); key.position.set(-1.6, 2, 2.4); scene.add(key);
      const rim = new THREE.DirectionalLight(0x8fb4ff, 1.2); rim.position.set(2, -0.6, -2.2); scene.add(rim);
      const bombillo = new THREE.PointLight(0xffb020, 0, 3, 2); bombillo.position.set(-0.05, 0.12, 0.55); scene.add(bombillo);
      // Anillo que gira con el logo (como en el ejemplo)
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.014, 24, 200), new THREE.MeshPhysicalMaterial({ color: 0xFFF3DC, metalness: 0.2, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0xffb347, emissiveIntensity: 0.05 }));
      grupo.add(aro);
      // Esfera de líneas finas de fondo
      const globo = new THREE.Group(); globo.rotation.x = 0.38; scene.add(globo);
      const lineaMat = new THREE.LineBasicMaterial({ color: 0xE8D9B8, transparent: true, opacity: 0.11, depthWrite: false });
      const circulo = (r, y) => { const pts = []; for (let k = 0; k <= 160; k++) { const a = (k / 160) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineaMat); };
      const RG = 0.86;
      globo.add(circulo(RG, 0));
      [0, Math.PI / 2].forEach((a) => { const m = circulo(RG, 0); m.rotation.z = Math.PI / 2; m.rotation.y = a; const g2 = new THREE.Group(); g2.rotation.y = a; m.rotation.y = 0; g2.add(m); globo.add(g2); });
      // Textura redonda y suave para las partículas
      const punto = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, tc('rgba(255,255,255,.65)')); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
      // Brasas que suben alrededor del logo
      const NB = 220, posB = new Float32Array(NB * 3), colB = new Float32Array(NB * 3), datB = [];
      const TONOS = [[1, 0.42, 0.08], [1, 0.62, 0.12], [1, 0.82, 0.35], [0.95, 0.25, 0.1], [1, 0.95, 0.85]];
      const nacer = (k, arriba) => { const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.8) * 0.5; datB[k] = { x: Math.cos(a) * r * 0.8, z: Math.sin(a) * r * 0.5, y: arriba ? -0.6 + Math.random() * 1.5 : -0.62 - Math.random() * 0.2, v: 0.08 + Math.random() * 0.22, f: Math.random() * 6.28, c: TONOS[(Math.random() * TONOS.length) | 0], b: 0.5 + Math.random() * 0.5 }; };
      for (let k = 0; k < NB; k++) nacer(k, true);
      const geoB = new THREE.BufferGeometry(); geoB.setAttribute('position', new THREE.BufferAttribute(posB, 3)); geoB.setAttribute('color', new THREE.BufferAttribute(colB, 3));
      const brasas = new THREE.Points(geoB, new THREE.PointsMaterial({ size: 0.13, map: punto, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, sizeAttenuation: true }));
      scene.add(brasas);
      // Destellos sobre las caras del logo
      const dentro = (x, y) => FORMA.some((f) => { const en = (poly) => { let c = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const [xa, ya] = poly[a], [xb, yb] = poly[b]; if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) c = !c; } return c; }; return en(f.o) && !f.h.some(en); });
      const ND = 90, posD = new Float32Array(ND * 3), colD = new Float32Array(ND * 3), fasD = [];
      for (let k = 0, n = 0; n < ND && k < 5000; k++) { const x = Math.random() - 0.5, y = Math.random() - 0.5; if (!dentro(x, y)) continue; const z = (n % 2 ? -1 : 1) * (PROFUNDIDAD / 2 + BISEL + 0.003); posD.set([x, y, z], n * 3); fasD.push([Math.random() * 6.28, 1.5 + Math.random() * 3]); n++; }
      const geoD = new THREE.BufferGeometry(); geoD.setAttribute('position', new THREE.BufferAttribute(posD, 3)); geoD.setAttribute('color', new THREE.BufferAttribute(colD, 3));
      const destellos = new THREE.Points(geoD, new THREE.PointsMaterial({ size: 0.07, map: punto, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
      pieza.add(destellos);
      let tPrev = 0, ultLuz = 0, rafaga = 0;
      const moverParticulas = (t, l) => {
        const dt = Math.min(0.05, tPrev ? (t - tPrev) / 1000 : 0.016); tPrev = t;
        if (l > ultLuz + 0.2) rafaga = 1; ultLuz = l; rafaga = Math.max(0, rafaga - dt * 0.7);
        const vel = 1 + rafaga * 3.5 + l * 0.8, brillo = 0.8 + l * 0.7 + rafaga * 0.8;
        for (let k = 0; k < NB; k++) {
          const d = datB[k]; d.y += d.v * vel * dt; d.f += dt * 1.3;
          if (d.y > 0.95) nacer(k, false);
          const prog = Math.min(1, Math.max(0, (d.y + 0.62) / 1.57)), fade = Math.sin(prog * Math.PI) * d.b * brillo;
          posB[k * 3] = d.x + Math.sin(d.f) * 0.03; posB[k * 3 + 1] = d.y; posB[k * 3 + 2] = d.z;
          colB[k * 3] = d.c[0] * fade; colB[k * 3 + 1] = d.c[1] * fade; colB[k * 3 + 2] = d.c[2] * fade;
        }
        geoB.attributes.position.needsUpdate = true; geoB.attributes.color.needsUpdate = true;
        for (let k = 0; k < fasD.length; k++) { const [f, r] = fasD[k]; const v = Math.pow(Math.max(0, Math.sin(t / 1000 * r + f)), 10) * (0.9 + l); colD.set([v, v * 0.95, v * 0.85], k * 3); }
        geoD.attributes.color.needsUpdate = true;
        globo.rotation.y = t / 9000;
      };
      const ajustar = () => { const w = Math.round(stage.clientWidth || 260); renderer.setSize(w, w, false); cv.style.width = cv.style.height = '100%'; camera.aspect = 1; camera.updateProjectionMatrix(); };
      ajustar(); window.addEventListener('resize', ajustar);
      gl = {
        pintar: (rxd, ryd, flota, l, atras) => {
          grupo.rotation.set((rxd * Math.PI) / 180, (ryd * Math.PI) / 180, 0);
          grupo.position.y = -flota / 160;
          pieza.scale.set(atras ? -1.12 : 1.12, 1.12, 1.12); // volteo tipo moneda: por detrás el logo se lee igual que por delante
          cara.emissiveIntensity = 0.04 + l * 0.8; canto.emissiveIntensity = 0.04 + l * 0.5; bombillo.intensity = l * 3.2; aro.material.emissiveIntensity = 0.05 + l * 0.6;
          moverParticulas(performance.now(), l);
          renderer.render(scene, camera);
        },
      };
      obj.style.display = 'none'; host.classList.add('es-3d');
      pintar(0); arrancar();
    }).catch((e) => console.warn('Logo 3D: se usa la versión por capas', e));
  })();
  dash.onData(dibujar);
  // El modo claro / oscuro se elige en el menú del usuario (js/usuario.js)
  const ini = (location.hash || '').slice(1).replace(/^ver-/, ''); // «ver-» evita que el navegador baje solo hasta la sección al abrir
  window.idealabIrA = mostrar;
  window.idealabRedibujar = dibujar; window.idealabRegla = reglaDavid; window.idealabFacturasPend = pendientesTodos;
  window.IdealabResumen.iniciar();
  mostrar(['inicio', 'resumen', 'campanas', 'graficas', 'dia', 'paginas', 'numeros', 'creativos', 'contabilidad', 'analitica', 'notas', 'boda', 'config'].includes(ini) ? ini : 'resumen');
})();
