// ---------- Reporte diario: un día completo (ventas por hora, país, producto y anuncio) y su Excel ----------
(() => {
  const $ = (id) => document.getElementById(id), U = window.IdealabResumen.util;
  const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  const larga = (f) => { const t = new Date(f + 'T12:00:00Z').toLocaleDateString('es-CO', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
  const IVA = window.IDEALAB_REGLAS.IVA;
  let dia = hoy(), seguir = true, activa = false, ultimo = null;

  const armar = () => {
    const V = dash.data('ventas_cop').data.filter((v) => v.fecha === dia && v.valor_cop);
    const M = dash.data('meta_dias').data.filter((r) => r.fecha === dia), D = dash.data('diario').data.filter((d) => d.fecha === dia);
    const T = U.totales({ desde: dia, hasta: dia });
    const nuevo = (n) => ({ nombre: n, n: 0, cop: 0, gasto: 0, conv: 0 });
    const cierre = (x) => { const g = x.gasto * IVA; return { ...x, pauta: g, utilidad: x.cop - g, roas: g > 0 ? x.cop / g : null }; };
    const grupo = () => { const o = {}; return { de: (k, n) => (o[k] = o[k] || nuevo(n || k)), lista: () => Object.values(o).filter((x) => x.n || x.cop || x.gasto || x.conv).map(cierre).sort((a, b) => b.cop - a.cop || b.gasto - a.gasto) }; };
    const horas = Array.from({ length: 24 }, () => ({ n: 0, cop: 0 })), P = grupo(), Q = grupo(), A = grupo(); let sinHora = 0;
    const ads = {}; M.forEach((r) => { ads[r.ad_id] = r; const a = A.de(r.ad_id, r.anuncio); a.campana = r.campana; a.gasto += r.gasto || 0; a.conv += r.conversaciones || 0; const q = window.idealabProdCampana(r), x = Q.de(q); x.gasto += r.gasto || 0; x.conv += r.conversaciones || 0; });
    D.filter((d) => d.nivel === 'pais').forEach((d) => { const x = P.de(d.id); x.gasto += d.gasto; x.conv += d.conversaciones; });
    V.forEach((v) => {
      const u = v.sobrante ? 0 : 1;
      const p = P.de(v.pais); p.n += u; p.cop += v.valor_cop; const q = Q.de(window.idealabProdVenta(v)); q.n += u; q.cop += v.valor_cop;
      const a = v.sobrante ? A.de('~s', 'Sobrantes (plata sin venta)') : ads[v.ad_id] ? A.de(v.ad_id) : v.ad_id ? A.de('~o', 'Anuncios que no pautaron ese día') : A.de('~x', 'Sin anuncio (ORDER)'); a.n += u; a.cop += v.valor_cop;
      if (!u) return; if (v.hora === null || v.hora === undefined) { sinHora += 1; return; } horas[v.hora].n += 1; horas[v.hora].cop += v.valor_cop;
    });
    const NP = { arte: 'Arte', peque: 'Devo', hilo: 'Hilo', viejo: 'Devocional anterior' }, prods = Q.lista(); prods.forEach((x) => { x.nombre = NP[x.nombre] || x.nombre; });
    return { dia, T, horas, sinHora, paises: P.lista(), prods, ads: A.lista(), pauta: dia === hoy() || U.pautaCompleta({ desde: dia, hasta: dia }) };
  };

  const COLS = [['n', 'Ventas'], ['cop', 'Facturación'], ['conv', 'Conv.'], ['pauta', 'Pauta con IVA'], ['utilidad', 'Utilidad'], ['roas', 'ROAS']];
  const val = (k, v) => (v === null || v === undefined ? '—' : k === 'n' || k === 'conv' ? num.format(v) : k === 'roas' ? U.txt('roas', v) : cop.format(Math.round(v)));
  const tabla = (t, nom, filas, extra) => {
    t.replaceChildren(); const h = t.createTHead().insertRow(); [nom, ...(extra ? [extra[1]] : [])].forEach((x) => h.append(el('th', '', x))); COLS.forEach(([, n]) => h.append(el('th', 'num', n)));
    const b = t.createTBody();
    filas.forEach((f) => { const r = b.insertRow(); r.insertCell().textContent = f.nombre; if (extra) r.insertCell().textContent = f[extra[0]] || '—'; COLS.forEach(([k]) => { const c = r.insertCell(); c.className = 'num' + (k === 'utilidad' ? (f.utilidad > 0 ? ' ag-pos' : f.utilidad < 0 ? ' ag-neg' : '') : ''); c.textContent = val(k, f[k]); }); });
    if (!filas.length) { const c = b.insertRow().insertCell(); c.colSpan = COLS.length + (extra ? 2 : 1); c.textContent = 'Sin ventas ni pauta ese día.'; }
  };

  const pintar = () => {
    if (!activa) return;
    const h = hoy(); if (seguir) dia = h;
    $('dia-f').max = h; if ($('dia-f') !== document.activeElement) $('dia-f').value = dia; $('dia-sig').disabled = dia >= h;
    document.querySelectorAll('#dia-atajos [data-d]').forEach((b) => b.setAttribute('aria-pressed', String(dia === (b.dataset.d === 'hoy' ? h : U.mas(h, -1)))));
    const ok = ['ventas_cop', 'meta_dias', 'diario'].every((x) => dash.data(x).status === 'ok');
    $('dia-xls').disabled = !ok; $('dia').classList.toggle('espera', !ok);
    if (!ok) { $('dia-tit').textContent = 'Cargando…'; return; }
    const X = (ultimo = armar()), T = X.T;
    $('dia-tit').textContent = larga(dia) + (dia === h ? ' · va en curso' : '');
    $('dia-sub').textContent = (X.pauta ? '' : 'Falta la pauta guardada de este día: la utilidad y el ROAS no están completos. ') + (dia === h ? 'Las cifras cambian hasta la medianoche.' : 'Día cerrado, de 12 a. m. a 11:59 p. m.');
    const ant = U.mas(dia, -1), A = U.totales({ desde: ant, hasta: ant }, null, dia === h ? U.minutoDatos() : null), Ac = U.totales({ desde: ant, hasta: ant }), hayP = U.pautaCompleta({ desde: ant, hasta: ant });
    $('dia-k').replaceChildren(...[['ventas_total_n', 'Ventas'], ['ventas_total_cop', 'Facturación'], ['gasto_iva', 'Pauta con IVA'], ['ganancia', 'Utilidad'], ['roas', 'ROAS'], ['ticket', 'Ticket promedio'], ['costo_compra', 'Costo por venta'], ['conversaciones', 'Conversaciones']].map(([k, n]) => {
      const c = el('div', 'ag-card ag-kpi'), v = el('span', 'v', U.txt(k, T[k])), deV = U.DE_VENTAS.includes(k), b = (deV ? A : Ac)[k];
      if (k === 'ganancia') v.classList.add(T[k] >= 0 ? 'ag-pos' : 'ag-neg');
      c.append(el('span', 'lb', n), v, el('span', 's', !deV && !hayP ? 'Falta la pauta del día anterior' : 'Día anterior' + (deV && dia === h ? ' a esta hora' : '') + ': ' + U.txt(k, b === undefined ? null : b))); return c;
    }));
    // Ventas por hora
    const mx = Math.max(1, ...X.horas.map((x) => x.n)), pico = X.horas.reduce((a, x, i) => (x.n > X.horas[a].n ? i : a), 0), hc = (i) => ((i % 12) || 12) + (i < 12 ? ' am' : ' pm');
    $('dia-h').replaceChildren(...X.horas.map((x, i) => { const c = el('div', 'dh'), b = el('i'); b.style.height = (x.n / mx) * 100 + '%'; c.title = hc(i) + ': ' + num.format(x.n) + (x.n === 1 ? ' venta, ' : ' ventas, ') + cop.format(x.cop); const z = el('div', 'dh-b'); z.append(b); c.append(el('b', '', x.n ? num.format(x.n) : ''), z, el('span', '', i % 3 ? '' : hc(i))); return c; }));
    $('dia-hn').textContent = (T.n ? 'La hora más fuerte fue ' + hc(pico) + ', con ' + num.format(X.horas[pico].n) + (X.horas[pico].n === 1 ? ' venta' : ' ventas') + ' por ' + cop.format(X.horas[pico].cop) + '.' : 'Sin ventas ese día.') + (X.sinHora ? ' ' + num.format(X.sinHora) + ' ventas sin hora no salen en la gráfica.' : '');
    tabla($('dia-pais'), 'País', X.paises); tabla($('dia-ads'), 'Anuncio', X.ads, ['campana', 'Campaña']);
    const glob = window.idealabProducto.efectivo() === 'todos'; $('dia-prod-c').hidden = !glob; if (glob) tabla($('dia-prod'), 'Producto', X.prods);
  };

  // ---- Excel (.xlsx) sin librerías: un ZIP sin comprimir con sus hojas
  const xlsx = (hojas) => {
    const enc = new TextEncoder(), esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const col = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const F = [['[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + hojas.map((h, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', X + '<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + RN + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', X + '<workbook xmlns="' + NS + '" xmlns:r="' + RN + '"><sheets>' + hojas.map((h, i) => '<sheet name="' + esc(h.n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', X + '<Relationships xmlns="' + PR + '">' + hojas.map((h, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + RN + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId99" Type="' + RN + '/styles" Target="styles.xml"/></Relationships>'],
      // estilos: 0 normal · 1 título · 2 pesos · 3 dos decimales
      ['xl/styles.xml', X + '<styleSheet xmlns="' + NS + '"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;\\ #,##0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" numFmtId="2" applyNumberFormat="1"/></cellXfs></styleSheet>'],
      ...hojas.map((h, k) => ['xl/worksheets/sheet' + (k + 1) + '.xml', X + '<worksheet xmlns="' + NS + '"><cols>' + h.f[0].map((c, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (i ? 18 : 34) + '" customWidth="1"/>').join('') + '</cols><sheetData>' + h.f.map((r, y) => '<row r="' + (y + 1) + '">' + r.map((c, x) => { const v = c && typeof c === 'object' ? c.v : c, s = !y ? 1 : c && typeof c === 'object' ? c.s : 0, ref = col(x) + (y + 1); return v === null || v === undefined || v === '' ? '' : typeof v === 'number' && Number.isFinite(v) ? '<c r="' + ref + '" s="' + s + '"><v>' + v + '</v></c>' : '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>'; }).join('') + '</row>').join('') + '</sheetData></worksheet>'])];
    const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const u = (n, l) => { const a = []; for (let i = 0; i < l; i++) a.push((n >>> (8 * i)) & 255); return a; }, partes = [], dir = []; let pos = 0;
    F.forEach(([n, x]) => { const N = enc.encode(n), B = enc.encode(x), c = crc(B), com = [...u(20, 2), ...u(2048, 2), ...u(0, 2), ...u(0, 2), ...u(33, 2), ...u(c, 4), ...u(B.length, 4), ...u(B.length, 4), ...u(N.length, 2), ...u(0, 2)]; const L = new Uint8Array([...u(0x04034b50, 4), ...com]); partes.push(L, N, B); dir.push(new Uint8Array([...u(0x02014b50, 4), ...u(20, 2), ...com, ...u(0, 2), ...u(0, 2), ...u(0, 2), ...u(0, 4), ...u(pos, 4)]), N); pos += L.length + N.length + B.length; });
    const tam = dir.reduce((a, x) => a + x.length, 0);
    return new Blob([...partes, ...dir, new Uint8Array([...u(0x06054b50, 4), ...u(0, 4), ...u(F.length, 2), ...u(F.length, 2), ...u(tam, 4), ...u(pos, 4), ...u(0, 2)])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };
  $('dia-xls').addEventListener('click', () => {
    if (!ultimo) return; const X = ultimo, T = X.T, m = (v) => ({ v: v === null ? null : Math.round(v), s: 2 }), r2 = (v) => ({ v: v === null ? null : Math.round(v * 100) / 100, s: 3 });
    const cab = ['Ventas', 'Facturación COP', 'Conversaciones', 'Pauta con IVA', 'Utilidad', 'ROAS'], fila = (f) => [f.n, m(f.cop), f.conv, m(f.pauta), m(f.utilidad), r2(f.roas)];
    const glob = window.idealabProducto.efectivo(), H = [
      { n: 'Resumen', f: [['Reporte del ' + X.dia, 'Valor'], ['Producto', { todos: 'Global', arte: 'Arte', peque: 'Devo', hilo: 'Hilo' }[glob]], ['Ventas', T.n], ['Facturación COP', m(T.cop)], ['Pauta con IVA', m(T.gasto_iva)], ['Utilidad (ventas − pauta)', m(T.ganancia)], ['ROAS', r2(T.roas)], ['Ticket promedio', m(T.ticket)], ['Costo por venta', m(T.costo_compra)], ['Conversaciones', T.conv], ...(X.dia === hoy() ? [['Nota', 'El día va en curso']] : []), ...(X.pauta ? [] : [['Nota', 'Falta la pauta guardada de este día']])] },
      { n: 'Por hora', f: [['Hora', 'Ventas', 'Facturación COP'], ...X.horas.map((x, i) => [String(i).padStart(2, '0') + ':00', x.n, m(x.cop)])] },
      { n: 'Por país', f: [['País', ...cab], ...X.paises.map((f) => [f.nombre, ...fila(f)])] },
      ...(glob === 'todos' ? [{ n: 'Por producto', f: [['Producto', ...cab], ...X.prods.map((f) => [f.nombre, ...fila(f)])] }] : []),
      { n: 'Por anuncio', f: [['Anuncio', 'Campaña', ...cab], ...X.ads.map((f) => [f.nombre, f.campana || '', ...fila(f)])] }];
    const a = el('a'); a.href = URL.createObjectURL(xlsx(H)); a.download = 'reporte-' + X.dia + (glob === 'todos' ? '' : '-' + { arte: 'arte', peque: 'devo', hilo: 'hilo' }[glob]) + '.xlsx'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });

  const poner = (f) => { const h = hoy(); dia = f > h ? h : f; seguir = dia === h; pintar(); };
  $('dia-f').addEventListener('change', (e) => { if (e.target.value && e.target.validity.valid) poner(e.target.value); });
  $('dia-ant').addEventListener('click', () => poner(U.mas(dia, -1))); $('dia-sig').addEventListener('click', () => poner(U.mas(dia, 1)));
  $('dia-atajos').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) poner(b.dataset.d === 'hoy' ? hoy() : U.mas(hoy(), -1)); });
  document.addEventListener('idealab-vista', (e) => { activa = e.detail === 'dia'; pintar(); });
  dash.onData(pintar);
})();
