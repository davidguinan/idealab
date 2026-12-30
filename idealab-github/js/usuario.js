// ---------- Usuario: foto, tema (claro, oscuro o el del sistema), modo privacidad, instalar la app y cerrar sesión ----------
(() => {
  const $ = (id) => document.getElementById(id);
  const R = document.documentElement;
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del: (k) => { try { localStorage.removeItem(k); } catch (e) {} } };
  const bt = $('us-bt'), menu = $('us-menu');
  const nombre = () => $(window.idealabRol === 'creativos' ? 'ses-cr-n' : 'ses-so-n').textContent.trim();
  const msg = (t, mal) => { const m = $('us-msg'); m.textContent = t || ''; m.className = 'ag-msg' + (mal ? ' err' : ''); };

  // ---- Foto: se guarda en este dispositivo, una por cada usuario
  const kFoto = () => 'idealab_foto_' + (LS.get('idealab_usuario') || 'general').toLowerCase();
  const pintar = () => {
    const f = LS.get(kFoto()), n = nombre();
    document.querySelectorAll('.us-av').forEach((a) => {
      a.replaceChildren();
      if (f && /^data:image\//.test(f)) { const i = new Image(); i.alt = ''; i.src = f; a.append(i); }
      else a.textContent = n.split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase();
    });
    $('us-nom').textContent = n;
    $('us-usu').textContent = LS.get('idealab_usuario') || 'Entró con la clave general';
    $('us-rol').textContent = window.idealabRol === 'creativos' ? 'Creativos' : 'Socio';
    $('us-foto-t').textContent = f ? 'Cambiar foto' : 'Agregar foto'; $('us-quitar').hidden = !f;
  };
  $('us-foto').addEventListener('click', () => $('us-file').click());
  $('us-file').addEventListener('change', (e) => {
    const a = e.target.files[0]; e.target.value = ''; if (!a) return;
    const u = URL.createObjectURL(a), i = new Image();
    i.onload = () => {
      const c = document.createElement('canvas'), l = Math.min(i.naturalWidth, i.naturalHeight); c.width = c.height = 256;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
      // Recorte cuadrado; en fotos verticales se toma un poco más arriba, donde suele estar la cara
      x.drawImage(i, (i.naturalWidth - l) / 2, (i.naturalHeight - l) * 0.3, l, l, 0, 0, 256, 256); URL.revokeObjectURL(u);
      if (LS.set(kFoto(), c.toDataURL('image/jpeg', 0.86))) { msg('Foto guardada en este dispositivo.'); pintar(); } else msg('No se pudo guardar la foto en este navegador.', true);
    };
    i.onerror = () => { URL.revokeObjectURL(u); msg('No se pudo abrir esa imagen. Prueba con una JPG o PNG.', true); };
    i.src = u;
  });
  $('us-quitar').addEventListener('click', () => { LS.del(kFoto()); msg(''); pintar(); bt.focus(); });

  // ---- Tema
  const sis = matchMedia('(prefers-color-scheme: light)');
  const elegido = () => { const t = LS.get('idealab_tema'); return t === 'claro' || t === 'sistema' ? t : 'oscuro'; };
  const tema = (redibujar) => {
    const e = elegido(), real = e === 'sistema' ? (sis.matches ? 'claro' : 'oscuro') : e;
    R.dataset.tema = real;
    menu.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.t === e)));
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = real === 'claro' ? '#E6E7EA' : '#1A1C20';
    if (redibujar && window.idealabRedibujar) window.idealabRedibujar();
  };
  menu.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { LS.set('idealab_tema', b.dataset.t); tema(true); }));
  sis.addEventListener('change', () => { if (elegido() === 'sistema') tema(true); });

  // ---- Modo privacidad: difumina todo lo que sea plata en la pantalla (los datos no cambian)
  const PLATA = /\$|\b(COP|CLP|MXN|ARS|VES|EUR|PEN|USD)\s?-?\d|\d\s?(COP|CLP|MXN|ARS|VES|EUR|PEN|USD)\b/;
  const zona = document.querySelector('.ag-main');
  const revisar = (n) => {
    const p = n.nodeType === 3 ? n.parentElement : n; if (!p || !p.isConnected) return;
    const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), padres = new Set([p]); while (w.nextNode()) padres.add(w.currentNode.parentElement);
    padres.forEach((e) => { if (/^(OPTION|SELECT|STYLE|SCRIPT|TITLE)$/i.test(e.tagName)) return; e.classList.toggle('priv', [...e.childNodes].some((x) => x.nodeType === 3 && PLATA.test(x.data))); });
  };
  const ojo = new MutationObserver((ms) => ms.forEach((m) => { if (m.type === 'characterData') revisar(m.target); else { revisar(m.target); } }));
  const priv = (si) => {
    if (si) R.dataset.priv = 'si'; else delete R.dataset.priv;
    $('us-priv').setAttribute('aria-checked', String(si)); ojo.disconnect();
    if (si) { revisar(zona); ojo.observe(zona, { childList: true, characterData: true, subtree: true }); }
    else zona.querySelectorAll('.priv').forEach((e) => e.classList.remove('priv'));
  };
  $('us-priv').addEventListener('click', () => { const si = R.dataset.priv !== 'si'; LS.set('idealab_priv', si ? 'si' : 'no'); priv(si); });

  // ---- Instalar
  let aviso = null;
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('us-inst').hidden = !!instalada;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); aviso = e; });
  window.addEventListener('appinstalled', () => { aviso = null; $('us-inst').hidden = true; });
  $('us-inst').addEventListener('click', async () => {
    if (aviso) { const a = aviso; aviso = null; a.prompt(); return; }
    msg(/iphone|ipad/i.test(navigator.userAgent) ? 'En Safari: toca Compartir y luego «Agregar a inicio».' : 'Abre el menú ⋮ del navegador y elige «Instalar» o «Agregar a pantalla de inicio». Si no sale, puede que ya esté instalada.');
  });

  // ---- Abrir y cerrar
  const cerrar = (foco) => { if (menu.hidden) return; menu.hidden = true; bt.setAttribute('aria-expanded', 'false'); if (foco) bt.focus(); };
  const abrir = () => {
    pintar(); msg($('ag-actualizado').textContent); menu.hidden = false; bt.setAttribute('aria-expanded', 'true');
    const r = bt.getBoundingClientRect(); menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + 'px'; menu.style.bottom = innerHeight - r.top + 8 + 'px'; menu.style.maxHeight = r.top - 16 + 'px';
  };
  bt.addEventListener('click', () => (menu.hidden ? abrir() : cerrar()));
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !bt.contains(e.target)) cerrar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { e.stopImmediatePropagation(); cerrar(true); } }, true);
  window.addEventListener('resize', () => cerrar());

  // El menú de secciones ya no muestra barra: si hay más opciones abajo, el borde se desvanece
  const nav = $('nav'), borde = () => { nav.classList.toggle('mas-ab', nav.scrollTop + nav.clientHeight < nav.scrollHeight - 4); nav.classList.toggle('mas-ar', nav.scrollTop > 4); };
  nav.addEventListener('scroll', borde, { passive: true }); new ResizeObserver(borde).observe(nav);

  new MutationObserver(pintar).observe($('ses-so-n'), { childList: true }); new MutationObserver(pintar).observe($('ses-cr-n'), { childList: true });
  new MutationObserver(pintar).observe(R, { attributes: true, attributeFilter: ['data-rol'] });
  pintar(); tema(false); priv(LS.get('idealab_priv') === 'si'); borde();
})();
