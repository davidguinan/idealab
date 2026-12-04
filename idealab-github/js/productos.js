// ---------- Producto (ficha de cada producto; pestaña Productos_info) ----------
(function () {
  const $ = (id) => document.getElementById(id);
  let prods = [], cargados = false, editando = null;
  const CAMPOS = [['nombre_comercial', 'Nombre comercial'], ['que_es', 'Qué es'], ['para_quien', 'Para quién es (público)'], ['dolor', 'Dolor que resuelve'], ['promesa', 'Promesa / transformación'], ['incluye', 'Qué incluye'], ['bonos', 'Bonos'], ['precios', 'Precios por país'], ['palabra', 'Palabra clave del anuncio'], ['enlaces', 'Enlaces (Drive, landing, material)'], ['notas', 'Notas']];
  const esSocio = () => window.idealabRol !== 'creativos';
  const msg = (t, ok) => { const el = $('pr-msg'); el.textContent = t; el.className = 'ag-msg ' + (ok ? 'ok' : 'err'); };
  const pedir = async (body) => { const r = await window.idealabEnviar(body); prods = r.productos || []; cargados = true; pintar(); };
  const candado = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1.3"/></svg>';
  function pintar() {
    const g = $('pr-grid'); g.replaceChildren();
    const lista = [...prods]; if (editando === 'nuevo') lista.push({ id: '', producto: '', estado: 'En construcción', nuevo: true });
    lista.sort((a, b) => (a.estado === 'Activo' ? 0 : 1) - (b.estado === 'Activo' ? 0 : 1));
    lista.forEach((p) => {
      const lock = p.estado !== 'Activo', ed = editando === (p.id || 'nuevo');
      const c = document.createElement('div'); c.className = 'pr-c' + (lock ? ' lock' : '');
      const est = document.createElement('span'); est.className = 'pr-est'; est.textContent = lock ? '🔒 En construcción' : '● Activo'; c.appendChild(est);
      const h = document.createElement('h3'); h.textContent = p.producto || 'Producto nuevo'; c.appendChild(h);
      if (p.nombre_comercial && p.nombre_comercial !== p.producto) { const sb = document.createElement('div'); sb.className = 'pr-sub'; sb.textContent = '«' + p.nombre_comercial + '»'; c.appendChild(sb); }
      if (ed) {
        const f = document.createElement('div'); f.className = 'pr-form';
        const inp = {};
        const fila = (k, lb, tipo) => { const l = document.createElement('label'); l.textContent = lb; const i = tipo === 'sel' ? document.createElement('select') : k === 'producto' ? document.createElement('input') : document.createElement('textarea'); i.className = tipo === 'sel' ? 'ag-sel' : 'ag-in'; if (tipo === 'sel') ['Activo', 'En construcción'].forEach((o) => i.add(new Option(o === 'Activo' ? '● Activo (ya se vende)' : '🔒 En construcción', o))); if (i.tagName === 'TEXTAREA') i.rows = 2; i.value = p[k] || (tipo === 'sel' ? 'En construcción' : ''); l.appendChild(i); f.appendChild(l); inp[k] = i; };
        fila('producto', 'Producto'); fila('estado', 'Estado', 'sel'); CAMPOS.forEach(([k, lb]) => fila(k, lb));
        const acc = document.createElement('div'); acc.className = 'pr-acc';
        const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ag-btn pri'; ok.textContent = 'Guardar';
        const no = document.createElement('button'); no.type = 'button'; no.className = 'ag-btn'; no.textContent = 'Cancelar';
        ok.addEventListener('click', async () => {
          const o = { id: p.id || '' }; Object.keys(inp).forEach((k) => { o[k] = inp[k].value.trim(); });
          if (!o.producto) { msg('Escribe el nombre del producto.', false); return; }
          ok.disabled = true; msg('Guardando…', true);
          const quien = (() => { try { return localStorage.getItem('idealab_nombre') || ''; } catch (e) { return ''; } })();
          try { editando = null; await pedir({ accion: 'productos_guardar', producto: o, quien }); msg('Ficha de ' + o.producto + ' guardada. Los agentes ya la tienen en cuenta.', true); }
          catch (e) { editando = p.id || 'nuevo'; msg('No se pudo guardar: ' + (e.message || e), false); ok.disabled = false; }
        });
        no.addEventListener('click', () => { editando = null; pintar(); });
        acc.append(ok, no); f.appendChild(acc); c.appendChild(f);
      } else {
        if (lock) { const lk = document.createElement('div'); lk.className = 'pr-lock'; lk.innerHTML = candado + '<b>En construcción</b><span>Pronto lo lanzamos.' + (esSocio() ? ' Ve preparando su ficha.' : '') + '</span>'; c.appendChild(lk); }
        if (!lock || esSocio()) {
          const cs = document.createElement('div'); cs.className = 'pr-campos';
          CAMPOS.filter(([k]) => k !== 'nombre_comercial' && p[k]).forEach(([k, lb]) => { const d = document.createElement('div'); d.className = 'pr-f'; const b = document.createElement('b'); b.textContent = lb; const sp = document.createElement('span'); sp.textContent = p[k]; d.append(b, sp); cs.appendChild(d); });
          if (cs.children.length) c.appendChild(cs);
          else if (!lock) { const e = document.createElement('p'); e.className = 'ag-note'; e.textContent = 'Todavía no tiene información.'; c.appendChild(e); }
        }
        if (esSocio()) {
          const acc = document.createElement('div'); acc.className = 'pr-acc';
          const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn'; b.textContent = lock ? 'Preparar ficha' : 'Editar ficha';
          b.addEventListener('click', () => { editando = p.id; pintar(); });
          acc.appendChild(b);
          if (p.actualizado) { const s0 = document.createElement('small'); s0.className = 'ag-note'; s0.style.alignSelf = 'center'; s0.textContent = 'Actualizado ' + p.actualizado + (p.por ? ' · ' + p.por : ''); acc.appendChild(s0); }
          c.appendChild(acc);
        }
      }
      g.appendChild(c);
    });
    if (!lista.length && cargados) { const e = document.createElement('p'); e.className = 'ag-empty'; e.textContent = 'No hay productos todavía.'; g.appendChild(e); }
  }
  $('pr-nuevo').addEventListener('click', () => { editando = 'nuevo'; pintar(); });
  window.idealabProductos = { abrir: () => { if (!window.idealabEnviar) return; if (!cargados) msg('Cargando…', true); pedir({ accion: 'productos_leer' }).then(() => { if ($('pr-msg').textContent === 'Cargando…') $('pr-msg').textContent = ''; }).catch((e) => msg('No se pudieron cargar los productos: ' + (e.message || e), false)); } };
})();
