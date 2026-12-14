/* Analítica · agentes de IdeaLab (Luis, Paula, José y Gaby)
   Cada agente es una tarea programada de Claude que lee datos y deja su informe en la pestaña «Agentes» del servidor.
   Aquí se leen, se piden informes a pedido y se les deja retroalimentación (la leen en su próxima tarea y la guardan en su memoria). */
(function () {
  const $ = (id) => document.getElementById(id);
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const yo = () => (window.idealabPersona && window.idealabPersona.nombre) || '';

  const AGENTES = {
    luis: {
      nombre: 'Luis', pestana: 'Excel', rol: 'Analista de ventas del Excel', inmediato: true,
      fuente: 'Libro de ventas VEN 2026 (Arte, Devo e Hilo, por país)', horario: '6 a. m., 12 m. y 9 p. m.',
      tareas: [
        'Analiza las ventas de HOY hasta la hora de corte del informe, por producto y país.',
        'Separa el producto principal de los ORDER (ventas sin anuncio) y dice qué porcentaje es cada uno.',
        'Detecta ventas repetidas: mismo número y nombre con menos de 1 minuto de diferencia.',
        'En el cierre de las 9 p. m. compara el día con el anterior: si las ventas subieron o bajaron.',
      ],
    },
    paula: {
      nombre: 'Paula', pestana: 'Vexxa', rol: 'Analista de flujos y ventas de Vexxa',
      fuente: 'Vexxa: mensajes, disparadores, flujos, ejecuciones y ventas', horario: '6:30 a. m., 12:30 p. m., 6:30 p. m. y 9:30 p. m., y cuando David se lo pide',
      tareas: [
        'Revisa que a cada mensaje con la frase clave de un flujo le haya arrancado ese flujo, y avisa a qué números no les arrancó.',
        'Mira dónde se quedan las personas dentro de cada flujo.',
        'Cuenta cuántos entraron a los flujos, por qué bot (línea) y de qué países.',
        'Cuenta cuántos compraron, de qué países y qué productos.',
        'Si David se lo pide, aplica sus observaciones en Vexxa (cambios en flujos) o envía flujos a los números que él indique.',
      ],
    },
    jose: {
      nombre: 'José', pestana: 'Espi', rol: 'Espía de productos en la Biblioteca de anuncios de Meta',
      fuente: 'Biblioteca de anuncios de Meta (Brasil y toda Latinoamérica donde vendes)', horario: 'Busca a las 6 a. m., 12 m. y 6 p. m.; análisis general a las 8 p. m.',
      tareas: [
        'Busca productos posicionados: fan pages con más de 15 anuncios activos, de cualquier nicho.',
        'Anota anunciante, cuántos anuncios tiene, desde cuándo pauta, el gancho, los enfoques (dolor, felicidad…) y el enlace a la biblioteca.',
        'A las 8 p. m. compara las tres búsquedas y elige los 10 productos ideales para modelar.',
        'Por cada uno da el nivel de oportunidad por país: cuántas cuentas lo venden en cada país y con cuántos anuncios.',
        'Propone cuáles modelar y cómo adaptarlos a tu marca, con los enlaces para que los revises.',
      ],
    },
    gaby: {
      nombre: 'Gaby', pestana: 'Campañas', rol: 'Analista de campañas de Meta Ads',
      fuente: 'Meta Ads, Meta_diario del dashboard y el libro de ventas VEN 2026', horario: 'Todos los días a las 9:30 p. m.',
      tareas: [
        'Fija un corte (la hora en que empieza) y vuelve a calcular AYER con las 24 horas completas: ventas y gasto después de las 9:30 p. m. sí cuentan.',
        'Primero verifica que los datos sean confiables: el gasto de Meta contra el del dashboard y las ventas del Excel contra las del dashboard, y avisa cualquier diferencia con su causa.',
        'Calcula cuánto gastó cada campaña con IVA incluido y cuánto vendió; ROAS por campaña y por país.',
        'Dice si cada campaña es ABO o CBO y cómo se comportó durante el día.',
        'Apagar: ROAS ≤ 1,1 en los 2 últimos días completos (24 h) y hoy ≤ 1,1 hasta las 9:30 p. m.',
        'Subir presupuesto: ROAS ≥ 2 en el último día completo y hoy ≥ 2 hasta las 9:30 p. m. Escalar (testeo → ESC): ROAS ≥ 2 en los 2 últimos días completos y hoy ≥ 2. Si no, mantener.',
        'Detecta todos los cambios que ustedes hacen en las campañas (presupuestos, pausas, campañas nuevas, escalas), se los haya recomendado o no, y sigue qué pasó después para aprender.',
        'Lleva la meta del mes para los socios: cuánto va, cuánto falta y a qué ritmo diario hay que ir.',
        'Dice qué creativos (VD) han funcionado y con qué ROAS, y aconseja qué anuncios subir para crecer la facturación.',
        'Aprende de cada día: compara lo que pronosticó con el cierre real de 24 h y te dice lo que aprendió en máximo 10 líneas.',
        'Si a las 8 p. m. del día siguiente no le has dado retroalimentación, compara sola ese informe con el anterior y guarda lo aprendido.',
        'Su informe se descarga en PDF de 3 páginas con «Descargar PDF».',
        'Solo recomienda: los cambios los hacen ustedes a mano para el día siguiente.',
      ],
    },
  };
  const ORDEN = ['luis', 'paula', 'jose', 'gaby'];
  // Retroalimentación rápida: cada botón agrega una frase al cuadro (se puede completar antes de guardar)
  const RAPIDA = [['👍 Bien así', 'Bien así, sigue igual.'], ['✂️ Muy largo', 'Muy largo: resume más y deja solo lo importante.'], ['➖ Sobra', 'Sobra: '], ['➕ Falta', 'Falta: '], ['⭐ Esto sí importa', 'Esto sí importa, dale prioridad: ']];

  let actual = AGENTES[LS.get('idealab_agente')] ? LS.get('idealab_agente') : 'luis';
  let datos = null, pendientes = {}, cargando = false, error = '', verPerfil = false, pidiendo = '', msgPedir = {}, sondeo = null;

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

  // ---- Mismo corte de datos: el informe y el dashboard tienen que mirar la misma foto
  // Luis y Gaby (y Paula) anotan en datos.corte la hora hasta la que leyeron. Si el dashboard que tienes abierto
  // es más viejo que el informe, los números no van a coincidir: se avisa y se actualiza solo una vez.
  const USA_DASH = { luis: true, gaby: true };
  const horaDash = () => {
    const J = window.idealabUltimosDatos; if (!J) return 0;
    if (J.generado) { const t = new Date(J.generado).getTime(); if (!isNaN(t)) return t; }
    return document.body.dataset.copia ? 0 : (window.__anDatosHora || 0);
  };
  const horaCorta = (ms) => new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
  const corteDe = (r) => {
    const c = r && r.datos && r.datos.corte;
    if (c) { const m = String(c).match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})/); if (m) { const t = Date.parse(m[1] + 'T' + ('0' + m[2]).slice(-2) + ':' + m[3] + ':00-05:00'); if (!isNaN(t)) return t; } }
    const f = new Date(r && r.fecha).getTime(); return isNaN(f) ? 0 : f;
  };
  const dashViejo = (r) => { if (!r || !USA_DASH[actual]) return false; const d = horaDash(), c = corteDe(r); return !!c && (!d || c - d > 2 * 60000); };
  let autoActualizado = {}, actualizando = false;
  const actualizarDash = () => { const b = $('actualizar2') || $('actualizar'); if (!b) return false; actualizando = true; b.click(); return true; };
  document.addEventListener('idealab-datos', () => {
    if (!(window.idealabUltimosDatos && window.idealabUltimosDatos.generado) && !document.body.dataset.copia) window.__anDatosHora = Date.now();
    actualizando = false; if ($('analitica') && !$('analitica').hidden) pintar();
  });
  // Al abrir un informe más nuevo que los datos del dashboard, se traen los datos una vez (sin que nadie tenga que acordarse)
  const revisarCorte = () => {
    const ult = datos && datos[actual] && datos[actual][0];
    if (!dashViejo(ult) || autoActualizado[ult.id] || actualizando) return;
    autoActualizado[ult.id] = true; actualizarDash();
  };

  // Mientras haya informes pedidos en cola, se vuelve a mirar cada minuto
  const vigilar = () => {
    const hay = Object.keys(pendientes || {}).length > 0;
    if (hay && !sondeo) sondeo = setInterval(() => { if (!document.hidden && $('analitica') && !$('analitica').hidden) cargar(true); }, 60000);
    if (!hay && sondeo) { clearInterval(sondeo); sondeo = null; }
  };

  const cargar = async (silencio) => {
    if (cargando) return; cargando = true; error = ''; if (!silencio) pintar();
    try { const r = await window.idealabEnviar({ accion: 'agentes_leer', limite: 30 }); datos = r.agentes || {}; pendientes = r.pendientes || {}; }
    catch (e) { const m = String((e && e.message) || e); error = /desconocida|agentes_ is not defined/i.test(m) ? 'Falta activar Analítica en el servidor (Agentes.gs).' : 'No se pudieron traer los informes: ' + m; }
    cargando = false; vigilar(); pintar(); revisarCorte();
  };

  const pintarTabs = () => {
    document.querySelectorAll('#an-tabs [data-a]').forEach((b) => {
      const sel = b.dataset.a === actual; b.setAttribute('aria-selected', sel ? 'true' : 'false'); b.tabIndex = sel ? 0 : -1;
      const ult = datos && datos[b.dataset.a] && datos[b.dataset.a][0];
      b.classList.toggle('an-alerta', !!(ult && ult.estado !== 'ok'));
    });
  };

  const tarjetaInforme = (r, i) => {
    const fb = r.feedback ? '<div class="an-fb-hecho"><b>Tu retroalimentación' + (r.feedback_por ? ' (' + esc(r.feedback_por) + ')' : '') + ':</b> ' + esc(r.feedback) + '</div>' : '';
    return '<article class="ag-card an-inf" data-estado="' + esc(r.estado) + '" data-id="' + esc(r.id) + '">'
      + '<header><span class="an-est">' + (ESTADO[r.estado] || esc(r.estado)) + '</span>'
      + (r.revisado ? '<span class="an-rev">✓ Revisado</span>' : '')
      + (r.datos && r.datos.corte ? '<span class="an-corte" title="Hora hasta la que el agente leyó los datos">Datos hasta las ' + esc(horaCorta(corteDe(r))) + '</span>' : '')
      + '<time datetime="' + esc(r.fecha) + '">' + esc(fechaLarga(r.fecha)) + '</time></header>'
      + '<h3>' + esc(r.titulo) + '</h3><div class="an-res">' + md(r.resumen) + '</div>'
      + (r.detalle ? '<details' + (i === 0 ? ' open' : '') + '><summary>Ver informe completo</summary><div class="an-det">' + md(r.detalle) + '</div></details>' : '')
      + fb
      + (actual === 'gaby' && r.datos ? '<div class="an-pdf"><button type="button" class="ag-btn an-pdf-btn" data-id="' + esc(r.id) + '">Descargar PDF</button><span class="ag-note an-pdf-msg"></span></div>' : '')
      + '<details class="an-fb"><summary>' + (r.feedback ? 'Cambiar retroalimentación' : 'Retroalimentación / revisado') + '</summary>'
      + '<label class="an-fb-chk"><input type="checkbox" class="an-fb-rev"' + (r.revisado ? ' checked' : '') + '> Revisado</label>'
      + '<div class="an-fb-rap">' + RAPIDA.map((q) => '<button type="button" class="an-fb-q" data-t="' + esc(q[1]) + '">' + q[0] + '</button>').join('') + '</div>'
      + '<textarea class="an-fb-txt" rows="3" placeholder="Dile al agente qué ajustar: qué está bien, qué no importa, qué buscar distinto… Lo lee en su próxima tarea y lo guarda en su memoria.">' + esc(r.feedback) + '</textarea>'
      + '<div class="an-fb-acc"><button type="button" class="ag-btn an-fb-guardar">Guardar</button><span class="an-fb-msg ag-note"></span></div></details>'
      + '<button type="button" class="an-borrar" data-id="' + esc(r.id) + '" title="Borrar este informe">Borrar</button>'
      + '</article>';
  };

  const pintar = () => {
    const caja = $('an-cuerpo'); if (!caja) return;
    pintarTabs();
    const A = AGENTES[actual], lista = (datos && datos[actual]) || [], ult = lista[0], pend = pendientes[actual];
    const estadoTxt = cargando && !datos ? 'Cargando…' : ult ? 'Último informe ' + hace(ult.fecha) : 'Aún sin informes';
    let html = '<div class="an-grid' + (verPerfil ? '' : ' sin-perfil') + '">'
      + '<article class="ag-card an-perfil" data-a="' + actual + '"' + (verPerfil ? '' : ' hidden') + '>'
      + '<div class="an-cab"><span class="an-ava" aria-hidden="true">' + A.nombre[0] + '</span><div><h2>' + A.nombre + '</h2><p class="an-rol">' + A.rol + '</p></div></div>'
      + '<dl class="an-ficha"><div><dt>Trabaja</dt><dd>' + A.horario + ' (y cuando lo pidas)</dd></div><div><dt>Lee</dt><dd>' + A.fuente + '</dd></div><div><dt>Estado</dt><dd>' + estadoTxt + '</dd></div></dl>'
      + '<h3>Sus tareas</h3><ul class="an-tareas">' + A.tareas.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>'
      + '<p class="ag-note">Corre solo como tarea programada de Claude y deja aquí lo que encuentra. Recuerda tu retroalimentación en las próximas tareas. No apaga anuncios ni cambia presupuestos: si algo hay que hacer, te lo propone.</p>'
      + '</article><div class="an-informes">';
    // Botón «Solicitar informe» al lado del agente
    let nota = msgPedir[actual] || '';
    if (!nota && pend) nota = A.nombre + ' tiene un informe pedido ' + hace(pend.fecha) + (pend.estado === 'tomada' ? ': ya lo está haciendo.' : ': lo empieza en la próxima ronda (máx. 1 hora).');
    if (!nota) nota = A.inmediato ? 'Reporte de las ventas de hoy hasta este momento.' : 'Le pide a ' + A.nombre + ' un informe fuera de su horario.';
    const ocupado = pidiendo === actual || (!!pend && !A.inmediato);
    html += '<div class="an-pedir"><button type="button" class="ag-btn an-pedir-btn" id="an-pedir" data-a="' + actual + '"' + (ocupado ? ' disabled' : '') + '>'
      + (pidiendo === actual ? (A.inmediato ? A.nombre + ' está haciendo el reporte…' : 'Pidiendo…') : pend && !A.inmediato ? 'Informe en cola' : 'Solicitar informe') + '</button>'
      + '<span class="ag-note">' + esc(nota) + '</span></div>';
    if (!error && dashViejo(ult)) {
      const d = horaDash();
      html += '<div class="an-desfase" role="status"><span>⚠ ' + (actualizando ? 'Trayendo los datos más recientes del dashboard para que coincidan con este informe…' : 'Tu dashboard tiene datos ' + (d ? 'de las ' + esc(horaCorta(d)) : 'guardados') + ' y este informe de ' + A.nombre + ' usa datos hasta las ' + esc(horaCorta(corteDe(ult))) + ': los números no van a coincidir hasta que actualices.') + '</span>'
        + (actualizando ? '' : '<button type="button" class="ag-btn" id="an-act-dash">↻ Actualizar datos</button>') + '</div>';
    }
    if (error) html += '<p class="an-vacio an-err">' + esc(error) + '</p>';
    else if (cargando && !datos) html += '<p class="an-vacio">Trayendo los informes…</p>';
    else if (!lista.length) html += '<p class="an-vacio">' + A.nombre + ' todavía no ha dejado informes. Aparecerán aquí después de su próxima tarea.</p>';
    lista.forEach((r, i) => { html += tarjetaInforme(r, i); });
    html += '</div></div>';
    // No repintar encima de lo que alguien está escribiendo
    const escribiendo = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('an-fb-txt') && caja.contains(document.activeElement);
    if (!escribiendo) caja.innerHTML = html;
  };

  // Tocar la pestaña muestra (o esconde) el nombre del agente y lo que hace
  const elegir = (a, tocar) => {
    if (!AGENTES[a]) return;
    if (tocar) verPerfil = a === actual ? !verPerfil : true;
    actual = a; LS.set('idealab_agente', a); pintar(); revisarCorte();
  };

  const solicitar = async (a) => {
    if (pidiendo) return; pidiendo = a; msgPedir[a] = ''; pintar();
    try {
      const r = await window.idealabEnviar({ accion: 'agentes_solicitar', agente: a, quien: yo() });
      if (r && r.en_cola) msgPedir[a] = 'Listo: ' + AGENTES[a].nombre + ' hará el informe en la próxima ronda (máx. 1 hora). Aparecerá aquí arriba.';
      const l = await window.idealabEnviar({ accion: 'agentes_leer', limite: 30 }); datos = l.agentes || {}; pendientes = l.pendientes || {};
    } catch (e) {
      const m = String((e && e.message) || e);
      msgPedir[a] = /desconocida/i.test(m) ? 'Falta actualizar el servidor para pedir informes.' : 'No se pudo pedir el informe: ' + m;
    }
    pidiendo = ''; vigilar(); pintar();
  };

  const guardarFb = async (card) => {
    const id = card.dataset.id, txt = card.querySelector('.an-fb-txt').value.trim(), rev = card.querySelector('.an-fb-rev').checked;
    const btn = card.querySelector('.an-fb-guardar'), msg = card.querySelector('.an-fb-msg');
    btn.disabled = true; msg.textContent = 'Guardando…';
    try {
      await window.idealabEnviar({ accion: 'agentes_feedback', id, revisado: rev || !!txt, feedback: txt, quien: yo() });
      Object.keys(datos || {}).forEach((k) => datos[k].forEach((r) => { if (r.id === id) { r.revisado = rev || !!txt; r.feedback = txt; r.feedback_por = yo(); } }));
      document.activeElement && document.activeElement.blur && document.activeElement.blur();
      pintar();
    } catch (e) { btn.disabled = false; msg.textContent = 'No se pudo guardar: ' + String((e && e.message) || e); }
  };

  const iniciar = () => {
    const tabs = $('an-tabs'); if (!tabs) return;
    tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) elegir(b.dataset.a, true); });
    tabs.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = ORDEN.indexOf(actual), n = ORDEN[(i + (e.key === 'ArrowRight' ? 1 : ORDEN.length - 1)) % ORDEN.length];
      elegir(n); const b = tabs.querySelector('[data-a="' + n + '"]'); if (b) b.focus();
    });
    $('an-cuerpo').addEventListener('click', async (e) => {
      const p = e.target.closest('#an-pedir'); if (p) { solicitar(p.dataset.a); return; }
      if (e.target.closest('#an-act-dash')) { actualizarDash(); pintar(); return; }
      const g = e.target.closest('.an-fb-guardar'); if (g) { guardarFb(g.closest('.an-inf')); return; }
      const q = e.target.closest('.an-fb-q');
      if (q) { const ta = q.closest('.an-inf').querySelector('.an-fb-txt'); ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + q.dataset.t; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); return; }
      const pdf = e.target.closest('.an-pdf-btn');
      if (pdf) {
        const r = ((datos && datos[actual]) || []).find((x) => x.id === pdf.dataset.id), msg = pdf.parentNode.querySelector('.an-pdf-msg');
        if (!r || !window.idealabInformePDF) return;
        pdf.disabled = true; pdf.textContent = 'Armando el PDF…'; msg.textContent = '';
        try { await window.idealabInformePDF.generar(r); } catch (err) { msg.textContent = 'No se pudo generar: ' + String((err && err.message) || err); }
        pdf.disabled = false; pdf.textContent = 'Descargar PDF'; return;
      }
      const b = e.target.closest('.an-borrar'); if (!b) return;
      if (b.dataset.conf !== '1') { b.dataset.conf = '1'; b.textContent = '¿Seguro? Toca otra vez'; setTimeout(() => { b.dataset.conf = ''; b.textContent = 'Borrar'; }, 4000); return; }
      b.disabled = true; b.textContent = 'Borrando…';
      try { await window.idealabEnviar({ accion: 'agentes_borrar', id: b.dataset.id }); Object.keys(datos || {}).forEach((k) => { datos[k] = datos[k].filter((r) => r.id !== b.dataset.id); }); pintar(); }
      catch (err) { b.disabled = false; b.textContent = 'No se pudo borrar'; }
    });
    $('an-cuerpo').addEventListener('change', (e) => {
      // Marcar revisado guarda al instante
      if (!e.target.classList.contains('an-fb-rev')) return;
      const card = e.target.closest('.an-inf'); if (card) guardarFb(card);
    });
    pintar();
  };
  iniciar();

  window.idealabAnalitica = {
    abrir: () => { pintar(); revisarCorte(); if (!datos || Date.now() - (window.__anCarga || 0) > 60000) { window.__anCarga = Date.now(); cargar(); } },
  };
})();
