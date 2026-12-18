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

  /* ---------- Petites pièces ---------- */
  G.screw = function (c, y, r = 0.62, up = 1, mat, slotAng) {
    const g = new T.Group();
    const h = 0.22;
    const head = new T.Mesh(new T.CylinderGeometry(r * 0.92, r, h, 24), mat || W.M.blued);
    head.position.set(c[0], y + up * h / 2, -c[1]);
    const slot = new T.Mesh(new T.BoxGeometry(r * 1.85, 0.06, r * 0.26), W.M.slot);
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
