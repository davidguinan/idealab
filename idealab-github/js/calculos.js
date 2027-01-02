/* Lectura de datos y cálculos */
(function () {
  const CUENTAS = [['833750669763474', 'ARTE'], ['2453307908465571', 'VENEZUELA'], ['985534177360479', 'PEQUE']];
  const ESTADOS_TODOS = ['ACTIVE', 'PAUSED', 'DELETED', 'ARCHIVED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED', 'WITH_ISSUES', 'DISAPPROVED', 'IN_PROCESS', 'PENDING_REVIEW', 'PREAPPROVED', 'PENDING_BILLING_INFO'];
  const comoObjeto = (a) => {
    let x = typeof a === 'string' ? JSON.parse(a) : a;
    if (x && Array.isArray(x.content) && x.content[0] && typeof x.content[0].text === 'string') x = JSON.parse(x.content[0].text);
    return x;
  };
  const fallo = (x) => {
    if (x && (x.error || x.isError)) throw new Error(typeof x.error === 'string' ? x.error : (x.error && x.error.message) || 'Meta devolvió un error');
  };
  const leerFecha = (texto) => {
    const s = String(texto || '').trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    return null;
  };
  const leerValor = (texto) => {
    // Primero se quita el símbolo o el texto con su punto («S/. 15.50», «15.50 soles.»), para que ese punto no se lea como de miles
    let s = String(texto || '').replace(/[a-zñ$\/]+\s*\.?/gi, ' ').replace(/[.,\s]+$/, '').replace(/[^\d.,-]/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/\.\d{3}$/.test(s) || (s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };
  const numHoja = (t) => { const n = Number(String(t ?? '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const leerNumeroComa = (texto) => { const n = Number(String(texto || '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
  const valores = (answer) => { const a = comoObjeto(answer); if (a && a.error) throw new Error(a.error.message || String(a.error)); return (a && a.values) || []; };

  // --- Meta Ads ---
  const entidades = (answer) => {
    const a = comoObjeto(answer);
    fallo(a);
    let e = a && a.ad_entities;
    if (typeof e === 'string') e = JSON.parse(e);
    return { filas: Array.isArray(e) ? e : [], cursor: a && a.pagination && a.pagination.next_cursor };
  };
  const resultadoConv = (r) => {
    const res = r.results || {};
    if (!/messaging_conversation_started/.test(String(res.indicator || ''))) return 0;
    const v = Array.isArray(res.values) && res.values[0] ? res.values[0].value : res.value;
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const monto = (x) => { const n = Number(x && typeof x === 'object' ? x.value : x); return Number.isFinite(n) ? n : 0; };
  const rangoDe = (args) => { try { const t = JSON.parse(args.time_range); return [t.since, t.until]; } catch (e) { return [null, null]; } };
  const todasLasCuentas = async (answer, call, args, mapear) => {
    const filas = [];
    const leer = async (resp, cuenta, a) => {
      let r = entidades(resp);
      r.filas.forEach((x) => filas.push(mapear(x, cuenta)));
      for (let i = 0; r.cursor && i < 5; i++) {
        r = entidades(await call('ads_get_ad_entities', { ...a, cursor: r.cursor }));
        r.filas.forEach((x) => filas.push(mapear(x, cuenta)));
      }
    };
    const principal = CUENTAS.find((c) => c[0] === args.ad_account_id) || [args.ad_account_id, args.ad_account_id];
    await leer(answer, principal, args);
    const omitidas = [];
    for (const c of CUENTAS) {
      if (c[0] === args.ad_account_id) continue;
      const a = { ...args, ad_account_id: c[0] };
      try { await leer(await call('ads_get_ad_entities', a), c, a); } catch (e) { omitidas.push(c[1]); }
    }
    return { filas, omitidas };
  };
  const anuncioMeta = (args) => (x, cuenta) => {
    const [desde, hasta] = rangoDe(args);
    return {
      ad_id: String(x.id), anuncio: String(x.name || ''), campana_id: String(x.campaign_id || ''), campana: String(x.campaign_name || ''),
      conjunto_id: String(x.adset_id || ''), conjunto: String(x.adset_name || ''), cuenta: cuenta[1],
      moneda: String((x.amount_spent && x.amount_spent.unit) || 'COP'), gasto: monto(x.amount_spent), conversaciones: resultadoConv(x), impresiones: Number(x.impressions) || 0,
      frecuencia: x.frequency == null ? null : Number(x.frequency), estado: String(x.effective_status || ''), rango_desde: desde, rango_hasta: hasta,
    };
  };
  const COLS_AD = ['moneda', 'ad_id', 'anuncio', 'campana_id', 'campana', 'conjunto_id', 'conjunto', 'cuenta', 'gasto', 'conversaciones', 'impresiones', 'frecuencia', 'estado', 'rango_desde', 'rango_hasta'];
  const loaderAnuncios = (desc) => ({
    description: desc,
    fn: async ({ answer, call, args }) => {
      const r = await todasLasCuentas(answer, call, args, anuncioMeta(args));
      return { columns: COLS_AD, rows: r.filas, meta: r.omitidas.length ? [{ label: 'Cuentas que no respondieron', value: r.omitidas.join(', ') }] : [] };
    },
  });
  dash.loader('meta_rango', loaderAnuncios('La respuesta de Meta como filas: un anuncio por fila con su gasto en COP y conversaciones del rango, sumando todas las cuentas en COP (la primera se pide aquí y las demás con la misma consulta).'));
  dash.loader('meta_hoy', loaderAnuncios('La respuesta de Meta como filas: gasto y conversaciones de hoy por anuncio, sumando todas las cuentas en COP.'));

  dash.loader('meta_campanas', {
    description: 'La respuesta de Meta como filas: cada campaña con su estado y presupuesto diario, de todas las cuentas en COP.',
    fn: async ({ answer, call, args }) => {
      const r = await todasLasCuentas(answer, call, args, (x, c) => ({ campana_id: String(x.id), campana: String(x.name || ''), cuenta: c[1], cuenta_id: c[0], estado: String(x.effective_status || ''), presupuesto: x.daily_budget ? monto(x.daily_budget) : null }));
      return { columns: ['campana_id', 'campana', 'cuenta', 'cuenta_id', 'estado', 'presupuesto'], rows: r.filas };
    },
  });
  dash.loader('meta_conjuntos', {
    description: 'La respuesta de Meta como filas: cada conjunto con su campaña, estado y presupuesto diario, de todas las cuentas en COP.',
    fn: async ({ answer, call, args }) => {
      const r = await todasLasCuentas(answer, call, args, (x, c) => ({ conjunto_id: String(x.id), conjunto: String(x.name || ''), campana_id: String(x.campaign_id || ''), cuenta: c[1], estado: String(x.effective_status || ''), presupuesto: x.daily_budget ? monto(x.daily_budget) : null }));
      return { columns: ['conjunto_id', 'conjunto', 'campana_id', 'cuenta', 'estado', 'presupuesto'], rows: r.filas };
    },
  });
  dash.loader('meta_paginas', {
    description: 'Las páginas que el usuario puede usar para pautar, y en qué cuentas publicitarias Meta las registra como usadas en anuncios.',
    fn: async ({ answer, call, args }) => {
      const a = comoObjeto(answer); fallo(a);
      const pags = ((a && a.pages) || []).map((p) => ({ page_id: String(p.page_id), pagina: String(p.page_name || ''), cuentas: [] }));
      const porId = Object.fromEntries(pags.map((p) => [p.page_id, p]));
      for (const c of CUENTAS) {
        try {
          const r = comoObjeto(await call('ads_get_ad_account_pages', { ...args, ad_account_id: c[0] }));
          ((r && r.pages) || []).forEach((p) => {
            const id = String(p.page_id);
            if (!porId[id]) { porId[id] = { page_id: id, pagina: String(p.page_name || ''), cuentas: [] }; pags.push(porId[id]); }
            porId[id].cuentas.push(c[1]);
          });
        } catch (e) { /* cuenta sin acceso */ }
      }
      return { columns: ['page_id', 'pagina', 'usada_en', 'pauta'], rows: pags.map((p) => ({ page_id: p.page_id, pagina: p.pagina, usada_en: p.cuentas.join(', '), pauta: p.cuentas.length ? 'Sí' : 'No' })) };
    },
  });

  dash.loader('meta_creativos', {
    description: 'Los anuncios activos de todas las cuentas y, de su creativo en Meta, la fan page que publica cada uno (la primera parte del ID de la publicación).',
    fn: async ({ answer, call, args }) => {
      const r = await todasLasCuentas(answer, call, args, (x, c) => ({ ad_id: String(x.id), anuncio: String(x.name || ''), campana_id: String(x.campaign_id || ''), campana: String(x.campaign_name || ''), creative_id: String(x.creative_id || ''), cuenta: c[1], cuenta_id: c[0], estado: String(x.effective_status || '') }));
      const porCuenta = {};
      r.filas.forEach((f) => { if (f.creative_id) (porCuenta[f.cuenta_id] = porCuenta[f.cuenta_id] || new Set()).add(f.creative_id); });
      const info = {};
      for (const [cuenta, set] of Object.entries(porCuenta)) {
        const ids = [...set];
        for (let i = 0; i < ids.length; i += 50) {
          const a = comoObjeto(await call('ads_get_creatives', { client_conversation_id: args.client_conversation_id, client_model: args.client_model, advertiser_job: args.advertiser_job, advertiser_request: args.advertiser_request, ad_account_id: cuenta, creative_ids: ids.slice(i, i + 50), fields: ['id', 'effective_object_story_id', 'object_story_id', 'call_to_action_type'] }));
          fallo(a);
          ((a && a.ad_creatives) || []).forEach((c) => { const sid = String(c.effective_object_story_id || c.object_story_id || ''); info[String(c.id)] = { page_id: sid.includes('_') ? sid.split('_')[0] : '', boton: String(c.call_to_action_type || '') }; });
        }
      }
      return { columns: ['ad_id', 'anuncio', 'campana_id', 'campana', 'creative_id', 'cuenta', 'cuenta_id', 'estado', 'page_id', 'boton'], rows: r.filas.map((f) => ({ ...f, page_id: (info[f.creative_id] || {}).page_id || '', boton: (info[f.creative_id] || {}).boton || '' })) };
    },
  });

  // --- Google Sheets ---
  dash.loader('meta_diario', {
    description: 'La pestaña Meta_diario como filas: gasto en COP y conversaciones de cada anuncio por día.',
    fn: ({ answer }) => {
      const v = valores(answer);
      const filas = v.slice(1).filter((r) => r[0] && r[7]).map((r) => ({
        fecha: leerFecha(r[0]), cuenta: String(r[2] || ''), campana_id: String(r[3] || ''), campana: String(r[4] || ''), conjunto_id: String(r[5] || ''), conjunto: String(r[6] || ''),
        ad_id: String(r[7]), anuncio: String(r[8] || ''), gasto: numHoja(r[9]), conversaciones: numHoja(r[10]), impresiones: numHoja(r[11]),
      }));
      return { columns: ['fecha', 'cuenta', 'campana_id', 'campana', 'conjunto_id', 'conjunto', 'ad_id', 'anuncio', 'gasto', 'conversaciones', 'impresiones'], rows: filas };
    },
  });
  const leerPaises = (answer) => valores(answer).slice(1)
    .map((r) => ({ producto: String(r[0] || '').trim(), palabra: String(r[1] || '').trim(), pais: String(r[2] || '').trim(), hoja: String(r[3] || '').trim(), prefijo: String(r[4] || '').trim(), moneda: String(r[5] || '').trim().toUpperCase() }))
    .filter((r) => r.producto && r.pais && r.prefijo && r.moneda);
  dash.loader('paises', {
    description: 'La pestaña Productos como filas: producto, palabra de sus campañas, país, hoja de ventas, prefijo de campañas y moneda.',
    fn: ({ answer }) => ({ columns: ['producto', 'palabra', 'pais', 'hoja', 'prefijo', 'moneda'], rows: leerPaises(answer) }),
  });
  // País, moneda y producto salen del NOMBRE de la pestaña (ej. COL_BORDA = Hilo de Colombia), sin importar su orden;
  // las columnas se buscan por encabezado. Igual que ventas_ en el servidor (Código.gs).
  const PAIS_PESTANA = { ARG: ['Argentina', 'ARS'], COL: ['Colombia', 'COP'], CHI: ['Chile', 'CLP'], CHL: ['Chile', 'CLP'], MXN: ['México', 'MXN'], MEX: ['México', 'MXN'], VZLA: ['Venezuela', 'VES'], VEN: ['Venezuela', 'VES'], ESP: ['España', 'EUR'], PERU: ['Perú', 'PEN'], PER: ['Perú', 'PEN'] };
  const PROD_PESTANA = { ARTE: 'ArteTerapia', DEVO: 'Devocional mujeres', HILO: 'Hilo', BORDA: 'Hilo', PEQUE: 'Devocional niños' };
  const infoPestana = (nombre) => {
    const m = String(nombre || '').trim().toUpperCase().match(/^([A-Z]+)[_ -]+([A-Z]+)$/);
    if (!m || !PAIS_PESTANA[m[1]] || !PROD_PESTANA[m[2]]) return null;
    return { pais: PAIS_PESTANA[m[1]][0], moneda: PAIS_PESTANA[m[1]][1], producto: PROD_PESTANA[m[2]] };
  };
  dash.loader('ventas', {
    description: 'Lee cada pestaña del archivo VEN 2026 cuyo nombre es PAIS_PRODUCTO (ej. COL_ARTE, CHI_BORDA): país y producto salen del nombre de la pestaña; de cada una toma por encabezado FECHA, PAGO DEPURADO y AD ID: una fila por venta.',
    fn: async ({ answer, call }) => {
      const ID = '1LV6ubaW7XlUn79u7Zu6uD4DjVOiI-IymxKAWokwBNjY';
      const meta = comoObjeto(await call('get_spreadsheet', { spreadsheetId: ID, fields: ['sheets.properties.title'] }));
      const titulos = ((meta && meta.sheets) || []).map((s) => s.properties && s.properties.title).filter(Boolean);
      const porProductos = Object.fromEntries(leerPaises(answer).filter((p) => p.hoja).map((p) => [p.hoja, p]));
      const config = titulos.map((t) => ({ hoja: t, ...(infoPestana(t) || porProductos[t] || {}) })).filter((p) => p.pais);
      const cols = ['hoja', 'fila', 'producto', 'pais', 'moneda', 'fecha', 'valor_local', 'ad_id', 'sobrante'];
      if (!config.length) return { columns: cols, rows: [] };
      const ref = (h) => "'" + h.replace(/'/g, "''") + "'";
      const a = comoObjeto(await call('get_spreadsheet', {
        spreadsheetId: ID, includeGridData: true,
        ranges: config.map((p) => ref(p.hoja) + '!A1:Z'),
        fields: ['sheets.properties.title', 'sheets.data.rowData.values.formattedValue'],
      }));
      if (a && a.error) throw new Error(a.error.message || String(a.error));
      const porHoja = Object.fromEntries(config.map((p) => [p.hoja, p]));
      const filas = [];
      (a.sheets || []).forEach((hoja) => {
        const titulo = hoja.properties && hoja.properties.title;
        const info = porHoja[titulo];
        if (!info) return;
        const filasH = ((hoja.data && hoja.data[0] && hoja.data[0].rowData) || []).map((r) => ((r && r.values) || []).map((x) => (x && x.formattedValue) || ''));
        const enc = (filasH[0] || []).map((x) => String(x).trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
        const col = (ops, def) => { for (const o of ops) { const k = enc.indexOf(o); if (k >= 0) return k; } return def; };
        const cF = col(['FECHA'], 2), cV = col(['PAGO DEPURADO', 'VALOR', 'PAGO'], 4), cA = col(['AD ID', 'AD_ID', 'ADID'], 6), cN = col(['NOMBRE'], 1);
        filasH.slice(1).forEach((r, k) => {
          if (!String(r[cF] || '').trim() && !String(r[cV] || '').trim()) return;
          const ad = String(r[cA] || '').replace(/\D/g, '');
          filas.push({ hoja: titulo, fila: k + 2, producto: info.producto, pais: info.pais, moneda: String(info.moneda || '').toUpperCase(), fecha: leerFecha(r[cF]), valor_local: leerValor(r[cV]), ad_id: ad.length >= 10 ? ad : '', sobrante: /^\s*sobrante\s*$/i.test(String(r[cN] || '')) });
        });
      });
      return { columns: cols, rows: filas };
    },
  });
  dash.loader('tasas', {
    description: 'La hoja Tasas como filas: COP por 1 unidad de cada moneda configurada, por día.',
    fn: ({ answer }) => {
      const v = valores(answer);
      const cab = (v[0] || []).map((x) => String(x || '').trim().toUpperCase());
      const monedas = cab.slice(1).filter((m) => /^[A-Z]{3}$/.test(m));
      const filas = v.slice(1).filter((r) => r[0]).map((r) => {
        const o = { fecha: String(r[0]) };
        cab.forEach((m, i) => { if (i > 0 && /^[A-Z]{3}$/.test(m)) o[m] = leerNumeroComa(r[i]); });
        return o;
      });
      return { columns: ['fecha', ...monedas], rows: filas };
    },
  });
  dash.loader('config', {
    description: 'La pestaña Config como filas: cada porcentaje del reparto, el equipo con acceso y cada trabajador con su porcentaje de pago (con el número de fila de la hoja).',
    fn: ({ answer }) => {
      const v = valores(answer);
      const filas = [];
      let seccion = 'porcentaje';
      v.slice(1).forEach((r, i) => {
        const a = String(r[0] || '').trim();
        const fila = i + 2;
        if (!a) return;
        if (/^equipo/i.test(a)) { seccion = 'equipo'; return; }
        if (/^trabajadores$/i.test(a)) { seccion = 'trabajador'; return; }
        if (seccion === 'equipo') filas.push({ tipo: 'equipo', parametro: 'equipo:' + a, nombre: a, valor: null, rol: String(r[1] || ''), correo: String(r[2] || ''), nota: '', fila, usuario_cr: String(r[3] || '').trim(), huella_cr: String(r[4] || '').trim(), apodo: String(r[5] || '').trim() });
        else if (seccion === 'trabajador') filas.push({ tipo: 'trabajador', parametro: 'trab:' + a + ':' + fila, nombre: a, valor: leerValor(r[1] === 0 ? '0' : r[1]), rol: 'Trabajador', correo: '', nota: String(r[2] || ''), fila, usuario_cr: String(r[3] || '').trim(), huella_cr: String(r[4] || '').trim(), apodo: String(r[5] || '').trim(), desde: leerFecha(String(r[6] || '').replace(/^'/, '')) || '', hasta: leerFecha(String(r[7] || '').replace(/^'/, '')) || '' });
        else filas.push({ tipo: 'porcentaje', parametro: a, nombre: a, valor: leerValor(r[1]), rol: '', correo: '', nota: String(r[2] || ''), fila });
      });
      // Base del reparto: valor fijo en pesos que se guarda aparte, en Config!H2 (H1 es su título)
      // Nombre de la persona proveedora de cada país: Config!J (país) y K (nombre); J1:K1 son los títulos
      v.slice(1).forEach((r, i) => { const pa = String(r[9] || '').trim(), no = String(r[10] || '').trim(); if (pa && no) filas.push({ tipo: 'proveedor', parametro: 'prov:' + pa, nombre: no, valor: null, rol: pa, correo: '', nota: 'Config!J' + (i + 2), fila: i + 2, usuario_cr: '', huella_cr: '', apodo: '' }); });
      // Cuadre de caja: saldo de cada cuenta (bancos y proveedores). Config!M = cuenta, N = monto, O = moneda, P = tasa, Q = actualizado
      v.slice(1).forEach((r, i) => { const cu = String(r[12] || '').trim(); if (cu) filas.push({ tipo: 'cuadre', parametro: 'cuadre:' + cu, nombre: cu, valor: leerValor(r[13]), rol: String(r[14] || '').trim() || 'COP', correo: '', nota: String(r[16] || ''), fila: i + 2, usuario_cr: '', huella_cr: '', apodo: '', tasa: leerValor(r[15]) }); });
      // Bonificaciones: mismas columnas, con id «BON-…»; W = monto en la moneda de la persona y X = «MONEDA · de dónde sale»
      // Adelantos: Config!S = id, T fecha, U persona, V grupo (socio, trabajador o proveedor:<país>), W monto COP, X cuenta, Y cierre, Z nota, AA registrado
      v.slice(1).forEach((r, i) => { const id = String(r[18] || '').trim(), val = leerValor(r[22]); if (id && val > 0) filas.push({ tipo: /^BON-/i.test(id) ? 'bono' : 'adelanto', parametro: 'adl:' + id, id, nombre: String(r[20] || '').trim(), valor: val, rol: String(r[21] || '').trim(), correo: '', nota: String(r[25] || ''), fila: i + 2, usuario_cr: '', huella_cr: '', apodo: '', fecha: leerFecha(String(r[19] || '').replace(/^'/, '')) || '', cuenta: String(r[23] || '').trim(), periodo: String(r[24] || '').trim(), registrado: String(r[26] || '') }); });
      filas.push({ tipo: 'base', parametro: 'base', nombre: 'Base', valor: leerValor((v[1] || [])[7]), rol: '', correo: '', nota: 'Config!H2', fila: 2, usuario_cr: '', huella_cr: '', apodo: '' });
      return { columns: ['tipo', 'parametro', 'nombre', 'valor', 'rol', 'correo', 'nota', 'fila', 'usuario_cr', 'huella_cr', 'apodo', 'desde', 'hasta', 'tasa', 'id', 'fecha', 'cuenta', 'periodo', 'registrado'], rows: filas };
    },
  });
  dash.loader('historial', {
    description: 'La pestaña Historial: cada cambio hecho desde la app (fecha, quién, qué, antes y después), del más nuevo al más viejo.',
    fn: ({ answer }) => ({ columns: ['fecha', 'quien', 'que', 'antes', 'despues'], rows: valores(answer).slice(1).filter((r) => r[0]).map((r) => ({ fecha: String(r[0] || ''), quien: String(r[1] || ''), que: String(r[2] || ''), antes: String(r[3] || ''), despues: String(r[4] || '') })) }),
  });
  dash.loader('tasas_cierre', {
    description: 'La pestaña Tasas_cierre: la tasa de cambio puesta a mano para el cierre de un país en un periodo (reemplaza la automática).',
    fn: ({ answer }) => ({ columns: ['periodo', 'pais', 'moneda', 'tasa', 'quien', 'fecha'], rows: valores(answer).slice(1).map((r) => ({ periodo: String(r[0] || '').trim(), pais: String(r[1] || '').trim(), moneda: String(r[2] || '').trim(), tasa: leerNumeroComa(r[3]), quien: String(r[4] || ''), fecha: String(r[5] || '') })).filter((r) => r.periodo && r.pais && r.tasa) }),
  });
  dash.loader('fan_pages', {
    description: 'La pestaña Fan_pages: el país al que está dedicada cada página (aparte de dónde esté pautando), su producto y el pixel de Meta propio de la página (ID y nombre).',
    fn: ({ answer }) => ({ columns: ['fila', 'page_id', 'pagina', 'pais', 'nota', 'producto', 'pixel_id', 'pixel_nombre'], rows: valores(answer).slice(1).map((r, i) => ({ fila: i + 2, page_id: String(r[0] || '').trim(), pagina: String(r[1] || '').trim(), pais: String(r[2] || '').trim(), nota: String(r[3] || ''), producto: String(r[4] || '').trim(), pixel_id: String(r[5] || '').replace(/\D/g, ''), pixel_nombre: String(r[6] || '').trim() })).filter((r) => r.page_id || r.pagina) }),
  });
  dash.loader('numeros', {
    description: 'La pestaña Numeros como filas: cada número de WhatsApp (bot) con su código, celular, operador (Claro, Tigo, Movistar…), país, portafolio, estado, fecha de inicio y la fan page a la que está vinculado.',
    fn: ({ answer }) => ({
      columns: ['fila', 'codigo', 'numero', 'celular', 'pais', 'portafolio', 'estado', 'inicio', 'fan_page', 'nota', 'campanas_asig', 'producto', 'operador'],
      rows: valores(answer).slice(1).map((r, i) => ({ fila: i + 2, codigo: String(r[0] || '').trim(), numero: String(r[1] || '').trim(), celular: String(r[2] || '').trim(), pais: String(r[3] || '').trim(), portafolio: String(r[4] || '').trim(), estado: String(r[5] || '').trim().toUpperCase(), inicio: leerFecha(r[6]) || String(r[6] || ''), fan_page: String(r[7] || '').trim(), nota: String(r[8] || ''), campanas_asig: String(r[9] || '').split(/[,;\s]+/).map((x) => x.trim()).filter((x) => /^\d{6,}$/.test(x)), producto: String(r[10] || '').trim(), operador: String(r[11] || '').trim() }))
        .filter((r) => r.codigo && (r.numero || r.celular)),
    }),
  });
  dash.loader('gastos', {
    description: 'La pestaña Gastos como filas: fecha, concepto, categoría, valor en COP, quién lo pagó y a qué país se carga (General si a ninguno) de cada gasto que no es pauta.',
    fn: ({ answer }) => ({
      columns: ['fila', 'fecha', 'concepto', 'categoria', 'valor', 'pagado_por', 'nota', 'pais', 'estado_pago', 'fecha_pago', 'producto'],
      rows: valores(answer).slice(1).map((r, i) => ({ fila: i + 2, fecha: leerFecha(r[0]), concepto: String(r[1] || ''), categoria: String(r[2] || ''), valor: leerValor(r[3]), pagado_por: String(r[4] || ''), nota: String(r[5] || ''), pais: String(r[6] || '').trim() || 'General', estado_pago: /pagad/i.test(String(r[7] || '')) ? 'Pagado' : 'Pendiente', fecha_pago: leerFecha(r[8]) || '', producto: String(r[9] || '').trim() || 'Arte' }))
        .filter((r) => r.fecha && r.valor),
    }),
  });
  const COLS_CIERRE = ['id', 'tipo', 'desde', 'hasta', 'ventas', 'pauta_iva', 'utilidad_paises', 'gastos', 'detalle_gastos', 'utilidad_total', 'proveedores', 'pct_trab', 'nomina', 'pct_emp', 'empresa', 'socio1', 'socio2', 'rentabilidad', 'roas', 'ventas_n', 'registrado', 'estado'];
  dash.loader('cierres', {
    description: 'La pestaña Cierres como filas: cada cierre guardado con sus totales y el reparto.',
    fn: ({ answer }) => ({
      columns: COLS_CIERRE,
      rows: valores(answer).slice(1).filter((r) => r[0]).map((r) => {
        const o = {};
        COLS_CIERRE.forEach((c, i) => { o[c] = ['id', 'tipo', 'detalle_gastos', 'registrado', 'estado'].includes(c) ? String(r[i] || '') : ['desde', 'hasta'].includes(c) ? leerFecha(r[i]) : leerValor(r[i]); });
        { const dz = o.detalle_gastos.split('Nómina:')[0].match(/Diezmo \(([\d.,]+)%\):\s*\$\s*([\d.,]+)/); o.pct_diezmo = dz ? leerValor(dz[1]) : null; o.diezmo = dz ? leerValor(dz[2]) : null; }
        { const bn = o.detalle_gastos.split('Nómina:')[0].match(/Bonificaciones \((\d+)\):\s*\$\s*([\d.,]+)/); o.bonos = bn ? leerValor(bn[2]) : 0; }
        return o;
      }),
    }),
  });
  // Cierres por país guardados (formato nuevo, con moneda local y tasa)
  const COLS_CIERRE_P = ['id', 'desde', 'hasta', 'pais', 'moneda', 'tasa', 'ventas_n', 'ventas_local', 'ventas', 'gastos', 'pauta_iva', 'utilidad', 'pct_prov', 'comision', 'comision_local', 'utilidad_final', 'gastos_local', 'pauta_local', 'utilidad_local', 'utilidad_final_local', 'registrado'];
  dash.loader('cierres_paises', {
    description: 'La pestaña Cierres_paises: el cierre guardado de cada país (ventas en moneda local y en COP, tasa, gastos, pauta, utilidad, comisión del proveedor y utilidad final).',
    fn: ({ answer }) => {
      const v = valores(answer);
      if (!v.length || !/moneda/i.test(String((v[0] || [])[4] || ''))) return { columns: COLS_CIERRE_P, rows: [] }; // formato viejo: se ignora
      return { columns: COLS_CIERRE_P, rows: v.slice(1).filter((r) => r[0] && r[3]).map((r) => { const o = {}; COLS_CIERRE_P.forEach((c, i) => { o[c] = ['id', 'pais', 'moneda', 'registrado'].includes(c) ? String(r[i] || '').trim() : ['desde', 'hasta'].includes(c) ? leerFecha(r[i]) : c === 'tasa' ? leerValor(r[i]) : leerValor(r[i]); }); return o; }) };
    },
  });
  dash.loader('metas', {
    description: 'La pestaña Metas: meta de utilidad libre para los socios por mes (yyyy-mm) o por año (yyyy), en COP.',
    fn: ({ answer }) => ({ columns: ['periodo', 'valor'], rows: valores(answer).slice(1).map((r) => ({ periodo: String(r[0] || '').trim(), valor: leerValor(r[1]) })).filter((r) => /^\d{4}(-\d{2})?$/.test(r.periodo) && r.valor > 0) }),
  });
  dash.loader('avances', {
    description: 'La pestaña Avances: cada envío de dinero de un proveedor (fecha, país, monto en moneda local, tasa, valor en COP y cierre al que cuenta; desde dic 2026 el cierre es el mes, aunque el avance se haya anotado en una quincena).',
    fn: ({ answer }) => ({ columns: ['id', 'fecha', 'pais', 'moneda', 'monto', 'tasa', 'cop', 'periodo', 'nota', 'quien', 'registrado'], rows: valores(answer).slice(1).filter((r) => r[0]).map((r) => ({ id: String(r[0]), fecha: leerFecha(r[1]), pais: String(r[2] || '').trim(), moneda: String(r[3] || '').trim(), monto: leerValor(r[4]), tasa: leerValor(r[5]), cop: leerValor(r[6]), periodo: ((x) => (x && x.slice(0, 7) >= (window.IDEALAB_MENSUAL_DESDE || '2026-12') ? x.slice(0, 7) + '-M' : x))(String(r[7] || '').trim()), nota: String(r[8] || ''), quien: String(r[9] || ''), registrado: String(r[10] || '') })) }),
  });
  dash.loader('cambios', {
    description: 'La pestaña Cambios_programados como filas: cada cambio pedido para Meta, cuándo se aplica y su estado.',
    fn: ({ answer }) => ({
      columns: ['fila', 'solicitado', 'cuenta', 'nivel', 'meta_id', 'nombre', 'accion', 'presupuesto', 'aplicar', 'estado', 'resultado'],
      rows: valores(answer).slice(1).map((r, i) => ({ fila: i + 2, solicitado: String(r[0] || ''), cuenta: String(r[1] || ''), nivel: String(r[2] || ''), meta_id: String(r[3] || ''), nombre: String(r[4] || ''), accion: String(r[5] || ''), presupuesto: leerValor(r[6]), aplicar: String(r[7] || ''), estado: String(r[8] || ''), resultado: String(r[9] || '') }))
        .filter((r) => r.nombre || r.meta_id),
    }),
  });

  // --- Cálculos ---
  // Colchón de la tasa: cada tasa de la pestaña Tasas se puede usar un X % más baja, para no mostrar utilidad que no existe
  // cuando el dinero se cambie a pesos. Por defecto 2 % (decisión de dic 2026); se cambia con una fila «Colchón tasa» en la pestaña Config.
  // Solo se resta a las tasas automáticas (pestaña Tasas); la tasa que se escribe a mano en Contabilidad se usa tal cual.
  // El servidor (resumen de ONY por WhatsApp y Meta_diario) usa exactamente el mismo valor (Calidad.gs → colchonTasa_).
  const COLCHON_TASA_DEF = window.IDEALAB_REGLAS.COLCHON_TASA_PCT; // descuento conservador por defecto; la de cada país se puede poner a mano en Contabilidad
  // Campañas sin país (ventas por la página web): su pauta se reparte en partes iguales entre estos países.
  // Regla de David (16 dic 2026): el gasto de TSL_ART_VD12 va un tercio a Chile, uno a Argentina y uno a Colombia.
  const REPARTO_SIN_PAIS = [{ prefijo: 'tsl_', paises: ['Chile', 'Argentina', 'Colombia'] }];
  // Devuelve [[país, fracción], …] para la pauta de una campaña; paisDe es el del prefijo de la pestaña Productos
  const repartoPauta = (campana, paisDe) => {
    const c = String(campana || '').toLowerCase();
    const r = REPARTO_SIN_PAIS.find((x) => c.startsWith(x.prefijo));
    return r ? r.paises.map((p) => [p, 1 / r.paises.length]) : [[paisDe(campana), 1]];
  };
  const colchonTasa = () => {
    const C = window.dash.data('config');
    const f = C.status === 'ok' ? C.data.find((c) => c.tipo === 'porcentaje' && /tasa|colch/i.test(c.parametro)) : null;
    const v = f && Number.isFinite(f.valor) ? f.valor : COLCHON_TASA_DEF;
    return Math.min(50, Math.max(0, v));
  };
  window.idealabColchonTasa = colchonTasa;
  dash.calc('tasas_aj', {
    title: 'Tasas con colchón',
    description: 'La hoja Tasas con cada tasa rebajada por el colchón de seguridad (fila «Colchón tasa» de Config; por defecto 2 %). Las columnas <MONEDA>_real guardan la tasa original de la hoja.',
    inputs: ['tasas'],
    fn: (tasas) => {
      const k = 1 - colchonTasa() / 100;
      return tasas.map((t) => {
        const o = { fecha: t.fecha };
        Object.keys(t).forEach((m) => { if (/^[A-Z]{3}$/.test(m) && t[m]) { o[m] = Math.round(t[m] * k * 10000) / 10000; o[m + '_real'] = t[m]; } });
        return o;
      });
    },
  });
  // Tasa única del cierre: la misma en toda la app (Resumen, Campañas, Gráficas y Contabilidad).
  // Todas las ventas de un periodo de cierre se pasan a pesos con UNA tasa: la puesta a mano para ese país y periodo
  // (pestaña Tasas_cierre) o, si no hay, la de la pestaña Tasas al último día del periodo (o a hoy si sigue en curso).
  // Hasta noviembre de 2026 el periodo de cierre es la quincena (esos cierres quedan como se guardaron);
  // desde diciembre de 2026 (MENSUAL_DESDE) el cierre es mensual: el mes completo, que se revisa y guarda el día 1 del mes siguiente.
  // Su id es «aaaa-mm-M» (ej. 2026-12-M) para que Sheets no lo convierta en fecha.
  const MENSUAL_DESDE = window.IDEALAB_MENSUAL_DESDE || '2026-12';
  const quincenaDe = (f) => { const m = f.slice(0, 7); if (m >= MENSUAL_DESDE) { const fin = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate(); return { periodo: m + '-M', hasta: m + '-' + String(fin).padStart(2, '0') }; } return quincenaDeVieja(f); };
  const quincenaDeVieja = (f) => { const m = f.slice(0, 7), d = Number(f.slice(8, 10)); const fin = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate(); return d <= 15 ? { periodo: m + '-Q1', hasta: m + '-15' } : { periodo: m + '-Q2', hasta: m + '-' + String(fin).padStart(2, '0') }; };
  const FMT_HOY_BOG = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }); // crearlo una sola vez (crearlo en cada venta era lo más lento)
  const tasaCierreDe = (tasas, tasas_cierre, moneda, pais, fecha) => {
    if (!moneda || moneda === 'COP') return 1;
    const q = quincenaDe(fecha);
    const manual = (tasas_cierre || []).find((t) => t.periodo === q.periodo && t.pais === pais && t.tasa);
    if (manual) return manual.tasa;
    const hoy = FMT_HOY_BOG.format(new Date());
    const f = q.hasta < hoy ? q.hasta : hoy;
    const t = tasas.filter((x) => x.fecha <= f && x[moneda]).sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0];
    return t ? t[moneda] : null;
  };
  // Tasa de los avances (regla de David, 16 dic 2026): desde el cierre mensual (dic 2026), si un proveedor ya envió plata
  // en ese mes, la tasa del país es la MÁS BAJA a la que llegó uno de sus envíos (la que dio menos pesos), en todo el dashboard.
  // Así el reparto nunca cuenta más pesos de los que de verdad llegan. Los descuadres no cuentan (no es plata que llegó).
  // Una tasa puesta a mano en Contabilidad (Tasas_cierre) sigue mandando; sin avances en el mes se usa la de la pestaña Tasas.
  dash.calc('tasas_cierre_ef', {
    title: 'Tasa del cierre por país',
    description: 'La tasa de cada país y periodo de cierre: la puesta a mano (Tasas_cierre) o, desde dic 2026, la más baja de los avances del mes (filas con auto = avances).',
    inputs: ['tasas_cierre', 'avances'],
    fn: (tasas_cierre, avances) => {
      const out = (tasas_cierre || []).map((t) => ({ ...t }));
      const min = {};
      (avances || []).forEach((a) => {
        const per = String(a.periodo || '');
        if (!/^\d{4}-\d{2}-M$/.test(per) || per.slice(0, 7) < MENSUAL_DESDE) return;
        if (!a.moneda || a.moneda === 'COP' || !(a.tasa > 0) || !(a.monto > 0)) return;
        if (/^\s*\[DESCUADRE\]/i.test(String(a.nota || ''))) return;
        const k = per + '|' + a.pais;
        if (!min[k] || a.tasa < min[k].tasa) min[k] = { periodo: per, pais: a.pais, moneda: a.moneda, tasa: a.tasa, quien: '', fecha: a.fecha, auto: 'avances', n: 0 };
      });
      (avances || []).forEach((a) => { const m = min[String(a.periodo || '') + '|' + a.pais]; if (m && a.tasa > 0 && !/^\s*\[DESCUADRE\]/i.test(String(a.nota || ''))) m.n += 1; });
      Object.values(min).forEach((m) => { if (!out.some((t) => t.periodo === m.periodo && t.pais === m.pais && t.tasa)) out.push(m); });
      return out;
    },
  });
  // La misma tasa única para cualquier pantalla (Evaluar anuncios, Avances, Cuadre de caja…): la de Contabilidad del periodo.
  window.idealabTasaUnica = (moneda, pais, fecha) => {
    if (!moneda || moneda === 'COP') return 1;
    const T = window.dash.data('tasas_aj'), TC = window.dash.data('tasas_cierre_ef');
    if (T.status !== 'ok') return null;
    if (!pais) { const PA = window.dash.data('paises'); const p = PA.status === 'ok' ? PA.data.find((x) => x.moneda === moneda) : null; pais = p ? p.pais : ''; }
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
    return tasaCierreDe(T.data, TC.status === 'ok' ? TC.data : [], moneda, pais, fecha || hoy);
  };
  dash.calc('ventas_cop', {
    title: 'Ventas en pesos colombianos',
    description: 'Cada venta convertida a COP con la tasa única del cierre de su periodo (quincena hasta nov 2026, mes desde dic 2026) y país (la puesta a mano en Tasas_cierre o la de Tasas al cierre), igual que en Contabilidad.',
    inputs: ['ventas', 'tasas_aj', 'tasas_cierre_ef'],
    fn: (ventas, tasas, tasas_cierre) => {
      // La tasa solo depende de moneda, país y periodo de cierre: se busca una vez por combinación y se reutiliza
      // (antes se buscaba venta por venta; el resultado es exactamente el mismo)
      const memo = new Map();
      const tasaDe = (v) => {
        if (!v.moneda || v.moneda === 'COP') return 1;
        const k = v.moneda + '|' + v.pais + '|' + quincenaDe(v.fecha).periodo;
        if (!memo.has(k)) memo.set(k, tasaCierreDe(tasas, tasas_cierre, v.moneda, v.pais, v.fecha));
        return memo.get(k);
      };
      // Ninguna venta se descarta en silencio: la que no tiene tasa para su fecha queda con valor_cop null y el Resumen la avisa
      return ventas.filter((v) => v.fecha && v.valor_local > 0).map((v) => {
        const tasa = tasaDe(v);
        // Sin redondear venta por venta, para que la suma dé exacta igual que en Contabilidad (se redondea al mostrar)
        return { ...v, tasa, valor_cop: tasa ? Math.round(v.valor_local * tasa * 100) / 100 : null };
      });
    },
  });

  dash.calc('meta_dias', {
    title: 'Pauta por anuncio y día',
    description: 'Días cerrados de la pestaña Meta_diario más el día de hoy en vivo desde Meta: gasto y conversaciones por anuncio y día (solo cuentas en COP; una cuenta en otra moneda necesita su tasa en la pestaña Tasas).',
    inputs: ['meta_diario', 'meta_hoy', 'meta_vivo'],
    fn: (meta_diario, meta_hoy, meta_vivo) => {
      const hoy = meta_hoy.length ? meta_hoy[0].rango_desde : null;
      const m = {};
      // Días que ya llegaron en vivo de Meta: esos mandan sobre Meta_diario (Meta ajusta el gasto después de cada día)
      const VR = window.idealabVivoRango;
      const enVivo = (f) => !!(VR && f >= VR.desde && f <= VR.hasta);
      meta_diario.filter((r) => r.fecha && (!hoy || r.fecha < hoy) && !enVivo(r.fecha)).forEach((r) => { m[r.fecha + '|' + r.ad_id] = { fecha: r.fecha, ad_id: r.ad_id, anuncio: r.anuncio, campana_id: r.campana_id, campana: r.campana, conjunto_id: r.conjunto_id, conjunto: r.conjunto, gasto: r.gasto, conversaciones: r.conversaciones }; });
      meta_vivo.filter((r) => r.fecha && (!hoy || r.fecha < hoy) && enVivo(r.fecha) && (r.gasto > 0 || r.conversaciones > 0)).forEach((r) => { m[r.fecha + '|' + r.ad_id] = { fecha: r.fecha, ad_id: r.ad_id, anuncio: r.anuncio, campana_id: r.campana_id, campana: r.campana, conjunto_id: r.conjunto_id, conjunto: r.conjunto, gasto: r.gasto, conversaciones: r.conversaciones }; });
      meta_hoy.filter((r) => r.moneda === 'COP' && (r.gasto > 0 || r.conversaciones > 0)).forEach((r) => { m[r.rango_desde + '|' + r.ad_id] = { fecha: r.rango_desde, ad_id: r.ad_id, anuncio: r.anuncio, campana_id: r.campana_id, campana: r.campana, conjunto_id: r.conjunto_id, conjunto: r.conjunto, gasto: r.gasto, conversaciones: r.conversaciones }; });
      return Object.values(m).map((r) => ({ clave: r.fecha + '|' + r.ad_id, ...r }));
    },
  });


  dash.calc('resumen', {
    title: 'Resultados del rango elegido',
    description: 'Gasto, pauta con IVA (19 %), ventas, utilidad, ROAS, conversaciones, % de conversión, costo por conversación y recomendación del rango (Escalar ROAS ≥ 2; Mantener entre 1,1 y 2; Apagar ≤ 1,1; con menos de $20.000 de gasto y ROAS bajo 2, datos insuficientes): total, por país, por campaña y por anuncio. Utilidad = ventas − gasto × 1,19; ROAS = ventas ÷ (gasto × 1,19); % conversión = ventas ÷ conversaciones.',
    inputs: ['meta_rango', 'ventas_cop', 'meta_campanas', 'meta_conjuntos', 'paises', 'tasas_aj', 'tasas_cierre_ef', 'meta_dias'],
    fn: (meta_rango, ventas_cop, meta_campanas, meta_conjuntos, paises, tasas, tasas_cierre, meta_dias) => {
      const IVA = window.IDEALAB_REGLAS.IVA;
      const monedaDe = {}; paises.forEach((x) => { if (!monedaDe[x.pais]) monedaDe[x.pais] = x.moneda; });
      const fechasT = tasas.map((t) => t.fecha).sort();
      const tasaAl = (mon, f, campo) => { if (mon === 'COP') return 1; const d = fechasT.filter((x) => x <= f).reverse().find((x) => { const t = tasas.find((y) => y.fecha === x); return t && t[mon]; }); const t = d && tasas.find((y) => y.fecha === d); return t ? t[campo || mon] : null; };
      const REGLA = window.idealabReglaRango;
      // El rango sale de Meta o, si en el rango no hubo gasto, del que está elegido en pantalla (las ventas se muestran igual)
      const RA = window.idealabRangoActual || {};
      const desde = (meta_rango[0] && meta_rango[0].rango_desde) || RA.desde, hasta = (meta_rango[0] && meta_rango[0].rango_hasta) || RA.hasta;
      if (!desde || !hasta) return [];
      const ESTADOS = { ACTIVE: 'Activa', PAUSED: 'Pausada', CAMPAIGN_PAUSED: 'Pausada', ADSET_PAUSED: 'Pausada', ARCHIVED: 'Archivada', DELETED: 'Eliminada', DISAPPROVED: 'Rechazada', PENDING_REVIEW: 'En revisión', IN_PROCESS: 'En revisión', WITH_ISSUES: 'Con problemas' };
      const prefijos = paises.map((p) => [p.prefijo.toLowerCase(), p.pais]).sort((x, y) => y[0].length - x[0].length);
      const paisDe = (c) => (prefijos.find(([p]) => c.toLowerCase().startsWith(p)) || [null, 'Otro'])[1];
      const camp = Object.fromEntries(meta_campanas.map((c) => [c.campana_id, c]));
      const conjPorCamp = {};
      meta_conjuntos.forEach((j) => { if (j.estado === 'ACTIVE' && j.presupuesto) conjPorCamp[j.campana_id] = (conjPorCamp[j.campana_id] || 0) + j.presupuesto; });
      meta_rango = meta_rango.filter((r) => r.moneda === 'COP');
      // Una sola fuente de gasto: el Resumen suma el mismo día a día (meta_dias) que usan Campañas, Gráficas y Contabilidad,
      // así el mismo día da la misma cifra en todas las pestañas. Mientras no llega la pauta en vivo de Meta (o si falló),
      // se usa el total del rango que entrega Meta. El total de Meta para el rango queda al lado para avisar si no cuadran.
      const gRango = meta_rango.reduce((a, r) => a + (r.gasto || 0), 0);
      const usarDias = !!window.idealabVivoListo && window.idealabVivoOk !== false && Array.isArray(meta_dias);
      let filasGasto = meta_rango, gDias = null;
      if (usarDias) {
        const porAd = {};
        meta_dias.filter((r) => r.fecha >= desde && r.fecha <= hasta).forEach((r) => { const x = (porAd[r.ad_id] = porAd[r.ad_id] || { ...r, gasto: 0, conversaciones: 0 }); x.gasto += r.gasto || 0; x.conversaciones += r.conversaciones || 0; });
        filasGasto = Object.values(porAd);
        gDias = filasGasto.reduce((a, r) => a + r.gasto, 0);
      }
      // Nombre, cuenta, estado y frecuencia de cada anuncio: de Meta para el rango (el día a día no trae estado ni frecuencia)
      const anuncios = {};
      filasGasto.forEach((r) => { anuncios[r.ad_id] = { ...r }; });
      meta_rango.forEach((r) => { const { gasto, conversaciones, ...attr } = r; anuncios[r.ad_id] = { ...(anuncios[r.ad_id] || {}), ...attr }; });
      const g = {};
      const base = (clave, b) => (g[clave] = g[clave] || { clave, ...b, gasto: 0, conversaciones: 0, ventas_n: 0, ventas_cop: 0, sin_atrib_n: 0, sin_atrib_cop: 0, sin_tasa_n: 0, v_loc: 0, v_otra_cop: 0 });
      const sumarLocal = (x, v) => { if (monedaDe[x.pais] && v.moneda === monedaDe[x.pais]) x.v_loc += v.valor_local; else x.v_otra_cop += v.valor_cop; };
      const niveles = (ad, pais, paisFila = pais) => {
        const a = anuncios[ad];
        const out = [base('total|todos', { nivel: 'total', pais: 'todos', nombre: 'Total' }), base('pais|' + pais, { nivel: 'pais', pais, nombre: pais })];
        if (a) {
          out.push(base('campana|' + a.campana_id, { nivel: 'campana', pais: paisFila, nombre: a.campana, campana_id: a.campana_id, cuenta: a.cuenta }));
          out.push(base('anuncio|' + ad, { nivel: 'anuncio', pais: paisFila, nombre: a.anuncio, campana_id: a.campana_id, campana: a.campana, conjunto: a.conjunto, conjunto_id: a.conjunto_id, cuenta: a.cuenta, ad_id: ad, estado_ad: a.estado, frecuencia: a.frecuencia }));
        }
        return out;
      };
      base('total|todos', { nivel: 'total', pais: 'todos', nombre: 'Total' });
      paises.forEach((p) => base('pais|' + p.pais, { nivel: 'pais', pais: p.pais, nombre: p.pais }));
      // Una campaña repartida (ver REPARTO_SIN_PAIS) suma su parte a cada país; su fila de campaña queda en «Otro» con el total
      filasGasto.forEach((r) => { const rep = repartoPauta(r.campana, paisDe); rep.forEach(([p, f]) => niveles(r.ad_id, p, rep.length > 1 ? 'Otro' : p).forEach((x) => { x.gasto += r.gasto * f; x.conversaciones += r.conversaciones * f; })); });
      // Ventas sin tasa de cambio para su fecha: no se pueden pasar a pesos; se cuentan para avisarlo en pantalla
      ventas_cop.filter((v) => v.fecha >= desde && v.fecha <= hasta && !v.valor_cop && !v.sobrante).forEach((v) => niveles(null, v.pais).forEach((x) => { x.sin_tasa_n += 1; }));
      ventas_cop.filter((v) => v.fecha >= desde && v.fecha <= hasta && v.valor_cop).forEach((v) => {
        const a = anuncios[v.ad_id];
        // El país de la venta es SIEMPRE la pestaña del Excel donde está (igual que el cierre); el anuncio solo dice de qué campaña vino
        if (a) niveles(v.ad_id, v.pais).forEach((x) => { x.ventas_n += 1; x.ventas_cop += v.valor_cop; sumarLocal(x, v); });
        // ORDER es solo la venta SIN anuncio (igual que el servidor y los agentes). Una venta con anuncio que no gastó en el rango
        // sigue siendo del producto principal: suma al total y al país, aunque no tenga campaña en esta tabla.
        else if (v.ad_id && !v.sobrante) niveles(null, v.pais).forEach((x) => { x.ventas_n += 1; x.ventas_cop += v.valor_cop; sumarLocal(x, v); });
        else niveles(null, v.pais).forEach((x) => { if (!v.sobrante) x.sin_atrib_n += 1; x.sin_atrib_cop += v.valor_cop; sumarLocal(x, v); });
      });
      const filasR = Object.values(g).map((x) => {
        const ventas = Math.round(x.ventas_cop + x.sin_atrib_cop);
        // Moneda local: solo cuando el renglón es de un país (o de una campaña/anuncio de ese país)
        const moneda = x.nivel !== 'total' ? monedaDe[x.pais] || null : null;
        // La misma tasa del cierre que usa Contabilidad (la del periodo de cierre —quincena o mes— donde termina el rango)
        const tasa = moneda ? tasaCierreDe(tasas, tasas_cierre, moneda, x.pais, hasta) : null;
        const qC = quincenaDe(hasta), hoyC = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
        const manualC = moneda && moneda !== 'COP' && (tasas_cierre || []).some((t) => t.periodo === qC.periodo && t.pais === x.pais && t.tasa);
        const tasa_real = moneda && !manualC ? tasaAl(moneda, qC.hasta < hoyC ? qC.hasta : hoyC, moneda + '_real') : null;
        const loc = {
          moneda, tasa, tasa_real: moneda === 'COP' ? 1 : tasa_real, colchon_tasa: colchonTasa(),
          ventas_local: moneda && tasa ? Math.round((x.v_loc + x.v_otra_cop / tasa) * 100) / 100 : null,
        };
        const n = x.ventas_n + x.sin_atrib_n;
        const roas = x.gasto > 0 ? Math.round((ventas / (x.gasto * IVA)) * 100) / 100 : null;
        const c = x.campana_id ? camp[x.campana_id] : null;
        const extra = x.nivel === 'campana' ? {
          estado_meta: c ? ESTADOS[c.estado] || c.estado : 'Archivada',
          activa: c ? c.estado === 'ACTIVE' : false,
          presupuesto: c ? c.presupuesto || conjPorCamp[x.campana_id] || null : null,
          presupuesto_tipo: c && c.presupuesto ? 'Campaña' : 'Conjuntos activos',
        } : x.nivel === 'anuncio' ? { estado_meta: ESTADOS[x.estado_ad] || x.estado_ad, activa: x.estado_ad === 'ACTIVE' } : {};
        return {
          ...x, ...extra, ...loc, desde, hasta,
          gasto_iva: Math.round(x.gasto * IVA), ventas_total_cop: ventas, ventas_total_n: n,
          ganancia: Math.round(ventas - x.gasto * IVA), roas,
          margen: ventas > 0 ? Math.round(((ventas - x.gasto * IVA) / ventas) * 1000) / 10 : null,
          pct_conv: x.conversaciones > 0 ? Math.round((x.ventas_n / x.conversaciones) * 1000) / 10 : null,
          costo_conv: x.conversaciones > 0 ? Math.round((x.gasto * IVA) / x.conversaciones) : null, // con IVA, como se paga la pauta
          costo_compra: n > 0 ? Math.round((x.gasto * IVA) / n) : null,
          recomendacion: x.nivel === 'campana' || x.nivel === 'anuncio' ? REGLA(roas, x.gasto) : null,
        };
      });
      // El total es la suma exacta de los países (igual que el cierre global de Contabilidad), sin diferencias de redondeo
      const tot = filasR.find((x) => x.nivel === 'total'), ps = filasR.filter((x) => x.nivel === 'pais');
      if (tot && ps.length) {
        const v = ps.reduce((a, x) => a + x.ventas_total_cop, 0), gi = ps.reduce((a, x) => a + x.gasto_iva, 0);
        Object.assign(tot, { ventas_total_cop: v, gasto_iva: gi, ganancia: v - gi, roas: gi > 0 ? Math.round((v / gi) * 100) / 100 : null, margen: v > 0 ? Math.round(((v - gi) / v) * 1000) / 10 : null });
      }
      // Control: si el día a día no cuadra con el total que Meta da hoy para el rango (más de $1.000 y del 1 %), se avisa
      if (tot) {
        const dif = gDias === null || !meta_rango.length ? 0 : Math.round(gDias - gRango);
        Object.assign(tot, { fuente_gasto: gDias === null ? 'meta_rango' : 'meta_dias', gasto_meta_rango: Math.round(gRango), dif_fuente: Math.abs(dif) > Math.max(1000, gRango * 0.01) ? dif : 0 });
      }
      return filasR;
    },
  });

  dash.calc('diario', {
    title: 'Resultados día a día',
    description: 'Por día: pauta con IVA, ventas, utilidad, ROAS, conversaciones y % de conversión, en total, por país y por campaña (días cerrados de Meta_diario y hoy en vivo).',
    inputs: ['meta_dias', 'ventas_cop', 'paises'],
    fn: (meta_dias, ventas_cop, paises) => {
      const IVA = window.IDEALAB_REGLAS.IVA;
      const prefijos = paises.map((p) => [p.prefijo.toLowerCase(), p.pais]).sort((x, y) => y[0].length - x[0].length);
      const paisDe = (c) => (prefijos.find(([p]) => c.toLowerCase().startsWith(p)) || [null, 'Otro'])[1];
      const adInfo = {};
      meta_dias.forEach((r) => { adInfo[r.ad_id] = r; });
      const g = {};
      const sumar = (fecha, nivel, id, nombre, campo, v) => { const k = fecha + '|' + nivel + '|' + id; (g[k] = g[k] || { clave: k, fecha, nivel, id, nombre, gasto: 0, conversaciones: 0, ventas_n: 0, ventas_cop: 0, ventas_atrib_n: 0 })[campo] += v; };
      const todos = (fecha, ad, pais, campo, v) => {
        sumar(fecha, 'total', 'todos', 'Total', campo, v);
        sumar(fecha, 'pais', pais, pais, campo, v);
        const a = adInfo[ad];
        if (a) sumar(fecha, 'campana', a.campana_id, a.campana, campo, v);
      };
      const fechas = meta_dias.map((r) => r.fecha).sort();
      const min = fechas[0], max = fechas[fechas.length - 1];
      meta_dias.forEach((r) => repartoPauta(r.campana, paisDe).forEach(([p, f]) => { todos(r.fecha, r.ad_id, p, 'gasto', r.gasto * f); todos(r.fecha, r.ad_id, p, 'conversaciones', r.conversaciones * f); }));
      ventas_cop.filter((v) => v.valor_cop && v.fecha >= min && v.fecha <= max).forEach((v) => {
        const a = adInfo[v.ad_id];
        const p = v.pais; // país = pestaña del Excel
        if (!v.sobrante) todos(v.fecha, a ? v.ad_id : null, p, 'ventas_n', 1);
        todos(v.fecha, a ? v.ad_id : null, p, 'ventas_cop', v.valor_cop);
        if (a) todos(v.fecha, v.ad_id, p, 'ventas_atrib_n', 1);
      });
      return Object.values(g).map((r) => ({
        ...r, gasto_iva: Math.round(r.gasto * IVA), ganancia: Math.round(r.ventas_cop - r.gasto * IVA),
        roas: r.gasto > 0 ? Math.round((r.ventas_cop / (r.gasto * IVA)) * 100) / 100 : null,
        pct_conv: r.conversaciones > 0 ? Math.round((r.ventas_atrib_n / r.conversaciones) * 1000) / 10 : null,
      }));
    },
  });

  dash.calc('vida_ads', {
    title: 'Vida de cada anuncio',
    description: 'Por anuncio: primer y último día con pauta (Meta_diario + hoy), si sigue activo, días de vida, primera venta, ventas, pauta con IVA, utilidad, ROAS y su serie día a día.',
    inputs: ['meta_dias', 'ventas_cop', 'meta_creativos', 'paises'],
    fn: (meta_dias, ventas_cop, meta_creativos, paises) => {
      const IVA = window.IDEALAB_REGLAS.IVA;
      const prefijos = paises.map((p) => [p.prefijo.toLowerCase(), p.pais]).sort((x, y) => y[0].length - x[0].length);
      const paisDe = (c) => (prefijos.find(([p]) => String(c || '').toLowerCase().startsWith(p)) || [null, 'Otro'])[1];
      const activos = new Set(meta_creativos.filter((a) => a.estado === 'ACTIVE').map((a) => String(a.ad_id)));
      const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
      const ads = {};
      meta_dias.forEach((r) => {
        const a = (ads[r.ad_id] = ads[r.ad_id] || { ad_id: r.ad_id, anuncio: r.anuncio, campana: r.campana, campana_id: r.campana_id, conjunto: r.conjunto, dias: {} });
        const d = (a.dias[r.fecha] = a.dias[r.fecha] || { gasto: 0, conv: 0, n: 0, cop: 0 });
        d.gasto += r.gasto || 0; d.conv += r.conversaciones || 0;
        if (r.anuncio) a.anuncio = r.anuncio;
      });
      ventas_cop.forEach((v) => { const a = ads[v.ad_id]; if (!a || !v.valor_cop || !v.fecha) return; const d = (a.dias[v.fecha] = a.dias[v.fecha] || { gasto: 0, conv: 0, n: 0, cop: 0 }); d.n += 1; d.cop += v.valor_cop; });
      return Object.values(ads).map((a) => {
        const fechas = Object.keys(a.dias).sort();
        const conG = fechas.filter((f) => a.dias[f].gasto > 0);
        if (!conG.length) return null;
        const conV = fechas.filter((f) => a.dias[f].n > 0);
        const activo = activos.has(String(a.ad_id));
        const inicio = conG[0], fin = activo ? (conG[conG.length - 1] > hoy ? conG[conG.length - 1] : hoy) : conG[conG.length - 1];
        const dif = (x, y) => Math.round((Date.parse(y + 'T12:00:00Z') - Date.parse(x + 'T12:00:00Z')) / 864e5);
        const serie = [];
        for (let f = inicio; f <= fin; f = new Date(Date.parse(f + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10)) { const d = a.dias[f] || { gasto: 0, conv: 0, n: 0, cop: 0 }; serie.push({ fecha: f, gasto: d.gasto, conversaciones: d.conv, ventas_n: d.n, ventas_cop: d.cop }); }
        const gasto = serie.reduce((s, x) => s + x.gasto, 0), cop_ = serie.reduce((s, x) => s + x.ventas_cop, 0), n = serie.reduce((s, x) => s + x.ventas_n, 0);
        const pico = serie.reduce((b, x) => (x.ventas_cop > (b ? b.ventas_cop : -1) ? x : b), null);
        const pv = conV.find((f) => f >= inicio) || null;
        return {
          clave: a.ad_id, ad_id: a.ad_id, anuncio: a.anuncio, campana: a.campana, campana_id: a.campana_id, conjunto: a.conjunto, pais: paisDe(a.campana),
          inicio, fin, activo, estado: activo ? 'Activo' : 'Apagado', dias_vida: dif(inicio, fin) + 1, dias_pauta: conG.length,
          primera_venta: pv, dias_a_primera_venta: pv ? dif(inicio, pv) + 1 : null, dias_con_ventas: serie.filter((x) => x.ventas_n > 0).length,
          ventas_n: n, ventas_cop: cop_, gasto, gasto_iva: Math.round(gasto * IVA), ganancia: Math.round(cop_ - gasto * IVA), roas: gasto > 0 ? Math.round((cop_ / (gasto * IVA)) * 100) / 100 : null,
          pico_fecha: pico && pico.ventas_cop > 0 ? pico.fecha : null, pico_dia: pico && pico.ventas_cop > 0 ? dif(inicio, pico.fecha) + 1 : null, pico_cop: pico ? pico.ventas_cop : 0,
          serie,
        };
      }).filter(Boolean);
    },
  });

  dash.calc('escalado', {
    title: 'Regla de escalado (3 días)',
    description: 'Dos ventanas de 3 días por anuncio: cierre de hoy (antier, ayer y hoy en vivo) y cierre anterior (los 3 días cerrados antes de hoy). ROAS (ventas ÷ pauta con IVA) de cada día, combinado, y si los tres días tienen ROAS igual o mayor a 2,0. El tablero muestra el cierre de hoy desde las 9 p. m. (hora Colombia) y el anterior antes de esa hora.',
    inputs: ['meta_dias', 'meta_hoy', 'ventas_cop'],
    fn: (meta_dias, meta_hoy, ventas_cop) => {
      const IVA = window.IDEALAB_REGLAS.IVA;
      const fechas = meta_dias.map((r) => r.fecha).filter(Boolean).sort();
      if (!fechas.length) return [];
      const mas = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
      const D = meta_hoy.length ? meta_hoy[0].rango_desde : mas(fechas[fechas.length - 1], 1);
      const ventanas = { cierre_hoy: [mas(D, -2), mas(D, -1), D], cierre_anterior: [mas(D, -3), mas(D, -2), mas(D, -1)] };
      const out = [];
      Object.entries(ventanas).forEach(([ventana, dias]) => {
        const ads = {};
        meta_dias.filter((r) => dias.includes(r.fecha)).forEach((r) => {
          const a = (ads[r.ad_id] = ads[r.ad_id] || { ad_id: r.ad_id, anuncio: r.anuncio, campana: r.campana, gasto: [0, 0, 0], ventas: [0, 0, 0] });
          a.gasto[dias.indexOf(r.fecha)] += r.gasto;
        });
        ventas_cop.filter((v) => ads[v.ad_id] && dias.includes(v.fecha) && v.valor_cop).forEach((v) => { ads[v.ad_id].ventas[dias.indexOf(v.fecha)] += v.valor_cop; });
        Object.values(ads).forEach((a) => {
          const r = a.gasto.map((g, i) => (g > 0 ? Math.round((a.ventas[i] / (g * IVA)) * 100) / 100 : null));
          const gasto = a.gasto.reduce((s, x) => s + x, 0), ventas = a.ventas.reduce((s, x) => s + x, 0);
          out.push({
            clave: ventana + '|' + a.ad_id, ventana, ad_id: a.ad_id, anuncio: a.anuncio, campana: a.campana, dia1: dias[0], dia2: dias[1], dia3: dias[2],
            roas_dia1: r[0], roas_dia2: r[1], roas_dia3: r[2],
            roas_combinado: gasto > 0 ? Math.round((ventas / (gasto * IVA)) * 100) / 100 : null,
            ganancia_3d: Math.round(ventas - gasto * IVA), cumple: r.every((x) => x !== null && x >= 2),
          });
        });
      });
      return out;
    },
  });

  dash.calc('paginas_uso', {
    title: 'Uso de cada fan page',
    description: 'Por página: si tiene anuncios activos ahora (pautando), en qué cuentas publicitarias, con qué campañas, en qué países (por el prefijo de la campaña) y cuántas conversaciones de WhatsApp han iniciado hoy sus anuncios activos.',
    inputs: ['meta_paginas', 'meta_creativos', 'paises', 'meta_hoy', 'fan_pages'],
    fn: (meta_paginas, meta_creativos, paises, meta_hoy, fan_pages) => {
      const asig = {}; fan_pages.forEach((f) => { if (f.page_id) asig[f.page_id] = f; });
      const convHoy = {}; meta_hoy.forEach((r) => { convHoy[r.ad_id] = (convHoy[r.ad_id] || 0) + r.conversaciones; });
      const prefijos = paises.map((p) => [p.prefijo.toLowerCase(), p.pais]).sort((x, y) => y[0].length - x[0].length);
      const paisDe = (c) => (prefijos.find(([p]) => c.toLowerCase().startsWith(p)) || [null, 'Otro'])[1];
      const pags = {};
      meta_paginas.forEach((p) => { pags[p.page_id] = { page_id: p.page_id, pagina: p.pagina, registrada_en: p.usada_en, cuentas: new Set(), campanas: new Set(), paises: new Set(), anuncios: 0 }; });
      // Páginas que tienes en la pestaña Fan_pages aunque Meta no las asocie a ninguna cuenta publicitaria
      fan_pages.forEach((f) => { const id = f.page_id || 'nombre:' + f.pagina; if (!pags[id]) pags[id] = { page_id: id, pagina: f.pagina || 'Página ' + id, registrada_en: '', cuentas: new Set(), campanas: new Set(), paises: new Set(), anuncios: 0 }; else if (f.pagina && /^Página \d/.test(pags[id].pagina)) pags[id].pagina = f.pagina; });
      meta_creativos.filter((a) => a.estado === 'ACTIVE' && a.page_id).forEach((a) => {
        const p = (pags[a.page_id] = pags[a.page_id] || { page_id: a.page_id, pagina: 'Página ' + a.page_id, registrada_en: '', cuentas: new Set(), campanas: new Set(), paises: new Set(), anuncios: 0 });
        p.cuentas.add(a.cuenta); p.campanas.add(a.campana); (p.camp_ids = p.camp_ids || new Set()).add(a.campana_id); p.paises.add(paisDe(a.campana)); p.anuncios += 1; p.conv_hoy = (p.conv_hoy || 0) + (convHoy[a.ad_id] || 0);
      });
      return Object.values(pags).map((p) => ({
        page_id: p.page_id, pagina: p.pagina, pautando: p.anuncios > 0 ? 'Sí' : 'No', anuncios: p.anuncios, conv_hoy: p.conv_hoy || 0,
        producto_asig: window.idealabProducto.leerProd((asig[p.page_id] || fan_pages.find((f) => !f.page_id && f.pagina === p.pagina) || {}).producto),
        pais_asignado: asig[p.page_id] ? asig[p.page_id].pais : (fan_pages.find((f) => !f.page_id && f.pagina === p.pagina) || {}).pais || '', asig_por_id: !!asig[p.page_id], fila_asig: asig[p.page_id] ? asig[p.page_id].fila : (fan_pages.find((f) => !f.page_id && f.pagina === p.pagina) || {}).fila || null,
        pixel_id: (asig[p.page_id] || fan_pages.find((f) => !f.page_id && f.pagina === p.pagina) || {}).pixel_id || '',
        pixel_nombre: (asig[p.page_id] || fan_pages.find((f) => !f.page_id && f.pagina === p.pagina) || {}).pixel_nombre || '',
        cuenta: p.cuentas.size ? [...p.cuentas].join(', ') : p.registrada_en || '—',
        campanas: [...p.campanas].sort().join(', '), camp_ids: [...(p.camp_ids || [])], paises: [...p.paises].sort().join(', '),
      }));
    },
  });
  // A qué número de WhatsApp manda cada fila de Meta (anuncio): lo dice Meta (conjunto, anuncio, botón de la
  // publicación o WhatsApp de la fan page); si no, el código del número (B3) escrito en el conjunto o el anuncio.
  const ult10 = (t) => String(t || '').replace(/\D/g, '').slice(-10);
  const resolverNumero = (numeros, meta_wa, meta_conjuntos, meta_campanas) => {
    // nombres actuales (si renombras la campaña o el conjunto con B3, también cuenta para los días anteriores)
    const nomCamp = {}; (meta_campanas || []).forEach((c) => { nomCamp[c.campana_id] = c.campana; });
    const nomSet = {}; (meta_conjuntos || []).forEach((c) => { nomSet[c.conjunto_id] = c.conjunto; });
    const porDig = {}; numeros.forEach((n) => [n.numero, n.celular].forEach((t) => { const d = ult10(t); if (d.length >= 8) porDig[d] = n.codigo; }));
    const codigos = new Set(numeros.map((n) => String(n.codigo || '').toUpperCase()).filter(Boolean));
    const manual = {}; numeros.forEach((n) => (n.campanas_asig || []).forEach((id) => { manual[id] = n.codigo; }));
    const waAd = {}, waSet = {}, waCamp = {};
    meta_wa.forEach((a) => { if (!a.whatsapp) return; waAd[a.ad_id] = a.whatsapp; if (a.conjunto_id && !waSet[a.conjunto_id]) waSet[a.conjunto_id] = a.whatsapp; if (a.campana_id) (waCamp[a.campana_id] = waCamp[a.campana_id] || new Set()).add(a.whatsapp); });
    meta_conjuntos.forEach((c) => { if (c.whatsapp) waSet[c.conjunto_id] = c.whatsapp; });
    // una campaña que manda toda a un solo número sirve para sus anuncios viejos que Meta ya no lista
    const campUnico = {}; Object.entries(waCamp).forEach(([k, v]) => { if (v.size === 1) campUnico[k] = [...v][0]; });
    return (r) => {
      const w = waAd[r.ad_id] || waSet[r.conjunto_id] || campUnico[r.campana_id] || '';
      if (w) { const c = porDig[ult10(w)]; return { codigo: c || '', digitos: w, fuente: 'meta' }; }
      // Código del número (B3) en el nombre del anuncio, del conjunto o de la campaña: «CHILE_VD5 QR B3», «VD5_B3»…
      for (const t of [r.anuncio, r.conjunto, nomSet[r.conjunto_id], r.campana, nomCamp[r.campana_id]]) {
        const m = String(t || '').toUpperCase().match(/(?:^|[^A-Z0-9])[BP]\d+(?![0-9])/g);
        const c = m ? m.map((x) => x.replace(/^[^BP]/, '')).find((x) => codigos.has(x)) : null;
        if (c) return { codigo: c, digitos: '', fuente: 'nombre' };
      }
      // Asignado a mano en la tabla de campañas (columna J de Numeros)
      if (manual[r.campana_id]) return { codigo: manual[r.campana_id], digitos: '', fuente: 'manual' };
      return null;
    };
  };
  const bonito = (d) => { d = String(d || ''); return d ? '+' + d : ''; };

  dash.calc('numeros_uso', {
    title: 'Uso de cada número de WhatsApp',
    description: 'Cada número de la pestaña Numeros con su estado automático: ACTIVO si Meta tiene anuncios activos que mandan a ese número; SIN USO si estuvo activo y ya no; si no, el estado de la hoja (CALENTAMIENTO, PAUSADO, BLOQUEADO). La fan page, las campañas y los mensajes de hoy (conversaciones con mensajes iniciadas) salen de los anuncios que mandan a ese número.',
    inputs: ['numeros', 'paginas_uso', 'meta_hoy', 'meta_rango', 'meta_conjuntos', 'meta_wa', 'meta_creativos', 'meta_campanas'],
    fn: (numeros, paginas_uso, meta_hoy, meta_rango, meta_conjuntos, meta_wa, meta_creativos, meta_campanas) => {
      const numDe = resolverNumero(numeros, meta_wa, meta_conjuntos, meta_campanas);
      const hayDeteccion = meta_wa.some((a) => a.whatsapp) || meta_conjuntos.some((c) => c.whatsapp);
      const nomPag = {}; paginas_uso.forEach((p) => { nomPag[p.page_id] = p; });
      const waDe = {}; meta_wa.forEach((a) => { waDe[a.ad_id] = a; });
      // Anuncios activos ahora: a qué número mandan, de qué página y campaña
      const act = {};
      meta_creativos.filter((a) => a.estado === 'ACTIVE').forEach((a) => {
        const w = waDe[a.ad_id] || {};
        const x = numDe({ ad_id: a.ad_id, conjunto_id: a.conjunto_id || w.conjunto_id, campana_id: a.campana_id, campana: a.campana, anuncio: a.anuncio });
        if (!x || !x.codigo) return;
        const o = (act[x.codigo] = act[x.codigo] || { pags: new Set(), camps: new Set(), paises: new Set() });
        const pg = nomPag[a.page_id || w.page_id];
        if (pg) { o.pags.add(pg.pagina); if (pg.pais_asignado) o.paises.add(pg.pais_asignado); } else if (a.page_id) o.pags.add('Página ' + a.page_id);
        o.camps.add(a.campana);
      });
      const campsMsg = {};
      const sumar = (filas) => { const porCod = {}; filas.forEach((r) => { const x = numDe(r); if (x && x.codigo) { porCod[x.codigo] = (porCod[x.codigo] || 0) + (r.conversaciones || 0); (campsMsg[x.codigo] = campsMsg[x.codigo] || new Set()).add(r.campana); } }); return porCod; };
      const H = sumar(meta_hoy), R = sumar(meta_rango);
      const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
      return numeros.map((n) => {
        const cod = n.codigo, a = act[cod];
        const manual = n.estado || 'CALENTAMIENTO';
        // Sin detección de Meta todavía: se usa la fan page escrita en la hoja (como antes)
        const pLeg = !a && !hayDeteccion && n.fan_page ? paginas_uso.find((x) => x.page_id === n.fan_page || norm(x.pagina) === norm(n.fan_page)) : null;
        const pautando = a ? true : !!pLeg && pLeg.pautando === 'Sí';
        const estado_auto = ['BLOQUEADO', 'PAUSADO'].includes(manual) ? manual : pautando ? 'ACTIVO' : manual === 'ACTIVO' || manual === 'SIN USO' ? 'SIN USO' : manual;
        const pagina = a ? [...a.pags].join(', ') : pLeg ? pLeg.pagina : '';
        const paises = a ? [...a.paises].join(', ') : pLeg ? pLeg.paises : '';
        const disponible = estado_auto === 'ACTIVO' ? 'No · pautando en ' + (pagina || '—') + (paises ? ' (' + paises + ')' : '') : estado_auto === 'CALENTAMIENTO' ? 'En calentamiento' : estado_auto === 'BLOQUEADO' ? 'Bloqueado' : estado_auto === 'PAUSADO' ? 'Pausado' : 'Sí, sin uso';
        const tieneMsg = H[cod] !== undefined || R[cod] !== undefined;
        return { ...n, estado_hoja: manual, estado: estado_auto, pagina, pais_pagina: '', campanas: a ? [...a.camps].join(', ') : campsMsg[cod] ? [...campsMsg[cod]].join(', ') + ' (con mensajes en el periodo)' : '', paises_pauta: paises,
          msg_hoy: tieneMsg ? H[cod] || 0 : a ? 0 : null, msg_rango: tieneMsg ? R[cod] || 0 : null, msg_fuente: tieneMsg || a ? 'numero' : '', pautando, disponible };
      });
    },
  });

  dash.calc('msg_dias', {
    title: 'Mensajes por número y día',
    description: 'Conversaciones con mensajes iniciadas de cada número de WhatsApp por día (días cerrados de Meta_diario y hoy en vivo).',
    inputs: ['meta_dias', 'numeros', 'meta_wa', 'meta_conjuntos', 'meta_campanas'],
    fn: (meta_dias, numeros, meta_wa, meta_conjuntos, meta_campanas) => {
      const numDe = resolverNumero(numeros, meta_wa, meta_conjuntos, meta_campanas);
      const g = {};
      meta_dias.forEach((r) => { if (!r.conversaciones) return; const x = numDe(r); const c = x && x.codigo ? x.codigo : x && x.digitos ? bonito(x.digitos) : 'Sin número detectado'; const k = r.fecha + '|' + c; (g[k] = g[k] || { clave: k, fecha: r.fecha, numero: c, conversaciones: 0 }).conversaciones += r.conversaciones; });
      return Object.values(g);
    },
  });

  dash.calc('msg_campanas', {
    title: 'Conversaciones con mensajes iniciadas por campaña',
    description: 'Cada campaña con sus «conversaciones con mensajes iniciadas» de hoy y del periodo (la misma columna de Meta Ads), su fan page y el número de WhatsApp al que manda según Meta.',
    inputs: ['meta_hoy', 'meta_rango', 'meta_campanas', 'meta_creativos', 'paginas_uso', 'numeros', 'meta_wa', 'meta_conjuntos'],
    fn: (meta_hoy, meta_rango, meta_campanas, meta_creativos, paginas_uso, numeros, meta_wa, meta_conjuntos) => {
      const numDe = resolverNumero(numeros, meta_wa, meta_conjuntos, meta_campanas);
      const g = {};
      const de = (id, nombre) => (g[id] = g[id] || { campana_id: id, campana: nombre || '', estado: '', pagina: '', conv_hoy: 0, conv_rango: 0, nums: new Set(), sin: false, fuentes: new Set() });
      const marcar = (x, r) => { const n = numDe(r); if (n) x.fuentes.add(n.fuente); if (n && n.codigo) x.nums.add(n.codigo); else if (n && n.digitos) x.nums.add(bonito(n.digitos) + ' (no está en tu lista)'); else x.sin = true; };
      meta_rango.forEach((r) => { if (!r.campana_id) return; const x = de(String(r.campana_id), r.campana); x.conv_rango += r.conversaciones || 0; marcar(x, r); });
      meta_hoy.forEach((r) => { if (!r.campana_id) return; const x = de(String(r.campana_id), r.campana); x.conv_hoy += r.conversaciones || 0; marcar(x, r); });
      meta_campanas.forEach((c) => { const id = String(c.campana_id); if (g[id] || c.estado === 'ACTIVE') { const x = de(id, c.campana); x.estado = c.estado; if (!x.campana) x.campana = c.campana; } });
      const nomPag = {}; paginas_uso.forEach((p) => { nomPag[p.page_id] = p.pagina; });
      const pags = {}; meta_creativos.forEach((a) => { if (a.page_id && a.campana_id) (pags[a.campana_id] = pags[a.campana_id] || new Set()).add(nomPag[a.page_id] || a.page_id); });
      // campañas activas sin filas de pauta: también pueden tener número por su nombre o asignado a mano
      Object.values(g).forEach((x) => { if (!x.nums.size) marcar(x, { campana_id: x.campana_id, campana: x.campana }); });
      return Object.values(g).map(({ nums, sin, fuentes, ...x }) => ({ ...x, fuente: fuentes.has('manual') && fuentes.size === 1 ? 'manual' : [...fuentes][0] || '', pagina: pags[x.campana_id] ? [...pags[x.campana_id]].join(', ') : '', numero: nums.size ? [...nums].join(', ') : 'No detectado', detectado: nums.size > 0 }))
        .sort((a, b) => b.conv_rango - a.conv_rango || b.conv_hoy - a.conv_hoy || a.campana.localeCompare(b.campana));
    },
  });

  dash.calc('liquidacion', {
    title: 'Cierres por quincena (hasta nov 2026) y por mes',
    description: 'Por periodo (filas total) y por periodo y país (filas pais, también en moneda local con la tasa de Tasas al cierre del periodo): ventas, pauta con IVA, utilidad de países, gastos, utilidad total, comisión de proveedores (% de la utilidad de cada país, si es positiva), nómina (% de lo que queda tras pagar a los proveedores; si hay trabajadores en Config, la suma de sus % y una fila trabajador por persona con su pago), empresa (% de lo que queda tras proveedores y nómina), diezmo (% de lo que queda tras la empresa, 10 % por defecto) y lo que queda para cada socio, con los porcentajes de la pestaña Config.',
    inputs: ['meta_dias', 'ventas', 'gastos', 'config', 'paises', 'tasas_aj', 'facturas_cont', 'tasas_cierre_ef', 'cierres', 'cierres_paises'],
    fn: (meta_dias, ventas_raw, gastos0, config, paises, tasas, facturas_cont, tasas_cierre, cierres, cierres_paises) => {
      // Gastos pagados y pendientes + facturas por pagar: todos se descuentan en el periodo de su fecha de creación (quincena hasta nov 2026, mes desde dic 2026)
      const gastos = [...gastos0, ...facturas_cont.map((f) => ({ fecha: f.creada, valor: f.valor, pais: 'General', concepto: f.concepto + ' (pendiente)' }))];
      const periodosDe = (fechas) => {
        const meses = [...new Set(fechas.map((f) => f.slice(0, 7)))].sort();
        const out = [];
        meses.forEach((m) => {
          const [y, mm] = m.split('-').map(Number);
          const fin = new Date(Date.UTC(y, mm, 0)).getUTCDate();
          // Desde MENSUAL_DESDE solo hay cierre del mes completo; antes, sus dos quincenas (y el mes como suma de ellas)
          if (m >= MENSUAL_DESDE) { out.push({ periodo: m + '-M', tipo: 'Mes', mensual: true, desde: m + '-01', hasta: m + '-' + String(fin).padStart(2, '0') }); return; }
          out.push({ periodo: m + '-Q1', tipo: 'Quincena', desde: m + '-01', hasta: m + '-15' });
          out.push({ periodo: m + '-Q2', tipo: 'Quincena', desde: m + '-16', hasta: m + '-' + String(fin).padStart(2, '0') });
          out.push({ periodo: m, tipo: 'Mes', desde: m + '-01', hasta: m + '-' + String(fin).padStart(2, '0') });
        });
        return out;
      };
      const pct = (config, re, def) => { const f = config.find((c) => c.tipo === 'porcentaje' && re.test(c.parametro)); return f && f.valor !== null ? f.valor : def; };
        const IVA = window.IDEALAB_REGLAS.IVA;
        const monedaDe = {}; paises.forEach((x) => { if (!monedaDe[x.pais]) monedaDe[x.pais] = x.moneda; });
        const fechasT = tasas.map((t) => t.fecha).sort();
        const tasaAl = (mon, f, real) => { if (mon === 'COP') return 1; const d = fechasT.filter((x) => x <= f).reverse().find((x) => { const t = tasas.find((y) => y.fecha === x); return t && t[mon]; }); const t = d && tasas.find((y) => y.fecha === d); return t ? (real ? t[mon + '_real'] || t[mon] : t[mon]) : null; };
        const r2 = (n) => Math.round(n * 100) / 100;
        const P_PROV = pct(config, /proveedor/i, 10), P_TRAB0 = pct(config, /trabajador/i, 15), P_EMP = pct(config, /empresa/i, 10), P_DIEZ = pct(config, /diezmo/i, 10);
        // Un trabajador en 0 % (no trabajó ese mes) sigue en la lista pero no cobra; si todos están en 0 %, la nómina es 0
        const listaTrab = config.filter((c) => c.tipo === 'trabajador' && c.valor !== null);
        const trabajadores = listaTrab.filter((c) => c.valor > 0);
        const P_TRAB = listaTrab.length ? Math.round(trabajadores.reduce((x, c) => x + c.valor, 0) * 100) / 100 : P_TRAB0;
        const pagos = [];
        // Bonificaciones (proveedores o trabajadoras): salen de lo que queda tras proveedores y nómina, antes de empresa, diezmo y socios.
        // No son gasto: no tocan la utilidad ni la comisión de nadie. Solo cuentan en «Global», para no repetirlas en cada producto.
        const enGlobal = !window.idealabProducto || window.idealabProducto.efectivo() === 'todos';
        const bonosCfg = enGlobal ? config.filter((c) => c.tipo === 'bono' && c.valor > 0) : [];
        const bonosF = [];
        const socios = config.filter((c) => c.tipo === 'porcentaje' && /^socio/i.test(c.parametro));
        const S1 = socios[0] ? socios[0].valor : 50, S2 = socios[1] ? socios[1].valor : 50;
        const prefijos = paises.map((p) => [p.prefijo.toLowerCase(), p.pais]).sort((x, y) => y[0].length - x[0].length);
        const paisDe = (c) => (prefijos.find(([p]) => c.toLowerCase().startsWith(p)) || [null, 'Otro'])[1];
        // Los periodos (y «en curso») salen siempre de las fechas de TODOS los productos, para que Arte, Devo e Hilo
        // muestren exactamente el mismo periodo que «Global» aunque un producto apenas empiece a pautar.
        const fechasGlobal = (() => { const P = window.idealabProducto; if (!P || P.efectivo() === 'todos') return []; const g = (id, k) => (P.crudo(id) || []).map((r) => r[k]).filter(Boolean); return [...g('meta_diario', 'fecha'), ...g('meta_vivo', 'fecha'), ...g('meta_hoy', 'rango_desde')]; })();
        const fechas = [...meta_dias.map((r) => r.fecha), ...fechasGlobal].sort();
        if (!fechas.length) return [];
        const datosDesde = fechas[0], hoy = fechas[fechas.length - 1];
        const tot = [], pai = [];
        periodosDe(fechas).filter((p) => p.desde <= hoy && p.hasta >= datosDesde).forEach((p) => {
          const enP = (f) => f >= p.desde && f <= p.hasta;
          // Cierre por país, igual que en el Excel: las ventas de la pestaña del país (ni más ni menos), sumadas en su moneda;
          // se pasan a pesos con UNA tasa (la del cierre, con colchón); se restan los gastos del país y la pauta del país con IVA;
          // el proveedor recibe su % de esa utilidad, y lo que queda es la utilidad final del país.
          const porPais = {};
          paises.forEach((x) => { porPais[x.pais] = { pais: x.pais, gasto: 0, ventas_local: 0, ventas_n: 0, conversaciones: 0 }; });
          const pp = (k) => (porPais[k] = porPais[k] || { pais: k, gasto: 0, ventas_local: 0, ventas_n: 0, conversaciones: 0 });
          meta_dias.filter((r) => enP(r.fecha)).forEach((r) => repartoPauta(r.campana, paisDe).forEach(([k, f]) => { const x = pp(k); x.gasto += r.gasto * f; x.conversaciones += r.conversaciones * f; }));
          ventas_raw.filter((v) => v.fecha && v.valor_local > 0 && enP(v.fecha)).forEach((v) => { const x = pp(v.pais); x.ventas_local += v.valor_local; if (v.sobrante) x.sobrante_local = (x.sobrante_local || 0) + v.valor_local; else x.ventas_n += 1; const q = quincenaDe(v.fecha).periodo; x.porQ = x.porQ || {}; x.porQ[q] = (x.porQ[q] || 0) + v.valor_local; });
          const gs = gastos.filter((g) => enP(g.fecha));
          const gastoPais = {};
          gs.forEach((g) => { gastoPais[g.pais] = (gastoPais[g.pais] || 0) + g.valor; if (g.pais !== 'General') pp(g.pais); });
          let ventas = 0, pauta = 0, prov = 0, util_p = 0, n = 0, conv = 0;
          const tasaUsada = {};
          Object.values(porPais).forEach((x) => {
            const moneda = monedaDe[x.pais] || 'COP';
            // Misma fecha que tasaCierreDe (hoy en Bogotá), para que Contabilidad y el resto usen exactamente la misma tasa
            const hoyTasa = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
            const fCierre = p.hasta < hoyTasa ? p.hasta : hoyTasa;
            const manual = moneda !== 'COP' ? (tasas_cierre || []).find((t) => t.periodo === p.periodo && t.pais === x.pais) : null;
            const tasa_auto = tasaAl(moneda, fCierre), tasa_real = tasaAl(moneda, fCierre, true);
            const ventas_local = r2(x.ventas_local);
            // Quincena y mes de cierre mensual (desde dic 2026): UNA tasa (la puesta a mano o la de Tasas al cierre).
            // Mes anterior a dic 2026: la suma de sus dos quincenas, cada una con su tasa, para que dé lo mismo que sus quincenas guardadas.
            let tasa = manual ? manual.tasa : tasa_auto, ventasCop;
            if (p.tipo === 'Mes' && !p.mensual && moneda !== 'COP') {
              let s_ = 0, falta = false;
              Object.entries(x.porQ || {}).forEach(([q, loc]) => { const t = tasaCierreDe(tasas, tasas_cierre, moneda, x.pais, q.slice(0, 7) + (q.endsWith('Q1') ? '-01' : '-16')); if (t) s_ += loc * t; else falta = true; });
              ventasCop = falta ? 0 : Math.round(s_);
              if (ventas_local > 0 && !falta) tasa = Math.round((s_ / ventas_local) * 10000) / 10000;
            } else ventasCop = tasa ? Math.round(ventas_local * tasa) : 0;
            tasaUsada[x.pais] = tasa || 0;
            const pauta_iva = Math.round(x.gasto * IVA);
            const g_p = Math.round(gastoPais[x.pais] || 0);
            const util_antes = ventasCop - pauta_iva;            // ventas − pauta (para los totales)
            const util = util_antes - g_p;                         // utilidad del país: ventas − gastos del país − pauta con IVA
            const com = util > 0 ? Math.round((util * P_PROV) / 100) : 0;
            const ut_fin = util - com;                             // utilidad final del país
            ventas += ventasCop; pauta += pauta_iva; prov += com; util_p += util_antes; n += x.ventas_n; conv += x.conversaciones;
            const aLoc = (cop_) => (tasa ? r2(cop_ / tasa) : null);
            const pauta_local = aLoc(pauta_iva), gastos_local = aLoc(g_p);
            const utilidad_local = tasa ? r2(ventas_local - pauta_local - gastos_local) : null;
            const comision_local = utilidad_local === null ? null : utilidad_local > 0 ? r2((utilidad_local * P_PROV) / 100) : 0;
            const base_p = Math.max(util - com, 0);               // lo que queda del país tras pagar a su proveedor va completo al reparto
            // Reparto en cascada: cada paso sale de lo que va quedando (proveedor → nómina → empresa → diezmo → socios)
            const nom_p = Math.round((base_p * P_TRAB) / 100);
            const emp_p = Math.round((Math.max(util - com - nom_p, 0) * P_EMP) / 100);
            const diez_p = Math.round((Math.max(util - com - nom_p - emp_p, 0) * P_DIEZ) / 100);
            const resto_p = util - com - nom_p - emp_p - diez_p;
            if (x.gasto || x.ventas_n || x.sobrante_local || g_p) pai.push({ clave: p.periodo + '|' + x.pais, periodo: p.periodo, tipo: p.tipo, mensual: !!p.mensual, pais: x.pais, desde: p.desde, hasta: p.hasta, completo: p.hasta < hoy, ventas: ventasCop, ventas_n: x.ventas_n, pauta_iva, utilidad: util, pct_prov: P_PROV, comision: com, conversaciones: x.conversaciones,
              gastos: g_p, utilidad_total: util, utilidad_final: ut_fin, proveedores: com, pct_trab: P_TRAB, nomina: nom_p, pct_emp: P_EMP, empresa: emp_p, pct_diezmo: P_DIEZ, diezmo: diez_p, pct_s1: S1, pct_s2: S2, socio1: Math.round((resto_p * S1) / 100), socio2: Math.round((resto_p * S2) / 100),
              rentabilidad: pauta_iva > 0 ? Math.round((util / pauta_iva) * 1000) / 10 : null, roas: x.gasto > 0 ? Math.round((ventasCop / (x.gasto * IVA)) * 100) / 100 : null,
              moneda, tasa, tasa_real, tasa_auto, tasa_manual: !!manual && !manual.auto, tasa_avances: manual && manual.auto === 'avances' ? manual.n || 1 : 0, tasa_quien: manual ? manual.quien : '', fecha_tasa: fCierre, colchon_tasa: colchonTasa(), ventas_local, sobrante_local: r2(x.sobrante_local || 0), pauta_local, gastos_local, utilidad_local, comision_local, utilidad_final_local: utilidad_local === null ? null : r2(utilidad_local - comision_local) });
          });
          const gasto_total = Math.round(gs.reduce((s, g) => s + g.valor, 0));
          const util_total = util_p - gasto_total;
          const base = Math.max(util_total - prov, 0);            // base del reparto: la utilidad que queda tras pagar a los proveedores de cada país
          // Base del reparto en un tramo de días dentro del periodo (misma regla y mismas tasas del cierre):
          // por país, ventas del tramo − pauta con IVA del tramo − gastos del país creados en el tramo, menos lo de su proveedor;
          // luego se restan los gastos generales del tramo.
          const utilTramo = (d0, d1) => {
            const en = (f) => f >= d0 && f <= d1;
            const loc = {}, gas = {}, gp = {};
            ventas_raw.filter((v) => v.fecha && v.valor_local > 0 && en(v.fecha)).forEach((v) => { loc[v.pais] = (loc[v.pais] || 0) + v.valor_local; });
            meta_dias.filter((r) => en(r.fecha)).forEach((r) => repartoPauta(r.campana, paisDe).forEach(([k, f]) => { gas[k] = (gas[k] || 0) + r.gasto * f; }));
            let general = 0;
            gastos.filter((g) => en(g.fecha)).forEach((g) => { if (g.pais === 'General' || !g.pais) general += g.valor; else gp[g.pais] = (gp[g.pais] || 0) + g.valor; });
            let u = 0;
            [...new Set([...Object.keys(loc), ...Object.keys(gas), ...Object.keys(gp)])].forEach((k) => {
              const uk = Math.round((loc[k] || 0) * ((monedaDe[k] || 'COP') === 'COP' ? 1 : tasaUsada[k] || 0)) - Math.round((gas[k] || 0) * IVA) - Math.round(gp[k] || 0);
              u += uk - (uk > 0 ? Math.round((uk * P_PROV) / 100) : 0);
            });
            return u - Math.round(general);
          };
          // Cada trabajador cobra su % de la utilidad de los días que trabajó en el periodo:
          // si empezó después del día 1 o se retiró antes del cierre, solo de los días entre su inicio y su salida.
          const pagosP = trabajadores.map((w) => {
            const ini = w.desde && w.desde > p.desde ? w.desde : p.desde;
            const fin = w.hasta && w.hasta < p.hasta ? w.hasta : p.hasta;
            if (ini > fin) return { w, ini, fin, base_w: 0, pago: 0 };
            const base_w = ini === p.desde && fin === p.hasta ? base : Math.max(utilTramo(ini, fin), 0);
            return { w, ini, fin, base_w, pago: Math.round((base_w * w.valor) / 100) };
          });
          const nominaLlena = Math.round((base * P_TRAB) / 100);
          const nomina = trabajadores.length ? pagosP.reduce((a, x) => a + x.pago, 0) : listaTrab.length ? 0 : nominaLlena;
          // Reparto en cascada: la empresa sale de lo que queda tras proveedores y nómina, y el diezmo de lo que queda tras la empresa
          const bonosP = bonosCfg.filter((b) => b.periodo === p.periodo).map((b) => {
            const pais = /^proveedor:/i.test(b.rol) ? b.rol.split(':')[1].trim() : '', moneda = (String(b.cuenta).match(/^[A-Z]{3}/) || ['COP'])[0];
            return { nivel: 'bono', clave: p.periodo + '|bono|' + b.id, periodo: p.periodo, id: b.id, fila: b.fila, nombre: b.nombre, rol: b.rol, pais, moneda, local: r2(b.valor), cop: moneda === 'COP' ? Math.round(b.valor) : Math.round(b.valor * (tasaUsada[pais] || 0)), propia: /su misma cuenta/i.test(b.cuenta), cuenta: String(b.cuenta).replace(/^[A-Z]{3}\s*·\s*/, ''), fecha: b.fecha, nota: b.nota, registrado: b.registrado };
          });
          bonosF.push(...bonosP);
          const bonos = bonosP.reduce((x, b) => x + b.cop, 0);
          const empresa = Math.round((Math.max(util_total - prov - nomina - bonos, 0) * P_EMP) / 100);
          const diezmo = Math.round((Math.max(util_total - prov - nomina - bonos - empresa, 0) * P_DIEZ) / 100);
          pagosP.forEach(({ w, ini, fin, base_w, pago }) => pagos.push({ nivel: 'trabajador', clave: p.periodo + '|trab|' + w.nombre, periodo: p.periodo, nombre: w.nombre, pct: w.valor, pago, desde: ini > p.desde ? ini : '', hasta: fin < p.hasta ? fin : '', fuera: ini > fin, base: base_w }));
          // Los cierres por país reparten la nómina real en la misma proporción
          // y cada país descuenta la bonificación de su propio proveedor
          {
            const fac = nomina === nominaLlena ? 1 : nominaLlena > 0 ? nomina / nominaLlena : 0;
            pai.filter((r) => r.periodo === p.periodo).forEach((r) => {
              r.bonos = bonosP.filter((b) => b.pais === r.pais).reduce((x, b) => x + b.cop, 0);
              if (fac === 1 && !r.bonos) return;
              r.nomina = Math.round(r.nomina * fac);
              r.empresa = Math.round((Math.max(r.utilidad - r.comision - r.nomina - r.bonos, 0) * P_EMP) / 100);
              r.diezmo = Math.round((Math.max(r.utilidad - r.comision - r.nomina - r.bonos - r.empresa, 0) * P_DIEZ) / 100);
              const rs = r.utilidad - r.comision - r.nomina - r.bonos - r.empresa - r.diezmo;
              r.socio1 = Math.round((rs * S1) / 100); r.socio2 = Math.round((rs * S2) / 100);
            });
          }
          const resto = util_total - prov - nomina - bonos - empresa - diezmo;
          const detalle_gastos = gs.map((g) => (g.concepto || 'Gasto') + ' (' + (g.pais || 'General') + '): $' + Math.round(g.valor).toLocaleString('es-CO')).join('; ') + (bonos > 0 ? '; Bonificaciones (' + bonosP.length + '): $' + bonos.toLocaleString('es-CO') : '') + (diezmo > 0 ? '; Diezmo (' + P_DIEZ + '%): $' + diezmo.toLocaleString('es-CO') : '') + (trabajadores.length ? '; Nómina: ' + pagosP.map((x) => x.w.nombre + ' $' + x.pago.toLocaleString('es-CO')).join('; ') : '');
          tot.push({
            periodo: p.periodo, tipo: p.tipo, mensual: !!p.mensual, desde: p.desde, hasta: p.hasta, completo: p.hasta < hoy, datos_desde: datosDesde, parcial: p.desde < datosDesde,
            ventas: Math.round(ventas), ventas_n: n, conversaciones: conv, pauta_iva: pauta, utilidad_paises: util_p, gastos: gasto_total, utilidad_total: util_total,
            pct_prov: P_PROV, proveedores: prov, pct_trab: P_TRAB, nomina, bonos, pct_emp: P_EMP, empresa, pct_diezmo: P_DIEZ, diezmo, pct_s1: S1, pct_s2: S2,
            socio1: Math.round((resto * S1) / 100), socio2: Math.round((resto * S2) / 100),
            rentabilidad: pauta > 0 ? Math.round((util_total / pauta) * 1000) / 10 : null,
            roas: pauta > 0 ? Math.round((ventas / pauta) * 100) / 100 : null, detalle_gastos,
          });
        });
        // Cierres ya guardados: se muestran tal como se guardaron (no cambian si después cambian porcentajes, tasas o datos)
        const PCT_KEYS = ['ventas', 'ventas_n', 'pauta_iva', 'utilidad_paises', 'gastos', 'utilidad_total', 'proveedores', 'pct_trab', 'nomina', 'pct_emp', 'empresa', 'socio1', 'socio2', 'rentabilidad', 'roas', 'detalle_gastos'];
        (cierres || []).forEach((c) => {
          const t = tot.find((x) => x.periodo === c.id); if (!t) return;
          t.calculado = { ...t };
          PCT_KEYS.forEach((k) => { if (c[k] !== null && c[k] !== undefined && c[k] !== '') t[k] = c[k]; });
          t.guardado = true; t.registrado = c.registrado;
          { const dz = String(c.detalle_gastos || '').split('Nómina:')[0].match(/Diezmo \(([\d.,]+)%\):\s*\$\s*([\d.,]+)/); t.pct_diezmo = dz ? leerValor(dz[1]) : 0; t.diezmo = dz ? leerValor(dz[2]) : 0; }
          { const bn = String(c.detalle_gastos || '').split('Nómina:')[0].match(/Bonificaciones \((\d+)\):\s*\$\s*([\d.,]+)/); t.bonos = bn ? leerValor(bn[2]) : 0; }
          // pagos a trabajadores guardados en el detalle («Nómina: Nombre $x; …»)
          const m = String(c.detalle_gastos || '').split('Nómina:')[1];
          if (m) {
            // El % de cada persona es el suyo (Natalia 10 %, BODA 15 %…), no el promedio de la nómina
            const pctPrev = {}; pagos.filter((x) => x.periodo === c.id && x.pct !== null && x.pct !== undefined).forEach((x) => { pctPrev[String(x.nombre).trim().toLowerCase()] = x.pct; });
            const pctCfg = (n) => { const w = (listaTrab || []).find((x) => String(x.nombre || '').trim().toLowerCase() === n); return w && Number.isFinite(w.valor) ? w.valor : null; };
            for (let i = pagos.length - 1; i >= 0; i--) if (pagos[i].periodo === c.id) pagos.splice(i, 1);
            m.split(';').forEach((z) => { const mm = z.trim().match(/^(.+?)\s*\$\s*([\d.,]+)$/); if (mm) pagos.push({ nivel: 'trabajador', clave: c.id + '|trab|' + mm[1].trim(), periodo: c.id, nombre: mm[1].trim(), pct: null, pago: leerValor(mm[2]) }); });
            const mios = pagos.filter((x) => x.periodo === c.id);
            mios.forEach((x) => { const n = String(x.nombre).trim().toLowerCase(); x.pct = pctPrev[n] !== undefined ? pctPrev[n] : pctCfg(n) !== null ? pctCfg(n) : c.pct_trab && mios.length ? Math.round((c.pct_trab / mios.length) * 100) / 100 : null; });
          }
        });
        (cierres_paises || []).forEach((c) => {
          const r = pai.find((x) => x.periodo === c.id && x.pais === c.pais); if (!r) return;
          r.calculado = { ...r };
          ['moneda', 'tasa', 'ventas_n', 'ventas_local', 'ventas', 'gastos', 'pauta_iva', 'utilidad', 'pct_prov', 'comision', 'comision_local', 'utilidad_final', 'gastos_local', 'pauta_local', 'utilidad_local', 'utilidad_final_local'].forEach((k) => { if (c[k] !== null && c[k] !== undefined && c[k] !== '') r[k] = c[k]; });
          bonosF.filter((b) => b.periodo === c.id && b.pais === c.pais && b.moneda !== 'COP' && r.tasa).forEach((b) => { b.cop = Math.round(b.local * r.tasa); });
          r.utilidad_total = r.utilidad; r.proveedores = r.comision; r.guardado = true; r.tasa_manual = false; r.tasa_avances = 0;
        });
        // Cierres guardados: el % de cada socio sale de lo que se les pagó (antes no se guardaba y salía el de Configuración de hoy)
        tot.filter((t) => t.guardado).forEach((t) => { const r_ = (Number(t.socio1) || 0) + (Number(t.socio2) || 0); if (r_ > 0) { t.pct_s1 = Math.round((t.socio1 / r_) * 1000) / 10; t.pct_s2 = Math.round((100 - t.pct_s1) * 10) / 10; } });
        // «Mes de …» antes de dic 2026: la suma de sus quincenas (guardadas tal cual), para que diga lo mismo que se pagó.
        // Antes se recalculaba con los % de hoy y, en septiembre, sumaba ventas del 1 al 15 sin pauta (Meta empieza el 16).
        const SUMA_T = ['ventas', 'ventas_n', 'conversaciones', 'pauta_iva', 'utilidad_paises', 'gastos', 'utilidad_total', 'proveedores', 'nomina', 'bonos', 'empresa', 'diezmo', 'socio1', 'socio2'];
        const SUMA_P = ['ventas', 'ventas_n', 'conversaciones', 'pauta_iva', 'gastos', 'utilidad', 'utilidad_total', 'comision', 'proveedores', 'utilidad_final', 'nomina', 'bonos', 'empresa', 'diezmo', 'socio1', 'socio2', 'ventas_local', 'sobrante_local', 'pauta_local', 'gastos_local', 'utilidad_local', 'comision_local', 'utilidad_final_local'];
        const pctDe = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
        tot.filter((t) => t.tipo === 'Mes' && !t.mensual).forEach((t) => {
          const qs = tot.filter((q) => q.tipo === 'Quincena' && q.periodo.slice(0, 7) === t.periodo).sort((a, b) => a.desde.localeCompare(b.desde));
          if (!qs.length) return;
          t.calculado = { ...t };
          SUMA_T.forEach((k) => { t[k] = qs.reduce((s0, q) => s0 + (Number(q[k]) || 0), 0); });
          t.desde = qs[0].desde; t.parcial = false; t.de_quincenas = qs.map((q) => q.periodo);
          const base1 = t.utilidad_total - t.proveedores, base2 = base1 - t.nomina - (t.bonos || 0), base3 = base2 - t.empresa, r_ = t.socio1 + t.socio2;
          t.pct_trab = pctDe(t.nomina, base1); t.pct_emp = pctDe(t.empresa, base2); t.pct_diezmo = pctDe(t.diezmo, base3);
          if (r_ > 0) { t.pct_s1 = pctDe(t.socio1, r_); t.pct_s2 = Math.round((100 - t.pct_s1) * 10) / 10; }
          t.rentabilidad = t.pauta_iva > 0 ? Math.round((t.utilidad_total / t.pauta_iva) * 1000) / 10 : null;
          t.roas = t.pauta_iva > 0 ? Math.round((t.ventas / t.pauta_iva) * 100) / 100 : null;
          t.detalle_gastos = qs.map((q) => q.detalle_gastos).filter(Boolean).join('; ');
          const qIds = new Set(qs.map((q) => q.periodo));
          const paisesMes = [...new Set(pai.filter((r) => qIds.has(r.periodo) || r.periodo === t.periodo).map((r) => r.pais))];
          paisesMes.forEach((pais) => {
            const pq = pai.filter((r) => qIds.has(r.periodo) && r.pais === pais);
            let r = pai.find((x) => x.periodo === t.periodo && x.pais === pais);
            if (!pq.length) { if (r) pai.splice(pai.indexOf(r), 1); return; }
            if (!r) { r = { ...pq[0], clave: t.periodo + '|' + pais, periodo: t.periodo, tipo: 'Mes', mensual: false, desde: t.desde, hasta: t.hasta, completo: t.completo, guardado: false }; pai.push(r); }
            r.calculado = { ...r };
            SUMA_P.forEach((k) => { const v = pq.map((q) => q[k]).filter((v0) => v0 !== null && v0 !== undefined && v0 !== ''); r[k] = v.length ? Math.round(v.reduce((s0, v0) => s0 + (Number(v0) || 0), 0) * 100) / 100 : r[k]; });
            r.desde = t.desde; r.tasa = r.ventas_local > 0 ? Math.round((r.ventas / r.ventas_local) * 10000) / 10000 : r.tasa;
            r.rentabilidad = r.pauta_iva > 0 ? Math.round((r.utilidad / r.pauta_iva) * 1000) / 10 : null;
            r.roas = r.pauta_iva > 0 ? Math.round((r.ventas / r.pauta_iva) * 100) / 100 : null;
          });
        });
          return [...tot.map((t) => ({ nivel: 'total', clave: t.periodo, ...t })), ...pai.map((p) => ({ nivel: 'pais', ...p })), ...pagos, ...bonosF];
    },
  });
  dash.calc('liquidacion_paises', {
    title: 'Cierres por país',
    description: 'Las filas por país del cálculo de cierres: el cierre de cada país con sus ventas, pauta con IVA, gastos cargados a ese país, utilidad, comisión del proveedor, nómina, empresa, diezmo y socios, también en moneda local.',
    inputs: ['liquidacion'],
    fn: (liquidacion) => liquidacion.filter((r) => r.nivel === 'pais'),
  });
})();
