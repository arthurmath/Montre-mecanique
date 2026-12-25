/* Contours du boîtier tonneau, relevés sur la photo de face de la Copilote (échelle : ouverture de lunette Ø 34,5 mm).
   Tous sont étoilés autour du centre et échantillonnés aux mêmes angles : deux contours quelconques se relient
   donc point à point, ce qui donne des biseaux de largeur variable qu'une extrusion à biseau constant ne permet pas. */
import * as T from 'three';
import type { Vec2 } from './types';

/** Quart de contour (x ≥ 0, y ≥ 0), complété par symétrie. */
export interface BarrelSpec {
  /** Demi-largeur à 3 h. */
  halfWidth: number;
  /** Hauteur à laquelle la droite du flanc rejoindrait la verticale x = halfWidth. */
  shoulder: number;
  /** Angle entre le flanc et le bord haut, avant arrondi. */
  corner: Vec2;
  /** Sommet du bord haut à 12 h, avant arrondi : au-dessus de corner[1], le bord est bombé. */
  crest: number;
  /** Longueurs entamées par les arrondis, sur le flanc, à l'angle et à 12 h. */
  flankCut: number;
  cornerCut: number;
  crestCut: number;
}

/** Silhouette de la carrure. */
export const CASE_EDGE: BarrelSpec = { halfWidth: 20.65, shoulder: 4.7, corner: [13.6, 20.8], crest: 20.8, flankCut: 4.8, cornerCut: 0.15, crestCut: 1 };
/** Pied du biseau poli de la lunette. */
export const BEZEL_FOOT: BarrelSpec = { halfWidth: 20.4, shoulder: 5.8, corner: [12.3, 19.0], crest: 20.45, flankCut: 6.2, cornerCut: 1.7, crestCut: 6 };
/** Bord du dessus brossé de la lunette. */
export const BEZEL_TOP: BarrelSpec = { halfWidth: 19.4, shoulder: 6.1, corner: [11.9, 18.25], crest: 19.6, flankCut: 5.8, cornerCut: 1.9, crestCut: 6 };

const SAMPLES = 720;
const toward = (a: Vec2, b: Vec2, d: number): Vec2 => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l];
};

function polygon(s: BarrelSpec, seg = 40): Vec2[] {
  const F: Vec2 = [s.halfWidth, s.shoulder], C = s.corner, K: Vec2 = [0, s.crest];
  const quarter: Vec2[] = [];
  const round = (a: Vec2, v: Vec2, b: Vec2, from = 0, to = 1) => {
    for (let i = 0; i <= seg; i++) {
      const t = from + (to - from) * i / seg, u = 1 - t;
      quarter.push([u * u * a[0] + 2 * u * t * v[0] + t * t * b[0], u * u * a[1] + 2 * u * t * v[1] + t * t * b[1]]);
    }
  };
  round([s.halfWidth, 0], F, toward(F, C, s.flankCut));
  round(toward(C, F, s.cornerCut), C, toward(C, K, s.cornerCut));
  const k = toward(K, C, s.crestCut);
  round(k, K, [-k[0], k[1]], 0, 0.5);             // moitié droite de l'arrondi de 12 h
  const left = quarter.slice(0, -1).reverse().map(([x, y]): Vec2 => [-x, y]);
  const half = quarter.concat(left);              // de 3 h à 9 h par 12 h
  return half.concat(half.slice(1, -1).map(([x, y]): Vec2 => [-x, -y]));
}

/** Rayons du contour à angles réguliers, dans le sens trigonométrique depuis 3 h. */
export function barrelRadii(s: BarrelSpec, n = SAMPLES): number[] {
  const p = polygon(s), out: number[] = [];
  const cross = (a: Vec2, b: Vec2) => a[0] * b[1] - a[1] * b[0];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, d: Vec2 = [Math.cos(a), Math.sin(a)];
    while (k < p.length - 1 && cross(d, p[k + 1]) <= 1e-12) k++;
    const A = p[k], B = p[(k + 1) % p.length], e: Vec2 = [B[0] - A[0], B[1] - A[1]];
    out.push(cross(A, e) / cross(d, e));
  }
  return out;
}

export const radiiToPoints = (r: readonly number[], k = 1): T.Vector2[] =>
  r.map((q, i) => { const a = i / r.length * 2 * Math.PI; return new T.Vector2(k * q * Math.cos(a), k * q * Math.sin(a)); });

/** Section du boîtier : un contour à la hauteur y. */
export interface Ring { r: readonly number[]; y: number }

/** Adoucit les arêtes entre facettes sur environ `d` mm, pour qu'elles accrochent un filet de lumière. */
export function softenRings(rings: Ring[], d: number, seg = 4): Ring[] {
  const mix = (a: Ring, b: Ring, t: number): Ring => ({ r: a.r.map((q, i) => q + (b.r[i] - q) * t), y: a.y + (b.y - a.y) * t });
  const gap = (a: Ring, b: Ring) => Math.hypot(b.y - a.y, a.r.reduce((s, q, i) => s + Math.abs(b.r[i] - q), 0) / a.r.length);
  const out: Ring[] = [rings[0]];
  for (let j = 1; j < rings.length - 1; j++) {
    const v = rings[j], cut = (o: Ring) => mix(v, o, Math.min(0.45, d / gap(v, o)));
    const a = cut(rings[j - 1]), b = cut(rings[j + 1]);
    for (let i = 0; i <= seg; i++) { const t = i / seg; out.push(mix(mix(a, v, t), mix(v, b, t), t)); }
  }
  out.push(rings[rings.length - 1]);
  return out;
}

/** Peau tendue entre des sections ordonnées du cadran (y minimal) vers le fond, normales vers l'extérieur. */
export function loft(rings: readonly Ring[]): T.BufferGeometry {
  const n = rings[0].r.length, pos: number[] = [], idx: number[] = [];
  for (const { r, y } of rings) for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI;
    pos.push(r[i] * Math.cos(a), y, -r[i] * Math.sin(a));
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = j * n + i, b = j * n + (i + 1) % n;
    idx.push(a, b, a + n, b, b + n, a + n);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
