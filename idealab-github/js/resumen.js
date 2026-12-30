// ---------- Resumen: «¿Estoy ganando dinero?», comparación con el periodo anterior, ticket, costo por venta y mapa de calor ----------
// Todo sale de los mismos cálculos de la app (diario y ventas_cop). Si falta un dato para comparar, se dice; no se inventa.
window.IdealabResumen = (() => {
  const $ = (id) => document.getElementById(id);
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const d1 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
  const d2 = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fecha = (f) => Number(f.slice(8, 10)) + ' ' + MES[Number(f.slice(5, 7)) - 1];
  const mas = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const nDias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5) + 1;
  const finMes = (ym) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const mesAntes = (f) => mas(f.slice(0, 8) + '01', -1).slice(0, 7);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };

  // ---- Periodo anterior: el mismo largo, justo antes. «Este mes» se compara con los mismos días del mes pasado.
  const anterior = (p, rapido) => {
    if (rapido === 'mes') { const m = mesAntes(p.desde), f = finMes(m); return { desde: m + '-01', hasta: m + '-' + String(Math.min(Number(p.hasta.slice(8, 10)), f)).padStart(2, '0') }; }
    if (rapido === 'mesant') { const m = mesAntes(p.desde); return { desde: m + '-01', hasta: m + '-' + finMes(m) }; }
    const n = nDias(p.desde, p.hasta); return { desde: mas(p.desde, -n), hasta: mas(p.desde, -1) };
  };

  // Días de los que sí hay pauta guardada o en vivo (de todos los productos)
  let memoA = null, memoB = null, memoS = new Set();
  const diasConPauta = () => {
    const a = dash.crudo('meta_diario'), b = dash.crudo('meta_vivo');
    if (a !== memoA || b !== memoB) { memoA = a; memoB = b; memoS = new Set([...a, ...b].map((r) => r.fecha).filter(Boolean)); }
    return memoS;
  };
  const pautaCompleta = (r) => {
    const s = diasConPauta(), V = window.idealabVivoRango;
    for (let f = r.desde; f <= r.hasta; f = mas(f, 1)) if (!s.has(f) && !(V && f >= V.desde && f <= V.hasta)) return false;
    return true;
  };

  // Totales de un rango. corte = minutos del día hasta donde se cuentan las ventas del último día (para comparar «a esta hora»)
  const totales = (r, pais, corte) => {
    const IVA = window.IDEALAB_REGLAS.IVA;
    const t = { n: 0, cop: 0, copVentas: 0, conAnuncio: 0, gasto: 0, conv: 0, sinHora: 0 };
    dash.data('ventas_cop').data.forEach((v) => {
      if (!v.valor_cop || !v.fecha || v.fecha < r.desde || v.fecha > r.hasta || (pais && v.pais !== pais)) return;
      if (corte !== undefined && corte !== null && v.fecha === r.hasta) { if (v.minuto === null || v.minuto === undefined) t.sinHora += 1; else if (v.minuto > corte) return; }
      t.cop += v.valor_cop;
      if (v.sobrante) return; // un sobrante es plata, no una venta
      t.n += 1; t.copVentas += v.valor_cop; if (v.ad_id) t.conAnuncio += 1;
    });
    const nivel = pais ? 'pais' : 'total', id = pais || 'todos';
    dash.data('diario').data.forEach((d) => { if (d.nivel === nivel && d.id === id && d.fecha >= r.desde && d.fecha <= r.hasta) { t.gasto += d.gasto; t.conv += d.conversaciones; } });
    const giva = t.gasto * IVA;
    return {
      ...t, ventas_total_n: t.n, ventas_total_cop: t.cop, gasto_iva: giva, conversaciones: t.conv, ganancia: t.cop - giva,
      roas: giva > 0 ? t.cop / giva : null, pct_conv: t.conv > 0 ? (t.conAnuncio / t.conv) * 100 : null, costo_conv: t.conv > 0 ? giva / t.conv : null,
      ticket: t.n > 0 ? t.copVentas / t.n : null, costo_compra: t.n > 0 && giva > 0 ? giva / t.n : null,
    };
  };

  const DE_VENTAS = ['ventas_total_n', 'ventas_total_cop', 'ticket'];
  const MENOS_ES_MEJOR = ['costo_compra', 'costo_conv'];
  const SIN_COLOR = ['gasto_iva', 'conversaciones'];
  const txt = (k, v) => (v === null ? '—' : k === 'roas' ? d2.format(v) + 'x' : k === 'pct_conv' ? d2.format(v) + '%' : k === 'ventas_total_n' || k === 'conversaciones' ? num.format(v) : cop.format(Math.round(v)));

  const minutoDatos = () => {
    const J = window.idealabUltimosDatos, d = J && J.generado ? new Date(J.generado) : new Date();
    const s = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hour12: false }).format(Number.isNaN(d.getTime()) ? new Date() : d);
    return (Number(s.slice(0, 2)) % 24) * 60 + Number(s.slice(3, 5));
  };

  const comparar = ({ p, pais, HOY, listo }) => {
    const chips = document.querySelectorAll('#resumen [data-cmp]');
    const vacio = (t) => { chips.forEach((c) => { c.className = 'cmp'; c.title = ''; c.replaceChildren(el('small', '', t)); }); $('rs-cmp').textContent = ''; };
    if (!listo || document.body.dataset.copia) { vacio('\u00a0'); return null; }
    const enCurso = p.hasta === HOY, unDia = p.desde === p.hasta;
    const ant = anterior(p, $('r-rapido').value);
    const act = totales(p, pais);
    const antes = totales(ant, pais);
    // Si el periodo llega hasta hoy, las ventas se comparan hasta la misma hora
    let antesV = antes, misma = false;
    if (enCurso) { const t = totales(ant, pais, minutoDatos()); if (!t.sinHora) { antesV = t; misma = true; } }
    const hayPauta = pautaCompleta(ant);
    const nomAnt = unDia ? (enCurso ? 'ayer' : ant.desde === mas(HOY, -1) ? 'ayer' : 'el ' + fecha(ant.desde)) : fecha(ant.desde) + ' – ' + fecha(ant.hasta);
    chips.forEach((c) => {
      const k = c.dataset.cmp, deV = DE_VENTAS.includes(k), a = act[k], b = (deV ? antesV : antes)[k];
      c.className = 'cmp'; c.title = ''; c.replaceChildren();
      const sinBase = (t, why) => { c.append(el('small', '', t)); c.title = why; };
      if (!deV && !hayPauta) return sinBase('Sin base para comparar', 'Falta la pauta guardada de algún día de ' + nomAnt + '.');
      if (b === null || b === 0 && k !== 'ganancia') return sinBase('Sin base para comparar', 'En el periodo anterior (' + nomAnt + ') no hubo datos de esto.');
      if (k === 'ganancia' && !antes.cop && !antes.gasto) return sinBase('Sin base para comparar', 'En el periodo anterior (' + nomAnt + ') no hubo ventas ni pauta.');
      if (a === null) return sinBase('Aún sin dato', '');
      const dif = a - b, parcial = enCurso && unDia && !deV;
      // La utilidad puede pasar de pérdida a ganancia: ahí un % engaña, se muestra la diferencia en pesos
      const enPesos = k === 'ganancia' && b <= 0;
      const igual = enPesos ? Math.round(dif) === 0 : Math.abs(dif / b) < 0.0005;
      const v = igual ? 'Igual' : enPesos ? (dif > 0 ? '+' : '−') + cop.format(Math.abs(Math.round(dif))) : d1.format(Math.abs(dif / b) * 100) + ' %';
      const bueno = MENOS_ES_MEJOR.includes(k) ? dif < 0 : dif > 0;
      if (!igual && !parcial && !SIN_COLOR.includes(k)) c.classList.add(bueno ? 'bien' : 'mal');
      c.append(el('b', '', (igual ? '' : dif > 0 ? '▲ ' : '▼ ') + v));
      const con = deV && misma ? (unDia ? 'vs. ayer a esta hora' : 'vs. periodo anterior') : parcial ? 'vs. ayer completo' : unDia ? 'vs. ' + nomAnt : 'vs. periodo anterior';
      c.append(el('small', '', con));
      c.title = 'Antes (' + nomAnt + (deV && misma ? ', hasta esta hora' : '') + '): ' + txt(k, b) + ' · Ahora: ' + txt(k, a);
    });
    $('rs-cmp').textContent = 'Se compara con ' + nomAnt + '.' + (enCurso ? (unDia ? ' El día va en curso: las ventas se comparan ' + (misma ? 'hasta esta misma hora' : 'con el día completo') + '; la pauta, la utilidad y los costos, con ayer completo (por eso su flecha va en gris).' : ' Hoy va en curso' + (misma ? '; las ventas del último día se cuentan hasta esta misma hora.' : '.')) : '');
    return act;
  };

  // ---- La respuesta en una línea
  const respuesta = ({ sel, espera, okR, rangoTxt }) => {
    const e = $('rs-est'), t = $('rs-txt'), h = $('rs-hero');
    const pon = (estado, tit, frase) => { h.dataset.estado = estado; e.textContent = tit; t.textContent = frase; };
    if (!okR || !sel || espera) return pon('espera', 'Calculando…', 'Trayendo los datos del periodo.');
    const J = window.idealabUltimosDatos, faltan = (J && J.incompleto) || [];
    const ojo = (faltan.length ? ' Ojo: falta la pauta de ' + faltan.join(', ') + ', así que la cifra real es menor.' : '') + (sel.sin_tasa_n ? ' Hay ' + num.format(sel.sin_tasa_n) + ' ventas sin tasa de cambio que no suman.' : '');
    const nota = ' Antes de gastos, proveedores y nómina.';
    if (!(sel.gasto_iva > 0) && !(sel.ventas_total_cop > 0)) return pon('nada', 'Aún no se puede saber', 'No hay ventas ni pauta ' + rangoTxt + '.' + ojo);
    if (!(sel.gasto_iva > 0)) return pon('si', 'Sí, sin pauta', 'Entraron ' + cop.format(sel.ventas_total_cop) + ' ' + rangoTxt + ' y Meta no registra gasto.' + nota + ojo);
    const porMil = 'Por cada $ 1.000 de pauta entraron ' + cop.format(Math.round((sel.ventas_total_cop / sel.gasto_iva) * 1000)) + '.';
    if (sel.ganancia > 0) return pon(sel.roas >= 2 ? 'si' : 'justo', 'Sí, vas ganando ' + cop.format(sel.ganancia), porMil + (sel.roas >= 2 ? ' Estás en la meta de ROAS 2,0.' : ' Todavía por debajo de la meta de ROAS 2,0.') + nota + ojo);
    if (sel.ganancia === 0) return pon('justo', 'Vas en empate', porMil + nota + ojo);
    return pon('no', 'No, vas perdiendo ' + cop.format(Math.abs(sel.ganancia)), porMil + ' Para empatar faltan ' + cop.format(Math.abs(sel.ganancia)) + ' en ventas.' + nota + ojo);
  };

  // ---- ¿De dónde salieron las ventas? Anuncios que pautaron en el periodo, anuncios de antes y sin anuncio (ORDER)
  const origen = ({ p, pais }, ok) => {
    const b = $('or-barra'), l = $('or-l'); if (!ok) return;
    const act = new Set(dash.data('meta_dias').data.filter((r) => r.fecha >= p.desde && r.fecha <= p.hasta && r.gasto > 0).map((r) => r.ad_id));
    const G = [['a', 'Anuncios de este periodo'], ['b', 'Anuncios que ya no pautaban'], ['c', 'Sin anuncio (ORDER)']].map(([k, n]) => ({ k, n, v: 0, cop: 0 })); let sob = 0;
    dash.data('ventas_cop').data.forEach((v) => {
      if (!v.valor_cop || !v.fecha || v.fecha < p.desde || v.fecha > p.hasta || (pais && v.pais !== pais)) return;
      if (v.sobrante) { sob += v.valor_cop; return; }
      const g = G[!v.ad_id ? 2 : act.has(v.ad_id) ? 0 : 1]; g.v += 1; g.cop += v.valor_cop;
    });
    const tot = G.reduce((a, g) => a + g.v, 0);
    $('or-n').textContent = tot ? num.format(tot) + (tot === 1 ? ' venta' : ' ventas') + ' · ' + cop.format(G.reduce((a, g) => a + g.cop, 0)) : 'Sin ventas en este periodo';
    b.replaceChildren(...(tot ? G.filter((g) => g.v).map((g) => { const e = el('i', 'or-' + g.k, g.v / tot >= 0.07 ? d1.format((g.v / tot) * 100) + ' %' : ''); e.style.flexGrow = g.v; e.title = g.n + ': ' + num.format(g.v); return e; }) : []));
    l.replaceChildren(...G.map((g) => { const e = el('div'); e.append(el('i', 'or-' + g.k), el('span', '', g.n), el('b', '', num.format(g.v) + (tot ? ' · ' + d1.format((g.v / tot) * 100) + ' %' : '')), el('small', '', cop.format(g.cop))); return e; }));
    $('or-s').textContent = sob ? 'Además entraron ' + cop.format(sob) + ' de sobrantes, que no cuentan como venta.' : '';
  };

  // ---- Mapa de calor: ventas por día de la semana y hora
  const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const diaSem = (f) => (new Date(f + 'T12:00:00Z').getUTCDay() + 6) % 7;
  // Hora en formato de 12 horas: 0 = 12 de la medianoche
  const hc = (h) => ((h % 24) % 12 || 12) + (h % 24 < 12 ? ' am' : ' pm');
  const hh = (h) => ((h % 24) % 12 || 12) + ':00 ' + (h % 24 < 12 ? 'a. m.' : 'p. m.');
  const calor = ({ p, pais, HOY, okV, mostrarTip, ocultarTip }) => {
    const caja = $('hm'), lec = $('hm-lec'), nota = $('hm-nota');
    if (!okV) { if (!caja.firstChild) caja.append(el('p', 'ag-empty', 'Cargando ventas…')); return; }
    const per = $('hm-per').value, met = $('hm-met').value;
    // Siempre incluye el día de hoy. «Este mes» va del 1 hasta hoy y crece solo hasta el último día del mes
    const ma = mesAntes(HOY), r = per === 'rango' ? p : per === 'mes' ? { desde: HOY.slice(0, 8) + '01', hasta: HOY } : per === 'mesant' ? { desde: ma + '-01', hasta: ma + '-' + finMes(ma) } : { desde: mas(HOY, 1 - Number(per)), hasta: HOY };
    const M = DIAS.map(() => Array.from({ length: 24 }, () => ({ n: 0, cop: 0, dias: {} })));
    let total = 0, sinHora = 0, plata = 0;
    dash.data('ventas_cop').data.forEach((v) => {
      if (!v.valor_cop || v.sobrante || !v.fecha || v.fecha < r.desde || v.fecha > r.hasta || (pais && v.pais !== pais)) return;
      if (v.hora === null || v.hora === undefined) { sinHora += 1; return; }
      const c = M[diaSem(v.fecha)][v.hora]; c.n += 1; c.cop += v.valor_cop; c.dias[v.fecha] = (c.dias[v.fecha] || 0) + 1; total += 1; plata += v.valor_cop;
    });
    const veces = DIAS.map(() => 0); for (let f = r.desde; f <= r.hasta; f = mas(f, 1)) veces[diaSem(f)] += 1;
    nota.textContent = 'Del ' + fecha(r.desde) + ' al ' + fecha(r.hasta) + (r.hasta === HOY ? ' (hoy, va en curso)' : '') + (pais ? ' · ' + pais : '') + ', por la hora registrada en la hoja de ventas.' + (new Set(veces).size > 1 ? ' En este rango unos días de la semana salen más veces que otros: compara con cuidado.' : '') + (sinHora ? ' ' + num.format(sinHora) + ' ventas sin hora no se cuentan.' : '');
    caja.replaceChildren(); lec.replaceChildren(el('b', '', 'LECTURA'));
    if (!total) { caja.append(el('p', 'ag-empty', 'No hay ventas con hora en este periodo.')); lec.append(el('span', '', '—')); return; }
    const val = (c) => (met === 'cop' ? c.cop : c.n), max = Math.max(...M.flat().map(val));
    const t = el('table', 'hm-t'), tr0 = t.createTHead().insertRow(); tr0.append(el('td'));
    for (let h = 0; h < 24; h++) { const [n12, m12] = hc(h).split(' '), th = el('th', '', n12); th.append(el('small', '', m12)); th.scope = 'col'; tr0.append(th); }
    const tt = el('th', 'hm-tot', 'Total'); tt.scope = 'col'; tr0.append(tt);
    const tb = t.createTBody();
    M.forEach((fila, d) => {
      const tr = tb.insertRow(), th = el('th', '', DIAS[d]); th.scope = 'row'; tr.append(th);
      fila.forEach((c, h) => {
        const td = tr.insertCell(), x = val(c), a = x ? 0.16 + 0.84 * (x / max) : 0;
        td.style.setProperty('--a', a.toFixed(2)); if (a > 0.55) td.className = 'f';
        if (x && met === 'n') td.textContent = num.format(c.n);
        td.setAttribute('aria-label', DIAS[d] + ' ' + hh(h) + ': ' + num.format(c.n) + ' ventas, ' + cop.format(c.cop));
        const ver = () => { const A = td.getBoundingClientRect(), B = caja.getBoundingClientRect(); mostrarTip(caja, A.right - B.left, A.top - B.top, [[DIAS[d] + ' ' + hh(h) + '–' + hh(h + 1), 'd'], [num.format(c.n) + (c.n === 1 ? ' venta' : ' ventas')], [cop.format(c.cop)]]); };
        td.addEventListener('pointerenter', ver); td.addEventListener('click', ver);
      });
      const s = fila.reduce((q, c) => q + val(c), 0), td = tr.insertCell(); td.className = 'hm-tot'; td.textContent = met === 'cop' ? new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 }).format(s) : num.format(s);
    });
    t.addEventListener('pointerleave', ocultarTip);
    caja.append(t);
    let best = { v: -1 }; M.forEach((f, d) => f.forEach((c, h) => { if (val(c) > best.v) best = { v: val(c), d, h, c }; }));
    // El mejor día se mide por promedio, porque un rango puede traer más lunes que martes
    const prom = M.map((f, d) => (veces[d] ? f.reduce((q, c) => q + val(c), 0) / veces[d] : 0)), dm = prom.indexOf(Math.max(...prom));
    const porH = Array.from({ length: 24 }, (_, h) => M.reduce((q, f) => q + val(f[h]), 0));
    let fr = 0, fv = -1; for (let h = 0; h < 22; h++) { const s = porH[h] + porH[h + 1] + porH[h + 2]; if (s > fv) { fv = s; fr = h; } }
    const u = (x) => (met === 'cop' ? cop.format(Math.round(x)) : d1.format(x) + ' ventas');
    // Si casi todo ese pico salió de un solo día, no es una costumbre de los clientes: se avisa
    const pico = Object.entries(best.c.dias).sort((a, b) => b[1] - a[1])[0];
    const unSolo = best.c.n >= 5 && veces[best.d] > 1 && pico[1] / best.c.n >= 0.6 ? ' Ojo: ' + num.format(pico[1]) + ' de esas ventas fueron solo el ' + fecha(pico[0]) + ', así que no es algo de todas las semanas.' : '';
    lec.append(el('span', '', 'El momento más fuerte es ' + DIAS[best.d].toLowerCase() + ' de ' + hh(best.h) + ' a ' + hh(best.h + 1) + ' (' + num.format(best.c.n) + ' ventas, ' + cop.format(best.c.cop) + ').' + unSolo + ' El mejor día es ' + DIAS[dm].toLowerCase() + ', con ' + u(prom[dm]) + ' en promedio. De ' + hh(fr) + ' a ' + hh(fr + 3) + ' entra el ' + num.format((fv / (met === 'cop' ? plata : total)) * 100) + ' % de ' + (met === 'cop' ? 'la facturación.' : 'las ventas.') + (total < 50 ? ' Son pocas ventas todavía: tómalo como una pista, no como una regla.' : '')));
  };

  // ---- Simple / Avanzado
  const modo = (m) => { $('resumen').dataset.modo = m; document.querySelectorAll('#rs-modo button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m))); };
  let ultimo = null;
  const iniciar = () => {
    modo(LS.get('idealab_modo_resumen') === 'simple' ? 'simple' : 'avanzado');
    $('rs-modo').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; modo(b.dataset.m); LS.set('idealab_modo_resumen', b.dataset.m); });
    ['hm-per', 'hm-met'].forEach((id) => { const s = $(id), g = LS.get('idealab_' + id); if (g && [...s.options].some((o) => o.value === g)) s.value = g; s.addEventListener('change', () => { LS.set('idealab_' + id, s.value); if (ultimo) calor(ultimo); }); });
  };

  const pintar = (x) => {
    ultimo = x;
    $('resumen').classList.toggle('espera', !!x.espera);
    respuesta(x);
    const listo = x.okR && !x.espera && !!x.sel && dash.data('diario').status === 'ok' && x.okV;
    const act = comparar({ ...x, listo });
    const tk = $('k-ticket'), okT = !!(x.okR && x.sel && x.okV);
    const T = act || (okT && !x.espera ? totales(x.p, x.pais) : null);
    tk.classList.toggle('dash-skeleton', !okT); if (T) tk.textContent = txt('ticket', T.ticket); else if (!okT) tk.textContent = '—';
    origen(x, okT);
    calor(x);
  };
  return { iniciar, pintar, util: { totales, pautaCompleta, minutoDatos, mas, txt, DE_VENTAS } };
})();
