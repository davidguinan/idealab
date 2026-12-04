/* Analítica · agentes de IdeaLab (Luis, Paula, José)
   Cada agente es una tarea programada de Claude que lee datos (Excel, Vexxa, Biblioteca de anuncios de Meta)
   y deja su informe en la pestaña «Agentes» del servidor. Aquí solo se leen y se muestran. */
(function () {
  const $ = (id) => document.getElementById(id);
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const AGENTES = {
    luis: {
      nombre: 'Luis', pestana: 'Excel', rol: 'Analista de ventas del Excel',
      fuente: 'Libro de ventas VEN 2026 (Arte, Devo e Hilo, por país)', horario: '6 a. m., 12 m. y 9 p. m., y cuando lo pidas',
      pedir: true,
      tareas: [
        'A las 6 a. m., 12 m. y 9 p. m. analiza las ventas de HOY hasta ese momento, por producto y país.',
        'Separa el producto principal de los ORDER (ventas sin anuncio) y te dice qué porcentaje es cada uno.',
        'Detecta ventas repetidas del mismo cliente y montos fuera de lo normal.',
        'En el cierre de las 9 p. m. compara el día con el anterior: si las ventas subieron o bajaron.',
        'Con «Solicitar reporte» te hace uno al instante, a la hora que quieras.',
      ],
    },
    paula: {
      nombre: 'Paula', pestana: 'Vexxa', rol: 'Analista de ventas y flujos de Vexxa',
      fuente: 'Vexxa: ventas, líneas, flujos y ejecuciones', horario: 'Cada hora',
      tareas: [
        'Cada hora revisa las ventas de Vexxa por línea, flujo, producto y anuncio.',
        'Mide la conversión de conversaciones nuevas a compras y la compara con el periodo anterior.',
        'Avisa si un flujo se detuvo, tiene ejecuciones fallidas o dejó de vender.',
      ],
    },
    jose: {
      nombre: 'José', pestana: 'Espi', rol: 'Espía de productos en la Biblioteca de anuncios de Meta',
      fuente: 'Biblioteca de anuncios de Meta (tus países de venta)', horario: 'Dos veces al día (9 a. m. y 9 p. m.)',
      tareas: [
        'Busca productos digitales (PDF, devocionales, arteterapia, cuadernos para colorear, plantillas) con muchos anuncios activos.',
        'Anota anunciante, cuántos anuncios tiene, desde cuándo pauta, el gancho y el enlace a la biblioteca.',
        'Propone cuáles vale la pena modelar y cómo adaptarlos a tu marca.',
      ],
    },
  };
  const ORDEN = ['luis', 'paula', 'jose'];

  let actual = AGENTES[LS.get('idealab_agente')] ? LS.get('idealab_agente') : 'luis';
  let datos = null, cargando = false, error = '', verPerfil = false, pidiendo = false, errPedir = '';

  // Texto con formato sencillo: títulos, negritas, listas, tablas y enlaces
  const md = (t) => {
    const out = []; let lista = null;
    const cerrar = () => { if (lista) { out.push(lista === 'tabla' ? '</table></div>' : '</' + lista + '>'); lista = null; } };
    const inl = (s) => esc(s)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/(^|\s)(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '$1<a href="$2" target="_blank" rel="noopener">enlace</a>')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
    String(t || '').split('\n').forEach((l) => {
      if (/^\s*\|.*\|\s*$/.test(l)) {
        if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) return;
        const cel = l.trim().slice(1, -1).split('|').map((c) => inl(c.trim()));
        if (lista !== 'tabla') { cerrar(); lista = 'tabla'; out.push('<div class="an-tabla"><table><tr>' + cel.map((c) => '<th>' + c + '</th>').join('') + '</tr>'); return; }
        out.push('<tr>' + cel.map((c) => '<td>' + c + '</td>').join('') + '</tr>'); return;
      }
      const m1 = l.match(/^\s*[-•*]\s+(.*)/), m2 = l.match(/^\s*\d+[.)]\s+(.*)/), h = l.match(/^#{1,4}\s+(.*)/);
      if (m1) { if (lista !== 'ul') { cerrar(); out.push('<ul>'); lista = 'ul'; } out.push('<li>' + inl(m1[1]) + '</li>'); }
      else if (m2) { if (lista !== 'ol') { cerrar(); out.push('<ol>'); lista = 'ol'; } out.push('<li>' + inl(m2[1]) + '</li>'); }
      else { cerrar(); if (h) out.push('<h4>' + inl(h[1]) + '</h4>'); else if (l.trim()) out.push('<p>' + inl(l) + '</p>'); }
    });
    cerrar(); return out.join('');
  };

  const fechaLarga = (iso) => {
    const d = new Date(iso); if (isNaN(d)) return String(iso || '');
    return new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(d);
  };
  const hace = (iso) => {
    const d = new Date(iso); if (isNaN(d)) return '';
    const m = Math.round((Date.now() - d.getTime()) / 60000);
    if (m < 1) return 'hace un momento'; if (m < 60) return 'hace ' + m + ' min';
    const h = Math.round(m / 60); if (h < 24) return 'hace ' + h + ' h';
    const dd = Math.round(h / 24); return 'hace ' + dd + (dd === 1 ? ' día' : ' días');
  };
  const ESTADO = { ok: 'Sin novedad', alerta: 'Para revisar', error: 'No pudo trabajar' };

  const cargar = async () => {
    if (cargando) return; cargando = true; error = ''; pintar();
    try { const r = await window.idealabEnviar({ accion: 'agentes_leer', limite: 30 }); datos = r.agentes || {}; }
    catch (e) { const m = String((e && e.message) || e); error = /desconocida|agentes_ is not defined/i.test(m) ? 'Falta activar Analítica en el servidor (Agentes.gs).' : 'No se pudieron traer los informes: ' + m; }
    cargando = false; pintar();
  };

  const pintarTabs = () => {
    document.querySelectorAll('#an-tabs [data-a]').forEach((b) => {
      const sel = b.dataset.a === actual; b.setAttribute('aria-selected', sel ? 'true' : 'false'); b.tabIndex = sel ? 0 : -1;
      const ult = datos && datos[b.dataset.a] && datos[b.dataset.a][0];
      b.classList.toggle('an-alerta', !!(ult && ult.estado !== 'ok'));
    });
  };

  const pintar = () => {
    const caja = $('an-cuerpo'); if (!caja) return;
    pintarTabs();
    const A = AGENTES[actual], lista = (datos && datos[actual]) || [], ult = lista[0];
    const estadoTxt = cargando && !datos ? 'Cargando…' : ult ? 'Último informe ' + hace(ult.fecha) : 'Aún sin informes';
    let html = '<div class="an-grid' + (verPerfil ? '' : ' sin-perfil') + '">'
      + '<article class="ag-card an-perfil" data-a="' + actual + '"' + (verPerfil ? '' : ' hidden') + '>'
      + '<div class="an-cab"><span class="an-ava" aria-hidden="true">' + A.nombre[0] + '</span><div><h2>' + A.nombre + '</h2><p class="an-rol">' + A.rol + '</p></div></div>'
      + '<dl class="an-ficha"><div><dt>Trabaja</dt><dd>' + A.horario + '</dd></div><div><dt>Lee</dt><dd>' + A.fuente + '</dd></div><div><dt>Estado</dt><dd>' + estadoTxt + '</dd></div></dl>'
      + '<h3>Sus tareas</h3><ul class="an-tareas">' + A.tareas.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>'
      + '<p class="ag-note">Corre solo como tarea programada de Claude y deja aquí lo que encuentra. No apaga anuncios ni cambia presupuestos: si algo hay que hacer, te lo propone.</p>'
      + '</article><div class="an-informes">';
    if (A.pedir) html += '<div class="an-pedir"><button type="button" class="ag-btn an-pedir-btn" id="an-pedir"' + (pidiendo ? ' disabled' : '') + '>' + (pidiendo ? A.nombre + ' está haciendo el reporte…' : 'Solicitar reporte') + '</button>'
      + '<span class="ag-note">' + (errPedir ? '<span class="an-err-txt">' + esc(errPedir) + '</span>' : 'Reporte de las ventas de hoy hasta este momento.') + '</span></div>';
    if (error) html += '<p class="an-vacio an-err">' + esc(error) + '</p>';
    else if (cargando && !datos) html += '<p class="an-vacio">Trayendo los informes…</p>';
    else if (!lista.length) html += '<p class="an-vacio">' + A.nombre + ' todavía no ha dejado informes. Aparecerán aquí después de su próxima tarea.</p>';
    lista.forEach((r, i) => {
      html += '<article class="ag-card an-inf" data-estado="' + esc(r.estado) + '">'
        + '<header><span class="an-est">' + (ESTADO[r.estado] || esc(r.estado)) + '</span><time datetime="' + esc(r.fecha) + '">' + esc(fechaLarga(r.fecha)) + '</time></header>'
        + '<h3>' + esc(r.titulo) + '</h3><div class="an-res">' + md(r.resumen) + '</div>'
        + (r.detalle ? '<details' + (i === 0 ? ' open' : '') + '><summary>Ver informe completo</summary><div class="an-det">' + md(r.detalle) + '</div></details>' : '')
        + '<button type="button" class="an-borrar" data-id="' + esc(r.id) + '" title="Borrar este informe">Borrar</button>'
        + '</article>';
    });
    html += '</div></div>';
    caja.innerHTML = html;
  };

  // Tocar la pestaña muestra (o esconde) el nombre del agente y lo que hace
  const elegir = (a, tocar) => {
    if (!AGENTES[a]) return;
    if (tocar) verPerfil = a === actual ? !verPerfil : true;
    actual = a; errPedir = ''; LS.set('idealab_agente', a); pintar();
  };

  const pedirLuis = async () => {
    if (pidiendo) return; pidiendo = true; errPedir = ''; pintar();
    try {
      await window.idealabEnviar({ accion: 'agentes_luis_ya' });
      const r = await window.idealabEnviar({ accion: 'agentes_leer', limite: 30 }); datos = r.agentes || {};
    } catch (e) {
      const m = String((e && e.message) || e);
      errPedir = /desconocida/i.test(m) ? 'Falta actualizar el servidor para pedir reportes.' : 'No se pudo hacer el reporte: ' + m;
    }
    pidiendo = false; pintar();
  };

  const iniciar = () => {
    const tabs = $('an-tabs'); if (!tabs) return;
    tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) elegir(b.dataset.a, true); });
    tabs.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = ORDEN.indexOf(actual), n = ORDEN[(i + (e.key === 'ArrowRight' ? 1 : ORDEN.length - 1)) % ORDEN.length];
      elegir(n); const b = tabs.querySelector('[data-a="' + n + '"]'); if (b) b.focus();
    });
    $('an-act').addEventListener('click', cargar);
    $('an-cuerpo').addEventListener('click', async (e) => {
      if (e.target.closest('#an-pedir')) { pedirLuis(); return; }
      const b = e.target.closest('.an-borrar'); if (!b) return;
      if (b.dataset.conf !== '1') { b.dataset.conf = '1'; b.textContent = '¿Seguro? Toca otra vez'; setTimeout(() => { b.dataset.conf = ''; b.textContent = 'Borrar'; }, 4000); return; }
      b.disabled = true; b.textContent = 'Borrando…';
      try { await window.idealabEnviar({ accion: 'agentes_borrar', id: b.dataset.id }); Object.keys(datos || {}).forEach((k) => { datos[k] = datos[k].filter((r) => r.id !== b.dataset.id); }); pintar(); }
      catch (err) { b.disabled = false; b.textContent = 'No se pudo borrar'; }
    });
    pintar();
  };
  iniciar();

  window.idealabAnalitica = {
    abrir: () => { pintar(); if (!datos || Date.now() - (window.__anCarga || 0) > 120000) { window.__anCarga = Date.now(); cargar(); } },
  };
})();
