// IdeaLab: mapa mundial de puntos (estilo Vexxa). Los países con ventas se encienden en verde según su facturación.
// Uso: const m = MapaPuntos.crear(caja, { alElegir(pais) {} }); m.actualizar(filasPais, paisElegido);
(function () {
  'use strict';
  const COD = { 'Estados Unidos': 'US', Argentina: 'AR', Chile: 'CL', 'Haití': 'HT', 'República Dominicana': 'DO', 'México': 'MX', Uruguay: 'UY', Brasil: 'BR', Bolivia: 'BO', 'Perú': 'PE', Colombia: 'CO', 'Panamá': 'PA', 'Costa Rica': 'CR', Nicaragua: 'NI', Honduras: 'HN', 'El Salvador': 'SV', Guatemala: 'GT', Belice: 'BZ', Venezuela: 'VE', Guyana: 'GY', Surinam: 'SR', Ecuador: 'EC', 'Puerto Rico': 'PR', Jamaica: 'JM', Cuba: 'CU', 'España': 'ES', Paraguay: 'PY' };
  const IZQ = ['Chile', 'Perú', 'Ecuador', 'Panamá', 'Costa Rica', 'Guatemala', 'El Salvador']; // código a la izquierda del marcador para no chocar con el vecino
  const PASO = 3.8;               // separación de puntos (unidades del mapa de 1000 de ancho)
  const VISTA0 = [0, 18, 1000, 440]; // vista inicial: el mundo sin la Antártida
  const ZMIN = 1, ZMAX = 9;
  const copF = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const numF = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const pctF = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const roasF = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  // Puntos de tierra y a qué país pertenece cada uno (se calcula una sola vez)
  let PUNTOS = null;
  function puntos() {
    if (PUNTOS) return PUNTOS;
    const M = window.MAPA_MUNDO;
    const cv = document.createElement('canvas'); cv.width = M.W; cv.height = M.H;
    const cx = cv.getContext('2d');
    const formas = M.paths.map((p) => {
      const path = new Path2D(p.d);
      let bb = null;
      if (p.n) { // caja del país para no probar todos los puntos
        const nums = p.d.match(/-?\d+(\.\d+)?/g).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (let i = 0; i + 1 < nums.length; i += 2) { const x = nums[i], y = nums[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        bb = [x0, y0, x1, y1];
      }
      return { n: p.n, path, bb };
    });
    cx.fillStyle = '#fff'; formas.forEach((f) => cx.fill(f.path));
    const img = cx.getImageData(0, 0, M.W, M.H).data;
    const nombrados = formas.filter((f) => f.n);
    const lista = [], fila = PASO * 0.866;
    for (let r = 0, y = PASO / 2; y < M.H; r++, y += fila) {
      for (let x = (r % 2 ? PASO : PASO / 2); x < M.W; x += PASO) {
        if (img[(Math.round(y) * M.W + Math.round(x)) * 4 + 3] < 120) continue;
        let n = '';
        for (const f of nombrados) { const b = f.bb; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; if (cx.isPointInPath(f.path, x, y)) { n = f.n; break; } }
        lista.push({ x, y, n });
      }
    }
    // Centro de cada país = promedio de sus puntos (más fiel que el centro de la caja)
    const centros = {};
    lista.forEach((p) => { if (!p.n) return; const c = centros[p.n] || (centros[p.n] = [0, 0, 0]); c[0] += p.x; c[1] += p.y; c[2]++; });
    Object.keys(centros).forEach((n) => { const c = centros[n]; centros[n] = [c[0] / c[2], c[1] / c[2]]; });
    PUNTOS = { lista, centros };
    return PUNTOS;
  }

  function crear(caja, opts) {
    opts = opts || {};
    caja.classList.add('mp');
    caja.replaceChildren();
    const marco = el('div', 'mp-marco');
    const cab = el('div', 'mp-cab');
    const cPaises = el('div', 'mp-dato'); cPaises.append(el('span', 'mp-k', 'Países'), el('b', '', '—'));
    const cPrin = el('div', 'mp-dato'); cPrin.append(el('span', 'mp-k', 'Principal'), el('b', '', '—'));
    cab.append(cPaises, cPrin);
    const cv = el('canvas', 'mp-cv'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Mapa de ventas por país');
    const ctrl = el('div', 'mp-ctrl');
    const bMas = el('button', '', '+'), bMenos = el('button', '', '−'), bFull = el('button', 'mp-full');
    bMas.type = bMenos.type = bFull.type = 'button';
    bMas.title = 'Acercar'; bMenos.title = 'Alejar'; bFull.title = 'Pantalla completa';
    bFull.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    ctrl.append(bMas, bMenos, bFull);
    const ley = el('div', 'mp-ley'); ley.append(el('span', '', 'Menos'), el('i'), el('span', '', 'Más'));
    const pista = el('div', 'mp-pista', 'Ctrl + rueda para acercar o alejar');
    const tip = el('div', 'mp-tip'); tip.hidden = true;
    const vacio = el('div', 'mp-vacio', 'Sin ventas en el periodo elegido'); vacio.hidden = true;
    marco.append(cv, cab, ctrl, ley, pista, tip, vacio, el('span', 'mp-esq a'), el('span', 'mp-esq b'));
    const rank = el('div', 'mp-rank');
    caja.append(marco, rank);

    const ctx = cv.getContext('2d');
    let datos = {}, maxF = 0, totF = 0, elegido = null, sobre = null;
    let vx = VISTA0[0], vy = VISTA0[1], z = 1; // origen de la vista y zoom
    let ancho = 0, alto = 0, base = 1, dpr = 1, pulso = 0, anim = 0, visible = true;

    const colores = () => {
      const cs = getComputedStyle(caja);
      return { acc: (cs.getPropertyValue('--ag-acc-rgb') || '0,229,160').trim(), tinta: (cs.getPropertyValue('--tinta') || '255,255,255').trim(), claro: document.documentElement.dataset.tema === 'claro' };
    };
    const limitar = () => {
      const vw = VISTA0[2] / z, vh = alto / (base * z);
      vx = Math.min(Math.max(vx, VISTA0[0] - vw * 0.25), VISTA0[0] + VISTA0[2] - vw * 0.75);
      vy = Math.min(Math.max(vy, -vh * 0.25), 520 - vh * 0.75);
    };
    const aPantalla = (x, y) => [(x - vx) * base * z, (y - vy) * base * z];
    const aMapa = (px, py) => [px / (base * z) + vx, py / (base * z) + vy];

    function medir() {
      const r = marco.getBoundingClientRect();
      if (!r.width) return false;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = r.width; alto = r.height;
      cv.width = Math.round(ancho * dpr); cv.height = Math.round(alto * dpr);
      base = ancho / VISTA0[2];
      pista.classList.toggle('angosto', ancho < 640);
      if (z === 1) vy = VISTA0[1] + (VISTA0[3] - alto / base) / 2;
      limitar();
      return true;
    }

    function pintar() {
      if (!ancho && !medir()) return;
      const P = puntos(), C = colores();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, ancho, alto);
      const s = base * z, r = Math.max(0.6, Math.min(PASO * s * 0.36, 1.3 + PASO * s * 0.2));
      const x0 = vx - PASO, x1 = vx + ancho / s + PASO, y0 = vy - PASO, y1 = vy + alto / s + PASO;
      // Brillo debajo de los países con ventas
      Object.keys(datos).forEach((n) => {
        const c = P.centros[n], d = datos[n]; if (!c || !d.cop) return;
        const t = maxF ? d.cop / maxF : 0, [px, py] = aPantalla(c[0], c[1]);
        const rad = (40 + 70 * t) * Math.sqrt(z);
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
        const a = (elegido && elegido !== n ? 0.05 : 0.18) * (0.5 + t);
        g.addColorStop(0, 'rgba(' + C.acc + ',' + a + ')'); g.addColorStop(1, 'rgba(' + C.acc + ',0)');
        ctx.fillStyle = g; ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      });
      // Tierra: todos los puntos apagados en un solo trazo
      ctx.beginPath();
      const encendidos = {};
      for (const p of P.lista) {
        if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
        if (p.n && datos[p.n]) { (encendidos[p.n] || (encendidos[p.n] = [])).push(p); continue; }
        const [px, py] = aPantalla(p.x, p.y); ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, 6.2832);
      }
      ctx.fillStyle = 'rgba(' + C.tinta + ',' + (C.claro ? 0.16 : 0.11) + ')'; ctx.fill();
      // Países con datos: verde según facturación
      Object.keys(encendidos).forEach((n) => {
        const d = datos[n], t = maxF && d.cop ? d.cop / maxF : 0;
        let a = d.cop ? 0.45 + 0.55 * t : 0.22;
        if (elegido && elegido !== n) a *= 0.35;
        if (sobre === n || elegido === n) a = 1;
        ctx.beginPath();
        encendidos[n].forEach((p) => { const [px, py] = aPantalla(p.x, p.y); ctx.moveTo(px + r * 1.08, py); ctx.arc(px, py, r * 1.08, 0, 6.2832); });
        ctx.fillStyle = 'rgba(' + C.acc + ',' + a.toFixed(3) + ')'; ctx.fill();
      });
      // Marcadores con pulso y código del país
      ctx.font = '600 ' + Math.round(8 + Math.min(z, 3)) + 'px system-ui, sans-serif'; ctx.textBaseline = 'middle';
      Object.keys(datos).forEach((n, i) => {
        const c = P.centros[n], d = datos[n]; if (!c || !d.cop) return;
        const [px, py] = aPantalla(c[0], c[1]); const apagado = elegido && elegido !== n;
        const f = (pulso + i * 0.37) % 1;
        ctx.beginPath(); ctx.arc(px, py, 6 + f * 16, 0, 6.2832); ctx.strokeStyle = 'rgba(' + C.acc + ',' + ((1 - f) * (apagado ? 0.2 : 0.7)).toFixed(3) + ')'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py, 7, 0, 6.2832); ctx.fillStyle = 'rgba(' + C.acc + ',' + (apagado ? 0.12 : 0.25) + ')'; ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(' + C.acc + ',' + (apagado ? 0.35 : 0.9) + ')'; ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py, 2.4, 0, 6.2832); ctx.fillStyle = apagado ? 'rgba(' + C.tinta + ',.5)' : (C.claro ? '#0F172A' : '#fff'); ctx.fill();
        ctx.fillStyle = 'rgba(' + C.tinta + ',' + (apagado ? 0.45 : 0.95) + ')'; const izq = IZQ.includes(n); ctx.textAlign = izq ? 'right' : 'left'; ctx.fillText(COD[n] || n.slice(0, 2).toUpperCase(), px + (izq ? -11 : 11), py);
      });
    }

    function bucle(ts) {
      pulso = (ts / 2200) % 1; pintar();
      anim = visible && !document.hidden && Object.keys(datos).length ? requestAnimationFrame(bucle) : 0;
    }
    const arrancar = () => { if (!anim) anim = requestAnimationFrame(bucle); };
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) arrancar(); }) : null;
    if (io) io.observe(marco);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) arrancar(); });
    if ('ResizeObserver' in window) new ResizeObserver(() => { medir(); pintar(); }).observe(marco);

    // País bajo el cursor: el punto encendido más cercano (o su marcador)
    function paisEn(px, py) {
      const P = puntos(), [mx, my] = aMapa(px, py);
      for (const n of Object.keys(datos)) { const c = P.centros[n]; if (!c) continue; const [cx, cy] = aPantalla(c[0], c[1]); if (Math.hypot(cx - px, cy - py) < 12) return n; }
      let mejor = null, dm = (PASO * 1.2) ** 2;
      for (const p of P.lista) { if (!p.n || !datos[p.n]) continue; const d = (p.x - mx) ** 2 + (p.y - my) ** 2; if (d < dm) { dm = d; mejor = p.n; } }
      return mejor;
    }
    function mostrarTip(n, px, py) {
      const d = datos[n]; if (!d) { tip.hidden = true; return; }
      tip.replaceChildren(el('b', 'mp-tt', n));
      const fila = (k, v, cls) => { const r = el('div', 'mp-tr'); r.append(el('span', '', k), el('em', cls || '', v)); tip.append(r); };
      fila('Facturación', copF.format(d.cop));
      fila('Ventas', numF.format(d.n));
      fila('Ticket promedio', d.n ? copF.format(d.cop / d.n) : '—');
      fila('Del total', totF ? pctF.format((d.cop / totF) * 100) + '%' : '—');
      if (d.gasto) { fila('Utilidad', copF.format(d.ganancia), d.ganancia >= 0 ? 'ag-pos' : 'ag-neg'); fila('ROAS', d.roas != null ? roasF.format(d.roas) + 'x' : '—'); }
      tip.hidden = false;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let x = px + 14, y = py - th - 10;
      if (x + tw > ancho - 8) x = px - tw - 14;
      if (y < 8) y = py + 14;
      tip.style.transform = 'translate(' + Math.max(8, x) + 'px,' + Math.min(y, alto - th - 8) + 'px)';
    }
    const marcarRank = () => rank.querySelectorAll('[data-pais]').forEach((b) => { b.classList.toggle('on', b.dataset.pais === sobre || b.dataset.pais === elegido); b.setAttribute('aria-pressed', String(b.dataset.pais === elegido)); });

    // Arrastrar, pellizcar y acercar
    const pts = new Map(); let arr = null, pinza = null, movio = false;
    const zoomEn = (nz, px, py) => {
      nz = Math.min(ZMAX, Math.max(ZMIN, nz));
      const [mx, my] = aMapa(px, py); z = nz;
      vx = mx - px / (base * z); vy = my - py / (base * z);
      if (z === 1) { vx = VISTA0[0]; vy = VISTA0[1] + (VISTA0[3] - alto / base) / 2; }
      limitar(); pintar();
    };
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); movio = false;
      if (pts.size === 1) arr = { x: e.offsetX, y: e.offsetY, vx, vy };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinza = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; arr = null; }
    });
    cv.addEventListener('pointermove', (e) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (pinza && pts.size === 2) { const [a, b] = [...pts.values()]; zoomEn(pinza.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinza.d, pinza.cx, pinza.cy); movio = true; return; }
      if (arr) {
        const dx = e.offsetX - arr.x, dy = e.offsetY - arr.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) movio = true;
        if (movio && z > 1) { vx = arr.vx - dx / (base * z); vy = arr.vy - dy / (base * z); limitar(); pintar(); cv.classList.add('arrastra'); }
        return;
      }
      const n = paisEn(e.offsetX, e.offsetY);
      if (n !== sobre) { sobre = n; marcarRank(); pintar(); }
      cv.style.cursor = n ? 'pointer' : z > 1 ? 'grab' : '';
      if (n) mostrarTip(n, e.offsetX, e.offsetY); else tip.hidden = true;
    });
    const soltar = (e) => {
      pts.delete(e.pointerId); cv.classList.remove('arrastra');
      if (arr && !movio) { const n = paisEn(e.offsetX, e.offsetY); if (n && opts.alElegir) opts.alElegir(n === elegido ? null : n); }
      if (pts.size < 2) pinza = null;
      if (!pts.size) arr = null;
    };
    cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('pointerleave', () => { if (sobre) { sobre = null; marcarRank(); pintar(); } tip.hidden = true; });
    let pistaT = 0;
    cv.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey)) { pista.classList.add('ver'); clearTimeout(pistaT); pistaT = setTimeout(() => pista.classList.remove('ver'), 1400); return; }
      e.preventDefault(); zoomEn(z * Math.exp(-e.deltaY * 0.0022), e.offsetX, e.offsetY);
    }, { passive: false });
    bMas.addEventListener('click', () => zoomEn(z * 1.6, ancho / 2, alto / 2));
    bMenos.addEventListener('click', () => zoomEn(z / 1.6, ancho / 2, alto / 2));
    bFull.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (caja.requestFullscreen) caja.requestFullscreen().catch(() => caja.classList.toggle('mp-grande'));
      else caja.classList.toggle('mp-grande');
    });
    document.addEventListener('fullscreenchange', () => { requestAnimationFrame(() => { medir(); pintar(); }); });

    // Lista de países a la derecha
    rank.addEventListener('click', (e) => { const b = e.target.closest('[data-pais]'); if (b && opts.alElegir) opts.alElegir(b.dataset.pais === elegido ? null : b.dataset.pais); });
    rank.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-pais]'); const n = b ? b.dataset.pais : null; if (n !== sobre) { sobre = n; marcarRank(); pintar(); } });
    rank.addEventListener('pointerleave', () => { sobre = null; marcarRank(); pintar(); });

    function actualizar(filas, paisElegido) {
      datos = {}; maxF = 0; totF = 0; elegido = paisElegido || null;
      (filas || []).forEach((f) => {
        if (!(f.ventas_total_cop > 0 || f.gasto > 0)) return;
        datos[f.pais] = { cop: f.ventas_total_cop || 0, n: f.ventas_total_n || 0, gasto: f.gasto || 0, ganancia: f.ganancia || 0, roas: f.roas };
        maxF = Math.max(maxF, f.ventas_total_cop || 0); totF += f.ventas_total_cop || 0;
      });
      const orden = Object.keys(datos).sort((a, b) => datos[b].cop - datos[a].cop);
      const conVentas = orden.filter((n) => datos[n].cop > 0);
      cPaises.lastChild.textContent = numF.format(conVentas.length);
      cPrin.lastChild.textContent = conVentas.length ? conVentas[0] + ' · ' + numF.format(Math.round((datos[conVentas[0]].cop / totF) * 100)) + '%' : '—';
      vacio.hidden = conVentas.length > 0;
      // Lista: utilidad (ganancia) de cada país en pesos colombianos, de mayor a menor
      rank.replaceChildren();
      const porUtil = orden.slice().sort((a, b) => datos[b].ganancia - datos[a].ganancia);
      const totU = porUtil.reduce((a, n) => a + Math.max(0, datos[n].ganancia), 0);
      const maxU = porUtil.reduce((a, n) => Math.max(a, Math.abs(datos[n].ganancia)), 0);
      if (porUtil.length) rank.append(el('p', 'mp-rt', 'Utilidad por país (COP)'));
      porUtil.forEach((n) => {
        const d = datos[n], g = d.ganancia, neg = g < 0;
        const b = el('button', 'mp-fila' + (neg ? ' mp-perd' : '')); b.type = 'button'; b.dataset.pais = n;
        b.title = 'Utilidad: ' + copF.format(g) + ' · Facturación: ' + copF.format(d.cop);
        const top = el('div', 'mp-ft');
        top.append(el('span', 'mp-cod', COD[n] || n.slice(0, 2).toUpperCase()), el('span', 'mp-nom', n), el('b', neg ? 'ag-neg' : '', copF.format(g)), el('em', '', !neg && totU ? numF.format(Math.round((g / totU) * 100)) + '%' : '—'));
        const barra = el('div', 'mp-bar'); const lleno = el('i'); lleno.style.width = (maxU ? (Math.abs(g) / maxU) * 100 : 0).toFixed(1) + '%'; barra.append(lleno);
        b.append(top, barra); rank.append(b);
      });
      if (!orden.length) rank.append(el('p', 'mp-nada', 'Ningún país con ventas o pauta en este periodo.'));
      marcarRank(); medir(); pintar(); arrancar();
    }
    return { actualizar };
  }
  window.MapaPuntos = { crear };
})();
