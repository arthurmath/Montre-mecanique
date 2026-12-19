/* Habillage de la Copilote : boîtier tonneau octogonal 43 mm, lunette brossée à 4 vis, cadran squelette
   bleu soleillé à index appliqués, réhaut gradué, verre, fond transparent et bracelet acier intégré. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { deg, L, Part } from './core';
import type { PartOptions, Parts } from './core';
import * as G from './geometry';
import { M } from './materials';
import type { Circle, Vec2, WatchPartId } from './types';

export type WatchParts = Pick<Parts, WatchPartId>;

export function buildWatch(root: T.Group): WatchParts {
  const { H, S } = L;
  const P = {} as WatchParts;                     // rempli au fil de la construction
  const mesh = (geo: T.BufferGeometry, mat: T.Material | T.Material[]) => new T.Mesh(geo, mat);
  function part(id: WatchPartId, o: PartOptions): Part { const p = new Part(id, o); root.add(p.obj); P[id] = p; return p; }

  // Octogone à angles adoucis (demi-largeur a, demi-hauteur b, pan coupé c)
  function octo(a: number, b: number, c: number, rr = 1.2): T.Vector2[] {
    const v: Vec2[] = [[a, b - c], [a - c, b], [-(a - c), b], [-a, b - c], [-a, -(b - c)], [-(a - c), -b], [a - c, -b], [a, -(b - c)]];
    return G.hull(v.map(([x, y]): Circle => [x - Math.sign(x) * rr * 0.6, y - Math.sign(y) * rr * 0.6, rr]), 16);
  }

  /* Carrure + cornes intégrées + tube de couronne */
  {
    const p = part('caseMiddle', {
      name: 'Carrure', sub: 'habillage', ex: 0, anchor: new T.Vector3(19.2, 0, -13),
      desc: "Le corps du boîtier tonneau en acier, avec ses attaches intégrées pour le bracelet de 22 mm.",
    });
    const s = new T.Shape(octo(19.0, 19.0, 7.0));
    // ouverture large au-dessus du cadran pour loger le réhaut incliné (16.55 → 17.3)…
    s.holes.push(new T.Path(G.circlePts([0, 0], 17.35, 140)));
    p.add(mesh(G.extrude(s, -3.2, 3.9, { bevel: 0.35, bevelSeg: 2 }), [M.caseBrushed, M.casePolished]));
    // …et portée intérieure sous le cadran, qui ramène l'alésage au diamètre du mouvement
    p.add(mesh(G.extrude(G.annulus(16.25, 17.45, [0, 0], 140), H.dial[1], 3.9), [M.caseBrushed, M.casePolished]));
    for (const sg of [1, -1]) {
      const lug = G.hull([[-10.6, sg * 18.0, 0.9], [10.6, sg * 18.0, 0.9], [-10.6, sg * 21.6, 0.9], [10.6, sg * 21.6, 0.9]], 12);
      p.add(mesh(G.extrude(new T.Shape(lug), -2.3, 3.3, { bevel: 0.3, bevelSeg: 2 }), [M.caseBrushed, M.casePolished]));
    }
    const tube = mesh(new T.CylinderGeometry(1.55, 1.55, 1.6, 28), M.casePolished);
    tube.geometry.rotateZ(Math.PI / 2);
    tube.position.set(L.crownX + 0.8, L.stemY, 0);
    p.add(tube);
  }

  /* Lunette octogonale brossée, chanfrein poli, 4 vis */
  {
    const p = part('bezel', {
      name: 'Lunette', sub: 'habillage', ex: -5.3 * S, anchor: new T.Vector3(-14.5, -5.0, -14.5),
      desc: 'Lunette octogonale au dessus brossé et au chanfrein poli, tenue par quatre vis apparentes.',
    });
    const s = new T.Shape(octo(18.5, 18.5, 6.9));
    s.holes.push(new T.Path(G.circlePts([0, 0], 17.25, 140)));
    p.add(mesh(G.extrude(s, -5.0, -3.2, { bevel: 0.55, bevelSeg: 3 }), [M.caseBrushed, M.casePolished]));
    for (let k = 0; k < 4; k++) {
      const a = (45 + 90 * k) * deg, c: Vec2 = [19.3 * Math.cos(a), 19.3 * Math.sin(a)];
      p.add(G.screw(c, -5.0, 0.85, -1, M.bezelScrew, a + Math.PI / 2, M.bezelSlot)); // fente tangente au cercle des vis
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
    // index bâtons (12 h doublé)
    const yI = [H.dial[0] - 0.36, H.dial[0]];
    const baton = (ang: number, r0: number, r1: number, w: number, off = 0) => {
      const d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]];
      const q = (r: number, s: number) => new T.Vector2(d[0] * r + n[0] * (s + off), d[1] * r + n[1] * (s + off));
      return [q(r0, -w / 2), q(r1, -w / 2), q(r1, w / 2), q(r0, w / 2)];
    };
    for (let k = 0; k < 12; k++) {
      const ang = (90 + k * 30) * deg;
      const offs = k === 0 ? [-0.62, 0.62] : [0];
      for (const off of offs) {
        const w = k === 0 ? 0.72 : 0.86;
        p.add(mesh(G.extrude(new T.Shape(baton(ang, 13.2, 15.6, w, off)), yI[0], yI[1], { bevel: 0.09, bevelSeg: 2 }), [M.casePolished, M.casePolished]));
        p.add(mesh(G.extrude(new T.Shape(baton(ang, 13.55, 15.25, w * 0.45, off)), yI[0] - 0.05, yI[0] + 0.1), M.lume));
      }
    }
  }

  /* Fond saphir/minéral transparent */
  {
    const p = part('caseback', {
      name: 'Fond transparent', sub: 'habillage', ex: 7.6 * S, anchor: new T.Vector3(13, 5.5, 8),
      desc: 'Fond vissé avec hublot : il laisse voir la masse oscillante et les ponts du mouvement.',
    });
    const s = new T.Shape(octo(17.8, 17.8, 6.6));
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
    const pts: Vec2[] = [[-22.4, 0.2], [-27.3, 4.2], [-31.8, 14], [-29.2, 26.5], [-18.5, 36.6], [0, 40.6], [18.5, 36.6], [29.2, 26.5], [31.8, 14], [27.3, 4.2], [22.4, 0.2]];
    const curve = new T.CatmullRomCurve3(pts.map(([z, y]) => new T.Vector3(0, y, z)), false, 'centripetal');
    const len = curve.getLength(), pitch = 6.95, n = Math.floor(len / pitch);
    const cGeo = new RoundedBoxGeometry(12.2, 3.0, pitch - 0.35, 2, 0.6);
    const sGeo = new RoundedBoxGeometry(4.6, 2.7, pitch - 0.45, 2, 0.55);
    const center = new T.InstancedMesh(cGeo, M.caseBrushed, n);
    const side = new T.InstancedMesh(sGeo, M.casePolished, 2 * (n + 1));
    const m4 = new T.Matrix4(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(), Z = new T.Vector3(), pos = new T.Vector3();
    const place = (u: number, x: number, links: T.InstancedMesh, i: number) => {
      curve.getPointAt(u, pos); curve.getTangentAt(u, Z).normalize();
      Y.crossVectors(Z, X);
      m4.makeBasis(X, Y, Z); m4.setPosition(pos.x + x, pos.y, pos.z);
      links.setMatrixAt(i, m4);
    };
    const off = (len - n * pitch) / 2;
    for (let i = 0; i < n; i++) place((off + (i + 0.5) * pitch) / len, 0, center, i);
    for (let i = 0; i <= n; i++) {
      const u = Math.min(1, Math.max(0, (off + i * pitch) / len));
      place(u, 8.45, side, 2 * i); place(u, -8.45, side, 2 * i + 1);
    }
    p.add(center); p.add(side);
  }

  return P;
}
