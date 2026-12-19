/* Le mouvement : platine squelette, barillet, remontoir, rouage, échappement à ancre suisse,
   balancier-spiral, ponts, automatique et minuterie. Chaque pièce est une W.Part (registre),
   les pièces tournantes ont un groupe « rot » animé par la simulation. */
(function (W) {
  'use strict';
  const T = window.THREE;
  const deg = Math.PI / 180, TAU = Math.PI * 2;

  W.buildMovement = function () {
    const { L, M, G } = W, H = L.H, S = L.S;
    const root = new T.Group();
    root.name = 'mouvement';
    const P = {};
    const anc = (r, a, y, c = [0, 0]) => new T.Vector3(c[0] + r * Math.cos(a * deg), y, -(c[1] + r * Math.sin(a * deg)));
    const mesh = (geo, mat) => new T.Mesh(geo, mat);
    const at = (m, c) => { m.position.x = c[0]; m.position.z = -c[1]; return m; };
    const rel = (c, o) => [c[0] - o[0], c[1] - o[1]];
    const perp = v => [-v[1], v[0]];

    function part(id, o, c) {
      const p = new W.Part(id, o);
      if (c) { p.obj.position.set(c[0], 0, -c[1]); p.rot = new T.Group(); p.obj.add(p.rot); p.c = c; }
      root.add(p.obj);
      P[id] = p;
      return p;
    }
    const pillar = (c, y0, y1, r = 0.8) => at(G.cyl(r, y0, y1, M.plate, 28), c);

    /* ================= Bâti : platine ================= */
    L.COCKFOOT = [12.1, -3.3];
    L.F1 = [-3.2, -9.5]; L.F2 = [9.5, 1.5];          // pieds du pont de rouage
    {
      const p = part('plate', {
        name: 'Platine', sub: 'bati', label: true, ex: 0, anchor: anc(14.6, 168, 0),
        desc: "La pièce de fond du mouvement, squelettée comme sur le TY2809 : il n'en reste qu'une jante et des bras qui relient les paliers des roues et les pieds des ponts. Elle porte les pivots inférieurs et, côté cadran, la minuterie.",
      });
      /* Squelette : chaque bras ne sert qu'à tenir un palier (pivot) ou un pied de pont, tout le reste est évidé.
         Paliers (pivots inférieurs) et pieds de ponts, coordonnées vues côté ponts. */
      const B = L.BAR, perpU = perp(L.uEP);
      const F3 = W.add(B, W.dir(100 * deg), 7.1), F4 = W.add(B, W.dir(25 * deg), 6.8), F5 = W.add(B, W.dir(190 * deg), 6.9);
      const palFoot = W.add(W.add(L.PAL, L.uEP, -1.6), perpU, 3.4);
      const autoFeet = [95, 190, 20].map(a => W.dir(a * deg).map(v => v * 13.6));
      const toRim = (c, r = 13.3) => { const k = r / Math.hypot(c[0], c[1]); return [c[0] * k, c[1] * k]; };
      const far = W.add(L.BAL, L.uEP, 5.6);          // ancrage de la potence du balancier dans la jante
      const D = G.sdf, rIn = 12.45;                  // la jante dépasse à peine du bord intérieur du cadran (12,75)
      const solids = [
        D.ring([0, 0], rIn, L.R + 0.5),
        // paliers
        D.disc(L.C, 1.45), D.disc(L.MW, 0.62), D.disc(L.THIRD, 0.95), D.disc(B, 1.55), D.disc(L.ESC, 0.85),
        // pieds des ponts (pont de rouage, de barillet, d'ancre, coq, automatique)
        D.disc(L.F1, 1.15), D.disc(L.F2, 1.15), D.disc(F3, 1.15), D.disc(F4, 1.15), D.disc(F5, 1.15),
        D.disc(L.COCKFOOT, 1.45), D.disc(palFoot, 0.95), ...autoFeet.map(c => D.disc(c, 1.0)),
        // rayon 7 h (vu côté cadran : 5 h) : centre → roue moyenne → pied du pont de rouage → jante
        D.seg(L.C, L.THIRD, 0.5, 0.42), D.seg(L.THIRD, L.F1, 0.42, 0.45), D.seg(L.F1, toRim(L.F1), 0.45, 0.6),
        // rayon 3 h : centre → échappement → pied du pont d'ancre → coq et pont de rouage
        D.seg(L.C, L.ESC, 0.5, 0.42), D.seg(L.ESC, palFoot, 0.4), D.seg(palFoot, L.COCKFOOT, 0.42, 0.5),
        D.seg(palFoot, L.F2, 0.42), D.seg(L.F2, autoFeet[2], 0.45, 0.55),
        // potence, en travers de l'ouverture du balancier : échappement → ancre → balancier → jante,
        // renflée autour de chaque rubis et plus fine entre deux, comme le rayon 7 h
        D.disc(L.PAL, 0.95), D.disc(L.BAL, 1.0),
        D.seg(L.ESC, L.PAL, 0.42), D.seg(L.PAL, L.BAL, 0.42), D.seg(L.BAL, far, 0.42, 0.6),
        // barillet : tenu par trois bras (centre via la minuterie, pieds de son pont)
        D.seg(L.C, L.MW, 0.45), D.seg(L.MW, B, 0.42, 0.5), D.seg(B, F3, 0.5, 0.55), D.seg(B, F5, 0.5, 0.5),
        D.seg(F5, toRim(F5), 0.5, 0.6), D.seg(F4, toRim(F4), 0.45, 0.6),
        // bande ajourée entre les pieds F4 et F2 (le treillis à trous ronds de la photo, côté 10 h)
        D.seg(F4, W.lerp2(F4, L.F2, 0.5), 0.75, 1.0), D.seg(W.lerp2(F4, L.F2, 0.5), L.F2, 1.0, 0.75),
        // patte du remontoir, sous la tige (3 h côté cadran)
        D.seg([-L.R, 0.1], [-7.6, 0.25], 1.25, 0.8),
      ];
      const holes = [
        ...[0.27, 0.5, 0.73].map(t => D.disc(W.lerp2(F4, L.F2, t), t === 0.5 ? 0.5 : 0.42)),
        D.disc([-11.4, 0.15], 0.5), D.disc([-9.4, 0.2], 0.38),
      ];
      const field = G.sdfField({ solids, holes, k: 0.7, clipR: L.R });
      for (const s of G.sdfShapes(field, L.R + 0.2, 0.05)) {
        p.add(mesh(G.extrude(s, H.plate[0], H.plate[1], { bevel: 0.1, bevelSeg: 2, curveSeg: 1 }), [M.plate, M.plateEdge]));
      }
      // rubis inférieurs, côté cadran
      for (const c of [L.C, L.THIRD, L.ESC, L.PAL, L.BAL, L.BAR]) p.add(G.jewel(c, -1.4, 0.27, -1));
      p.add(G.screw(far, -1.4, 0.5, -1));
      // goupilles de limitation de l'ancre, plantées dans le renflement de la potence autour de son rubis
      const beta = Math.atan2(L.uEP[1], L.uEP[0]);
      for (const sgn of [1, -1]) {
        const loc = [1.05, sgn * (0.3 + 1.05 * Math.sin(L.alphaMax))];
        const w = W.add(L.PAL, [loc[0] * Math.cos(beta) - loc[1] * Math.sin(beta), loc[0] * Math.sin(beta) + loc[1] * Math.cos(beta)]);
        p.add(at(G.cyl(0.11, -1.0, 1.12, M.steel, 12), w));
      }
    }

    /* ================= ① Énergie : barillet, ressort, arbre ================= */
    {
      const p = part('barrel', {
        name: 'Barillet', sub: 'energie', label: true, ex: 1.0 * S, anchor: anc(5.6, 160, 1.0),
        speed: 'Un tour toutes les 7 h 30',
        desc: "Tambour denté qui contient le ressort moteur. Sa denture entraîne le pignon de la roue de centre.",
      }, L.BAR);
      p.add(G.wheel({ z: L.Z.barrel, r: L.rBarrel, y0: H.barrel[0], y1: H.barrel[0] + 0.24, spokes: 4, hub: 1.7, rimW: 0.55, spokeW: 0.9, mat: M.darkSteel, edge: M.plateEdge, bevel: 0.015 }));
      p.add(mesh(G.extrude(G.annulus(5.18, 5.5, [0, 0], 120), H.barrel[0] + 0.2, H.barrel[1] - 0.16, { bevel: 0.03 }), [M.darkSteel, M.plateEdge]));
    }
    {
      const p = part('mainspring', {
        name: 'Ressort moteur', sub: 'energie', label: true, ex: 1.0 * S, anchor: anc(3.4, 205, 1.5),
        desc: "Lame d'acier enroulée en spirale. Remonter la montre l'enroule serré autour de l'arbre ; en se détendant, elle pousse le tambour avec un couple presque constant.",
      }, L.BAR);
      const ms = new W.Mainspring({ rA: 1.42, rD: 5.13, thick: 0.13, pitch: 0.17, y0: 0.62, y1: 1.52, N0: 7, Nw: L.Nwind, mat: M.mainspring });
      ms.update(0.5);
      p.add(ms.mesh);
      p.spring = ms;
    }
    {
      const p = part('arbor', {
        name: 'Arbre de barillet', sub: 'energie', ex: 1.0 * S, anchor: anc(0.6, 90, 2.4),
        desc: "Axe du barillet. Le ressort y est accroché ; la couronne le fait tourner par l'intermédiaire du rochet.",
      }, L.BAR);
      p.add(G.cyl(1.36, 0.55, 1.58, M.steel, 36));
      p.add(G.cyl(0.55, -1.25, H.ratchet[0] + 0.02, M.steel, 20));
      const hook = mesh(new T.BoxGeometry(0.34, 0.5, 0.24), M.steel);
      hook.position.set(1.36, 1.07, 0);
      p.add(hook);
    }
    {
      const p = part('barrelCover', {
        name: 'Couvercle de barillet', sub: 'energie', ex: 1.7 * S, anchor: anc(4.8, 60, 1.8),
        desc: 'Couvercle du tambour, ajouré sur ce mouvement squelette : on voit le ressort travailler.',
      }, L.BAR);
      const s = new T.Shape(G.circlePts([0, 0], 5.45, 120));
      s.holes.push(...G.spokeHoles(4.75, 1.3, 5, 0.7, 0.3));
      p.add(mesh(G.extrude(s, 1.63, 1.8, { bevel: 0.03 }), [M.steel, M.plateEdge]));
    }

    /* ================= Remontoir : couronne, tige, pignons, roue de couronne, rochet, cliquet ================= */
    const xRod = (geo) => { geo.rotateZ(-Math.PI / 2); return geo; };       // axe Y → axe X
    function stemPart(id, o, build) {
      const p = part(id, o, null);
      p.rot = new T.Group();
      p.rot.position.y = L.stemY;
      p.obj.add(p.rot);
      build(p);
      return p;
    }
    stemPart('crown', {
      name: 'Couronne', sub: 'energie', label: true, exX: -9, anchor: new T.Vector3(L.crownX - 1.8, L.stemY + 3.2, 0),
      desc: 'Tournez-la pour armer le ressort : glissez verticalement dessus, utilisez la molette, ou maintenez « Remonter ».',
    }, p => {
      const shape = new T.Shape(G.gearPts({ z: 26, r: 3.0, addF: 0.35, dedF: 0.45, thick: 0.62, tipN: 3 }));
      const g = mesh(xRod(G.extrude(shape, 0, 3.0, { bevel: 0.12, bevelSeg: 2 })), [M.casePolished, M.casePolished]);
      g.position.x = L.crownX - 3.2;
      p.add(g);
      const cap = mesh(xRod(new T.CylinderGeometry(2.55, 2.75, 0.4, 40)), M.casePolished);
      cap.position.x = L.crownX - 3.35;
      p.add(cap);
      const neck = mesh(xRod(new T.CylinderGeometry(1.5, 1.5, 0.5, 28)), M.casePolished);
      neck.position.x = L.crownX - 0.05;
      p.add(neck);
    });
    stemPart('stem', {
      name: 'Tige de remontoir', sub: 'energie', label: true, exX: -6, anchor: new T.Vector3(-13.5, L.stemY + 0.5, 0),
      desc: 'Elle relie la couronne au mécanisme de remontage, à travers la boîte.',
    }, p => {
      const len = (-7.0) - (L.crownX - 1.5);
      const rod = mesh(xRod(new T.CylinderGeometry(0.42, 0.42, len, 18)), M.steel);
      rod.position.x = (L.crownX - 1.5) + len / 2;
      p.add(rod);
    });
    stemPart('windPinion', {
      name: 'Pignon de remontoir', sub: 'energie', exX: -3, anchor: new T.Vector3(L.CW[0], L.stemY - 1.0, 0),
      desc: 'Entraîné par le pignon coulant, il engrène avec la roue de couronne, au-dessus de lui.',
    }, p => {
      const g = G.pinion({ z: L.Z.windPinion, r: L.rWindPinion, y0: -0.35, y1: 0.35, mat: M.steel });
      g.geometry.rotateZ(-Math.PI / 2);
      g.position.x = L.CW[0];
      p.add(g);
    });
    stemPart('slidingPinion', {
      name: 'Pignon coulant', sub: 'energie', exX: -1.5, anchor: new T.Vector3(L.CW[0] + 0.8, L.stemY - 0.9, 0),
      desc: 'Il coulisse sur la partie carrée de la tige. Sa denture en dents de loup ne remonte que dans un sens.',
    }, p => {
      const g = G.pinion({ z: 10, r: 0.72, y0: -0.4, y1: 0.4, mat: M.steel });
      g.geometry.rotateZ(-Math.PI / 2);
      g.position.x = L.CW[0] + 0.8;
      p.add(g);
    });
    {
      const p = part('crownWheel', {
        name: 'Roue de couronne', sub: 'energie', label: true, ex: 4.8 * S, anchor: anc(2.2, 150, H.ratchet[1]),
        desc: 'Elle renvoie la rotation de la couronne (axe horizontal) vers le rochet (axe vertical).',
      }, L.CW);
      p.add(G.wheel({ z: L.Z.crownWheel, r: L.rCrownWheel, y0: H.ratchet[0], y1: H.ratchet[1] - 0.02, spokes: 0, mat: M.rotor, edge: M.plateEdge, bevel: 0.015 }));
      p.add(G.screw([0, 0], H.ratchet[1] - 0.02, 0.72, 1, M.steel));
    }
    {
      const p = part('ratchet', {
        name: 'Rochet', sub: 'energie', label: true, ex: 4.8 * S, anchor: anc(4.4, 100, H.ratchet[1]),
        desc: "Roue à dents de scie fixée sur l'arbre de barillet. Le cliquet l'empêche de repartir en arrière : l'énergie reste stockée.",
      }, L.BAR);
      const s = new T.Shape(G.ratchetPts(L.Z.ratchet, L.rRatchet, L.rRatchet - 0.32));
      s.holes.push(...G.spokeHoles(3.5, 1.3, 5, 0.6, 0.2));
      p.add(mesh(G.extrude(s, H.ratchet[0], H.ratchet[1], { bevel: 0.025 }), [M.rotor, M.plateEdge]));
      p.add(G.screw([0, 0], H.ratchet[1], 0.95, 1, M.steel));
    }
    {
      const tip = W.add(L.BAR, W.dir(-30 * deg), L.rRatchet - 0.16);
      const piv = W.add(tip, W.dir(20 * deg), 1.9);
      L.CLICK = { tip, piv, c: -30 * deg };
      const p = part('click', {
        name: 'Cliquet', sub: 'energie', label: true, ex: 4.8 * S, anchor: anc(0.6, 40, H.ratchet[1]),
        desc: 'Petit levier rappelé par un ressort : il saute de dent en dent pendant le remontage (le « clic-clic ») et bloque tout retour du rochet.',
      }, piv);
      const t = rel(tip, piv);
      p.add(G.bridge([[[0, 0, 0.42], [t[0], t[1], 0.1]], [[0, 0, 0.42], [0.7, 0.55, 0.22]]], H.ratchet[0] + 0.02, H.ratchet[1] - 0.04, { bevel: 0.02, mat: M.steel, edge: M.plateEdge }));
      p.add(G.screw([0, 0], H.ratchet[1] - 0.04, 0.38, 1, M.blued));
    }

    /* ================= ② Rouage ================= */
    {
      const p = part('center', {
        name: 'Roue de centre', sub: 'rouage', label: true, ex: 0.7 * S, anchor: anc(3.9, 215, H.center[1]),
        speed: 'Un tour par heure',
        desc: "Un tour par heure. Son axe traverse la platine et porte la chaussée, donc l'aiguille des minutes.",
      }, L.C);
      p.add(G.wheel({ z: L.Z.center, r: L.rCenter, y0: H.center[0], y1: H.center[1], spokes: 4, phase: 0.4 }));
      p.add(G.pinion({ z: L.Z.centerPinion, r: L.rCenterPinion, y0: H.centerPinion[0], y1: H.centerPinion[1] }));
      p.add(G.cyl(0.34, -1.5, H.centerPinion[1], M.pinion, 20));
    }
    {
      const p = part('third', {
        name: 'Roue moyenne', sub: 'rouage', label: true, ex: 1.4 * S, anchor: anc(3.8, 200, H.third[1]),
        speed: 'Un tour toutes les 7 min 30 s',
        desc: 'Relais entre la roue de centre et la roue de secondes : son pignon tourne 8 fois plus vite que la roue de centre.',
      }, L.THIRD);
      p.add(G.wheel({ z: L.Z.third, r: L.rThird, y0: H.third[0], y1: H.third[1], spokes: 4, phase: 0.2 }));
      p.add(G.pinion({ z: L.Z.thirdPinion, r: L.rThirdPinion, y0: H.thirdPinion[0], y1: H.thirdPinion[1] }));
      p.add(G.cyl(0.16, -1.25, H.bridge[0] + 0.1, M.pinion));
    }
    {
      const p = part('fourth', {
        name: 'Roue de secondes', sub: 'rouage', label: true, ex: 2.4 * S, anchor: anc(3.9, 105, H.fourth[1]),
        speed: 'Un tour par minute',
        desc: "Un tour par minute. Son long axe passe au cœur de la roue de centre et porte la trotteuse : ce sont des secondes au centre.",
      }, L.C);
      p.add(G.wheel({ z: L.Z.fourth, r: L.rFourth, y0: H.fourth[0], y1: H.fourth[1], spokes: 5, phase: 0.1 }));
      p.add(G.pinion({ z: L.Z.fourthPinion, r: L.rFourthPinion, y0: H.fourthPinion[0], y1: H.fourthPinion[1] }));
      p.add(G.cyl(0.12, H.secondsHand[0], H.bridge[0] + 0.1, M.pinion));
    }

    /* ================= ③ Échappement ================= */
    {
      const p = part('esc', {
        name: "Roue d'échappement", sub: 'echappement', label: true, ex: 1.8 * S, anchor: anc(2.3, 140, H.esc[1]),
        speed: 'Un tour toutes les 5 secondes',
        desc: "Dernière roue du rouage. Ses 15 dents en crochet sont bloquées puis libérées par l'ancre : elle avance d'une demi-dent à chaque alternance.",
      }, L.ESC);
      p.add(G.escapeWheel({ R: L.rEsc, y0: H.esc[0], y1: H.esc[1] }));
      p.add(G.pinion({ z: L.Z.escPinion, r: L.rEscPinion, y0: H.escPinion[0], y1: H.escPinion[1] }));
      p.add(G.cyl(0.11, -0.2, H.bridge[0] + 0.1, M.pinion));
    }
    {
      const p = part('pallet', {
        name: 'Ancre', sub: 'echappement', label: true, ex: 2.2 * S, anchor: new T.Vector3(0, H.pallet[1], 0),
        speed: 'Bascule 6 fois par seconde',
        desc: "Elle bascule entre deux butées. Ses palettes en rubis bloquent puis libèrent la roue d'échappement ; sa fourchette reçoit la cheville du balancier.",
      }, L.PAL);
      p.beta = Math.atan2(L.uEP[1], L.uEP[0]);
      const E = [-L.dEP, 0], R = L.rEsc, lock = 0.04, himp = 0.11, sw = R * 7 * deg, Ls = 0.75;
      const Qe = W.add(E, W.dir(30 * deg), R);
      const dr = -Qe[1] * Math.cos(30 * deg) + Qe[0] * Math.sin(30 * deg);
      const aEL = dr > 0 ? -L.alphaMax : L.alphaMax;          // angle d'ancre « palette d'entrée verrouillée »
      L.aEL = aEL;
      const rotP = (q, a) => [q[0] * Math.cos(a) - q[1] * Math.sin(a), q[0] * Math.sin(a) + q[1] * Math.cos(a)];
      const stone = (ang, aLock) => {
        const n = W.dir(ang * deg), tcw = W.dir(ang * deg - Math.PI / 2), Q = W.add(E, n, R - lock);
        const c1 = W.add(Q, tcw, sw);
        return [Q, W.add(c1, n, -himp), W.add(c1, n, Ls), W.add(Q, n, Ls)].map(q => rotP(q, -aLock));
      };
      const se = stone(30, aEL), sx = stone(-30, -aEL);
      const v2 = a => a.map(q => new T.Vector2(q[0], q[1]));
      p.add(G.rubyPrism(v2(se), 0.9, 1.13));
      p.add(G.rubyPrism(v2(sx), 0.9, 1.13));
      const hE = W.lerp2(se[2], se[3], 0.5), hX = W.lerp2(sx[2], sx[3], 0.5), f = L.fork;
      p.add(G.bridge([
        [[0, 0, 0.36], [hE[0], hE[1], 0.3], [hX[0], hX[1], 0.3]],
        [[0, 0, 0.2], [f - 0.5, 0, 0.15]],
        [[f - 0.52, 0.31, 0.14], [f + 0.12, 0.28, 0.1]],
        [[f - 0.52, -0.31, 0.14], [f + 0.12, -0.28, 0.1]],
        [[f - 0.56, 0.3, 0.13], [f - 0.56, -0.3, 0.13]],
      ], H.pallet[0], H.pallet[1], { bevel: 0.02, mat: M.steel, edge: M.plateEdge }));
      p.add(G.cyl(0.1, -1.0, H.palletBridge[0] + 0.1, M.pinion));   // descend jusqu'au rubis de la potence
      p.add(at(G.cyl(0.07, 0.75, H.pallet[0], M.steel, 8), [f - 0.62, 0]));   // dard
    }
    {
      const p = part('roller', {
        name: 'Plateau et cheville', sub: 'echappement', label: true, ex: 2.9 * S, anchor: anc(0.9, 0, 1.2),
        desc: "Petit disque sur l'axe du balancier. Sa cheville en rubis entre dans la fourchette de l'ancre : c'est là que l'oscillateur et l'échappement se touchent.",
      }, L.BAL);
      p.gamma0 = Math.atan2(L.PAL[1] - L.BAL[1], L.PAL[0] - L.BAL[0]);
      p.add(mesh(G.extrude(G.annulus(0.14, 0.86, [0, 0], 48), 0.84, 0.94, { bevel: 0.015 }), [M.steel, M.plateEdge]));   // sous la cheville (symétrique par rapport à son centre) pour la laisser visible
      const pin = mesh(new T.CylinderGeometry(0.1, 0.1, 0.3, 16), M.ruby);
      pin.position.set(L.rRoller * Math.cos(p.gamma0), 1.03, -L.rRoller * Math.sin(p.gamma0));
      p.add(pin);
    }

    /* ================= ④ Balancier-spiral ================= */
    {
      const p = part('balance', {
        name: 'Balancier', sub: 'balancier', label: true, ex: 2.9 * S, anchor: anc(4.6, 235, H.balance[1]),
        speed: '3 oscillations par seconde',
        desc: "Anneau lesté qui oscille 3 fois par seconde (21 600 alternances par heure). C'est la référence de temps de toute la montre.",
      }, L.BAL);
      p.add(mesh(G.extrude(G.annulus(4.12, 4.6, [0, 0], 140), H.balance[0], H.balance[1], { bevel: 0.04 }), [M.balance, M.goldEdge]));
      for (let k = 0; k < 3; k++) {
        const a = (90 + k * 120) * deg;
        p.add(G.bridge([[[0, 0, 0.3], [4.25 * Math.cos(a), 4.25 * Math.sin(a), 0.2]]], 1.56, 1.74, { bevel: 0.02, mat: M.balance, edge: M.goldEdge }));
      }
      for (let k = 0; k < 8; k++) {                                  // vis de réglage sur la serge
        const a = (22.5 + k * 45) * deg, sc = mesh(new T.CylinderGeometry(0.17, 0.17, 0.26, 12), M.goldEdge);
        sc.geometry.rotateZ(Math.PI / 2); sc.rotation.y = a;
        sc.position.set(4.68 * Math.cos(a), 1.65, -4.68 * Math.sin(a));
        p.add(sc);
      }
      p.add(G.cyl(0.13, -1.05, 2.98, M.steel));
      p.add(G.cyl(0.32, 2.0, 2.14, M.steel));
    }
    {
      const p = part('hairspring', {
        name: 'Spiral', sub: 'balancier', label: true, ex: 3.5 * S, anchor: anc(2.2, 300, H.hair[1]),
        desc: "Ressort très fin qui ramène sans cesse le balancier vers sa position d'équilibre. Raideur du spiral et inertie du balancier fixent la fréquence.",
      }, L.BAL);
      const aStud = Math.atan2(L.COCKFOOT[1] - L.BAL[1], L.COCKFOOT[0] - L.BAL[0]);
      const N = 12.5;
      const hs = new W.Hairspring({ r0: 0.4, r1: 2.35, N, thick: 0.035, y0: H.hair[0], y1: H.hair[1], phi0: aStud - TAU * N, mat: M.hairspring });
      hs.update(0);
      p.add(hs.mesh, { to: p.obj });
      const e = hs.end();
      p.add(at(G.cyl(0.14, H.hair[0] - 0.06, H.cock[0], M.steel, 12), e), { to: p.obj });
      p.spring = hs;
      p.aStud = aStud;
    }
    {
      const p = part('cock', {
        name: 'Coq', sub: 'balancier', label: true, ex: 4.4 * S, anchor: anc(0, 0, H.cock[1], W.lerp2(L.BAL, L.COCKFOOT, 0.55)),
        desc: "Pont qui tient le balancier par le haut. Il porte l'amortisseur de chocs et la raquette, qui règle la longueur active du spiral.",
      });
      p.add(G.bridge([[[...L.BAL, 1.35], [...L.COCKFOOT, 1.6]]], H.cock[0], H.cock[1], { bevel: 0.1 }));
      p.add(pillar(L.COCKFOOT, 0, H.cock[0], 1.25));
      p.add(G.screw(L.COCKFOOT, H.cock[1], 0.72));
      p.add(G.jewel(L.BAL, H.cock[1], 0.36, 1));
      const lyre = mesh(new T.TorusGeometry(0.78, 0.045, 8, 48, Math.PI * 1.5), M.steel);
      lyre.rotation.x = -Math.PI / 2;
      lyre.position.set(L.BAL[0], H.cock[1] + 0.1, -L.BAL[1]);
      p.add(lyre);
      // raquette (index de réglage), pivotant autour de l'axe du balancier
      const rq = new T.Group();
      rq.position.set(L.BAL[0], 0, -L.BAL[1]);
      p.obj.add(rq);
      const aIdx = Math.atan2(L.BAL[1] - L.COCKFOOT[1], L.BAL[0] - L.COCKFOOT[0]) + 0.35;
      p.add(G.bridge([[[0, 0, 0.62], [3.9 * Math.cos(aIdx), 3.9 * Math.sin(aIdx), 0.16]]], H.cock[1] + 0.02, H.cock[1] + 0.12, { bevel: 0.02, mat: M.steel, edge: M.plateEdge }), { to: rq });
      p.raquette = rq;
    }

    /* ================= Ponts ================= */
    {
      const foot = W.add(W.add(L.PAL, L.uEP, -1.6), perp(L.uEP), 3.4);
      const p = part('palletBridge', {
        name: "Pont d'ancre", sub: 'bati', ex: 3.2 * S, anchor: anc(0.5, 0, H.palletBridge[1], foot),
        desc: "Il tient le pivot supérieur de l'ancre, sous le balancier.",
      });
      p.add(G.bridge([[[...L.PAL, 0.6], [...foot, 0.72]]], H.palletBridge[0], H.palletBridge[1], { bevel: 0.06 }));
      p.add(pillar(foot, 0, H.palletBridge[0], 0.6));
      p.add(G.screw(foot, H.palletBridge[1], 0.48));
      p.add(G.jewel(L.PAL, H.palletBridge[1], 0.24, 1));
    }
    {
      const p = part('trainBridge', {
        name: 'Pont de rouage', sub: 'bati', label: true, ex: 3.9 * S, anchor: anc(0.8, 0, H.bridge[1], L.F2),
        desc: "Il tient les pivots supérieurs des roues moyenne, de secondes et d'échappement, chacun logé dans un rubis.",
      });
      p.add(G.bridge([
        [[0, 0, 1.15], [...L.THIRD, 0.9]],
        [[0, 0, 1.15], [...L.ESC, 0.85]],
        [[...L.THIRD, 0.9], [...L.F1, 1.0]],
        [[...L.ESC, 0.85], [...L.F2, 1.0]],
      ], H.bridge[0], H.bridge[1], { bevel: 0.1 }));
      for (const c of [L.F1, L.F2]) { p.add(pillar(c, 0, H.bridge[0])); p.add(G.screw(c, H.bridge[1], 0.66)); }
      for (const c of [L.C, L.THIRD, L.ESC]) p.add(G.jewel(c, H.bridge[1], 0.3, 1));
    }
    {
      const B = L.BAR, F3 = W.add(B, W.dir(100 * deg), 7.1), F4 = W.add(B, W.dir(25 * deg), 6.8), F5 = W.add(B, W.dir(190 * deg), 6.9);
      const p = part('barrelBridge', {
        name: 'Pont de barillet', sub: 'bati', label: true, ex: 3.6 * S, anchor: anc(0.6, 0, H.bridge[1], F4),
        desc: "Il porte l'arbre du barillet et, par-dessus, le rochet, le cliquet et la roue de couronne.",
      });
      p.add(mesh(G.extrude(G.annulus(3.9, 5.2, B, 120), H.bridge[0], H.bridge[1], { bevel: 0.1, bevelSeg: 2 }), [M.plate, M.plateEdge]));
      const aCW = Math.atan2(L.CW[1] - B[1], L.CW[0] - B[0]);
      const pieces = [
        [[...W.add(B, W.dir(100 * deg), 4.7), 0.7], [...F3, 1.0]],
        [[...W.add(B, W.dir(25 * deg), 4.7), 0.7], [...F4, 1.0]],
        [[...W.add(B, W.dir(190 * deg), 4.7), 0.7], [...F5, 1.0]],
        [[...W.add(B, W.dir(aCW), 4.6), 0.75], [...L.CW, 0.85]],
        [[...W.add(B, W.dir(-12 * deg), 4.6), 0.6], [...L.CLICK.piv, 0.62]],
        [[...B, 1.05]],
      ];
      for (const a of [60, 180, 300]) pieces.push([[...B, 0.9], [...W.add(B, W.dir(a * deg), 4.3), 0.42]]);
      p.add(G.bridge(pieces, H.bridge[0], H.bridge[1], { bevel: 0.1 }));
      for (const c of [F3, F4, F5]) { p.add(pillar(c, 0, H.bridge[0])); p.add(G.screw(c, H.bridge[1], 0.66)); }
    }

    /* ================= Automatique (statique) ================= */
    {
      const feet = [95, 190, 20].map(a => W.dir(a * deg).map(v => v * 13.6));
      const p = part('autoBridge', {
        name: "Pont d'automatique", sub: 'auto', ex: 5.4 * S, anchor: anc(0.5, 0, H.autoBridge[1], feet[2]),
        desc: 'Il supporte la masse oscillante et ses roues d\'inversion (remontage automatique, non animé ici).',
      });
      const pieces = [];
      feet.forEach((f, i) => {
        const a = Math.atan2(f[1], f[0]) + 0.32, mid = [7.4 * Math.cos(a), 7.4 * Math.sin(a)];
        pieces.push([[0, 0, 2.0], [...mid, 0.72]], [[...mid, 0.72], [...f, 0.92]]);
      });
      p.add(G.bridge(pieces, H.autoBridge[0], H.autoBridge[1], { bevel: 0.08 }));
      for (const f of feet) { p.add(pillar(f, 0, H.autoBridge[0], 0.75)); p.add(G.screw(f, H.autoBridge[1], 0.6)); }
      p.add(G.jewel(W.dir(130 * deg).map(v => v * 5.2), H.autoBridge[1], 0.24, 1));
      p.add(G.cyl(2.1, H.autoBridge[1], H.rotor[0], M.steel, 40));
    }
    {
      const p = part('rotor', {
        name: 'Masse oscillante', sub: 'auto', label: true, ex: 6.4 * S, anchor: anc(12.6, 93.2, H.rotor[1]),
        desc: "Elle tourne au gré des mouvements du poignet pour remonter le ressort. Non animée ici : on remonte à la couronne.",
      }, L.C);
      /* Profil relevé sur une photo du TY2809 (côté fond), en mm. Le rotor est symétrique : on décrit une moitié,
         u = écart à l'axe de symétrie, v = distance au centre vers la masse. */
      const a0 = 93.2, ev = W.dir(a0 * deg), eu = perp(ev);
      const uv = (u, v) => new T.Vector3(ev[0] * v + eu[0] * u, ev[1] * v + eu[1] * u, 0);
      const arc = (r, d0, d1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (d0 + (d1 - d0) * i / n) * deg; return [r * Math.cos(a), r * Math.sin(a)]; });
      // demi-profil → contour fermé lissé ; les points sur l'axe (u = 0) ne sont pas dédoublés
      const contour = half => {
        const mirror = half.filter(q => Math.abs(q[0]) > 1e-6).reverse().map(([u, v]) => [-u, v]);
        const ctrl = half.concat(mirror).map(q => uv(...q));
        return new T.CatmullRomCurve3(ctrl, true, 'centripetal').getPoints(ctrl.length * 5).slice(0, -1).map(q => new T.Vector2(q.x, q.y));
      };
      const rHub = 2.78, rRim = 11.48, rWin = 10.46;
      // support sablé : moyeu, deux bras en S et jante, d'une seule pièce
      const carrier = new T.Shape(contour([
        ...arc(rHub, -90, -8, 9),
        [2.93, 0.42], [3.26, 1.0], [3.74, 1.54], [4.43, 2.0], [5.3, 2.3], [6.15, 2.37], [7.0, 2.18], [7.75, 1.82],   // creux du bras
        [8.55, 1.2], [9.3, 0.66], [10.0, 0.2], [10.6, 0.02], [11.15, 0.03], [11.4, 0.2],                             // remontée vers la corne
        ...arc(rRim, 2.6, 90, 16),
      ]));
      carrier.holes.push(new T.Path(contour([
        ...arc(rHub, 90, 60, 4),
        [1.88, 2.13], [2.33, 2.08], [2.79, 2.31], [3.5, 2.78], [4.25, 3.22], [5.1, 3.51], [6.0, 3.6], [6.95, 3.5],
        [7.85, 3.15], [8.65, 2.6], [9.2, 2.27], [9.65, 2.16], [9.98, 2.4], [10.07, 2.8],
        ...arc(rWin, 18.2, 90, 14),
      ])));
      const rScrew = 1.55;
      carrier.holes.push(new T.Path(G.circlePts([0, 0], rScrew + 0.14, 48)));
      const yC = [H.rotor[0] + 0.1, H.rotor[1] + 0.08];
      p.add(mesh(G.extrude(carrier, yC[0], yC[1], { bevel: 0.05, bevelSeg: 2 }), [M.plate, M.plateEdge]));
      // masse lourde : secteur strié radialement, bordé d'un bandeau satiné
      const sector = (rIn, rOut) => new T.Shape([...arc(rOut, 1.3, 178.7, 96), ...arc(rIn, 178.7, 1.3, 96)].map(q => { const w = uv(...q); return new T.Vector2(w.x, w.y); }));
      p.add(mesh(G.extrude(sector(11.3, 13.84), H.rotor[0], H.rotor[1], { bevel: 0.03 }), [M.rotorMass, M.plateEdge]));
      p.add(mesh(G.extrude(sector(13.8, 14.9), H.rotor[0], H.rotor[1] - 0.04, { bevel: 0.05 }), [M.rotorBand, M.plateEdge]));
      p.add(G.cyl(rScrew + 0.2, H.rotor[0], yC[0] + 0.06, M.steel, 40));
      p.add(G.screw([0, 0], yC[0] + 0.06, rScrew, 1, null, a0 * deg));
    }

    /* ================= ⑤ Minuterie (côté cadran) ================= */
    {
      const p = part('cannon', {
        name: 'Chaussée', sub: 'minuterie', label: true, ex: -1.0 * S, anchor: anc(0.7, 300, H.cannonTeeth[0]),
        speed: 'Un tour par heure',
        desc: "Tube monté à frottement sur l'axe de la roue de centre. Il porte l'aiguille des minutes et entraîne la minuterie (le frottement permet la mise à l'heure).",
      }, L.C);
      p.add(G.pinion({ z: L.Z.cannon, r: 0.6, y0: H.cannonTeeth[0], y1: H.cannonTeeth[1] }));
      p.add(G.cyl(0.58, H.minuteHand[1], H.cannon[1], M.pinion, 24));
    }
    {
      const p = part('minuteWheel', {
        name: 'Roue de minuterie', sub: 'minuterie', label: true, ex: -1.0 * S, anchor: anc(1.9, 150, H.minuteWheel[0]),
        speed: 'Un tour toutes les 3 heures',
        desc: 'Roue de 36 dents et pignon de 10 : premier et second étage de la démultiplication par 12.',
      }, L.MW);
      p.add(G.wheel({ z: L.Z.minuteWheel, r: 1.8, y0: H.minuteWheel[0], y1: H.minuteWheel[1], spokes: 4, hub: 0.6, mat: M.steel, edge: M.plateEdge, bevel: 0.012 }));
      p.add(G.pinion({ z: L.Z.minutePinion, r: 0.48, y0: H.minutePinion[0], y1: H.minutePinion[1] }));
      p.add(G.cyl(0.16, H.minutePinion[0] - 0.08, H.plate[0], M.steel));
    }
    {
      const p = part('hourWheel', {
        name: 'Roue des heures', sub: 'minuterie', label: true, ex: -1.6 * S, anchor: anc(2.0, 30, H.hourWheel[0]),
        speed: 'Un tour en 12 heures',
        desc: "40 dents. Elle tourne 12 fois moins vite que la chaussée et porte l'aiguille des heures.",
      }, L.C);
      p.add(G.wheel({ z: L.Z.hourWheel, r: 1.92, y0: H.hourWheel[0], y1: H.hourWheel[1], spokes: 5, hub: 1.05 }));
      p.add(G.cyl(0.95, H.hourPipe[0], H.hourPipe[1], M.steel, 28));
    }

    /* Aiguilles (glaive polies, inserts luminescents) */
    const hand = (id, name, y, len, wBase, wMax, ex, lumeFrom, lumeTo) => {
      const p = part(id, { name, sub: 'minuterie', label: true, ex: ex * S, anchor: anc(len * 0.72, 90, y[0]), anchorRot: true, desc: '' }, L.C);
      const blade = [[-wBase, 0], [-wMax, len * 0.68], [0, len], [wMax, len * 0.68], [wBase, 0], [wBase * 0.8, -len * 0.14], [-wBase * 0.8, -len * 0.14]];
      const pts = G.hull([[0, 0, wBase * 1.75], ...blade.map(q => [q[0], q[1], 0.02])]);
      p.add(mesh(G.extrude(new T.Shape(pts), y[0] + 0.03, y[1], { bevel: 0.03 }), [M.casePolished, M.casePolished]));
      const k = 0.55, lume = [[-wBase * k, lumeFrom], [-wMax * k, len * 0.66], [0, lumeTo], [wMax * k, len * 0.66], [wBase * k, lumeFrom]];
      p.add(mesh(G.extrude(new T.Shape(lume.map(q => new T.Vector2(q[0], q[1]))), y[0], y[0] + 0.06), M.lume));
      return p;
    };
    hand('hourHand', 'Aiguille des heures', H.hourHand, 9.2, 0.55, 0.68, -2.35, 1.9, 8.1).desc = "Montée sur la roue des heures : un tour en 12 heures.";
    hand('minuteHand', 'Aiguille des minutes', H.minuteHand, 13.4, 0.48, 0.58, -2.85, 2.4, 12.0).desc = 'Montée sur la chaussée, donc sur la roue de centre : un tour par heure.';
    {
      const p = part('secondsHand', {
        name: 'Trotteuse', sub: 'minuterie', label: true, ex: -3.35 * S, anchor: anc(10, 90, H.secondsHand[0]), anchorRot: true,
        desc: "Montée sur l'axe de la roue de secondes. Elle avance par petits bonds, 6 par seconde : un par alternance du balancier.",
      }, L.C);
      const y = H.secondsHand;
      const needle = G.hull([[0, 14.6, 0.05], [0, -3.4, 0.14], [0, 0, 0.12]]);
      p.add(mesh(G.extrude(new T.Shape(needle), y[0], y[1], { bevel: 0.015 }), [M.casePolished, M.casePolished]));
      p.add(mesh(G.extrude(G.annulus(0, 0.62, [0, -2.7], 32), y[0], y[1], { bevel: 0.015 }), [M.casePolished, M.casePolished]));
      p.add(mesh(G.extrude(G.annulus(0, 0.48, [0, 0], 32), y[0] - 0.05, y[1], { bevel: 0.015 }), [M.casePolished, M.casePolished]));
    }

    /* ---------- Étendue verticale de chaque pièce (pour les axes en pointillés de l'éclaté) ---------- */
    const box = new T.Box3();
    for (const p of Object.values(P)) { box.setFromObject(p.obj); p.yr = [box.min.y, box.max.y]; }

    const axes = [
      { c: L.C, ids: ['secondsHand', 'cannon', 'hourWheel', 'center', 'fourth', 'trainBridge', 'autoBridge', 'rotor'] },
      { c: L.BAR, ids: ['barrel', 'barrelCover', 'barrelBridge', 'ratchet'] },
      { c: L.THIRD, ids: ['third', 'trainBridge'] },
      { c: L.ESC, ids: ['esc', 'trainBridge'] },
      { c: L.PAL, ids: ['pallet', 'palletBridge'] },
      { c: L.BAL, ids: ['roller', 'balance', 'hairspring', 'cock'] },
      { c: L.MW, ids: ['minuteWheel', 'plate'] },
      { c: L.CW, ids: ['crownWheel', 'barrelBridge'] },
    ];
    return { root, P, axes };
  };
})(window.W);
