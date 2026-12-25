/* Anatomie d'une montre mécanique — noyau : utilitaires, sous-systèmes, cotes du mouvement, registre des pièces.
   Unité : le millimètre. Repère du mouvement : +Y vers le fond (côté ponts), -Y vers le cadran.
   Les plans sont dessinés « vus côté ponts » en coordonnées 2D (xs, ys) avec xs = x et ys = -z :
   ys pointe vers 12 h, la couronne (3 h) est du côté -x. */
import * as T from 'three';
import type { Hairspring, Mainspring } from './springs';
import type { PartId, SubId, Vec2 } from './types';

/* ---------- Utilitaires ---------- */
export const deg = Math.PI / 180, TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const easeInOut = (t: number): number => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const norm = (v: Vec2): Vec2 => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
export const add = (a: Vec2, b: Vec2, k = 1): Vec2 => [a[0] + b[0] * k, a[1] + b[1] * k];
export const scale = (v: Vec2, k: number): Vec2 => [v[0] * k, v[1] * k];
export const dir = (a: number): Vec2 => [Math.cos(a), Math.sin(a)];
export const lerp2 = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/* ---------- Les cinq sous-systèmes (+ bâti, automatique, habillage) ---------- */
export interface SubSystem {
  /** Numéro affiché, absent hors des cinq sous-systèmes. */
  n?: number;
  name: string;
  long: string;
  color: string;
}

