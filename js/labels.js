/* Étiquettes 3D : chaque pièce nommée est reliée par un trait à une étiquette placée sur le côté,
   les étiquettes d'un même côté s'écartent pour ne pas se chevaucher. */
(function (W) {
  'use strict';
  const T = window.THREE;
  const NS = 'http://www.w3.org/2000/svg';
  W.KEY_PARTS = new Set(['rotor', 'cock', 'balance', 'pallet', 'esc', 'barrel', 'mainspring', 'center', 'plate', 'crown', 'minuteHand']);

  W.Labels = class {
    constructor(stage, svg, layer, camera) {
      Object.assign(this, { stage, svg, layer, camera });
      this.items = new Map();
      this.v = new T.Vector3();
      this.enabled = true;
    }
    setParts(parts) {
      const keep = new Set(parts.map(p => p.id));
      for (const [id, it] of this.items) {
        if (!keep.has(id)) { it.el.remove(); it.line.remove(); it.dot.remove(); this.items.delete(id); }
      }
      for (const p of parts) {
        if (this.items.has(p.id)) continue;
        const el = document.createElement('div');
        el.className = 'lbl';
        el.textContent = p.name;
        el.style.setProperty('--c', W.SUBS[p.sub].color);
        el.style.opacity = 0;
        this.layer.appendChild(el);
        const line = document.createElementNS(NS, 'line');
        const dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('r', 2.6);
        this.svg.append(line, dot);
        this.items.set(p.id, { part: p, el, line, dot, w: 0, h: 0 });
      }
    }
    hide(it) {
      if (it.shown === false) return;
      it.shown = false;
      it.el.style.opacity = 0; it.line.style.display = 'none'; it.dot.style.display = 'none';
    }
    update(hotId) {
      const Wd = this.stage.clientWidth, Hd = this.stage.clientHeight, cx = Wd / 2, cy = Hd / 2;
      const sides = [[], []];
      const crowded = Wd < 620 && this.items.size > 8;          // écran étroit : seulement les pièces clés
      for (const it of this.items.values()) {
        const p = it.part;
        if (!this.enabled || p.op < 0.3 || !p.obj.visible || (crowded && !W.KEY_PARTS.has(p.id))) { this.hide(it); continue; }
        this.v.copy(p.anchor);
        ((p.anchorRot && p.rot) ? p.rot : p.obj).localToWorld(this.v);
        this.v.project(this.camera);
        if (this.v.z > 1 || Math.abs(this.v.x) > 1.02 || Math.abs(this.v.y) > 1.02) { this.hide(it); continue; }
        it.ax = (this.v.x * 0.5 + 0.5) * Wd;
        it.ay = (-this.v.y * 0.5 + 0.5) * Hd;
        if (!it.w) { it.w = it.el.offsetWidth || 120; it.h = it.el.offsetHeight || 24; }
        it.side = it.ax < cx ? 0 : 1;
        it.ty = it.ay - it.h / 2 + (it.ay - cy) * 0.22;
        sides[it.side].push(it);
      }
      const top = 64, bottom = Hd - 92, gap = 6;
      for (const list of sides) {
        list.sort((a, b) => a.ty - b.ty);
        for (let i = 1; i < list.length; i++) list[i].ty = Math.max(list[i].ty, list[i - 1].ty + list[i - 1].h + gap);
        for (let i = list.length - 1; i >= 0; i--) {
          const lim = i === list.length - 1 ? bottom - list[i].h : list[i + 1].ty - gap - list[i].h;
          list[i].ty = Math.min(list[i].ty, lim);
        }
        for (let i = 0; i < list.length; i++) list[i].ty = Math.max(list[i].ty, i ? list[i - 1].ty + list[i - 1].h + gap : top);
      }
      for (const list of sides) for (const it of list) {
        const left = it.side === 0;
        let x = left ? it.ax - 54 - it.w : it.ax + 54;
        x = Math.max(8, Math.min(Wd - it.w - 8, x));
        const y = it.ty;
        it.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        if (it.shown !== true) {
          it.shown = true;
          it.el.style.opacity = 1; it.line.style.display = ''; it.dot.style.display = '';
        }
        it.el.classList.toggle('hot', it.part.id === hotId);
        const ex = left ? x + it.w : x, ey = y + it.h / 2;
        it.line.setAttribute('x1', it.ax.toFixed(1)); it.line.setAttribute('y1', it.ay.toFixed(1));
        it.line.setAttribute('x2', ex.toFixed(1)); it.line.setAttribute('y2', ey.toFixed(1));
        it.dot.setAttribute('cx', it.ax.toFixed(1)); it.dot.setAttribute('cy', it.ay.toFixed(1));
      }
    }
  };
})(window.W);
