import { describe, expect, it } from 'vitest';
import { barrelRadii, BEZEL_FOOT, BEZEL_TOP, CASE_EDGE, loft, radiiToPoints, softenRings } from './case-outline';

const N = 720;
const edge = barrelRadii(CASE_EDGE), foot = barrelRadii(BEZEL_FOOT), top = barrelRadii(BEZEL_TOP);

/** Demi-largeur du contour à la hauteur y, côté 3 h. */
function halfWidthAt(r: number[], y: number): number {
  const p = radiiToPoints(r).slice(0, N / 4);
  const i = p.findIndex(q => q.y >= y);
  if (i < 1) return p[0].x;
  const t = (y - p[i - 1].y) / (p[i].y - p[i - 1].y);
  return p[i - 1].x + (p[i].x - p[i - 1].x) * t;
}

describe('contours du boîtier', () => {
  it('suit la silhouette relevée sur la photo, à 0,2 mm près', () => {
    const photo = [[0, 20.65], [4.1, 20.3], [7, 19.55], [9.8, 18.4], [12.7, 17.2], [15.6, 15.95], [18.4, 14.65]];
    for (const [y, x] of photo) expect(Math.abs(halfWidthAt(edge, y) - x), `y = ${y}`).toBeLessThan(0.2);
  });

  it('est symétrique par rapport aux axes 3 h - 9 h et 6 h - 12 h', () => {
    for (const r of [edge, foot, top]) for (let i = 0; i < N; i++) {
      expect(r[i]).toBeCloseTo(r[(N - i) % N], 6);
      expect(r[i]).toBeCloseTo(r[(N / 2 - i + N) % N], 6);
    }
  });

  it('emboîte ouverture, dessus de lunette, pied de lunette et carrure sans croisement', () => {
    for (let i = 0; i < N; i++) {
      expect(top[i]).toBeGreaterThan(17.5);
      expect(foot[i]).toBeGreaterThan(top[i]);
      expect(edge[i]).toBeGreaterThan(foot[i]);
    }
  });

  it('laisse de la matière autour des vis de lunette', () => {
    const d = Math.min(...radiiToPoints(top).map(p => Math.hypot(p.x - 10.1, p.y - 16.9)));
    expect(d).toBeGreaterThan(1.15);
    expect(Math.hypot(10.1, 16.9) - 17.5).toBeGreaterThan(1.15);
  });
});

describe('loft', () => {
  const rings = [{ r: foot, y: -3 }, { r: edge, y: -2 }, { r: edge, y: 3 }];

  it('oriente les normales vers l\'extérieur', () => {
    const g = loft(rings), p = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) expect(p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i)).toBeGreaterThan(0);
  });

  it('adoucit les arêtes sans déplacer les bords ni inverser les hauteurs', () => {
    const s = softenRings(rings, 0.16);
    expect(s[0]).toBe(rings[0]);
    expect(s.at(-1)).toBe(rings[2]);
    for (let i = 1; i < s.length; i++) expect(s[i].y).toBeGreaterThan(s[i - 1].y);
  });
});