export const SUBS: Record<SubId, SubSystem> = {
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
const R = 15.45;                                 // Ø 30,9 mm
// Nombres de dents
const Z = {
  barrel: 75, centerPinion: 10, center: 80, thirdPinion: 10, third: 75, fourthPinion: 10,
  fourth: 72, escPinion: 6, esc: 15, ratchet: 60, crownWheel: 30, windPinion: 16,
  cannon: 12, minuteWheel: 36, minutePinion: 10, hourWheel: 40,
};
const C: Vec2 = [0, 0];

// Barillet → pignon de centre (×7,5)
const BAR: Vec2 = [-3.6, 5.4];
const dBC = Math.hypot(BAR[0], BAR[1]);
const rBarrel = dBC * 75 / 85;
const rCenterPinion = dBC * 10 / 85;

// Roue de centre → pignon moyen (×8) ; roue moyenne → pignon de secondes (×7,5)
const d23 = 4.9;
const THIRD = scale(norm([-1.9, -4.52]), d23);
const rCenter = d23 * 80 / 90, rThirdPinion = d23 * 10 / 90;
const rThird = d23 * 75 / 85, rFourthPinion = d23 * 10 / 85;

// Roue de secondes (au centre, secondes directes) → pignon d'échappement (×12)
const rFourth = 4.35, rEscPinion = 4.35 * 6 / 72;
const dFE = rFourth + rEscPinion;

// Échappement à ancre suisse et balancier
const rEsc = 2.25;                               // rayon de pointe des dents
const dEP = rEsc / Math.cos(30 * deg);           // entraxe roue / ancre (palettes tangentes)
const rRoller = 0.62;                            // rayon de la cheville de plateau
const dPB = 3.52;                                // entraxe ancre / balancier
const fork = dPB - rRoller;                      // longueur de la fourchette
const BAL: Vec2 = [6.788, -6.788];
const rBal = 4.6;
const Rb = Math.hypot(BAL[0], BAL[1]), D = dEP + dPB;
const cosD = (Rb * Rb + dFE * dFE - D * D) / (2 * Rb * dFE);
const aE = Math.atan2(BAL[1], BAL[0]) + Math.acos(clamp(cosD, -1, 1));
const ESC: Vec2 = [dFE * Math.cos(aE), dFE * Math.sin(aE)];
const uEP = norm([BAL[0] - ESC[0], BAL[1] - ESC[1]]);
const PAL = add(ESC, uEP, dEP);
const alphaMax = 5.3 * deg;                      // demi-course de l'ancre (butées)
// angle d'ancre « palette d'entrée verrouillée » : signe du moment de la force de repos autour de l'ancre
const Qe = add([-dEP, 0], dir(30 * deg), rEsc);
const aEL = -Qe[1] * Math.cos(30 * deg) + Qe[0] * Math.sin(30 * deg) > 0 ? -alphaMax : alphaMax;

// Minuterie (côté cadran)
const MW: Vec2 = [-1.72, 1.72];

// Pieds du coq et du pont de rouage
const COCKFOOT: Vec2 = [12.1, -3.3];
const F1: Vec2 = [-3.2, -9.5], F2: Vec2 = [9.5, 1.5];

// Remontoir : couronne → pignon de remontoir → roue de couronne → rochet (arbre de barillet)
const rRatchet = 4.3;
const rCrownWheel = rRatchet * Z.crownWheel / Z.ratchet;
const dRC = rRatchet + rCrownWheel, cwy = rCrownWheel - 0.3;
const CW: Vec2 = [BAR[0] - Math.sqrt(dRC * dRC - (cwy - BAR[1]) ** 2), cwy];
const stemY = 1.6;
const rWindPinion = 0.95;
const windRatio = Z.windPinion / Z.ratchet;      // tours d'arbre par tour de couronne (16/60)
const reserveH = 42;                             // réserve de marche annoncée
const barrelH = 7.5;                             // période du barillet (h)
const Nwind = reserveH / barrelH;                // tours de barillet sur toute la réserve (5,6)
const crownX = -20.9;                            // face intérieure de la couronne
const S = 3.8;                                   // pas d'écartement de la vue éclatée (mm)

// Cliquet : bec au contact du rochet, pivot, angle du contact autour du barillet
const clickTip = add(BAR, dir(-30 * deg), rRatchet - 0.16);
const CLICK = { tip: clickTip, piv: add(clickTip, dir(20 * deg), 1.9), c: -30 * deg };

// Hauteurs [bas, haut] le long de l'axe (Y)
const H = {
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
  rotor: [3.52, 3.82],
  cannon: [-2.95, -1.45], cannonTeeth: [-1.78, -1.5],
  minuteWheel: [-1.78, -1.62], minutePinion: [-2.14, -1.8],
  hourWheel: [-2.14, -2.0], hourPipe: [-3.02, -2.0],
  dial: [-2.6, -2.36],
  hourHand: [-3.12, -2.99], minuteHand: [-3.45, -3.32], secondsHand: [-3.76, -3.68],
} satisfies Record<string, Vec2>;

export const L = {
  R, Z, H, S,
  // centres des mobiles et pieds de ponts
  C, BAR, THIRD, ESC, PAL, BAL, MW, CW, COCKFOOT, F1, F2, CLICK,
  // rayons
  rBarrel, rCenterPinion, rCenter, rThirdPinion, rThird, rFourthPinion, rFourth, rEscPinion,
  rEsc, rRoller, rBal, rRatchet, rCrownWheel, rWindPinion,
  // échappement
  dEP, dPB, fork, uEP, alphaMax, aEL,
  // remontoir et réserve de marche
  stemY, windRatio, reserveH, barrelH, Nwind, crownX,
};

/* ---------- Registre des pièces ---------- */
export interface PartOptions {
  name: string;
  sub: SubId;
  desc: string;
  /** Décalage en vue éclatée, le long de l'axe Y. */
  ex?: number;
  /** Décalage en vue éclatée, le long de l'axe X. */
  exX?: number;
  label?: boolean;
  speed?: string;
  /** Point d'attache de l'étiquette, en coordonnées locales. */
  anchor?: T.Vector3;
  /** L'attache suit la rotation de la pièce. */
  anchorRot?: boolean;
}

export interface AddOptions {
  pick?: boolean;
  cast?: boolean;
  receive?: boolean;
  to?: T.Object3D | null;
}

export class Part {
  readonly id: PartId;
  readonly name: string;
  readonly sub: SubId;
  desc: string;
  readonly ex: number;
  readonly exX: number;
  readonly label: boolean;
  readonly speed: string | null;
  readonly anchor: T.Vector3;
  readonly anchorRot: boolean;

  readonly obj = new T.Group();
  rot: T.Group | null = null;           // groupe tournant, animé par la simulation
  c: Vec2 | null = null;                // centre dans le plan du mouvement
  yr: Vec2 = [0, 0];                    // étendue verticale [bas, haut]
  readonly mats: T.Material[] = [];
  readonly pick: T.Mesh[] = [];
  op = 1; opT = 1;                      // opacité (courante, cible)
  lift = 0; liftT = 0;                  // décalage supplémentaire le long de Y (chapitres)
  glow = 0;                             // surbrillance
  private readonly owned = new Map<T.Material, T.Material>();

  constructor(id: PartId, o: PartOptions) {
    this.id = id;
    this.name = o.name;
    this.sub = o.sub;
    this.desc = o.desc;
    this.ex = o.ex ?? 0;
    this.exX = o.exX ?? 0;
    this.label = o.label ?? false;
    this.speed = o.speed ?? null;
    this.anchor = o.anchor ?? new T.Vector3();
    this.anchorRot = o.anchorRot ?? false;
    this.obj.name = id;
  }

  /** Copie de la matière propre à cette pièce, pour régler son opacité et sa surbrillance séparément. */
  private own(mat: T.Material): T.Material {
    let c = this.owned.get(mat);
    if (!c) {
      c = mat.clone();
      c.userData.op = mat.opacity;
      c.userData.tr = mat.transparent;
      c.userData.em = c instanceof T.MeshStandardMaterial ? c.emissive.clone() : null;
      this.owned.set(mat, c);
      this.mats.push(c);
    }
    return c;
  }

  add<O extends T.Object3D>(obj: O, { pick = true, cast = true, receive = true, to = null }: AddOptions = {}): O {
    obj.traverse(m => {
      if (!(m instanceof T.Mesh)) return;
      const mat: T.Material | T.Material[] = m.material;
      m.material = Array.isArray(mat) ? mat.map(x => this.own(x)) : this.own(mat);
      m.castShadow = cast; m.receiveShadow = receive;
      if (pick) { this.pick.push(m); m.userData.part = this; }
    });
    (to ?? this.rot ?? this.obj).add(obj);
    return obj;
  }

  setOpacity(o: number): void {
    this.op = o;
    for (const m of this.mats) {
      const base: number = m.userData.op, tr: boolean = m.userData.tr || o < 0.995;
      m.opacity = base * o;
      if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }   // le programme change (define OPAQUE)
      m.depthWrite = o > 0.55 && !m.userData.tr;
    }
    this.obj.visible = o > 0.004;
  }

  setGlow(color: T.Color, k: number): void {
    for (const m of this.mats) {
      if (!(m instanceof T.MeshStandardMaterial)) continue;
      m.emissive.copy(m.userData.em);
      if (k > 0) m.emissive.lerp(color, k);
    }
  }
}

/** Pièce dotée d'un groupe tournant. */
export type RotatingPart = Part & { rot: T.Group };

/** Pièces qui portent des éléments animés particuliers. */
interface SpecialParts {
  mainspring: RotatingPart & { spring: Mainspring };
  hairspring: RotatingPart & { spring: Hairspring };
  /** beta : orientation de l'ancre au repos, de son pivot vers le balancier. */
  pallet: RotatingPart & { beta: number };
  cock: Part & { raquette: T.Group };
}

type FixedPartId = 'plate' | 'palletBridge' | 'trainBridge' | 'barrelBridge' | 'autoBridge'
  | 'caseMiddle' | 'bezel' | 'crystal' | 'dial' | 'caseback' | 'bracelet';

/** Registre complet : chaque identifiant donne le type exact de sa pièce. */
export type Parts = {
  [K in PartId]: K extends keyof SpecialParts ? SpecialParts[K] : K extends FixedPartId ? Part : RotatingPart;
};
