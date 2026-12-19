/* Sons synthétisés (Web Audio) : tic et tac de l'échappement, clic du cliquet, ronflement du rouage libre. */
import { TAU } from './core';
import type { SimEvent } from './sim';

declare global {
  interface Window {
    /** Anciens Safari. */
    webkitAudioContext?: typeof AudioContext;
  }
}

/** Graphe audio, construit au premier besoin (le navigateur exige un geste de l'utilisateur). */
interface AudioGraph {
  ctx: AudioContext;
  master: GainNode;
  hits: Record<SimEvent, AudioBuffer>;
  osc: OscillatorNode;
  bp: BiquadFilterNode;
  whir: GainNode;
}

function buildGraph(): AudioGraph | null {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
  const sr = ctx.sampleRate;
  const mk = (dur: number, f: number, decay: number, noise: number, f2 = 2.73): AudioBuffer => {
    const n = Math.floor(sr * dur), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      d[i] = (noise * (Math.random() * 2 - 1) + 0.6 * Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * f2 * t)) * Math.exp(-t / decay);
    }
    return b;
  };
  const hits = {
    tic: mk(0.03, 4300, 0.0026, 0.65),
    tac: mk(0.03, 3500, 0.003, 0.65, 2.41),
    click: mk(0.05, 2100, 0.0045, 0.9, 3.1),
  };
  // rouage libre : bruit filtré + dent de scie
  const nb = ctx.createBuffer(1, sr, sr), nd = nb.getChannelData(0);
  for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(); noise.buffer = nb; noise.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3;
  const osc = ctx.createOscillator(); osc.type = 'sawtooth';
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;
  const whir = ctx.createGain(); whir.gain.value = 0;
  noise.connect(bp); bp.connect(whir);
  const og = ctx.createGain(); og.gain.value = 0.25;
  osc.connect(og); og.connect(lp); lp.connect(whir);
  whir.connect(master);
  noise.start(); osc.start();
  return { ctx, master, hits, osc, bp, whir };
}

export class WatchAudio {
  on = false;
  private graph: AudioGraph | null = null;
  private lastClick = 0;

  /** Prépare le son ; renvoie false si Web Audio n'existe pas dans ce navigateur. */
  ensure(): boolean {
    this.graph ??= buildGraph();
    if (!this.graph) return false;
    if (this.graph.ctx.state === 'suspended') void this.graph.ctx.resume();
    return true;
  }
  private play(kind: SimEvent, gain = 1): void {
    if (!this.on || !this.graph || this.graph.ctx.state !== 'running') return;
    const { ctx, hits, master } = this.graph;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = hits[kind]; s.playbackRate.value = 0.94 + Math.random() * 0.12;
    g.gain.value = gain;
    s.connect(g); g.connect(master); s.start();
  }
  tick(kind: 'tic' | 'tac'): void { this.play(kind, 0.8); }
  click(): void {
    const now = performance.now();
    if (now - this.lastClick < 28) return;
    this.lastClick = now;
    this.play('click', 0.9);
  }
  setWhir(level: number): void {
    if (!this.graph) return;
    const { ctx, whir, osc, bp } = this.graph;
    const t = ctx.currentTime, l = this.on ? Math.min(1, level) : 0;
    whir.gain.setTargetAtTime(l * 0.35, t, 0.08);
    osc.frequency.setTargetAtTime(60 + 520 * l, t, 0.1);
    bp.frequency.setTargetAtTime(400 + 2600 * l, t, 0.1);
  }
}
