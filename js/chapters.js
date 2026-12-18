/* Chapitres du parcours : texte, cadrage de caméra (coordonnées monde), retournement, écartement,
   pièces mises en avant, vitesse du temps. flip = 1 : cadran vers le haut ; flip = 0 : côté ponts. */
(function (W) {
  'use strict';
  const L = W.L;
  // position monde d'un point du plan du mouvement selon le retournement
  const wp = (c, y, flip) => flip ? [-c[0], -y, -c[1]] : [c[0], y, -c[1]];
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

  const loopSVG = `
<svg class="loop" viewBox="0 0 360 178" role="img" aria-label="Chaîne : ressort, rouage, échappement et balancier en boucle, rouage vers minuterie et aiguilles">
  <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#cfd9f2"/></marker></defs>
  <g stroke="#cfd9f2" stroke-width="1.6" fill="none">
    <path d="M88 34 H120" marker-end="url(#ar)"/><path d="M200 34 H232" marker-end="url(#ar)"/>
    <path d="M272 52 C 300 70, 300 104, 272 122" marker-end="url(#ar)"/><path d="M232 128 C 214 110, 214 74, 232 56" marker-end="url(#ar)" stroke-dasharray="4 3"/>
    <path d="M160 52 V112" marker-end="url(#ar)"/>
  </g>
  <g>
    <rect x="6" y="16" width="82" height="36" rx="9" fill="#ff8a5b"/><text x="47" y="39" text-anchor="middle" fill="#0a1636" style="fill:#0a1636">Ressort</text>
    <rect x="120" y="16" width="80" height="36" rx="9" fill="#f2c14e"/><text x="160" y="39" text-anchor="middle" style="fill:#0a1636">Rouage</text>
    <rect x="232" y="16" width="122" height="36" rx="9" fill="#ff3d7f"/><text x="293" y="39" text-anchor="middle" style="fill:#fff">Échappement</text>
    <rect x="232" y="114" width="122" height="36" rx="9" fill="#3fd6c2"/><text x="293" y="137" text-anchor="middle" style="fill:#0a1636">Balancier-spiral</text>
    <rect x="104" y="114" width="112" height="36" rx="9" fill="#8fb4ff"/><text x="160" y="137" text-anchor="middle" style="fill:#0a1636">Minuterie</text>
    <text class="t2" x="300" y="92">impulsions</text><text class="t2" x="186" y="92">rythme</text>
    <text class="t2" x="166" y="170" text-anchor="middle">aiguilles</text>
  </g>
</svg>`;

  const subsList = `<div class="subs">${['energie', 'rouage', 'echappement', 'balancier', 'minuterie'].map(k => {
    const s = W.SUBS[k];
    return `<button data-go="${k}" style="--c:${s.color}"><b>${s.n}</b><span>${s.name}<small>${s.long}</small></span></button>`;
  }).join('')}</div>`;

  W.chapters = () => {
    const ESCmid = mid(L.ESC, L.PAL);
    const tEsc = wp(ESCmid, 1.0, 0), tBal = wp(L.BAL, 1.9, 0);
    const tBar = wp([-12.2, 3.0], 1.8, 0);
    return [
      {
        id: 'montre', nav: 'La montre', flip: 1, explode: 0, speed: 1,
        cam: { pos: [28, 136, 72], target: [0, -10, -1] },
        show: { case: 1, bracelet: 1, dial: 1, auto: 1 },
        labels: ['crown', 'dial', 'balance', 'barrel'],
        html: `
<h2>Une montre, un oscillateur</h2>
<p class="lede">Une montre mécanique est un oscillateur harmonique entretenu.</p>
<p>Un ressort stocke de l'énergie, un oscillateur bat à fréquence fixe, et un mécanisme distribue cette énergie par petites impulsions régulières. Le tout se décompose en cinq sous-systèmes, que l'on va démonter un par un.</p>
<p>Le modèle s'inspire de la Copilote 308G161 de Pierre Lannier et de son calibre Seagull TY2809. C'est une reconstitution pédagogique : formes et nombres de dents sont simplifiés, les vitesses et la fréquence sont celles du vrai calibre.</p>
<div class="specs">
  <div><b>43 mm</b><span>boîtier tonneau acier</span></div>
  <div><b>Squelette</b><span>cadran bleu soleillé</span></div>
  <div><b>TY2809</b><span>calibre automatique Seagull</span></div>
  <div><b>42 h</b><span>réserve de marche</span></div>
</div>
<p class="hint">Faites pivoter la montre à la souris : les aiguilles donnent l'heure réelle. Tournez la couronne en glissant dessus de bas en haut, ou maintenez « Remonter ».</p>
${subsList}`,
      },
      {
        id: 'calibre', nav: 'Le calibre', flip: 0, explode: 0, speed: 1,
        cam: { pos: [-10, 70, 40], target: [-5, 1.5, 1.5] },
        show: { case: 0, bracelet: 0, dial: 0, auto: 1 },
        labels: ['rotor', 'balance', 'cock', 'ratchet', 'trainBridge', 'crown'],
        html: `
<h2>Le calibre Seagull TY2809</h2>
<p class="lede">On retourne la montre et on retire la boîte.</p>
<p>Côté fond apparaissent les ponts sablés aux vis bleuies, le balancier doré sous son coq et la masse oscillante squelettée. Ce calibre automatique de Tianjin Seagull est ajouré : on voit son fonctionnement des deux côtés.</p>
<div class="specs">
  <div><b>30,95 mm</b><span>diamètre</span></div>
  <div><b>≈ 4,7 mm</b><span>épaisseur</span></div>
  <div><b>21 rubis</b><span>pivots et palettes</span></div>
  <div><b>21 600 A/h</b><span>3 Hz, 6 « tic » par seconde</span></div>
</div>
<p>La masse oscillante est montrée mais pas encore animée : dans cette version, on remonte la montre uniquement à la couronne.</p>
${subsList}`,
      },
      {
        id: 'eclate', nav: 'Vue éclatée', flip: 0, explode: 1, speed: 1,
        cam: { pos: [84, 40, 94], target: [-1, 4.5, 0] },
        show: { case: 0, bracelet: 0, dial: 1, auto: 1 },
        labels: 'all', axes: true,
        html: `
<h2>Vue éclatée</h2>
<p class="lede">Chaque étage s'écarte le long de l'axe de la montre.</p>
<p>De haut en bas : la masse oscillante et son pont, le coq et les ponts, le spiral et le balancier, l'ancre, les roues du rouage et le barillet, la platine, puis côté cadran la minuterie, le cadran et les aiguilles.</p>
<p>Les pointillés matérialisent les axes : chaque roue pivote entre la platine et un pont, dans des rubis qui réduisent le frottement.</p>
<p class="hint">Réglez l'écartement avec le curseur « Éclaté ». Survolez une pièce pour la nommer, cliquez pour en savoir plus : le mécanisme continue de tourner pendant l'éclatement.</p>`,
      },
      {
        id: 'energie', sub: 'energie', nav: 'Barillet', flip: 0, explode: 0, speed: 1,
        cam: { pos: plus(tBar, [-2, 50, 25]), target: tBar },
        show: { case: 0, bracelet: 0, dial: 0, auto: 0 },
        focus: ['crown', 'stem', 'windPinion', 'slidingPinion', 'crownWheel', 'ratchet', 'click', 'barrel', 'barrelCover', 'mainspring', 'arbor'],
        lift: { barrelCover: 5.5 }, op: { barrelCover: 0.4, ratchet: 0.22, center: 0.3 },
        labels: ['crown', 'stem', 'crownWheel', 'ratchet', 'click', 'mainspring', 'barrel', 'barrelCover'],
        html: `
<h2><span class="n">①</span> Le barillet</h2>
<p class="lede">La source d'énergie</p>
<p>Un ressort spiral en acier, le <strong>ressort moteur</strong>, est enroulé dans un tambour appelé <strong>barillet</strong>. Remonter la montre revient à tendre ce ressort, soit avec la couronne, soit avec une masse oscillante dans une montre automatique. En se détendant, il fait tourner le barillet avec un couple à peu près constant.</p>
<p class="hint">Tournez la couronne : glissez dessus de bas en haut, utilisez la molette, ou maintenez « Remonter ». Le ressort s'enroule serré autour de l'arbre.</p>
<div class="live">
  <div><b data-live="reserve">—</b><span>réserve de marche</span></div>
  <div><b data-live="torque">—</b><span>couple disponible</span></div>
  <div><b data-live="energy">—</b><span>énergie stockée (ordre de grandeur)</span></div>
  <div><b data-live="crown">—</b><span>tours de couronne</span></div>
</div>
<p>Le trajet du remontage : couronne → tige → pignon coulant → pignon de remontoir → roue de couronne → <strong>rochet</strong> → arbre du barillet. Le <strong>cliquet</strong> saute de dent en dent (le « clic-clic ») et empêche le rochet de revenir en arrière.</p>
<p>La réserve de marche est typiquement de 40 à 80 heures : 42 h ici. La puissance en jeu est minuscule, de l'ordre du microwatt : environ 2 µW en moyenne. À pleine charge, une bride glissante laisse le ressort patiner dans le tambour, on ne peut donc pas trop remonter.</p>`,
      },
      {
        id: 'rouage', sub: 'rouage', nav: 'Rouage', flip: 0, explode: 0, speed: 60,
        cam: { pos: [22, 46, 40], target: [0.4, 1.2, 0.6] },
        show: { case: 0, bracelet: 0, dial: 0, auto: 0 },
        focus: ['barrel', 'mainspring', 'barrelCover', 'arbor', 'center', 'third', 'fourth', 'esc'],
        labels: ['barrel', 'center', 'third', 'fourth', 'esc'],
        html: `
<h2><span class="n">②</span> Le rouage</h2>
<p class="lede">La transmission</p>
<p>Une série de roues dentées et de pignons, appelée <strong>rouage de finissage</strong>, transmet le mouvement du barillet. Chaque étage multiplie la vitesse et divise le couple.</p>
<div class="chain">
  <div class="row"><b>Barillet</b><em>1 tour / 7 h 30</em><small>75 dents → pignon de centre 10 ailes : × 7,5</small><div class="bar"><i style="width:4%"></i></div></div>
  <div class="row"><b>Roue de centre</b><em>1 tour / h</em><small>80 dents → pignon moyen 10 ailes : × 8</small><div class="bar"><i style="width:28%"></i></div></div>
  <div class="row"><b>Roue moyenne</b><em>1 tour / 7 min 30 s</em><small>75 dents → pignon de secondes 10 ailes : × 7,5</small><div class="bar"><i style="width:52%"></i></div></div>
  <div class="row"><b>Roue de secondes</b><em>1 tour / min</em><small>72 dents → pignon d'échappement 6 ailes : × 12</small><div class="bar"><i style="width:76%"></i></div></div>
  <div class="row"><b>Roue d'échappement</b><em>1 tour / 5 s</em><small>12 tours par minute, 5 400 fois plus vite que le barillet</small><div class="bar"><i style="width:100%"></i></div></div>
</div>
<p>Le barillet fait environ un tour toutes les 7 à 8 heures, alors que la roue d'échappement en fait plusieurs par minute. Si rien ne la freinait, cette chaîne se dérouerait en quelques secondes.</p>
<div class="ctl"><button class="btn primary" id="anchor-btn">Retirer l'ancre</button><span id="anchor-msg"></span></div>
<p class="hint">Passez en ×3600 pour voir tourner le barillet lui-même. Les nombres de dents sont ceux de ce modèle : ils donnent les vraies vitesses, sans être relevés sur le calibre.</p>`,
      },
      {
        id: 'echappement', sub: 'echappement', nav: 'Échappement', flip: 0, explode: 0, speed: 0.025,
        cam: { pos: plus(tEsc, [-3.5, 18, 8]), target: tEsc },
        show: { case: 0, bracelet: 0, dial: 0, auto: 0 },
        focus: ['esc', 'pallet', 'roller'], ghost: 0.03, op: { balance: 0.2, plate: 0.12 },
        labels: ['esc', 'pallet', 'roller'], phase: true,
        html: `
<h2><span class="n">③</span> L'échappement</h2>
<p class="lede">Le frein régulé</p>
<p>C'est l'élément central. L'<strong>échappement à ancre suisse</strong>, le plus répandu, comporte deux pièces :</p>
<ul>
  <li>la <strong>roue d'échappement</strong>, dernière roue du rouage, avec des dents en forme de crochet ;</li>
  <li>l'<strong>ancre</strong>, une pièce qui bascule et porte deux palettes en rubis.</li>
</ul>
<p>L'ancre bloque la roue, puis la libère d'une dent à chaque oscillation, et la bloque à nouveau. Le « tic-tac » est le bruit de ces blocages. L'échappement remplit deux rôles opposés :</p>
<ul>
  <li>il découpe l'énergie du ressort en paquets discrets ;</li>
  <li>à chaque libération, la dent de la roue glisse sur le plan incliné d'une palette et rend une petite <strong>impulsion</strong> à l'oscillateur, ce qui compense ses pertes par frottement.</li>
</ul>
<div class="live">
  <div><b data-live="beats">—</b><span>alternances depuis l'ouverture</span></div>
  <div><b data-live="locked">—</b><span>du temps, la roue est bloquée</span></div>
</div>
<p class="hint">Au ralenti ×1/40, suivez les phases affichées en haut de la vue. Activez le son pour entendre le tic-tac, puis repassez en ×1.</p>`,
      },
      {
        id: 'balancier', sub: 'balancier', nav: 'Balancier', flip: 0, explode: 0, speed: 0.2,
        cam: { pos: plus(tBal, [-9, 22, 15]), target: tBal },
        show: { case: 0, bracelet: 0, dial: 0, auto: 0 },
        focus: ['balance', 'hairspring', 'roller', 'cock', 'pallet'], op: { cock: 0.4, pallet: 0.55 },
        labels: ['balance', 'hairspring', 'cock', 'roller'],
        html: `
<h2><span class="n">④</span> Le balancier-spiral</h2>
<p class="lede">La référence de temps</p>
<p>Un anneau lesté, le <strong>balancier</strong>, est relié à un ressort <strong>spiral</strong> très fin. C'est un oscillateur de torsion classique. Une fréquence courante est 28 800 alternances par heure, soit 4 Hz ; le TY2809 bat à 21 600 alternances par heure, soit 3 Hz.</p>
<div class="formula">T = 2π √(I / k)<small>I : inertie du balancier · k : raideur du spiral</small></div>
<p>On peut le voir comme une boucle de rétroaction : le balancier impose le rythme à l'ancre, et l'ancre lui rend juste assez d'énergie pour qu'il ne s'amortisse pas.</p>
${loopSVG}
<div class="ctl">
  <label>Raquette (longueur active du spiral)
    <input type="range" id="rate" min="-1" max="1" step="0.01" value="0">
    <span class="ends"><span>Retard</span><span>Avance</span></span>
  </label>
</div>
<div class="live">
  <div><b data-live="rate">—</b><span>marche par jour</span></div>
  <div><b data-live="freq">—</b><span>fréquence</span></div>
  <div><b data-live="drift">—</b><span>écart accumulé</span></div>
  <div><b data-live="amp">—</b><span>amplitude</span></div>
</div>
<p class="hint">Déplacez la raquette puis passez en ×3600 : l'écart avec l'heure exacte s'accumule à vue d'œil. L'amplitude baisse aussi quand le ressort se détend.</p>`,
      },
      {
        id: 'minuterie', sub: 'minuterie', nav: 'Minuterie', flip: 1, explode: 0, speed: 60,
        cam: { pos: [-11.5, 27, 21], target: [0.6, 2.2, -0.6] },
        show: { case: 0, bracelet: 0, dial: 0, auto: 0 },
        focus: ['cannon', 'minuteWheel', 'hourWheel', 'hourHand', 'minuteHand', 'secondsHand', 'center', 'fourth'], op: { plate: 0.32, center: 0.4, fourth: 0.4 },
        labels: ['cannon', 'minuteWheel', 'hourWheel', 'hourHand', 'minuteHand', 'secondsHand'],
        html: `
<h2><span class="n">⑤</span> La minuterie</h2>
<p class="lede">L'affichage</p>
<p>Le rouage tourne à une vitesse fixée par l'échappement. Il suffit alors de choisir les rapports d'engrenage pour qu'un axe fasse un tour par heure : c'est l'aiguille des minutes. Un petit train de démultiplication, la <strong>minuterie</strong>, réduit ensuite ce mouvement par 12 pour l'aiguille des heures.</p>
<div class="chain">
  <div class="row"><b>Chaussée → roue de minuterie</b><em>÷ 3</em><small>12 dents → 36 dents</small></div>
  <div class="row"><b>Pignon de minuterie → roue des heures</b><em>÷ 4</em><small>10 ailes → 40 dents</small></div>
  <div class="row"><b>Total</b><em>÷ 12</em><small>1 tour par heure devient 1 tour en 12 heures</small></div>
</div>
<p>Au centre, trois axes concentriques : la trotteuse sur l'axe de la roue de secondes, les minutes sur la chaussée, les heures sur la roue des heures. La chaussée est montée à frottement sur la roue de centre : c'est ce qui permet de mettre la montre à l'heure sans bloquer le rouage.</p>
<p class="hint">En ×60, l'aiguille des minutes fait un tour par minute : il en faut douze pour un tour de l'aiguille des heures.</p>`,
      },
      {
        id: 'synthese', nav: 'Synthèse', flip: 1, explode: 0, speed: 1,
        cam: { pos: [-38, 128, 92], target: [0, -8, 3] },
        show: { case: 1, bracelet: 1, dial: 1, auto: 1 },
        labels: [],
        html: `
<h2>Tout s'enchaîne</h2>
<p class="lede">De la couronne aux aiguilles, une boucle entretenue.</p>
${loopSVG}
<ul>
  <li><strong>Barillet</strong> : le ressort armé fournit un couple presque constant pendant 42 h.</li>
  <li><strong>Rouage</strong> : il multiplie la vitesse par 5 400 jusqu'à la roue d'échappement.</li>
  <li><strong>Échappement</strong> : il bloque et libère la roue, une demi-dent par alternance, et pousse le balancier.</li>
  <li><strong>Balancier-spiral</strong> : il bat 3 fois par seconde et fixe le rythme de tout le reste.</li>
  <li><strong>Minuterie</strong> : elle divise par 12 le tour d'heure de la roue de centre.</li>
</ul>
<p>Prochaine étape : le remontage automatique, où la masse oscillante remplace la couronne.</p>
<p class="hint">Remontez à fond puis passez en ×3600 : les 42 heures de réserve défilent en 42 secondes, jusqu'à l'arrêt du balancier.</p>`,
      },
    ];
  };
  W.wp = wp;
})(window.W);
