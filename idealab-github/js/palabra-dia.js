/* Palabra del día: un versículo de la Reina-Valera 1960 para todo el equipo (el mismo para todos cada día). */
(function () {
  const V = [
    ['Proverbios 16:3', 'Encomienda a Jehová tus obras, Y tus pensamientos serán afirmados.', 'trabajo'],
    ['Mateo 11:28', 'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.', 'descanso'],
    ['Proverbios 3:5-6', 'Fíate de Jehová de todo tu corazón, Y no te apoyes en tu propia prudencia. Reconócelo en todos tus caminos, Y él enderezará tus veredas.', 'confianza'],
    ['Mateo 22:37-39', 'Amarás al Señor tu Dios con todo tu corazón, y con toda tu alma, y con toda tu mente. Este es el primero y grande mandamiento. Y el segundo es semejante: Amarás a tu prójimo como a ti mismo.', 'amor'],
    ['Colosenses 3:23', 'Y todo lo que hagáis, hacedlo de corazón, como para el Señor y no para los hombres;', 'trabajo'],
    ['Salmos 37:5', 'Encomienda a Jehová tu camino, Y confía en él; y él hará.', 'confianza'],
    ['Hebreos 11:6', 'Pero sin fe es imposible agradar a Dios; porque es necesario que el que se acerca a Dios crea que le hay, y que es galardonador de los que le buscan.', 'fe'],
    ['Juan 13:34', 'Un mandamiento nuevo os doy: Que os améis unos a otros; como yo os he amado, que también os améis unos a otros.', 'amor'],
    ['Éxodo 33:14', 'Y él dijo: Mi presencia irá contigo, y te daré descanso.', 'descanso'],
    ['Deuteronomio 8:18', 'Sino acuérdate de Jehová tu Dios, porque él te da el poder para hacer las riquezas, a fin de confirmar su pacto que juró a tus padres, como en este día.', 'trabajo'],
    ['Josué 1:9', 'Mira que te mando que te esfuerces y seas valiente; no temas ni desmayes, porque Jehová tu Dios estará contigo en dondequiera que vayas.', 'fe'],
    ['Filipenses 4:13', 'Todo lo puedo en Cristo que me fortalece.', 'fe'],
    ['1 Pedro 5:7', 'echando toda vuestra ansiedad sobre él, porque él tiene cuidado de vosotros.', 'descanso'],
    ['Eclesiastés 4:9', 'Mejores son dos que uno; porque tienen mejor paga de su trabajo.', 'amor'],
    ['Proverbios 16:9', 'El corazón del hombre piensa su camino; Mas Jehová endereza sus pasos.', 'confianza'],
    ['Mateo 6:33', 'Mas buscad primeramente el reino de Dios y su justicia, y todas estas cosas os serán añadidas.', 'fe'],
    ['Salmos 127:1', 'Si Jehová no edificare la casa, En vano trabajan los que la edifican;', 'trabajo'],
    ['Isaías 41:10', 'No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios que te esfuerzo; siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia.', 'confianza'],
    ['Romanos 12:10', 'Amaos los unos a los otros con amor fraternal; en cuanto a honra, prefiriéndoos los unos a los otros.', 'amor'],
    ['Salmos 55:22', 'Echa sobre Jehová tu carga, y él te sustentará; No dejará para siempre caído al justo.', 'descanso'],
    ['Proverbios 10:4', 'La mano negligente empobrece; Mas la mano de los diligentes enriquece.', 'trabajo'],
    ['Jeremías 29:11', 'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.', 'confianza'],
    ['1 Juan 4:19', 'Nosotros le amamos a él, porque él nos amó primero.', 'amor'],
    ['Gálatas 6:9', 'No nos cansemos, pues, de hacer bien; porque a su tiempo segaremos, si no desmayamos.', 'trabajo'],
    ['Isaías 40:31', 'pero los que esperan a Jehová tendrán nuevas fuerzas; levantarán alas como las águilas; correrán, y no se cansarán; caminarán, y no se fatigarán.', 'fe'],
    ['Salmos 23:1', 'Jehová es mi pastor; nada me faltará.', 'descanso'],
    ['Santiago 1:5', 'Y si alguno de vosotros tiene falta de sabiduría, pídala a Dios, el cual da a todos abundantemente y sin reproche, y le será dada.', 'confianza'],
    ['Proverbios 11:25', 'El alma generosa será prosperada; Y el que saciare, él también será saciado.', 'amor'],
    ['Romanos 8:28', 'Y sabemos que a los que aman a Dios, todas las cosas les ayudan a bien, esto es, a los que conforme a su propósito son llamados.', 'fe'],
    ['Isaías 26:3', 'Tú guardarás en completa paz a aquel cuyo pensamiento en ti persevera; porque en ti ha confiado.', 'descanso'],
    ['Proverbios 22:29', '¿Has visto hombre solícito en su trabajo? Delante de los reyes estará; No estará delante de los de baja condición.', 'trabajo'],
    ['Filipenses 4:19', 'Mi Dios, pues, suplirá todo lo que os falta conforme a sus riquezas en gloria en Cristo Jesús.', 'confianza'],
    ['Mateo 7:12', 'Así que, todas las cosas que queráis que los hombres hagan con vosotros, así también haced vosotros con ellos; porque esto es la ley y los profetas.', 'amor'],
    ['Lamentaciones 3:22-23', 'Por la misericordia de Jehová no hemos sido consumidos, porque nunca decayeron sus misericordias. Nuevas son cada mañana; grande es tu fidelidad.', 'fe'],
    ['Salmos 4:8', 'En paz me acostaré, y asimismo dormiré; Porque solo tú, Jehová, me haces vivir confiado.', 'descanso'],
    ['Proverbios 21:5', 'Los pensamientos del diligente ciertamente tienden a la abundancia; Mas todo el que se apresura alocadamente, de cierto va a la pobreza.', 'trabajo'],
    ['Salmos 1:3', 'Será como árbol plantado junto a corrientes de aguas, Que da su fruto en su tiempo, Y su hoja no cae; Y todo lo que hace, prosperará.', 'confianza'],
    ['1 Corintios 13:4', 'El amor es sufrido, es benigno; el amor no tiene envidia, el amor no es jactancioso, no se envanece;', 'amor'],
    ['Filipenses 4:6-7', 'Por nada estéis afanosos, sino sean conocidas vuestras peticiones delante de Dios en toda oración y ruego, con acción de gracias. Y la paz de Dios, que sobrepasa todo entendimiento, guardará vuestros corazones y vuestros pensamientos en Cristo Jesús.', 'descanso'],
    ['Proverbios 15:22', 'Los pensamientos son frustrados donde no hay consejo; Mas en la multitud de consejeros se afirman.', 'trabajo'],
    ['Romanos 15:13', 'Y el Dios de esperanza os llene de todo gozo y paz en el creer, para que abundéis en esperanza por el poder del Espíritu Santo.', 'fe'],
    ['Lucas 6:38', 'Dad, y se os dará; medida buena, apretada, remecida y rebosando darán en vuestro regazo; porque con la misma medida con que medís, os volverán a medir.', 'amor'],
    ['Salmos 46:10', 'Estad quietos, y conoced que yo soy Dios;', 'descanso'],
    ['Josué 1:8', 'Nunca se apartará de tu boca este libro de la ley, sino que de día y de noche meditarás en él, para que guardes y hagas conforme a todo lo que en él está escrito; porque entonces harás prosperar tu camino, y todo te saldrá bien.', 'trabajo'],
    ['Juan 14:27', 'La paz os dejo, mi paz os doy; yo no os la doy como el mundo la da. No se turbe vuestro corazón, ni tenga miedo.', 'confianza'],
    ['Salmos 118:24', 'Este es el día que hizo Jehová; Nos gozaremos y alegraremos en él.', 'fe'],
    ['2 Corintios 9:8', 'Y poderoso es Dios para hacer que abunde en vosotros toda gracia, a fin de que, teniendo siempre en todas las cosas todo lo suficiente, abundéis para toda buena obra;', 'trabajo'],
    ['Salmos 62:1', 'En Dios solamente está acallada mi alma; De él viene mi salvación.', 'descanso'],
    ['Proverbios 3:9-10', 'Honra a Jehová con tus bienes, Y con las primicias de todos tus frutos; Y serán llenos tus graneros con abundancia, Y tus lagares rebosarán de mosto.', 'trabajo'],
    ['Salmos 90:17', 'Sea la luz de Jehová nuestro Dios sobre nosotros, Y la obra de nuestras manos confirma sobre nosotros; Sí, la obra de nuestras manos confirma.', 'confianza'],
  ];
  const PARA_HOY = {
    trabajo: ['Pongamos hoy cada creativo, cada campaña y cada venta en manos de Dios y hagámoslo con excelencia.', 'Trabajemos con diligencia y de corazón: el crecimiento de IdeaLab viene de Él.'],
    confianza: ['Si una campaña no sale como esperamos, confiemos: Él endereza el camino.', 'Hoy decidimos confiar en Dios antes que en los números.'],
    fe: ['Con fe damos el siguiente paso: testear, mejorar y crecer.', 'Lo que hoy parece difícil, con Dios es posible.'],
    amor: ['Tratemos hoy a cada cliente y a cada compañero como queremos ser tratados.', 'El amor a Dios se nota en cómo servimos a los demás.'],
    descanso: ['Hagamos nuestra parte y descansemos en Él: Dios tiene cuidado de nosotros.', 'Respira: no todo depende de ti. Él sostiene a IdeaLab.'],
  };
  const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  const delDia = () => { const d = Math.floor(Date.parse(hoy() + 'T12:00:00Z') / 864e5); const v = V[(d * 7) % V.length]; const r = PARA_HOY[v[2]]; return { ref: v[0], texto: v[1], tema: v[2], hoy: r[d % r.length] }; };
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const caja = document.getElementById('palabra');
  if (!caja) return;
  const mostrar = () => {
    const p = delDia();
    document.getElementById('pl-texto').textContent = '«' + p.texto + '»';
    document.getElementById('pl-ref').textContent = p.ref + ' · RVR1960';
    document.getElementById('pl-hoy').textContent = p.hoy;
    caja.hidden = false; requestAnimationFrame(() => caja.classList.add('on'));
    if (window.onyBot3D) window.onyBot3D.accion('saludar');
  };
  const cerrar = () => { caja.classList.remove('on'); setTimeout(() => { caja.hidden = true; }, 250); LS.set('ony_palabra', hoy()); if (window.idealabOnyVida) window.idealabOnyVida.hablar('¡Amén! Que Dios bendiga tu día 🙏', 2600); };
  document.getElementById('pl-amen').addEventListener('click', cerrar);
  caja.addEventListener('click', (e) => { if (e.target === caja) cerrar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !caja.hidden) cerrar(); });
  // Una vez al día por dispositivo, cuando ya entró a la app
  const intentar = () => {
    const l = document.getElementById('ag-login');
    if (l && !l.hidden) { setTimeout(intentar, 2000); return; }
    if (LS.get('ony_palabra') !== hoy()) setTimeout(mostrar, 1800);
  };
  if (document.readyState === 'complete') intentar(); else window.addEventListener('load', intentar);
  window.idealabPalabra = { mostrar, delDia };
})();
