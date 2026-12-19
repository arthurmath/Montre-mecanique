/* Ressorts déformables : le ressort moteur (qui s'enroule autour de l'arbre quand on remonte)
   et le spiral du balancier (qui « respire » à chaque alternance). Rubans de section rectangulaire
   recalculés à chaque image. */
import * as T from 'three';
import { TAU } from './core';
import type { Vec2 } from './types';

class Ribbon {
  readonly max: number;
  readonly X: Float32Array;                     // ligne moyenne du ruban, à remplir avant commit()
  readonly Z: Float32Array;
  readonly mesh: T.Mesh;
  private readonly thick: number;
  private readonly y0: number;
  private readonly y1: number;
  private readonly pos: Float32Array;
  private readonly nor: Float32Array;
  private readonly geo: T.BufferGeometry;

  constructor(max: number, thick: number, y0: number, y1: number, mat: T.Material) {
    this.max = max; this.thick = thick; this.y0 = y0; this.y1 = y1;
    this.pos = new Float32Array(max * 24);
    this.nor = new Float32Array(max * 24);
    this.X = new Float32Array(max); this.Z = new Float32Array(max);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('normal', new T.BufferAttribute(this.nor, 3).setUsage(T.DynamicDrawUsage));
    // Spirale parcourue en sens trigonométrique vers l'extérieur : voir l'orientation des faces
    const idx: number[] = [];
    for (let i = 0; i < max - 1; i++) {
      const a = i * 8, b = a + 8;
      const fw = (f: number) => idx.push(a + f, b + f, a + f + 1, a + f + 1, b + f, b + f + 1);
      const rv = (f: number) => idx.push(a + f, a + f + 1, b + f, a + f + 1, b + f + 1, b + f);
      rv(0); fw(2); rv(4); fw(6);           // intérieur, extérieur, dessus, dessous
    }
    g.setIndex(idx);
    g.boundingSphere = new T.Sphere(new T.Vector3(), 8);
    this.geo = g;
    this.mesh = new T.Mesh(g, mat);
  }

  commit(n: number): void {
    const p = this.pos, q = this.nor, X = this.X, Z = this.Z, h = this.thick / 2, y0 = this.y0, y1 = this.y1;
    const set = (o: number, x: number, y: number, z: number, nx: number, ny: number, nz: number) => { p[o] = x; p[o + 1] = y; p[o + 2] = z; q[o] = nx; q[o + 1] = ny; q[o + 2] = nz; };
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
      let tx = X[i1] - X[i0], tz = Z[i1] - Z[i0];
      const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      let nx = -tz, nz = tx;                                   // t × y
      if (nx * X[i] + nz * Z[i] < 0) { nx = -nx; nz = -nz; }
      const ix = X[i] - nx * h, iz = Z[i] - nz * h, ox = X[i] + nx * h, oz = Z[i] + nz * h, o = i * 24;
      set(o, ix, y0, iz, -nx, 0, -nz); set(o + 3, ix, y1, iz, -nx, 0, -nz);
      set(o + 6, ox, y0, oz, nx, 0, nz); set(o + 9, ox, y1, oz, nx, 0, nz);
      set(o + 12, ix, y1, iz, 0, 1, 0); set(o + 15, ox, y1, oz, 0, 1, 0);
      set(o + 18, ix, y0, iz, 0, -1, 0); set(o + 21, ox, y0, oz, 0, -1, 0);
    }
    this.geo.setDrawRange(0, Math.max(0, n - 1) * 24);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
  }
}

/* Ressort moteur. w = 0 : détendu (spires plaquées contre le tambour) ; w = 1 : armé (spires serrées sur l'arbre).
   Le nombre de tours de la spirale vaut N0 + Nw·w : remonter de Nw tours d'arbre ajoute Nw spires. */
export interface MainspringOptions {
  /** Rayons de l'arbre et du tambour. */
  rA: number;
  rD: number;
  thick: number;
  pitch: number;
  y0: number;
  y1: number;
  N0: number;
  Nw: number;
  mat: T.Material;
}

export class Mainspring {
  readonly mesh: T.Mesh;
  private readonly rA: number;
  private readonly rD: number;
  private readonly pitch: number;
  private readonly N0: number;
  private readonly Nw: number;
  private readonly rib: Ribbon;
  private last = -1;

  constructor({ rA, rD, thick, pitch, y0, y1, N0, Nw, mat }: MainspringOptions) {
    this.rA = rA; this.rD = rD; this.pitch = pitch; this.N0 = N0; this.Nw = Nw;
    this.rib = new Ribbon(Math.ceil((N0 + Nw) * 64) + 4, thick, y0, y1, mat);
    this.mesh = this.rib.mesh;
  }

  turns(w: number): number { return this.N0 + this.Nw * w; }

  update(w: number): void {
    if (Math.abs(w - this.last) < 1e-4) return;
    this.last = w;
    const N = this.turns(w), n = Math.min(this.rib.max, Math.ceil(N * 64) + 1);
    const c = 0.035 + 0.93 * w, k = 0.5 / N;
    const sig = (x: number) => 1 / (1 + Math.exp(-x));
    const g0 = sig(-c / k), g1 = sig((1 - c) / k);
    const free = this.rD - this.rA - this.pitch * N;
    const X = this.rib.X, Z = this.rib.Z;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), phi = TAU * N * (u - 1);
      const r = this.rA + this.pitch * N * u + free * (sig((u - c) / k) - g0) / (g1 - g0);
      X[i] = r * Math.cos(phi); Z[i] = -r * Math.sin(phi);
    }
    this.rib.commit(n);
  }
}

/* Spiral du balancier : extrémité intérieure solidaire de la virole (tourne avec le balancier),
   extrémité extérieure fixée au piton. theta : angle du balancier (rad). */
export interface HairspringOptions {
  /** Rayons intérieur (virole) et extérieur (piton). */
  r0: number;
  r1: number;
  /** Nombre de spires. */
  N: number;
  thick: number;
  y0: number;
  y1: number;
  phi0?: number;
  mat: T.Material;
}

export class Hairspring {
  readonly mesh: T.Mesh;
  private readonly r0: number;
  private readonly r1: number;
  private readonly N: number;
  private readonly phi0: number;
  private readonly n: number;
  private readonly rib: Ribbon;
  private last = 1e9;

  constructor({ r0, r1, N, thick, y0, y1, phi0 = 0, mat }: HairspringOptions) {
    this.r0 = r0; this.r1 = r1; this.N = N; this.phi0 = phi0;
    this.n = Math.ceil(N * 56) + 1;
    this.rib = new Ribbon(this.n, thick, y0, y1, mat);
    this.mesh = this.rib.mesh;
  }

  /** Extrémité extérieure, dans le plan du mouvement. */
  end(): Vec2 { const a = this.phi0 + TAU * this.N; return [this.r1 * Math.cos(a), this.r1 * Math.sin(a)]; }

  update(theta: number): void {
    if (Math.abs(theta - this.last) < 2e-4) return;
    this.last = theta;
    const { n, r0, r1, N, phi0 } = this, X = this.rib.X, Z = this.rib.Z;
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      const phi = phi0 + TAU * N * s + theta * (1 - s);
      const r = (r0 + (r1 - r0) * s) * (1 + 0.02 * theta * Math.sin(Math.PI * s));
      X[i] = r * Math.cos(phi); Z[i] = -r * Math.sin(phi);
    }
    this.rib.commit(n);
  }
}
