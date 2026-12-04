// ---------- Análisis: los mensajes que dejan los agentes (pestaña «Analisis» de la hoja del dashboard) ----------
(function () {
  const $ = (id) => document.getElementById(id);
  const LSg = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const LSs = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  // Cada área tiene su agente. «cada» = minutos entre revisiones (para saber si está al día).
  const AGENTES = [
    { area: 'Excel', agente: 'Luis', color: '#34D399', cada: 60, horario: 'Cada hora',
      tarea: 'Revisa el Excel de ventas (VEN 2026) pestaña por pestaña, en todos los países: ventas repetidas, ventas sin fecha, sin valor, sin ID del anuncio o sin número. Recuerda lo que ya avisó y te dice qué es nuevo, qué sigue pendiente y qué ya se corrigió.',
      ahora: true },
    { area: 'Vexxa', agente: 'Paula', color: '#60A5FA', cada: 24 * 60, horario: 'Todos los días',
      tarea: 'Revisa Vexxa: flujos de WhatsApp activos, ventas aprobadas y ejecuciones con errores, y avisa si algo se cayó o dejó de vender.' },
    { area: 'Espi', agente: 'José', color: '#C084FC', cada: 24 * 60, horario: 'Todos los días',
      tarea: 'Espía la Biblioteca de anuncios de Meta buscando productos nuevos que se están pautando fuerte en nuestros países y nichos (arteterapia, devocionales, manualidades), y deja los hallazgos con su enlace.' },
  ];
  const ESTADO = { ok: ['✓ Todo bien', 'ok'], alerta: ['⚠ Alerta', 'alerta'], info: ['● Info', 'info'] };

  let mensajes = [], cargado = false, cargando = false, error = '', filtro = 'todos', timer = null;
  let area = LSg('idealab_an_area') || 'Excel';
  if (!AGENTES.some((a) => a.area === area)) area = 'Excel';

  const hoyTxt = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  const hora12 = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return ((h % 12) || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' a. m.' : ' p. m.'); };
  const fechaTxt = (f) => {
    const m = String(f || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}:\d{2}))?/);
    if (!m) return f || '';
    const d = m[1] + '-' + m[2] + '-' + m[3];
    const ayer = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(Date.now() - 864e5));
    const dia = d === hoyTxt() ? 'Hoy' : d === ayer ? 'Ayer' : m[3] + '/' + m[2];
    return dia + (m[4] ? ' · ' + hora12(m[4]) : '');
  };
  // minutos desde la fecha (las fechas vienen en hora de Colombia, UTC-5)
  const hace = (f) => { const m = String(f || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/); if (!m) return null; return (Date.now() - Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] + 5, +m[5])) / 6e4; };
  const haceTxt = (min) => min == null ? '' : min < 1 ? 'hace un momento' : min < 60 ? 'hace ' + Math.round(min) + ' min' : min < 48 * 60 ? 'hace ' + Math.round(min / 60) + ' h' : 'hace ' + Math.round(min / 1440) + ' días';
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const msg = (t, ok) => { const m = $('an-msg'); m.textContent = t || ''; m.className = 'ag-msg ' + (ok ? 'ok' : 'err'); };

  async function leer() {
    if (cargando) return; cargando = true; pintar();
    try {
      const r = await window.idealabEnviar({ accion: 'analisis_leer', limite: 600 });
      mensajes = r.mensajes || []; cargado = true; error = '';
    } catch (e) {
      error = /desconocida/i.test(e.message || '') ? 'Falta instalar Analisis.gs en el servidor de Apps Script (las instrucciones están arriba del archivo).' : 'No se pudieron cargar los mensajes: ' + (e.message || e);
    }
    cargando = false; pintar();
  }

  async function revisarAhora(b) {
    b.disabled = true; b.textContent = 'Revisando…'; msg('');
    try { await window.idealabEnviar({ accion: 'analisis_luis_ahora' }); await leer(); msg('Listo: Luis terminó la revisión.', true); }
    catch (e) { msg('No se pudo revisar: ' + (e.message || e), false); }
    b.disabled = false; b.textContent = '↻ Revisar ahora';
  }

  function pintarTabs() {
    const T = $('an-tabs'); T.replaceChildren();
    AGENTES.forEach((a) => {
      const b = el('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(a.area === area));
      const dot = el('i', 'an-dot'); dot.style.background = a.color;
      const alertas = mensajes.filter((m) => m.area === a.area);
      const ult = alertas[0];
      b.append(dot, el('span', '', a.area), el('small', '', a.agente));
      if (ult && ult.estado === 'alerta') b.appendChild(el('em', 'an-badge', '!'));
      b.addEventListener('click', () => { area = a.area; LSs('idealab_an_area', area); pintar(); });
      T.appendChild(b);
    });
  }

  function pintarAgente(a, propios) {
    const C = $('an-agente'); C.replaceChildren(); C.style.setProperty('--an-c', a.color);
    const av = el('div', 'an-av', a.agente.charAt(0));
    const ult = propios[0], min = ult ? hace(ult.fecha) : null;
    const activo = min != null && min <= a.cada * 1.6;
    const info = el('div', 'an-info');
    const tit = el('div', 'an-nom'); tit.append(el('b', '', a.agente), el('span', 'an-area', 'Agente de ' + a.area));
    const est = el('span', 'an-est ' + (activo ? 'on' : 'off'), activo ? 'Activo' : ult ? 'Sin reportar a tiempo' : 'Esperando su primer reporte');
    tit.appendChild(est);
    info.append(tit, el('p', 'an-tarea', a.tarea));
    const meta = el('div', 'an-meta');
    meta.append(el('span', '', '⏱ ' + a.horario));
    if (ult) meta.append(el('span', '', 'Último reporte: ' + fechaTxt(ult.fecha) + ' (' + haceTxt(min) + ')'));
    if (a.ahora) { const b = el('button', 'ag-btn', '↻ Revisar ahora'); b.type = 'button'; b.title = 'Pedirle a ' + a.agente + ' que revise ya, sin esperar la hora'; b.addEventListener('click', () => revisarAhora(b)); meta.appendChild(b); }
    info.appendChild(meta);
    C.append(av, info);
  }

  function pintarLista(propios) {
    const L = $('an-lista'); L.replaceChildren();
    const ver = propios.filter((m) => filtro === 'todos' || m.estado === 'alerta');
    $('an-vacio').hidden = !cargado || ver.length > 0 || !!error;
    $('an-vacio').textContent = propios.length ? 'No hay alertas en estos mensajes.' : 'Este agente todavía no ha dejado mensajes.';
    let dia = '';
    ver.slice(0, 200).forEach((m) => {
      const d = String(m.fecha).slice(0, 10);
      if (d !== dia) { dia = d; L.appendChild(el('div', 'an-dia', fechaTxt(d))); }
      const [etq, cls] = ESTADO[m.estado] || ESTADO.info;
      const it = el('div', 'an-it ' + cls);
      const cab = el('div', 'an-cab');
      cab.append(el('span', 'an-hora', fechaTxt(m.fecha).split(' · ')[1] || fechaTxt(m.fecha)), el('span', 'an-tag ' + cls, etq), el('span', 'an-de', m.agente));
      it.append(cab, el('p', 'an-txt', m.mensaje));
      if (m.detalle) {
        const det = el('pre', 'an-det', m.detalle); det.hidden = true;
        const b = el('button', 'ag-x an-ver', 'Ver detalle'); b.type = 'button';
        b.addEventListener('click', () => { det.hidden = !det.hidden; b.textContent = det.hidden ? 'Ver detalle' : 'Ocultar detalle'; });
        it.append(b, det);
      }
      L.appendChild(it);
    });
  }

  function pintar() {
    if (!$('an-lista')) return;
    const a = AGENTES.find((x) => x.area === area);
    const propios = mensajes.filter((m) => m.area === a.area || (!m.area && m.agente === a.agente));
    pintarTabs(); pintarAgente(a, propios); pintarLista(propios);
    document.querySelectorAll('#an-filtro [data-f]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filtro)));
    if (error) msg(error, false); else if (cargando && !cargado) msg('Cargando mensajes…', true); else if ($('an-msg').textContent === 'Cargando mensajes…') msg('');
  }

  document.addEventListener('DOMContentLoaded', init); if (document.readyState !== 'loading') init();
  function init() {
    if (init.listo || !$('an-lista')) return; init.listo = true;
    $('an-recargar').addEventListener('click', leer);
    $('an-filtro').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { filtro = b.dataset.f; pintar(); } });
    pintar();
  }

  window.idealabAnalisis = {
    abrir() {
      init(); leer();
      clearInterval(timer);
      timer = setInterval(() => { if (window.idealabVista && window.idealabVista() === 'analisis') leer(); else clearInterval(timer); }, 5 * 60 * 1000);
    },
  };
})();
