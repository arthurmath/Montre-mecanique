/* Simulation cinématique du mouvement.
   - Le balancier oscille : θ = A·sin ψ, avec ψ qui avance à 2π·f (f = 3 Hz, raquette comprise).
   - L'ancre suit la cheville par géométrie pure (fourchette), bornée par ses butées.
   - La roue d'échappement avance de 12° par alternance selon la phase de l'ancre :
     dégagement (léger recul), impulsion, chute, verrouillage.
   - Tout le rouage et les aiguilles se déduisent de l'angle T de la roue d'échappement.
   - Le ressort moteur se vide à mesure que T avance ; l'amplitude dépend du couple disponible. */
(function (W) {
  'use strict';
  const deg = Math.PI / 180, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  W.Sim = class {
    constructor() {
      const L = W.L;
      this.F0 = 3;
      this.beat = TAU / 30;                         // 12° par alternance (15 dents)
      this.K = 5400;                                // tours d'échappement par tour de barillet
      this.Ttot = this.K * L.Nwind * TAU;           // rotation d'échappement sur toute la réserve
      this.aMax = L.alphaMax;
      this.rr = L.rRoller; this.dPB = L.dPB;
      this.s0 = Math.sign(this.alphaGeom(-0.5));
      // angle de balancier où la cheville amène l'ancre en butée
      let lo = 0, hi = Math.PI / 2;
      for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (Math.abs(this.alphaGeom(m)) < this.aMax) ? lo = m : hi = m; }
      this.thLift = lo;
      // phases de la roue (fractions de la course de l'ancre)
      this.lu = 0.16; this.li = 0.9; this.ld = 0.925;
      this.imp = 10.4 * deg; this.rec = 0.35 * deg;

      this.w = 0.62;                                // ressort armé à 62 % (≈ 26 h)
      this.T = 0; this.Toff = 0;
      this.psi = 0;
      this.anchorIn = true;
      this.A = this.ampTarget();
      this.mode = 'run';
      this.mStop = 0; this.sgn = 1;
      this.omega = 0;
      this.rate = 0;
      this.crown = 0;
      this.arbor = -TAU * (7 + L.Nwind * this.w);   // arbre : extrémité intérieure du ressort
      this.clickIdx = null;
      this.simTime = 0; this.refTime = 0; this.watchRef = 0;
      this.events = [];
      this.thb = 0; this.alpha = 0; this.lam = 1; this.phase = 0;
      this.lastTickM = -1;
      const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, mi = d.getMinutes() + s / 60, h = (d.getHours() % 12) + mi / 60;
      this.offS = s / 60 * TAU; this.offM = mi / 60 * TAU; this.offH = h / 12 * TAU - this.offM / 12;
      this.apply(0, 0);
    }

    alphaGeom(th) { return Math.atan2(-this.rr * Math.sin(th), this.dPB - this.rr * Math.cos(th)); }
    // La cheville n'entraîne l'ancre que tant qu'elle est dans la fourchette (|θ| < thLift).
    // Au-delà (arc supplémentaire, jusqu'à plus d'un demi-tour), l'ancre reste en butée :
    // sans ce garde-fou, la projection géométrique la ferait repartir quand la cheville passe derrière l'axe.
    leverOf(th) {
      if (this.thLift !== undefined && Math.abs(th) >= this.thLift) return -Math.sign(th) * this.aMax;
      return clamp(this.alphaGeom(th), -this.aMax, this.aMax);
    }
    torque(w) { if (w <= 0) return 0; const t = 0.74 + 0.26 * w; return w < 0.06 ? t * w / 0.06 : t; }
    ampTarget() {
      if (!this.anchorIn) return 0;
      const a = 292 * deg * Math.sqrt(this.torque(this.w));
      return a < 105 * deg ? 0 : a;
    }
    E(l) {
      if (l <= this.lu) return -this.rec * l / this.lu;
      if (l <= this.li) { const t = (l - this.lu) / (this.li - this.lu); return -this.rec + (this.imp + this.rec) * (0.5 * t + 0.5 * sstep(t)); }
      if (l <= this.ld) return this.imp + (this.beat - this.imp) * (l - this.li) / (this.ld - this.li);
      return this.beat;
    }
    // état de l'échappement pour un angle de balancier et une alternance m
    esc(th, m) {
      const a = this.leverOf(th);
      const aStart = ((m % 2 + 2) % 2 === 0 ? this.s0 : -this.s0) * this.aMax;
      const lam = clamp((aStart - a) / (2 * aStart), 0, 1);
      return { a, lam, Tesc: m * this.beat + this.E(lam) };
    }
    apply(th, m) {
      const s = this.esc(th, m);
      const Tn = this.Toff + s.Tesc, dT = Tn - this.T;
      this.T = Tn;
      if (this.mode !== 'free') this.w = clamp(this.w - dT / this.Ttot, 0, 1);
      this.thb = th; this.alpha = s.a; this.lam = s.lam;
      const l = s.lam;
      this.phase = (l <= 0 || l >= 1) ? 0 : l < this.lu ? 1 : l < this.li ? 2 : l < this.ld ? 3 : 4;
      if (l >= this.ld && m !== this.lastTickM) { this.lastTickM = m; this.events.push(m % 2 ? 'tac' : 'tic'); }
    }

    step(dtReal, speed) {
      const dt = dtReal * speed;
      this.simTime += dt;
      const F = this.F0 * (1 + this.rate);
      // rouage libre : toujours au plus en temps réel, pour qu'on voie l'emballement
      if (this.mode === 'free') return this.stepFree(dtReal * Math.min(1, speed), F);
      const At = this.ampTarget();
      if (this.mode === 'run') {
        this.A += (At - this.A) * (1 - Math.exp(-dt / 1.2));
        const p0 = this.psi;
        let p1 = p0 + TAU * F * dt;
        if (At === 0 && this.A < this.thLift * 1.35) {
          const k = Math.ceil(p0 / Math.PI - 0.5), pe = (k + 0.5) * Math.PI;
          if (pe <= p1) { p1 = pe; this.mode = 'stopping'; this.mStop = k + 1; this.sgn = Math.sign(Math.sin(pe)) || 1; }
        }
        this.psi = p1;
        if (this.mode === 'run') this.apply(this.A * Math.sin(p1), Math.round(p1 / Math.PI));
        else this.apply(this.sgn * this.A, this.mStop);
        this.refTime += dt;
        return;
      }
      // arrêt progressif puis redémarrage dès que le ressort a assez de couple
      this.A *= Math.exp(-Math.max(dt, dtReal * 0.6) / 0.3);
      if (this.A < 0.3 * deg) { this.A = 0; this.mode = 'stopped'; }
      if (this.mode === 'stopped' && At > 0) {
        this.mode = 'run';
        this.psi = this.mStop * Math.PI;
        this.A = 6 * deg;
        this.apply(0, this.mStop);
        return;
      }
      this.apply(this.sgn * this.A, this.mStop);
    }

    stepFree(dt, F) {
      const target = 34000 * Math.sqrt(this.torque(this.w));
      this.omega += (target - this.omega) * (1 - Math.exp(-dt / 0.45));
      let dT = Math.max(0, this.omega * dt);
      dT = Math.min(dT, this.w * this.Ttot);
      this.T += dT;
      this.w = Math.max(0, this.w - dT / this.Ttot);
      if (this.w <= 0) this.omega *= Math.exp(-dt / 0.15);
      this.A *= Math.exp(-dt / 7);
      this.psi += TAU * F * dt;
      this.thb = this.A * Math.sin(this.psi);
      this.phase = 0;
    }

    removeAnchor() {
      if (!this.anchorIn) return;
      this.anchorIn = false; this.mode = 'free'; this.omega = 0;
    }
    insertAnchor() {
      if (this.anchorIn) return;
      this.anchorIn = true;
      const th = this.thb;
      this.mode = 'stopping';
      this.sgn = Math.sign(th) || 1;
      this.A = Math.abs(th);
      this.mStop = Math.round(this.psi / Math.PI) + 1;
      const s = this.esc(this.sgn * this.A, this.mStop), pitch = 2 * this.beat;
      this.Toff = Math.round((this.T - s.Tesc) / pitch) * pitch;
      this.omega = 0;
      this.apply(this.sgn * this.A, this.mStop);
    }

    // Remontage : dCrown en radians de couronne (sens de remontage > 0)
    wind(dCrown) {
      this.crown += dCrown;
      if (dCrown <= 0) return;
      const L = W.L, dA = dCrown * L.windRatio;
      this.arbor -= dA;
      this.w = Math.min(1, this.w + dA / (TAU * L.Nwind));
      const idx = Math.floor((L.CLICK.c - this.arbor) / (TAU / L.Z.ratchet));
      if (this.clickIdx !== null && idx !== this.clickIdx) this.events.push('click');
      this.clickIdx = idx;
    }
    clickLift() {
      const L = W.L, p = TAU / L.Z.ratchet;
      let f = ((L.CLICK.c - this.arbor) % p + p) % p / p;
      return f < 0.9 ? f / 0.9 : (1 - f) / 0.1;
    }

    hands() {
      const m = this.offM + this.T / 720;
      return { s: this.offS + this.T / 12, m, h: m / 12 + this.offH };
    }
    timeString() {
      const { s, m, h } = this.hands();
      const md = (a, n) => Math.floor(((a / TAU) % 1 + 1) % 1 * n);
      let hh = md(h, 12); if (hh === 0) hh = 12;
      return `${String(hh).padStart(2, '0')}:${String(md(m, 60)).padStart(2, '0')}:${String(md(s, 60)).padStart(2, '0')}`;
    }
    reserveH() { return this.w * W.L.reserveH; }
    watchElapsed() { return (this.T / this.beat) / 6; }        // secondes « vues » par la montre
    resetDrift() { this.refTime = 0; this.watchRef = this.watchElapsed(); }
    drift() { return (this.watchElapsed() - this.watchRef) - this.refTime; }
  };
})(window.W);
