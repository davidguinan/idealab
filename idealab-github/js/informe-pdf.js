/* Informe de Gaby (Campañas) en PDF: 3 páginas tamaño carta, fondo blanco, para imprimir.
   Se arma con los datos que Gaby deja en su informe (r.datos) y se convierte a PDF con html2canvas + jsPDF.
   Si un informe viejo no trae alguna sección, esa sección simplemente no sale. */
(function () {
  const NAVY = '#0f1b3d', TEAL = '#10b3a0', AMBER = '#f2b705', RED = '#e5484d', GREEN = '#16a34a', GRAY = '#64748b', LINE = '#e2e8f0';
  const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rich = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
  const m = (n) => (num(n) == null ? '–' : (n < 0 ? '−$' : '$') + Math.round(Math.abs(n)).toLocaleString('es-CO'));
  const corto = (n) => { if (num(n) == null) return '–'; const a = Math.abs(n), s = n < 0 ? '−' : ''; return a >= 1e6 ? s + '$' + (a / 1e6).toFixed(2).replace('.', ',') + ' M' : s + '$' + Math.round(a / 1e3) + ' mil'; };
  const r2 = (x) => (num(x) == null ? '–' : x.toFixed(2).replace('.', ','));
  const col = (x) => (num(x) == null ? GRAY : x >= 2 ? GREEN : x <= 1.1 ? RED : AMBER);
  const pct = (a, b) => (num(a) == null || !num(b) ? null : ((a - b) / b) * 100);
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const diaCorto = (f) => { const x = String(f || '').match(/(\d{4})-(\d{2})-(\d{2})/); return x ? +x[3] + ' ' + MES[+x[2] - 1] : esc(f); };
  const diaLargo = (f) => { const x = String(f || '').match(/(\d{4})-(\d{2})-(\d{2})/); return x ? +x[3] + ' ' + MES[+x[2] - 1] + ' ' + x[1] : esc(f); };
  const hora12 = (hhmm) => { const x = String(hhmm || '').match(/(\d{1,2}):(\d{2})/); if (!x) return ''; let h = +x[1]; const ap = h >= 12 ? 'p. m.' : 'a. m.'; h = h % 12 || 12; return h + ':' + x[2] + ' ' + ap; };
  const fechaHora = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; return new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d); };

  // ---------- Gráficas (SVG) ----------
  const gDias = (dias) => {
    const W = 700, top = 34, bot = 196, left = 50, ph = bot - top, n = dias.length, gw = (W - left - 10) / n, bw = Math.min(26, gw / 2 - 4);
    const mxv = Math.max(...dias.map((d) => Math.max(d.ventas_cop || 0, d.gasto_iva || 0)), 1), mx = Math.ceil(mxv / 4e5) * 4e5;
    let s = '<svg viewBox="0 0 ' + W + ' 250" width="100%">';
    for (let v = 0; v <= mx; v += mx / 4) { const y = bot - (v / mx) * ph; s += '<line x1="' + left + '" x2="' + (W - 6) + '" y1="' + y + '" y2="' + y + '" stroke="' + LINE + '"/><text x="' + (left - 6) + '" y="' + (y + 3) + '" font-size="9" fill="' + GRAY + '" text-anchor="end">' + (v ? corto(v) : '0') + '</text>'; }
    dias.forEach((d, i) => {
      const cx = left + gw * i + gw / 2, hv = ((d.ventas_cop || 0) / mx) * ph, hg = ((d.gasto_iva || 0) / mx) * ph, op = d.parcial ? ' opacity="0.55"' : '';
      s += '<rect x="' + (cx - bw - 1) + '" y="' + (bot - hv) + '" width="' + bw + '" height="' + hv + '" rx="3" fill="' + TEAL + '"' + op + '/>';
      s += '<rect x="' + (cx + 1) + '" y="' + (bot - hg) + '" width="' + bw + '" height="' + hg + '" rx="3" fill="' + AMBER + '"' + op + '/>';
      const g = d.ganancia; if (num(g) != null) s += '<text x="' + cx + '" y="' + (bot - Math.max(hv, hg) - 7) + '" font-size="10" font-weight="700" fill="' + (g >= 0 ? GREEN : RED) + '" text-anchor="middle">' + (g >= 0 ? '+' + corto(g).slice(1) : corto(g)) + '</text>';
      s += '<text x="' + cx + '" y="' + (bot + 15) + '" font-size="10" fill="' + NAVY + '" text-anchor="middle">' + diaCorto(d.fecha) + (d.parcial ? '*' : '') + '</text>';
      s += '<circle cx="' + (cx - 17) + '" cy="' + (bot + 29) + '" r="3.5" fill="' + col(d.roas) + '"/><text x="' + (cx - 10) + '" y="' + (bot + 32) + '" font-size="10" font-weight="700" fill="' + NAVY + '">' + r2(d.roas) + 'x</text>';
    });
    return s + '</svg>';
  };
  const gPaises = (P) => {
    const W = 330, H = P.length * 42 + 30, left = 74, x1 = W - 34, mx = 2.5, X = (v) => left + (Math.min(Math.max(v, 0), mx) / mx) * (x1 - left);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%">';
    [[1.1, RED, '1,1'], [2, GREEN, '2']].forEach(([r, c, l]) => { s += '<line x1="' + X(r) + '" x2="' + X(r) + '" y1="6" y2="' + (H - 22) + '" stroke="' + c + '" stroke-dasharray="3 3"/><text x="' + X(r) + '" y="' + (H - 10) + '" font-size="9" fill="' + c + '" text-anchor="middle">' + l + '</text>'; });
    P.forEach((p, i) => {
      const y = 12 + i * 42;
      s += '<text x="' + (left - 8) + '" y="' + (y + 16) + '" font-size="10.5" font-weight="700" fill="' + NAVY + '" text-anchor="end">' + esc(p.pais) + '</text>';
      if (num(p.roas_hoy) != null) s += '<rect x="' + left + '" y="' + y + '" width="' + Math.max(X(p.roas_hoy) - left, 1.5) + '" height="12" rx="2" fill="' + NAVY + '"/><text x="' + (X(p.roas_hoy) + 4) + '" y="' + (y + 10) + '" font-size="9.5" font-weight="700" fill="' + NAVY + '">' + r2(p.roas_hoy) + '</text>';
      else s += '<text x="' + (left + 2) + '" y="' + (y + 10) + '" font-size="9" fill="' + GRAY + '">sin pauta hoy</text>';
      if (num(p.roas_mes) != null) s += '<rect x="' + left + '" y="' + (y + 15) + '" width="' + Math.max(X(p.roas_mes) - left, 1.5) + '" height="12" rx="2" fill="' + TEAL + '" opacity="0.45"/><text x="' + (X(p.roas_mes) + 4) + '" y="' + (y + 25) + '" font-size="9.5" fill="' + GRAY + '">' + r2(p.roas_mes) + '</text>';
    });
    return s + '</svg>';
  };
  const gCampanas = (C) => {
    const orden = C.filter((c) => num(c.ganancia) != null).slice().sort((a, b) => b.ganancia - a.ganancia);
    const pos = orden.filter((c) => c.ganancia >= 0).slice(0, 5), neg = orden.filter((c) => c.ganancia < 0).slice(-4);
    const L = pos.concat(neg); if (!L.length) return '';
    const W = 330, rh = 19, H = L.length * rh + 8, mid = 215, mx = Math.max(...L.map((c) => Math.abs(c.ganancia)), 1), sc = 72 / mx;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%"><line x1="' + mid + '" x2="' + mid + '" y1="0" y2="' + H + '" stroke="' + LINE + '"/>';
    L.forEach((c, i) => {
      const y = 4 + i * rh, w = Math.abs(c.ganancia) * sc, k = c.ganancia >= 0 ? GREEN : RED, x = c.ganancia >= 0 ? mid : mid - w;
      const nm = String(c.nombre || ''); s += '<text x="2" y="' + (y + 11) + '" font-size="8.6" fill="' + NAVY + '">' + esc(nm.length > 30 ? nm.slice(0, 29) + '…' : nm) + '</text>';
      s += '<rect x="' + x + '" y="' + (y + 2) + '" width="' + Math.max(w, 1.5) + '" height="11" rx="2" fill="' + k + '" opacity="0.85"/>';
      s += '<text x="' + (c.ganancia >= 0 ? mid + w + 3 : mid + 3) + '" y="' + (y + 11) + '" font-size="8.6" font-weight="700" fill="' + k + '">' + corto(c.ganancia) + '</text>';
    });
    return s + '</svg>';
  };
  const gCreativos = (C) => {
    const L = C.filter((c) => num(c.roas) != null).slice().sort((a, b) => b.roas - a.roas).slice(0, 12);
    const W = 700, rh = 19, H = L.length * rh + 22, left = 100, x1 = 520, mx = Math.max(2.2, ...L.map((c) => c.roas)), X = (v) => left + (v / mx) * (x1 - left);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%">';
    [[1.1, RED, '1,1'], [1.8, GREEN, '1,8']].forEach(([r, c, l]) => { s += '<line x1="' + X(r) + '" x2="' + X(r) + '" y1="0" y2="' + (H - 16) + '" stroke="' + c + '" stroke-dasharray="3 3"/><text x="' + X(r) + '" y="' + (H - 4) + '" font-size="9" fill="' + c + '" text-anchor="middle">' + l + '</text>'; });
    s += '<text x="' + (x1 + 30) + '" y="10" font-size="9" fill="' + GRAY + '">gasto con IVA</text>';
    L.forEach((c, i) => {
      const y = 14 + i * rh, k = c.roas >= 1.8 ? GREEN : c.roas > 1.1 ? AMBER : RED;
      s += '<text x="' + (left - 8) + '" y="' + (y + 10) + '" font-size="10" font-weight="700" fill="' + NAVY + '" text-anchor="end">' + esc(c.creativo) + '</text>';
      s += '<rect x="' + left + '" y="' + y + '" width="' + Math.max(X(c.roas) - left, 2) + '" height="12" rx="2" fill="' + k + '"/><text x="' + (X(c.roas) + 4) + '" y="' + (y + 10) + '" font-size="9.5" font-weight="700" fill="' + NAVY + '">' + r2(c.roas) + '</text>';
      s += '<text x="' + (x1 + 30) + '" y="' + (y + 10) + '" font-size="9.5" fill="' + GRAY + '">' + corto(c.gasto_iva) + '</text>';
    });
    return s + '</svg>';
  };
  const spark = (v) => {
    v = (v || []).map((x) => (num(x) == null ? null : x)); const W = 96, H = 26, mx = 3.5, n = Math.max(v.length, 2);
    const P = v.map((x, i) => (x == null ? null : [4 + (i * (W - 8)) / (n - 1), H - 3 - (Math.min(x, mx) / mx) * (H - 6)]));
    const y11 = H - 3 - (1.1 / mx) * (H - 6), y2 = H - 3 - (2 / mx) * (H - 6), pts = P.filter(Boolean).map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    return '<svg width="' + W + '" height="' + H + '"><line x1="0" x2="' + W + '" y1="' + y11 + '" y2="' + y11 + '" stroke="' + RED + '" stroke-width=".6" stroke-dasharray="2 2"/><line x1="0" x2="' + W + '" y1="' + y2 + '" y2="' + y2 + '" stroke="' + GREEN + '" stroke-width=".6" stroke-dasharray="2 2"/>'
      + '<polyline points="' + pts + '" fill="none" stroke="' + NAVY + '" stroke-width="1.2"/>' + P.map((p, i) => (p ? '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.2" fill="' + col(v[i]) + '"/>' : '')).join('') + '</svg>';
  };

  const CSS = `
@font-face{font-family:'IL Sans';src:url(fonts/DMSans-Regular.ttf);font-weight:400}
@font-face{font-family:'IL Sans';src:url(fonts/DMSans-Bold.ttf);font-weight:700}
.ipdf,.ipdf *{box-sizing:border-box;margin:0;padding:0}
.ipdf{font-family:'IL Sans',Inter,Arial,sans-serif;color:${NAVY};background:#fff;font-size:10.5px;line-height:1.4}
.ipdf .page{width:816px;height:1056px;padding:43px 48px 38px;position:relative;overflow:hidden;background:#fff}
.ipdf .hdr{display:flex;align-items:center;gap:18px;padding-bottom:10px}
.ipdf .raya{height:3px;background:linear-gradient(90deg,${NAVY},${NAVY} 60%,#f97316,#fbbf24)}
.ipdf .who{flex:1}.ipdf .dep{font-size:8.5px;text-transform:uppercase;letter-spacing:1px;color:${TEAL};font-weight:700}.ipdf .cargo{font-size:14px;font-weight:700}
.ipdf .when{text-align:right;font-size:9px;color:${GRAY}}.ipdf .when b{color:${NAVY};font-size:10.5px}
.ipdf h2{font-size:12.5px;margin:16px 0 8px;display:flex;align-items:center;gap:8px}
.ipdf h2 .n{background:${NAVY};color:#fff;width:18px;height:18px;border-radius:50%;font-size:10px;display:inline-flex;align-items:center;justify-content:center}
.ipdf h2 small{font-weight:400;color:${GRAY};font-size:9.5px}
.ipdf .lead{font-size:11.5px;background:#f8fafc;border-left:4px solid ${TEAL};padding:9px 12px;margin-top:14px;border-radius:0 6px 6px 0}
.ipdf .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px}
.ipdf .kpi{border:1px solid ${LINE};border-radius:8px;padding:9px 11px}.ipdf .kt{font-size:9px;color:${GRAY};text-transform:uppercase;letter-spacing:.6px}
.ipdf .kv{font-size:19px;font-weight:700;margin:2px 0}.ipdf .ks{font-size:9px;color:${GRAY}}.ipdf .kd{font-size:9.5px;font-weight:700;margin-top:3px}
.ipdf .ver{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.ipdf .chip{border-radius:20px;padding:4px 10px;font-size:9.5px;font-weight:700}.ipdf .ok{background:#dcfce7;color:#166534}.ipdf .warn{background:#fef3c7;color:#92400e}.ipdf .bad{background:#fee2e2;color:#991b1b}.ipdf .neu{background:#f1f5f9;color:${NAVY}}
.ipdf .dec{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.ipdf .dc{border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:10px}.ipdf .dc .big{font-size:24px;font-weight:700}.ipdf .dc .l{font-size:10px;font-weight:700}.ipdf .dc .s{font-size:9px;color:${GRAY}}
.ipdf .al{display:grid;grid-template-columns:78px 170px 104px 1fr;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid ${LINE}}
.ipdf .tag{font-size:9px;font-weight:700;border-radius:4px;padding:3px 6px;text-align:center}.ipdf .tag.apagar{background:#fee2e2;color:#991b1b}.ipdf .tag.subir,.ipdf .tag.escalar{background:#dcfce7;color:#166534}.ipdf .tag.vigilar{background:#fef3c7;color:#92400e}
.ipdf .nm{font-weight:700;font-size:9.8px}.ipdf .pa{font-size:9px;color:${GRAY}}.ipdf .spl{font-size:7.5px;color:${GRAY};text-align:center}.ipdf .tx{font-size:9.8px}
.ipdf .meta{border:1px solid ${LINE};border-radius:8px;padding:11px 13px}
.ipdf .bar{height:12px;background:#f1f5f9;border-radius:6px;overflow:hidden;margin:7px 0}.ipdf .bar div{height:100%;background:linear-gradient(90deg,${TEAL},#5eead4)}
.ipdf .mrow{display:flex;justify-content:space-between;font-size:9.8px}
.ipdf .card{border:1px solid ${LINE};border-radius:8px;padding:10px 12px}.ipdf .card h3{font-size:10.5px;margin-bottom:2px}.ipdf .card .sub{font-size:9px;color:${GRAY};margin-bottom:6px}
.ipdf .legend{display:flex;gap:14px;font-size:9px;color:${GRAY};margin-bottom:4px}.ipdf .legend i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:4px;vertical-align:-1px}
.ipdf .two{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
.ipdf table{width:100%;border-collapse:collapse;font-size:9.6px}.ipdf th{text-align:left;font-size:8.5px;color:${GRAY};text-transform:uppercase;letter-spacing:.5px;padding:4px;border-bottom:1.5px solid ${NAVY}}
.ipdf td{padding:5px 4px;border-bottom:1px solid ${LINE};vertical-align:top}.ipdf td.num{text-align:right}
.ipdf .recs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}
.ipdf .rec{border-radius:8px;padding:10px 12px;background:#f0fdfa;border:1px solid #99f6e4}.ipdf .rec .k{font-size:8.5px;font-weight:700;color:${TEAL};text-transform:uppercase;letter-spacing:.6px}.ipdf .rec .t{font-size:11px;font-weight:700;margin:3px 0}.ipdf .rec .d{font-size:9.5px}
.ipdf .chk{list-style:none}.ipdf .chk li{display:grid;grid-template-columns:18px 1fr;gap:6px;padding:4px 0;border-bottom:1px solid ${LINE};font-size:9.6px}
.ipdf .mk{font-weight:700;font-size:12px}
.ipdf .ftr{position:absolute;bottom:24px;left:48px;right:48px;border-top:1px solid ${LINE};padding-top:5px;font-size:8px;color:${GRAY}}`;

  const armar = (r) => {
    const d = r.datos || {}, A = d.ayer || {}, M = d.meta || null, V = d.verificacion || {};
    const camp = d.campanas || [], porId = {}; camp.forEach((c) => { porId[c.id] = c; });
    const nombres = (L) => (L || []).map((x) => (typeof x === 'string' ? (porId[x] && porId[x].nombre) || x : x && (x.nombre || x.id))).filter(Boolean);
    const corteH = String(d.corte || '').split(/[ T]/)[1] || '';
    const pag = (n, cuerpo) => '<div class="page"><div class="hdr"><div class="who"><div class="dep">Analítica · Campañas</div><div class="cargo">Gaby — Analista de campañas</div></div>'
      + '<div class="when"><div><b>Informe del ' + diaLargo(d.fecha || r.fecha) + '</b></div><div>Generado ' + esc(fechaHora(r.fecha)) + '</div><div>' + (corteH ? 'Datos hasta ' + hora12(corteH) + ' · ' : '') + 'Pág. ' + n + ' de 3</div></div></div><div class="raya"></div>'
      + cuerpo + '<div class="ftr">Informe de campañas de Gaby · N.º ' + esc(r.id) + (corteH ? ' · * día en curso, parcial hasta las ' + hora12(corteH) : '') + '</div></div>';
    let s1 = '', s2 = '', s3 = '', h = 0;
    const H2 = (t, sub) => '<h2><span class="n">' + (++h) + '</span>' + t + (sub ? ' <small>' + sub + '</small>' : '') + '</h2>';

    // --- Página 1
    if (d.frase) s1 += '<div class="lead"><b>En una frase:</b> ' + rich(d.frase) + '</div>';
    const kpi = (t, v, sub, dl, bueno) => '<div class="kpi"><div class="kt">' + t + '</div><div class="kv">' + v + '</div><div class="ks">' + sub + '</div>' + (dl ? '<div class="kd" style="color:' + (bueno ? GREEN : RED) + '">' + dl + '</div>' : '') + '</div>';
    const dlt = (a, b, txt, masEsBueno) => { const p = pct(a, b); if (p == null) return ['', true]; return [(p >= 0 ? '▲ ' : '▼ ') + Math.abs(p).toFixed(0) + ' % ' + txt, masEsBueno ? p >= 0 : p <= 0]; };
    const k1 = dlt(d.gasto_iva_cop, A.gasto_iva, 'vs ayer', false), k2 = dlt(d.ventas_cop, A.ventas_cop, 'vs ayer', true), k4 = dlt(d.ganancia, A.ganancia, 'vs ayer', true);
    s1 += '<div class="kpis">'
      + kpi('Gasto con IVA', m(d.gasto_iva_cop), 'ayer ' + m(A.gasto_iva), k1[0], k1[1])
      + kpi('Ventas', m(d.ventas_cop), (d.num_ventas != null ? d.num_ventas + ' ventas' : '') + (A.num_ventas != null ? ' · ayer ' + A.num_ventas : ''), k2[0], k2[1])
      + kpi('ROAS', r2(d.roas) + 'x', 'ayer ' + r2(A.roas) + 'x' + (num(d.roas_7d) != null ? ' · 7 días ' + r2(d.roas_7d) + 'x' : ''), num(d.roas) != null && num(A.roas) != null ? (d.roas >= A.roas ? '▲ mejor que ayer' : '▼ peor que ayer') : '', num(d.roas) != null && num(A.roas) != null && d.roas >= A.roas)
      + kpi('Ganancia del día', m(d.ganancia), 'ayer ' + m(A.ganancia), k4[0], k4[1]) + '</div>';
    let chips = '';
    if (A.fecha && num(A.roas) != null) {
      let t = 'Cierre real de ayer (' + diaCorto(A.fecha) + ', 24 h): ' + (A.num_ventas != null ? A.num_ventas + ' ventas · ' : '') + m(A.ventas_cop) + ' · gasto ' + m(A.gasto_iva) + ' · ROAS ' + r2(A.roas);
      if (num(A.roas_al_corte) != null) t += ' (a las 9:30 p. m. iba en ' + r2(A.roas_al_corte) + ')';
      chips += '<span class="chip neu">' + esc(t) + '</span>';
    }
    if (V.gasto_ok != null) chips += '<span class="chip ' + (V.gasto_ok ? 'ok">✓ Gasto Meta = Dashboard' : 'bad">✗ Gasto Meta ≠ Dashboard') + '</span>';
    if (V.ventas_ok != null) chips += '<span class="chip ' + (V.ventas_ok ? 'ok">✓ Ventas Excel = Dashboard' : 'bad">✗ Ventas Excel ≠ Dashboard') + '</span>';
    (V.avisos || []).slice(0, 2).forEach((a) => { chips += '<span class="chip warn">⚠ ' + esc(a) + '</span>'; });
    if (chips) s1 += '<div class="ver">' + chips + '</div>';

    const nA = nombres(d.apagar), nS = nombres(d.subir), nE = nombres(d.escalar);
    const dc = (bg, c, L, t, regla) => '<div class="dc" style="background:' + bg + '"><div class="big" style="color:' + c + '">' + L.length + '</div><div><div class="l">' + t + '</div><div class="s">' + (L.length ? esc(L.join(' · ')) : regla + ': ninguna') + '</div></div></div>';
    s1 += H2('Decisiones de hoy', 'días completos de 24 h + hoy hasta las 9:30 p. m.') + '<div class="dec">'
      + dc('#fef2f2', RED, nA, 'Apagar', '2 días completos ≤ 1,1 + hoy ≤ 1,1')
      + dc('#f0fdf4', GREEN, nS, 'Subir presupuesto', '1 día completo ≥ 2 + hoy ≥ 2')
      + dc('#eff6ff', '#2563eb', nE, 'Escalar', '2 días completos ≥ 2 + hoy ≥ 2') + '</div>';
    const al = (d.alertas || []).slice(0, 5);
    if (al.length) {
      const TAG = { apagar: 'Apagar si…', subir: 'Subir si…', escalar: 'Escalar si…', vigilar: 'Vigilar' };
      s1 += H2('Mañana decide', 'las campañas que más importan mañana (máx. 5)') + al.map((a) => {
        const k = TAG[a.accion] ? a.accion : 'vigilar';
        return '<div class="al"><div class="tag ' + k + '">' + TAG[k] + '</div><div><div class="nm">' + esc(a.nombre) + '</div><div class="pa">' + esc([a.pais, a.tipo].filter(Boolean).join(' · ')) + '</div></div>'
          + '<div>' + spark(a.racha) + '<div class="spl">últimos ' + (a.racha || []).length + ' días</div></div><div class="tx">' + rich(a.texto) + '</div></div>';
      }).join('');
    }
    if (M && num(M.objetivo_socios)) {
      const p = Math.max(0, Math.min(100, ((M.va_socios || 0) / M.objetivo_socios) * 100));
      s1 += H2('Meta del mes', 'para socios') + '<div class="meta"><div class="mrow"><span><b>' + m(M.va_socios) + '</b> de ' + m(M.objetivo_socios) + '</span><b>' + p.toFixed(0) + ' %</b></div><div class="bar"><div style="width:' + p + '%"></div></div>'
        + '<div class="mrow"><span>Faltan <b>' + m(M.falta) + '</b>' + (M.dias_restantes != null ? ' en ' + M.dias_restantes + ' días' : '') + '</span><span>Necesario <b>' + m(M.ritmo_necesario) + '/día</b> · ritmo actual <b style="color:' + ((M.ritmo_actual || 0) >= (M.ritmo_necesario || 0) ? GREEN : RED) + '">' + m(M.ritmo_actual) + '/día</b></span></div>'
        + (M.proyeccion ? '<div class="mrow" style="margin-top:4px;color:' + GRAY + '"><span></span><span>' + esc(M.proyeccion) + '</span></div>' : '') + '</div>';
    }

    // --- Página 2
    if ((d.dias || []).length) s2 += H2('Día a día', 'lo que entró vs. lo que costó la pauta · número encima = ganancia del día · ROAS abajo')
      + '<div class="card"><div class="legend"><span><i style="background:' + TEAL + '"></i>Ventas</span><span><i style="background:' + AMBER + '"></i>Pauta con IVA</span><span><i style="background:' + GREEN + ';border-radius:50%"></i>ROAS ≥ 2</span><span><i style="background:' + AMBER + ';border-radius:50%"></i>entre 1,1 y 2</span><span><i style="background:' + RED + ';border-radius:50%"></i>ROAS ≤ 1,1</span></div>' + gDias(d.dias.slice(-7)) + '</div>';
    const P = (d.paises || []).slice(0, 6), gc = gCampanas(camp);
    if (P.length || gc) s2 += '<div class="two">' + (P.length ? '<div class="card"><h3>ROAS por país</h3><div class="sub">barra oscura = hoy · barra clara = mes</div>' + gPaises(P) + '</div>' : '<div></div>')
      + (gc ? '<div class="card"><h3>Ganancia de hoy por campaña</h3><div class="sub">las que más ganan y las que más pierden</div>' + gc + '</div>' : '') + '</div>';
    if (P.length) s2 += H2('Por país') + '<table><tr><th>País</th><th>ROAS hoy</th><th>ROAS ayer</th><th>ROAS mes</th><th style="text-align:right">Utilidad del mes</th></tr>'
      + P.map((p) => '<tr><td><b>' + esc(p.pais) + '</b></td><td style="color:' + col(p.roas_hoy) + '">' + r2(p.roas_hoy) + '</td><td>' + r2(p.roas_ayer) + '</td><td style="color:' + col(p.roas_mes) + '">' + r2(p.roas_mes) + '</td><td class="num">' + m(p.utilidad_mes) + '</td></tr>').join('') + '</table>';
    if (d.lectura_paises) s2 += '<div class="lead" style="margin-top:12px"><b>Lectura:</b> ' + rich(d.lectura_paises) + '</div>';

    // --- Página 3
    if ((d.creativos || []).length) s3 += H2('Qué ads subir', 'creativos de los últimos 14 días, todos los países') + '<div class="card">' + gCreativos(d.creativos) + '</div>';
    const rec = (d.recomendaciones || []).slice(0, 3);
    if (rec.length) s3 += '<div class="recs">' + rec.map((x, i) => '<div class="rec"><div class="k">Prioridad ' + (i + 1) + '</div><div class="t">' + rich(x.titulo) + '</div><div class="d">' + rich(x.texto) + '</div></div>').join('') + '</div>';
    const ac = (d.aciertos || []).slice(0, 5), ap = (d.aprendi || []).slice(0, 10);
    if (ac.length || ap.length) s3 += '<div class="two">'
      + '<div class="card"><h3>¿Acerté la última vez?</h3><div class="sub">lo que pronostiqué vs. el cierre real de 24 h</div><ul class="chk">' + (ac.length ? ac.map((x) => '<li><span class="mk" style="color:' + (x.ok ? GREEN : RED) + '">' + (x.ok ? '✓' : '✗') + '</span><span>' + rich(x.texto) + '</span></li>').join('') : '<li><span></span><span>Sin pronóstico anterior para comparar.</span></li>') + '</ul></div>'
      + '<div class="card"><h3>Lo que aprendí</h3><div class="sub">ya quedó en mi memoria · máx. 10 líneas</div><ul class="chk">' + ap.map((x) => '<li><span class="mk" style="color:' + TEAL + '">→</span><span>' + rich(x) + '</span></li>').join('') + '</ul></div></div>';
    const cb = (d.cambios || []).slice(0, 6);
    if (cb.length) s3 += H2('Cambios que detecté', 'los que hicieron ustedes, recomendados o no · los sigo para aprender')
      + '<table><tr><th>Cuándo</th><th>Campaña</th><th>Cambio</th><th>Qué pasó después</th></tr>' + cb.map((x) => '<tr><td>' + esc(x.cuando) + '</td><td><b>' + esc(x.campana) + '</b></td><td>' + rich(x.cambio) + '</td><td>' + rich(x.despues) + '</td></tr>').join('') + '</table>';

    return '<style>' + CSS + '</style><div class="ipdf">' + pag(1, s1) + pag(2, s2) + pag(3, s3) + '</div>';
  };

  // ---------- Carga de librerías ----------
  const cargar = (glob, fuentes) => new Promise((ok, mal) => {
    if (window[glob]) return ok(window[glob]);
    const probar = (i) => {
      if (i >= fuentes.length) { mal(new Error('No se pudo cargar el generador de PDF (revisa la conexión).')); return; }
      const sc = document.createElement('script'); sc.src = fuentes[i];
      sc.onload = () => (window[glob] ? ok(window[glob]) : probar(i + 1)); sc.onerror = () => { sc.remove(); probar(i + 1); };
      document.head.appendChild(sc);
    };
    probar(0);
  });

  const generar = async (r) => {
    const [{ jsPDF }, h2c] = await Promise.all([
      cargar('jspdf', ['jspdf.umd.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js']),
      cargar('html2canvas', ['html2canvas.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js']),
    ]);
    const caja = document.createElement('div');
    caja.style.cssText = 'position:fixed;left:-10000px;top:0;width:816px;z-index:-1;background:#fff';
    caja.innerHTML = armar(r); document.body.appendChild(caja);
    try {
      if (document.fonts && document.fonts.load) { try { await Promise.all([document.fonts.load("400 12px 'IL Sans'"), document.fonts.load("700 12px 'IL Sans'")]); } catch (e) {} }
      const doc = new jsPDF({ unit: 'pt', format: 'letter' }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
      const pags = caja.querySelectorAll('.page');
      for (let i = 0; i < pags.length; i++) {
        const cv = await h2c(pags[i], { scale: 2.2, backgroundColor: '#ffffff', logging: false, useCORS: true });
        if (i) doc.addPage();
        doc.addImage(cv.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, W, H);
      }
      const f = String((r.datos && r.datos.fecha) || '').slice(0, 10) || 'informe';
      doc.save('Informe Gaby Campanas ' + f + '.pdf');
    } finally { caja.remove(); }
  };

  window.idealabInformePDF = { generar, armar };
})();
