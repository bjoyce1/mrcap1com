// The Legend Sweep payoff. One continuous reveal inside the reel board: the six latched hits flip in place into gold
// SPC record medallions, travel on short curves into one plaque, the plaque lands with weight, and the XP that was
// already decided rolls up on it. Presentation only: it is handed cells, a name and an amount, and changes none of them.
import { tally } from './hits';
import { tapCrew } from './crew-stage';
import type { SynthSound } from './motion';
import './sweep-finale.css';

export const SWEEP_TIMING = Object.freeze({ stagger: 95, flip: 420, travel: 460, land: 520, count: 1900, hold: 1150 });
const LOGO = '/games/spc-legends/ui/spc-logo.webp';
type Options = { cells: readonly string[]; name: string; xp: number; note: string; reducedMotion?: boolean };
type Disc = { x: number; y: number; vx: number; vy: number; r: number; depth: number; spin: number; spinV: number; turn: number; age: number };

export class SweepFinale {
  private layer: HTMLDivElement | null = null; private timers: number[] = []; private animations: Animation[] = []; private raf = 0; private burstRaf = 0;
  private resolve: (() => void) | null = null; private finishNow: (() => void) | null = null; private hidden: HTMLElement[] = [];
  constructor(private sound: SynthSound) {}
  get open() { return !!this.layer; }
  private later(ms: number, fn: () => void) { this.timers.push(window.setTimeout(fn, ms)); }
  private onKey = (e: KeyboardEvent) => { if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); this.skip(); } };
  /** First tap or key lands the plaque on its final amount; the next one (or the timer) closes it. */
  private skip = (e?: Event) => { e?.stopPropagation(); if (this.finishNow) this.finishNow(); else this.close(); };

  /** Resolves when the reveal closes. `xp` is shown exactly as given. */
  play(board: HTMLElement, { cells, name, xp, note, reducedMotion = false }: Options): Promise<void> {
    this.close();
    const layer = this.layer = document.createElement('div');
    layer.className = 'sf-layer'; layer.setAttribute('aria-hidden', 'true');
    const box = board.getBoundingClientRect();
    layer.style.setProperty('--sf-h', box.height + 'px');
    layer.innerHTML = '<canvas class="sf-records"></canvas><div class="sf-core"></div><div class="sf-plaque"><img class="sf-logo" alt="" src="' + LOGO + '" decoding="async" /><span class="sf-kicker">LEGEND SWEEP</span><strong class="sf-name"></strong><b class="sf-amount">0</b><small class="sf-unit">XP</small><small class="sf-note"></small></div>';
    const plaque = layer.querySelector<HTMLElement>('.sf-plaque')!, amount = layer.querySelector<HTMLElement>('.sf-amount')!, core = layer.querySelector<HTMLElement>('.sf-core')!;
    layer.querySelector('.sf-name')!.textContent = name; layer.querySelector('.sf-note')!.textContent = note;
    board.append(layer);
    layer.addEventListener('click', this.skip);
    document.addEventListener('keydown', this.onKey, true);
    const T = SWEEP_TIMING;
    const settle = () => { amount.textContent = xp.toLocaleString(); plaque.classList.add('is-landed', 'is-final'); };
    const closing = () => { this.later(reducedMotion ? 2600 : T.hold, () => this.close()); };
    return new Promise<void>((resolve) => {
      this.resolve = resolve;
      if (reducedMotion) { layer.classList.add('is-still'); settle(); closing(); return; }
      const tiles = cells.map((key) => board.querySelector<HTMLElement>(`.reels [data-cell="${key}"]`)).filter((t): t is HTMLElement => !!t)
        .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left || a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      const cx = box.width / 2, cy = box.height / 2;
      let landed = false, arrived = 0;
      const land = () => {
        if (landed) return; landed = true;
        core.classList.remove('is-on'); plaque.classList.add('is-landed');
        this.animations.push(plaque.animate([{ transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.962)', opacity: 1, offset: .52 }, { transform: 'translate(-50%,-50%) scale(1.014)', offset: .8 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: T.land, easing: 'cubic-bezier(.3,.7,.3,1)' }));
        this.later(T.land * .5, () => { this.sound.bass(); for (let i = 0; i < 6; i++) tapCrew(board, i, true); this.burst(layer, box.width < 520 ? 11 : 20); });
        this.later(T.land * .7, count);
      };
      const count = () => {
        const start = performance.now(); let lastTick = 0, shown = -1;
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / T.count), value = tally(xp, t);
          if (value !== shown) { shown = value; amount.textContent = value.toLocaleString(); if (now - lastTick > 62 && t < 1) { lastTick = now; this.sound.tick(); } }
          if (t < 1) this.raf = requestAnimationFrame(step); else finish();
        };
        this.raf = requestAnimationFrame(step);
      };
      const finish = () => {
        if (!this.finishNow) return; this.finishNow = null;
        cancelAnimationFrame(this.raf); this.timers.forEach(clearTimeout); this.timers = [];
        layer.querySelectorAll('.sf-medal').forEach((m) => m.remove()); core.classList.remove('is-on');
        tiles.forEach((tile) => { if (!this.hidden.includes(tile)) this.hidden.push(tile); tile.classList.remove('sf-away'); tile.classList.add('sf-spent'); });
        this.animations.forEach((a) => { try { a.finish(); } catch { /* already done */ } });
        landed = true; settle(); this.sound.win(true); closing();
      };
      this.finishNow = finish;
      tiles.forEach((tile, i) => {
        const r = tile.getBoundingClientRect(), img = tile.querySelector<HTMLImageElement>(':scope>img');
        const medal = document.createElement('div'), flip = document.createElement('div'), front = document.createElement('i'), back = document.createElement('i');
        medal.className = 'sf-medal'; flip.className = 'sf-flip'; front.className = 'sf-front'; back.className = 'sf-back';
        medal.style.cssText = `left:${r.left - box.left}px;top:${r.top - box.top}px;width:${r.width}px;height:${r.height}px`;
        if (img) front.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
        flip.append(front, back); medal.append(flip); layer.append(medal);
        const at = i * T.stagger;
        // The real tile gives way to its identical face in the same frame the turn starts, and returns when the reveal closes.
        this.later(at, () => { tile.classList.add('sf-away'); this.hidden.push(tile); medal.classList.add('is-on'); this.sound.strike(i); tapCrew(board, Math.round((r.left - box.left) / (box.width / 6)), false); });
        this.animations.push(flip.animate([{ transform: 'rotateY(0) scale(1)' }, { transform: 'rotateY(96deg) scale(1.12)', offset: .5 }, { transform: 'rotateY(180deg) scale(1)' }], { duration: T.flip, delay: at, fill: 'both', easing: 'cubic-bezier(.45,0,.25,1)' }));
        // A short curve into the centre: the midpoint is pushed sideways from the straight line, alternating sides.
        const dx = cx - (r.left - box.left + r.width / 2), dy = cy - (r.top - box.top + r.height / 2), len = Math.hypot(dx, dy) || 1, bulge = (i % 2 ? -1 : 1) * Math.min(46, len * .28);
        const mx = dx * .5 + (-dy / len) * bulge, my = dy * .5 + (dx / len) * bulge - box.height * .08;
        const travel = medal.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${mx}px,${my}px) scale(.82)`, opacity: 1, offset: .52 }, { transform: `translate(${dx}px,${dy}px) scale(.42)`, opacity: 1, offset: .94 }, { transform: `translate(${dx}px,${dy}px) scale(.4)`, opacity: 0 }], { duration: T.travel, delay: at + T.flip + 50, fill: 'both', easing: 'cubic-bezier(.5,0,.25,1)' });
        this.animations.push(travel);
        // As its medallion lifts away the tile returns, spent and dim, so the row never reads as empty.
        this.later(at + T.flip + 50, () => { tile.classList.remove('sf-away'); tile.classList.add('sf-spent'); });
        // Each arrival is taken from the medallion's own animation, so the plaque can never land ahead of its pieces.
        void travel.finished.then(() => { if (landed || this.layer !== layer) return; arrived++; core.classList.add('is-on'); core.style.setProperty('--sf-n', String(arrived)); this.sound.ratchet(arrived / Math.max(1, tiles.length), .012); if (arrived === tiles.length) land(); }, () => {});
      });
      // Art that could not be found still gets its plaque.
      if (!tiles.length) land();
      else this.later((tiles.length - 1) * T.stagger + T.flip + 50 + T.travel + 600, land);
    });
  }
  /** A restrained shower of spinning gold records behind the number: varied depth, gravity and drag, then gone. */
  private burst(layer: HTMLElement, n: number) {
    const canvas = layer.querySelector<HTMLCanvasElement>('.sf-records'), ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = rect.width, h = rect.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const unit = Math.max(7, Math.min(20, w / 44));
    const discs: Disc[] = Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + ((i + .5) / n - .5) * 2.5 + (Math.random() - .5) * .3, speed = (5 + Math.random() * 6) * (w / 700 + .55), depth = .45 + Math.random() * .55;
      return { x: w / 2 + (Math.random() - .5) * w * .12, y: h * .52, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: unit * (.7 + depth * .9), depth, spin: Math.random() * 6, spinV: .1 + Math.random() * .16, turn: Math.random() * 6, age: 0 };
    }).sort((a, b) => a.depth - b.depth);
    let last = performance.now();
    const loop = (now: number) => {
      const k = Math.min(3, (now - last) / 16.67); last = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      for (const d of discs) {
        d.age += k; d.vy += .26 * d.depth * k; d.vx *= Math.pow(.985, k); d.vy *= Math.pow(.992, k); d.x += d.vx * d.depth * k; d.y += d.vy * d.depth * k; d.spin += d.spinV * k; d.turn += .05 * k;
        const fade = Math.max(0, 1 - Math.max(0, d.age - 62) / 34);
        if (fade <= 0 || d.y > h + 40) continue; alive++;
        const face = Math.cos(d.spin), wide = Math.max(.1, Math.abs(face));
        ctx.setTransform(dpr, 0, 0, dpr, d.x * dpr, d.y * dpr); ctx.rotate(d.turn); ctx.globalAlpha = fade * (.5 + d.depth * .5);
        const ring = (radius: number, fill: string) => { ctx.beginPath(); ctx.ellipse(0, 0, radius * wide, radius, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
        ring(d.r, face > 0 ? '#e9b949' : '#b07a1c'); ring(d.r * .8, face > 0 ? '#f8d877' : '#c68f2a'); ring(d.r * .62, face > 0 ? '#d9a437' : '#a06c15'); ring(d.r * .36, '#f4f1ea'); ring(d.r * .3, '#1a0f14'); ring(d.r * .07, '#e9b949');
        ctx.beginPath(); ctx.ellipse(-d.r * wide * .3, -d.r * .34, d.r * wide * .3, d.r * .16, -.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,250,225,.6)'; ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (alive) this.burstRaf = requestAnimationFrame(loop); else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    };
    this.burstRaf = requestAnimationFrame(loop);
  }
  /** Ends the reveal at once. The tiles come back as the plaque fades, so nothing blinks. */
  close() {
    const layer = this.layer; if (!layer) return;
    this.layer = null; this.finishNow = null;
    this.timers.forEach(clearTimeout); this.timers = []; cancelAnimationFrame(this.raf); cancelAnimationFrame(this.burstRaf);
    this.animations.forEach((a) => a.cancel()); this.animations = [];
    document.removeEventListener('keydown', this.onKey, true); layer.removeEventListener('click', this.skip);
    this.hidden.splice(0).forEach((tile) => tile.classList.remove('sf-away', 'sf-spent'));
    layer.querySelectorAll('.sf-medal').forEach((m) => m.remove());
    layer.classList.add('is-closing'); window.setTimeout(() => layer.remove(), 280);
    const done = this.resolve; this.resolve = null; done?.();
  }
  destroy() { const layer = this.layer; this.close(); layer?.remove(); }
}
