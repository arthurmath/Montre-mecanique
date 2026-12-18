/* Générateurs de formes : engrenages à denture ogivale, pignons, roue d'échappement à dents « en crochet »,
   rochet, ponts (enveloppes convexes de cercles), vis, rubis. Les formes 2D sont en coordonnées (xs, ys)
   puis extrudées le long de +Y entre deux hauteurs. */
(function (W) {
  'use strict';
  const T = window.THREE;
  const G = W.G = {};
  const TAU = Math.PI * 2, deg = Math.PI / 180;
  const pol = (r, a, c = [0, 0]) => new T.Vector2(c[0] + r * Math.cos(a), c[1] + r * Math.sin(a));
  G.pol = pol;

  /* ---------- Outils 2D ---------- */
  G.circlePts = (c, r, n = 40) => Array.from({ length: n }, (_, i) => pol(r, i / n * TAU, c));

  G.hull = function (circles, seg = 32) {
    const p = [];
    for (const [x, y, r] of circles) for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU; p.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
    }
    p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    lo.pop(); up.pop();
    return lo.concat(up).map(q => new T.Vector2(q[0], q[1]));
  };

  // Lissage de Chaikin (coins arrondis) sur un polygone fermé
  G.chaikin = function (pts, it = 2) {
    for (let k = 0; k < it; k++) {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        out.push(new T.Vector2(a.x * 0.75 + b.x * 0.25, a.y * 0.75 + b.y * 0.25));
        out.push(new T.Vector2(a.x * 0.25 + b.x * 0.75, a.y * 0.25 + b.y * 0.75));
      }
      pts = out;
    }
    return pts;
  };

  G.extrude = function (shape, y0, y1, o = {}) {
    const b = Math.min(o.bevel || 0, (y1 - y0) * 0.3);
    const geo = new T.ExtrudeGeometry(shape, {
      depth: Math.max(0.002, (y1 - y0) - 2 * b),
      bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b,
      bevelSegments: o.bevelSeg || 1, curveSegments: o.curveSeg || 24, steps: 1,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, y0 + b, 0);
    return geo;
  };

  G.annulus = function (rIn, rOut, c = [0, 0], n = 96) {
    const s = new T.Shape(G.circlePts(c, rOut, n));
    if (rIn > 0) s.holes.push(new T.Path(G.circlePts(c, rIn, n)));
    return s;
  };

  G.cyl = function (r, y0, y1, mat, seg = 20, rTop) {
    const m = new T.Mesh(new T.CylinderGeometry(rTop ?? r, r, Math.max(0.001, y1 - y0), seg), mat);
    m.position.y = (y0 + y1) / 2;
    return m;
  };

  /* ---------- Engrenages ---------- */
  G.gearPts = function ({ z, r, addF = 1.25, dedF = 1.5, thick = 0.44, tipN = 4 }) {
    const m = 2 * r / z, ra = r + addF * m, rf = r - dedF * m, p = TAU / z;
    const hw = thick * p / 2, hwr = hw * 1.08, pts = [];
    for (let i = 0; i < z; i++) {
      const a = i * p;
      pts.push(pol(rf, a - p / 2), pol(rf, a - hwr));
      for (let k = 0; k <= tipN; k++) { const t = k / tipN; pts.push(pol(r + (ra - r) * Math.sin(t * Math.PI / 2), a - hw * (1 - t))); }
      for (let k = tipN - 1; k >= 0; k--) { const t = k / tipN; pts.push(pol(r + (ra - r) * Math.sin(t * Math.PI / 2), a + hw * (1 - t))); }
      pts.push(pol(rf, a + hwr));
    }
    return pts;
  };

  G.spokeHoles = function (rRim, rHub, n, w, phase = 0) {
    const holes = [];
    if (rRim - rHub < 0.25) return holes;
    for (let j = 0; j < n; j++) {
      const a0 = phase + j * TAU / n, a1 = a0 + TAU / n;
      const dO = Math.asin(Math.min(0.95, w / 2 / rRim)), dI = Math.asin(Math.min(0.95, w / 2 / rHub));
      if (a1 - a0 - 2 * dI < 0.05) continue;
      const pts = [];
      for (let k = 0; k <= 20; k++) pts.push(pol(rRim, a0 + dO + (a1 - a0 - 2 * dO) * k / 20));
      for (let k = 0; k <= 5; k++) pts.push(pol(rHub, a1 - dI - (a1 - a0 - 2 * dI) * k / 5));
      holes.push(new T.Path(G.chaikin(pts, 2)));
    }
    return holes;
  };

  G.wheel = function (o) {
    const { z, r, y0, y1, spokes = 5, phase = 0, bevel = 0.018 } = o;
    const dedF = o.dedF ?? 1.5, m = 2 * r / z, rf = r - dedF * m;
    const shape = new T.Shape(G.gearPts({ z, r, addF: o.addF, dedF, thick: o.thick }));
    if (spokes) shape.holes.push(...G.spokeHoles(rf - (o.rimW ?? Math.max(0.26, r * 0.085)), o.hub ?? Math.max(0.42, r * 0.17), spokes, o.spokeW ?? Math.max(0.2, r * 0.07), phase));
    return new T.Mesh(G.extrude(shape, y0, y1, { bevel }), [o.mat || W.M.gold, o.edge || W.M.goldEdge]);
  };

  G.pinion = function ({ z, r, y0, y1, mat }) {
    const pts = G.gearPts({ z, r, addF: 0.95, dedF: 1.45, thick: 0.52, tipN: 5 });
    return new T.Mesh(G.extrude(new T.Shape(pts), y0, y1, { bevel: 0.008 }), mat || W.M.pinion);
  };

  /* ---------- Roue d'échappement : 15 dents à palette (« club teeth »), elle tourne en sens horaire vue des ponts ---------- */
  G.escapePts = function (R, z = 15) {
    const p = TAU / z, rr = R * 0.765, hc = 0.075, pts = [];
    for (let i = 0; i < z; i++) {
      const a = i * p;
      pts.push(pol(rr, a + 8 * deg));                           // pied du flanc de repos
      pts.push(pol(rr + (R - rr) * 0.55, a + 4.2 * deg));         // flanc de repos (incliné vers l'avant)
      pts.push(pol(R, a));                                        // arête de repos (pointe)
      pts.push(pol(R - hc * 0.55, a + 2.6 * deg));                // plan d'impulsion de la dent
      pts.push(pol(R - hc, a + 4.6 * deg));                       // talon
      pts.push(pol(rr + (R - rr) * 0.45, a + 11.5 * deg));
      pts.push(pol(rr, a + 15 * deg));
      pts.push(pol(rr - 0.02, a + 19.5 * deg));                   // fond de denture
    }
    return pts;
  };

  G.escapeWheel = function ({ R, y0, y1 }) {
    const shape = new T.Shape(G.escapePts(R));
    shape.holes.push(...G.spokeHoles(R * 0.765 - 0.3, 0.42, 5, 0.2, 0.3));
    return new T.Mesh(G.extrude(shape, y0, y1, { bevel: 0.012 }), [W.M.gold, W.M.goldEdge]);
  };

  /* ---------- Rochet (dents de scie) : rampe montant en sens trigonométrique ---------- */
  G.ratchetPts = function (z, rt, rr) {
    const p = TAU / z, pts = [];
    for (let i = 0; i < z; i++) {
      const a = i * p;
      pts.push(pol(rr, a));
      pts.push(pol(rr + (rt - rr) * 0.55, a + p * 0.5));
      pts.push(pol(rt, a + p * 0.9));
    }
    return pts;
  };

  /* ---------- Ponts : union de « capsules » (enveloppes de cercles) extrudées ---------- */
  G.bridge = function (pieces, y0, y1, o = {}) {
    const grp = new T.Group();
    for (const pc of pieces) {
      const circles = pc.circles || pc;
      const shape = new T.Shape(G.hull(circles));
      if (pc.holes) for (const h of pc.holes) shape.holes.push(new T.Path(h.pts || G.circlePts(h.c, h.r, 36)));
      grp.add(new T.Mesh(G.extrude(shape, y0 + (pc.dy || 0), y1 + (pc.dy || 0), { bevel: o.bevel ?? 0.09, bevelSeg: 2 }), [o.mat || W.M.plate, o.edge || W.M.plateEdge]));
    }
    return grp;
  };

  /* ---------- Pièces squelettées : champ de distance signé (SDF) → contours ----------
     Une pièce ajourée est décrite comme une union lisse (congés de raccordement) de disques,
     bras et anneaux, moins des trous. Le contour est extrait par « marching squares », puis
     converti en formes THREE (extérieurs + trous) prêtes à extruder. */
  const S = G.sdf = {
    disc: (c, r) => (x, y) => Math.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2) - r,
    // bras (capsule), éventuellement effilé de ra (en a) à rb (en b)
    seg: (a, b, ra, rb = ra) => {
      const bx = b[0] - a[0], by = b[1] - a[1], l2 = bx * bx + by * by || 1e-9;
      return (x, y) => {
        const px = x - a[0], py = y - a[1], h = Math.min(1, Math.max(0, (px * bx + py * by) / l2));
        return Math.sqrt((px - bx * h) ** 2 + (py - by * h) ** 2) - (ra + (rb - ra) * h);
      };
    },
    ring: (c, rIn, rOut) => (x, y) => {
      const d = Math.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2);
      return Math.max(d - rOut, rIn - d);
    },
    // union lisse : congé de rayon ~k entre les primitives
    smin: (a, b, k) => {
      const h = Math.max(k - Math.abs(a - b), 0) / k;
      return Math.min(a, b) - h * h * k * 0.25;
    },
  };

  // Champ « matière » : union lisse des pleins, moins les trous, rognée au rayon extérieur
  G.sdfField = function ({ solids, holes = [], k = 0.6, clipR = Infinity }) {
    return (x, y) => {
      let d = Infinity;
      for (const f of solids) d = S.smin(d, f(x, y), k);
      for (const f of holes) d = Math.max(d, -f(x, y));
      return Math.max(d, Math.sqrt(x * x + y * y) - clipR);
    };
  };

  // Contours de la région {f < 0} sur [-R, R]², pas h. Renvoie des T.Shape (avec leurs trous).
  G.sdfShapes = function (f, R, h = 0.05, tol = 0.006) {
    const n = Math.ceil((2 * R) / h) + 4, x0 = -R - 2 * h, N1 = n + 1;
    const v = new Float32Array(N1 * N1);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v[j * N1 + i] = f(x0 + i * h, x0 + j * h);
    // le bord de la grille doit être hors matière
    for (let i = 0; i <= n; i++) v[i] = v[n * N1 + i] = v[i * N1] = v[i * N1 + n] = 1;

    const next = new Map(), pos = new Map();
    // arêtes : horizontale (i,j)-(i+1,j) → clé paire ; verticale (i,j)-(i,j+1) → clé impaire
    const edge = (i, j, vert) => {
      const key = (j * N1 + i) * 2 + (vert ? 1 : 0);
      if (!pos.has(key)) {
        const a = v[j * N1 + i], b = vert ? v[(j + 1) * N1 + i] : v[j * N1 + i + 1], t = a / (a - b);
        pos.set(key, vert ? [x0 + i * h, x0 + (j + t) * h] : [x0 + (i + t) * h, x0 + j * h]);
      }
      return key;
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      // coins dans l'ordre trigonométrique : bas-gauche, bas-droit, haut-droit, haut-gauche
      const c = [v[j * N1 + i], v[j * N1 + i + 1], v[(j + 1) * N1 + i + 1], v[(j + 1) * N1 + i]];
      const inn = c.map(q => q < 0);
      if (inn[0] === inn[1] && inn[1] === inn[2] && inn[2] === inn[3]) continue;
      // arêtes du carré dans le même ordre : bas, droite, haut, gauche
      const E = [[i, j, false], [i + 1, j, true], [i, j + 1, false], [i, j, true]];
      const X = [];                                   // arêtes franchies : { clé, sortie (dedans → dehors) }
      for (let e = 0; e < 4; e++) {
        const a = inn[e], b = inn[(e + 1) % 4];
        if (a !== b) X.push({ key: edge(...E[e]), exit: a });
      }
      // segment orienté « matière à gauche » : d'une sortie vers une entrée
      if (X.length === 2) {
        const [p, q] = X[0].exit ? [X[0], X[1]] : [X[1], X[0]];
        next.set(p.key, q.key);
      } else {                                        // col : on tranche avec la valeur au centre
        const centerIn = (c[0] + c[1] + c[2] + c[3]) < 0;
        for (let e = 0; e < 4; e++) if (X[e].exit) next.set(X[e].key, X[(e + (centerIn ? 1 : 3)) % 4].key);
      }
    }

    // chaînage en boucles fermées
    const loops = [];
    for (const k0 of next.keys()) {
      if (!pos.has(k0) || next.get(k0) === undefined) continue;
      const loop = [];
      let k = k0;
      while (k !== undefined && next.has(k)) {
        loop.push(pos.get(k));
        const kn = next.get(k);
        next.delete(k);
        k = kn;
      }
      if (loop.length > 2) loops.push(loop);
    }

    // simplification (Douglas-Peucker) d'une boucle fermée
    const dp = (pts, a, b, out) => {
      let dm = 0, im = -1;
      const [ax, ay] = pts[a], bx = pts[b][0] - ax, by = pts[b][1] - ay, l = Math.hypot(bx, by) || 1e-9;
      for (let i = a + 1; i < b; i++) {
        const d = Math.abs((pts[i][0] - ax) * by - (pts[i][1] - ay) * bx) / l;
        if (d > dm) { dm = d; im = i; }
      }
      if (dm > tol) { dp(pts, a, im, out); dp(pts, im, b, out); } else out.push(pts[b]);
    };
    const simplify = loop => {
      const m = loop.length >> 1, pts = loop.concat([loop[0]]), out = [loop[0]];
      dp(pts, 0, m, out); dp(pts, m, pts.length - 1, out);
      out.pop();
      return out;
    };
    const area = l => { let s = 0; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
    const inside = (pt, l) => {
      let c = false;
      for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
        const [xi, yi] = l[i], [xj, yj] = l[j];
        if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    const outers = [], inners = [];
    for (const l of loops.map(simplify)) (area(l) > 0 ? outers : inners).push({ l, a: Math.abs(area(l)) });
    const shapes = outers.map(o => ({ o, s: new T.Shape(o.l.map(q => new T.Vector2(q[0], q[1]))) }));
    for (const hl of inners) {
      let best = null;
      for (const sh of shapes) if (inside(hl.l[0], sh.o.l) && (!best || sh.o.a < best.o.a)) best = sh;
      if (best) best.s.holes.push(new T.Path(hl.l.map(q => new T.Vector2(q[0], q[1]))));
    }
    return shapes.map(sh => sh.s);
  };

  /* ---------- Petites pièces ---------- */
  G.screw = function (c, y, r = 0.62, up = 1, mat, slotAng, slotMat) {
    const g = new T.Group();
    const h = 0.22;
    const head = new T.Mesh(new T.CylinderGeometry(r * 0.92, r, h, 24), mat || W.M.blued);
    head.position.set(c[0], y + up * h / 2, -c[1]);
    const slot = new T.Mesh(new T.BoxGeometry(r * 1.85, 0.06, r * 0.26), slotMat || W.M.slot);
    slot.position.set(c[0], y + up * (h + 0.005), -c[1]);
    slot.rotation.y = slotAng ?? (c[0] * 7.3 + c[1] * 3.1) % Math.PI;
    g.add(head, slot);
    return g;
  };

  G.jewel = function (c, y, r = 0.3, up = 1) {
    const g = new T.Group();
    const setting = new T.Mesh(new T.CylinderGeometry(r * 1.55, r * 1.62, 0.07, 28), W.M.plateEdge);
    setting.position.set(c[0], y + up * 0.035, -c[1]);
    const stone = new T.Mesh(new T.SphereGeometry(r, 24, 10, 0, TAU, 0, Math.PI / 2), W.M.ruby);
    stone.scale.y = 0.35 * up;
    stone.position.set(c[0], y + up * 0.06, -c[1]);
    g.add(setting, stone);
    return g;
  };

  // Rubis plat posé sur une pièce (palettes, cheville…)
  G.rubyPrism = function (pts, y0, y1) {
    return new T.Mesh(G.extrude(new T.Shape(pts), y0, y1, { bevel: 0.01 }), W.M.ruby);
  };

  G.init = function () {
    W.M.slot = new T.MeshStandardMaterial({ color: 0x050914, roughness: 0.6, metalness: 0.2 });
  };
})(window.W);
