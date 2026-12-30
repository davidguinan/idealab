/* IdeaLab app · motor de datos: reemplaza al dashboard de Claude y habla con el servidor de Apps Script */
(function () {
  // Reglas fijas del negocio, en un solo lugar: IVA de la pauta de Meta (19 %) y colchón de la tasa (2 %).
  window.IDEALAB_REGLAS = Object.freeze({ IVA: 1.19, COLCHON_TASA_PCT: 2, ROAS_META: 2, ROAS_APAGAR: 1.1 });
  // Recomendación de un rango (Resumen y Campañas), la misma regla de David: ROAS ≥ 2 escalar; ≤ 1,1 apagar; en medio, mantener.
  // Con menos de 20.000 de gasto y sin llegar a 2 todavía no hay datos suficientes.
  window.idealabReglaRango = (roas, gasto) => { const R = window.IDEALAB_REGLAS; return gasto < 20000 && (roas === null || roas < R.ROAS_META) ? 'Datos insuficientes' : roas >= R.ROAS_META ? 'Escalar' : roas > R.ROAS_APAGAR ? 'Mantener' : 'Apagar'; };
  // Tema: oscuro por defecto; cada persona puede dejarlo en claro (se recuerda en este dispositivo)
  try { document.documentElement.dataset.tema = ((t) => (t === 'claro' || (t === 'sistema' && matchMedia('(prefers-color-scheme: light)').matches) ? 'claro' : 'oscuro'))(localStorage.getItem('idealab_tema')); } catch (e) { document.documentElement.dataset.tema = 'oscuro'; }
  // Colores fijos de las gráficas, ajustados al tema
  window.tc = (c) => {
    if (document.documentElement.dataset.tema !== 'claro') return c;
    const m = String(c).match(/^rgba\(255,255,255,([.\d]+)\)$/); if (m) return 'rgba(15,23,42,' + Math.min(0.5, Number(m[1]) * 1.3) + ')';
    return { '#E8EDF7': '#0F172A', '#0A1120': '#FFFFFF', '#8D9AB3': '#5B6B86', '#2B3A66': '#CBD5E1', '#3A4A7A': '#CBD5E1', '#18233A': '#FFFFFF' }[c] || c;
  };
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: (k) => { try { localStorage.removeItem(k); } catch (e) {} } };
  const SERVIDOR = 'https://script.google.com/macros/s/AKfycbyE1mFlAslIAeAguL1hAoJD9TrVC85szu3RqJNE-J8-wIHAFl7ZPseecNb7IHNbJw3c/exec';
  const cfg = () => ({ url: SERVIDOR, clave: LS.get('idealab_clave'), usuario: LS.get('idealab_usuario') || '' });
  // Rol de la sesión: 'socios' (todo) o 'creativos' (solo el área de creativos)
  const rolActual = () => (LS.get('idealab_rol') === 'creativos' ? 'creativos' : 'socios');
  const aplicarRol = (rol) => { document.documentElement.dataset.rol = rol; window.idealabRol = rol; const pon = () => {
      const ap = LS.get('idealab_apodo'), nom = LS.get('idealab_nombre');
      const el = document.getElementById('ses-cr-n'); if (el) el.textContent = nom || 'Creativos';
      const es = document.getElementById('ses-so-n'); if (es) es.textContent = rol === 'socios' && nom ? nom : 'Socios';
      document.querySelectorAll('[data-hola]').forEach((h) => { h.textContent = ap ? 'Hola, ' + ap + '.' : h.dataset.hola; });
      window.idealabPersona = { nombre: nom || '', apodo: ap || '' };
    }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pon); else pon(); };
  aplicarRol(rolActual());

  const loaders = {}, calcs = {}, estado = {}, oyentes = [];
  let params = {};
  const HOJAS = { meta_diario: 'meta_diario', paises: 'productos', tasas: 'tasas', config: 'config', gastos: 'gastos', cierres: 'cierres', cambios: 'cambios', numeros: 'numeros', fan_pages: 'fan_pages', tasas_cierre: 'tasas_cierre', cierres_paises: 'cierres_paises', avances: 'avances', metas: 'metas', historial: 'historial' };

  // ---- Productos: Arte (ArteTerapia) y Devo (devocional artístico para mujeres, desde dic 2026; antes ese lugar era
  // Peque · Creciendo con Jesús). Internamente la clave sigue siendo 'peque'; en pantalla se llama «Devo».
  // Campañas de Devo: llevan DEVO en el nombre (ej. CHILE_DEVO_VD1_CMP B1); las viejas de Peque llevan PEQ.
  // Números y fan pages: columna «Producto» (Arte, Devo o Ambos; «Peque» viejo cuenta como Devo).
  // Ventas de Devo: las de las hojas que en la pestaña Productos tienen un producto con «Devo» (o el viejo Peque / niños).
  // Gastos: columna J de Gastos = Arte, Devo (o Peque) o Compartido (vacío = Arte). Lo compartido se reparte con el % de Config.
  // Productos: 'arte' (ArteTerapia), 'peque' (en pantalla «Devo»: devocional para mujeres; antes Peque) y 'hilo' (figuras con hilo).
  // 'todos' es la vista «Global». Campañas: HILO en el nombre = Hilo; DEVO o PEQ (o la cuenta PEQUE) = Devo; lo demás = Arte.
  const PRODS = ['todos', 'arte', 'peque', 'hilo'];
  const PRODS_CR = ['arte', 'peque', 'hilo'];
  let producto = PRODS.includes(LS.get('idealab_producto')) ? LS.get('idealab_producto') : 'todos';
  let productoCr = ['todos', ...PRODS_CR].includes(LS.get('idealab_producto_cr')) ? LS.get('idealab_producto_cr') : 'arte'; // en Creativos, «todos» = Global
  let vistaProd = 'inicio';
  // Fan pages y Números no se filtran por producto: cada número y página ya trae su campo «Producto»
  const VISTAS_PROD = ['resumen', 'campanas', 'graficas', 'dia', 'contabilidad'];
  const efectivo = () => (vistaProd === 'creativos' ? productoCr : VISTAS_PROD.includes(vistaProd) ? producto : 'todos');
  // Devo = solo lo que dice DEVO. Lo viejo de Peque (PEQ/PEQUE, la cuenta PEQUE, «Devocional niños») ya no es Devo:
  // queda como 'viejo', que solo suma en «Global» (no aparece en las pestañas Arte, Devo ni Hilo).
  const esPeqTxt = (s) => /(^|[^A-Z0-9])DEVO([^A-Z]|$)/i.test(String(s || ''));
  const esPeqViejoTxt = (s) => /(^|[^A-Z0-9])PEQ(UE)?([^A-Z]|$)/i.test(String(s || ''));
  const esNinosProd = (s) => /peq|creciendo|niñ|nin[oa]s|infantil/i.test(String(s || ''));
  const esHiloTxt = (s) => /(^|[^A-Z0-9])HILO([^A-Z]|$)/i.test(String(s || ''));
  const esPeqProd = (s) => /peq|devo|mujer|creciendo|niñ|nin[oa]s|infantil/i.test(String(s || ''));
  const esHiloProd = (s) => /hilo/i.test(String(s || ''));
  const prodDeProd = (s) => (esHiloProd(s) ? 'hilo' : esNinosProd(s) ? 'viejo' : /devo|mujer/i.test(String(s || '')) ? 'peque' : 'arte');
  const esPeqNum = (cod) => /^P\d+$/i.test(String(cod || '').trim());
  // Producto elegido a mano (columna «Producto» de Numeros y de Fan_pages): Arte, Devo, Hilo o Ambos (= todos los productos)
  const leerProd = (s) => { const t = String(s || '').trim().toLowerCase(); if (!t) return ''; if (/ambos|todos|\/|juntos|los dos|global/.test(t)) return 'ambos'; if (/^hilo/.test(t)) return 'hilo'; if (/^pe|^devo|mujer|creciendo|niñ|infantil/.test(t)) return 'peque'; if (/^ar/.test(t)) return 'arte'; return ''; };
  const prodNum = (n) => leerProd(n && n.producto) || (esPeqNum(n && n.codigo) ? 'peque' : 'arte');
  const vaEn = (prod, p) => p === 'todos' || prod === 'ambos' || prod === p;
  const NOMBRE_PROD = { arte: 'Arte', peque: 'Devo', hilo: 'Hilo', ambos: 'Todos (Arte, Devo e Hilo)' };
  const NOM = { arte: 'Arte', peque: 'Devo', hilo: 'Hilo' };
  // Gastos: columna J = Arte, Devo, Hilo o varios juntos («Arte+Devo», «Arte+Devo+Hilo»): se reparte en partes iguales.
  // «Compartido» (viejo) = Arte y Devo con el % de Config. Vacío = Arte.
  const repartoGasto = (g) => {
    const t = String(g.producto || '').trim().toLowerCase();
    if (t.startsWith('co')) { const k = pctCompartidoPeque(); return { arte: 100 - k, viejo: k }; } // «Compartido» viejo = Arte y Peque
    const l = [];
    if (/arte|^ar/.test(t)) l.push('arte');
    if (/devo|mujer/.test(t)) l.push('peque');
    else if (/pe(q|que)/.test(t)) l.push('viejo');
    if (/hilo/.test(t)) l.push('hilo');
    if (/todos|global/.test(t)) l.splice(0, l.length, 'arte', 'peque', 'hilo');
    if (!l.length) l.push('arte');
    const o = {}; l.forEach((x) => { o[x] = 100 / l.length; }); return o;
  };
  const nombreReparto = (g) => Object.keys(repartoGasto(g)).map((x) => NOM[x] || 'Peque (anterior)').join(' + ');
  const crudo = {};
  // Cuenta publicitaria PEQUE: lo que venga de ella sin HILO en el nombre cuenta como Devo
  const CUENTA_PEQUE = '985534177360479';
  const esCtaPeq = (r) => {
    if (!r) return false;
    if (String(r.cuenta_id || '') === CUENTA_PEQUE) return true;
    const c = ((crudo.meta_campanas && crudo.meta_campanas.data) || []).find((x) => x.campana_id === r.campana_id);
    return !!(c && String(c.cuenta_id || '') === CUENTA_PEQUE);
  };
  const prodNombre = (r, txt) => (esHiloTxt(txt) ? 'hilo' : esPeqTxt(txt) ? 'peque' : esCtaPeq(r) || esPeqViejoTxt(txt) ? 'viejo' : 'arte');
  // Fecha de inicio de cada producto: antes de ese día una fila no puede ser de ese producto (Devo y Hilo arrancaron en
  // diciembre de 2026; la primera pauta de Devo es del 3 y la de Hilo del 9). Así un nombre con DEVO o HILO no se mete en meses pasados.
  const INICIO_PROD = { peque: '2026-12-01', hilo: '2026-12-01' };
  // Meta_diario guarda el nombre que tenía cada campaña ese día: con él, renombrar una campaña no cambia el producto de los
  // días que ya pasaron. Los días que no están en Meta_diario (hoy, o un día que aún no se copió) usan el nombre actual.
  let nomDia = {}, nomDiaDe = null;
  const nombreDelDia = (id, f) => {
    const md = crudo.meta_diario && crudo.meta_diario.data;
    if (md !== nomDiaDe) { nomDiaDe = md; nomDia = {}; (md || []).forEach((x) => { if (x.campana_id && x.fecha && x.campana) nomDia[x.campana_id + '|' + x.fecha] = x.campana; }); }
    return nomDia[id + '|' + f];
  };
  const prodCamp = (r, txt) => {
    const f = String((r && r.fecha) || '').slice(0, 10);
    const n = f && r.campana_id ? nombreDelDia(String(r.campana_id), f) : '';
    const p = prodNombre(r, n || txt);
    return f && INICIO_PROD[p] && f < INICIO_PROD[p] ? (p === 'peque' ? 'viejo' : 'arte') : p;
  };
  // La misma clasificación para cualquier pantalla (Creativos → Histórico, etc.): por nombre de campaña Y por cuenta
  window.idealabProdCampana = (r) => prodCamp(r || {}, (r && r.campana) || '');
  // Producto de una venta: por el producto de su fila y, si no lo dice, por el nombre de su pestaña
  window.idealabProdVenta = (v) => { const a = prodDeProd(v.producto); return a !== 'arte' ? a : prodDeProd(v.hoja); };
  const pctCompartidoPeque = () => {
    const C = crudo.config ? crudo.config.data : [];
    const f = (C || []).find((c) => c.tipo === 'porcentaje' && /compartid/i.test(c.parametro));
    const v = f && Number.isFinite(f.valor) ? f.valor : 50;
    return Math.min(100, Math.max(0, v));
  };
  const paginasDe = () => {
    const S = { arte: new Set(), peque: new Set(), hilo: new Set(), viejo: new Set() };
    const camp = {}; ((crudo.meta_campanas && crudo.meta_campanas.data) || []).forEach((c) => { camp[c.campana_id] = c.campana; });
    ((crudo.meta_creativos && crudo.meta_creativos.data) || []).forEach((a) => { if (!a.page_id) return; S[prodCamp(a, a.campana || camp[a.campana_id])].add(a.page_id); });
    ((crudo.numeros && crudo.numeros.data) || []).forEach((n) => { if (!n.fan_page) return; const pr = prodNum(n), k = String(n.fan_page).trim().toLowerCase(); PRODS_CR.forEach((x) => { if (vaEn(pr, x)) S[x].add(k); }); });
    return S;
  };
  // El devocional viejo (Peque · niños) es de meses pasados: desde el 1 de diciembre de 2026 no cuenta en ninguna parte,
  // ni en Global. Antes de esa fecha sigue sumando en Global, como estaba. Las filas no se borran de ninguna hoja.
  const FIN_VIEJO = '2026-12-01';
  const FUENTES_VIEJO = ['meta_rango', 'meta_hoy', 'meta_diario', 'meta_vivo', 'ventas'];
  const quitarViejoReciente = (id, data) => {
    if (!FUENTES_VIEJO.includes(id)) return data;
    const camp = {}; ((crudo.meta_campanas && crudo.meta_campanas.data) || []).forEach((c) => { camp[c.campana_id] = c.campana; });
    const esViejo = (r) => { if (id !== 'ventas') return prodCamp(r, r.campana || camp[r.campana_id]) === 'viejo'; const a = prodDeProd(r.producto); return (a !== 'arte' ? a : prodDeProd(r.hoja)) === 'viejo'; };
    const reciente = (r) => id === 'meta_hoy' || String(r.fecha || r.rango_desde || '') >= FIN_VIEJO; // la pauta en vivo trae su fecha: noviembre sigue contando en noviembre
    return data.filter((r) => !(esViejo(r) && reciente(r)));
  };
  // Campañas ajenas al negocio: no cuentan en ninguna sección (gasto, campañas, fan pages ni contabilidad).
  // Decisión de David (26 dic 2026): «Hallacas Anthony» no tiene que ver con las ventas. En las hojas y en Meta no se borra nada.
  const CAMPANAS_EXCLUIDAS = [{ id: '120250674861570724', nombre: 'hallacas anthony' }];
  const esExcluida = (r) => !!r && CAMPANAS_EXCLUIDAS.some((x) => String(r.campana_id || '') === x.id || String(r.campana || '').trim().toLowerCase() === x.nombre);
  const filtrarFuente = (id, data0, p) => {
    if (!Array.isArray(data0)) return data0;
    const data = quitarViejoReciente(id, id.startsWith('meta_') ? data0.filter((r) => !esExcluida(r)) : data0);
    if (p === 'todos') return id === 'gastos' ? data.map((g) => { const r = repartoGasto(g), ks = Object.keys(r); return ks.length === 1 && ks[0] === 'arte' ? g : { ...g, concepto: g.concepto + ' · ' + nombreReparto(g) }; }) : data;
    const camp = {}; ((crudo.meta_campanas && crudo.meta_campanas.data) || []).forEach((c) => { camp[c.campana_id] = c.campana; });
    switch (id) {
      case 'meta_rango': case 'meta_hoy': case 'meta_diario': case 'meta_vivo': case 'meta_creativos':
        return data.filter((r) => prodCamp(r, r.campana || camp[r.campana_id]) === p);
      case 'meta_campanas': return data.filter((r) => prodCamp(r, r.campana) === p);
      case 'meta_conjuntos': return data.filter((r) => prodCamp(r, camp[r.campana_id] || r.conjunto) === p);
      case 'meta_wa': return data.filter((r) => (camp[r.campana_id] ? prodCamp(r, camp[r.campana_id]) : esPeqNum(r.whatsapp) ? 'peque' : 'arte') === p);
      case 'ventas': return data.filter((v) => { const a = prodDeProd(v.producto); return (a !== 'arte' ? a : prodDeProd(v.hoja)) === p; });
      // Todos los países siempre (la moneda y el prefijo de un país son los mismos en cada producto); primero las filas del producto.
      case 'paises': return [...data.filter((x) => prodDeProd(x.producto) === p), ...data.filter((x) => prodDeProd(x.producto) !== p)];
      case 'numeros': return data.filter((n) => vaEn(prodNum(n), p));
      case 'meta_paginas': case 'fan_pages': {
        const S = paginasDe();
        // Si en Fan pages elegiste el producto de la página, manda eso
        const elegido = {}; ((crudo.fan_pages && crudo.fan_pages.data) || []).forEach((f) => { const pr = leerProd(f.producto); if (!pr) return; if (f.page_id) elegido['id:' + f.page_id] = pr; if (f.pagina) elegido['n:' + f.pagina.trim().toLowerCase()] = pr; });
        const prElegido = (x) => leerProd(x.producto) || elegido['id:' + x.page_id] || elegido['n:' + String(x.pagina || '').trim().toLowerCase()] || '';
        const en = (x, k) => S[k].has(String(x.page_id)) || S[k].has(String(x.pagina || '').trim().toLowerCase());
        const dePeq = (x) => en(x, 'peque') || esPeqProd(x.pagina) || esPeqProd(x.nota);
        const deHilo = (x) => en(x, 'hilo') || esHiloProd(x.pagina) || esHiloProd(x.nota);
        return data.filter((x) => { const pr = prElegido(x); if (pr) return vaEn(pr, p); return p === 'peque' ? dePeq(x) : p === 'hilo' ? deHilo(x) : en(x, 'arte') || (!dePeq(x) && !deHilo(x)); });
      }
      case 'gastos': {
        const out = [];
        data.forEach((g) => {
          const r = repartoGasto(g), ks = Object.keys(r), k = r[p];
          if (!k) return;
          if (ks.length === 1) out.push(g);
          else out.push({ ...g, valor: Math.round((g.valor * k) / 100), valor_completo: g.valor, compartido_pct: Math.round(k), concepto: g.concepto + ' (' + nombreReparto(g) + ': ' + Math.round(k) + ' %)' });
        });
        return out;
      }
      case 'facturas': case 'facturas_cont': return p === 'arte' ? data : []; // facturas viejas: son de Arte
      case 'cierres': case 'cierres_paises': return []; // los cierres guardados son de todos los productos juntos
      default: return data;
    }
  };
  const FILTRABLES = ['meta_rango', 'meta_hoy', 'meta_diario', 'meta_vivo', 'meta_creativos', 'meta_campanas', 'meta_conjuntos', 'meta_wa', 'ventas', 'paises', 'numeros', 'meta_paginas', 'fan_pages', 'gastos', 'facturas', 'facturas_cont', 'cierres', 'cierres_paises', 'config'];
  const fijar = (id, st) => {
    if (!FILTRABLES.includes(id)) { estado[id] = st; return; }
    if (!st || st.status !== 'ok') { delete crudo[id]; estado[id] = st; return; }
    crudo[id] = st; estado[id] = { ...st, data: filtrarFuente(id, st.data, efectivo()) };
  };
  const refiltrar = () => { Object.keys(crudo).forEach((id) => { estado[id] = { ...(estado[id] || {}), ...crudo[id], refreshing: !!(estado[id] && estado[id].refreshing), data: filtrarFuente(id, crudo[id].data, efectivo()) }; }); };
  const avisar = () => { clearTimeout(avisar.t); avisar.t = setTimeout(() => oyentes.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }), 10); };

  // ---- utilidades de lectura (mismas reglas que el dashboard)
  const leerFecha = (texto) => {
    const s = String(texto || '').trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    return null;
  };
  // Hora de la venta (0–23) tomada de la columna FECHA ("09/08/2026 20:25"); null si no trae hora
  const leerHora = (texto) => {
    const s = String(texto || '').trim();
    if (/T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) { const d = new Date(s); return Number.isNaN(d.getTime()) ? null : Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', hour12: false }).format(d)) % 24; }
    const m = s.match(/(\d{1,2}):(\d{2})/);
    if (!m) return null;
    let h = Number(m[1]);
    if (/p\.?\s?m/i.test(s) && h < 12) h += 12;
    if (/a\.?\s?m/i.test(s) && h === 12) h = 0;
    return h >= 0 && h < 24 ? h : null;
  };
  // Minuto del día (0–1439) de la venta, para comparar «ayer a esta misma hora»
  const leerMinuto = (texto) => {
    const h = leerHora(texto); if (h === null) return null;
    const s = String(texto || '').trim();
    if (/T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) return h * 60 + new Date(s).getUTCMinutes();
    const m = s.match(/\d{1,2}:(\d{2})/); return m ? h * 60 + Number(m[1]) : null;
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

  // ---- llamadas al servidor
  const pedir = async (q) => {
    const { url, clave, usuario } = cfg();
    if (!url || !clave) throw new Error('sin_login');
    const r = await fetch(url + '?' + new URLSearchParams({ ...q, clave, ...(usuario ? { usuario } : {}) }).toString(), { redirect: 'follow' });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'Error del servidor');
    return j;
  };
  const enviar = async (body) => {
    const { url, clave, usuario } = cfg();
    const r = await fetch(url, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, clave, ...(usuario ? { usuario } : {}) }) });
    const j = await r.json();
    if (!j.ok) { const e = new Error(j.error || 'Error del servidor'); e.code = 'tool_error'; throw e; }
    return j;
  };
  window.idealabEnviar = enviar;
  window.idealabPedir = pedir;

  // ---- convertir la respuesta del servidor en las fuentes del dashboard
  const filasMeta = (filas) => ({ columns: [], rows: filas.map((r) => ({ ...r, moneda: r.moneda || 'COP', estado: r.estado || '' })) });
  // Nombres actuales de las cuentas publicitarias (el servidor aún puede mandar los viejos)
  const NOMBRE_CUENTA = { Vzla: 'ARTE', COLOMBIA: 'PEQUE', '833750669763474': 'ARTE', '985534177360479': 'PEQUE' };
  const renombrarCuentas = (o) => {
    if (Array.isArray(o)) { o.forEach(renombrarCuentas); return; }
    if (!o || typeof o !== 'object') return;
    if (typeof o.cuenta === 'string') o.cuenta = NOMBRE_CUENTA[String(o.cuenta_id || '')] || NOMBRE_CUENTA[o.cuenta] || o.cuenta;
    if (Array.isArray(o.cuentas)) o.cuentas = o.cuentas.map((c) => (typeof c === 'string' ? (NOMBRE_CUENTA[c] || c) : c));
    Object.keys(o).forEach((k) => { const x = o[k]; if (x && typeof x === 'object') renombrarCuentas(x); });
  };
  const cargarTodo = (j) => {
    const errs = window.idealabErroresCarga = [];
    try { if (j && j.meta) renombrarCuentas(j.meta); } catch (e) { errs.push('Nombres de las cuentas de Meta: ' + (e.message || e)); }
    Object.entries(HOJAS).forEach(([id, h]) => {
      if (!loaders[id]) return;
      try { const out = loaders[id].fn({ answer: { values: j.hojas[h] || [] } }); fijar(id, { status: 'ok', data: out.rows || out, columns: out.columns || [] }); }
      catch (e) { fijar(id, { status: 'error', data: [], message: String(e.message || e) }); errs.push('Pestaña ' + h + ': ' + (e.message || e)); }
    });
    const prods = estado.paises.status === 'ok' ? estado.paises.data : [];
    fijar('ventas', { status: 'ok', data: (j.ventas || []).map((v, i) => ({ hoja: v.hoja, fila: v.fila || i + 2, producto: v.producto, pais: v.pais, moneda: v.moneda, fecha: leerFecha(v.fecha), hora: leerHora(v.fecha), minuto: leerMinuto(v.fecha), valor_local: leerValor(v.valor), valor_dudoso: typeof v.valor === 'string' && /^\s*\d{1,3}(,\d{3})+\s*$/.test(v.valor) ? v.valor.trim() : '', ad_id: String(v.ad_id || '').length >= 10 ? String(v.ad_id) : '', sobrante: /^\s*sobrante\s*$/i.test(String(v.nombre || '')) })) });
    fijar('meta_rango', { status: 'ok', data: filasMeta(j.meta.rango).rows });
    fijar('meta_hoy', { status: 'ok', data: filasMeta(j.meta.hoy).rows });
    if (!crudo.meta_vivo) fijar('meta_vivo', { status: 'ok', data: [] });
    fijar('meta_campanas', { status: 'ok', data: j.meta.campanas.map((c) => ({ campana_id: c.id, campana: c.name, cuenta: c.cuenta, cuenta_id: c.cuenta_id, estado: c.effective_status, presupuesto: c.daily_budget ? Number(c.daily_budget) : null })) });
    fijar('meta_conjuntos', { status: 'ok', data: j.meta.conjuntos.map((c) => ({ conjunto_id: c.id, conjunto: c.name, campana_id: c.campaign_id, cuenta: c.cuenta, estado: c.effective_status, presupuesto: c.daily_budget ? Number(c.daily_budget) : null, whatsapp: String(c.whatsapp || '') })) });
    fijar('meta_wa', { status: 'ok', data: (j.meta.anuncios_wa || []).map((a) => ({ ad_id: String(a.id), conjunto_id: String(a.conjunto_id || ''), campana_id: String(a.campana_id || ''), page_id: String(a.page_id || ''), whatsapp: String(a.whatsapp || ''), fuente: String(a.fuente || '') })) });
    window.idealabWaDiag = j.meta.wa_diag || null;
    fijar('meta_creativos', { status: 'ok', data: j.meta.activos.map((a) => { const sid = String((a.creative && a.creative.effective_object_story_id) || ''); return { ad_id: a.id, anuncio: a.name, conjunto_id: String(a.adset_id || ''), campana_id: a.campaign ? a.campaign.id : '', campana: a.campaign ? a.campaign.name : '', cuenta: a.cuenta, cuenta_id: a.cuenta_id, estado: a.effective_status, page_id: sid.includes('_') ? sid.split('_')[0] : '' }; }) });
    cargarFacturas(j);
    fijar('meta_paginas', { status: 'ok', data: j.meta.paginas.map((p) => ({ page_id: p.page_id, pagina: p.pagina, usada_en: (p.cuentas || []).join(', '), pauta: (p.cuentas || []).length ? 'Sí' : 'No', whatsapp: String(p.whatsapp || '') })) });
    calcular();
  };
  // ---- facturas por pagar (pestaña Facturas): del servidor si la manda, o pidiéndola aparte
  const buscarValues = (o, prof = 0) => { if (!o || typeof o !== 'object' || prof > 5) return null; if (Array.isArray(o.values) && (!o.values.length || Array.isArray(o.values[0]))) return o.values; for (const k of Object.keys(o)) { const r = buscarValues(o[k], prof + 1); if (r) return r; } return null; };
  const leerFacturas = (vals) => vals.slice(1).map((r, i) => ({ fila: i + 2, creada: leerFecha(r[0]) || String(r[0] || ''), concepto: String(r[1] || '').trim(), valor: leerValor(r[2]), pagar_a: String(r[3] || '').trim(), estado: /pagad/i.test(String(r[4] || '')) ? 'Pagado' : 'Pendiente', fecha_pago: leerFecha(r[5]) || String(r[5] || ''), pagado_por: String(r[6] || '').trim(), nota: String(r[7] || '') })).filter((r) => r.concepto || r.valor);
  const cargarFacturas = async (j) => {
    const directo = j && j.hojas && (j.hojas.facturas || j.hojas.Facturas);
    // Para el cierre: facturas pendientes (las pagadas ya pasaron a Gastos)
    const paraCierre = (fs) => fijar('facturas_cont', { status: 'ok', data: fs.filter((f) => f.estado !== 'Pagado' && f.valor > 0) });
    if (Array.isArray(directo)) { const fs = leerFacturas(directo); fijar('facturas', { status: 'ok', data: fs }); paraCierre(fs); return; }
    if (!estado.facturas_cont || estado.facturas_cont.status !== 'ok') paraCierre([]);
    if (!estado.facturas || estado.facturas.status !== 'ok') fijar('facturas', { status: 'loading', data: [] });
    const intentos = [() => enviar({ accion: 'facturas' }), () => enviar({ accion: 'hoja', tool: 'get_values', input: { range: 'Facturas!A1:I1000' } })];
    for (const intento of intentos) {
      try { const r = await intento(); const vals = buscarValues(r); if (vals) { const fs = leerFacturas(vals); fijar('facturas', { status: 'ok', data: fs }); paraCierre(fs); calcular(); return; } } catch (e) {}
    }
    fijar('facturas', { status: 'error', data: [], message: 'sin_servidor' }); avisar();
  };

  // ---- creativos (pestaña Creativos, por el servidor)
  const leerCreativos = (vals, pvals) => {
    const porCod = {};
    (pvals || []).slice(1).forEach((r) => { const cod = String(r[1] || '').trim().toUpperCase(); if (!cod || !r[2] || !leerFecha(r[3])) return; (porCod[cod] = porCod[cod] || []).push({ id: String(r[0] || ''), pais: String(r[2] || '').trim(), inicio: leerFecha(r[3]), escala: leerFecha(r[4]) || '', fin: leerFecha(r[5]) || '', nota: String(r[7] || ''), actualizado: String(r[8] || ''), por: String(r[9] || ''), bitacora: String(r[10] || '').split('\n').map((x) => x.trim()).filter(Boolean) }); });
    return vals.slice(1).map((r, i) => ({ fila: i + 2, codigo: String(r[0] || '').trim().toUpperCase(), tipo: /video/i.test(String(r[1] || '')) || /^VD/i.test(String(r[0] || '')) ? 'Video' : 'Imagen', original: String(r[2] || ''), enlace: String(r[3] || ''), id: String(r[4] || '').trim(), subido: leerFecha(r[5]) || String(r[5] || ''), por: String(r[6] || ''), estadoHoja: String(r[7] || '').trim() || 'Sin publicar', ...(() => { const t = String(r[11] || ''), m = t.match(/^\s*Enfoque:\s*([^·\n]*?)\s*(?:·\s*|\n|$)/i); return m ? { enfoque: m[1].trim(), nota: t.slice(m[0].length).trim() } : { enfoque: '', nota: t }; })() })).filter((r) => r.codigo).map((c) => ({ ...c, paises: porCod[c.codigo] || [] }));
  };
  const aplicarCreativos = (r) => { const vals = r && Array.isArray(r.values) ? r.values : null; if (!vals) throw new Error('sin_servidor'); window.idealabCrMeta = { consecutivos: r.consecutivos || null, lista_paises: r.lista_paises || [] }; const rend = r.rendimiento && Array.isArray(r.rendimiento.creativos) ? r.rendimiento : null; window.idealabCrRend = rend; const porCod = {}; (rend ? rend.creativos : []).forEach((x) => { porCod[x.codigo] = x; }); fijar('creativos', { status: 'ok', data: leerCreativos(vals, r.paises).map((c) => ({ ...c, rendimiento: porCod[c.codigo] || null })) }); avisar(); };
  // Creativos: Arte y Peque tienen cada uno su propia pestaña en la hoja, su carpeta en Drive y su conteo (IMG1, VD1…)
  let servidorPeque = LS.get('idealab_srv_devo') === '1';
  // La pestaña Devo pide al servidor los creativos de «devo» (pestaña Creativos_Devo, carpeta «IdeaLab · Creativos Devo»).
  // Los de Peque quedan guardados en Creativos_Peque y su carpeta, pero ya no se muestran.
  const crServ = (p) => (p === 'peque' ? 'devo' : p); // arte, devo o hilo en el servidor
  const claveCr = (p) => (p === 'arte' ? 'creativos' : 'creativos_' + crServ(p));
  const cargarCreativos = async () => {
    const pr = productoCr;
    if (!estado.creativos || estado.creativos.status !== 'ok' || estado.creativos.producto !== pr) fijar('creativos', { status: 'loading', data: [], producto: pr }); avisar();
    try {
      // Global: las tres bibliotecas juntas, cada creativo marcado con su producto (solo para ver; no se sube ni se edita aquí)
      if (pr === 'todos') {
        const rs = await Promise.all(PRODS_CR.map((p) => enviar({ accion: 'creativos_leer', producto: crServ(p) }).then((r) => ({ p, r })).catch(() => ({ p, r: null }))));
        if (pr !== productoCr) return;
        const data = [];
        rs.forEach(({ p, r }) => {
          if (!r || !Array.isArray(r.values) || (p !== 'arte' && r.producto !== crServ(p))) return;
          const porCod = {}; ((r.rendimiento && r.rendimiento.creativos) || []).forEach((x) => { porCod[x.codigo] = x; });
          leerCreativos(r.values, r.paises).forEach((c) => data.push({ ...c, producto: p, rendimiento: porCod[c.codigo] || null }));
        });
        window.idealabCrMeta = { consecutivos: null, lista_paises: [] }; window.idealabCrRend = null;
        fijar('creativos', { status: 'ok', data, producto: 'todos' }); avisar(); return;
      }
      const r = await enviar({ accion: 'creativos_leer', producto: crServ(pr) });
      if (pr !== 'arte') { if (r.producto !== crServ(pr)) { servidorPeque = false; LS.del('idealab_srv_devo'); throw new Error('sin_servidor_peque'); } servidorPeque = true; LS.set('idealab_srv_devo', '1'); }
      if (pr !== productoCr) return; // cambió de pestaña mientras cargaba
      aplicarCreativos(r); estado.creativos.producto = pr; cacheGuardar(claveCr(pr), { values: r.values, paises: r.paises, consecutivos: r.consecutivos, lista_paises: r.lista_paises, rendimiento: r.rendimiento }); if (rolActual() === 'creativos') marcarFresco(); if (rolActual() === 'creativos') document.getElementById('ag-actualizado').textContent = 'Actualizado ' + new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { if (pr !== productoCr) return; fijar('creativos', { status: 'error', data: [], producto: pr, message: String(e.message) === 'sin_servidor_peque' ? 'sin_servidor_peque' : /desconocid|unknown|no v[aá]lid|sin_servidor|Clave/i.test(String(e.message)) || e instanceof SyntaxError ? 'sin_servidor' : String(e.message || e) }); }
    avisar();
  };
  const enviarCr = (b) => {
    if (productoCr === 'todos') return Promise.reject(new Error('En «Global» solo se consulta: elige Arte, Devo o Hilo para subir o editar.'));
    if (productoCr !== 'arte' && !servidorPeque) return Promise.reject(new Error('Primero hay que publicar en Apps Script el servidor nuevo (Código.gs) para guardar los creativos de Devo e Hilo aparte.'));
    return enviar({ ...b, producto: crServ(productoCr) });
  };
  window.idealabCreativos = { recargar: cargarCreativos, enviar: enviarCr, producto: () => productoCr };

  // ---- Cambiar de producto (pestañas Ambos / Arte / Peque)
  const pintarProducto = () => {
    const ef = efectivo();
    document.documentElement.dataset.prod = ef;
    document.documentElement.dataset.prodVista = vistaProd;
    document.querySelectorAll('#prod-tabs [data-p]').forEach((b) => {
      const p = b.dataset.p, sel = vistaProd === 'creativos' ? productoCr : producto;
      b.setAttribute('aria-selected', String(p === sel));
      b.hidden = false;
      if (p === 'todos') b.lastChild.textContent = 'Global';
    });
    const np = document.getElementById('n-prod'); if (np && vistaProd === 'numeros' && !np.dataset.editando && ef !== 'todos') np.value = NOM[ef] || 'Arte';
    if (vistaProd === 'contabilidad' && window.idealabGastoProd) window.idealabGastoProd(ef);
    const bar = document.getElementById('prod-tabs'); if (bar) bar.hidden = !(VISTAS_PROD.includes(vistaProd) || vistaProd === 'creativos');
  };
  const cambiarCreativos = async () => {
    const c = await cacheLeer(claveCr(productoCr));
    if (c && c.v) { try { aplicarCreativos(c.v); estado.creativos.producto = productoCr; } catch (e) {} }
    else fijar('creativos', { status: 'loading', data: [], producto: productoCr });
    avisar(); cargarCreativos();
  };
  window.idealabProducto = {
    actual: () => producto, creativos: () => productoCr, efectivo,
    crudo: (id) => (crudo[id] ? crudo[id].data : null),
    pctCompartido: pctCompartidoPeque, leerProd, prodNum, NOMBRE_PROD, NOM, repartoGasto, nombreReparto,
    elegir: (p) => {
      if (vistaProd === 'creativos') { if (!['todos', ...PRODS_CR].includes(p) || p === productoCr) return; productoCr = p; LS.set('idealab_producto_cr', p); pintarProducto(); calcular(); cambiarCreativos(); return; }
      if (!PRODS.includes(p) || p === producto) return; producto = p; LS.set('idealab_producto', p); pintarProducto(); calcular();
    },
    vista: (v) => { const antes = efectivo(); vistaProd = v; pintarProducto(); if (efectivo() !== antes) calcular(); if (v === 'creativos' && estado.creativos && estado.creativos.status !== 'loading' && (estado.creativos.producto || 'arte') !== productoCr) cambiarCreativos(); },
  };
  window.addEventListener('DOMContentLoaded', () => {
    const bar = document.getElementById('prod-tabs');
    if (bar) bar.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) window.idealabProducto.elegir(b.dataset.p); });
    pintarProducto();
  });

  // ---- Copia local de los datos (IndexedDB): la app abre al instante con lo último que trajo; «Actualizar» trae lo nuevo
  const CACHE_DB = 'idealab-datos', CACHE_ST = 'copias';
  const abrirDB = () => new Promise((ok, mal) => { try { const rq = indexedDB.open(CACHE_DB, 1); rq.onupgradeneeded = () => rq.result.createObjectStore(CACHE_ST); rq.onsuccess = () => ok(rq.result); rq.onerror = () => mal(rq.error); } catch (e) { mal(e); } });
  const claveCache = (k) => k + '|' + (cfg().usuario || 'socios');
  const cacheGuardar = async (k, v) => { try { const db = await abrirDB(); await new Promise((ok) => { const tx = db.transaction(CACHE_ST, 'readwrite'); tx.objectStore(CACHE_ST).put({ v, t: Date.now() }, claveCache(k)); tx.oncomplete = ok; tx.onerror = ok; tx.onabort = ok; }); db.close(); } catch (e) {} };
  const cacheLeer = async (k) => { try { const db = await abrirDB(); const r = await new Promise((ok) => { const tx = db.transaction(CACHE_ST, 'readonly'); const rq = tx.objectStore(CACHE_ST).get(claveCache(k)); rq.onsuccess = () => ok(rq.result || null); rq.onerror = () => ok(null); }); db.close(); return r; } catch (e) { return null; } };
  const cacheBorrar = () => new Promise((ok) => { try { const rq = indexedDB.deleteDatabase(CACHE_DB); rq.onsuccess = rq.onerror = rq.onblocked = () => ok(); } catch (e) { ok(); } });
  window.idealabCacheBorrar = cacheBorrar;
  const horaTxt = (t) => { const d = new Date(t), hoyB = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date()), dB = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(d); const h = d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' }); return dB === hoyB ? 'hoy ' + h : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'America/Bogota' }) + ' ' + h; };
  const marcarCopia = (t) => {
    const hoyB = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date()), dB = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(t));
    const el = document.getElementById('ag-actualizado'); if (el) el.textContent = 'Datos guardados de ' + horaTxt(t);
    document.body.dataset.copia = 'datos de ' + horaTxt(t);
    ['actualizar', 'actualizar2'].forEach((id) => { const b = document.getElementById(id); if (b) { b.classList.add('ag-viejo'); b.classList.toggle('ag-muy-viejo', dB !== hoyB); b.title = 'Estás viendo los datos guardados de ' + horaTxt(t) + '. Toca para traer lo último.'; } });
  };
  const marcarFresco = () => { delete document.body.dataset.copia; ['actualizar', 'actualizar2'].forEach((id) => { const b = document.getElementById(id); if (b) { b.classList.remove('ag-viejo', 'ag-muy-viejo'); b.title = 'Traer los datos más recientes'; } }); };
  const iniciarDesdeCopia = async () => {
    const c = await cacheLeer('datos');
    if (!c || !c.v || !c.v.j) return false;
    try {
      const pr = c.v.rango || '|';
      // La copia guardada solo se muestra si es del mismo periodo que se va a ver (la app abre en «Hoy»):
      // una copia de otro día mostraría datos viejos con la fecha cambiada.
      if (pr !== (params.desde || '') + '|' + (params.hasta || '')) return false;
      ultimoRango = pr;
      cargarTodo(c.v.j);
      try { mostrarAvisosDatos(c.v.j); } catch (e) {}
      const cr = await cacheLeer(claveCr(productoCr)); if (cr && cr.v) { aplicarCreativos(cr.v); estado.creativos.producto = productoCr; } else cargarCreativos();
      marcarCopia(c.t);
      return true;
    } catch (e) { console.error('copia local', e); return false; }
  };
  // Abre al instante con la copia guardada, pero SIEMPRE trae enseguida los datos nuevos (así los dos socios ven lo mismo)
  const iniciar = async () => { await iniciarDesdeCopia(); cargar(); };
  const iniciarCreativos = async () => { const cr = await cacheLeer(claveCr(productoCr)); if (cr && cr.v) { aplicarCreativos(cr.v); estado.creativos.producto = productoCr; marcarCopia(cr.t); } else cargarCreativos(); };

  const calcular = () => {
    refiltrar();
    let pendientes = Object.keys(calcs);
    for (let vuelta = 0; vuelta < 10 && pendientes.length; vuelta++) {
      pendientes = pendientes.filter((id) => {
        const c = calcs[id];
        if (!c.inputs.every((i) => estado[i] && estado[i].status === 'ok')) {
          if (c.inputs.some((i) => estado[i] && estado[i].status === 'error')) { fijar(id, { status: 'error', data: [], message: 'Una de sus fuentes no cargó' }); return false; }
          return true;
        }
        try { fijar(id, { status: 'ok', data: c.fn(...c.inputs.map((i) => estado[i].data)) }); }
        catch (e) { console.error(id, e); fijar(id, { status: 'error', data: [], message: String(e.message || e) }); }
        return false;
      });
    }
    avisar();
  };
  const ponerCargando = (ids) => { ids.forEach((id) => { estado[id] = { ...(estado[id] || { data: [] }), status: estado[id] && estado[id].status === 'ok' ? 'ok' : 'loading', refreshing: true }; }); avisar(); };

  // Aviso visible cuando los datos no están completos: así nadie decide con números a medias
  const mostrarAvisosDatos = (j) => {
    window.idealabUltimosDatos = j || null;
    const el = document.getElementById('aviso-datos'); if (!el) return;
    const msgs = [];
    if (j && j.incompleto && j.incompleto.length) msgs.push('Meta no respondió para ' + j.incompleto.join(', ') + ': la pauta de esa cuenta no está sumada. Toca «Actualizar datos» en un momento.');
    (j && j.avisos || []).filter((a) => !/sin permiso|\(#200\)|NOT grant/i.test(a) && !(j.incompleto || []).some((c) => a.indexOf(c) === 0)).forEach((a) => msgs.push(a));
    // Días cerrados que faltan en Meta_diario (sin ellos, el día a día y los creativos salen en cero)
    try {
      const fechas = new Set(((j && j.hojas && j.hojas.meta_diario) || []).slice(1).map((r) => String(r[0] || '').slice(0, 10)).filter(Boolean));
      if (fechas.size) {
        const hoy = (j && j.hoy) || HOY_APP(), faltan = [];
        for (let k = 1; k <= 10; k++) { const d = new Date(Date.parse(hoy + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10); if (!fechas.has(d)) faltan.push(d); }
        if (faltan.length) msgs.push('Faltan los datos cerrados de Meta del ' + faltan.reverse().map((d) => Number(d.slice(8, 10)) + '/' + Number(d.slice(5, 7))).join(', ') + ' en Meta_diario: el día a día y el rendimiento de creativos no los cuentan todavía (el servidor los completa solo).');
      }
    } catch (e) {}
    // Producto de cada campaña: avisa si un nombre nuevo la pasó a otro producto, o si hay pauta reciente del devocional viejo
    try {
      const md = ((j && j.hojas && j.hojas.meta_diario) || []).slice(1);
      const actual = {}; ((j && j.meta && j.meta.campanas) || []).forEach((c) => { actual[String(c.id)] = c; });
      const antes = {}; let viejoG = 0; const viejoC = new Set();
      md.forEach((r) => {
        const f = leerFecha(r[0]), id = String(r[3] || ''); if (!f || !id) return;
        const x = { fecha: f, cuenta_id: String(r[1] || ''), campana_id: id };
        const p = prodNombre(x, String(r[4] || ''));
        if (f >= '2026-12-01') { (antes[id] = antes[id] || new Set()).add(p); const g = typeof r[9] === 'number' ? r[9] : leerValor(r[9]) || 0; if (p === 'viejo' && g > 0) { viejoG += g; viejoC.add(String(r[4] || '')); } }
      });
      Object.keys(antes).forEach((id) => {
        const c = actual[id]; if (!c) return;
        const ahora = prodNombre({ cuenta_id: c.cuenta_id, campana_id: id }, c.name);
        const otros = [...antes[id]].filter((p) => p !== ahora);
        if (otros.length) msgs.push('La campaña «' + c.name + '» cambió de producto al renombrarla (antes ' + otros.map((p) => NOM[p] || 'devocional viejo').join(', ') + ', ahora ' + (NOM[ahora] || 'devocional viejo') + '): los días ya guardados siguen en el producto de su nombre de ese día. Si fue un error de nombre, déjale el nombre anterior.');
      });
      if (viejoG > 0) msgs.push('Hay ' + Math.round(viejoG).toLocaleString('es-CO') + ' COP de pauta desde el 1 de diciembre en campañas del devocional viejo (' + [...viejoC].slice(0, 4).join(', ') + '): no se cuenta en ningún producto. Si es de Devo, ponle DEVO al nombre de la campaña.');
    } catch (e) {}
    // Errores al leer las pestañas (antes se quedaban callados y el dato salía incompleto)
    (window.idealabErroresCarga || []).forEach((m) => msgs.push('No se pudo leer: ' + m));
    // Gastos con concepto o valor pero sin fecha o valor válidos: no se suman en ningún lado
    try {
      const malos = ((j && j.hojas && j.hojas.gastos) || []).slice(1).map((r, i) => ({ r, fila: i + 2 })).filter(({ r }) => (String(r[1] || '').trim() || String(r[3] || '').trim()) && (!leerFecha(r[0]) || !(leerValor(r[3]) > 0)));
      if (malos.length) msgs.push(malos.length + ' gasto(s) en la pestaña Gastos sin fecha o valor válidos no se están sumando (filas ' + malos.slice(0, 8).map((x) => x.fila).join(', ') + (malos.length > 8 ? '…' : '') + ')');
    } catch (e) {}
    // Cuadre diario del servidor (Meta contra Meta_diario, zona horaria de las cuentas); lo de ventas ya sale arriba en vivo
    try {
      const cu = j && j.cuadre;
      if (cu && !cu.ok) (cu.problemas || []).filter((p) => !/^Filas de ventas|posible\(s\) venta/.test(p)).forEach((p) => msgs.push('Cuadre del ' + cu.dia + ': ' + p));
    } catch (e) {}
    window.idealabAvisosDatos = msgs; // uno por uno, para la barra de avisos y «Calidad de los datos»
    el.hidden = !msgs.length;
    el.textContent = msgs.length ? '⚠ ' + msgs.join(' · ') : '';
    try { document.dispatchEvent(new Event('idealab-datos')); } catch (e) {}
  };
  const HOY_APP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());

  // ---- Pauta en vivo del periodo de cierre anterior y del actual (día por día, directo de Meta)
  // Meta ajusta el gasto de cada día después de que termina (unos pesos más por anuncio). Meta_diario guarda el número
  // del momento en que se copió, así que se queda un poco corto. Para que Contabilidad dé lo mismo que el Resumen y que
  // la factura de Meta, los días de la quincena anterior y de la actual se piden otra vez a Meta y reemplazan a Meta_diario.
  let vivoPidiendo = false;
  const cargarVivo = async () => {
    if (vivoPidiendo) return;
    const hoy = HOY_APP();
    const ayer = new Date(Date.parse(hoy + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
    const [y, m, d] = hoy.split('-').map(Number);
    // Cierre mensual (desde dic 2026): hasta el día 15 se pide también el mes anterior completo (el 1 de enero, todo diciembre);
    // desde el 16 basta el mes en curso. Así el cierre del mes queda con el gasto exacto de Meta.
    // Los meses anteriores a dic 2026 (cierres por quincena) no se vuelven a pedir más atrás que antes, para no mover sus cifras.
    let desde = d >= 16 ? hoy.slice(0, 8) + '01' : new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
    if (desde.slice(0, 7) < (window.IDEALAB_MENSUAL_DESDE || '2026-12')) desde = d >= 16 ? hoy.slice(0, 8) + '01' : new Date(Date.UTC(y, m - 2, 16)).toISOString().slice(0, 10);
    if (desde > ayer) { window.idealabVivoListo = true; window.idealabVivoOk = true; return; }
    vivoPidiendo = true;
    try {
      const j = await pedir({ accion: 'meta_dia', desde, hasta: ayer });
      const filas = (j.filas || []).map((r) => ({ ...r }));
      try { renombrarCuentas(filas); } catch (e) { (window.idealabErroresCarga = window.idealabErroresCarga || []).push('Nombres de las cuentas (pauta en vivo): ' + (e.message || e)); }
      window.idealabVivoRango = { desde, hasta: ayer }; window.idealabVivoListo = true; window.idealabVivoOk = true;
      fijar('meta_vivo', { status: 'ok', data: filasMeta(filas).rows.filter((r) => r.moneda === 'COP' && r.fecha) });
      calcular();
    } catch (e) { window.idealabVivoListo = true; window.idealabVivoOk = false; (window.idealabAvisosDatos = window.idealabAvisosDatos || []).push('No se pudo traer la pauta en vivo de Meta (' + (e.message || e) + '): se usa la guardada, que puede quedar unos pesos corta. Toca «Actualizar datos».'); calcular(); console.warn('pauta en vivo', e); const el = document.getElementById('aviso-datos'); if (el) { el.hidden = false; el.textContent = (el.textContent ? el.textContent + ' · ' : '⚠ ') + 'No se pudo traer la pauta en vivo de Meta (' + (e.message || e) + '): Contabilidad usa Meta_diario, que puede quedar unos pesos corto. Toca «Actualizar datos».'; } }
    vivoPidiendo = false;
  };

  let ultimoRango = null;
  const cargar = async () => {
    const p = params;
    document.body.classList.add('cargando');
    ponerCargando(Object.keys(estado));
    try {
      const j = await pedir({ accion: 'datos', desde: p.desde || '', hasta: p.hasta || '' });
      ultimoRango = (p.desde || '') + '|' + (p.hasta || '');
      window.idealabRangoActual = { desde: p.desde || HOY_APP(), hasta: p.hasta || HOY_APP() };
      cargarTodo(j);
      // Para la foto del cuadre: cuándo llegaron los datos y si llegaron completos
      window.idealabDatosFrescos = { en: Date.now(), completos: !(j.incompleto && j.incompleto.length) && !(window.idealabErroresCarga || []).length };
      cargarVivo();
      mostrarAvisosDatos(j);
      // Si Meta no respondió completo, no se guarda como copia buena (para no volver a abrir con datos a medias)
      if (!(j.incompleto && j.incompleto.length)) cacheGuardar('datos', { j, rango: ultimoRango }); marcarFresco();
      cargarCreativos();
      { const ea = document.getElementById('ag-actualizado'); ea.textContent = 'Actualizado ' + (j.generado ? new Date(j.generado) : new Date()).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + (j.sello ? ' · Datos #' + j.sello : '') + (j.compartido ? ' (los mismos datos para todos)' : ''); ea.title = j.sello ? 'Sello de los datos: si en la app de tu socio sale el mismo #' + j.sello + ', los dos están viendo exactamente los mismos números.' : ''; }
    } catch (e) {
      if (String(e.message) === 'sin_login' || /Clave incorrecta/.test(e.message)) { mostrarLogin(/Clave/.test(e.message) ? 'La clave no es correcta.' : ''); }
      else Object.keys(estado).forEach((id) => { if (estado[id].status !== 'ok') fijar(id, { status: 'error', data: [], message: String(e.message || e) }); });
      document.getElementById('ag-actualizado').textContent = 'No se pudo cargar: ' + e.message + (document.body.dataset.copia ? ' · viendo ' + document.body.dataset.copia : '');
      avisar();
    }
    document.body.classList.remove('cargando');
  };
  let pedidoRango = 0;
  const cargarRango = async () => {
    const p = params;
    const k = (p.desde || '') + '|' + (p.hasta || '');
    if (k === ultimoRango || !estado.meta_hoy) return;
    ultimoRango = k;
    window.idealabRangoActual = { desde: p.desde, hasta: p.hasta };
    const pedido = ++pedidoRango;
    ponerCargando(['meta_rango']);
    try {
      // Si el rango llega hasta hoy, el gasto de HOY se pide al mismo tiempo para Contabilidad: así el Resumen y el cierre
      // usan la misma foto de Meta (el gasto de hoy sube cada rato y si se piden en momentos distintos no cuadran).
      const hoyR = HOY_APP();
      const conHoy = p.desde && p.hasta && p.desde <= hoyR && p.hasta >= hoyR;
      const [j, jh] = await Promise.all([pedir({ accion: 'rango', desde: p.desde, hasta: p.hasta }), conHoy ? pedir({ accion: 'rango', desde: hoyR, hasta: hoyR }).catch(() => null) : null]);
      // Si mientras tanto se eligió otro rango, esta respuesta ya no sirve: no se muestra
      if (pedido !== pedidoRango) return;
      try { renombrarCuentas(j.filas); if (jh) renombrarCuentas(jh.filas); } catch (e) { console.warn('nombres de cuentas', e); }
      fijar('meta_rango', { status: 'ok', data: filasMeta(j.filas).rows });
      if (jh && Array.isArray(jh.filas)) fijar('meta_hoy', { status: 'ok', data: filasMeta(jh.filas).rows });
      calcular();
    }
    catch (e) { if (pedido !== pedidoRango) return; fijar('meta_rango', { status: 'error', data: [], message: String(e.message || e) }); calcular(); }
  };

  // ---- API "dash" que usa el dashboard
  window.dash = {
    loader: (id, o) => { loaders[id] = o; },
    calc: (id, o) => { calcs[id] = o; },
    data: (id) => { const s = estado[id] || { status: 'loading', data: [] }; return { status: s.status, data: s.data || [], rows: s.data || [], columns: s.columns || [], message: s.message, refreshing: !!s.refreshing, meta: [] }; },
    // Datos sin el filtro de producto (Creativos los separa por su cuenta: ART / DEVO / HILO en el nombre de la campaña)
    crudo: (id) => (crudo[id] && Array.isArray(crudo[id].data) ? crudo[id].data : []),
    onData: (fn) => { oyentes.push(fn); try { fn(); } catch (e) { console.error(e); } },
    params: () => ({ ...params }),
    setParams: (p) => { params = { ...params, ...p }; clearTimeout(window.dash._t); window.dash._t = setTimeout(cargarRango, 250); avisar(); },
    resetParams: () => { params = {}; avisar(); },
    // Cambia en memoria una fuente que se acaba de guardar en la hoja (sin volver a traer todo del servidor) y recalcula
    parchar: (id, fn) => { const s = crudo[id] || estado[id]; if (!s || s.status !== 'ok') return false; fijar(id, { ...s, data: fn(s.data.map((r) => ({ ...r }))) }); calcular(); return true; },
    refresh: (id) => { clearTimeout(window.dash._r); window.dash._r = setTimeout(rolActual() === 'creativos' || id === 'creativos' ? cargarCreativos : cargar, 150); },
    setLink: (n) => { try { history.replaceState(null, '', '#ver-' + n); } catch (e) {} },
    colors: ['#F5B800', '#2DD4BF', '#60A5FA', '#FB7185', '#A3E635', '#C084FC', '#F97316', '#E8EDF7'],
  };

  // ---- escrituras: el dashboard usa "Google Sheets"; aquí van al servidor
  window.claude = {
    use: async (nombre) => (nombre !== 'mcp' ? null : {
      esServidor: true, // el servidor entiende «antes» (comprobación previa de la fila)
      callTool: async (server, tool, input) => {
        if (server !== 'Google Sheets') { const e = new Error('No disponible en la app'); e.code = 'not_in_manifest'; throw e; }
        const { spreadsheetId, ...resto } = input || {};
        const r = await enviar({ accion: 'hoja', tool, input: resto });
        return { content: [], payload: r };
      },
    }),
  };

  // ---- inicio de sesión
  function mostrarLogin(msg) {
    const l = document.getElementById('ag-login');
    l.hidden = false;
    document.getElementById('lg-msg').textContent = msg || '';
  }
  window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('lg-entrar').addEventListener('click', async () => {
      const clave = document.getElementById('lg-clave').value, usuario = document.getElementById('lg-usuario').value.trim();
      if (!clave) { document.getElementById('lg-msg').textContent = 'Escribe la clave.'; return; }
      LS.set('idealab_clave', clave); if (usuario) LS.set('idealab_usuario', usuario); else LS.del('idealab_usuario');
      document.getElementById('lg-msg').textContent = 'Verificando…';
      try {
        const j = await pedir({ accion: 'ping' });
        const rol = j && j.rol === 'creativos' ? 'creativos' : 'socios';
        LS.set('idealab_rol', rol);
        if (usuario && j.nombre) { LS.set('idealab_nombre', j.nombre); LS.set('idealab_apodo', j.apodo || String(j.nombre).split(' ')[0]); } else { LS.del('idealab_nombre'); LS.del('idealab_apodo'); }
        aplicarRol(rol);
        document.getElementById('ag-login').hidden = true;
        if (rol === 'creativos') { if (window.idealabIrA) window.idealabIrA('creativos'); cargarCreativos(); } else cargar();
      }
      catch (e) { document.getElementById('lg-msg').textContent = /Clave/.test(e.message) ? 'La clave no es correcta.' : 'No se pudo conectar: ' + e.message; }
    });
    document.getElementById('ag-salir').addEventListener('click', async () => { ['idealab_clave', 'idealab_usuario', 'idealab_rol', 'idealab_nombre', 'idealab_apodo'].forEach((k) => LS.del(k)); await cacheBorrar(); location.reload(); });
    if (cfg().url && cfg().clave) { if (rolActual() === 'creativos') iniciarCreativos(); else iniciar(); } else mostrarLogin('');
  });
})();
