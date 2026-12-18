/* Anatomie d'une montre mécanique — noyau : utilitaires, sous-systèmes, cotes du mouvement, registre des pièces.
   Unité : le millimètre. Repère du mouvement : +Y vers le fond (côté ponts), -Y vers le cadran.
   Les plans sont dessinés « vus côté ponts » en coordonnées 2D (xs, ys) avec xs = x et ys = -z :
   ys pointe vers 12 h, la couronne (3 h) est du côté -x. */
window.W = window.W || {};
(function (W) {
  'use strict';
  const T = window.THREE;
  const deg = Math.PI / 180, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const norm = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

  Object.assign(W, {
    deg, TAU, clamp, norm,
    lerp: (a, b, t) => a + (b - a) * t,
    smooth: t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); },
    easeInOut: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    P3: (p, y = 0) => new T.Vector3(p[0], y, -p[1]),
    dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
    angle: (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]),
    add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k],
    dir: a => [Math.cos(a), Math.sin(a)],
    lerp2: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
  });

  /* ---------- Les cinq sous-systèmes (+ bâti, automatique, habillage) ---------- */
  W.SUBS = {
    energie:     { n: 1, name: 'Barillet', long: "Source d'énergie", color: '#ff8a5b' },
    rouage:      { n: 2, name: 'Transmission', long: 'Rouages', color: '#f2c14e' },
    echappement: { n: 3, name: 'Échappement', long: 'Frein régulé', color: '#ff3d7f' },
    balancier:   { n: 4, name: 'Balancier-spiral', long: 'Référence de temps', color: '#3fd6c2' },
    minuterie:   { n: 5, name: 'Minuterie', long: 'Affichage', color: '#8fb4ff' },
    bati:        { name: 'Bâti', long: 'Platine, ponts et rubis', color: '#c9d1dd' },
    auto:        { name: 'Automatique', long: 'Masse oscillante, non animée ici', color: '#c3a6ff' },
    habillage:   { name: 'Habillage', long: 'Boîte, cadran et bracelet', color: '#e7ecf4' },
  };

  /* ---------- Cotes du mouvement TY2809 (modèle pédagogique) ---------- */
  const L = W.L = {};
  L.R = 15.45;                                   // Ø 30,9 mm
  L.Z = {
    barrel: 75, centerPinion: 10, center: 80, thirdPinion: 10, third: 75, fourthPinion: 10,
    fourth: 72, escPinion: 6, esc: 15, ratchet: 60, crownWheel: 30, windPinion: 16,
    cannon: 12, minuteWheel: 36, minutePinion: 10, hourWheel: 40,
  };
  L.C = [0, 0];

  // Barillet → pignon de centre (×7,5)
  L.BAR = [-3.6, 5.4];
  const dBC = Math.hypot(L.BAR[0], L.BAR[1]);
  L.rBarrel = dBC * 75 / 85;
  L.rCenterPinion = dBC * 10 / 85;

  // Roue de centre → pignon moyen (×8) ; roue moyenne → pignon de secondes (×7,5)
  const d23 = 4.9;
  L.THIRD = (() => { const n = norm([-1.9, -4.52]); return [n[0] * d23, n[1] * d23]; })();
  L.rCenter = d23 * 80 / 90; L.rThirdPinion = d23 * 10 / 90;
  L.rThird = d23 * 75 / 85;  L.rFourthPinion = d23 * 10 / 85;

  // Roue de secondes (au centre, secondes directes) → pignon d'échappement (×12)
  L.rFourth = 4.35; L.rEscPinion = 4.35 * 6 / 72;
  const dFE = L.rFourth + L.rEscPinion;

  // Échappement à ancre suisse et balancier
  L.rEsc = 2.25;                                  // rayon de pointe des dents
  L.dEP = L.rEsc / Math.cos(30 * deg);            // entraxe roue / ancre (palettes tangentes)
  L.rRoller = 0.62;                               // rayon de la cheville de plateau
  L.dPB = 3.52;                                   // entraxe ancre / balancier
  L.fork = L.dPB - L.rRoller;                     // longueur de la fourchette
  L.BAL = [6.788, -6.788];
  L.rBal = 4.6;
  const Rb = Math.hypot(L.BAL[0], L.BAL[1]), D = L.dEP + L.dPB;
  const cosD = (Rb * Rb + dFE * dFE - D * D) / (2 * Rb * dFE);
  const aE = Math.atan2(L.BAL[1], L.BAL[0]) + Math.acos(clamp(cosD, -1, 1));
  L.ESC = [dFE * Math.cos(aE), dFE * Math.sin(aE)];
  L.uEP = norm([L.BAL[0] - L.ESC[0], L.BAL[1] - L.ESC[1]]);
  L.PAL = W.add(L.ESC, L.uEP, L.dEP);
  L.alphaMax = 5.3 * deg;                         // demi-course de l'ancre (butées)

  // Minuterie (côté cadran)
  L.MW = [-1.72, 1.72];

  // Remontoir : couronne → pignon de remontoir → roue de couronne → rochet (arbre de barillet)
  L.rRatchet = 4.3;
  L.rCrownWheel = L.rRatchet * L.Z.crownWheel / L.Z.ratchet;
  const dRC = L.rRatchet + L.rCrownWheel, cwy = L.rCrownWheel - 0.3;
  L.CW = [L.BAR[0] - Math.sqrt(dRC * dRC - (cwy - L.BAR[1]) ** 2), cwy];
  L.stemY = 1.6;
  L.rWindPinion = 0.95;
  L.windRatio = L.Z.windPinion / L.Z.ratchet;     // tours d'arbre par tour de couronne (16/60)
  L.reserveH = 42;                                // réserve de marche annoncée
  L.barrelH = 7.5;                                // période du barillet (h)
  L.Nwind = L.reserveH / L.barrelH;               // tours de barillet sur toute la réserve (5,6)
  L.crownX = -20.4;                               // face intérieure de la couronne
  L.S = 3.8;                                      // pas d'écartement de la vue éclatée (mm)

  // Hauteurs [bas, haut] le long de l'axe (Y)
  L.H = {
    plate: [-1.4, 0],
    center: [0.08, 0.22], centerPinion: [0.3, 0.62],
    barrel: [0.3, 1.8],
    third: [0.72, 0.86], thirdPinion: [0.05, 0.25],
    fourth: [1.9, 2.04], fourthPinion: [0.7, 0.88],
    esc: [0.95, 1.08], escPinion: [1.87, 2.07],
    pallet: [0.95, 1.08],
    roller: [0.9, 1.12],
    balance: [1.5, 1.8],
    hair: [2.03, 2.12],
    bridge: [2.15, 2.55],
    palletBridge: [1.2, 1.42],
    ratchet: [2.57, 2.82],
    cock: [2.48, 2.9],
    autoBridge: [3.0, 3.28],
    rotor: [3.42, 3.82],
    cannon: [-2.95, -1.45], cannonTeeth: [-1.78, -1.5],
    minuteWheel: [-1.78, -1.62], minutePinion: [-2.14, -1.8],
    hourWheel: [-2.14, -2.0], hourPipe: [-3.02, -2.0],
    dial: [-2.6, -2.36],
    hourHand: [-3.12, -2.99], minuteHand: [-3.45, -3.32], secondsHand: [-3.76, -3.68],
  };

  /* ---------- Registre des pièces ---------- */
  W.parts = new Map();
  W.Part = class {
    constructor(id, o = {}) {
      Object.assign(this, { id, name: id, sub: 'bati', desc: '', ex: 0, exX: 0, label: false, speed: null }, o);
      this.obj = new T.Group();
      this.obj.name = id;
      this.mats = [];
      this.pick = [];
      this.op = 1; this.opT = 1;            // opacité (courante, cible)
      this.lift = 0; this.liftT = 0;        // décalage supplémentaire le long de Y (chapitres)
      this.slide = 0; this.slideT = 0;      // retrait latéral (ancre)
      this.hot = 0;                          // surbrillance
      this.anchor = o.anchor || new T.Vector3();
      this._mm = new Map();
      W.parts.set(id, this);
    }
    own(mat) {
      if (!this._mm.has(mat)) {
        const c = mat.clone();
        c.userData.op = mat.opacity;
        c.userData.tr = mat.transparent;
        c.userData.em = c.emissive ? c.emissive.clone() : null;
        this._mm.set(mat, c);
        this.mats.push(c);
      }
      return this._mm.get(mat);
    }
    add(obj, { pick = true, cast = true, receive = true, to = null } = {}) {
      obj.traverse(m => {
        if (!m.isMesh) return;
        m.material = Array.isArray(m.material) ? m.material.map(x => this.own(x)) : this.own(m.material);
        m.castShadow = cast; m.receiveShadow = receive;
        if (pick) { this.pick.push(m); m.userData.part = this; }
      });
      (to || this.rot || this.obj).add(obj);
      return obj;
    }
    setOpacity(o) {
      this.op = o;
      for (const m of this.mats) {
        const base = m.userData.op, tr = m.userData.tr || o < 0.995;
        m.opacity = base * o;
        if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }   // le programme change (define OPAQUE)
        m.depthWrite = o > 0.55 && !m.userData.tr;
      }
      this.obj.visible = o > 0.004;
    }
    setGlow(color, k) {
      for (const m of this.mats) {
        if (!m.emissive) continue;
        m.emissive.copy(m.userData.em || new T.Color(0));
        if (k > 0) m.emissive.lerp(color, k);
      }
    }
  };
})(window.W);
