/* Contrat entre l'orchestration (main) et l'interface (ui) : état partagé et actions. */
import type * as T from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { WatchAudio } from './audio';
import type { Chapter } from './chapters';
import type { Part, Parts } from './core';
import type { Labels } from './labels';
import type { Sim } from './sim';

export interface App {
  readonly chapters: Chapter[];
  readonly sim: Sim;
  readonly audio: WatchAudio;
  readonly labels: Labels;
  readonly P: Parts;
  readonly camera: T.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly renderer: T.WebGLRenderer;
  readonly scene: T.Scene;

  /** Indice du chapitre courant (-1 avant le premier affichage). */
  ci: number;
  /** Vitesse du temps : 1 = temps réel. */
  speed: number;
  paused: boolean;
  /** Bouton « Remonter » maintenu. */
  winding: boolean;
  xray: boolean;
  /** Écartement de la vue éclatée, de 0 à 1. */
  explode: number;
  axesOn: boolean;
  /** Marche maximale réglable à la raquette (fraction de la fréquence). */
  readonly rateMax: number;
  hovered: Part | null;
  selected: Part | null;
  /** Message affiché près du bouton de retrait de l'ancre. */
  freeMsg: string;
  /** Instant et réserve au retrait de l'ancre ; null une fois le ressort vidé. */
  freeStart: number | null;
  freeW: number;

  go(i: number, instant?: boolean): void;
  setSpeed(s: number): void;
  setPaused(v: boolean): void;
  setExplode(v: number, user?: boolean): void;
  setXray(on: boolean): void;
  /** v : position de la raquette, de -1 (retard) à 1 (avance). */
  setRate(v: number): void;
  toggleAnchor(): void;
  select(p: Part | null): void;
}
