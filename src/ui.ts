/* Interface : chapitres, barre de commandes, lectures en direct, info-bulle et fiche de pièce. */
import type { App } from './app';
import { deg, SUBS, TAU } from './core';
import type { Part } from './core';
import { $, $$, $opt } from './dom';
import type { EscapePhase } from './sim';

const fr = (v: number, d = 0) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (v: number, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '') + fr(Math.abs(v), d);

const closest = (e: Event, selector: string) => e.target instanceof Element ? e.target.closest<HTMLElement>(selector) : null;
const inputValue = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);

export class UI {
  private readonly A: App;
  private live: HTMLElement[] = [];         // lectures en direct du chapitre affiché

  constructor(A: App) {
    this.A = A;
    const ch = A.chapters;
    $('#steps').innerHTML = ch.map((c, i) =>
      `<button data-i="${i}" style="--c:${c.sub ? SUBS[c.sub].color : '#dfe6f2'}">${c.sub ? '<i></i>' : ''}${c.nav}</button>`).join('');
    $('#steps').addEventListener('click', e => { const b = closest(e, 'button[data-i]'); if (b) A.go(Number(b.dataset.i)); });
    $('#prev').addEventListener('click', () => A.go(A.ci - 1));
    $('#next').addEventListener('click', () => A.go(A.ci + 1));
    $('#chapter').addEventListener('click', e => {
      const b = closest(e, '[data-go]');
      if (b) A.go(ch.findIndex(c => c.id === b.dataset.go));
    });
    $$('.sp').forEach(b => b.addEventListener('click', () => A.setSpeed(Number(b.dataset.s))));
    $('#pause').addEventListener('click', () => A.setPaused(!A.paused));
    $('#explode').addEventListener('input', e => A.setExplode(inputValue(e), true));
    const toggle = (id: string, fn: (on: boolean) => void) => {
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
      try { wb.setPointerCapture(e.pointerId); } catch { /* rien */ }
    });
    (['pointerup', 'pointercancel', 'lostpointercapture'] as const).forEach(ev => wb.addEventListener(ev, stop));
    wb.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); A.winding = true; wb.classList.add('active'); } });
    wb.addEventListener('keyup', stop);
    wb.addEventListener('blur', stop);
    wb.addEventListener('contextmenu', e => e.preventDefault());
    $('#card-x').addEventListener('click', () => A.select(null));
    document.addEventListener('keydown', e => {
      if (closest(e, 'input, textarea, select')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') A.go(A.ci + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') A.go(A.ci - 1);
      else if (e.key === 'Escape') A.select(null);
    });
  }

  renderChapter(i: number): void {
    const A = this.A, c = A.chapters[i], art = $('#chapter');
    art.style.setProperty('--c', c.sub ? SUBS[c.sub].color : '#f2c14e');
    art.innerHTML = c.html;
    art.scrollTop = 0;
    $$('#steps button').forEach((b, k) => b.classList.toggle('on', k === i));
    $('#count').textContent = `${i + 1} / ${A.chapters.length}`;
    $<HTMLButtonElement>('#prev').disabled = i === 0;
    $<HTMLButtonElement>('#next').disabled = i === A.chapters.length - 1;
    $('#phase').hidden = !c.phase;
    this.live = $$('[data-live]', art);
    const ab = $opt('#anchor-btn');
    if (ab) { ab.addEventListener('click', () => A.toggleAnchor()); this.syncAnchor(); }
    const rate = $opt<HTMLInputElement>('#rate');
    if (rate) { rate.value = String(A.sim.rate / A.rateMax); rate.addEventListener('input', e => A.setRate(inputValue(e))); }
  }
  syncAnchor(): void {
    const b = $opt('#anchor-btn'), m = $opt('#anchor-msg');
    if (b) b.textContent = this.A.sim.anchorIn ? "Retirer l'ancre" : "Remettre l'ancre";
    if (m) m.textContent = this.A.freeMsg;
  }
  setSpeedUI(speed: number, paused: boolean): void {
    $$('.sp').forEach(b => b.classList.toggle('on', !paused && Number(b.dataset.s) === speed));
    const p = $('#pause');
    p.textContent = paused ? '▶' : '❚❚';
    p.classList.toggle('on', paused);
    p.setAttribute('aria-label', paused ? 'Reprendre' : 'Pause');
  }
  setExplodeUI(v: number): void { $<HTMLInputElement>('#explode').value = String(v); }
  setLabelsUI(on: boolean): void { const b = $('#t-labels'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }

  readouts(): void {
    const s = this.A.sim;
    $('#r-time').textContent = s.timeString();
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
      else if (k === 'rate') t = `${signed(s.rate * 86400)} s`;
      else if (k === 'freq') t = `${fr(s.F0 * (1 + s.rate), 4)} Hz`;
      else if (k === 'drift') t = `${signed(s.drift(), 1)} s`;
      else if (k === 'amp') t = s.mode === 'run' ? `${fr(s.A / deg)}°` : 'arrêt';
      if (el.textContent !== t) el.textContent = t;
    }
  }
  /** ph : phase en cours, -1 pour n'en allumer aucune. */
  phase(ph: EscapePhase | -1): void {
    $$('#phase span').forEach(sp => sp.classList.toggle('on', Number(sp.dataset.ph) === ph));
  }
  tooltip(p: Part | null, x: number, y: number): void {
    const tt = $('#tooltip');
    if (!p) { tt.hidden = true; return; }
    tt.hidden = false;
    if (tt.dataset.id !== p.id) {
      tt.dataset.id = p.id;
      tt.innerHTML = '';
      tt.append(p.name);
      const sm = document.createElement('small');
      sm.textContent = p.id === 'crown' ? 'Glissez pour remonter' : SUBS[p.sub].name;
      tt.append(sm);
    }
    const st = $('#stage').getBoundingClientRect();
    const tx = Math.min(x - st.left, st.width - 220), ty = Math.min(y - st.top, st.height - 120);
    tt.style.left = `${tx}px`; tt.style.top = `${ty}px`;
  }
  card(p: Part | null): void {
    const c = $('#card');
    if (!p) { c.hidden = true; return; }
    c.hidden = false;
    const sub = SUBS[p.sub];
    c.style.setProperty('--c', sub.color);
    $('#card-sub').textContent = sub.n ? `${sub.n} · ${sub.name}` : sub.name;
    $('#card-name').textContent = p.name;
    $('#card-desc').textContent = p.desc;
    $('#card-speed').textContent = p.speed ?? '';
    $('#card-speed').hidden = !p.speed;
  }
}
