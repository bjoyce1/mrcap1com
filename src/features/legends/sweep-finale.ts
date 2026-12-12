// The Legend Sweep payoff. The six latched hits flip in place into gold SPC records on their real cells, sweep into one
// meeting point, and a large spinning SPC record and crown erupts from that point into a full-viewport stage that sits
// above the whole page: Houston night skyline, a stacked LEGEND SWEEP / JACKPOT title and the XP that was already
// decided rolling up once. Presentation only: it is handed cells, a name and an amount, and changes none of them.
import { tally } from './hits';
import { tapCrew } from './crew-stage';
import type { SynthSound } from './motion';
import './sweep-finale.css';

export const SWEEP_TIMING = Object.freeze({ stagger: 95, flip: 420, travel: 460, erupt: 760, beat1: 520, beat2: 830, prize: 1180, count: 2200, hold: 1900, exit: 520, stillHold: 4200 });
const LOGO = '/games/spc-legends/ui/spc-logo.webp', SKY = '/images/covers/opt/houston-dusk-1600.webp';
const CROWN = '<svg class="sf-crown" viewBox="0 0 120 84" aria-hidden="true"><defs><linearGradient id="sfCrownGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe2"/><stop offset=".42" stop-color="#f1c85c"/><stop offset=".56" stop-color="#a66d14"/><stop offset="1" stop-color="#ffe9a6"/></linearGradient></defs>'
  + '<path d="M8 70 2 22l27 22L60 4l31 40 27-22-6 48z" fill="url(#sfCrownGold)" stroke="#f4f6ff" stroke-width="2.4" stroke-linejoin="round"/><path d="M8 70h104v10H8z" fill="#c58d24" stroke="#f4f6ff" stroke-width="2.4" stroke-linejoin="round"/>'
  + '<circle cx="60" cy="6" r="5.4" fill="#fff3c2" stroke="#7a4e0c"/><circle cx="2.6" cy="22" r="4" fill="#fff3c2" stroke="#7a4e0c"/><circle cx="117.4" cy="22" r="4" fill="#fff3c2" stroke="#7a4e0c"/><circle cx="60" cy="50" r="6.5" fill="#7a1fb4" stroke="#fff3c2" stroke-width="1.6"/><circle cx="33" cy="58" r="4" fill="#b01f3a" stroke="#fff3c2" stroke-width="1.2"/><circle cx="87" cy="58" r="4" fill="#b01f3a" stroke="#fff3c2" stroke-width="1.2"/></svg>';
type Options = { cells: readonly string[]; name: string; xp: number; note: string; reducedMotion?: boolean };
type Disc = { x: number; y: number; vx: number; vy: number; r: number; depth: number; spin: number; spinV: number; turn: number; age: number; life: number };
type Phase = 'idle' | 'run' | 'final' | 'exit';
const word = (text: string) => `<span class="sf-w"><i class="sf-ext" aria-hidden="true">${text}</i><span class="sf-face">${text}</span></span>`;
const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Tab'];

/** Font size, in stage units, at which `text` fits `room` units: never above `base`, so every digit stays on screen. */
export const amountSize = (text: string, base: number, room: number) => Math.min(base, room / Math.max(1, text.length * .64));

