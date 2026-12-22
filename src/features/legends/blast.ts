// The bust-out layer: one canvas and one stage laid over the whole cabinet, so a hit can leave the reels. Pieces fly past
// the frame, the winning Legend jumps out of the tile in person, the win is shouted in 3D letters and the cabinet kicks.
// Presentation only: it is handed confirmed wins and landed reels, and never touches the board or the outcome.
import { SYMBOL_MAP } from './config';
import { layersFor } from './layers';
import { STEP, coinPath, force, kickFrames, kickMs, leapFrames, shout, stepPiece, type Kind, type Piece } from './blast-physics';
import type { HitStep } from './hits';

type Flight = { from: [number, number]; to: [number, number]; side: number; at: number; ms: number; size: number; done?: () => void };
type Box = { x: number; y: number; w: number; h: number };
const GOLD = ['#ffd76a', '#ffb52e', '#fff1c2'];
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

const layers = new WeakMap<Element, Blast>();
/** The one bust-out layer of the cabinet around `el`, or null when motion is reduced or there is no cabinet. */
export function blastFor(el: Element | null | undefined): Blast | null {
  const shell = el?.closest<HTMLElement>('.machine-shell'), inset = shell?.querySelector<HTMLElement>('.cabinet-inset');
  if (!shell || !inset || shell.closest('.reduce-motion') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;
  let blast = layers.get(shell);
  if (!blast) layers.set(shell, blast = new Blast(shell, inset));
  return blast;
}

export class Blast {
  private root = document.createElement('div');
  private canvas = document.createElement('canvas');
  private scene = document.createElement('div');
  private ctx: CanvasRenderingContext2D | null;
  private pieces: Piece[] = []; private flights: Flight[] = [];
  private raf = 0; private last = 0; private spare = 0; private dpr = 1;
  private w = 0; private h = 0; private left = 0; private top = 0;
  private kick: Animation | null = null; private kicked = 0;
  private token = 0; private shown = new Set<string>(); private streams = new Map<HTMLElement, { color: string; owed: number }>();
  constructor(private shell: HTMLElement, private inset: HTMLElement) {
    this.root.className = 'blast'; this.root.setAttribute('aria-hidden', 'true');
    this.scene.className = 'blast-scene'; this.root.append(this.scene, this.canvas);
    // Beside the cabinet, not inside it: the cabinet clips its own edges and nothing here should be cut by them.
    (shell.parentElement ?? shell).append(this.root);
    this.ctx = this.canvas.getContext('2d');
  }
  private get small() { return this.w < 620; }
  private get cap() { return this.small ? 170 : 420; }

  /** Lay the canvas over the reels with room to fly on every side, down to the counters. Read once per show. */
  measure() {
    const base = this.shell.parentElement ?? this.shell, shell = base.getBoundingClientRect(), box = this.inset.getBoundingClientRect(), page = document.documentElement.clientWidth;
    const hud = this.shell.querySelector('.hud')?.getBoundingClientRect();
    const side = Math.min(120, box.width * .16), left = Math.max(0, box.left - side), right = Math.min(page, box.right + side);
    const top = box.top - Math.min(190, box.height * .42), bottom = Math.max(box.bottom + 90, hud?.bottom ?? 0);
    const w = Math.round(right - left), h = Math.round(bottom - top), dpr = Math.min(1.5, devicePixelRatio || 1);
    this.left = left - shell.left - base.clientLeft; this.top = top - shell.top - base.clientTop;
    if (w !== this.w || h !== this.h || dpr !== this.dpr) {
      this.w = w; this.h = h; this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    }
    this.root.style.cssText = `left:${this.left}px;top:${this.top}px;width:${w}px;height:${h}px`;
  }
  /** An element's place inside the layer. */
  private place(el: Element): Box {
    const root = this.root.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - root.left, y: r.top - root.top, w: r.width, h: r.height };
  }

  // ----- Flying pieces -----
  private add(kind: Kind, x: number, y: number, over: Partial<Piece>) {
    if (this.pieces.length >= this.cap) return;
    this.pieces.push({ kind, x, y, vx: 0, vy: 0, g: 1700, drag: .8, size: 8, rot: rand(0, 6.28), vr: rand(-12, 12), age: 0, life: 1, color: '#ffd76a', ...over });
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  }
  /** A tile's worth of coins, cut stones and sparks thrown out of `box`, mostly up and away from its centre. */
  private erupt(box: Box, color: string, power: number, ring = true) {
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2, u = box.w, n = Math.round((this.small ? 7 : 15) * (.6 + power));
    if (ring) this.add('ring', cx, cy, { size: Math.min(150, u * (.9 + power * .5)), life: .42, g: 0, color, vr: 0 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-.25, .25), speed = u * rand(3.2, 7.4) * (.7 + power * .6), kind = (['coin', 'shard', 'gem', 'spark'] as const)[i % 4];
      this.add(kind, cx + Math.cos(a) * u * .3, cy + Math.sin(a) * u * .3, {
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - u * 2.4, g: u * (kind === 'spark' ? 7 : 15), drag: kind === 'spark' ? 2.6 : .9,
        size: u * (kind === 'coin' ? rand(.07, .12) : kind === 'spark' ? .03 : rand(.07, .15)), life: kind === 'spark' ? rand(.3, .55) : rand(.7, 1.25), color: kind === 'coin' ? pick(GOLD) : color,
      });
    }
  }
  /** Sparks run up a reel that is still rolling while the player waits on it. */
  stream(reel: HTMLElement, color: string) {
    this.streams.set(reel, { color, owed: 0 });
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  }
  private feed(dt: number) {
    for (const [reel, s] of this.streams) {
      if (!reel.isConnected || !reel.classList.contains('anticipate')) { this.streams.delete(reel); continue; }
      s.owed += dt * (this.small ? 26 : 60);
      if (s.owed < 1) continue;
      const box = this.place(reel);
      for (; s.owed >= 1; s.owed--) {
        const right = Math.random() < .5;
        this.add('spark', box.x + (right ? box.w : 0), box.y + rand(.1, 1) * box.h, { vx: (right ? 1 : -1) * box.w * rand(.3, 1.6), vy: -box.w * rand(2, 5), g: box.w * 3, drag: 1.5, size: box.w * .026, life: rand(.3, .6), color: Math.random() < .5 ? '#fff1c2' : s.color });
      }
    }
  }
  private frame = (now: number) => {
    const ctx = this.ctx; this.raf = 0;
    if (!ctx || !this.shell.isConnected) { this.pieces = []; this.flights = []; this.streams.clear(); return; }
    const dt = Math.min(.05, Math.max(0, (now - this.last) / 1000)); this.last = now; this.spare += dt;
    for (; this.spare >= STEP; this.spare -= STEP) for (const p of this.pieces) stepPiece(p);
    this.feed(dt);
    this.pieces = this.pieces.filter(p => p.age < p.life && p.y < this.h + 60);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const p of this.pieces) this.draw(ctx, p);
    this.flights = this.flights.filter(f => {
      const t = (now - f.at) / f.ms; if (t < 0) return true;
      if (t >= 1) { f.done?.(); return false; }
      const [x, y] = coinPath(f.from, f.to, f.side, t); this.coin(ctx, x, y, f.size * (1.25 - .45 * t), now / 70 + f.side * 9, 1); return true;
    });
    if (this.pieces.length || this.flights.length || this.streams.size) this.raf = requestAnimationFrame(this.frame);
    else { this.spare = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
  };
  private coin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, alpha: number) {
    const d = this.dpr, face = Math.cos(rot), wide = Math.max(.14, Math.abs(face));
    ctx.globalAlpha = alpha; ctx.setTransform(d, 0, 0, d, x * d, y * d);
    ctx.beginPath(); ctx.ellipse(0, 0, r * wide, r, 0, 0, 6.2832); ctx.fillStyle = face > 0 ? '#ffcf4a' : '#e09a1c'; ctx.fill();
    ctx.lineWidth = Math.max(1, r * .16); ctx.strokeStyle = '#8a4f08'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-r * wide * .25, -r * .3, r * wide * .36, r * .28, 0, 0, 6.2832); ctx.fillStyle = 'rgba(255,250,222,.85)'; ctx.fill();
  }
  private draw(ctx: CanvasRenderingContext2D, p: Piece) {
    const d = this.dpr, t = p.age / p.life, fade = Math.min(1, (1 - t) * 3);
    if (p.kind === 'coin') { this.coin(ctx, p.x, p.y, p.size, p.rot, fade); return; }
    ctx.globalAlpha = fade; ctx.setTransform(d, 0, 0, d, p.x * d, p.y * d);
    if (p.kind === 'ring') {
      const r = p.size * (.25 + .75 * (1 - (1 - t) ** 3));
      ctx.lineWidth = Math.max(1, p.size * .075 * (1 - t)); ctx.strokeStyle = '#fff4cf'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.stroke();
      ctx.lineWidth *= .5; ctx.strokeStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, r * .84, 0, 6.2832); ctx.stroke();
    } else if (p.kind === 'puff') {
      const r = p.size * (.5 + 1.1 * t), g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      ctx.globalAlpha = .4 * (1 - t); g.addColorStop(0, p.color); g.addColorStop(1, 'transparent'); ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
    } else if (p.kind === 'spark') {
      ctx.lineWidth = p.size; ctx.lineCap = 'round'; ctx.strokeStyle = p.color; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-p.vx * .035, -p.vy * .035); ctx.stroke();
    } else {
      // Cut pieces turn as they fly: one bright facet, one in the win's colour.
      ctx.rotate(p.rot); const s = p.size, squash = .45 + .55 * Math.abs(Math.sin(p.rot * 1.3));
      ctx.scale(1, squash); ctx.fillStyle = p.color; ctx.beginPath();
      if (p.kind === 'gem') { ctx.moveTo(0, -s); ctx.lineTo(s * .8, 0); ctx.lineTo(0, s); ctx.lineTo(-s * .8, 0); } else { ctx.moveTo(-s, -s * .5); ctx.lineTo(s, -s * .2); ctx.lineTo(-s * .2, s * .9); }
      ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath();
      if (p.kind === 'gem') { ctx.moveTo(0, -s); ctx.lineTo(0, 0); ctx.lineTo(-s * .8, 0); } else { ctx.moveTo(-s, -s * .5); ctx.lineTo(s, -s * .2); ctx.lineTo(-s * .1, 0); }
      ctx.closePath(); ctx.fill();
    }
  }

  // ----- The cabinet -----
  /** Kick the whole reel cabinet. A weaker kick never cuts off a stronger one that is still ringing. */
  shake(power: number, dir = 1) {
    if (!this.inset.animate || (this.kick?.playState === 'running' && this.kicked > power * 1.4)) return;
    this.kick?.cancel(); this.kicked = power;
    this.kick = this.inset.animate(kickFrames(power, this.inset.offsetWidth, dir), { duration: kickMs(power) });
  }
  /** One reel hits its stop: dust and chips off its foot, its number plate lights and the cabinet takes the weight. */
  land(reel: HTMLElement, col: number, winner: boolean) {
    this.shell.querySelectorAll('.reel-headers span')[col]?.classList.add('is-lit');
    this.shake(.2 + col * .05 + (winner ? .14 : 0), col % 2 ? 1 : -1);
    const box = this.place(reel), foot = box.y + box.h, u = box.w, n = this.small ? 5 : 11;
    for (const side of [.12, .88]) this.add('puff', box.x + u * side, foot - u * .04, { vx: (side - .5) * u * 2.2, vy: -u * .5, g: -u * .4, drag: 2.4, size: u * .5, life: .5, color: '#e8c9ff', vr: 0 });
    for (let i = 0; i < n; i++) this.add(i % 3 ? 'spark' : 'shard', box.x + rand(.05, .95) * u, foot - 3, {
      vx: rand(-2.6, 2.6) * u, vy: -rand(2.6, winner ? 7.5 : 5) * u, g: u * 15, drag: .7, size: u * (i % 3 ? .03 : .06), life: rand(.35, .7), color: pick(GOLD),
    });
  }

  // ----- The hits -----
  /** One confirmed tile strikes. */
  strike(tile: HTMLElement, power: number) {
    this.erupt(this.place(tile), SYMBOL_MAP[tile.dataset.symbol ?? '']?.color ?? '#ffd76a', power);
    this.shake(.22 + power * .3);
  }
  /** Coins and stones out of a card that has just slammed onto the reels. */
  pop(card: HTMLElement, color: string, power: number) {
    const box = this.place(card), w = Math.min(150, box.w * .24);
    for (const side of [.18, .5, .82]) this.erupt({ x: box.x + box.w * side - w / 2, y: box.y + box.h * .5 - w / 2, w, h: w }, color, power, side === .5);
  }
  /** Get this symbol's cut-outs decoded, so its jump starts on the beat. */
  warm(id: string | undefined) {
    const cut = id ? layersFor(id) : null; if (cut) for (const src of [cut.char, cut.plate]) { const i = new Image(); i.src = src; void i.decode?.().catch(() => {}); }
  }
  /** The payoff of one win: its Legend (or its card) leaps off the last winning tile and the win is shouted. */
  async bust(step: HitStep, tile: HTMLElement | null, onLand: () => void = () => {}) {
    const words = shout(step.win); if (!words) return;
    this.leave(); const token = ++this.token, power = force(step.win), board = this.inset.querySelector<HTMLElement>('.reel-board');
    if (!board) return;
    const id = step.win.symbol ?? (step.win.type === 'bonus' ? 'bonus' : ''), color = SYMBOL_MAP[id]?.color ?? '#ffd76a';
    const area = this.place(board), solo = ['line', 'vertical', 'bonus'].includes(step.win.type) && !!SYMBOL_MAP[id] && !this.shown.has(id) && !!tile;
    // A Legend stands on the side the win leaves free, so the winning tiles stay in view.
    const last = step.cells.at(-1)?.col ?? 0, onRight = step.win.type === 'vertical' ? last < 3 : true;
    if (solo && tile) {
      this.shown.add(id);
      const hero = await this.hero(id, color); if (token !== this.token) return;
      const size = Math.min(area.w * (this.small ? .66 : .56), area.h * 1.28) * (hero.classList.contains('is-card') ? .74 : 1);
      const x = area.x + area.w * (onRight ? (this.small ? .75 : .8) : (this.small ? .25 : .2)), foot = area.y + area.h * (hero.classList.contains('is-card') ? .9 : 1.05), from = this.place(tile);
      hero.style.cssText += `;left:${x - size / 2}px;top:${foot - size}px;width:${size}px;height:${size}px`;
      this.scene.append(hero);
      const start = { x: from.x + from.w / 2 - x, y: from.y + from.h / 2 - (foot - size / 2), scale: from.w / size, rotate: onRight ? -16 : 16 };
      hero.animate(leapFrames(start, size * .2, .52), { duration: 620, easing: 'linear', fill: 'backwards' });
      this.erupt({ x: from.x - from.w * .3, y: from.y - from.h * .3, w: from.w * 1.6, h: from.h * 1.6 }, color, power);
      hero.querySelector('.blast-plate')?.animate([{ transform: 'scale(2.7) rotate(-9deg)', opacity: 0 }, { transform: 'scale(2.1) rotate(-6deg)', opacity: 1, offset: .25, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'scale(.93)', offset: .62 }, { transform: 'scale(1.05)', offset: .8 }, { transform: 'none' }], { duration: 420, delay: 190, fill: 'backwards' });
    }
    this.call(words, area, solo ? (onRight ? .31 : .69) : .5, color, solo);
    // The name plate and the words hit together, and the cabinet takes it.
    window.setTimeout(() => {
      if (token !== this.token) return;
      this.shake(.45 + power * .55, onRight ? -1 : 1);
      this.erupt({ x: area.x + area.w * (solo ? (onRight ? .31 : .69) : .5) - 60, y: area.y + area.h - 30, w: this.small ? 62 : 120, h: this.small ? 40 : 60 }, color, power * .8, false);
      onLand();
    }, solo ? 440 : 230);
  }
  private async hero(id: string, color: string) {
    const hero = document.createElement('div'), cut = layersFor(id); hero.className = 'blast-hero'; hero.style.setProperty('--sym', color);
    const star = document.createElement('i'); star.className = 'blast-star'; hero.append(star);
    const image = (src: string, cls: string) => { const i = document.createElement('img'); i.alt = ''; i.className = cls; i.src = src; return i; };
    const cutouts = cut ? [image(cut.char, 'blast-char'), image(cut.plate, 'blast-plate')] : [];
    const ready = (list: HTMLImageElement[]) => Promise.race([Promise.all(list.map(i => i.decode())).then(() => true, () => false), new Promise<boolean>(r => window.setTimeout(() => r(false), 260))]);
    if (cutouts.length && await ready(cutouts)) hero.append(...cutouts);
    else {
      // No cut-out for this symbol: its own card jumps out instead, copied from a tile already on the board.
      hero.classList.add('is-card'); const shown = this.inset.querySelector<HTMLImageElement>(`.symbol-tile[data-symbol="${CSS.escape(id)}"]>img`);
      const card = image(shown?.currentSrc || shown?.src || `/games/spc-legends/symbols/${id}.webp`, 'blast-card'); await ready([card]); hero.append(card);
    }
    return hero;
  }
  /** Shout something across the foot of the reels. */
  call({ text, sub }: { text: string; sub: string }, area?: Box, at = .5, color = '#ffd76a', beside = false) {
    const board = this.inset.querySelector('.reel-board'); if (!area && board) area = this.place(board); if (!area) return;
    const el = document.createElement('div'); el.className = `blast-call${beside ? ' is-beside' : ''}`; el.style.setProperty('--sym', color);
    el.style.left = `${area.x + area.w * at}px`; el.style.top = `${area.y + area.h}px`; el.style.width = `${area.w * (beside ? .6 : 1)}px`; el.style.setProperty('--u', `${area.w / 100}px`);
    const b = document.createElement('b'); let n = 0;
    for (const word of text.split(' ')) {
      const w = document.createElement('span');
      for (const letter of word) { const s = document.createElement('i'); s.textContent = letter; s.style.setProperty('--n', String(n++)); w.append(s); }
      b.append(w);
    }
    el.append(b); if (sub) { const em = document.createElement('em'); em.textContent = sub; el.append(em); }
    this.scene.append(el); return el;
  }
  /** A short call that clears itself, for the wait on a last reel. */
  tease(text: string) { this.leave(); const el = this.call({ text, sub: '' }); if (el) { el.classList.add('is-tease'); window.setTimeout(() => this.drop(el), 1500); } }
  private drop(el: Element) {
    if (!el.isConnected || el.classList.contains('is-leaving')) return; el.classList.add('is-leaving');
    const base = getComputedStyle(el).transform, a = el.animate([{ opacity: 1, transform: base }, { opacity: 0, transform: `${base === 'none' ? '' : base} translateY(18%) scale(.72)` }], { duration: 170, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' });
    a.finished.then(() => el.remove(), () => el.remove());
  }
  /** Send the Legend and the words off. */
  leave() { this.token++; for (const el of [...this.scene.children]) this.drop(el); }
  /** The total leaves the reels as coins and lands in the XP counter. `onLand` runs as the first one arrives. */
  collect(target: HTMLElement, xp: number, onLand: () => void) {
    const board = this.inset.querySelector('.reel-board'); if (!board || !this.ctx) { onLand(); return; }
    this.measure();
    const a = this.place(board), b = this.place(target), n = Math.min(this.small ? 14 : 26, 6 + Math.round(Math.log2(Math.max(2, xp)) * 1.8)), now = performance.now();
    for (let i = 0; i < n; i++) this.flights.push({
      from: [a.x + a.w * rand(.3, .7), a.y + a.h * rand(.4, .85)], to: [b.x + b.w / 2, b.y + b.h / 2], side: i % 2 ? rand(.15, .8) : -rand(.15, .8), at: now + i * 34, ms: rand(620, 800), size: a.w * (this.small ? .022 : .015),
      done: i ? undefined : onLand,
    });
    if (!this.raf) { this.last = now; this.raf = requestAnimationFrame(this.frame); }
  }
  /** A new spin: everything lets go at once and the cabinet stands square, ready to be measured. */
  reset() {
    this.token++; this.shown.clear(); this.streams.clear(); this.scene.replaceChildren(); this.pieces = []; this.flights.splice(0).forEach(f => f.done?.());
    this.kick?.cancel(); this.kick = null; this.shell.querySelectorAll('.reel-headers .is-lit').forEach(el => el.classList.remove('is-lit')); this.measure();
  }
}
