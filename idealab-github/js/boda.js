// ---------- Boda (personal): pagos a proveedores, invitados (solo lectura del Excel INVITADOS BODA) y simulación de mesas ----------
(function () {
  const $ = (id) => document.getElementById(id);
  const FECHA_BODA = '2027-08-21';
  const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const pct = (x) => (x === null || !isFinite(x) ? '—' : Math.round(x * 100) + '%');
  const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  const dias = (f) => Math.round((Date.parse(f + 'T12:00:00') - Date.parse(hoy() + 'T12:00:00')) / 864e5);
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fCorta = (f) => (/^\d{4}-\d{2}-\d{2}/.test(f || '') ? Number(f.slice(8, 10)) + ' ' + MES[Number(f.slice(5, 7)) - 1] + ' ' + f.slice(0, 4) : f || '—');
  const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  const lindo = (t) => String(t || '').toLowerCase().replace(/(^|\s|-)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  const clave = (g) => norm(g.nombre) + '|' + norm(g.invitacion);
  const quien = () => { try { return localStorage.getItem('idealab_nombre') || ''; } catch (e) { return ''; } };
  const leerNum = (t) => { let s = String(t ?? '').replace(/[^\d.,-]/g, ''); if (!s) return 0; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/\.\d{3}$/.test(s) || (s.match(/\./g) || []).length > 1) s = s.replace(/\./g, ''); const n = Number(s); return isFinite(n) ? n : 0; };
  const avisar = (id, t, ok) => { const el = $(id); el.textContent = t; el.className = 'ag-msg ' + (ok ? 'ok' : 'err'); };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  // Formas de mesa y elementos fijos del plano (entrada, novios, pasabocas, torta, cofre…); tamaños en px, posición en milésimas del plano
  const FORMAS = { redonda: 'Redonda', cuadrada: 'Cuadrada', rectangular: 'Rectangular' };
  const ELEM = {
    entrada: { nombre: 'Entrada', w: 110, h: 24, x: 500, y: 980 },
    novios: { nombre: 'Mesa de los novios', w: 150, h: 46, x: 500, y: 80 },
    pasabocas: { nombre: 'Pasabocas', w: 120, h: 40, x: 900, y: 500 },
    torta: { nombre: 'Torta y decoración', w: 110, h: 60, x: 130, y: 90 },
    cofre: { nombre: 'Cofre de sobres', w: 76, h: 44, x: 700, y: 900 },
    pista: { nombre: 'Pista de baile', w: 170, h: 120, x: 500, y: 500 },
    otro: { nombre: 'Otro', w: 100, h: 40, x: 500, y: 300 },
  };
  const CATS = ['Wedding planner', 'Finca / lugar', 'Ceremonia', 'Comida / catering', 'Fotografía y video', 'Música', 'Decoración', 'Vestido / traje', 'Pastel', 'Otro'];

  let D = { proveedores: [], abonos: [], sobrecostos: [], mesas: [], acomodacion: [], invitados: [], salon: [] }, cargado = false;
  let mesas = [], asig = {}, sucio = false, sel = null, editProv = null, filtroInv = 'todos';
  let arrMesa = null, verMesa = null, vista = 'lista', salon = [], verEl = null;
  try { if (localStorage.getItem('idealab_boda_vista') === 'plano') vista = 'plano'; } catch (e) {}

  const pedir = async (body) => {
    const r = await window.idealabEnviar({ accion: 'boda', quien: quien(), ...body });
    D = { proveedores: r.proveedores || [], abonos: r.abonos || [], sobrecostos: r.sobrecostos || [], mesas: r.mesas || [], acomodacion: r.acomodacion || [], invitados: r.invitados || [], salon: r.salon || [], salonOk: Array.isArray(r.salon) };
    if (!cargado || body.op === 'mesas_guardar' || !sucio) cargarMesas();
    cargado = true; guardarCache(); pintar();
  };
  // Copia local de lo último que llegó del Excel: la Boda abre al instante con esos datos y se actualiza por detrás
  const CACHE_BODA = 'idealab_boda_cache';
  let cacheT = 0;
  const guardarCache = () => { cacheT = Date.now(); try { localStorage.setItem(CACHE_BODA, JSON.stringify({ t: cacheT, D })); } catch (e) {} };
  const cargarMesas = () => {
    const xy = (v) => (v == null || v === '' ? null : Number(v));
    mesas = D.mesas.map((m) => ({ id: String(m.id), nombre: m.nombre || 'Mesa ' + m.id, capacidad: Number(m.capacidad) || 10, x: xy(m.x), y: xy(m.y), forma: FORMAS[m.forma] ? m.forma : 'redonda', girada: !!m.girada }));
    salon = (D.salon || []).filter((e) => ELEM[e.tipo]).map((e) => ({ id: String(e.id), tipo: e.tipo, nombre: e.nombre || ELEM[e.tipo].nombre, x: xy(e.x) ?? ELEM[e.tipo].x, y: xy(e.y) ?? ELEM[e.tipo].y, girado: !!e.girado }));
    asig = {}; const ids = new Set(mesas.map((m) => m.id));
    D.acomodacion.forEach((a) => { if (ids.has(String(a.mesa))) asig[a.clave] = String(a.mesa); });
    sucio = false;
  };
  const error = (e, id) => { const m = String((e && e.message) || e); avisar(id || 'bd-msg', /desconocida|boda_ is not defined|Unknown/i.test(m) ? 'Falta activar la parte de Boda en el servidor (Boda.gs y la línea case \'boda\' en Código.gs).' : 'No se pudo: ' + m, false); };

  // ---------- Resumen
  function pintarKpis() {
    const k = $('bd-kpis'); k.replaceChildren();
    const d = dias(FECHA_BODA);
    $('bd-cuenta').textContent = '21 de agosto de 2027 · Pereira · ' + (d > 0 ? 'faltan ' + d.toLocaleString('es-CO') + ' días' : d === 0 ? '¡es hoy!' : 'ya pasó');
    const costo = D.proveedores.reduce((s, p) => s + totalDe(p), 0), pagado = D.abonos.reduce((s, a) => s + (a.valor || 0), 0);
    const debe = D.proveedores.reduce((s, p) => s + Math.max(totalDe(p) - pagadoDe(p.id), 0), 0);
    const pres = D.invitados.filter((g) => !g.virtual), vir = D.invitados.filter((g) => g.virtual);
    const c = (e) => pres.filter((g) => g.estado === e).length;
    const kpi = (lb, v, sub, barra) => { const b = el('div', 'bd-kpi'); b.append(el('span', 'lb', lb), el('span', 'v', v)); if (sub) b.appendChild(el('small', '', sub)); if (barra !== undefined) { const br = el('div', 'bd-barra'); const i = el('i'); i.style.width = Math.min(100, barra * 100) + '%'; br.appendChild(i); b.appendChild(br); } k.appendChild(b); };
    kpi('Costo total', cop.format(costo), D.proveedores.length + ' proveedores');
    kpi('Pagado', cop.format(pagado), D.abonos.length + ' abonos', costo > 0 ? pagado / costo : 0);
    kpi('Falta por pagar', cop.format(debe), costo > 0 ? pct(pagado / costo) + ' pagado' : 'Pon el costo de cada proveedor');
    kpi('Confirmados', c('CONFIRMADA') + ' / ' + pres.length, c('PENDIENTE') + ' pendientes · ' + c('NO ASISTE') + ' no asisten', pres.length ? c('CONFIRMADA') / pres.length : 0);
    kpi('Videollamada', vir.filter((g) => g.estado === 'CONFIRMADA').length + ' / ' + vir.length, 'conectados confirmados');
  }
  // Lo que cuesta de verdad: precio inicial + sobrecostos (cambios que lo hicieron subir)
  const extrasDe = (id) => D.sobrecostos.filter((a) => a.proveedor_id === id).reduce((s, a) => s + (a.valor || 0), 0);
  const totalDe = (p) => (p.costo || 0) + extrasDe(p.id);
  const pagadoDe = (id) => D.abonos.filter((a) => a.proveedor_id === id).reduce((s, a) => s + (a.valor || 0), 0);

  // ---------- Proveedores y abonos
  function formProveedor(p) {
    const f = $('bd-prov-form'); f.replaceChildren(); f.hidden = false;
    const campo = (lb, inp) => { const l = el('label', '', lb); l.appendChild(inp); f.appendChild(l); return inp; };
    const inp = (v, ph, type) => { const i = el('input', 'ag-in'); i.value = v ?? ''; if (ph) i.placeholder = ph; if (type) i.type = type; return i; };
    const nom = campo('Proveedor', inp(p.proveedor, 'Ej. Wedding planner'));
    const cat = el('select', 'ag-sel'); [...new Set([...CATS, p.categoria || 'Otro'])].forEach((x) => cat.appendChild(new Option(x, x))); cat.value = p.categoria || 'Otro'; campo('Categoría', cat);
    const costo = campo('Precio inicial (COP)', inp(p.costo ? Math.round(p.costo) : '', 'Ej. 15500000')); costo.inputMode = 'numeric';
    const lim = campo('Pagar todo antes de', inp(p.fecha_limite, '', 'date'));
    const con = campo('Contacto', inp(p.contacto, 'Teléfono o nombre'));
    const nota = campo('Nota', inp(p.nota, 'Qué incluye, acuerdos…'));
    const acc = el('div', 'bd-fila'); const g = el('button', 'ag-btn pri', 'Guardar'); g.type = 'button'; const x = el('button', 'ag-btn', 'Cancelar'); x.type = 'button'; acc.append(g, x); f.appendChild(acc);
    x.addEventListener('click', () => { f.hidden = true; editProv = null; });
    g.addEventListener('click', async () => {
      if (!nom.value.trim()) { avisar('bd-msg', 'Escribe el nombre del proveedor.', false); return; }
      g.disabled = true;
      try { await pedir({ op: 'proveedor_guardar', proveedor: { id: p.id || '', proveedor: nom.value.trim(), categoria: cat.value, costo: leerNum(costo.value), fecha_limite: lim.value, contacto: con.value.trim(), nota: nota.value.trim() } }); f.hidden = true; editProv = null; avisar('bd-msg', 'Proveedor guardado.', true); }
      catch (e) { error(e); g.disabled = false; }
    });
    nom.focus(); f.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  $('bd-prov-nuevo').addEventListener('click', () => { editProv = 'nuevo'; formProveedor({}); });

  function pintarProveedores() {
    const box = $('bd-provs'); box.replaceChildren();
    if (!D.proveedores.length) { box.appendChild(el('p', 'ag-empty', 'Aún no hay proveedores. Agrega la wedding planner, la finca, el pastor…')); return; }
    D.proveedores.forEach((p) => {
      const ab = D.abonos.filter((a) => a.proveedor_id === p.id).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
      const sc = D.sobrecostos.filter((a) => a.proveedor_id === p.id).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
      const tot = totalDe(p), pag = ab.reduce((s, a) => s + (a.valor || 0), 0), debe = Math.max(tot - pag, 0), pc = tot > 0 ? pag / tot : null;
      const c = el('div', 'bd-prov');
      const top = el('div', 'bd-fila'); top.style.justifyContent = 'space-between';
      const t = el('div'); t.append(el('h3', '', p.proveedor), el('div', 'cat', (p.categoria || '') + (p.contacto ? ' · ' + p.contacto : '')));
      const bts = el('div', 'bd-fila');
      const ed = el('button', 'ag-btn', 'Editar'); ed.type = 'button'; ed.addEventListener('click', () => { editProv = p.id; formProveedor(p); });
      const del = el('button', 'bd-x', '🗑'); del.type = 'button'; del.title = 'Eliminar proveedor y sus abonos';
      del.addEventListener('click', async () => { if (del.dataset.seguro !== '1') { del.dataset.seguro = '1'; del.textContent = '¿Eliminar? toca otra vez'; setTimeout(() => { del.dataset.seguro = ''; del.textContent = '🗑'; }, 4000); return; } try { await pedir({ op: 'proveedor_eliminar', id: p.id }); avisar('bd-msg', p.proveedor + ' eliminado.', true); } catch (e) { error(e); } });
      bts.append(ed, del); top.append(t, bts); c.appendChild(top);
      const cf = el('div', 'bd-cifras');
      [['Cuesta', tot ? cop.format(tot) : 'Sin costo'], ['Pagado', cop.format(pag)], ['Debemos', cop.format(debe)]].forEach(([a, b]) => { const d = el('div', '', a); d.appendChild(el('b', '', b)); cf.appendChild(d); });
      c.appendChild(cf);
      const br = el('div', 'bd-barra'); const i = el('i'); i.style.width = Math.min(100, (pc || 0) * 100) + '%'; br.appendChild(i); c.appendChild(br);
      c.appendChild(el('div', 'cat', pc === null ? 'Pon el costo total para ver el % pagado' : pct(pc) + ' pagado' + (debe === 0 && tot > 0 ? ' · ¡pagado completo! ✓' : '')));
      if (p.fecha_limite && debe > 0) { const d = dias(p.fecha_limite); c.appendChild(el('div', 'bd-limite' + (d < 0 ? ' vencido' : d <= 30 ? ' alerta' : ''), 'Pagar antes del ' + fCorta(p.fecha_limite) + (d < 0 ? ' · venció hace ' + -d + ' días' : ' · faltan ' + d + ' días'))); }
      if (p.nota) c.appendChild(el('div', 'cat', p.nota));
      // Sobrecostos: lo que se sumó al precio inicial, con su descripción
      const S = el('div', 'bd-abonos');
      S.appendChild(el('div', 'bd-sub', 'Precio inicial ' + cop.format(p.costo || 0) + (sc.length ? ' + sobrecostos ' + cop.format(tot - (p.costo || 0)) + ' = ' + cop.format(tot) : '')));
      sc.forEach((a) => {
        const r = el('div', 'bd-abono bd-sobre'); r.append(el('span', 'f', fCorta(a.fecha)), el('span', 'n', a.descripcion), el('span', 'val', '+ ' + cop.format(a.valor)));
        r.title = a.descripcion + (a.quien ? ' · lo agregó ' + a.quien : '');
        const x = el('button', 'bd-x', '×'); x.type = 'button'; x.title = 'Eliminar sobrecosto';
        x.addEventListener('click', async () => { if (x.dataset.seguro !== '1') { x.dataset.seguro = '1'; x.textContent = '¿?'; setTimeout(() => { x.dataset.seguro = ''; x.textContent = '×'; }, 3000); return; } try { await pedir({ op: 'sobrecosto_eliminar', id: a.id }); } catch (e) { error(e); } });
        r.appendChild(x); S.appendChild(r);
      });
      const sf = el('div', 'bd-fila');
      const sd = el('input', 'ag-in'); sd.placeholder = '¿De qué fue? Ej. 2 horas más de fotografía';
      const sv = el('input', 'ag-in'); sv.placeholder = 'Valor'; sv.inputMode = 'numeric';
      const sfe = el('input', 'ag-in'); sfe.type = 'date'; sfe.value = hoy();
      const sb = el('button', 'ag-btn', '+ Sobrecosto'); sb.type = 'button';
      sb.addEventListener('click', async () => {
        const v = leerNum(sv.value);
        if (!sd.value.trim()) { avisar('bd-msg', 'Escribe de qué fue el sobrecosto de ' + p.proveedor + '.', false); sd.focus(); return; }
        if (!(v > 0)) { avisar('bd-msg', 'Escribe el valor del sobrecosto.', false); sv.focus(); return; }
        sb.disabled = true;
        try { await pedir({ op: 'sobrecosto_guardar', sobrecosto: { proveedor_id: p.id, valor: v, fecha: sfe.value || hoy(), descripcion: sd.value.trim() } }); avisar('bd-msg', 'Sobrecosto de ' + cop.format(v) + ' agregado a ' + p.proveedor + '.', true); }
        catch (e) { error(e); sb.disabled = false; }
      });
      sd.style.flexBasis = '100%'; sf.append(sd, sv, sfe, sb); S.appendChild(sf);
      c.appendChild(S);
      const L = el('div', 'bd-abonos');
      L.appendChild(el('div', 'bd-sub', 'Abonos' + (ab.length ? '' : ': todavía ninguno')));
      ab.forEach((a) => {
        const r = el('div', 'bd-abono'); r.append(el('span', 'f', fCorta(a.fecha)), el('span', 'n', a.nota || (a.quien ? 'por ' + a.quien : '')), el('span', 'val', cop.format(a.valor)));
        const x = el('button', 'bd-x', '×'); x.type = 'button'; x.title = 'Eliminar abono';
        x.addEventListener('click', async () => { if (x.dataset.seguro !== '1') { x.dataset.seguro = '1'; x.textContent = '¿?'; setTimeout(() => { x.dataset.seguro = ''; x.textContent = '×'; }, 3000); return; } try { await pedir({ op: 'abono_eliminar', id: a.id }); } catch (e) { error(e); } });
        r.appendChild(x); L.appendChild(r);
      });
      c.appendChild(L);
      const nf = el('div', 'bd-fila');
      const fv = el('input', 'ag-in'); fv.placeholder = 'Valor del abono'; fv.inputMode = 'numeric';
      const ff = el('input', 'ag-in'); ff.type = 'date'; ff.value = hoy();
      const fn = el('input', 'ag-in'); fn.placeholder = 'Nota (opcional)';
      const fb = el('button', 'ag-btn pri', '+ Abono'); fb.type = 'button';
      fb.addEventListener('click', async () => {
        const v = leerNum(fv.value); if (!(v > 0)) { avisar('bd-msg', 'Escribe el valor del abono para ' + p.proveedor + '.', false); fv.focus(); return; }
        fb.disabled = true;
        try { await pedir({ op: 'abono_guardar', abono: { proveedor_id: p.id, valor: v, fecha: ff.value || hoy(), nota: fn.value.trim() } }); avisar('bd-msg', 'Abono de ' + cop.format(v) + ' a ' + p.proveedor + ' guardado.', true); }
        catch (e) { error(e); fb.disabled = false; }
      });
      nf.append(fv, ff, fn, fb); c.appendChild(nf);
      box.appendChild(c);
    });
  }

  // ---------- Invitados (solo lectura)
  $('bd-inv-filtro').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { filtroInv = b.dataset.f; pintarInvitados(); } });
  $('bd-buscar').addEventListener('input', () => pintarInvitados());
  function pintarInvitados() {
    document.querySelectorAll('#bd-inv-filtro [data-f]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filtroInv)));
    const q = norm($('bd-buscar').value);
    const nomMesa = {}; mesas.forEach((m) => { nomMesa[m.id] = m.nombre; });
    const filas = D.invitados.filter((g) => (filtroInv === 'virtual' ? g.virtual : !g.virtual && (filtroInv === 'todos' || g.estado === filtroInv)) && (!q || norm(g.nombre + ' ' + g.invitacion).includes(q)));
    const pases = {}; D.invitados.forEach((g) => { const k = (g.virtual ? 'v|' : 'p|') + norm(g.invitacion || g.nombre); pases[k] = (pases[k] || 0) + 1; });
    const t = $('bd-t-inv'); t.replaceChildren();
    const th = t.createTHead().insertRow(); ['N', 'Invitado', 'Invitación', 'Estado', 'Confirmó', filtroInv === 'virtual' ? '' : 'Mesa'].forEach((h) => th.appendChild(el('th', '', h)));
    const tb = t.createTBody();
    if (!filas.length) { const r = tb.insertRow(); const c = r.insertCell(); c.colSpan = 6; c.textContent = cargado ? 'No hay invitados en este filtro.' : 'Cargando…'; return; }
    filas.forEach((g) => {
      const r = tb.insertRow();
      r.insertCell().textContent = g.n; r.insertCell().textContent = lindo(g.nombre);
      { const np = pases[(g.virtual ? 'v|' : 'p|') + norm(g.invitacion || g.nombre)]; const ci = r.insertCell(); ci.textContent = g.invitacion || '—'; if (np > 1) { const sm = el('small', 'cat', ' · ' + np + ' pases (1 por persona)'); sm.style.whiteSpace = 'nowrap'; ci.appendChild(sm); } }
      const ce = r.insertCell(); ce.appendChild(el('span', 'bd-est ' + (g.estado.split(' ')[0]), g.estado === 'CONFIRMADA' ? '✓ Confirmado' : lindo(g.estado)));
      r.insertCell().textContent = g.fecha ? g.fecha + (g.por && norm(g.por) !== norm(g.nombre) ? ' · por ' + lindo(g.por) : '') : '—';
      r.insertCell().textContent = g.virtual ? '' : nomMesa[asig[clave(g)]] || '—';
    });
  }

  // ---------- Mesas (simulación local hasta Guardar)
  const candidatos = () => D.invitados.filter((g) => !g.virtual && g.estado !== 'NO ASISTE' && (!$('bd-solo-conf').checked || g.estado === 'CONFIRMADA'));
  const gruposDe = (lista) => { const G = {}; lista.forEach((g) => { const k = norm(g.invitacion || g.nombre); (G[k] = G[k] || { k, titulo: g.invitacion || lindo(g.nombre), gente: [] }).gente.push(g); }); return Object.values(G); };
  const ocupados = (id) => candidatos().filter((g) => asig[clave(g)] === id).length;
  const ensuciar = () => { sucio = true; $('bd-guardar').textContent = 'Guardar acomodación •'; };
  const nuevaMesa = (cap) => { let n = mesas.length + 1; const usados = new Set(mesas.map((m) => m.id)); while (usados.has('m' + n)) n++; const m = { id: 'm' + n, nombre: 'Mesa ' + (mesas.length + 1), capacidad: cap || 10, forma: $('bd-forma').value || 'redonda', girada: false }; mesas.push(m); return m; };
  const mover = (personas, mesaId) => { personas.forEach((g) => { if (mesaId) asig[clave(g)] = mesaId; else delete asig[clave(g)]; }); sel = null; ensuciar(); pintarMesas(); pintarInvitados(); };
  const seleccion = () => { if (!sel) return []; const C = candidatos(); return sel.tipo === 'grupo' ? C.filter((g) => norm(g.invitacion || g.nombre) === sel.k && (asig[clave(g)] || '') === sel.desde) : C.filter((g) => clave(g) === sel.k); };

  function tarjetaGrupo(gr, desde) {
    const d = el('div', 'bd-grupo' + (sel && sel.tipo === 'grupo' && sel.k === gr.k && sel.desde === desde ? ' sel' : ''));
    d.draggable = true;
    const gt = el('div', 'gt'); gt.append(el('b', '', gr.titulo), el('span', '', gr.gente.length + (gr.gente.length === 1 ? ' persona' : ' personas')));
    d.appendChild(gt);
    gr.gente.forEach((g) => {
      const p = el('span', 'bd-per' + (g.estado !== 'CONFIRMADA' ? ' pend' : '') + (sel && sel.tipo === 'persona' && sel.k === clave(g) ? ' sel' : ''));
      { const w = lindo(g.nombre).split(' ').filter((x) => x && !/^(De|Del|La|Las|Los)$/.test(x)); p.textContent = w.length > 2 ? w[0] + ' ' + w[w.length - 1] : w.join(' '); }
      if (g.estado === 'CONFIRMADA') p.appendChild(el('span', 'ok', '✓'));
      p.title = lindo(g.nombre) + ' · ' + (g.estado === 'CONFIRMADA' ? 'confirmado' : 'pendiente') + ' · toca para mover solo a esta persona';
      p.draggable = true;
      p.addEventListener('click', (e) => { e.stopPropagation(); if (sel && (sel.desde || '') !== desde) { const s = seleccion(); if (s.length) { mover(s, desde); return; } } sel = sel && sel.tipo === 'persona' && sel.k === clave(g) ? null : { tipo: 'persona', k: clave(g), desde }; pintarMesas(); });
      p.addEventListener('dragstart', (e) => { e.stopPropagation(); sel = { tipo: 'persona', k: clave(g), desde }; e.dataTransfer.setData('text/plain', 'x'); });
      d.appendChild(p);
    });
    d.addEventListener('click', (e) => { e.stopPropagation(); if (sel && (sel.desde || '') !== desde) { const s = seleccion(); if (s.length) { mover(s, desde); return; } } sel = sel && sel.tipo === 'grupo' && sel.k === gr.k && sel.desde === desde ? null : { tipo: 'grupo', k: gr.k, desde }; pintarMesas(); });
    d.addEventListener('dragstart', (e) => { if (!sel || sel.tipo !== 'persona') sel = { tipo: 'grupo', k: gr.k, desde }; e.dataTransfer.setData('text/plain', 'x'); });
    return d;
  }
  const soltable = (box, mesaId) => {
    box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('destino'); });
    box.addEventListener('dragleave', () => box.classList.remove('destino'));
    box.addEventListener('drop', (e) => { e.preventDefault(); box.classList.remove('destino'); if (arrMesa) { const de = arrMesa; arrMesa = null; if (mesaId) reordenar(de, mesaId); else pintarMesas(); return; } const s = seleccion(); if (s.length) mover(s, mesaId); });
    box.addEventListener('click', () => { const s = seleccion(); if (s.length && (sel.desde || '') !== mesaId) mover(s, mesaId); });
  };

  // Orden de las mesas: la que se arrastra queda en el lugar de la mesa donde se suelta
  const reordenar = (deId, aId) => {
    const i = mesas.findIndex((m) => m.id === deId), j = mesas.findIndex((m) => m.id === aId);
    if (i < 0 || j < 0 || i === j) { pintarMesas(); return; }
    const [m] = mesas.splice(i, 1); mesas.splice(j, 0, m); ensuciar(); pintarMesas(); pintarInvitados();
  };
  const correr = (id, paso) => { const i = mesas.findIndex((m) => m.id === id), j = i + paso; if (i < 0 || j < 0 || j >= mesas.length) return; reordenar(id, mesas[j].id); };

  // Plano del salón: posiciones en milésimas (0–1000) del ancho y alto del plano
  const ubicarSinPos = () => {
    const falta = mesas.filter((m) => m.x == null || m.y == null || !isFinite(m.x) || !isFinite(m.y));
    if (!falta.length) return;
    const cols = Math.max(1, Math.ceil(Math.sqrt(mesas.length * 1.6))), filas = Math.max(1, Math.ceil(mesas.length / cols));
    const usadas = mesas.filter((m) => !falta.includes(m)).concat(salon);
    falta.forEach((m) => {
      for (let k = 0; k < cols * filas + mesas.length; k++) {
        const c = k % cols, r = Math.floor(k / cols) % filas;
        const x = Math.round(1000 * (c + 0.5) / cols), y = Math.round(1000 * (r + 0.5) / filas);
        if (k >= cols * filas || !usadas.some((u) => Math.abs(u.x - x) < 60 && Math.abs(u.y - y) < 60)) { m.x = x; m.y = y; usadas.push(m); break; }
      }
    });
  };
  const tam = (m) => Math.max(58, Math.min(112, 38 + m.capacidad * 4.5));
  // Medidas en px de cada mesa según su forma (la rectangular puede ir acostada o parada)
  const medida = (m) => {
    const tot = m.capacidad;
    if (m.forma === 'cuadrada') { const s = Math.max(58, Math.min(118, 30 + Math.ceil(tot / 4) * 20)); return { w: s, h: s }; }
    if (m.forma === 'rectangular') { const lado = Math.max(80, Math.min(240, Math.ceil(tot / 2) * 19 + 16)); return m.girada ? { w: 56, h: lado } : { w: lado, h: 56 }; }
    const t = tam(m); return { w: t, h: t };
  };
  // Dónde va cada silla, en px desde el centro de la mesa
  const sillas = (m, tot, w, h) => {
    const out = [];
    if (m.forma === 'cuadrada') {
      const k = [0, 0, 0, 0]; for (let i = 0; i < tot; i++) k[[0, 2, 1, 3][i % 4]]++;
      [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([sx, sy], lado) => {
        for (let j = 0; j < k[lado]; j++) { const f = (j + 0.5) / k[lado] - 0.5; out.push(sx ? [sx * (w / 2 + 7), f * h] : [f * w, sy * (h / 2 + 7)]); }
      });
      return out;
    }
    if (m.forma === 'rectangular') {
      const a = Math.ceil(tot / 2), b = tot - a, largo = m.girada ? h : w, ancho = m.girada ? w : h;
      [[a, -1], [b, 1]].forEach(([n, lado]) => { for (let j = 0; j < n; j++) { const f = ((j + 0.5) / a - 0.5) * largo, d = lado * (ancho / 2 + 7); out.push(m.girada ? [d, f] : [f, d]); } });
      return out;
    }
    const R = w / 2 + 7;
    for (let i = 0; i < tot; i++) { const ang = (2 * Math.PI * i) / tot; out.push([Math.sin(ang) * R, -Math.cos(ang) * R]); }
    return out;
  };
  const medEl = (e) => { const b = ELEM[e.tipo]; return e.girado ? { w: b.h, h: b.w } : { w: b.w, h: b.h }; };
  // Arrastre común para mesas y elementos del salón; tocar sin mover llama a alTocar
  const arrastrable = (d, obj, med, pl, alTocar) => {
    let ini = null;
    d.addEventListener('pointerdown', (e) => { if (e.button !== undefined && e.button !== 0) return; ini = { x: e.clientX, y: e.clientY, r: pl.getBoundingClientRect(), movio: false }; d.setPointerCapture(e.pointerId); });
    d.addEventListener('pointermove', (e) => {
      if (!ini) return;
      if (!ini.movio && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 6) return;
      ini.movio = true; d.classList.add('arrastrando');
      const r = ini.r, { w, h } = med(), mx = Math.min(500, (w / 2 + 4) / r.width * 1000), my = Math.min(500, (h / 2 + 4) / r.height * 1000);
      obj.x = Math.round(Math.max(mx, Math.min(1000 - mx, (e.clientX - r.left) / r.width * 1000)));
      obj.y = Math.round(Math.max(my, Math.min(1000 - my, (e.clientY - r.top) / r.height * 1000)));
      d.style.left = obj.x / 10 + '%'; d.style.top = obj.y / 10 + '%';
    });
    d.addEventListener('pointerup', () => { if (!ini) return; const movio = ini.movio; ini = null; d.classList.remove('arrastrando'); if (movio) { ensuciar(); pintarMesas(); return; } alTocar(); });
    d.addEventListener('pointercancel', () => { if (ini && ini.movio) { ensuciar(); } ini = null; pintarMesas(); });
  };
  // Busca un hueco libre en el plano (cerca de la posición sugerida) para que lo nuevo no quede tapado por una mesa
  const lugarLibre = (e) => {
    const r = $('bd-plano').getBoundingClientRect(), W = r.width || 540, H = r.height || 380, me = medEl(e);
    const cajas = mesas.filter((m) => m.x != null && m.y != null).map((m) => ({ x: m.x, y: m.y, ...medida(m), extra: 16 })).concat(salon.map((o) => ({ x: o.x, y: o.y, ...medEl(o), extra: 4 })));
    const choca = (x, y) => cajas.some((c) => Math.abs((x - c.x) / 1000 * W) < (me.w + c.w) / 2 + c.extra + 6 && Math.abs((y - c.y) / 1000 * H) < (me.h + c.h) / 2 + c.extra + 6);
    const mx = Math.min(500, (me.w / 2 + 6) / W * 1000), my = Math.min(500, (me.h / 2 + 6) / H * 1000), cand = [];
    for (let x = mx; x <= 1000 - mx; x += 25) for (let y = my; y <= 1000 - my; y += 25) cand.push([x, y, Math.hypot(x - e.x, (y - e.y) * H / W)]);
    cand.sort((a, b) => a[2] - b[2]);
    const ok = cand.find(([x, y]) => !choca(x, y));
    const [x, y] = ok || [Math.max(mx, Math.min(1000 - mx, e.x)), Math.max(my, Math.min(1000 - my, e.y))];
    e.x = Math.round(x); e.y = Math.round(y);
  };
  const chipsForma = (m) => {
    const f = el('div', 'bd-formas'); f.appendChild(el('span', '', 'Forma:'));
    Object.entries(FORMAS).forEach(([k, t]) => { const b = el('button', 'ag-btn', t); b.type = 'button'; b.setAttribute('aria-pressed', String(m.forma === k)); b.addEventListener('click', () => { m.forma = k; ensuciar(); pintarMesas(); }); f.appendChild(b); });
    if (m.forma === 'rectangular') { const g = el('button', 'ag-btn', m.girada ? '↔ Acostarla' : '↕ Pararla'); g.type = 'button'; g.addEventListener('click', () => { m.girada = !m.girada; ensuciar(); pintarMesas(); }); f.appendChild(g); }
    return f;
  };
  function pintarPlano(C) {
    const pl = $('bd-plano'); pl.replaceChildren();
    ubicarSinPos();
    // Elementos fijos (van debajo de las mesas)
    salon.forEach((e) => {
      const { w, h } = medEl(e);
      const d = el('div', 'bd-el ' + e.tipo + (verEl === e.id ? ' ver' : ''));
      d.style.width = w + 'px'; d.style.height = h + 'px'; d.style.left = e.x / 10 + '%'; d.style.top = e.y / 10 + '%'; d.style.transform = 'translate(-50%,-50%)';
      const t = el('b', '', e.nombre);
      if (e.girado && e.tipo !== 'pista') { t.style.writingMode = 'vertical-rl'; t.style.maxHeight = h - 6 + 'px'; }
      d.appendChild(t);
      d.title = e.nombre + ' · arrastra para ubicarlo; toca para girarlo, renombrarlo o quitarlo.';
      arrastrable(d, e, () => medEl(e), pl, () => { verEl = verEl === e.id ? null : e.id; verMesa = null; pintarMesas(); });
      pl.appendChild(d);
    });
    mesas.forEach((m) => {
      const n = C.filter((g) => asig[clave(g)] === m.id).length, { w, h } = medida(m);
      const d = el('div', 'bd-pm ' + (m.forma || 'redonda') + (n > m.capacidad ? ' pasada' : n === m.capacidad ? ' llena' : '') + (sel && (sel.desde || '') !== m.id ? ' destino' : '') + (verMesa === m.id ? ' ver' : ''));
      d.style.width = w + 'px'; d.style.height = h + 'px'; d.style.left = m.x / 10 + '%'; d.style.top = m.y / 10 + '%';
      d.append(el('b', '', m.nombre), el('span', '', n + ' / ' + m.capacidad));
      const tot = Math.max(m.capacidad, n);
      sillas(m, tot, w, h).forEach(([dx, dy], i) => { const s = el('i', i < n ? (i >= m.capacidad ? 'extra' : 'on') : ''); s.style.transform = 'translate(' + (dx - 4) + 'px,' + (dy - 4) + 'px)'; d.appendChild(s); });
      d.title = m.nombre + ': ' + n + ' de ' + m.capacidad + ' puestos. Arrastra para moverla; toca para ver quién está y cambiar su forma.';
      arrastrable(d, m, () => medida(m), pl, () => {
        const s = seleccion();
        if (s.length && (sel.desde || '') !== m.id) { verMesa = m.id; verEl = null; mover(s, m.id); return; }
        verMesa = verMesa === m.id ? null : m.id; verEl = null; pintarMesas();
      });
      d.addEventListener('dragover', (e) => { e.preventDefault(); });
      d.addEventListener('drop', (e) => { e.preventDefault(); const s = seleccion(); if (s.length) { verMesa = m.id; mover(s, m.id); } });
      pl.appendChild(d);
    });
    if (!mesas.length && !salon.length) pl.appendChild(el('p', 'ag-empty', 'Crea las mesas con los controles de arriba.'));
    // Detalle de lo tocado: mesa (forma e invitados) o elemento del salón (nombre, girar, quitar)
    const info = $('bd-plano-info'); info.replaceChildren();
    const ev = salon.find((e) => e.id === verEl);
    if (ev) {
      info.appendChild(el('h4', '', ev.nombre));
      const f = el('div', 'bd-formas');
      const nm = el('input', 'ag-in'); nm.value = ev.nombre; nm.setAttribute('aria-label', 'Nombre'); nm.addEventListener('change', () => { ev.nombre = nm.value.trim() || ELEM[ev.tipo].nombre; ensuciar(); pintarMesas(); });
      const g = el('button', 'ag-btn', '⟳ Girar'); g.type = 'button'; g.addEventListener('click', () => { ev.girado = !ev.girado; ensuciar(); pintarMesas(); });
      const q = el('button', 'ag-btn', 'Quitar del plano'); q.type = 'button'; q.addEventListener('click', () => { salon = salon.filter((x) => x.id !== ev.id); verEl = null; ensuciar(); pintarMesas(); });
      f.append(nm, g, q); info.appendChild(f);
      return;
    }
    const mv = mesas.find((m) => m.id === verMesa);
    if (!mv) { info.appendChild(el('small', 'cat', 'Arrastra las mesas y los elementos para ubicarlos. Toca una mesa para ver quién está, cambiar su forma o quitarla; toca una invitación de «Sin mesa» y luego la mesa para sentarla. Con «+ Agregar al plano» pones la entrada, la mesa de los novios, los pasabocas, la torta y el cofre.')); return; }
    const gente = C.filter((g) => asig[clave(g)] === mv.id);
    info.appendChild(el('h4', '', mv.nombre + ' · ' + gente.length + ' / ' + mv.capacidad));
    const fm = chipsForma(mv);
    const qm = el('button', 'ag-btn', 'Quitar esta mesa'); qm.type = 'button'; qm.title = 'Sus invitados vuelven a «Sin mesa»';
    qm.addEventListener('click', () => {
      if (qm.dataset.seguro !== '1') { qm.dataset.seguro = '1'; qm.textContent = '¿Quitar ' + mv.nombre + '? Toca otra vez'; setTimeout(() => { qm.dataset.seguro = ''; qm.textContent = 'Quitar esta mesa'; }, 4000); return; }
      mesas = mesas.filter((x) => x.id !== mv.id); Object.keys(asig).forEach((k) => { if (asig[k] === mv.id) delete asig[k]; }); verMesa = null; ensuciar(); pintarMesas(); pintarInvitados();
    });
    fm.appendChild(qm); info.appendChild(fm);
    if (!gente.length) info.appendChild(el('small', 'cat', 'Mesa vacía.'));
    gruposDe(gente).forEach((gr) => info.appendChild(tarjetaGrupo(gr, mv.id)));
  }

  function pintarMesas() {
    const C = candidatos(), ids = new Set(mesas.map((m) => m.id));
    const sin = C.filter((g) => !ids.has(asig[clave(g)] || ''));
    // Pool sin mesa
    const pool = $('bd-pool'); pool.replaceChildren();
    const h = el('h4'); h.append(el('span', '', 'Sin mesa'), el('span', 'cupo', sin.length + ' personas')); pool.appendChild(h);
    if (!sin.length) pool.appendChild(el('small', 'cat', cargado ? 'Todos tienen mesa.' : 'Cargando…'));
    gruposDe(sin).sort((a, b) => b.gente.length - a.gente.length || a.titulo.localeCompare(b.titulo)).forEach((gr) => pool.appendChild(tarjetaGrupo(gr, '')));
    if (!pool.dataset.ok) { soltable(pool, ''); pool.dataset.ok = '1'; }
    pool.classList.toggle('destino', !!(sel && sel.desde));
    // Mesas
    const box = $('bd-mesas'); box.replaceChildren();
    const separados = [];
    gruposDe(C).forEach((gr) => { const m = new Set(gr.gente.map((g) => asig[clave(g)] || '')); if (m.size > 1 && gr.gente.length > 1) separados.push(gr.titulo); });
    mesas.forEach((m, idx) => {
      const gente = C.filter((g) => asig[clave(g)] === m.id), n = gente.length;
      const b = el('div', 'bd-mesa' + (n > m.capacidad ? ' pasada' : n === m.capacidad ? ' llena' : '') + (sel && (sel.desde || '') !== m.id ? ' destino' : ''));
      const h4 = el('h4');
      const nm = el('input'); nm.value = m.nombre; nm.setAttribute('aria-label', 'Nombre de la mesa'); nm.addEventListener('click', (e) => e.stopPropagation()); nm.addEventListener('change', () => { m.nombre = nm.value.trim() || 'Mesa ' + (idx + 1); ensuciar(); pintarInvitados(); });
      const cupo = el('span', 'cupo', n + ' / ' + m.capacidad);
      // Puestos de esta mesa (cada mesa puede tener los suyos: 7, 10, 18…)
      const pu = el('div', 'bd-puestos'); pu.addEventListener('click', (e) => e.stopPropagation());
      const fijar = (v) => { m.capacidad = Math.max(1, Math.min(99, Math.round(v) || m.capacidad)); ensuciar(); pintarMesas(); };
      const menos = el('button', 'ag-btn', '−'); menos.type = 'button'; menos.setAttribute('aria-label', 'Un puesto menos en ' + m.nombre); menos.addEventListener('click', () => fijar(m.capacidad - 1));
      const cap = el('input', 'ag-in'); cap.value = m.capacidad; cap.inputMode = 'numeric'; cap.setAttribute('aria-label', 'Puestos de ' + m.nombre); cap.addEventListener('change', () => fijar(Number(cap.value)));
      const mas = el('button', 'ag-btn', '+'); mas.type = 'button'; mas.setAttribute('aria-label', 'Un puesto más en ' + m.nombre); mas.addEventListener('click', () => fijar(m.capacidad + 1));
      pu.append(el('span', '', 'Puestos'), menos, cap, mas);
      const del = el('button', 'bd-x', '×'); del.type = 'button'; del.title = 'Quitar mesa (sus invitados vuelven a «Sin mesa»)'; del.addEventListener('click', (e) => { e.stopPropagation(); mesas = mesas.filter((x) => x.id !== m.id); Object.keys(asig).forEach((k) => { if (asig[k] === m.id) delete asig[k]; }); ensuciar(); pintarMesas(); pintarInvitados(); });
      const asa = el('span', 'bd-asa', '⠿'); asa.title = 'Arrastra para cambiar el orden de la mesa'; asa.draggable = true;
      asa.addEventListener('click', (e) => e.stopPropagation());
      asa.addEventListener('dragstart', (e) => { e.stopPropagation(); arrMesa = m.id; sel = null; e.dataTransfer.setData('text/plain', 'mesa'); e.dataTransfer.effectAllowed = 'move'; setTimeout(() => b.classList.add('moviendo'), 0); });
      asa.addEventListener('dragend', () => { arrMesa = null; b.classList.remove('moviendo'); box.querySelectorAll('.destino').forEach((x) => x.classList.remove('destino')); });
      const ord = el('span', 'bd-orden');
      const izq = el('button', 'ag-btn', '‹'); izq.type = 'button'; izq.title = 'Mover la mesa antes'; izq.setAttribute('aria-label', 'Mover ' + m.nombre + ' antes'); izq.disabled = idx === 0; izq.addEventListener('click', () => correr(m.id, -1));
      const der = el('button', 'ag-btn', '›'); der.type = 'button'; der.title = 'Mover la mesa después'; der.setAttribute('aria-label', 'Mover ' + m.nombre + ' después'); der.disabled = idx === mesas.length - 1; der.addEventListener('click', () => correr(m.id, 1));
      ord.append(izq, der); pu.appendChild(ord);
      const fs = el('select', 'ag-in bd-forma-sel'); fs.setAttribute('aria-label', 'Forma de ' + m.nombre);
      Object.entries(FORMAS).forEach(([k, t]) => { const o = el('option', '', 'Mesa ' + t.toLowerCase()); o.value = k; o.selected = (m.forma || 'redonda') === k; fs.appendChild(o); });
      fs.addEventListener('click', (e) => e.stopPropagation()); fs.addEventListener('change', () => { m.forma = fs.value; ensuciar(); pintarMesas(); });
      h4.append(asa, nm, cupo, del); b.append(h4, pu, fs);
      const si = el('div', 'bd-sillas'); for (let i = 0; i < Math.max(m.capacidad, n); i++) si.appendChild(el('i', i < n ? (i >= m.capacidad ? 'extra' : 'on') : '')); b.appendChild(si);
      gruposDe(gente).forEach((gr) => b.appendChild(tarjetaGrupo(gr, m.id)));
      if (n > m.capacidad) b.appendChild(el('div', 'bd-aviso', 'Hay ' + (n - m.capacidad) + ' de más en esta mesa.'));
      soltable(b, m.id);
      box.appendChild(b);
    });
    if (!mesas.length) box.appendChild(el('p', 'ag-empty', 'Crea las mesas con los controles de arriba.'));
    const plano = vista === 'plano';
    box.hidden = plano; $('bd-plano-wrap').hidden = !plano; $('bd-plano-reset').hidden = !plano; $('bd-el-add').hidden = !plano;
    $('bd-vista').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === vista)));
    if (plano) pintarPlano(C);
    const sentados = C.length - sin.length, puestos = mesas.reduce((s, m) => s + m.capacidad, 0);
    $('bd-mesa-res').textContent = sentados + ' de ' + C.length + ' invitados con mesa' + ($('bd-solo-conf').checked ? ' (solo confirmados)' : ' (confirmados y pendientes; los que no asisten no cuentan)') + ' · ' + mesas.length + ' mesas, ' + puestos + ' puestos' + (puestos < C.length ? ' · faltan ' + (C.length - puestos) + ' puestos' : '') + (separados.length ? ' · ⚠ Invitación separada: ' + separados.join(', ') : '') + (sucio ? ' · cambios sin guardar' : '');
    $('bd-guardar').textContent = sucio ? 'Guardar acomodación •' : 'Guardar acomodación';
  }

  $('bd-crear').addEventListener('click', () => {
    // «Puestos» puede ser un número (para las mesas nuevas) o una lista para cada mesa: 7, 10, 18
    const lista = String($('bd-cap').value).split(/[,;\s]+/).map(Number).filter((x) => x > 0);
    const cap = Math.max(1, lista[0] || 10);
    const n = lista.length > 1 ? lista.length : Math.max(1, Math.min(60, Number($('bd-n-mesas').value) || 1));
    while (mesas.length < n) nuevaMesa(lista.length > 1 ? lista[mesas.length] : cap);
    if (lista.length > 1) { mesas.forEach((m, i) => { if (lista[i]) m.capacidad = lista[i]; }); $('bd-n-mesas').value = n; }
    if (mesas.length > n) { const quitar = new Set(mesas.slice(n).map((m) => m.id)); mesas = mesas.slice(0, n); Object.keys(asig).forEach((k) => { if (quitar.has(asig[k])) delete asig[k]; }); }
    ensuciar(); pintarMesas(); pintarInvitados();
  });
  $('bd-mas').addEventListener('click', () => { const c = String($('bd-cap').value).split(/[,;\s]+/).map(Number).filter((x) => x > 0); nuevaMesa(c[0] || 10); ensuciar(); pintarMesas(); });
  $('bd-solo-conf').addEventListener('change', () => { pintarMesas(); });
  $('bd-vista').addEventListener('click', (e) => { const v = e.target.closest('button') && e.target.closest('button').dataset.v; if (!v) return; vista = v; try { localStorage.setItem('idealab_boda_vista', v); } catch (er) {} pintarMesas(); });
  $('bd-el-add').addEventListener('change', () => {
    const t = $('bd-el-add').value; $('bd-el-add').value = ''; if (!ELEM[t]) return;
    let nombre = ELEM[t].nombre;
    if (t === 'otro') { nombre = (prompt('¿Qué quieres ubicar? (ej.: DJ, baños, fotomatón)') || '').trim(); if (!nombre) return; }
    const usados = new Set(salon.map((e) => e.id)); let n = 1; while (usados.has('e' + n)) n++;
    const e = { id: 'e' + n, tipo: t, nombre, x: ELEM[t].x, y: ELEM[t].y, girado: false };
    lugarLibre(e);
    salon.push(e); verEl = e.id; verMesa = null; ensuciar(); pintarMesas();
    avisar('bd-mesa-msg', 'Agregué «' + nombre + '» al plano (resaltado en amarillo). Arrástralo a su lugar y pulsa Guardar acomodación.', true);
  });
  $('bd-plano-reset').addEventListener('click', () => { mesas.forEach((m) => { m.x = null; m.y = null; }); ensuciar(); pintarMesas(); });
  $('bd-vaciar').addEventListener('click', () => { asig = {}; ensuciar(); pintarMesas(); pintarInvitados(); });
  // Acomoda a los que no tienen mesa: invitaciones completas, de la más grande a la más pequeña, en la mesa donde mejor quepan
  $('bd-auto').addEventListener('click', () => {
    const C = candidatos(), ids = new Set(mesas.map((m) => m.id));
    const sin = C.filter((g) => !ids.has(asig[clave(g)] || ''));
    if (!sin.length) { avisar('bd-mesa-msg', 'Todos ya tienen mesa.', true); return; }
    const cap0 = String($('bd-cap').value).split(/[,;\s]+/).map(Number).filter((x) => x > 0)[0] || 10;
    const libre = (m) => m.capacidad - C.filter((g) => asig[clave(g)] === m.id).length;
    gruposDe(sin).sort((a, b) => b.gente.length - a.gente.length).forEach((gr) => {
      let resto = [...gr.gente];
      while (resto.length) {
        const caben = mesas.filter((m) => libre(m) >= resto.length).sort((a, b) => libre(a) - libre(b));
        let m = caben[0];
        if (!m) { if (resto.length <= cap0) m = nuevaMesa(cap0); else { m = mesas.find((x) => libre(x) > 0) || nuevaMesa(cap0); } }
        const toma = resto.splice(0, Math.max(1, Math.min(resto.length, libre(m))));
        toma.forEach((g) => { asig[clave(g)] = m.id; });
      }
    });
    ensuciar(); pintarMesas(); pintarInvitados();
    avisar('bd-mesa-msg', 'Listo: acomodé ' + sin.length + ' personas sin separar invitaciones (cuando cabían). Revisa y guarda.', true);
  });
  $('bd-guardar').addEventListener('click', async (ev) => {
    const b = ev.target; b.disabled = true; avisar('bd-mesa-msg', 'Guardando…', true);
    const C = D.invitados.filter((g) => !g.virtual), ids = new Set(mesas.map((m) => m.id));
    const acomodacion = C.filter((g) => ids.has(asig[clave(g)] || '')).map((g) => ({ clave: clave(g), nombre: g.nombre, invitacion: g.invitacion, mesa: asig[clave(g)] }));
    try { await pedir({ op: 'mesas_guardar', mesas, acomodacion, salon }); if (!D.salonOk) avisar('bd-mesa-msg', 'Se guardaron las mesas y la acomodación, pero el servidor todavía no guarda las formas ni la entrada/novios/pasabocas/torta/cofre: falta subir el Boda.gs nuevo a Apps Script.', false); else avisar('bd-mesa-msg', 'Acomodación guardada (' + acomodacion.length + ' personas en ' + mesas.length + ' mesas' + (salon.length ? ' y ' + salon.length + ' elementos del salón' : '') + ').', true); }
    catch (e) { error(e, 'bd-mesa-msg'); }
    b.disabled = false;
  });
  $('bd-excel').addEventListener('click', async (ev) => {
    const b = ev.target;
    if (sucio) { avisar('bd-mesa-msg', 'Primero guarda la acomodación; al Excel pasa lo que está guardado.', false); return; }
    if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = '¿Escribir las mesas en la columna MESA? Toca otra vez'; setTimeout(() => { b.dataset.seguro = ''; b.textContent = 'Pasar mesas al Excel (columna MESA)'; }, 5000); return; }
    b.disabled = true; avisar('bd-mesa-msg', 'Escribiendo en la columna MESA…', true);
    try { await pedir({ op: 'mesas_a_excel' }); avisar('bd-mesa-msg', 'Listo: la columna MESA del Excel quedó con las mesas guardadas.', true); }
    catch (e) { error(e, 'bd-mesa-msg'); }
    b.disabled = false; b.dataset.seguro = ''; b.textContent = 'Pasar mesas al Excel (columna MESA)';
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel) { sel = null; pintarMesas(); } });

  function pintar() { pintarKpis(); pintarProveedores(); pintarInvitados(); pintarMesas(); }
  let pidiendo = null;
  const leer = () => pidiendo || (pidiendo = pedir({ op: 'leer' }).finally(() => { pidiendo = null; }));
  const abrir = () => {
    if (!window.idealabEnviar) return;
    if (!cargado) { avisar('bd-msg', 'Cargando…', true); pintar(); } else pintar();
    leer().then(() => { if ($('bd-msg').textContent === 'Cargando…') $('bd-msg').textContent = ''; }).catch((e) => { if (!cargado) error(e); });
  };
  // Al abrir la app: pinta con la copia guardada y, si es vieja o no hay, la trae del Excel en segundo plano
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_BODA) || 'null');
    if (c && c.D && Array.isArray(c.D.invitados)) { D = { proveedores: [], abonos: [], sobrecostos: [], mesas: [], acomodacion: [], invitados: [], salon: [], ...c.D }; cacheT = c.t || 0; cargarMesas(); cargado = true; pintar(); }
  } catch (e) {}
  setTimeout(() => { if (window.idealabEnviar && Date.now() - cacheT > 30 * 60 * 1000) leer().catch(() => {}); }, 4000);
  $('bd-recargar').addEventListener('click', () => { if (sucio && $('bd-recargar').dataset.seguro !== '1') { $('bd-recargar').dataset.seguro = '1'; avisar('bd-msg', 'Tienes mesas sin guardar; toca Recargar otra vez para descartarlas.', false); setTimeout(() => { $('bd-recargar').dataset.seguro = ''; }, 5000); return; } sucio = false; abrir(); });
  window.addEventListener('beforeunload', (e) => { if (sucio) { e.preventDefault(); e.returnValue = ''; } });
  window.idealabBoda = { abrir };
})();
