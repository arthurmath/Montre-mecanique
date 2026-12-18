/* Interface : chapitres, barre de commandes, lectures en direct, info-bulle et fiche de pièce. */
(function (W) {
  'use strict';
  const $ = s => document.querySelector(s);
  const TAU = Math.PI * 2, deg = Math.PI / 180;
  const fr = (v, d = 0) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const signed = (v, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '') + fr(Math.abs(v), d);

  W.UI = class {
    constructor(A) {
      this.A = A;
      this.live = [];
      const ch = A.chapters;
      $('#steps').innerHTML = ch.map((c, i) =>
        `<button data-i="${i}" style="--c:${c.sub ? W.SUBS[c.sub].color : '#dfe6f2'}">${c.sub ? '<i></i>' : ''}${c.nav}</button>`).join('');
      $('#steps').addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) A.go(+b.dataset.i); });
      $('#prev').addEventListener('click', () => A.go(A.ci - 1));
      $('#next').addEventListener('click', () => A.go(A.ci + 1));
      $('#chapter').addEventListener('click', e => {
        const b = e.target.closest('[data-go]');
        if (b) A.go(ch.findIndex(c => c.id === b.dataset.go));
      });
      document.querySelectorAll('.sp').forEach(b => b.addEventListener('click', () => A.setSpeed(+b.dataset.s)));
      $('#pause').addEventListener('click', () => A.setPaused(!A.paused));
      $('#explode').addEventListener('input', e => A.setExplode(+e.target.value, true));
      const toggle = (id, fn) => {
        const b = $(id);
        b.addEventListener('click', () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); fn(on); });
      };
      toggle('#t-labels', on => { A.labels.enabled = on; });
      toggle('#t-xray', on => A.setXray(on));
      toggle('#t-sound', on => {
        A.audio.on = on && A.audio.ensure();
        if (!A.audio.on) { A.audio.setWhir(0); if (on) { $('#t-sound').classList.remove('on'); } }
      });
      const wb = $('#wind');
      const stop = () => { A.winding = false; wb.classList.remove('active'); };
      wb.addEventListener('pointerdown', e => {
        e.preventDefault(); A.winding = true; wb.classList.add('active');
        try { wb.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => wb.addEventListener(ev, stop));
      wb.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); A.winding = true; wb.classList.add('active'); } });
      wb.addEventListener('keyup', stop);
      wb.addEventListener('blur', stop);
      wb.addEventListener('contextmenu', e => e.preventDefault());
      $('#card-x').addEventListener('click', () => A.select(null));
      document.addEventListener('keydown', e => {
        if (e.target.closest && e.target.closest('input, textarea, select')) return;
        if (e.key === 'ArrowRight' || e.key === 'PageDown') A.go(A.ci + 1);
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') A.go(A.ci - 1);
        else if (e.key === 'Escape') A.select(null);
      });
    }

    renderChapter(i) {
      const A = this.A, c = A.chapters[i], art = $('#chapter');
      art.style.setProperty('--c', c.sub ? W.SUBS[c.sub].color : '#f2c14e');
      art.innerHTML = c.html;
      art.scrollTop = 0;
      document.querySelectorAll('#steps button').forEach((b, k) => b.classList.toggle('on', k === i));
      $('#count').textContent = `${i + 1} / ${A.chapters.length}`;
      $('#prev').disabled = i === 0;
      $('#next').disabled = i === A.chapters.length - 1;
      $('#phase').hidden = !c.phase;
      this.live = [...art.querySelectorAll('[data-live]')];
      const ab = $('#anchor-btn');
      if (ab) { ab.addEventListener('click', () => A.toggleAnchor()); this.syncAnchor(); }
      const rate = $('#rate');
      if (rate) { rate.value = String(A.sim.rate / A.rateMax); rate.addEventListener('input', e => A.setRate(+e.target.value)); }
    }
    syncAnchor() {
      const b = $('#anchor-btn'), m = $('#anchor-msg');
      if (b) b.textContent = this.A.sim.anchorIn ? "Retirer l'ancre" : "Remettre l'ancre";
      if (m) m.textContent = this.A.freeMsg || '';
    }
    setSpeedUI(speed, paused) {
      document.querySelectorAll('.sp').forEach(b => b.classList.toggle('on', !paused && +b.dataset.s === speed));
      const p = $('#pause');
      p.textContent = paused ? '▶' : '❚❚';
      p.classList.toggle('on', paused);
      p.setAttribute('aria-label', paused ? 'Reprendre' : 'Pause');
    }
    setExplodeUI(v) { $('#explode').value = String(v); }

    readouts() {
      const s = this.A.sim;
      $('#r-time').textContent = s.timeString();
      $('#r-freq').textContent = `${fr(s.F0 * (1 + s.rate), Math.abs(s.rate) > 1e-6 ? 4 : 0)} Hz`;
      $('#r-amp').textContent = !s.anchorIn ? 'ancre retirée' : s.mode === 'run' ? `${fr(s.A / deg)}°` : 'arrêt';
      $('#g-fill').style.width = `${(s.w * 100).toFixed(1)}%`;
      $('#g-h').textContent = `${fr(s.reserveH())} h`;
      for (const el of this.live) {
        const k = el.dataset.live;
        let t = '';
        if (k === 'reserve') t = `${fr(s.reserveH(), 1)} h`;
        else if (k === 'torque') t = `${fr(s.torque(s.w) * 100)} %`;
        else if (k === 'energy') t = `${fr(0.35 * s.w, 2)} J`;
        else if (k === 'crown') t = fr(s.crown / TAU, 1);
        else if (k === 'beats') t = fr(Math.max(0, Math.floor((s.T - s.Toff) / s.beat)));
        else if (k === 'locked') {
          const frac = s.mode === 'run' && s.A > s.thLift ? 2 / Math.PI * Math.asin(s.thLift / s.A) : 1;
          t = s.mode === 'run' ? `${fr((1 - frac) * 100)} %` : '100 %';
        }
        else if (k === 'rate') t = `${signed(s.rate * 86400)} s`;
        else if (k === 'freq') t = `${fr(s.F0 * (1 + s.rate), 4)} Hz`;
        else if (k === 'drift') t = `${signed(s.drift(), 1)} s`;
        else if (k === 'amp') t = s.mode === 'run' ? `${fr(s.A / deg)}°` : 'arrêt';
        if (el.textContent !== t) el.textContent = t;
      }
    }
    phase(ph) {
      const spans = document.querySelectorAll('#phase span');
      spans.forEach(sp => sp.classList.toggle('on', +sp.dataset.ph === ph));
    }
    tooltip(p, x, y) {
      const tt = $('#tooltip');
      if (!p) { tt.hidden = true; return; }
      tt.hidden = false;
      if (tt.dataset.id !== p.id) {
        tt.dataset.id = p.id;
        tt.innerHTML = '';
        tt.append(p.name);
        const sm = document.createElement('small');
        sm.textContent = p.id === 'crown' ? 'Glissez pour remonter' : W.SUBS[p.sub].name;
        tt.append(sm);
      }
      const st = $('#stage').getBoundingClientRect();
      const tx = Math.min(x - st.left, st.width - 220), ty = Math.min(y - st.top, st.height - 120);
      tt.style.left = `${tx}px`; tt.style.top = `${ty}px`;
    }
    card(p) {
      const c = $('#card');
      if (!p) { c.hidden = true; return; }
      c.hidden = false;
      const sub = W.SUBS[p.sub];
      c.style.setProperty('--c', sub.color);
      $('#card-sub').textContent = sub.n ? `${sub.n} · ${sub.name}` : sub.name;
      $('#card-name').textContent = p.name;
      $('#card-desc').textContent = p.desc;
      $('#card-speed').textContent = p.speed || '';
      $('#card-speed').hidden = !p.speed;
    }
  };
})(window.W);
