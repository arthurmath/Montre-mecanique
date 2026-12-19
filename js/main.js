/* Orchestration : rendu, caméra, transitions de chapitres, vue éclatée, interactions (survol, clic,
   couronne à faire tourner), synchronisation de la simulation avec les pièces 3D. */
(function (W) {
  'use strict';
  const T = window.THREE;
  const TAU = Math.PI * 2, deg = Math.PI / 180;
  const $ = s => document.querySelector(s);

  function fail(msg) {
    const l = $('#loading');
    l.classList.remove('done');
    l.innerHTML = `<p>${msg}</p>`;
  }

  function start() {
    const t0 = performance.now();
    if (!T || !T.WebGLRenderer) {
      fail("Impossible de charger Three.js : la page a besoin d'une connexion internet (bibliothèque servie par cdn.jsdelivr.net).");
      return;
    }
    const stage = $('#stage');
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      fail("WebGL n'est pas disponible dans ce navigateur : la vue 3D ne peut pas s'afficher.");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    stage.prepend(renderer.domElement);

    const scene = new T.Scene();
    // Studio photo : pièce sombre et quelques boîtes à lumière, pour des reflets contrastés sur l'acier
    function studio() {
      const env = new T.Scene();
      env.add(new T.Mesh(new T.SphereGeometry(60, 32, 16), new T.MeshBasicMaterial({ color: new T.Color(0x3b4458), side: T.BackSide })));
      const panel = (w, h, pos, k, tint = [1, 1, 1]) => {
        const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k * tint[0], k * tint[1], k * tint[2]), side: T.DoubleSide }));
        m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
      };
      panel(70, 34, [0, 42, 4], 2.0);
      panel(16, 56, [-40, 12, 22], 3.4);
      panel(12, 44, [38, 16, -26], 2.6, [0.85, 0.92, 1.1]);
      panel(46, 10, [0, -8, 44], 1.1);
      panel(20, 20, [30, 30, 34], 1.6, [1.1, 1.0, 0.92]);
      return env;
    }
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio(), 0.02).texture;
    scene.environmentIntensity = 1.0;

    const camera = new T.PerspectiveCamera(32, 1, 0.3, 3000);
    const controls = new T.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 6;
    controls.maxDistance = 320;

    const key = new T.DirectionalLight(0xfff1e0, 2.3);
    key.position.set(-45, 130, 70);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 20, far: 420 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 3;
    scene.add(key);
    const fill = new T.DirectionalLight(0xa9c4ff, 0.7);
    fill.position.set(70, 40, -60);
    const rim = new T.DirectionalLight(0xffffff, 0.55);
    rim.position.set(20, -40, -90);
    scene.add(fill, rim);
    const ground = new T.Mesh(new T.PlaneGeometry(900, 900), new T.ShadowMaterial({ opacity: 0.3 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -46;
    ground.receiveShadow = true;
    scene.add(ground);

    /* ---------- Modèle ---------- */
    W.M.init(renderer);
    W.G.init();
    const flip = new T.Group();
    scene.add(flip);
    const mv = W.buildMovement();
    flip.add(mv.root);
    W.buildWatch(mv.root, mv.P);
    const P = mv.P, parts = Object.values(P), L = W.L;
    for (const p of parts) { if (!p.yr) { const b = new T.Box3().setFromObject(p.obj); p.yr = [b.min.y, b.max.y]; } }

    // axes en pointillés de la vue éclatée
    const axisMat = W.M.axis;
    const axes = mv.axes.map(a => {
      const g = new T.BufferGeometry().setFromPoints([new T.Vector3(a.c[0], 0, -a.c[1]), new T.Vector3(a.c[0], 1, -a.c[1])]);
      const line = new T.Line(g, axisMat);
      line.renderOrder = 5;
      mv.root.add(line);
      return { ...a, line, ps: a.ids.map(id => P[id]).filter(Boolean) };
    });

    const sim = new W.Sim();
    const audio = new W.Audio();
    const labels = new W.Labels(stage, $('#leaders'), $('#labels'), camera);
    const chapters = W.chapters();
    const pallet = P.pallet;
    const esc0 = pallet.beta + (Math.abs(L.aEL - sim.s0 * L.alphaMax) < 1e-9 ? 30 : -30) * deg;

    const A = {
      chapters, sim, audio, labels, P, ci: -1, speed: 1, paused: false, winding: false, xray: false,
      explode: 0, rateMax: 0.0012, hovered: null, selected: null, freeMsg: '', freeStart: null,
    };
    const ui = new W.UI(A);

    /* ---------- Opacités, levées et transitions ---------- */
    const BATI_XRAY = new Set(['plate', 'trainBridge', 'barrelBridge', 'palletBridge', 'cock', 'autoBridge', 'rotor', 'barrelCover', 'caseback', 'caseMiddle', 'bezel']);
    function targetOpacity(p, c) {
      if (p.sub === 'habillage') {
        if (p.id === 'dial') return c.show.dial ? 1 : 0;
        if (p.id === 'bracelet') return c.show.bracelet ? 1 : 0;
        return c.show.case ? 1 : 0;
      }
      if (p.sub === 'auto' && !c.show.auto) return 0;
      let o = 1;
      if (c.op && c.op[p.id] !== undefined) o = c.op[p.id];
      else if (c.focus) o = c.focus.includes(p.id) ? 1 : (c.ghost ?? 0.1);
      if (A.xray && BATI_XRAY.has(p.id)) o *= 0.22;
      if (p === pallet && !sim.anchorIn) o = Math.min(o, 0.35);
      return o;
    }
    function refreshTargets() {
      const c = view;
      for (const p of parts) {
        p.opT = targetOpacity(p, c);
        p.liftT = (c.lift && c.lift[p.id]) || 0;
        if (p === pallet && !sim.anchorIn) p.liftT += 9;
      }
    }
    let tw = null, groundT = -46;
    let view = null;                                  // vue affichée : le chapitre courant ou son étape intermédiaire (via)
    const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    // lance la transition vers une vue ; « next » est la vue à enchaîner ensuite
    function moveTo(v, { instant = false, next = null, userE = false } = {}) {
      view = v;
      refreshTargets();
      const t1 = new T.Vector3(...v.cam.target), p1 = new T.Vector3(...v.cam.pos);
      const aspect = stage.clientWidth / Math.max(1, stage.clientHeight);
      if (aspect < 1.2) p1.sub(t1).multiplyScalar(Math.pow(1.2 / aspect, 0.8)).add(t1);   // écran étroit : on recule
      if (instant) {
        for (const p of parts) { p.setOpacity(p.opT); p.lift = p.liftT; }
        camera.position.copy(p1).sub(t1).multiplyScalar(1.7).add(t1);
        controls.target.copy(t1);
        flip.rotation.z = v.flip ? Math.PI : 0;
      }
      tw = { t: 0, dur: reduced ? 0.01 : instant ? 2.4 : 1.7, p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, f0: flip.rotation.z, f1: v.flip ? Math.PI : 0, e0: A.explode, e1: v.explode, userE, next };
    }
    function go(i, instant = false) {
      i = Math.max(0, Math.min(chapters.length - 1, i));
      if (i === A.ci) return;
      const prev = chapters[A.ci];
      if (prev && prev.id === 'echappement' && !sim.anchorIn) { sim.insertAnchor(); A.freeMsg = ''; }
      A.ci = i;
      const c = chapters[i];
      ui.renderChapter(i);
      if (c.speed !== undefined) A.setSpeed(c.speed);
      const labelled = c.labels === 'all' ? parts.filter(p => p.label && p.sub !== 'habillage') : (c.labels || []).map(id => P[id]).filter(Boolean);
      labels.setParts(labelled);
      labels.enabled = c.tags !== false;              // tags masqués par défaut sur certains chapitres (vue éclatée)
      ui.setLabelsUI(labels.enabled);
      A.axesOn = !!c.axes;
      groundT = c.flip ? (c.show.bracelet ? -46 : -12) : -24;
      const via = !instant && !reduced && prev && c.via && c.via.from === prev.id;
      if (via) moveTo({ ...c, ...c.via }, { next: c });
      else moveTo(c, { instant });
      if (location.hash.slice(1) !== c.id) {
        try { history.replaceState(null, '', '#' + c.id); } catch (_) { location.hash = c.id; }
      }
    }
    A.go = go;
    A.setSpeed = s => { A.speed = s; A.paused = false; ui.setSpeedUI(A.speed, A.paused); };
    A.setPaused = v => { A.paused = v; ui.setSpeedUI(A.speed, A.paused); };
    A.setExplode = (v, user) => { A.explode = v; if (user && tw) tw.userE = true; if (!user) ui.setExplodeUI(v); };
    A.setXray = on => { A.xray = on; refreshTargets(); };
    A.setRate = v => { sim.rate = v * A.rateMax; sim.resetDrift(); };
    A.toggleAnchor = () => {
      if (sim.anchorIn) { sim.removeAnchor(); A.freeStart = sim.simTime; A.freeW = sim.w; A.freeMsg = sim.w > 0.01 ? 'Le rouage s\'emballe…' : 'Le ressort est vide : remontez d\'abord.'; }
      else { sim.insertAnchor(); A.freeMsg = ''; }
      refreshTargets();
      ui.syncAnchor();
    };
    A.select = p => { A.selected = p; ui.card(p); };
    window.addEventListener('hashchange', () => {
      const k = chapters.findIndex(c => c.id === location.hash.slice(1));
      if (k >= 0) go(k);
    });

    /* ---------- Pointeur : survol, clic, couronne ---------- */
    const ray = new T.Raycaster(), ndc = new T.Vector2();
    const pickables = parts.flatMap(p => p.pick);
    let lastMove = null, hoverDirty = false, downAt = null, drag = null;
    function pick(x, y) {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      for (const h of ray.intersectObjects(pickables, false)) {
        const p = h.object.userData.part;
        if (p && p.op > 0.5 && p.obj.visible) return p;
      }
      return null;
    }
    stage.addEventListener('pointerdown', e => {
      if (e.target !== renderer.domElement) return;
      if (A.audio.on) A.audio.ensure();
      downAt = { x: e.clientX, y: e.clientY };
      const p = pick(e.clientX, e.clientY);
      if (p && p.id === 'crown') {
        drag = { x: e.clientX, y: e.clientY };
        e.stopPropagation();
        try { renderer.domElement.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
        stage.style.cursor = 'grabbing';
      }
    }, true);
    stage.addEventListener('pointermove', e => {
      if (drag) {
        const dy = e.clientY - drag.y, dx = e.clientX - drag.x;
        drag.x = e.clientX; drag.y = e.clientY;
        sim.wind(Math.max(0, -dy * 1.0 + Math.abs(dx) * 0.25) * 0.09);
        e.stopPropagation();
        return;
      }
      lastMove = { x: e.clientX, y: e.clientY, t: e.target };
      hoverDirty = true;
    }, true);
    window.addEventListener('pointerup', e => {
      if (drag) { drag = null; stage.style.cursor = ''; downAt = null; return; }
      if (downAt && e.target === renderer.domElement && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5) A.select(pick(e.clientX, e.clientY));
      downAt = null;
    });
    stage.addEventListener('pointerleave', () => { lastMove = null; hoverDirty = true; });
    stage.addEventListener('wheel', e => {
      if (e.target !== renderer.domElement) return;
      const p = pick(e.clientX, e.clientY);
      if (p && p.id === 'crown') { e.preventDefault(); e.stopPropagation(); sim.wind(Math.min(80, Math.abs(e.deltaY)) * 0.012); }
    }, { capture: true, passive: false });

    /* ---------- Taille ---------- */
    function resize() {
      const w = stage.clientWidth, h = stage.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    /* ---------- Synchronisation simulation → pièces ---------- */
    const cwRatio = L.Z.ratchet / L.Z.crownWheel;
    function applySim() {
      const s = sim, Tt = s.T;
      P.esc.rot.rotation.y = esc0 - Tt;
      P.fourth.rot.rotation.y = Tt / 12;
      P.third.rot.rotation.y = -Tt / 90;
      P.center.rot.rotation.y = Tt / 720;
      const drum = -Tt / 5400;
      P.barrel.rot.rotation.y = drum;
      P.barrelCover.rot.rotation.y = drum;
      P.arbor.rot.rotation.y = s.arbor;
      P.ratchet.rot.rotation.y = s.arbor;
      P.mainspring.spring.update(s.w);
      P.mainspring.rot.rotation.y = s.arbor + TAU * P.mainspring.spring.turns(s.w);
      P.crownWheel.rot.rotation.y = -s.arbor * cwRatio;
      P.click.rot.rotation.y = s.clickLift() * 0.16;
      for (const id of ['crown', 'stem', 'windPinion', 'slidingPinion']) P[id].rot.rotation.x = -s.crown;
      pallet.rot.rotation.y = pallet.beta + (s.anchorIn ? s.alpha : 0);
      P.roller.rot.rotation.y = s.thb;
      P.balance.rot.rotation.y = s.thb;
      P.hairspring.spring.update(s.thb);
      const h = s.hands();
      P.secondsHand.rot.rotation.y = h.s;
      P.minuteHand.rot.rotation.y = h.m;
      P.cannon.rot.rotation.y = h.m;
      P.hourHand.rot.rotation.y = h.h;
      P.hourWheel.rot.rotation.y = h.h;
      P.minuteWheel.rot.rotation.y = -h.m * (L.Z.cannon / L.Z.minuteWheel);
      P.cock.raquette.rotation.y = -(s.rate / A.rateMax) * 0.22;
    }

    /* ---------- Boucle ---------- */
    let last = performance.now(), tRead = 0, firstFrame = true, wasFree = false;
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;

      if (A.winding) sim.wind(TAU * 2.0 * dt);
      sim.step(dt, A.paused ? 0 : A.speed);

      // vidage du rouage sans ancre
      if (sim.mode === 'free') {
        wasFree = true;
        if (sim.w <= 0 && A.freeStart !== null) {
          const secs = sim.simTime - A.freeStart;
          A.freeMsg = `${Math.round(A.freeW * L.reserveH)} h de réserve vidées en ${secs.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s !`;
          A.freeStart = null;
          ui.syncAnchor();
        }
      } else if (wasFree) { wasFree = false; }
      audio.setWhir(sim.mode === 'free' ? sim.omega / 34000 : 0);
      for (const ev of sim.events) {
        if (ev === 'click') audio.click();
        else if (!A.paused && A.speed <= 2) audio.tick(ev);
      }
      sim.events.length = 0;

      applySim();

      // transition de chapitre
      if (tw) {
        tw.t = Math.min(1, tw.t + dt / tw.dur);
        const k = W.easeInOut(tw.t);
        camera.position.lerpVectors(tw.p0, tw.p1, k);
        controls.target.lerpVectors(tw.t0, tw.t1, k);
        flip.rotation.z = W.lerp(tw.f0, tw.f1, k);
        if (!tw.userE) { A.explode = W.lerp(tw.e0, tw.e1, k); ui.setExplodeUI(A.explode); }
        if (tw.t >= 1) { const { next, userE } = tw; tw = null; if (next) moveTo(next, { userE }); }
      }
      ground.position.y += (groundT - ground.position.y) * Math.min(1, dt * 3);

      // opacités, levées, éclatement
      const e = A.explode, kOp = Math.min(1, dt * 3.2), kL = Math.min(1, dt * 4);
      for (const p of parts) {
        if (Math.abs(p.op - p.opT) > 0.002) p.setOpacity(p.op + (p.opT - p.op) * kOp);
        else if (p.op !== p.opT) p.setOpacity(p.opT);
        p.lift += (p.liftT - p.lift) * kL;
        p.obj.position.y = e * p.ex + p.lift;
        p.obj.position.x = (p.c ? p.c[0] : 0) + e * p.exX;
      }
      const axOp = A.axesOn ? W.smooth((e - 0.05) / 0.4) * 0.75 : 0;
      axisMat.opacity += (axOp - axisMat.opacity) * kOp;
      for (const a of axes) {
        a.line.visible = axisMat.opacity > 0.01;
        if (!a.line.visible) continue;
        let y0 = Infinity, y1 = -Infinity;
        for (const p of a.ps) { if (p.op < 0.05) continue; y0 = Math.min(y0, p.yr[0] + p.obj.position.y); y1 = Math.max(y1, p.yr[1] + p.obj.position.y); }
        if (!isFinite(y0)) { a.line.visible = false; continue; }
        const pos = a.line.geometry.attributes.position;
        pos.setY(0, y0 - 0.6); pos.setY(1, y1 + 0.6); pos.needsUpdate = true;
        a.line.computeLineDistances();
      }

      controls.update();

      // survol
      if (hoverDirty && !drag) {
        hoverDirty = false;
        const p = lastMove && lastMove.t === renderer.domElement ? pick(lastMove.x, lastMove.y) : null;
        A.hovered = p;
        stage.style.cursor = p ? (p.id === 'crown' ? 'grab' : 'pointer') : '';
        ui.tooltip(p, lastMove ? lastMove.x : 0, lastMove ? lastMove.y : 0);
      }
      for (const p of parts) {
        const g = (A.hovered === p ? 0.3 : 0) + (A.selected === p ? 0.22 : 0);
        if (g !== p._g) { p._g = g; p.setGlow(new T.Color(W.SUBS[p.sub].color), g); }
      }

      labels.update(A.hovered ? A.hovered.id : A.selected ? A.selected.id : null);
      tRead += dt;
      if (tRead > 0.1) { tRead = 0; ui.readouts(); }
      if (chapters[A.ci].phase) ui.phase(sim.anchorIn && sim.mode === 'run' ? sim.phase : -1);

      renderer.render(scene, camera);
      if (firstFrame) { firstFrame = false; $('#loading').classList.add('done'); W.bootMs = Math.round(performance.now() - t0); }
    }

    ui.setSpeedUI(A.speed, A.paused);
    const k0 = chapters.findIndex(c => c.id === location.hash.slice(1));
    go(k0 >= 0 ? k0 : 0, true);
    requestAnimationFrame(frame);
    Object.assign(A, { camera, controls, renderer, scene });
    W.app = A;
  }

  try { start(); } catch (err) {
    console.error(err);
    fail("Une erreur a empêché l'affichage de la montre. Ouvrez la console du navigateur pour le détail.");
  }
})(window.W);
