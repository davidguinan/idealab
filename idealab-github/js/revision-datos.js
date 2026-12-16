// ---- Configuración: revisión de los datos e historial de cambios
(() => {
  const $ = (id) => document.getElementById(id);
  const li = (txt, cls) => { const l = document.createElement('li'); if (cls) l.className = cls; l.textContent = txt; return l; };
  const revisar = () => {
    const ul = $('rev-lista'); if (!ul) return;
    const J = window.idealabUltimosDatos; ul.replaceChildren();
    if (!J) { ul.appendChild(li('Aún no llegan los datos del servidor.')); return; }
    ul.appendChild(li('Sello de los datos: ' + (J.sello ? '#' + J.sello : '— (el servidor aún no tiene la versión nueva)') + (J.generado ? ' · traídos ' + new Date(J.generado).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : '') + (document.body.dataset.copia ? ' · estás viendo ' + document.body.dataset.copia : '')));
    const cz = window.idealabColchonTasa ? window.idealabColchonTasa() : 0;
    ul.appendChild(li('Tasas: ' + (cz > 0 ? 'con colchón de ' + String(cz).replace('.', ',') + ' %' : 'reales, sin colchón') + ' en la app y en el servidor (fila «Colchón tasa» de Config).'));
    const cu = J.cuadre;
    if (!cu) ul.appendChild(li('Cuadre diario: todavía no ha corrido (se instala con «instalarCuadre» en Apps Script).', 'rev-mal'));
    else if (cu.ok) ul.appendChild(li('✓ Cuadre del ' + cu.dia + ' (revisado ' + cu.revisado + '): todo cuadra' + (cu.cuadra && cu.cuadra.length ? ' — ' + cu.cuadra.join(', ') : '') + '.', 'rev-ok'));
    else { ul.appendChild(li('⚠ Cuadre del ' + cu.dia + ' (revisado ' + cu.revisado + '):', 'rev-mal')); (cu.problemas || []).forEach((p) => ul.appendChild(li('· ' + p, 'rev-mal'))); if (cu.cuadra && cu.cuadra.length) ul.appendChild(li('✓ ' + cu.cuadra.join(', '), 'rev-ok')); }
    const ca = J.calidad;
    if (ca) {
      ul.appendChild(li('Ventas repetidas exactas quitadas: ' + (ca.repetidas_quitadas || 0) + ' en ClicChat y ' + (ca.zapdata_repetidas || 0) + ' en ZapData (mismo N.º de operación).', ca.repetidas_quitadas || ca.zapdata_repetidas ? 'rev-mal' : 'rev-ok'));
      const il = Object.keys(ca.ilegibles || {});
      ul.appendChild(li(il.length ? 'Filas de ventas con valor pero sin fecha válida (no se cuentan): ' + il.map((h) => ca.ilegibles[h] + ' en ' + h).join(', ') + '. Corrige la fecha en la hoja para que se sumen.' : '✓ Todas las filas de ventas tienen fecha válida.', il.length ? 'rev-mal' : 'rev-ok'));
      const pd = ca.posibles_dobles || [];
      if (pd.length) { ul.appendChild(li('Posibles ventas registradas en ClicChat y en ZapData a la vez (se cuentan las dos):', 'rev-mal')); pd.slice(0, 15).forEach((x) => ul.appendChild(li('· ' + x.pais + ' ' + x.fecha + ' · ' + x.valor + ' ' + x.moneda + ' · ClicChat: ' + x.clicchat + ' · ZapData: ' + x.zapdata, 'rev-mal'))); }
      else ul.appendChild(li('✓ Sin ventas dobles entre ClicChat y ZapData.', 'rev-ok'));
    }
    { const V = window.dash && dash.data('ventas'); const dud = V && V.status === 'ok' ? V.data.filter((v) => v.valor_dudoso) : [];
      if (dud.length) { ul.appendChild(li('Ventas con un valor que se puede leer de dos formas (por ejemplo 45,000: en la hoja la coma es decimal, así que se cuenta como 45). Revísalas y escríbelas sin coma si son miles:', 'rev-mal')); dud.slice(0, 15).forEach((v) => ul.appendChild(li('· ' + v.hoja + ' fila ' + v.fila + ' · ' + v.fecha + ' · «' + v.valor_dudoso + '» se cuenta como ' + v.valor_local, 'rev-mal'))); }
      else if (V && V.status === 'ok') ul.appendChild(li('✓ Ningún valor de venta se puede leer de dos formas.', 'rev-ok')); }
    const ee = window.idealabErroresCarga || [];
    if (ee.length) ee.forEach((m) => ul.appendChild(li('No se pudo leer: ' + m, 'rev-mal')));
  };
  const historial = () => {
    const t = $('t-historial'); if (!t || !window.dash) return;
    const H = dash.data('historial'); const filas = H.status === 'ok' ? H.data : [];
    const sel = $('hist-quien'), ya = sel.value;
    const personas = [...new Set(filas.map((f) => f.quien).filter(Boolean))].sort();
    sel.replaceChildren(new Option('Todas las personas', '')); personas.forEach((p) => sel.appendChild(new Option(p, p))); sel.value = personas.includes(ya) ? ya : '';
    const q = ($('hist-buscar').value || '').toLowerCase().trim();
    const vis = filas.filter((f) => (!sel.value || f.quien === sel.value) && (!q || (f.fecha + ' ' + f.quien + ' ' + f.que + ' ' + f.antes + ' ' + f.despues).toLowerCase().includes(q))).slice(0, 200);
    $('hist-vacio').hidden = filas.length > 0;
    t.replaceChildren();
    if (!filas.length) return;
    const th = t.createTHead().insertRow(); ['Fecha', 'Quién', 'Qué', 'Antes', 'Después'].forEach((x) => { const c = document.createElement('th'); c.textContent = x; th.appendChild(c); });
    const tb = t.createTBody();
    vis.forEach((f) => { const r = tb.insertRow(); [f.fecha, f.quien, f.que, f.antes || '—', f.despues || '—'].forEach((x, i) => { const c = r.insertCell(); c.textContent = x; if (i >= 3) c.className = 'hist-txt'; }); });
  };
  const todo = () => { try { revisar(); } catch (e) { console.error('revisión', e); } try { historial(); } catch (e) { console.error('historial', e); } };
  document.addEventListener('idealab-datos', () => setTimeout(todo, 0)); // después de que la app marque los datos como frescos
  const arrancar = () => { $('hist-buscar').addEventListener('input', historial); $('hist-quien').addEventListener('change', historial); if (window.dash) dash.onData(historial); todo(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
