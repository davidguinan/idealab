// ---------- Menú fijo por grupos (escritorio) + barra inferior y cajón «Más» (celular) ----------
// El menú no se abre ni se cierra solo: queda fijo y cada persona decide si lo quiere contraído (se recuerda en el dispositivo).
(() => {
  const $ = (id) => document.getElementById(id);
  const R = document.documentElement;
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const nav = $('nav'), side = $('ag-side'), velo = $('ag-velo'), barra = $('ag-barra'), mini = $('ag-mini');
  const boton = (v) => nav.querySelector('button[data-v="' + v + '"]');
  const texto = (v) => { const b = boton(v); return b ? b.querySelector('span').textContent : ''; };
  const SUB = {
    resumen: 'Lo esencial de tu negocio en el periodo elegido.',
    dia: 'Lo que pasó en un día, de principio a fin.',
    contabilidad: 'Cierres, reparto, proveedores, gastos y caja.',
    creativos: 'Imágenes y videos con su código y su rendimiento.',
    paginas: 'Tus páginas, su pixel y cuáles están pautando.',
    numeros: 'Tus números de WhatsApp y sus mensajes por día.',
    analitica: 'Los informes de tus agentes.',
    notas: 'Tareas del equipo y tus apuntes.',
    boda: 'Presupuesto, abonos, invitados y mesas.',
    config: 'Porcentajes, equipo, proveedores y revisión de datos.',
  };

  // Contraer o expandir (solo escritorio)
  const ponerMini = (si) => {
    R.dataset.menu = si ? 'mini' : 'fijo';
    mini.setAttribute('aria-expanded', String(!si));
    mini.title = si ? 'Expandir menú' : 'Contraer menú'; mini.setAttribute('aria-label', mini.title);
    nav.querySelectorAll('button').forEach((b) => { b.title = si ? texto(b.dataset.v) : ''; });
  };
  ponerMini(LS.get('idealab_menu') === 'mini');
  mini.addEventListener('click', () => {
    const si = R.dataset.menu !== 'mini'; ponerMini(si); LS.set('idealab_menu', si ? 'mini' : 'fijo');
    window.dispatchEvent(new Event('resize'));
    if (window.idealabRedibujar) window.idealabRedibujar();
  });

  // Barra inferior del celular: los mismos íconos del menú
  const pintarBarra = () => {
    const vs = window.idealabRol === 'creativos' ? ['creativos', 'notas'] : ['resumen', 'campanas', 'graficas', 'contabilidad'];
    barra.replaceChildren();
    vs.forEach((v) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v;
      b.append(boton(v).querySelector('svg').cloneNode(true)); const s = document.createElement('span'); s.textContent = texto(v); b.append(s);
      b.addEventListener('click', () => { cerrar(); window.idealabIrA(v); }); barra.append(b);
    });
    const m = document.createElement('button'); m.type = 'button'; m.id = 'ag-mas'; m.setAttribute('aria-controls', 'ag-side'); m.setAttribute('aria-expanded', 'false');
    m.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>Más</span>';
    m.addEventListener('click', () => (side.classList.contains('abierta') ? cerrar() : abrir())); barra.append(m);
    marcar(window.idealabVista ? window.idealabVista() : 'resumen');
  };
  const abrir = () => { side.classList.add('abierta'); velo.hidden = false; $('ag-mas').setAttribute('aria-expanded', 'true'); const a = nav.querySelector('[aria-current="page"]'); if (a) a.focus({ preventScroll: true }); };
  const cerrar = () => { if (!side.classList.contains('abierta')) return; side.classList.remove('abierta'); velo.hidden = true; const m = $('ag-mas'); if (m) m.setAttribute('aria-expanded', 'false'); };
  velo.addEventListener('click', cerrar); $('ag-cerrar').addEventListener('click', cerrar);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && side.classList.contains('abierta')) { cerrar(); $('ag-mas').focus(); } });
  nav.addEventListener('click', cerrar);

  // Título de la vista: siempre en el mismo sitio
  const marcar = (v) => {
    $('v-titulo').textContent = texto(v) || 'IdeaLab';
    const conFrase = v === 'campanas' || v === 'graficas';
    $('takeaway').hidden = !conFrase; $('v-sub').hidden = conFrase; $('v-sub').textContent = SUB[v] || '';
    let hay = false;
    barra.querySelectorAll('button[data-v]').forEach((b) => { const si = b.dataset.v === v; hay = hay || si; if (si) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const m = $('ag-mas'); if (m) { if (hay) m.removeAttribute('aria-current'); else m.setAttribute('aria-current', 'page'); }
  };
  document.addEventListener('idealab-vista', (e) => marcar(e.detail));
  // El rol puede cambiar al iniciar sesión
  new MutationObserver(pintarBarra).observe(R, { attributes: true, attributeFilter: ['data-rol'] });
  pintarBarra();
})();
