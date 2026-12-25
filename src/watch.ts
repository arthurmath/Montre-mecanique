/* Habillage de la Copilote : boîtier tonneau 41 mm aux flancs galbés, lunette brossée à 4 vis, cadran squelette
   bleu soleillé à index appliqués, réhaut gradué, verre, fond transparent et bracelet acier intégré. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { barrelRadii, BEZEL_FOOT, BEZEL_TOP, CASE_EDGE, loft, radiiToPoints, softenRings } from './case-outline';
import { deg, L, lerp, Part, smooth } from './core';
import type { PartOptions, Parts } from './core';
import * as G from './geometry';
import { M } from './materials';
import type { Vec2, WatchPartId } from './types';

export type WatchParts = Pick<Parts, WatchPartId>;

export function buildWatch(root: T.Group): WatchParts {
  const { H, S } = L;
  const P = {} as WatchParts;                     // rempli au fil de la construction
  const mesh = (geo: T.BufferGeometry, mat: T.Material | T.Material[]) => new T.Mesh(geo, mat);
  function part(id: WatchPartId, o: PartOptions): Part { const p = new Part(id, o); root.add(p.obj); P[id] = p; return p; }

  const rim = barrelRadii(CASE_EDGE), foot = barrelRadii(BEZEL_FOOT), top = barrelRadii(BEZEL_TOP);
  const shrink = (r: readonly number[], d: number) => r.map(q => q - d);
  // Face plane percée d'un trou rond, tournée vers le cadran (-1) ou vers le fond (1)
  const flatFace = (r: readonly number[], hole: number, y: number, side: 1 | -1) => {
    const s = new T.Shape(radiiToPoints(r));
    s.holes.push(new T.Path(G.circlePts([0, 0], hole, 180)));
    const g = new T.ShapeGeometry(s);
    g.rotateX(-side * Math.PI / 2);
    g.translate(0, y, 0);
    return g;
  };
  // Paroi intérieure de révolution : profil (rayon, hauteur) décrit du fond vers le cadran
  const bore = (profile: Vec2[]) => new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 180);

  /* Carrure + cornes intégrées + tube de couronne */
  {
    const p = part('caseMiddle', {
      name: 'Carrure', sub: 'habillage', ex: 0, anchor: new T.Vector3(17, 0, -13),
      desc: "Le corps du boîtier tonneau en acier poli, aux flancs galbés, avec ses attaches intégrées pour le bracelet de 22 mm.",
    });
    // biseau poli, presque nul à 3 h et large aux angles, qui descend de la lunette vers le flanc
    const back = shrink(rim, 0.7);
    p.add(mesh(loft(softenRings([{ r: foot, y: -3.2 }, { r: rim, y: -2.4 }, { r: rim, y: 3.2 }, { r: back, y: 3.9 }], 0.16)), M.caseBevel));
    p.add(mesh(flatFace(foot, 17.35, -3.2, -1), M.caseBrushed));
    p.add(mesh(flatFace(back, 17.35, 3.9, 1), M.caseBrushed));
    // ouverture large au-dessus du cadran pour loger le réhaut incliné (16.55 → 17.3)…
    p.add(mesh(bore([[17.35, 3.9], [17.35, -3.2]]), M.casePolished));
    // …et portée intérieure sous le cadran, qui ramène l'alésage au diamètre du mouvement
    p.add(mesh(G.extrude(G.annulus(16.25, 17.45, [0, 0], 140), H.dial[1], 3.9), [M.caseBrushed, M.casePolished]));
    // deux cornes par côté, dans le prolongement des flancs, autour du maillon central
    for (const sy of [1, -1]) for (const sx of [1, -1]) {
      const pts: Vec2[] = [[6.4, 20.3], [13.6, 20.3], [13.55, 20.75], [12.3, 23.6], [11.95, 23.9], [6.4, 23.9]];
      const horn = pts.map(([x, y]) => new T.Vector2(sx * x, sy * y));
      const geo = G.extrude(new T.Shape(horn), -2.1, 3.3, { bevel: 0.14, bevelSeg: 2 });
      // le dessus plonge vers le bracelet
      const v = geo.getAttribute('position');
      for (let i = 0; i < v.count; i++) if (v.getY(i) < 0) v.setY(i, v.getY(i) + 0.32 * Math.max(0, Math.abs(v.getZ(i)) - 20.8));
      geo.computeVertexNormals();
      p.add(mesh(geo, M.caseBevel));
    }
    const tube = mesh(new T.CylinderGeometry(1.55, 1.55, 1.6, 28), M.casePolished);
    tube.geometry.rotateZ(Math.PI / 2);
    tube.position.set(L.crownX + 0.8, L.stemY, 0);
    p.add(tube);
  }

  /* Lunette tonneau : dessus brossé, biseau poli, 4 vis */
  {
    const p = part('bezel', {
      name: 'Lunette', sub: 'habillage', ex: -5.3 * S, anchor: new T.Vector3(-13, -5.0, -14),
      desc: 'Lunette tonneau aux angles arrondis, au dessus brossé et au biseau poli, tenue par quatre vis apparentes.',
    });
    p.add(mesh(flatFace(top, 17.5, -5.0, -1), M.caseBrushed));
    p.add(mesh(loft(softenRings([{ r: shrink(top, 0.01), y: -5.0 }, { r: top, y: -4.99 }, { r: foot, y: -3.75 }, { r: foot, y: -3.2 }], 0.12)), M.caseBevel));
    p.add(mesh(bore([[17.25, -3.2], [17.25, -4.75], [17.5, -5.0]]), M.casePolished));
    p.add(mesh(flatFace(foot, 17.25, -3.2, 1), M.caseBrushed));
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
      p.add(G.screw([sx * 10.1, sy * 16.9], -4.9, 1.15, -1, M.bezelScrew, -sx * sy * 20 * deg, M.bezelSlot));
    }
  }

  /* Verre minéral */
  {
    const p = part('crystal', {
      name: 'Verre minéral', sub: 'habillage', ex: -4.8 * S, anchor: new T.Vector3(8, -4.8, -8),
      desc: 'Verre minéral plat : il protège le cadran (étanchéité 50 m).',
    });
    p.add(mesh(G.extrude(G.annulus(0, 17.4, [0, 0], 120), -4.82, -4.2, { bevel: 0.12 }), M.glass), { cast: false });
  }

  /* Cadran squelette : anneau bleu soleillé, index appliqués, réhaut gradué */
  {
    const p = part('dial', {
      name: 'Cadran squelette', sub: 'habillage', label: true, ex: -1.95 * S, anchor: new T.Vector3(-15.0, H.dial[0], 4.5),
      desc: "Anneau bleu soleillé, ouvert au centre : on voit le mouvement côté cadran. Index appliqués polis, remplis de matière luminescente.",
    });
    const ring = new T.RingGeometry(12.75, 16.6, 160, 1);
    ring.rotateX(Math.PI / 2);
    const face = mesh(ring, M.dial);
    face.position.y = H.dial[0];
    p.add(face);
    const back = new T.RingGeometry(12.75, 16.6, 96, 1);
    back.rotateX(-Math.PI / 2);
    const bm = mesh(back, M.plate);
    bm.position.y = H.dial[1];
    p.add(bm, { pick: false });
    const edgeMat = M.plateEdge.clone();
    edgeMat.side = T.DoubleSide;
    const edge = mesh(new T.CylinderGeometry(12.75, 12.75, H.dial[1] - H.dial[0], 160, 1, true), edgeMat);
    edge.position.y = (H.dial[0] + H.dial[1]) / 2;
    p.add(edge);
    // réhaut incliné jusqu'à la lunette
    const fl = new T.LatheGeometry([new T.Vector2(16.55, H.dial[0] + 0.02), new T.Vector2(17.3, -3.22)], 180);
    M.flange.side = T.DoubleSide;
    p.add(mesh(fl, M.flange));
    // index bâtons, taillés en pointe côté centre (12 h doublé)
    const yI = [H.dial[0] - 0.36, H.dial[0]];
    const baton = (ang: number, r0: number, r1: number, w: number, off = 0) => {   // r0 : bout de la pointe
      const d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]];
      const q = (r: number, s: number) => new T.Vector2(d[0] * r + n[0] * (s + off), d[1] * r + n[1] * (s + off));
      const rs = r0 + w * 0.6;                      // épaulement : pointe d'environ 80°
      return [q(r0, 0), q(rs, -w / 2), q(r1, -w / 2), q(r1, w / 2), q(rs, w / 2)];
    };
    for (let k = 0; k < 12; k++) {
      const ang = (90 + k * 30) * deg;
      const offs = k === 0 ? [-0.62, 0.62] : [0];
      for (const off of offs) {
        const w = k === 0 ? 0.72 : 0.86;
        p.add(mesh(G.extrude(new T.Shape(baton(ang, 12.9, 15.6, w, off)), yI[0], yI[1], { bevel: 0.09, bevelSeg: 2 }), [M.casePolished, M.casePolished]));
        p.add(mesh(G.extrude(new T.Shape(baton(ang, 13.3, 15.3, w * 0.55, off)), yI[0] - 0.05, yI[0] + 0.1), M.lume));
      }
    }
  }

  /* Fond saphir/minéral transparent */
  {
    const p = part('caseback', {
      name: 'Fond transparent', sub: 'habillage', ex: 7.6 * S, anchor: new T.Vector3(13, 5.5, 8),
      desc: 'Fond vissé avec hublot : il laisse voir la masse oscillante et les ponts du mouvement.',
    });
    const s = new T.Shape(radiiToPoints(foot, 0.94));
    s.holes.push(new T.Path(G.circlePts([0, 0], 14.4, 120)));
    p.add(mesh(G.extrude(s, 3.9, 5.4, { bevel: 0.45, bevelSeg: 2 }), [M.caseBrushed, M.casePolished]));
    p.add(mesh(G.extrude(G.annulus(0, 14.6, [0, 0], 96), 4.5, 5.05, { bevel: 0.08 }), M.glass), { cast: false });
  }

  /* Bracelet acier intégré à maillons en H */
  {
    const p = part('bracelet', {
      name: 'Bracelet acier 22 mm', sub: 'habillage', ex: 0, anchor: new T.Vector3(0, 40.5, 0),
      desc: 'Bracelet acier aux maillons brossés et polis, intégré au boîtier.',
    });
    const pts: Vec2[] = [[-20.95, -0.2], [-26.6, 4.0], [-31.8, 14], [-29.2, 26.5], [-18.5, 36.6], [0, 40.6], [18.5, 36.6], [29.2, 26.5], [31.8, 14], [26.6, 4.0], [20.95, -0.2]];
    const curve = new T.CatmullRomCurve3(pts.map(([z, y]) => new T.Vector3(0, y, z)), false, 'centripetal');
    const len = curve.getLength(), n = Math.round(len / 6.95), pitch = len / n;
    const cGeo = new RoundedBoxGeometry(12.2, 3.0, pitch - 0.35, 2, 0.6);
    const sGeo = new RoundedBoxGeometry(4.6, 2.7, pitch - 0.45, 2, 0.55);
    const center = new T.InstancedMesh(cGeo, M.caseBrushed, n);
    const side = new T.InstancedMesh(sGeo, M.caseBevel, 2 * (n - 1));
    const m4 = new T.Matrix4(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(), Z = new T.Vector3(), pos = new T.Vector3(), size = new T.Vector3();
    const place = (u: number, x: number, links: T.InstancedMesh, i: number, w = 1) => {
      curve.getPointAt(u, pos); curve.getTangentAt(u, Z).normalize();
      Y.crossVectors(Z, X);
      m4.makeBasis(X, Y, Z); m4.scale(size.set(w, 1, 1)); m4.setPosition(pos.x + x, pos.y, pos.z);
      links.setMatrixAt(i, m4);
    };
    for (let i = 0; i < n; i++) place((i + 0.5) * pitch / len, 0, center, i);
    // maillons latéraux en quinconce : le premier bute contre les cornes, puis le bracelet s'affine
    const xIn = 6.2;
    for (let i = 1; i < n; i++) {
      const d = i * pitch, xOut = lerp(11.7, 10.4, smooth((Math.min(d, len - d) - pitch) / 25)), w = (xOut - xIn) / 4.6;
      place(d / len, (xIn + xOut) / 2, side, 2 * (i - 1), w); place(d / len, -(xIn + xOut) / 2, side, 2 * (i - 1) + 1, w);
    }
    p.add(center); p.add(side);
  }

  return P;
}
