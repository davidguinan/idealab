// ---------- Mis notas: tareas del equipo (compartidas, pestaña Tareas) + apuntes personales (pestaña Notas) + ventana flotante ----------
(function () {
  const $ = (id) => document.getElementById(id);
  const LSg = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const LSs = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let tareas = [], equipo = [], yo = '', rolSrv = '', cargT = false, errT = false;
  let apuntes = [], cargA = false;
  let pest = LSg('idealab_nt_pest') === 'apuntes' ? 'apuntes' : 'tareas', filtro = 'abiertas', quienF = '', tipo = 'Tarea', editT = null, editA = null;
  const esSocio = () => (rolSrv || window.idealabRol) !== 'creativos';
  const miNombre = () => yo || (window.idealabPersona && window.idealabPersona.nombre) || '';
  const msg = (id, t, ok) => { const el = $(id); el.textContent = t; el.className = 'ag-msg ' + (ok ? 'ok' : 'err'); };
  const fechaTxt = (f) => { if (!f) return ''; const d = f.slice(0, 10), hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date()); return (d === hoy ? 'hoy' : d.slice(8, 10) + '/' + d.slice(5, 7)) + (f.length > 11 ? ' ' + f.slice(11, 16) : ''); };
  const btn = (txt, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = txt; b.addEventListener('click', fn); return b; };
  const seguro = (b, txt, fn) => { if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = '¿Seguro?'; setTimeout(() => { b.dataset.seguro = ''; b.textContent = txt; }, 3500); return; } fn(); };
  const paraMi = (t) => t.para === 'Todos' || (miNombre() && t.para === miNombre());

  // ---- servidor
  const pedirT = async (body) => {
    const r = await window.idealabEnviar({ ...body, quien: (window.idealabPersona && window.idealabPersona.nombre) || '' });
    tareas = r.tareas || []; equipo = r.equipo || equipo; yo = r.yo || yo; rolSrv = r.rol || rolSrv; cargT = true; errT = false; pintar();
  };
  const pedirA = async (body) => { const r = await window.idealabEnviar(body); apuntes = r.notas || []; cargA = true; pintar(); };
  const leerT = () => pedirT({ accion: 'tareas_leer' }).catch((e) => { errT = true; msg('nt-msg', /desconocida|permiso/i.test(e.message || '') ? 'Falta actualizar el servidor (Tareas.gs) para ver las tareas del equipo.' : 'No se pudieron cargar las tareas: ' + (e.message || e), false); pintar(); });
  const leerA = () => pedirA({ accion: 'notas_leer' }).catch((e) => msg('ap-msg', 'No se pudieron cargar tus apuntes: ' + (e.message || e), false));

  // ---- dibujo
  function pintar() {
    document.querySelectorAll('#nt-pest [data-p]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.p === pest)));
    $('nt-p-tareas').hidden = pest !== 'tareas'; $('nt-p-apuntes').hidden = pest !== 'apuntes';
    document.querySelectorAll('#nt-filtro [data-f]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filtro)));
    document.querySelectorAll('#nt-tipo [data-t]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === tipo)));
    // «Para»: todo el equipo o una persona
    const sel = $('nt-para'), antes = sel.value || 'Todos', nombres = equipo.map((x) => x.nombre);
    if (sel.options.length !== nombres.length + 1) { sel.replaceChildren(new Option('Todo el equipo', 'Todos')); nombres.forEach((n) => sel.add(new Option(n + (n === miNombre() ? ' (yo)' : ''), n))); sel.value = nombres.includes(antes) ? antes : 'Todos'; }
    const pend = tareas.filter((t) => !t.hecho && paraMi(t)).length;
    $('nt-cnt').textContent = pend ? String(pend) : ''; $('ntf-n').textContent = pend ? String(pend > 99 ? '99+' : pend) : '';
    pintarTareas(); pintarApuntes();
    document.dispatchEvent(new Event('idealab-tareas'));
  }
  function pintarTareas() {
    const L = $('nt-lista'); L.replaceChildren();
    const ver = tareas.filter((t) => (filtro === 'abiertas' ? !t.hecho : filtro === 'hechas' ? t.hecho : true)
      && (!quienF || (quienF === 'para_mi' ? (miNombre() && t.para === miNombre()) || t.para === 'Todos' : t.creada_por === miNombre())))
      .sort((a, b) => (a.hecho - b.hecho) || String(a.hecho ? b.completada : b.creada).localeCompare(String(a.hecho ? a.completada : a.creada)));
    $('nt-vacio').hidden = ver.length > 0 || !cargT || errT;
    ver.forEach((t) => {
      const it = document.createElement('div'); it.className = 'nt-it' + (t.hecho ? ' hecha' : '');
      const ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = t.hecho; ck.title = t.hecho ? 'Marcar como no hecha' : 'Marcar como hecha'; ck.setAttribute('aria-label', 'Hecha');
      ck.addEventListener('change', () => { ck.disabled = true; pedirT({ accion: 'tareas_hecha', id: t.id, hecho: ck.checked }).catch((e) => { msg('nt-msg', 'No se pudo guardar: ' + (e.message || e), false); ck.checked = !ck.checked; ck.disabled = false; }); });
      const cuerpo = document.createElement('div'); cuerpo.style.minWidth = '0';
      const puede = !!miNombre() && t.creada_por === miNombre(); // solo quien la puso puede editarla o borrarla
      if (editT === t.id) {
        const ed = document.createElement('div'); ed.className = 'nt-ed';
        const ta = document.createElement('textarea'); ta.className = 'ag-in'; ta.rows = 3; ta.value = t.texto;
        const st = document.createElement('select'); st.className = 'ag-sel'; ['Tarea', 'Pendiente'].forEach((x) => st.add(new Option(x, x))); st.value = t.tipo === 'Pendiente' ? 'Pendiente' : 'Tarea';
        const sp = document.createElement('select'); sp.className = 'ag-sel'; sp.add(new Option('Todo el equipo', 'Todos')); equipo.forEach((x) => sp.add(new Option(x.nombre, x.nombre))); if (t.para !== 'Todos' && !equipo.some((x) => x.nombre === t.para)) sp.add(new Option(t.para, t.para)); sp.value = t.para;
        const fila = document.createElement('div'); fila.className = 'nt-acc'; fila.style.justifyContent = 'flex-start';
        const ok = btn('Guardar', 'ag-btn pri', async () => { ok.disabled = true; try { await pedirT({ accion: 'tareas_guardar', id: t.id, tipo: st.value, texto: ta.value, para: sp.value }); editT = null; pintar(); } catch (e) { msg('nt-msg', 'No se pudo guardar: ' + (e.message || e), false); ok.disabled = false; } });
        fila.append(st, sp, ok, btn('Cancelar', 'ag-btn', () => { editT = null; pintar(); })); ed.append(ta, fila); cuerpo.appendChild(ed);
        setTimeout(() => ta.focus(), 0);
      } else {
        const tx = document.createElement('div'); tx.className = 'nt-t'; tx.textContent = t.texto;
        if (puede) { tx.title = 'Toca para editar'; tx.addEventListener('click', () => { editT = t.id; pintar(); }); } else { tx.style.cursor = 'default'; tx.title = 'Solo ' + (t.creada_por || 'quien la puso') + ' puede editarla'; }
        const meta = document.createElement('span'); meta.className = 'nt-meta';
        const pill = document.createElement('span'); pill.className = 'nt-pill ' + (t.tipo === 'Pendiente' ? 'Pendiente' : 'Tarea'); pill.textContent = t.tipo;
        const pp = document.createElement('span'); pp.className = 'nt-para-p' + (t.para === miNombre() ? ' yo' : ''); pp.textContent = 'Para: ' + (t.para === 'Todos' ? 'todo el equipo' : t.para === miNombre() ? 'ti' : t.para);
        meta.append(pill, pp);
        const q1 = document.createElement('span'); q1.className = 'nt-quien'; q1.append('Puesta por ');
        const b1 = document.createElement('b'); b1.textContent = t.creada_por || '—'; q1.append(b1, ' · ' + fechaTxt(t.creada));
        meta.appendChild(q1);
        if (t.hecho) { const q2 = document.createElement('span'); q2.className = 'nt-quien'; const okc = document.createElement('span'); okc.className = 'ok'; okc.textContent = '✓ Hecha por '; const b2 = document.createElement('b'); b2.textContent = t.completada_por || '—'; q2.append(okc, b2, ' · ' + fechaTxt(t.completada)); meta.appendChild(q2); }
        cuerpo.append(tx, meta);
      }
      const acc = document.createElement('div'); acc.className = 'nt-acc';
      if (puede) { const del = btn('Borrar', 'ag-x', () => seguro(del, 'Borrar', async () => { del.disabled = true; try { await pedirT({ accion: 'tareas_borrar', id: t.id }); } catch (e) { msg('nt-msg', 'No se pudo borrar: ' + (e.message || e), false); del.disabled = false; } })); acc.appendChild(del); }
      it.append(ck, cuerpo, acc); L.appendChild(it);
    });
  }
  function pintarApuntes() {
    const L = $('ap-lista'); L.replaceChildren();
    const ver = apuntes.slice().sort((a, b) => (a.hecho - b.hecho) || String(b.actualizada).localeCompare(String(a.actualizada)));
    $('ap-vacio').hidden = ver.length > 0 || !cargA;
    ver.forEach((n) => {
      const it = document.createElement('div'); it.className = 'nt-it' + (n.hecho ? ' hecha' : '');
      const vieja = n.tipo === 'Tarea' || n.tipo === 'Pendiente';
      let ck = document.createElement('span');
      if (vieja) { ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = n.hecho; ck.setAttribute('aria-label', 'Hecha'); ck.addEventListener('change', () => pedirA({ accion: 'notas_guardar', id: n.id, tipo: n.tipo, texto: n.texto, hecho: ck.checked }).catch((e) => msg('ap-msg', 'No se pudo guardar: ' + (e.message || e), false))); }
      const cuerpo = document.createElement('div'); cuerpo.style.minWidth = '0';
      if (editA === n.id) {
        const ed = document.createElement('div'); ed.className = 'nt-ed';
        const ta = document.createElement('textarea'); ta.className = 'ag-in'; ta.rows = 3; ta.value = n.texto;
        const fila = document.createElement('div'); fila.className = 'nt-acc'; fila.style.justifyContent = 'flex-start';
        const ok = btn('Guardar', 'ag-btn pri', async () => { ok.disabled = true; try { await pedirA({ accion: 'notas_guardar', id: n.id, tipo: n.tipo, texto: ta.value, hecho: n.hecho }); editA = null; pintar(); } catch (e) { msg('ap-msg', 'No se pudo guardar: ' + (e.message || e), false); ok.disabled = false; } });
        fila.append(ok, btn('Cancelar', 'ag-btn', () => { editA = null; pintar(); })); ed.append(ta, fila); cuerpo.appendChild(ed);
        setTimeout(() => ta.focus(), 0);
      } else {
        const tx = document.createElement('div'); tx.className = 'nt-t'; tx.textContent = n.texto; tx.title = 'Toca para editar'; tx.addEventListener('click', () => { editA = n.id; pintar(); });
        const meta = document.createElement('span'); meta.className = 'nt-meta';
        const pill = document.createElement('span'); pill.className = 'nt-pill ' + n.tipo; pill.textContent = vieja ? n.tipo + ' personal' : 'Apunte';
        meta.append(pill, document.createTextNode(fechaTxt(n.actualizada || n.creada))); cuerpo.append(tx, meta);
      }
      const acc = document.createElement('div'); acc.className = 'nt-acc';
      if (vieja && !n.hecho && !errT) {
        const sh = btn('Pasar al equipo', 'ag-x', async () => { sh.disabled = true; try { await pedirT({ accion: 'tareas_guardar', tipo: n.tipo, texto: n.texto, para: miNombre() || 'Todos' }); await pedirA({ accion: 'notas_borrar', id: n.id }); msg('ap-msg', 'Ahora está en Tareas del equipo.', true); } catch (e) { msg('ap-msg', 'No se pudo pasar: ' + (e.message || e), false); sh.disabled = false; } });
        sh.title = 'Que la vea todo el equipo en Tareas'; acc.appendChild(sh);
      }
      const del = btn('Borrar', 'ag-x', () => seguro(del, 'Borrar', async () => { del.disabled = true; try { await pedirA({ accion: 'notas_borrar', id: n.id }); } catch (e) { msg('ap-msg', 'No se pudo borrar: ' + (e.message || e), false); del.disabled = false; } }));
      acc.appendChild(del);
      it.append(ck, cuerpo, acc); L.appendChild(it);
    });
  }

  // ---- agregar
  const agregarT = async () => {
    const tx = $('nt-texto').value.trim(); if (!tx) { msg('nt-msg', 'Escribe la tarea primero.', false); return; }
    const b = $('nt-agregar'); b.disabled = true; msg('nt-msg', 'Guardando…', true);
    try { await pedirT({ accion: 'tareas_guardar', tipo, texto: tx, para: $('nt-para').value || 'Todos' }); $('nt-texto').value = ''; msg('nt-msg', 'Guardada. Ya la ve todo el equipo.', true); if (filtro === 'hechas') { filtro = 'abiertas'; pintar(); } }
    catch (e) { msg('nt-msg', 'No se pudo guardar: ' + (e.message || e), false); }
    b.disabled = false;
  };
  const agregarA = async () => {
    const tx = $('ap-texto').value.trim(); if (!tx) { msg('ap-msg', 'Escribe algo primero.', false); return; }
    const b = $('ap-agregar'); b.disabled = true; msg('ap-msg', 'Guardando…', true);
    try { await pedirA({ accion: 'notas_guardar', tipo: 'Apunte', texto: tx, hecho: false }); $('ap-texto').value = ''; msg('ap-msg', 'Guardado.', true); }
    catch (e) { msg('ap-msg', 'No se pudo guardar: ' + (e.message || e), false); }
    b.disabled = false;
  };
  $('nt-agregar').addEventListener('click', agregarT);
  $('ap-agregar').addEventListener('click', agregarA);
  $('nt-texto').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); agregarT(); } });
  $('ap-texto').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); agregarA(); } });
  $('nt-tipo').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { tipo = b.dataset.t; pintar(); } });
  $('nt-filtro').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { filtro = b.dataset.f; pintar(); } });
  $('nt-quien').addEventListener('change', () => { quienF = $('nt-quien').value; pintar(); });
  $('nt-pest').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { pest = b.dataset.p; LSs('idealab_nt_pest', pest); pintar(); if (pest === 'apuntes' && !cargA) leerA(); } });

  const recargar = () => { if (!window.idealabEnviar) return; if (!cargT) msg('nt-msg', 'Cargando…', true); leerT().then(() => { if ($('nt-msg').textContent === 'Cargando…') $('nt-msg').textContent = ''; }); leerA(); };

  // ---- ventana flotante: el mismo bloc se mueve entre «Mis notas» y la ventana
  const fab = $('ntf-fab'), panel = $('ntf-panel'), app = $('nt-app');
  let vistaAct = 'inicio', abierta = LSg('idealab_ntf_abierta') === '1';
  const enLogin = () => { const l = $('ag-login'); return !!(l && !l.hidden); };
  // Nunca debajo del menú lateral (antes el botón podía quedar escondido detrás y solo se veía el circulito del contador)
  const minX = () => { const sd = document.querySelector('.ag-side'); const r = sd && sd.getBoundingClientRect(); return r && r.width > 0 && r.width < window.innerWidth * 0.5 && r.height > window.innerHeight * 0.5 ? Math.round(r.right) + 8 : 8; };
  const dentro = (x, y, w, h) => [Math.min(Math.max(minX(), x), window.innerWidth - w - 8), Math.min(Math.max(8, y), window.innerHeight - h - 8)];
  const ponerPos = (el, k) => { try { const p = JSON.parse(LSg(k) || 'null'); if (p) { const r = el.getBoundingClientRect(); const [x, y] = dentro(p.x, p.y, r.width || 52, r.height || 52); Object.assign(el.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' }); } } catch (e) {} };
  function sincronizar() {
    const ver = !enLogin() && window.idealabEnviar && vistaAct !== 'notas';
    if (vistaAct === 'notas' || !ver) { panel.hidden = true; if (app.parentNode !== $('nt-casa')) $('nt-casa').appendChild(app); }
    else if (abierta) { if (app.parentNode !== $('ntf-body')) $('ntf-body').appendChild(app); if (panel.hidden) { panel.hidden = false; if (!panel.style.left) { if (!panel.style.width) { panel.style.width = Math.min(400, window.innerWidth - 16) + 'px'; panel.style.height = Math.min(540, window.innerHeight - 16) + 'px'; } const w = panel.offsetWidth || 400, h = panel.offsetHeight || 540; const [x, y] = dentro(window.innerWidth - w - 90, window.innerHeight - h - 24, w, h); panel.style.left = x + 'px'; panel.style.top = y + 'px'; ponerPos(panel, 'idealab_ntf_pos'); } } }
    else panel.hidden = true;
    fab.hidden = !ver || abierta;
    if (!fab.hidden) ponerPos(fab, 'idealab_ntf_fab');
  }
  const abrir = () => { abierta = true; LSs('idealab_ntf_abierta', '1'); sincronizar(); recargar(); };
  const cerrar = () => { abierta = false; LSs('idealab_ntf_abierta', '0'); sincronizar(); };
  // Arrastrar (con mouse o con el dedo). En el botón: si casi no se movió, es un toque y abre.
  function arrastrable(el, asa, clave, alTocar) {
    let ini = null;
    asa.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || (asa !== el && e.target.closest('button'))) return;
      const r = el.getBoundingClientRect(); ini = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, w: r.width, h: r.height, movio: false };
      asa.setPointerCapture(e.pointerId);
    });
    asa.addEventListener('pointermove', (e) => {
      if (!ini) return; const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if (!ini.movio && Math.hypot(dx, dy) < 5) return; ini.movio = true; el.classList.add('arrastrando');
      const [x, y] = dentro(ini.l + dx, ini.t + dy, ini.w, ini.h); Object.assign(el.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
    });
    const fin = () => { if (!ini) return; const m = ini.movio; ini = null; el.classList.remove('arrastrando'); if (m) { const r = el.getBoundingClientRect(); LSs(clave, JSON.stringify({ x: r.left, y: r.top })); } else if (alTocar) alTocar(); };
    asa.addEventListener('pointerup', fin); asa.addEventListener('pointercancel', () => { ini = null; el.classList.remove('arrastrando'); });
  }
  arrastrable(fab, fab, 'idealab_ntf_fab', abrir);
  arrastrable(panel, $('ntf-bar'), 'idealab_ntf_pos', null);
  fab.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
  $('ntf-x').addEventListener('click', cerrar);
  $('ntf-min').addEventListener('click', cerrar);
  $('ntf-ir').addEventListener('click', () => { cerrar(); if (window.idealabIrA) window.idealabIrA('notas'); });
  // Guardar el tamaño cuando lo estiras desde la esquina
  if (window.ResizeObserver) new ResizeObserver(() => { if (!panel.hidden && panel.offsetWidth) LSs('idealab_ntf_tam', JSON.stringify({ w: panel.offsetWidth, h: panel.offsetHeight })); }).observe(panel);
  try { const t = JSON.parse(LSg('idealab_ntf_tam') || 'null'); if (t) { panel.style.width = Math.min(t.w, window.innerWidth - 16) + 'px'; panel.style.height = Math.min(t.h, window.innerHeight - 16) + 'px'; } } catch (e) {}
  window.addEventListener('resize', () => { if (!panel.hidden) ponerPos(panel, 'idealab_ntf_pos'); if (!fab.hidden) ponerPos(fab, 'idealab_ntf_fab'); });
  const lg = $('ag-login'); if (lg && window.MutationObserver) new MutationObserver(() => { sincronizar(); if (!enLogin()) setTimeout(leerT, 1500); }).observe(lg, { attributes: true, attributeFilter: ['hidden'] });

  // Al entrar se cargan las tareas (para el numerito) y luego cada minuto mientras el bloc esté a la vista
  setTimeout(() => { sincronizar(); if (!enLogin() && window.idealabEnviar) { leerT(); if (abierta) leerA(); } }, 2500);
  setInterval(() => { if (document.hidden || enLogin() || !window.idealabEnviar) return; if (vistaAct === 'notas' || abierta) leerT(); }, 60000);
  setInterval(() => { if (!document.hidden && !enLogin() && window.idealabEnviar && vistaAct !== 'notas' && !abierta) leerT(); }, 5 * 60000);
  pintar();

  window.idealabNotas = {
    abrir: recargar,
    pendientes: () => tareas.filter((t) => !t.hecho && paraMi(t)),
    vista: (v) => { vistaAct = v; sincronizar(); },
  };
})();
