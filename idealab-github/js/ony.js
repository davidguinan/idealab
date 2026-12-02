/* ONY · asistente de IA de IdeaLab (habla con Claude a través del servidor de Apps Script) */
(function () {
  const $ = (id) => document.getElementById(id);
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const hoyBog = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  const horaBog = () => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', hour: 'numeric', hour12: false }).format(new Date())) % 24;
  const sumar = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const esTrab = () => window.idealabRol === 'creativos';
  const enviar = (b) => window.idealabEnviar(b);
  const D = (id) => { const x = window.dash && window.dash.data(id); return x && x.status === 'ok' ? x.data : []; };
  const r2 = (v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 100) / 100);
  const NOMBRES_VISTA = { inicio: 'Inicio', resumen: 'Resumen', campanas: 'Campañas', graficas: 'Gráficas', paginas: 'Fan pages', numeros: 'Números', creativos: 'Creativos', contabilidad: 'Contabilidad', config: 'Configuración', boda: 'Boda' };

  // ---------- Lo que ONY ve de la app ----------
  const contexto = () => {
    const crs = D('creativos').map((c) => ({ codigo: c.codigo, tipo: c.tipo, estado: c.estado, subido: c.subido, por: c.por, enfoque: c.enfoque || undefined, nota: c.nota || undefined, paises: (c.paises || []).map((p) => p.pais + ': testeo ' + p.inicio + (p.escala ? ', escaló ' + p.escala : '') + (p.fin ? ', apagado ' + p.fin : ', activo')), rendimiento: c.rendimiento || undefined })).slice(0, 80);
    const rendG = window.idealabCrRend ? { referencias: window.idealabCrRend.referencias, evitar: window.idealabCrRend.evitar, hasta: window.idealabCrRend.hasta } : undefined;
    if (esTrab()) return { creativos: crs, linea_creativos: rendG };
    const R = D('resumen'), P = window.dash.params();
    const paises = R.filter((x) => x.nivel === 'pais' || x.nivel === 'total').map((x) => ({ pais: x.nombre, gasto_con_iva: x.gasto_iva, ventas: x.ventas_total_cop, n_ventas: x.ventas_total_n, roas: x.roas, utilidad: x.ganancia, conversaciones: x.conversaciones, costo_conv: x.costo_conv, pct_conv: x.pct_conv })).filter((x) => x.gasto_con_iva || x.ventas);
    const MC = D('meta_campanas'), MJ = D('meta_conjuntos');
    const nomCamp = {}; MC.forEach((c) => { nomCamp[c.campana_id] = c.campana; });
    const tipoCamp = {}; MC.forEach((c) => { tipoCamp[c.campana_id] = c.presupuesto ? 'CBO' : 'ABO'; });
    const campanas = R.filter((x) => x.nivel === 'campana').sort((a, b) => (b.activa - a.activa) || b.gasto - a.gasto).slice(0, 45).map((x) => ({ id: x.campana_id, nombre: x.nombre, pais: x.pais, estado: x.estado_meta, tipo: tipoCamp[x.campana_id] || '', presupuesto_diario: x.presupuesto, gasto_con_iva: x.gasto_iva, ventas: x.ventas_total_cop, n_ventas: x.ventas_total_n, roas: x.roas, conversaciones: x.conversaciones, costo_conv: x.costo_conv, recomendacion_app: x.recomendacion }));
    const conjuntos = MJ.filter((j) => j.estado === 'ACTIVE').slice(0, 80).map((j) => ({ id: j.conjunto_id, nombre: j.conjunto, campana_id: j.campana_id, campana: nomCamp[j.campana_id] || '', presupuesto_diario: j.presupuesto || null }));
    const anuncios = R.filter((x) => x.nivel === 'anuncio').sort((a, b) => b.gasto - a.gasto).slice(0, 50).map((x) => ({ ad_id: x.ad_id, nombre: x.nombre, campana: x.campana, conjunto: x.conjunto, estado: x.estado_meta, gasto_con_iva: x.gasto_iva, ventas: x.ventas_total_cop, roas: x.roas, conversaciones: x.conversaciones, frecuencia: r2(x.frecuencia) }));
    // Últimos 7 días: por país, por campaña activa y por conjunto activo (para la regla de los 3 días)
    const hoy = hoyBog(), desde7 = sumar(hoy, -6);
    const DI = D('diario').filter((r) => r.fecha >= desde7);
    const fila = (r) => [r.fecha, r.ventas_n, Math.round(r.ventas_cop), r.gasto_iva, r.ganancia, r.roas, r.conversaciones];
    const resDia = (f) => { const tot = DI.find((r) => r.fecha === f && r.nivel === 'total'); const pa = DI.filter((r) => r.fecha === f && r.nivel === 'pais' && (r.gasto || r.ventas_cop)); const x = (r) => ({ ventas: r.ventas_n, facturacion: Math.round(r.ventas_cop), gasto_ads_con_iva: r.gasto_iva, utilidad: r.ganancia, roas: r.roas, conversaciones: r.conversaciones }); return tot ? { fecha: f, global: x(tot), por_pais: Object.fromEntries(pa.map((r) => [r.id, x(r)])) } : { fecha: f, sin_datos: true }; };
    const dias_pais = {}; DI.filter((r) => r.nivel === 'pais' && (r.gasto || r.ventas_cop)).sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((r) => { (dias_pais[r.id] = dias_pais[r.id] || []).push(fila(r)); });
    const activas = new Set(MC.filter((c) => c.estado === 'ACTIVE').map((c) => c.campana_id));
    const dias_campana = {}; DI.filter((r) => r.nivel === 'campana' && activas.has(r.id) && r.gasto).sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((r) => { (dias_campana[r.nombre + ' (' + r.id + ')'] = dias_campana[r.nombre + ' (' + r.id + ')'] || []).push(fila(r)); });
    const conjAct = new Set(conjuntos.map((j) => j.id)), nomConj = {}; MJ.forEach((j) => { nomConj[j.conjunto_id] = j.conjunto + ' · ' + (nomCamp[j.campana_id] || ''); });
    const adConj = {}, gc = {};
    D('meta_dias').forEach((r) => { if (r.conjunto_id) adConj[r.ad_id] = r.conjunto_id; if (r.fecha >= desde7 && conjAct.has(r.conjunto_id)) { const k = r.conjunto_id + '|' + r.fecha; (gc[k] = gc[k] || { j: r.conjunto_id, f: r.fecha, g: 0, v: 0, c: 0 }); gc[k].g += r.gasto; gc[k].c += r.conversaciones || 0; } });
    D('ventas_cop').forEach((v) => { const j = adConj[v.ad_id]; if (j && v.fecha >= desde7 && conjAct.has(j) && v.valor_cop) { const k = j + '|' + v.fecha; (gc[k] = gc[k] || { j, f: v.fecha, g: 0, v: 0, c: 0 }); gc[k].v += v.valor_cop; } });
    const dias_conjunto = {}; Object.values(gc).sort((a, b) => a.f.localeCompare(b.f)).forEach((x) => { const k = nomConj[x.j] + ' (' + x.j + ')'; (dias_conjunto[k] = dias_conjunto[k] || []).push([x.f, null, Math.round(x.v), Math.round(x.g * 1.19), Math.round(x.v - x.g * 1.19), x.g > 0 ? r2(x.v / (x.g * 1.19)) : null, x.c]); });
    const bots = D('numeros_uso').map((n) => ({ codigo: n.codigo, producto: window.idealabProducto.NOMBRE_PROD[window.idealabProducto.prodNum(n)], estado: n.estado, mensajes_hoy: n.msg_hoy, campanas: n.campanas, pagina: n.pagina }));
    const estadoDatos = {}; ['meta_rango', 'meta_hoy', 'meta_campanas', 'ventas', 'resumen', 'diario', 'meta_dias'].forEach((id) => { const x = window.dash.data(id); estadoDatos[id] = x ? x.status + (x.status === 'ok' ? ' (' + (x.data || []).length + ' filas)' : x.message ? ': ' + x.message : '') : 'sin cargar'; });
    return { estado_de_los_datos: estadoDatos, hoy: resDia(hoy), ayer: resDia(sumar(hoy, -1)), periodo: { desde: P.desde, hasta: P.hasta }, paises_del_periodo: paises, campanas, conjuntos_activos: conjuntos, anuncios, dias_columnas: ['fecha', 'n_ventas', 'facturacion', 'gasto_ads_con_iva', 'utilidad', 'roas', 'conversaciones'], dias_pais, dias_campana, dias_conjunto, bots, creativos: crs.slice(0, 40), linea_creativos: rendG };
  };
  const contextoTxt = () => { let c = contexto(); let t = JSON.stringify(c); if (t.length > 55000 && c.anuncios) { c.anuncios = c.anuncios.slice(0, 20); c.creativos = c.creativos.slice(0, 25); t = JSON.stringify(c); } return t.slice(0, 58000); };

  // ---------- Texto con formato sencillo (negritas, listas, títulos) ----------
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const md = (t) => {
    const lineas = esc(t).split('\n'); let html = '', lista = null, cab = [];
    const cerrar = () => { if (lista) { html += lista === 'tabla' ? '</div>' : '</' + lista + '>'; lista = null; } };
    // Enlaces: se guardan aparte para que los _ o * de la URL no se vuelvan cursiva o negrita
    const inl = (s0) => {
      const L = [], ph = (h) => { L.push(h); return '\u0000' + (L.length - 1) + '\u0000'; };
      const corto = (u) => { const d = u.replace(/&amp;/g, '&').replace(/^https?:\/\/(www\.)?/, ''); return (d.length > 46 ? d.slice(0, 44) + '…' : d).replace(/&/g, '&amp;'); };
      let s = String(s0).replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, t, u) => ph('<a href="' + u + '" target="_blank" rel="noopener">' + t + '</a>'))
        .replace(/https?:\/\/[^\s<>"')\]]*[^\s<>"')\].,;:!?]/g, (u) => ph('<a href="' + u + '" target="_blank" rel="noopener">' + corto(u) + '</a>'));
      s = inlF(s);
      return s.replace(/\u0000(\d+)\u0000/g, (m, i) => L[Number(i)]);
    };
    const inlF = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/g, '$1<b>$2</b>').replace(/(^|[\s(])_(?!\s)(.+?)_(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
    lineas.forEach((l) => {
      if (/^\s*\|.*\|\s*$/.test(l)) { if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) return; const cel = l.trim().slice(1, -1).split('|').map((c) => inl(c.trim())); if (lista !== 'tabla') { cerrar(); lista = 'tabla'; cab = cel; html += '<div class="ony-filas">'; return; } const quita = (x) => x.replace(/<[^>]+>/g, ''); const tot = /^total/i.test(quita(cel[0] || '')); html += '<div class="ony-fila' + (tot ? ' tot' : '') + '"><b>' + (cel[0] || '') + '</b><span>' + cel.slice(1).map((c, i) => (cab[i + 1] ? '<i>' + quita(cab[i + 1]) + '</i> ' : '') + '<b>' + c + '</b>').join('<br>') + '</span></div>'; return; }
      const m1 = l.match(/^\s*[-•*]\s+(.*)/), m2 = l.match(/^\s*\d+[.)]\s+(.*)/), h = l.match(/^#{1,4}\s+(.*)/);
      if (m1) { if (lista !== 'ul') { cerrar(); html += '<ul>'; lista = 'ul'; } html += '<li>' + inl(m1[1]) + '</li>'; }
      else if (m2) { if (lista !== 'ol') { cerrar(); html += '<ol>'; lista = 'ol'; } html += '<li>' + inl(m2[1]) + '</li>'; }
      else { cerrar(); if (h) html += '<p><b>' + inl(h[1]).replace(/<\/?b>/g, '') + '</b></p>'; else if (l.trim()) html += '<p>' + inl(l) + '</p>'; }
    });
    cerrar(); return html;
  };
  // Separa el bloque ```acciones [...]``` de la respuesta
  const separar = (t) => {
    let acciones = [];
    const limpio = String(t || '').replace(/```acciones\s*([\s\S]*?)```/g, (m, j) => { try { const a = JSON.parse(j); if (Array.isArray(a)) acciones = acciones.concat(a); } catch (e) {} return ''; });
    return { texto: limpio.trim(), acciones };
  };

  // ---------- Panel ----------
  const panel = $('ony-panel'), lista = $('ony-msgs'), entrada = $('ony-in'), btnEnviar = $('ony-enviar');
  let abierto = false, cargadoHist = false, ocupado = false, adjuntos = [], notaAdj = '';
  const abrir = (si) => {
    abierto = si === undefined ? !abierto : si;
    panel.hidden = !abierto; $('ony-fab').setAttribute('aria-expanded', String(abierto));
    document.documentElement.classList.toggle('ony-abierto', abierto);
    if (abierto) { if (!cargadoHist) cargarHistorial(); setTimeout(() => entrada.focus(), 50); }
    montar3D();
  };
  // ONY en 3D: el mismo personaje pasa del botón flotante al encabezado del chat
  const montar3D = () => { if (window.onyBot3D) window.onyBot3D.montar(abierto ? $('ony-bot-h') : $('ony-fab').querySelector('.ony-bot')); };
  window.addEventListener('ony3d-listo', montar3D);
  // ONY reacciona al tocarlo: se ríe o se sonroja (a veces las dos)
  const reaccionar = (el) => {
    if (!el || el.dataset.ocupado) return; el.dataset.ocupado = '1';
    const r = Math.random(), clases = r < 0.45 ? ['rie'] : r < 0.8 ? ['rojo'] : ['rie', 'rojo'];
    clases.forEach((c) => el.classList.add(c));
    if (el.classList.contains('es3d') && window.onyBot3D) clases.forEach((c) => window.onyBot3D.reaccion(c));
    setTimeout(() => { clases.forEach((c) => el.classList.remove(c)); delete el.dataset.ocupado; }, 1500);
  };
  $('ony-fab').addEventListener('click', () => { reaccionar($('ony-fab').querySelector('.ony-bot')); setTimeout(() => abrir(), 380); });
  $('ony-bot-h').addEventListener('click', () => reaccionar($('ony-bot-h')));
  $('ony-cerrar').addEventListener('click', () => abrir(false));
  $('nav-ony').addEventListener('click', () => abrir(panel.hidden));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && abierto) abrir(false); });

  const bajarScroll = () => { lista.scrollTop = lista.scrollHeight; };
  // Hora como en WhatsApp: «10:18 p. m.»
  const horaWa = (f) => { let d = f ? new Date(String(f).replace(' ', 'T') + ':00-05:00') : new Date(); if (isNaN(d)) d = new Date(); return new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true }).format(d).replace(/\s+/g, ' '); };
  const pie = (d, quien, fecha) => { const f = document.createElement('span'); f.className = 'ony-f'; f.textContent = horaWa(fecha); if (quien === 'yo') { const c = document.createElement('span'); c.className = 'chk'; c.textContent = '✓✓'; f.appendChild(c); } d.appendChild(f); };
  const unaBurbuja = (quien, html, extra, sigue) => {
    const d = document.createElement('div'); d.className = 'ony-m ' + (quien === 'yo' ? 'yo' : 'ony') + (sigue ? ' sigue' : '');
    if (quien === 'yo') d.textContent = html; else d.innerHTML = html;
    lista.appendChild(d); return d;
  };
  const burbuja = (quien, texto, extra) => {
    const ult = lista.lastElementChild, mismo = ult && ult.classList.contains('ony-m') && ult.classList.contains(quien === 'yo' ? 'yo' : 'ony');
    let d;
    if (quien === 'yo') {
      d = unaBurbuja('yo', texto, extra, mismo);
      if (extra && extra.imgs && extra.imgs.length) { const w = document.createElement('div'); w.className = 'ony-thumbs'; extra.imgs.forEach((u) => { const im = document.createElement('img'); im.src = u; im.alt = ''; w.appendChild(im); }); d.prepend(w); }
      pie(d, 'yo', extra && extra.fecha);
    } else {
      // ONY escribe como en WhatsApp: varios mensajes cortos (uno por párrafo, máximo 4)
      const { texto: t, acciones } = separar(texto);
      let partes = t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
      if (partes.length > 4) partes = [...partes.slice(0, 3), partes.slice(3).join('\n\n')];
      if (!partes.length) partes = [''];
      partes.forEach((x, i) => { d = unaBurbuja('ony', md(x), extra, mismo || i > 0); if (i === partes.length - 1) pie(d, 'ony', extra && extra.fecha); });
      if (acciones.length && !esTrab() && !(extra && extra.historial)) acciones.forEach((a) => d.insertBefore(tarjetaAccion(a), d.querySelector('.ony-f')));
      else if (acciones.length && extra && extra.historial) { const n = document.createElement('p'); n.className = 'ony-sub'; n.textContent = 'Propuso ' + acciones.length + (acciones.length === 1 ? ' cambio' : ' cambios') + ' (pídeselos de nuevo si los quieres aplicar).'; d.insertBefore(n, d.querySelector('.ony-f')); }
    }
    bajarScroll(); return d;
  };
  const pensando = (txt) => { $('ony-bot-h').classList.add('piensa'); if (window.onyBot3D) window.onyBot3D.pensar(true); const d = document.createElement('div'); const quitar = d.remove.bind(d); d.remove = () => { quitar(); if (!lista.querySelector('.ony-pensando')) { $('ony-bot-h').classList.remove('piensa'); if (window.onyBot3D) window.onyBot3D.pensar(false); } }; d.className = 'ony-m ony ony-pensando'; d.innerHTML = '<span class="ony-dots"><i></i><i></i><i></i></span> ' + esc(txt || 'ONY está escribiendo…'); lista.appendChild(d); bajarScroll(); return d; };

  // Propuesta de cambio: solo se aplica en Meta con el botón (y una segunda confirmación)
  const tarjetaAccion = (a) => {
    const c = document.createElement('div'); c.className = 'ony-acc';
    const t = document.createElement('div'); t.className = 'ony-acc-t';
    const nivel = a.nivel === 'campana' ? 'campaña' : a.nivel === 'anuncio' ? 'anuncio' : 'conjunto';
    t.innerHTML = a.tipo === 'apagar' ? '<b>Apagar ' + esc(nivel) + '</b> ' + esc(a.nombre || a.id) : '<b>Presupuesto del ' + esc(nivel) + '</b> ' + esc(a.nombre || a.id) + ': ' + (a.actual ? esc(cop.format(a.actual)) + ' → ' : '') + '<b>' + esc(cop.format(Number(a.nuevo) || 0)) + '</b>';
    const m = document.createElement('div'); m.className = 'ony-sub'; m.textContent = a.motivo || '';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-btn pri'; b.textContent = 'Aplicar en Meta';
    const no = document.createElement('button'); no.type = 'button'; no.className = 'ag-x'; no.textContent = 'Descartar';
    const est = document.createElement('div'); est.className = 'ony-sub';
    no.addEventListener('click', () => { c.classList.add('hecho'); est.textContent = 'Descartado.'; b.remove(); no.remove(); });
    b.addEventListener('click', async () => {
      if (!/^\d+$/.test(String(a.id || ''))) { est.textContent = 'Falta el ID en Meta; pídele a ONY que lo revise.'; return; }
      if (a.tipo !== 'apagar' && !(Number(a.nuevo) >= 1000)) { est.textContent = 'El presupuesto propuesto no es válido.'; return; }
      if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = '¿Seguro? Toca otra vez'; setTimeout(() => { if (!b.disabled) { b.dataset.seguro = ''; b.textContent = 'Aplicar en Meta'; } }, 5000); return; }
      b.disabled = true; b.textContent = 'Aplicando…';
      try {
        if (a.tipo === 'apagar') await enviar({ accion: 'meta_apagar', id: String(a.id), nivel: a.nivel, nombre: a.nombre || '' });
        else await enviar({ accion: 'presupuesto', nivel: a.nivel === 'campana' ? 'campana' : 'conjunto', id: String(a.id), presupuesto: Math.round(Number(a.nuevo)), nombre: a.nombre || '' });
        c.classList.add('hecho'); est.textContent = '✓ Aplicado en Meta.'; b.remove(); no.remove();
        if (window.dash) window.dash.refresh('meta_campanas');
      } catch (e) { est.textContent = 'No se pudo aplicar: ' + String(e.message || e).replace(/^Meta:\s*/, 'Meta dice: '); b.disabled = false; b.dataset.seguro = ''; b.textContent = 'Aplicar en Meta'; }
    });
    const fila = document.createElement('div'); fila.className = 'ony-acc-b'; fila.append(b, no);
    c.append(t, m, fila, est); return c;
  };

  const cargarHistorial = async () => {
    cargadoHist = true;
    try {
      const r = await enviar({ accion: 'ony_historial' });
      if (!r.listo) { burbuja('ony', 'Todavía no me han conectado con Claude. Hay que poner la propiedad **ANTHROPIC_KEY** en el servidor (Apps Script → Configuración del proyecto → Propiedades del script).'); return; }
      const ms = r.mensajes || [];
      if (ms.length) { const sep = document.createElement('div'); sep.className = 'ony-sep'; sep.textContent = 'Conversación anterior'; lista.prepend(sep); }
      const frag = [];
      ms.forEach((m) => frag.push([m.tipo === 'usuario' ? 'yo' : 'ony', m.texto, { fecha: m.fecha, historial: true }]));
      const actuales = [...lista.children].filter((n) => !n.classList.contains('ony-sep'));
      actuales.forEach((n) => n.remove());
      frag.forEach((x) => burbuja(...x));
      if (ms.length) { const sep = document.createElement('div'); sep.className = 'ony-sep'; sep.textContent = 'Hoy'; lista.appendChild(sep); }
      actuales.forEach((n) => lista.appendChild(n));
      if (!ms.length && !actuales.length) saludoInicial();
      bajarScroll();
    } catch (e) { if (/ony_|desconocida/i.test(String(e.message))) burbuja('ony', 'Para hablar conmigo falta actualizar el servidor (Código.gs con ONY) y publicar la nueva versión.'); }
  };
  const saludoInicial = () => {
    const ap = (window.idealabPersona && window.idealabPersona.apodo) || '';
    burbuja('ony', '¡Hola' + (ap ? ', ' + ap : '') + '! Soy **ONY**. ' + (esTrab() ? 'Te ayudo con los creativos: analizo imágenes y videos (gancho, público, dolor, solución) y te propongo versiones nuevas para testear. Adjunta un archivo con 📎 o toca «Analizar con ONY» en un creativo.' : 'Conozco la app, tus campañas y el criterio de Eduardo. Pregúntame qué escalar, qué apagar, cómo va un país o adjunta un creativo para analizarlo.'));
  };

  // ---------- Enviar ----------
  const preguntar = async (texto, opciones) => {
    if (ocupado) return;
    const o = opciones || {};
    if (!texto && !adjuntos.length && !o.saludo) return;
    ocupado = true; btnEnviar.disabled = true;
    const imgs = adjuntos.map((a) => a.url);
    if (!o.saludo) burbuja('yo', texto || 'Analiza esto', { imgs });
    const p = pensando(o.saludo ? 'ONY está preparando tu resumen de la mañana…' : adjuntos.length ? 'ONY está mirando los archivos…' : 'ONY está escribiendo…');
    // Si la app todavía está trayendo los datos (por ejemplo, recién abierta), espera hasta 40 s antes de preguntar
    const fuentes = esTrab() ? ['creativos'] : ['resumen', 'diario', 'meta_campanas', 'meta_conjuntos'];
    const listos = () => fuentes.every((id) => { const x = window.dash && window.dash.data(id); return x && x.status !== 'loading' && !x.refreshing; });
    if (!listos()) { p.lastChild.textContent = ' ONY espera a que carguen los datos de la app…'; for (let i = 0; i < 80 && !listos(); i++) await new Promise((r) => setTimeout(r, 500)); p.lastChild.textContent = ' ONY está escribiendo…'; }
    const body = { accion: o.saludo ? 'ony_saludo' : 'ony_chat', texto, contexto: contextoTxt(), pantalla: NOMBRES_VISTA[window.idealabVista ? window.idealabVista() : ''] || '', adjuntos: adjuntos.map((a) => ({ media_type: a.media_type, data: a.data })), nota_adjuntos: notaAdj };
    adjuntos = []; notaAdj = ''; pintarAdj();
    try {
      const r = await enviar(body);
      p.remove();
      if (r.respuesta) { burbuja('ony', r.respuesta); if (/gracias|te quiero|eres (el|lo) (mejor|máximo)|lindo|bonito|crack|genio/i.test(texto || '')) reaccionar($('ony-bot-h')); }
    } catch (e) {
      p.remove();
      burbuja('ony', 'Uy, no pude responder: ' + String(e.message || e) + (/ANTHROPIC_KEY/.test(String(e.message)) ? '' : '\nIntenta de nuevo en un momento.'));
    }
    ocupado = false; btnEnviar.disabled = false;
  };
  const mandar = () => { const t = entrada.value.trim(); if (!t && !adjuntos.length) return; entrada.value = ''; ajustarAlto(); preguntar(t); };
  btnEnviar.addEventListener('click', mandar);
  entrada.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); mandar(); } });
  const ajustarAlto = () => { entrada.style.height = 'auto'; entrada.style.height = Math.min(140, entrada.scrollHeight) + 'px'; };
  entrada.addEventListener('input', ajustarAlto);
  $('ony-chips').addEventListener('click', (e) => { const b = e.target.closest('button[data-q]'); if (b) preguntar(b.dataset.q); });
  $('ony-palabra-chip').addEventListener('click', () => { if (!window.idealabPalabra) return; const p = window.idealabPalabra.delDia(); burbuja('ony', '📖 **Palabra del día**\n*«' + p.texto + '»*\n**' + p.ref + '** · RVR1960\n' + p.hoy); });

  // ---------- Adjuntos: imágenes y cuadros clave de videos ----------
  const aJpeg = (fuente, w0, h0, max) => { const k = Math.min(1, (max || 1280) / Math.max(w0, h0)); const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k); c.getContext('2d').drawImage(fuente, 0, 0, c.width, c.height); const url = c.toDataURL('image/jpeg', 0.8); return { url, media_type: 'image/jpeg', data: url.split(',')[1] }; };
  const imagenDe = (blob) => new Promise((ok, mal) => { const u = URL.createObjectURL(blob); const im = new Image(); im.onload = () => { try { ok(aJpeg(im, im.naturalWidth, im.naturalHeight, 1400)); } catch (e) { mal(e); } URL.revokeObjectURL(u); }; im.onerror = () => { URL.revokeObjectURL(u); mal(new Error('No se pudo leer la imagen.')); }; im.src = u; });
  const cuadrosDe = (blob) => new Promise((ok, mal) => {
    const u = URL.createObjectURL(blob); const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
    const fin = (e, r) => { URL.revokeObjectURL(u); e ? mal(e) : ok(r); };
    v.onerror = () => fin(new Error('Este navegador no pudo abrir el video (prueba con MP4).'));
    v.onloadedmetadata = async () => {
      const dur = v.duration; if (!Number.isFinite(dur) || dur <= 0) { fin(new Error('No se pudo leer la duración del video.')); return; }
      const ts = [...new Set([0.3, 1.5, 3, dur * 0.25, dur * 0.45, dur * 0.65, dur * 0.85, Math.max(0, dur - 0.4)].map((t) => Math.min(Math.max(0, dur - 0.1), Math.round(t * 10) / 10)))].sort((a, b) => a - b).slice(0, 8);
      const out = [];
      for (const t of ts) {
        await new Promise((r) => { const h = () => { v.removeEventListener('seeked', h); r(); }; v.addEventListener('seeked', h); v.currentTime = t; setTimeout(r, 4000); });
        try { const f = aJpeg(v, v.videoWidth, v.videoHeight, 720); f.t = t; out.push(f); } catch (e) {}
      }
      fin(null, { dur, cuadros: out });
    };
  });
  const agregarArchivo = async (blob, nombre) => {
    if (/^image\//.test(blob.type)) { adjuntos.push(await imagenDe(blob)); notaAdj += (notaAdj ? '\n' : '') + 'Imagen adjunta: ' + (nombre || 'imagen') + '.'; }
    else if (/^video\//.test(blob.type) || /\.(mp4|mov|webm|m4v)$/i.test(nombre || '')) {
      const r = await cuadrosDe(blob);
      r.cuadros.forEach((c) => adjuntos.push(c));
      notaAdj += (notaAdj ? '\n' : '') + 'Video adjunto: ' + (nombre || 'video') + ' · duración ' + Math.round(r.dur) + ' s · ' + r.cuadros.length + ' cuadros clave en orden, en los segundos ' + r.cuadros.map((c) => c.t).join(', ') + ' (el primero es el gancho). No hay audio.';
    } else throw new Error('Solo imágenes o videos.');
    adjuntos = adjuntos.slice(0, 10); pintarAdj();
  };
  const pintarAdj = () => { const w = $('ony-adj'); w.replaceChildren(); w.hidden = !adjuntos.length; adjuntos.forEach((a, i) => { const s = document.createElement('span'); const im = document.createElement('img'); im.src = a.url; im.alt = ''; const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.title = 'Quitar'; x.addEventListener('click', () => { adjuntos.splice(i, 1); if (!adjuntos.length) notaAdj = ''; pintarAdj(); }); s.append(im, x); w.appendChild(s); }); };
  $('ony-file').addEventListener('change', async (e) => {
    const fs = [...e.target.files]; e.target.value = '';
    for (const f of fs) { const p = pensando('Preparando ' + f.name + '…'); try { await agregarArchivo(f, f.name); } catch (er) { burbuja('ony', String(er.message || er)); } p.remove(); }
    entrada.focus();
  });

  // Analizar un creativo de la biblioteca (se baja de Drive por partes)
  const bajarCreativo = async (c, avance) => {
    const partes = []; let desde = 0, total = 1, mime = '';
    while (desde < total) {
      const r = await window.idealabCreativos.enviar({ accion: 'creativos_bajar', id: c.id, desde });
      total = r.total; mime = r.mime; const bin = atob(r.datos); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      partes.push(arr); desde = r.hasta + 1; if (avance) avance(Math.min(1, desde / total));
    }
    return new Blob(partes, { type: mime || (c.tipo === 'Video' ? 'video/mp4' : 'image/jpeg') });
  };
  const analizarCreativo = async (c) => {
    abrir(true);
    if (ocupado) return;
    const p = pensando('Bajando ' + c.codigo + ' de Drive…');
    try {
      const blob = await bajarCreativo(c, (k) => { p.lastChild.textContent = ' Bajando ' + c.codigo + '… ' + Math.round(k * 100) + '%'; });
      await agregarArchivo(blob, c.codigo + (c.original ? ' (' + c.original + ')' : ''));
      p.remove();
      const pa = (c.paises || []).map((x) => x.pais + ': testeo desde ' + x.inicio + (x.escala ? ', escaló ' + x.escala : '') + (x.fin ? ', apagado ' + x.fin : '')).join('; ');
      const rd = c.rendimiento;
      const rdTxt = rd ? ' RESULTADOS EN CAMPAÑAS (hasta ' + ((window.idealabCrRend || {}).hasta || 'ayer') + '): nivel ' + rd.nivel + (rd.escalado ? ', ESCALÓ' : ', no escaló') + '. ' + rd.paises.map((x) => x.pais + ': desde ' + x.inicio + (x.escalado ? ', escaló ' + x.inicio_escala : '') + (x.pautando ? ', pautando' : ', ya no se pauta') + (x.roas !== undefined ? ', gasto con IVA ' + x.gasto_iva + ', ' + x.ventas_n + ' ventas, ROAS ' + x.roas + ', ' + x.conversaciones + ' conversaciones' : '') + ' (' + x.mensaje + ')').join('; ') : ' Este creativo todavía no se ha pautado en ninguna campaña.';
      notaAdj += '\nEs el creativo ' + c.codigo + ' de la biblioteca (' + c.tipo + ', estado ' + c.estado + ')' + (c.enfoque ? '. Enfoque que le puso el equipo: ' + c.enfoque : '') + (pa ? '. Historial por país: ' + pa : '') + (c.nota ? '. Nota: ' + c.nota : '') + '.' + rdTxt;
      preguntar('Analiza el creativo ' + c.codigo + ' con el criterio de Eduardo: descripción, ' + (c.tipo === 'Video' ? 'duración, ' : '') + 'gancho, MENSAJE, DOLOR que toca, SOLUCIÓN que ofrece, PÚBLICO al que va dirigido y objetivo. ' + (rd ? (rd.nivel === 'Excelente' || rd.nivel === 'Bueno' ? 'Como sí vendió, explica por qué funcionó y propón 2 o 3 creativos similares por esa misma línea.' : rd.nivel === 'En testeo' ? 'Está en testeo: dime qué vigilar y qué mejorarías ya.' : 'Como no funcionó, explica por qué crees que falló y propón 2 o 3 versiones con otro enfoque.') : 'Aún no se ha pautado: dime si lo subirías a testeo y qué le mejorarías antes.') + ' Después busca en la web de 3 a 6 anuncios o videos virales parecidos (TikTok, Instagram, Facebook o la Biblioteca de anuncios de Meta) para modelar, con sus enlaces reales. Termina con recomendaciones concretas para el equipo de creativos.');
    } catch (e) { p.remove(); burbuja('ony', 'No pude bajar ' + c.codigo + ': ' + String(e.message || e)); }
  };

  // ---------- Saludo de la mañana (una vez al día, desde las 5 a. m.) ----------
  let saludoHecho = false;
  const intentarSaludo = () => {
    if (saludoHecho || esTrab() || !window.idealabEnviar) return;
    const quien = (window.idealabPersona && window.idealabPersona.nombre) || 'socios';
    const k = 'ony_saludo_' + quien + '_' + hoyBog();
    if (LS.get(k) || horaBog() < 5) { saludoHecho = true; return; }
    const listo = ['resumen', 'diario', 'meta_campanas', 'meta_conjuntos'].every((id) => window.dash && window.dash.data(id) && window.dash.data(id).status === 'ok');
    if (!listo) return;
    saludoHecho = true; LS.set(k, '1');
    abrir(true);
    setTimeout(() => preguntar('', { saludo: true }), 400);
  };
  const vigilar = setInterval(() => { if (saludoHecho) { clearInterval(vigilar); return; } if (!document.getElementById('ag-login') || document.getElementById('ag-login').hidden) intentarSaludo(); }, 1500);

  window.idealabOny = { abrir, preguntar, analizarCreativo, cerrar: () => { if (abierto) abrir(false); } };
})();
