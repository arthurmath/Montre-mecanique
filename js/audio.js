/* Sons synthétisés (Web Audio) : tic et tac de l'échappement, clic du cliquet, ronflement du rouage libre. */
(function (W) {
  'use strict';
  const TAU = Math.PI * 2;

  W.Audio = class {
    constructor() { this.ctx = null; this.on = false; this.lastClick = 0; }
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.ctx.destination);
        const sr = this.ctx.sampleRate;
        const mk = (dur, f, decay, noise, f2 = 2.73) => {
          const n = Math.floor(sr * dur), b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
          for (let i = 0; i < n; i++) {
            const t = i / sr;
            d[i] = (noise * (Math.random() * 2 - 1) + 0.6 * Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * f2 * t)) * Math.exp(-t / decay);
          }
          return b;
        };
        this.bTic = mk(0.03, 4300, 0.0026, 0.65);
        this.bTac = mk(0.03, 3500, 0.003, 0.65, 2.41);
        this.bClick = mk(0.05, 2100, 0.0045, 0.9, 3.1);
        // rouage libre : bruit filtré + dent de scie
        const nb = this.ctx.createBuffer(1, sr, sr), nd = nb.getChannelData(0);
        for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
        this.noise = this.ctx.createBufferSource(); this.noise.buffer = nb; this.noise.loop = true;
        this.bp = this.ctx.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.Q.value = 3;
        this.osc = this.ctx.createOscillator(); this.osc.type = 'sawtooth';
        this.lp = this.ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 1600;
        this.whir = this.ctx.createGain(); this.whir.gain.value = 0;
        this.noise.connect(this.bp); this.bp.connect(this.whir);
        const og = this.ctx.createGain(); og.gain.value = 0.25;
        this.osc.connect(og); og.connect(this.lp); this.lp.connect(this.whir);
        this.whir.connect(this.master);
        this.noise.start(); this.osc.start();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    play(buf, gain = 1) {
      if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = buf; s.playbackRate.value = 0.94 + Math.random() * 0.12;
      g.gain.value = gain;
      s.connect(g); g.connect(this.master); s.start();
    }
    tick(kind) { this.play(kind === 'tac' ? this.bTac : this.bTic, 0.8); }
    click() {
      const now = performance.now();
      if (now - this.lastClick < 28) return;
      this.lastClick = now;
      this.play(this.bClick, 0.9);
    }
    setWhir(level) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime, l = this.on ? Math.min(1, level) : 0;
      this.whir.gain.setTargetAtTime(l * 0.35, t, 0.08);
      this.osc.frequency.setTargetAtTime(60 + 520 * l, t, 0.1);
      this.bp.frequency.setTargetAtTime(400 + 2600 * l, t, 0.1);
    }
  };
})(window.W);
