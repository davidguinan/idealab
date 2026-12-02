/* ONY en 3D: brócoli de peluche con vida propia (Three.js). Expone window.onyBot3D para que el «cerebro» le pida acciones.
   Si el equipo no tiene WebGL, se queda el dibujo animado. */
(function () {
  const hayWebGL = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };
  if (!hayWebGL()) return;
  const cargarThree = () => new Promise((ok, mal) => {
    if (window.THREE) return ok(window.THREE);
    const fuentes = ['three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js'];
    const probar = (i) => { if (i >= fuentes.length) return mal(new Error('sin three')); if (window.THREE) return ok(window.THREE); const sc = document.createElement('script'); sc.src = fuentes[i]; sc.onload = () => (window.THREE ? ok(window.THREE) : probar(i + 1)); sc.onerror = () => { sc.remove(); probar(i + 1); }; document.head.appendChild(sc); };
    probar(0);
  });
  const quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const suave = (a, b, k) => a + (b - a) * k;
  const campana = (u) => Math.sin(Math.PI * Math.min(1, Math.max(0, u)));

  cargarThree().then((THREE) => {
    if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.LinearToneMapping; renderer.toneMappingExposure = 0.95;
    renderer.setClearColor(0x000000, 0);
    const cv = renderer.domElement; cv.className = 'ob3d';
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50); camera.position.set(0, 0.35, 6.4); camera.lookAt(0, 0.12, 0);

    scene.add(new THREE.HemisphereLight(0xf4fff0, 0x3a2a10, 0.75));
    const key = new THREE.DirectionalLight(0xfff3dc, 1.55); key.position.set(-2.5, 3.2, 3.5); scene.add(key);
    const fill = new THREE.DirectionalLight(0xcfe6ff, 0.45); fill.position.set(3, 1, 2.5); scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 1.2); rim.position.set(0.5, 2.5, -3.5); scene.add(rim);

    const lienzo = (w, h, pintar) => { const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const grano = lienzo(256, 256, (x, w, h) => { const im = x.createImageData(w, h); for (let i = 0; i < im.data.length; i += 4) { const v = 120 + Math.random() * 70; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); });
    grano.repeat.set(5, 5);
    const rizo = lienzo(256, 256, (x, w, h) => { x.fillStyle = '#777'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.strokeStyle = 'rgba(255,255,255,' + (0.15 + Math.random() * 0.5) + ')'; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); const cx = Math.random() * w, cy = Math.random() * h, r = 3 + Math.random() * 6; x.arc(cx, cy, r, Math.random() * 6, Math.random() * 6 + 3); x.stroke(); } });
    rizo.repeat.set(3, 3);

    const ONY = new THREE.Group(); scene.add(ONY);
    const cuerpoG = new THREE.Group(); ONY.add(cuerpoG);

    const perfil = new THREE.SplineCurve([new THREE.Vector2(0.0, -0.62), new THREE.Vector2(0.5, -0.6), new THREE.Vector2(0.7, -0.5), new THREE.Vector2(0.78, -0.25), new THREE.Vector2(0.74, 0.05), new THREE.Vector2(0.62, 0.32), new THREE.Vector2(0.42, 0.5), new THREE.Vector2(0.0, 0.56)]).getPoints(48);
    const radioEn = (y) => { for (let i = 1; i < perfil.length; i++) { const a = perfil[i - 1], b = perfil[i]; if ((y - a.y) * (y - b.y) <= 0) { const k = (y - a.y) / (b.y - a.y || 1); return a.x + (b.x - a.x) * k; } } return 0.6; };
    const VERDE = new THREE.Color(0x8fd12a);
    const felpa = new THREE.MeshPhysicalMaterial({ color: 0x8fd12a, roughness: 0.85, sheen: 0.35, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xb6ec5a), bumpMap: grano, bumpScale: 0.003 });
    cuerpoG.add(new THREE.Mesh(new THREE.LatheGeometry(perfil, 72), felpa));
    const costura = new THREE.Mesh(new THREE.TorusGeometry(0.705, 0.022, 10, 80), new THREE.MeshPhysicalMaterial({ color: 0x86c428, roughness: 1, sheen: 1, sheenColor: new THREE.Color(0xd8f7a0) }));
    costura.rotation.x = Math.PI / 2; costura.position.y = -0.47; cuerpoG.add(costura);

    // Copa: cada bola de lana es un grupo con sus rizos, para que se muevan por separado
    const lana = new THREE.MeshStandardMaterial({ color: 0x4f8a22, roughness: 1, bumpMap: rizo, bumpScale: 0.035 });
    const copa = new THREE.Group(); copa.position.y = 0.5; cuerpoG.add(copa);
    const bolas = [[0, 0.32, 0, 0.5], [-0.42, 0.18, 0.12, 0.4], [0.42, 0.18, 0.12, 0.4], [-0.25, 0.42, -0.1, 0.38], [0.27, 0.43, -0.08, 0.38], [0, 0.1, 0.35, 0.42], [-0.5, 0.0, -0.1, 0.33], [0.5, 0.0, -0.1, 0.33], [0, 0.15, -0.38, 0.4], [-0.3, 0.05, 0.38, 0.3], [0.3, 0.05, 0.38, 0.3], [0, 0.58, 0.05, 0.3]];
    const geoBola = new THREE.IcosahedronGeometry(1, 4);
    { const p = geoBola.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.06 * Math.sin(v.x * 9) * Math.sin(v.y * 11) * Math.sin(v.z * 7) + (Math.random() - 0.5) * 0.03; v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z); } geoBola.computeVertexNormals(); }
    const mota = new THREE.TorusGeometry(1, 0.42, 5, 10, Math.PI * 1.4), motaMat = new THREE.MeshStandardMaterial({ roughness: 1 });
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), pos = new THREE.Vector3(), col = new THREE.Color();
    const rizos = bolas.map(([x, y, z, r], k) => {
      const g = new THREE.Group(); g.position.set(x, y * 0.6, z); copa.add(g);
      const inner = new THREE.Group(); inner.position.set(0, y * 0.4, 0); g.add(inner);
      const m = new THREE.Mesh(geoBola, lana); m.scale.setScalar(r); inner.add(m);
      const n = Math.round(5200 * (r * r) / 1.75), im = new THREE.InstancedMesh(mota, motaMat, n);
      for (let i = 0; i < n; i++) {
        const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize();
        pos.copy(dir).multiplyScalar(r * (0.98 + Math.random() * 0.06));
        e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); q.setFromEuler(e);
        const t = 0.018 + Math.random() * 0.016; s.set(t, t, t); M.compose(pos, q, s); im.setMatrixAt(i, M);
        col.setHSL(0.25 + Math.random() * 0.03, 0.6 + Math.random() * 0.2, 0.2 + Math.random() * 0.13); im.setColorAt(i, col);
      }
      inner.add(im);
      return { g, fase: k * 1.7, frec: 2.2 + Math.random() * 1.6 };
    });

    const geoCapsula = new THREE.SphereGeometry(1, 28, 20);
    const brazo = (lado) => { const g = new THREE.Group(); const m = new THREE.Mesh(geoCapsula, felpa); m.scale.set(0.2, 0.13, 0.13); m.position.x = lado * 0.16; g.add(m); g.position.set(lado * 0.72, -0.05, 0.08); g.rotation.z = lado * -0.35; cuerpoG.add(g); return g; };
    const brazoI = brazo(-1), brazoD = brazo(1);
    const pierna = (lado) => { const g = new THREE.Group(); const m = new THREE.Mesh(geoCapsula, felpa); m.scale.set(0.12, 0.12, 0.26); m.position.z = 0.2; g.add(m); g.position.set(lado * 0.3, -0.55, 0.42); g.rotation.x = 0.35; g.rotation.y = lado * 0.25; cuerpoG.add(g); return g; };
    const piernaI = pierna(-1), piernaD = pierna(1);

    // Cara
    const cara = new THREE.Group(); cuerpoG.add(cara);
    const enSuperficie = (obj, x, y, salida) => { const r = radioEn(y); const z = Math.sqrt(Math.max(0.0001, r * r - x * x)); obj.position.set(x, y, z + (salida || 0)); obj.lookAt(x * 2.2, y * 0.6, z * 3); return obj; };
    const ojoMat = new THREE.MeshPhysicalMaterial({ color: 0x3b2112, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 });
    const ojos = [-0.2, 0.2].map((x) => { const g = new THREE.Group(); const o = new THREE.Group(); g.add(o); const b0 = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), ojoMat); b0.scale.set(0.072, 0.088, 0.034); o.add(b0); const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); b.position.set(0.022, 0.03, 0.03); o.add(b); enSuperficie(g, x, 0.02, 0.005); cara.add(g); return o; });
    const hiloMat = new THREE.MeshStandardMaterial({ color: 0x3b2112, roughness: 0.7 });
    const felices = [-0.2, 0.2].map((x) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 8, 24, Math.PI), hiloMat); const g = new THREE.Group(); g.add(t); t.position.y = -0.02; enSuperficie(g, x, 0.02, 0.008); g.visible = false; cara.add(g); return g; });
    const bocaG = new THREE.Group();
    const forma = new THREE.Shape(); forma.moveTo(-0.1, 0); forma.quadraticCurveTo(0, -0.17, 0.1, 0); forma.lineTo(-0.1, 0);
    const bocaMat = new THREE.MeshStandardMaterial({ color: 0x3a1a12, roughness: 0.6, side: THREE.DoubleSide });
    bocaG.add(new THREE.Mesh(new THREE.ShapeGeometry(forma, 20), bocaMat));
    const lengua = new THREE.Mesh(new THREE.CircleGeometry(0.052, 20), new THREE.MeshStandardMaterial({ color: 0xf07c8c, roughness: 0.6 })); lengua.scale.set(1, 0.55, 1); lengua.position.set(0, -0.09, 0.002); bocaG.add(lengua);
    const dientes = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.026), new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.5 })); dientes.position.set(0, -0.012, 0.002); bocaG.add(dientes);
    enSuperficie(bocaG, 0, -0.12, 0.006); cara.add(bocaG);
    // Boca en «O» (bostezo, cansancio, sorpresa)
    const bocaO = new THREE.Group(); const o1 = new THREE.Mesh(new THREE.CircleGeometry(0.07, 28), bocaMat); bocaO.add(o1); const o2 = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), new THREE.MeshStandardMaterial({ color: 0xf07c8c, roughness: 0.6 })); o2.position.set(0, -0.03, 0.002); o2.scale.y = 0.6; bocaO.add(o2);
    enSuperficie(bocaO, 0, -0.14, 0.006); bocaO.visible = false; cara.add(bocaO);
    const cacheteMat = new THREE.MeshBasicMaterial({ color: 0xff7f9a, transparent: true, opacity: 0.85, toneMapped: false });
    const cachetes = [-0.33, 0.33].map((x) => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), cacheteMat); c.scale.y = 0.62; enSuperficie(c, x, -0.07, 0.004); cara.add(c); return c; });

    // Accesorios: gotas de sudor, vaso de agua, burbujas, vaho de frío
    const aguaMat = new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.85, clearcoat: 1 });
    const gota = () => { const g = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), aguaMat); g.scale.set(0.8, 1.25, 0.8); g.visible = false; ONY.add(g); return g; };
    const gotas = [gota(), gota(), gota()];
    const vaso = new THREE.Group();
    const vidrio = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.3, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide, clearcoat: 1 }));
    const agua = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.2, 24), new THREE.MeshPhysicalMaterial({ color: 0x5fc3ff, roughness: 0.1, transparent: true, opacity: 0.8 })); agua.position.y = -0.04;
    vaso.add(vidrio, agua); vaso.visible = false; brazoD.add(vaso); vaso.position.set(0.3, 0.12, 0.12);
    const burbujaMat = new THREE.MeshPhysicalMaterial({ color: 0xd9f3ff, roughness: 0, transparent: true, opacity: 0.45, clearcoat: 1 });
    const burbujas = Array.from({ length: 7 }, () => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), burbujaMat); b.visible = false; scene.add(b); return { b, f: Math.random() }; });
    const vahoMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });
    const vaho = Array.from({ length: 4 }, () => { const v = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), vahoMat); v.visible = false; ONY.add(v); return v; });
    // Agua para nadar
    const olaMat = new THREE.MeshPhysicalMaterial({ color: 0x3fb4ff, roughness: 0.15, transparent: true, opacity: 0.55, clearcoat: 1 });
    const ola = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.05, 48), olaMat); ola.position.y = -0.45; ola.visible = false; scene.add(ola);

    const sombraTex = lienzo(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: sombraTex, transparent: true, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.position.y = -0.95; scene.add(sombra);

    // ---- Estado ----
    const t0 = performance.now();
    const ahoraS = () => (performance.now() - t0) / 1000;
    let accion = null; // { nombre, ini, dur }
    let caricia = 0, cariciaS = 0, finMareo = 0, giro = 0, giroS = 0;
    let finRie = 0, finRojo = 0, piensa = false, arrastre = 0, arrastrando = false, vel = 0, mirar = { x: 0, y: 0 }, mirarSuave = { x: 0, y: 0 }, sigParpadeo = 2, rie = 0, rojo = 0, ultimo = 0;
    const ACCIONES = { saludar: 2.6, caminar: 3.6, correr: 2.8, nadar: 4.2, tomar: 3.6, agotado: 3.4, calor: 3.6, frio: 3.6, bostezar: 3.2, estirarse: 2.6, saltar: 1.6, bailar: 3.4 };
    const api = {
      reaccion: (tipo) => { const a = ahoraS(); if (tipo === 'rie') finRie = a + 1.4; if (tipo === 'rojo') finRojo = a + 1.8; arrancar(); },
      pensar: (si) => { piensa = !!si; },
      accion: (nombre) => { if (!ACCIONES[nombre]) return 0; accion = { nombre, ini: ahoraS(), dur: ACCIONES[nombre] }; arrancar(); return ACCIONES[nombre]; },
      ocupado: () => !!accion,
      _probar: (nombre, u) => { const ahora = performance.now(); accion = { nombre, ini: (ahora - t0) / 1000 - ACCIONES[nombre] * u, dur: ACCIONES[nombre] }; cuadro.tAnt = 0; for (let i = 0; i < 4; i++) cuadro(ahora + i); return cv.toDataURL('image/png'); },
      mirar: (x, y) => { mirar.x = Math.max(-1, Math.min(1, x)); mirar.y = Math.max(-1, Math.min(1, y)); },
      arrastrar: (si) => { arrastrando = !!si; },
      sobar: (v) => { caricia = Math.max(0, Math.min(1, v)); arrancar(); },
      marear: (seg) => { finMareo = ahoraS() + (seg || 2.5); arrancar(); },
      girar: (v) => { giro = v; },
      mover: (v) => { vel = v; },
      montar: (host) => { if (!host) return; host.classList.add('es3d'); host.appendChild(cv); ajustar(); arrancar(); },
    };
    window.onyBot3D = api;
    const ajustar = () => { const p = cv.parentElement; if (!p) return; const w = p.clientWidth || 90, h = p.clientHeight || 100; renderer.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix(); };
    window.addEventListener('resize', ajustar);

    const cuadro = (ahora) => {
      const t = (ahora - t0) / 1000;
      const dt = Math.min(0.25, Math.max(0.001, t - (cuadro.tAnt || t))); cuadro.tAnt = t;
      const k = (v) => 1 - Math.exp(-dt * v);
      rie = suave(rie, t > finRie ? 0 : 1, k(14)); rojo = suave(rojo, t > finRojo ? 0 : 1, k(7));
      arrastre = suave(arrastre, arrastrando ? 1 : 0, k(10));
      mirarSuave.x = suave(mirarSuave.x, mirar.x, k(6)); mirarSuave.y = suave(mirarSuave.y, mirar.y, k(6));
      let A = accion && t - accion.ini < accion.dur ? accion : null; if (accion && !A) accion = null;
      const n = A ? A.nombre : '', u = A ? (t - A.ini) / A.dur : 0, env = A ? campana(u) : 0;
      const ve = piensa ? 2.6 : 1;

      // Pose base: flotar, mecerse, mirar al puntero
      const fl = quieto ? 0 : Math.sin(t * 1.9 * ve);
      let py = -0.12 + fl * 0.09, ry = Math.sin(t * 0.7) * 0.3 * (1 - arrastre) + mirarSuave.x * 0.55, rz = Math.sin(t * 1.9 * ve + 1) * 0.05, rx = -mirarSuave.y * 0.18;
      let bI = 0.35 + Math.sin(t * 2.4) * 0.18, bD = -0.35 - Math.sin(t * 2.4 + 1.5) * 0.18, bIx = 0, bDx = 0, pI = 0.35 + Math.sin(t * 1.9) * 0.15, pD = 0.35 - Math.sin(t * 1.9) * 0.15;
      let ojoAb = 1, feliz = false, bocaModo = 'sonrisa', bocaEsc = 1, tinte = null, tinteK = 0, rizoAmp = 0.04, sudor = 0, temblor = 0;
      vaso.visible = false; ola.visible = false; burbujas.forEach((x) => { x.b.visible = false; }); vaho.forEach((v) => { v.visible = false; });

      // Colgando mientras lo arrastran
      if (arrastre > 0.01) { py += arrastre * 0.1; pI = suave(pI, 0.9 + Math.sin(t * 9) * 0.35, arrastre); pD = suave(pD, 0.9 - Math.sin(t * 9) * 0.35, arrastre); bI = suave(bI, -1.1, arrastre); bD = suave(bD, 1.1, arrastre); rz += Math.sin(t * 6) * 0.12 * arrastre; feliz = arrastre > 0.5; bocaEsc = 1 + arrastre * 0.5; rizoAmp += 0.12 * arrastre; }
      // Cuando se desplaza por la pantalla
      if (Math.abs(vel) > 0.01) { ry += Math.sign(vel) * 0.6; rizoAmp += Math.min(0.12, Math.abs(vel) * 0.1); }

      if (n === 'saludar') { bD = -0.35 + env * 2.3 + Math.sin(t * 14) * 0.35 * env; feliz = u > 0.15 && u < 0.85; bocaEsc = 1 + env * 0.3; ry *= 1 - env; }
      if (n === 'caminar' || n === 'correr') { const f = n === 'correr' ? 15 : 8, a = n === 'correr' ? 0.75 : 0.45; pI = 0.35 + Math.sin(t * f) * a; pD = 0.35 - Math.sin(t * f) * a; bI = 0.35 + Math.sin(t * f) * a * 0.8; bD = -0.35 + Math.sin(t * f) * a * 0.8; py = -0.2 + Math.abs(Math.sin(t * f)) * (n === 'correr' ? 0.16 : 0.08); rx = n === 'correr' ? 0.22 : 0.06; rizoAmp = n === 'correr' ? 0.22 : 0.12; if (n === 'correr') { sudor = env; bocaModo = 'O'; bocaEsc = 0.8; } }
      if (n === 'nadar') { ola.visible = true; ola.material.opacity = 0.55 * Math.min(1, env * 3); py = -0.35 + Math.sin(t * 3) * 0.04; rx = 0.55 * Math.min(1, env * 3); bI = 0.35 + Math.sin(t * 6) * 1.3; bD = -0.35 + Math.sin(t * 6 + Math.PI) * 1.3; bIx = Math.cos(t * 6) * 0.8; bDx = Math.cos(t * 6 + Math.PI) * 0.8; pI = 0.8 + Math.sin(t * 10) * 0.5; pD = 0.8 - Math.sin(t * 10) * 0.5; feliz = true; rizoAmp = 0.15; burbujas.forEach((x, i) => { const v = ((t * 0.5 + x.f) % 1); x.b.visible = true; x.b.position.set(Math.sin(i * 2.3 + t) * 0.7, -0.4 + v * 1.6, 0.4 + Math.cos(i) * 0.3); x.b.scale.setScalar((0.4 + i % 3 * 0.3) * (1 - v * 0.5)); }); }
      if (n === 'tomar') { vaso.visible = true; const sub = campana(Math.min(1, u * 1.3)); bD = -0.35 + sub * 1.9; bDx = -sub * 0.6; vaso.rotation.z = sub * 1.1; agua.scale.y = Math.max(0.2, 1 - Math.max(0, u - 0.35) * 1.5); bocaModo = sub > 0.6 ? 'O' : 'sonrisa'; bocaEsc = 0.6; ojoAb = sub > 0.6 ? 0.1 : 1; rx = -sub * 0.25; }
      if (n === 'agotado') { py = -0.28 + Math.sin(t * 5) * 0.025; rx = 0.25 * env; bI = 0.9; bD = -0.9; ojoAb = 0.4; bocaModo = 'O'; bocaEsc = 0.7 + Math.abs(Math.sin(t * 6)) * 0.3; sudor = env; rizoAmp = 0.02; tinte = 0xc8d06a; tinteK = 0.25 * env; }
      if (n === 'calor') { tinte = 0xff4a2a; tinteK = 0.5 * env; sudor = env; ojoAb = 0.55; bocaModo = 'O'; bocaEsc = 0.7; bD = -0.35 + env * 1.6 + Math.sin(t * 16) * 0.5 * env; rojo = Math.max(rojo, env); }
      if (n === 'frio') { tinte = 0x7ec8ff; tinteK = 0.45 * env; temblor = env; ojoAb = 0.6; bocaModo = 'temblor'; bI = 0.9 * env + 0.35 * (1 - env); bD = -0.9 * env - 0.35 * (1 - env); bIx = 0.9 * env; bDx = 0.9 * env; vaho.forEach((v, i) => { const w = ((t * 0.6 + i / 4) % 1); v.visible = env > 0.3; v.position.set(Math.sin(i * 3) * 0.08, -0.15 + w * 0.3, 0.85 + w * 0.5); v.scale.setScalar(0.5 + w * 1.4); v.material.opacity = 0.45 * (1 - w) * env; }); }
      if (n === 'bostezar') { const b = campana(Math.min(1, u * 1.15)); bocaModo = b > 0.15 ? 'O' : 'sonrisa'; bocaEsc = 0.6 + b * 1.4; ojoAb = 1 - b * 0.95; bI = 0.35 - b * 2.2; bD = -0.35 + b * 2.2; rx = -b * 0.25; py += b * 0.05; }
      if (n === 'estirarse') { const b = campana(u); bI = 0.35 - b * 2.6; bD = -0.35 + b * 2.6; py += b * 0.12; feliz = b > 0.5; }
      if (n === 'saltar') { const b = campana(u); py += b * 0.5; pI = 0.35 + b * 0.8; pD = 0.35 + b * 0.8; bI = 0.35 - b * 1.5; bD = -0.35 + b * 1.5; feliz = true; rizoAmp = 0.25 * b + 0.04; }
      if (n === 'bailar') { ry += Math.sin(t * 8) * 0.6 * env; rz += Math.sin(t * 8) * 0.18 * env; py += Math.abs(Math.sin(t * 8)) * 0.1 * env; bI = 0.35 + Math.sin(t * 8) * 1.4 * env; bD = -0.35 + Math.sin(t * 8) * 1.4 * env; feliz = true; rizoAmp = 0.18; }
      if (temblor) { ONY.position.x = Math.sin(t * 60) * 0.025 * temblor; } else ONY.position.x = 0;

      // Le soban el cabello: cierra los ojos feliz, se sonroja y la copa se aplasta y rebota
      cariciaS = suave(cariciaS, caricia, k(8));
      if (cariciaS > 0.03) { const c = cariciaS; feliz = feliz || c > 0.25; rojo = Math.max(rojo, c * 0.85); rz += Math.sin(t * 5) * 0.07 * c; py -= 0.04 * c; rx -= 0.08 * c; rizoAmp += 0.18 * c; bI = suave(bI, -0.2, c * 0.6); bD = suave(bD, 0.2, c * 0.6); bocaEsc = Math.max(bocaEsc, 1 + c * 0.25); }
      const squish = cariciaS * Math.abs(Math.sin(t * 9)); copa.scale.set(1 + squish * 0.07, 1 - squish * 0.1, 1 + squish * 0.07);
      // Mareado después de que lo tiran
      if (t < finMareo) { const m = Math.min(1, (finMareo - t) / 0.8); ry += Math.sin(t * 7) * 0.6 * m; rz += Math.sin(t * 5) * 0.18 * m; ojoAb = Math.min(ojoAb, 1 - 0.55 * m); bocaModo = 'O'; bocaEsc = 0.55; }
      // Girando en el aire
      giroS = suave(giroS, giro, k(6)); rz += giroS;
      // Risa y rubor por toque
      if (rie > 0.05) { py += rie * Math.abs(Math.sin(t * 22)) * 0.06; ry += rie * Math.sin(t * 25) * 0.12; rz += rie * Math.sin(t * 25) * 0.08; bI += rie * Math.sin(t * 20) * 0.5; bD -= rie * Math.sin(t * 20) * 0.5; if (rie > 0.5) { feliz = true; bocaModo = 'sonrisa'; bocaEsc = 1.45; } rizoAmp += 0.1 * rie; }
      ONY.position.y = py; ONY.rotation.set(rx, ry, rz);
      sombra.scale.setScalar(1 - (py + 0.12) * 1.2); sombra.material.opacity = Math.max(0.2, 0.85 - (py + 0.12) * 1.8);
      brazoI.rotation.set(bIx, 0, bI); brazoD.rotation.set(bDx, 0, bD);
      piernaI.rotation.x = pI; piernaD.rotation.x = pD;

      // Rizos: cada bola se mece a su ritmo; más cuando se mueve, corre o lo arrastran
      rizos.forEach((r) => { r.g.rotation.z = Math.sin(t * r.frec + r.fase) * rizoAmp; r.g.rotation.x = Math.cos(t * r.frec * 0.8 + r.fase) * rizoAmp * 0.8; });
      copa.rotation.z = -rojo * 0.07; copa.rotation.x = rojo * 0.06;

      // Ojos: parpadeo, mirada, felicidad, sueño
      let ab = 1; if (t > sigParpadeo) { const kk = (t - sigParpadeo) / 0.16; ab = kk < 1 ? Math.abs(1 - 2 * kk) : 1; if (kk >= 1) sigParpadeo = t + 2.5 + Math.random() * 3; }
      const tim = 1 - rojo * 0.45;
      ojos.forEach((o) => { o.parent.visible = !feliz; o.scale.y = Math.max(0.08, ab * tim * ojoAb); o.position.x = mirarSuave.x * 0.02; o.position.y = mirarSuave.y * 0.02; });
      felices.forEach((f) => { f.visible = feliz; });
      bocaG.visible = bocaModo === 'sonrisa'; bocaO.visible = bocaModo === 'O' || bocaModo === 'temblor';
      if (bocaModo === 'sonrisa') bocaG.scale.set(bocaEsc, Math.max(0.6, bocaEsc + (bocaEsc - 1) * 1.2), 1);
      if (bocaModo === 'O') bocaO.scale.set(0.8 + bocaEsc * 0.25, bocaEsc, 1);
      if (bocaModo === 'temblor') bocaO.scale.set(1.1, 0.25 + Math.abs(Math.sin(t * 40)) * 0.25, 1);

      // Sudor
      gotas.forEach((g, i) => { if (sudor < 0.1) { g.visible = false; return; } const w = (t * 0.7 + i / 3) % 1; g.visible = true; g.position.set((i === 1 ? -0.55 : 0.55) + Math.sin(i) * 0.05, 0.35 - w * 0.6, 0.45); g.scale.set(0.8, 1.25, 0.8).multiplyScalar(sudor * (1 - w * 0.4)); });

      // Color: calor, frío, rubor
      felpa.color.copy(VERDE); if (tinte) felpa.color.lerp(new THREE.Color(tinte), tinteK);
      cacheteMat.color.setRGB(1, 0.5 - rojo * 0.33, 0.6 - rojo * 0.38); cacheteMat.opacity = 0.85 + rojo * 0.15;
      cachetes.forEach((c) => { c.scale.x = 1 + rojo * 0.25; c.scale.y = 0.62 + rojo * 0.15; });
      renderer.render(scene, camera);
    };
    let corriendo = false;
    const bucle = (ahora) => {
      if (!corriendo) return;
      if (document.hidden || !cv.isConnected || !cv.offsetParent) { corriendo = false; return; }
      if (ahora - ultimo > 1000 / 40) { ultimo = ahora; cuadro(ahora); }
      requestAnimationFrame(bucle);
    };
    const arrancar = () => { if (corriendo) return; corriendo = true; requestAnimationFrame(bucle); };
    document.addEventListener('visibilitychange', arrancar);
    setInterval(() => { if (!corriendo && cv.offsetParent) arrancar(); }, 1500);
    window.dispatchEvent(new Event('ony3d-listo'));
  }).catch(() => {});
})();
