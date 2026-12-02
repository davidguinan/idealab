/* ONY con vida propia: se arrastra a cualquier parte, sigue el puntero, habla con burbujas y hace cosas solo
   (saludar, caminar, correr, nadar, tomar agua, cansarse, sentir calor o frío y bostezar de noche). */
(function () {
  const $ = (id) => document.getElementById(id);
  const vivo = $('ony-vivo'), fab = $('ony-fab'), dice = $('ony-dice');
  if (!vivo || !fab) return;
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const SS = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  const bot = () => window.onyBot3D || null;
  const azar = (l) => l[Math.floor(Math.random() * l.length)];
  const horaBog = () => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', hour: 'numeric', hour12: false }).format(new Date())) % 24;
  const esTrab = () => window.idealabRol === 'creativos';
  const nombre = () => ((window.idealabPersona && (window.idealabPersona.apodo || window.idealabPersona.nombre)) || '').split(' ')[0];
  const abierto = () => document.documentElement.classList.contains('ony-abierto');
  const enLogin = () => { const l = $('ag-login'); return l && !l.hidden; };

  // ---------- Posición (se recuerda) y arrastre ----------
  let pos = null; try { pos = JSON.parse(LS.get('ony_pos') || 'null'); } catch (e) {}
  const tam = () => ({ w: vivo.offsetWidth || 96, h: vivo.offsetHeight || 104 });
  const limitar = (x, y) => { const { w, h } = tam(); return { x: Math.max(4, Math.min(window.innerWidth - w - 4, x)), y: Math.max(4, Math.min(window.innerHeight - h - 4, y)) }; };
  const colocar = (x, y, guardar) => { const p = limitar(x, y); vivo.style.left = p.x + 'px'; vivo.style.top = p.y + 'px'; vivo.style.right = 'auto'; vivo.style.bottom = 'auto'; if (guardar) LS.set('ony_pos', JSON.stringify({ fx: p.x / window.innerWidth, fy: p.y / window.innerHeight })); ladoBurbuja(); };
  const actual = () => { const r = vivo.getBoundingClientRect(); return { x: r.left, y: r.top }; };
  const inicial = () => { const { w, h } = tam(); if (pos && Number.isFinite(pos.fx)) colocar(pos.fx * window.innerWidth, pos.fy * window.innerHeight); else colocar(window.innerWidth - w - 18, window.innerHeight - h - 18); };
  window.addEventListener('resize', () => { const a = actual(); colocar(a.x, a.y); });

  let arr = null, arrastrado = false, vuelo = null;
  const enCopa = (e) => { const r = vivo.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.top + r.height * 0.44; };
  // Agarrar del cuerpo = arrastrar o tirar; tocar y mover sobre la copa = sobarle el cabello
  fab.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    pararVuelo();
    const a = actual();
    arr = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: a.x, oy: a.y, moviendo: false, sobando: enCopa(e), hist: [{ x: e.clientX, y: e.clientY, t: performance.now() }] };
    arrastrado = false;
  });
  // Cariño en la cabeza: se suma el movimiento sobre la copa y se va apagando solo
  let sobado = 0, ultimoSobo = 0, dijoSobo = 0;
  const sobar = (dist) => {
    sobado = Math.min(1, sobado + dist / 260); ultimoSobo = performance.now();
    if (bot()) bot().sobar(sobado);
    if (sobado > 0.45 && Date.now() - dijoSobo > 7000) { dijoSobo = Date.now(); hablar(azar(['Ay, qué rico 🥰', 'Jiji, ¡cosquillas! 😆', 'Mmm… sigue, sigue 😌', '¡Me encanta! 💚']), 2200); }
  };
  setInterval(() => { if (sobado > 0 && performance.now() - ultimoSobo > 180) { sobado = Math.max(0, sobado - 0.06); if (bot()) bot().sobar(sobado); } }, 60);

  let ultimoMov = null;
  window.addEventListener('pointermove', (e) => {
    // Sigue el puntero con la mirada (y se inclina si estás cerca)
    const r = vivo.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * 0.45;
    const d = Math.hypot(e.clientX - cx, e.clientY - cy), cerca = d < 220 ? 1.6 : 1;
    if (bot()) bot().mirar(((e.clientX - cx) / 380) * cerca, (-(e.clientY - cy) / 300) * cerca);
    // Pasar el mouse por encima de la copa (sin hacer clic) también lo soba
    if (!arr && enCopa(e) && ultimoMov) sobar(Math.abs(e.clientX - ultimoMov.x) + Math.abs(e.clientY - ultimoMov.y) * 0.5);
    ultimoMov = { x: e.clientX, y: e.clientY };
    if (!arr || e.pointerId !== arr.id) return;
    const dx = e.clientX - arr.sx, dy = e.clientY - arr.sy;
    arr.hist.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (arr.hist.length > 6) arr.hist.shift();
    if (arr.sobando) { const p = arr.hist[arr.hist.length - 2]; if (p) sobar(Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y)); if (Math.hypot(dx, dy) > 6) arrastrado = true; return; }
    if (!arr.moviendo && Math.hypot(dx, dy) > 6) { arr.moviendo = true; arrastrado = true; try { fab.setPointerCapture(e.pointerId); } catch (x) {} vivo.classList.add('arrastrando'); if (bot()) bot().arrastrar(true); hablar(azar(['¡Wiii! 🎢', '¡Uy, me llevas! 😄', '¡Más despacio! 😆']), 1600); cancelarPaseo(); }
    if (arr.moviendo) { colocar(arr.ox + dx, arr.oy + dy); if (bot()) bot().mover(dx > 0 ? 0.5 : -0.5); }
  });
  const soltar = (e) => {
    if (!arr || (e && e.pointerId !== arr.id)) return;
    if (arr.moviendo) {
      vivo.classList.remove('arrastrando');
      // Velocidad con la que lo soltaste: si es rápida, sale volando
      const h = arr.hist, p0 = h[0], p1 = h[h.length - 1], dt = Math.max(16, p1.t - p0.t);
      const vx = (p1.x - p0.x) / dt, vy = (p1.y - p0.y) / dt;
      if (Math.hypot(vx, vy) > 0.35 && performance.now() - p1.t < 300) lanzar(vx, vy);
      else { const a = actual(); colocar(a.x, a.y, true); if (bot()) { bot().arrastrar(false); bot().mover(0); } }
    }
    arr = null;
  };
  window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  // Si lo arrastraste, lo tiraste o le sobaste la cabeza, el toque no abre el chat
  fab.addEventListener('click', (e) => { if (arrastrado) { e.stopImmediatePropagation(); e.preventDefault(); arrastrado = false; } }, true);

  // ---------- Tirarlo: vuela, rebota en los bordes, cae y se marea ----------
  const pararVuelo = () => { if (vuelo) { cancelAnimationFrame(vuelo.raf); vuelo = null; if (bot()) { bot().girar(0); bot().arrastrar(false); bot().mover(0); } } };
  const lanzar = (vx0, vy0) => {
    const MAX = 3.2; let vx = Math.max(-MAX, Math.min(MAX, vx0)), vy = Math.max(-MAX, Math.min(MAX, vy0));
    const fuerza = Math.hypot(vx, vy);
    hablar(azar(['¡Aaaah! 😱', '¡Voy volandooo! 🚀', '¡Wiiiiii! 🎢']), 1400);
    let { x, y } = actual(), ant = performance.now(), golpes = 0, quieto = 0;
    const G = 0.0032, REB = 0.55, ROCE = 0.985;
    if (bot()) bot().arrastrar(true);
    const paso = (ahora) => {
      const dt = Math.min(32, ahora - ant); ant = ahora;
      vy += G * dt; x += vx * dt; y += vy * dt;
      const { w, h } = tam(), maxX = window.innerWidth - w - 4, maxY = window.innerHeight - h - 4;
      if (x < 4) { x = 4; vx = -vx * REB; golpes++; } if (x > maxX) { x = maxX; vx = -vx * REB; golpes++; }
      if (y < 4) { y = 4; vy = -vy * REB; golpes++; }
      if (y > maxY) { y = maxY; if (Math.abs(vy) > 0.25) golpes++; vy = -vy * REB; vx *= 0.8; if (Math.abs(vy) < 0.12) vy = 0; }
      vx *= ROCE;
      colocar(x, y);
      if (bot()) { bot().girar(Math.max(-1.2, Math.min(1.2, -vx * 0.6))); bot().mover(vx > 0.05 ? 1 : vx < -0.05 ? -1 : 0); }
      quieto = y >= maxY - 0.5 && Math.abs(vx) < 0.03 && vy === 0 ? quieto + dt : 0;
      if (quieto > 220) {
        pararVuelo(); colocar(x, y, true);
        if (fuerza > 1.6 || golpes > 3) { if (bot()) bot().marear(2.6); setTimeout(() => hablar(azar(['Uy… me mareé 😵‍💫', '¿Dónde estoy? 🌀', 'Todo me da vueltas… 😵']), 2600), 150); }
        else { if (bot()) bot().accion('saltar'); hablar(azar(['¡Otra vez! 😄', '¡Aterricé! 🛬', 'Jaja, ¡qué divertido!']), 2000); }
        return;
      }
      vuelo.raf = requestAnimationFrame(paso);
    };
    vuelo = { raf: requestAnimationFrame(paso) };
    cancelarPaseo();
  };

  // Al pasar el puntero encima
  let saludoHover = 0;
  fab.addEventListener('pointerenter', () => { if (Date.now() - saludoHover > 60000 && !arr) { saludoHover = Date.now(); hablar(azar(esTrab() ? ['¿Vemos los creativos? 🎬', '¡Hola! 🥦'] : ['¿Me buscabas? 🙂', '¿Te cuento cómo vamos? 📊', '¡Hola! 🥦']), 2200); } });

  // ---------- Burbuja de diálogo ----------
  let finHabla = null;
  const ladoBurbuja = () => { const r = vivo.getBoundingClientRect(); vivo.classList.toggle('der', r.left < 230); vivo.classList.toggle('abajo', r.top < 90); };
  const hablar = (txt, ms) => { if (!dice) return; dice.textContent = txt; dice.hidden = false; ladoBurbuja(); requestAnimationFrame(() => dice.classList.add('on')); clearTimeout(finHabla); finHabla = setTimeout(() => { dice.classList.remove('on'); setTimeout(() => { dice.hidden = true; }, 250); }, ms || 3000); };

  // ---------- Clima (Bogotá, cada hora) ----------
  let temp = null;
  const leerClima = async () => {
    try { const c = JSON.parse(LS.get('ony_clima') || 'null'); if (c && Date.now() - c.t < 3600e3) { temp = c.v; return; } } catch (e) {}
    try { const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=4.71&longitude=-74.07&current=temperature_2m'); const j = await r.json(); const v = j && j.current && j.current.temperature_2m; if (Number.isFinite(v)) { temp = Math.round(v); LS.set('ony_clima', JSON.stringify({ t: Date.now(), v: temp })); } } catch (e) {}
  };
  leerClima(); setInterval(leerClima, 3600e3);

  // ---------- Paseos por la pantalla ----------
  let paseo = null;
  const cancelarPaseo = () => { if (paseo) { cancelAnimationFrame(paseo.raf); paseo = null; if (bot()) bot().mover(0); } };
  const pasear = (dist, dur) => {
    cancelarPaseo();
    const a = actual(), { w } = tam(), espacioDer = window.innerWidth - a.x - w, dir = espacioDer > a.x ? 1 : -1;
    const destino = a.x + dir * Math.min(dist, dir > 0 ? espacioDer - 10 : a.x - 10);
    const ini = performance.now();
    if (bot()) bot().mover(dir);
    const paso = (ahora) => { const k = Math.min(1, (ahora - ini) / (dur * 1000)); const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; colocar(a.x + (destino - a.x) * ease, a.y); if (k < 1) paseo.raf = requestAnimationFrame(paso); else { const b = actual(); colocar(b.x, b.y, true); cancelarPaseo(); } };
    paseo = { raf: requestAnimationFrame(paso) };
  };

  // ---------- Qué hace solo ----------
  const FRASES = {
    socios: { saludar: ['¡Hola, {n}! Soy ONY 👋', '¿Te cuento cómo van las ventas hoy? 📊', 'Aquí estoy si me necesitas 🥦', '¿Revisamos qué escalar hoy? 🚀'] },
    creativos: { saludar: ['¡Hola, {n}! Soy ONY 👋', '¿Revisamos los creativos? 🎬', '¿Subimos un video nuevo hoy? 🎥', 'Si quieres, analizo tu último creativo ✨'] },
    caminar: ['Dando una vueltica 🚶', 'Estirando las patitas 🦶'], correr: ['¡A toda! 🏃💨', '¡Carrerita! 💨'], agotado: ['Uf… estoy agotado 😮‍💨', 'Necesito un respiro… 🥵'],
    nadar: ['¡Al agua! 🏊', 'Nadando entre datos 🌊'], tomar: ['Hidratándome 💧', 'Un vasito de agua 🥤'],
    calor: ['¡Uf, qué calor! 🥵 {t}', 'Me estoy derritiendo… ☀️ {t}'], frio: ['Brrr… ¡qué frío! 🥶 {t}', '¿Alguien tiene una cobijita? 🧣 {t}'],
    bostezar: ['¡Aaah… qué sueño! 😴', 'Ya es tarde… ¿descansamos? 🌙', 'Mmm… cinco minuticos más 💤'], estirarse: ['Estiradita 🙆', '¡Ahh, qué rico!'], saltar: ['¡Hop! 🐸'], bailar: ['🎶 ¡A bailar!', '💃 ¡Eso!'],
  };
  const decir = (accion) => { const l = FRASES[accion] || (FRASES[esTrab() ? 'creativos' : 'socios'][accion]); if (!l) return; hablar(azar(l).replace('{n}', nombre() || (esTrab() ? 'equipo' : 'socio')).replace('{t}', temp !== null ? '(' + temp + '°)' : '').trim(), 3200); };
  const hacer = (accion) => {
    const b = bot();
    const dur = b ? b.accion(accion) : 2.5;
    decir(accion);
    if (accion === 'caminar') pasear(130, dur);
    if (accion === 'correr') { pasear(240, dur); setTimeout(() => { if (!abierto() && !arr) hacer('agotado'); }, dur * 1000 + 150); }
    if (accion === 'nadar') pasear(150, dur);
    if (!b) { fab.querySelector('.ony-bot').classList.add('rie'); setTimeout(() => fab.querySelector('.ony-bot').classList.remove('rie'), 1200); }
    return dur;
  };
  const elegir = () => {
    const h = horaBog(), noche = h >= 20 || h < 6;
    const w = { saludar: 2, caminar: 3, correr: 1, nadar: 1.5, tomar: 1.5, estirarse: 1, saltar: 1, bailar: 0.8 };
    if (noche) { w.bostezar = 5; w.correr = 0.3; w.bailar = 0.3; }
    if (temp !== null && temp >= 26) { w.calor = 3; w.tomar += 1.5; w.nadar += 1; }
    if (temp !== null && temp <= 14) w.frio = 3;
    if (temp !== null && temp > 14 && temp < 26 && Math.random() < 0.15) w[temp >= 21 ? 'calor' : 'frio'] = 1;
    const tot = Object.values(w).reduce((a, b) => a + b, 0); let r = Math.random() * tot;
    for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) return k; }
    return 'saludar';
  };
  let ultimoAcc = '';
  const ciclo = () => {
    const espera = 11000 + Math.random() * 12000;
    setTimeout(() => {
      if (!document.hidden && !abierto() && !enLogin() && !arr && !paseo && !vuelo && sobado < 0.1 && !(bot() && bot().ocupado())) { let a = elegir(); if (a === ultimoAcc) a = elegir(); ultimoAcc = a; hacer(a); }
      ciclo();
    }, espera);
  };

  // ---------- Arranque: saludo según quién entra ----------
  const empezar = () => {
    inicial();
    if (!SS.get('ony_hola')) {
      const espera = () => { if (enLogin()) { setTimeout(espera, 1500); return; } SS.set('ony_hola', '1'); setTimeout(() => { if (!abierto()) hacer('saludar'); }, 900); };
      setTimeout(espera, 1200);
    }
    ciclo();
  };
  if (document.readyState === 'complete') empezar(); else window.addEventListener('load', empezar);
  window.idealabOnyVida = { hacer, hablar, lanzar };
})();