export class SweepFinale {
  private stage: HTMLDivElement | null = null; private board: HTMLElement | null = null; private timers: number[] = []; private animations: Animation[] = [];
  private raf = 0; private burstRaf = 0; private measureRaf = 0; private phase: Phase = 'idle'; private recede: Animation | null = null;
  private resolve: (() => void) | null = null; private finishNow: (() => void) | null = null; private leave: (() => void) | null = null; private refit: (() => void) | null = null;
  private hidden: HTMLElement[] = []; private focusBack: HTMLElement | null = null; private scrollBack: [number, number] | null = null;
  constructor(private sound: SynthSound) {}
  get open() { return !!this.stage; }
  private later(ms: number, fn: () => void) { this.timers.push(window.setTimeout(fn, ms)); }
  private run(el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) { const a = typeof el.animate === 'function' ? el.animate(frames, options) : null; if (a) { this.animations.push(a); a.finished?.catch(() => {}); } return a; }
  private onKey = (e: KeyboardEvent) => {
    if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.skip(); }
    else if (SCROLL_KEYS.includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  private hush = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
  private onResize = () => { this.refit?.(); if (this.phase === 'run') this.finishNow?.(); };
  /** First tap or key lands the final amount; the next one (or the timer) returns to the reels. */
  private skip = (e?: Event) => { e?.stopPropagation(); if (this.phase === 'run') this.finishNow?.(); else if (this.phase === 'final') this.leave?.(); };

  /** Resolves when the reveal has returned to the reels. `xp` is shown exactly as given. */
  play(board: HTMLElement, { cells, name, xp, note, reducedMotion = false }: Options): Promise<void> {
    this.close();
    const doc = board.ownerDocument, win = doc.defaultView ?? window, total = xp.toLocaleString();
    const stage = this.stage = doc.createElement('div'); this.board = board; this.phase = 'run';
    stage.className = 'sf-stage'; stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-modal', 'true'); stage.setAttribute('aria-label', `Legend Sweep jackpot. ${name}. ${total} XP. ${note}`);
    stage.innerHTML = `<div class="sf-sky"><img alt="" src="${SKY}" decoding="async" /><i class="sf-beam is-a"></i><i class="sf-beam is-b"></i></div><canvas class="sf-far"></canvas>`
      + `<div class="sf-hero"><div class="sf-disc"><div class="sf-disc-pulse"><div class="sf-disc-spin"></div><div class="sf-disc-sheen"></div></div>${CROWN}</div><i class="sf-scrim"></i>`
      + `<div class="sf-title"><span class="sf-word sf-w1">${word('LEGEND')} ${word('SWEEP')}</span><span class="sf-word sf-w2">${word('JACKPOT')}</span></div>`
      + `<strong class="sf-name"></strong><div class="sf-prize"><b class="sf-amount">0</b><small class="sf-unit">XP</small></div><small class="sf-note"></small></div>`
      + `<canvas class="sf-near"></canvas><div class="sf-medals"></div><button type="button" class="sf-skip">Skip</button>`;
    const q = <T extends HTMLElement>(s: string) => stage.querySelector<T>(s)!;
    const hero = q('.sf-hero'), disc = q('.sf-disc'), pulse = q('.sf-disc-pulse'), sky = q('.sf-sky'), w1 = q('.sf-w1'), w2 = q('.sf-w2'), amount = q('.sf-amount'), button = q<HTMLButtonElement>('.sf-skip'), medals = q('.sf-medals');
    q('.sf-name').textContent = name; q('.sf-note').textContent = note;
    this.focusBack = doc.activeElement instanceof HTMLElement ? doc.activeElement : null; this.scrollBack = [win.scrollX, win.scrollY];
    doc.body.append(stage);
    // Real viewport measurements size the whole arrangement: one unit, then one pass that fits the measured hero.
    const fit = this.refit = () => {
      const W = win.innerWidth || 1, H = win.innerHeight || 1, tall = W / H < .8;
      stage.classList.toggle('is-tall', tall);
      amount.style.fontSize = `calc(var(--u)*${amountSize(total, tall ? 20 : 12, tall ? 88 : 62).toFixed(2)})`;
      let u = W / 100; stage.style.setProperty('--u', u + 'px');
      const was = amount.textContent; amount.textContent = total;
      const r = hero.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) { u *= Math.min((tall ? .94 : .9) * W / r.width, (H - 96) / r.height); stage.style.setProperty('--u', u.toFixed(3) + 'px'); }
      amount.textContent = was;
    };
    fit();
    stage.addEventListener('click', this.skip);
    stage.addEventListener('wheel', this.hush, { passive: false }); stage.addEventListener('touchmove', this.hush, { passive: false });
    doc.addEventListener('keydown', this.onKey, true); win.addEventListener('resize', this.onResize);
    button.focus({ preventScroll: true });
    const T = SWEEP_TIMING, on = (...els: Element[]) => els.forEach((el) => el.classList.add('is-on'));
    const settle = () => { this.phase = 'final'; amount.textContent = total; stage.classList.add('is-final'); button.textContent = 'Continue'; };
    const origin = () => { const b = board.getBoundingClientRect(); return b.width > 1 && b.height > 1 ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : { x: win.innerWidth / 2, y: win.innerHeight / 2 }; };
    return new Promise<void>((resolve) => {
      this.resolve = resolve;
      if (reducedMotion) { stage.classList.add('is-still'); settle(); this.leave = () => this.close(); this.later(T.stillHold, () => this.close()); return; }
      let tiles: HTMLElement[] = [], landed = false, arrived = 0, start = { x: 0, y: 0, s: .1 };
      // Returns into the reel position it came from, measured again so a scroll or resize cannot leave it adrift.
      const leave = this.leave = () => {
        if (this.phase === 'exit') return; this.phase = 'exit';
        this.timers.forEach(clearTimeout); this.timers = []; cancelAnimationFrame(this.raf);
        const o = origin(), h = hero.getBoundingClientRect(), dx = o.x - (h.left + h.width / 2), dy = o.y - (h.top + h.height / 2);
        stage.classList.add('is-leaving'); try { this.recede?.reverse(); } catch { /* already gone */ }
        this.run(hero, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * .55}px,${dy * .55 - 18}px) scale(.5)`, opacity: 1, offset: .6 }, { transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: 0 }], { duration: T.exit, easing: 'cubic-bezier(.5,0,.7,.4)', fill: 'forwards' });
        this.run(sky, [{ opacity: 1 }, { opacity: 0 }], { duration: T.exit, easing: 'ease-in', fill: 'forwards' });
        this.later(T.exit, () => this.close());
      };
      const closing = () => this.later(T.hold, leave);
      const count = () => {
        const began = performance.now(); let lastTick = 0, shown = -1;
        const step = (now: number) => {
          const t = Math.min(1, (now - began) / T.count), value = tally(xp, t);
          if (value !== shown) { shown = value; amount.textContent = value.toLocaleString(); if (now - lastTick > 62 && t < 1) { lastTick = now; this.sound.tick(); } }
          if (t < 1) this.raf = requestAnimationFrame(step); else finish();
        };
        this.raf = requestAnimationFrame(step);
      };
      const spend = () => { medals.replaceChildren(); tiles.forEach((tile) => { if (!this.hidden.includes(tile)) this.hidden.push(tile); tile.classList.remove('sf-away'); tile.classList.add('sf-spent'); }); };
      const takeover = () => { on(stage, sky, disc); if (!this.recede) this.recede = this.run(board, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.9)', opacity: .35 }], { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }); };
      const finish = () => {
        if (this.phase !== 'run') return;
        cancelAnimationFrame(this.raf); cancelAnimationFrame(this.measureRaf); this.timers.forEach(clearTimeout); this.timers = [];
        const keep = this.recede; this.animations.forEach((a) => { if (a !== keep) a.cancel(); }); this.animations = keep ? [keep] : [];
        spend(); landed = true; disc.style.transform = ''; takeover(); on(w1, w2, hero); settle(); this.sound.win(true); closing();
      };
      this.finishNow = finish;
      // The record and crown leave the meeting point on a tilted arc and arrive behind the title; nothing is cut or swapped.
      const erupt = () => {
        if (landed) return; landed = true; spend(); takeover();
        const { x, y, s } = start; disc.style.transform = '';
        this.run(disc, [{ transform: `translate(${x}px,${y}px) scale(${s}) rotateX(0deg) rotateZ(0deg)` }, { transform: `translate(${x * .42 + Math.sign(x || 1) * -60}px,${y * .42 - 70}px) scale(${Math.max(s, .58)}) rotateX(54deg) rotateZ(-16deg)`, offset: .46 }, { transform: 'translate(0,0) scale(1.05) rotateX(8deg) rotateZ(-2deg)', offset: .88 }, { transform: 'translate(0,0) scale(1) rotateX(0deg) rotateZ(0deg)' }], { duration: T.erupt, easing: 'cubic-bezier(.3,.1,.2,1)' });
        this.later(T.beat1, () => { on(w1); this.punch(w1, 1.9); this.sound.ratchet(1, .02); });
        this.later(T.beat2, () => {
          on(w2); this.punch(w2, 2.6); this.sound.bass(); for (let i = 0; i < 6; i++) tapCrew(board, i, true);
          // One short push on impact, then still: no shake.
          this.run(hero, [{ transform: 'scale(1)' }, { transform: 'scale(1.028)', offset: .3 }, { transform: 'scale(1)' }], { duration: 300, delay: 120, easing: 'cubic-bezier(.3,1.4,.4,1)' });
          this.burst(stage, disc, win.innerWidth < 520 ? 18 : 34);
        });
        this.later(T.prize, () => { on(hero); count(); });
      };
      const begin = () => {
        const box = board.getBoundingClientRect(), o = origin();
        tiles = cells.map((key) => board.querySelector<HTMLElement>(`.reels [data-cell="${key}"]`)).filter((t): t is HTMLElement => !!t)
          .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left || a.getBoundingClientRect().top - b.getBoundingClientRect().top);
        const first = tiles[0]?.getBoundingClientRect(), d = disc.getBoundingClientRect(), core = (first?.width || 80) * .46;
        start = { x: o.x - (d.left + d.width / 2), y: o.y - (d.top + d.height / 2), s: core / Math.max(1, d.width) };
        disc.style.transform = `translate(${start.x}px,${start.y}px) scale(${start.s})`;
        tiles.forEach((tile, i) => {
          const r = tile.getBoundingClientRect(), img = tile.querySelector<HTMLImageElement>(':scope>img');
          const medal = doc.createElement('div'), flip = doc.createElement('div'), front = doc.createElement('img'), back = doc.createElement('i');
          medal.className = 'sf-medal'; flip.className = 'sf-flip'; front.className = 'sf-front'; back.className = 'sf-back'; front.alt = '';
          medal.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
          flip.append(front, back); medal.append(flip); medals.append(medal);
          const at = i * T.stagger;
          // The real symbol stays visible underneath until its matching face has painted, then gives way in that frame.
          let painted = !img, due = false;
          const away = () => { if (!painted || !due || this.stage !== stage || landed || tile.classList.contains('sf-spent')) return; tile.classList.add('sf-away'); if (!this.hidden.includes(tile)) this.hidden.push(tile); };
          if (img) { front.src = img.currentSrc || img.src; const ready = () => { painted = true; away(); }; (front.decode ? front.decode() : Promise.resolve()).then(ready, ready); }
          this.later(at, () => { due = true; away(); medal.classList.add('is-on'); this.sound.strike(i); tapCrew(board, Math.round((r.left - box.left) / (box.width / 6)), false); });
          this.later(at + T.flip * .5, () => { painted = true; away(); });
          this.run(flip, [{ transform: 'rotateY(0) scale(1)' }, { transform: 'rotateY(96deg) scale(1.12)', offset: .5 }, { transform: 'rotateY(180deg) scale(1)' }], { duration: T.flip, delay: at, fill: 'both', easing: 'cubic-bezier(.45,0,.25,1)' });
          // A short curve into the meeting point: the midpoint is pushed sideways from the straight line, alternating sides.
          const dx = o.x - (r.left + r.width / 2), dy = o.y - (r.top + r.height / 2), len = Math.hypot(dx, dy) || 1, bulge = (i % 2 ? -1 : 1) * Math.min(46, len * .28);
          const mx = dx * .5 + (-dy / len) * bulge, my = dy * .5 + (dx / len) * bulge - box.height * .08;
          const travel = this.run(medal, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${mx}px,${my}px) scale(.82)`, opacity: 1, offset: .52 }, { transform: `translate(${dx}px,${dy}px) scale(.46)`, opacity: 1, offset: .94 }, { transform: `translate(${dx}px,${dy}px) scale(.44)`, opacity: 0 }], { duration: T.travel, delay: at + T.flip + 50, fill: 'both', easing: 'cubic-bezier(.5,0,.25,1)' });
          // As its record lifts away the tile returns, spent and dim, so the row never reads as empty.
          this.later(at + T.flip + 50, () => { tile.classList.remove('sf-away'); tile.classList.add('sf-spent'); if (!this.hidden.includes(tile)) this.hidden.push(tile); });
          // Each arrival is taken from the record's own animation, so the big record can never leave ahead of its pieces.
          void travel?.finished.then(() => { if (landed || this.stage !== stage) return; arrived++; on(disc); pulse.style.setProperty('--sf-n', String(arrived)); this.sound.ratchet(arrived / Math.max(1, tiles.length), .012); if (arrived === tiles.length) erupt(); }, () => {});
        });
        // Art that could not be found still gets its jackpot.
        if (!tiles.length) erupt();
        else this.later((tiles.length - 1) * T.stagger + T.flip + 50 + T.travel + 600, erupt);
      };
      // First run and resize: wait for a laid-out board rather than animating from a zero-size box.
      let tries = 0;
      const measure = () => { const b = board.getBoundingClientRect(); if ((b.width < 2 || b.height < 2) && tries++ < 12) { this.measureRaf = requestAnimationFrame(measure); return; } if (this.stage === stage && this.phase === 'run') { fit(); begin(); } };
      measure();
    });
  }
  /** One layer of a title word springs toward the viewer: the dark extrusion leads, the gold face lands on it. */
  private punch(wordEl: HTMLElement, from: number) {
    wordEl.querySelectorAll<HTMLElement>('.sf-ext,.sf-face').forEach((layer) => {
      const face = layer.classList.contains('sf-face');
      this.run(layer, [{ transform: `scale(${from})`, opacity: 0 }, { transform: 'scale(.955)', opacity: 1, offset: .56 }, { transform: 'scale(1.022)', offset: .8 }, { transform: 'scale(1)', opacity: 1 }], { duration: 400, delay: face ? 70 : 0, fill: 'backwards', easing: 'cubic-bezier(.25,.8,.3,1)' });
    });
  }
  /** Gold records spin and tumble out from the big record at different depths: far ones behind the title, near ones past the edges. */
  private burst(stage: HTMLElement, from: HTMLElement, n: number) {
    const far = stage.querySelector<HTMLCanvasElement>('.sf-far'), near = stage.querySelector<HTMLCanvasElement>('.sf-near'), fc = far?.getContext('2d'), nc = near?.getContext('2d');
    if (!far || !near || !fc || !nc) return;
    const w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(1.5, devicePixelRatio || 1), o = from.getBoundingClientRect(), cx = o.left + o.width / 2, cy = o.top + o.height / 2;
    for (const c of [far, near]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const unit = Math.max(9, Math.min(34, Math.min(w, h) / 30)), reach = Math.hypot(w, h) / 62;
    const discs: Disc[] = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + (Math.random() - .5) * .5, depth = .3 + Math.random() * .7, speed = reach * (.55 + Math.random() * .75);
      return { x: cx, y: cy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - reach * .25, r: unit * (.5 + depth * 1.5), depth, spin: Math.random() * 6, spinV: .09 + Math.random() * .15, turn: Math.random() * 6, age: 0, life: 120 + Math.random() * 50 };
    }).sort((a, b) => a.depth - b.depth);
    // The lettering's own measured box: near records only light up outside it, so the title and the number stay clear.
    const text = stage.querySelector('.sf-hero')!.getBoundingClientRect();
    let last = performance.now();
    const loop = (now: number) => {
      const k = Math.min(3, (now - last) / 16.67); last = now;
      for (const c of [fc, nc]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, far.width, far.height); }
      let alive = 0;
      for (const d of discs) {
        d.age += k; d.vy += .11 * d.depth * k; d.vx *= Math.pow(.99, k); d.vy *= Math.pow(.994, k); d.x += d.vx * d.depth * k; d.y += d.vy * d.depth * k; d.spin += d.spinV * k; d.turn += .04 * k;
        const fade = Math.min(1, d.age / 6) * Math.max(0, 1 - Math.max(0, d.age - d.life) / 40);
        if (fade <= 0 || d.x < -80 || d.x > w + 80 || d.y > h + 80 || d.y < -80) { if (d.age < d.life + 40 && fade > 0) alive++; continue; } alive++;
        const front = d.depth > .64, out = Math.max(text.left - d.x, d.x - text.right, text.top - d.y, d.y - text.bottom) - d.r, clear = front ? Math.min(1, Math.max(0, out / (unit * 3))) : .3 + .35 * Math.min(1, Math.max(0, out / (unit * 6)));
        if (clear <= .01) continue;
        const ctx = front ? nc : fc, face = Math.cos(d.spin), wide = Math.max(.1, Math.abs(face));
        ctx.setTransform(dpr, 0, 0, dpr, d.x * dpr, d.y * dpr); ctx.rotate(d.turn); ctx.globalAlpha = fade * clear;
        const ring = (radius: number, fill: string) => { ctx.beginPath(); ctx.ellipse(0, 0, radius * wide, radius, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
        ring(d.r, face > 0 ? '#e9b949' : '#b07a1c'); ring(d.r * .8, face > 0 ? '#f8d877' : '#c68f2a'); ring(d.r * .62, face > 0 ? '#d9a437' : '#a06c15'); ring(d.r * .36, '#f4f1ea'); ring(d.r * .3, '#1a0f14'); ring(d.r * .07, '#e9b949');
        ctx.beginPath(); ctx.ellipse(-d.r * wide * .3, -d.r * .34, d.r * wide * .3, d.r * .16, -.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,250,225,.6)'; ctx.fill();
      }
      fc.globalAlpha = nc.globalAlpha = 1;
      if (alive && this.stage === stage) this.burstRaf = requestAnimationFrame(loop); else for (const c of [fc, nc]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, far.width, far.height); }
    };
    this.burstRaf = requestAnimationFrame(loop);
  }
  /** Ends the reveal at once and puts back everything it borrowed: tiles, the board, focus and the page position. */
  close() {
    const stage = this.stage; if (!stage) return;
    const doc = stage.ownerDocument, win = doc.defaultView ?? window;
    this.stage = null; this.finishNow = null; this.leave = null; this.refit = null; this.phase = 'idle';
    this.timers.forEach(clearTimeout); this.timers = []; cancelAnimationFrame(this.raf); cancelAnimationFrame(this.burstRaf); cancelAnimationFrame(this.measureRaf);
    this.animations.forEach((a) => { if (a !== this.recede) a.cancel(); }); this.animations = [];
    const recede = this.recede; this.recede = null; this.board = null;
    if (recede) { try { if (recede.playbackRate > 0) recede.reverse(); } catch { /* already gone */ } window.setTimeout(() => recede.cancel(), 660); }
    doc.removeEventListener('keydown', this.onKey, true); win.removeEventListener('resize', this.onResize);
    stage.removeEventListener('click', this.skip); stage.removeEventListener('wheel', this.hush); stage.removeEventListener('touchmove', this.hush);
    this.hidden.splice(0).forEach((tile) => tile.classList.remove('sf-away', 'sf-spent'));
    stage.querySelector('.sf-medals')?.replaceChildren();
    const hadFocus = stage.contains(doc.activeElement);
    stage.classList.add('is-closing'); stage.inert = true; window.setTimeout(() => stage.remove(), 240);
    if (hadFocus && this.focusBack?.isConnected) this.focusBack.focus({ preventScroll: true });
    if (this.scrollBack && (win.scrollX !== this.scrollBack[0] || win.scrollY !== this.scrollBack[1])) win.scrollTo({ left: this.scrollBack[0], top: this.scrollBack[1], behavior: 'instant' as ScrollBehavior });
    this.focusBack = null; this.scrollBack = null;
    const done = this.resolve; this.resolve = null; done?.();
  }
  destroy() { const stage = this.stage; this.close(); stage?.remove(); }
}
