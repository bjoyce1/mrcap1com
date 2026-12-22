import { wheelArt } from './wheel-art';
import { DEMO_WEDGES, pickWedge, prizeLabel, recordDemoPrize, wedgeAtPointer } from './wheel-prizes';
import { prepareReactions } from './wheel-reactions';
import type { SynthSound } from './motion';
import { ARRIVE_SECONDS, PRESS_THROW, arriveDeg, createPointer, createWheel, easeOutBack, easeOutCubic, planSpin, project, smoothstep, spinCamera, wedgeOf } from './wheel-motion';
import type { Plan } from './wheel-motion';
import { angularDelta } from './screw-interaction';
import './breakthrough-wheel.css';

// The nine layers exported from the promo renderer, used exactly as supplied. Rotor and frame share one square plane.
const DIR = '/games/spc-legends/wheel/';
const ART = { rotor: 'spc-rotor', frame: 'spc-frame', hub: 'spc-hub', flipper: 'spc-flipper', night: 'spc-night', lp: 'spc-gold-lp', breakthrough: 'spc-breakthrough', bonus: 'spc-bonus', spin: 'spc-spin-it' } as const;
type ArtKey = keyof typeof ART;
const url = (key: ArtKey) => DIR + ART[key] + '.webp';
const LOGO = '/games/spc-legends/ui/wordmark.webp', PERSPECTIVE = 2.15;
let artState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle', artReady: Promise<boolean> = Promise.resolve(false);
const artImages = {} as Record<ArtKey, HTMLImageElement>;
/** Fetches and decodes the wheel layers off the main path. Never awaited by a spin; a failure falls back to the drawn wheel. */
export function warmWheelArt() {
  if (typeof Image === 'undefined' || artState === 'loading' || artState === 'ready') return artReady;
  artState = 'loading';
  artReady = Promise.all((Object.keys(ART) as ArtKey[]).map((key) => {
    const img = artImages[key] = new Image(); img.decoding = 'async'; img.src = url(key);
    return typeof img.decode === 'function' ? img.decode() : new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error(key)); });
  })).then(() => { artState = 'ready'; return true; }, () => { artState = 'failed'; return false; });
  return artReady;
}
if (typeof window !== 'undefined' && typeof Image !== 'undefined' && import.meta.env?.MODE !== 'test') window.setTimeout(() => { void warmWheelArt(); }, 3200);

/** `award`: this wheel was won. `index` is the wedge the server already chose and credited, so nothing here can change it,
 * and leaving early shows it rather than losing it. Without it the wheel is a demonstration. */
type Options = { ticket: { spinId: string; hit: { cells: readonly string[] } }; reduced: boolean; sound: SynthSound; onDone: () => void; index?: number; award?: boolean };
type Phase = 'reaction' | 'arrive' | 'ready' | 'spinning' | 'result';
type Shard = { img: HTMLImageElement; sx: number; sy: number; sw: number; sh: number; w: number; h: number; poly: number[][]; ox: number; oy: number; x: number; y: number; vx: number; vy: number; z: number; vz: number; rz: number; vrz: number; rx: number; vrx: number; ry: number; vry: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; age: number; r: number };
type Disc = { x: number; y: number; vx: number; vy: number; r: number; turn: number; vturn: number; flip: number; vflip: number; wait: number };
// Timeline of the hit, in milliseconds: tracer through the records, cracks, a held breath, then one impact.
const TRACE_AT = 90, TRACE_MS = 330, CRACK_AT = 430, CRACK_MS = 360, PAUSE_AT = 900, BREAK_AT = 1070;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const SVG = 'http://www.w3.org/2000/svg';

/** One presentation. It never credits anything: a won wheel shows what the server saved with the spin, and a demonstration
 * writes only to recordDemoPrize, a separate in-memory ledger. */
export function openWheel(root: HTMLElement, board: HTMLElement, options: Options) {
  const { ticket, reduced, sound, onDone, award = false } = options;
  void warmWheelArt();
  const doc = board.ownerDocument, win = doc.defaultView ?? window;
  let closed = false, frame = 0, phase: Phase = 'reaction', result = false, dressed = false, fallback = false;
  let t0 = 0, tBreak = 0, previous = 0, rest = 0, tEnd = 0, plan: Plan | null = null, smear: HTMLCanvasElement | null = null;
  const wheel = createWheel(), pointer = createPointer();
  const plates: { canvas: HTMLCanvasElement; key: ArtKey; span: number }[] = [];
  let W = 1, H = 1, d = 300, cx = 0, cy = 0, safeTop = 10, ox = 0, oy = 0, dpr = 1;
  let reactions: Awaited<ReturnType<typeof prepareReactions>> | undefined;
  const animations: Animation[] = [], timers: number[] = [], original = new Map<HTMLElement, string>();
  const shards: Shard[] = [], sparks: Spark[] = [], records: Disc[] = [];
  const focusBack = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
  // The chosen wedge is fixed once, before movement, and never rerolled by skip or rapid taps. The prize list is in
  // the same clockwise order as the painted rotor, so the chosen index is also the wedge that stops under the pointer.
  const seed = options.index ?? crypto.getRandomValues(new Uint32Array(1))[0], index = pickWedge(seed);

  const stage = doc.createElement('div');
  stage.className = 'bw-stage' + (reduced ? ' bw-reduced' : ''); stage.dataset.phase = 'reaction'; stage.tabIndex = -1;
  stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-modal', 'true'); stage.setAttribute('aria-label', award ? 'Breakthrough Bonus Wheel' : 'Breakthrough Bonus Wheel demonstration');
  stage.innerHTML = '<div class="bw-sky"><i class="bw-night"></i><i class="bw-mist is-a"></i><i class="bw-mist is-b"></i><i class="bw-beam is-a"></i><i class="bw-beam is-b"></i><i class="bw-dust is-a"></i><i class="bw-dust is-b"></i></div>'
    + '<svg class="bw-cracks" aria-hidden="true"></svg><i class="bw-pulse"></i>'
    + `<div class="bw-brand" aria-hidden="true"><img src="${LOGO}" alt="" decoding="async"><span>${award ? 'Bonus spin' : 'Demo spin'}</span></div>`
    + '<h2 class="bw-title"><span class="bw-word is-a"></span><span class="bw-word is-b"></span></h2>'
    + '<div class="bw-rigbox"><div class="bw-rig"><i class="bw-shadow"></i><i class="bw-rail"></i>' + [4, 3, 2, 1].map((k) => `<i class="bw-barrel" style="--k:${k}"></i>`).join('')
    + '<div class="bw-rotor"></div><i class="bw-win"></i><div class="bw-fixed"></div>'
    + '<div class="bw-lamps" aria-hidden="true">' + Array.from({ length: 32 }, (_, k) => { const a = k * 11.25 * Math.PI / 180; return `<i style="left:${(50 + 43.98 * Math.sin(a)).toFixed(3)}%;top:${(50 - 43.98 * Math.cos(a)).toFixed(3)}%;--n:${k}"></i>`; }).join('') + '</div>'
    + `<button class="bw-hub" type="button" aria-label="${award ? 'Spin the wheel' : 'Spin the demonstration wheel'}" disabled></button><span class="bw-flipper" aria-hidden="true"></span></div></div>`
    + '<canvas class="bw-fx" aria-hidden="true"></canvas>'
    + '<div class="bw-prize" hidden><b class="bw-amount"></b><span class="bw-kind"></span><small>Demo result</small></div>'
    + '<div class="bw-go"><i class="bw-chev is-l" aria-hidden="true"><b></b><b></b><b></b></i><button type="button" class="bw-spin" aria-label="Spin it" disabled></button><i class="bw-chev is-r" aria-hidden="true"><b></b><b></b><b></b></i></div>'
    + '<div class="bw-controls"><span class="bw-message" role="status" aria-live="polite">Pressure building beneath the records.</span>'
    + '<div class="bw-actions"><button type="button" class="bw-back" hidden>Back to reels</button><button type="button" class="bw-skip">Skip wheel</button></div>'
    + `<small class="bw-note">${award ? 'Virtual XP only. Free spins play right away.' : 'Demo prizes only. Account XP and spins stay unchanged.'}</small></div>`;
  const q = <T extends Element>(s: string) => stage.querySelector<T>(s)!;
  const rigbox = q<HTMLElement>('.bw-rigbox'), rig = q<HTMLElement>('.bw-rig'), rotor = q<HTMLElement>('.bw-rotor'), fixed = q<HTMLElement>('.bw-fixed'), flipper = q<HTMLElement>('.bw-flipper');
  const hub = q<HTMLButtonElement>('.bw-hub'), spin = q<HTMLButtonElement>('.bw-spin'), skip = q<HTMLButtonElement>('.bw-skip'), back = q<HTMLButtonElement>('.bw-back');
  const message = q<HTMLElement>('.bw-message'), prize = q<HTMLElement>('.bw-prize'), cracks = q<SVGSVGElement>('.bw-cracks'), pulse = q<HTMLElement>('.bw-pulse');
  const fx = q<HTMLCanvasElement>('.bw-fx'), ctx = fx.getContext('2d'), words = Array.from(stage.querySelectorAll<HTMLElement>('.bw-word'));
  // Above the page on the fullscreen element when there is one, otherwise on body: clear of every transformed parent.
  (doc.fullscreenElement ?? doc.body).append(stage);
  board.classList.add('bw-wheel-open'); root.classList.add('bw-active');
  // The wheel owns input: every part of the cabinet beside the board's own branch is inert underneath the scene.
  const locked: HTMLElement[] = [];
  for (let el: HTMLElement | null = board; el && el !== root; el = el.parentElement) for (const other of Array.from(el.parentElement?.children ?? [])) {
    if (other === el || !(other instanceof HTMLElement) || other.inert) continue;
    other.inert = true; locked.push(other);
  }
  const tiles = ticket.hit.cells.map((key) => board.querySelector<HTMLElement>(`.reels [data-cell="${key}"]`)).filter((t): t is HTMLElement => !!t);
  const later = (ms: number, fn: () => void) => { timers.push(win.setTimeout(() => { if (!closed) fn(); }, ms)); };
  const run = (el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => { if (typeof el.animate !== 'function') return null; const a = el.animate(frames, opts); animations.push(a); a.finished?.catch(() => {}); return a; };

  /** Puts the supplied layers on the rig, or the drawn wheel when any of them could not be decoded. */
  function dress() {
    if (dressed) return; dressed = true; fallback = artState !== 'ready';
    stage.classList.toggle('bw-fallback', fallback);
    if (fallback) {
      rotor.innerHTML = wheelArt();
      flipper.innerHTML = '<svg viewBox="0 0 40 70"><path d="M5 5 Q20 -1 35 5 L32 28 L20 65 L8 28 Z" fill="#d5b274" stroke="#332230" stroke-width="2"/><circle cx="20" cy="15" r="5" fill="#56355a"/></svg>';
      words[0].textContent = 'BREAKTHROUGH'; words[1].textContent = 'BONUS'; spin.textContent = 'SPIN IT';
      return;
    }
    const img = (key: ArtKey, alt = '') => `<img src="${url(key)}" alt="${alt}" draggable="false">`;
    // The moving layers are painted once into canvases from the decoded art, so a camera move never waits on an image
    // decode or a fresh raster: the picture is already a finished bitmap. An <img> stands in if a canvas cannot be made.
    const plate = (host: HTMLElement, key: ArtKey, span: number, before = '') => {
      const canvas = doc.createElement('canvas');
      if (!canvas.getContext('2d')) { host.innerHTML = before + img(key); return; }
      host.innerHTML = before; host.append(canvas); plates.push({ canvas, key, span });
    };
    plate(rotor, 'rotor', 1); smear = doc.createElement('canvas'); smear.className = 'bw-smear'; rotor.append(smear); plate(fixed, 'frame', 1); plate(hub, 'hub', 1 / 3, '<i></i>'); plate(flipper, 'flipper', .2084);
    plate(q<HTMLElement>('.bw-night'), 'night', 0); paintPlates();
    words[0].innerHTML = img('breakthrough', 'Breakthrough') + `<i style="-webkit-mask-image:url(${url('breakthrough')});mask-image:url(${url('breakthrough')})"></i>`;
    words[1].innerHTML = img('bonus', 'Bonus') + `<i style="-webkit-mask-image:url(${url('bonus')});mask-image:url(${url('bonus')})"></i>`;
    spin.innerHTML = img('spin'); if (!plates.some((p) => p.key === 'night')) q<HTMLElement>('.bw-night').style.backgroundImage = `url(${url('night')})`;
  }
  /** Draws each art canvas at the size the closest camera needs, and again only when the screen grows past it. */
  function paintPlates() {
    const ratio = Math.min(2, win.devicePixelRatio || 1);
    for (const p of plates) {
      const art = artImages[p.key], nw = art?.naturalWidth, nh = art?.naturalHeight; if (!nw || !nh) continue;
      const k = p.span ? Math.min(1, d * p.span * ratio * 1.3 / Math.max(nw, nh)) : 1, w = Math.max(1, Math.round(nw * k)), h = Math.max(1, Math.round(nh * k));
      if (p.canvas.width >= w * .9 && p.canvas.height >= h * .9 && p.canvas.dataset.done) continue;
      p.canvas.width = w; p.canvas.height = h;
      const c = p.canvas.getContext('2d'); if (!c) continue;
      c.imageSmoothingQuality = 'high'; c.drawImage(art, 0, 0, w, h); p.canvas.dataset.done = '1';
      if (p.key === 'rotor') paintSmear(p.canvas);
    }
  }
  /** The rotor as a shutter sees it at full speed: the same art averaged over the angle it covers in one exposure. */
  function paintSmear(face: HTMLCanvasElement) {
    const size = Math.min(640, face.width), c = smear?.getContext('2d'); if (!smear || !c || reduced) return;
    smear.width = smear.height = size; c.translate(size / 2, size / 2);
    for (let i = 0; i < 18; i++) { c.save(); c.rotate((i / 17 - .5) * 15 * Math.PI / 180); c.globalAlpha = 1 / (i + 1); c.drawImage(face, -size / 2, -size / 2, size, size); c.restore(); }
  }
  /** Real viewport measurements size everything: a stacked arrangement, or wheel between two columns on short wide screens. */
  function layout() {
    if (closed) return;
    W = stage.clientWidth || win.innerWidth || 1; H = stage.clientHeight || win.innerHeight || 1;
    const side = H < 540 && W > H * 1.25; stage.classList.toggle('is-side', side); const cw = Math.min(W, H * .6), corner = Math.min(340, W / 2 - cw / 2 - 36), tall = !side && (W / H < .8 || W < 680 || corner < 200); stage.classList.toggle('is-tall', tall); stage.classList.toggle('is-wide', !side && !tall);
    const set = (name: string, value: number) => stage.style.setProperty(name, value.toFixed(2) + 'px');
    let lift = 0, shrink = 1, prizeTop = 0, prizeSize = 0;
    if (side) {
      d = Math.max(150, Math.min(H * .8, W * .44)); cx = W / 2; cy = H / 2; safeTop = 10;
      const col = Math.max(110, (W - d * 1.12) / 2 - 20); set('--bw-col', col); set('--bw-cw', col);
      shrink = .94; prizeSize = Math.min(col * .4, H * .3);
    } else {
      // The bottom centre is kept clear for anything floating there: tall screens stack the exit controls above it, wide
      // screens move them to the lower right corner, as the Legend Sweep does, and keep only Spin It in the middle.
      const th = cw * .3 + (tall ? 20 : 30), block = tall ? 172 : 76, ch = cw * .2 + block;
      d = Math.max(150, Math.min(W * .86, (H - th - ch - 8) / (tall ? 1 : 1.1))); cx = W / 2; cy = th + (H - th - ch) / 2; safeTop = 14 + cw * .1;
      set('--bw-cw', cw); set('--bw-title-top', Math.max(tall ? 14 : 20, cy - d * .56 - cw * .3)); set('--bw-go-top', Math.min(cy + d * .535, H - block - cw * .2 - 4)); set('--bw-corner', corner);
      shrink = .8; const top = 10 + d * shrink * .56; lift = Math.min(0, top - cy);
      prizeTop = top + d * shrink * .2; prizeSize = Math.max(44, Math.min(cw * .36, (H - block - 12 - prizeTop) / 1.75)); set('--bw-prize-top', prizeTop);
    }
    set('--bw-d', d); set('--bw-cx', cx); set('--bw-cy', cy); set('--bw-lift', lift); set('--bw-prize', prizeSize);
    stage.style.setProperty('--bw-shrink', String(shrink));
    dpr = Math.min(1.5, win.devicePixelRatio || 1);
    const cwPx = Math.round(W * dpr), chPx = Math.round(H * dpr);
    if (fx.width !== cwPx || fx.height !== chPx) { fx.width = cwPx; fx.height = chPx; }
    paintPlates();
  }
  const pose = (x: number, y: number, rz: number, ry: number, rx: number, scale: number) => { rig.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotateZ(${rz.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotateX(${rx.toFixed(3)}deg) scale(${scale.toFixed(4)})`; };
  const point = () => { flipper.style.transform = `translateZ(calc(var(--bw-d)*.04)) rotate(${pointer.deg.toFixed(2)}deg)`; };
  /** Turns the dial and lets its pegs work the pointer. Clicks come from pegs that really slipped past, at their real speed. */
  function turn(deg: number, dt = 0, quiet = 1) {
    rotor.style.transform = `rotate(${deg.toFixed(3)}deg)`;
    if (!dt) return;
    const speed = Math.abs(deg - turned) / dt, pegs = pointer.move(deg, dt); turned = deg; point();
    if (pegs) sound.ratchet(clamp01(speed / 900), (speed > 300 ? .006 : .006 + .008 * (1 - speed / 300)) * quiet);
    if (smear) { const k = smoothstep(260, 820, speed); if (Math.abs(k - smeared) > .01) { smeared = k; smear.style.opacity = k.toFixed(2); } }
  }
  let turned = 0, smeared = 0;

  // The hit, in place on the real cells: a gold tracer runs the qualifying records, then angular cracks branch from them.
  function hit() {
    const b = board.getBoundingClientRect();
    const points = tiles.map((tile) => { const r = tile.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width }; });
    cracks.setAttribute('viewBox', `0 0 ${W} ${H}`);
    cracks.style.setProperty('--bw-crack', Math.max(.7, (points[0]?.s ?? 70) / 80).toFixed(2));
    let n = 0; for (const key of ticket.hit.cells) for (const c of key) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    const rand = () => { n = (n + 0x6D2B79F5) >>> 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const inside = (x: number, y: number) => [Math.max(b.left + 2, Math.min(b.right - 2, x)), Math.max(b.top + 2, Math.min(b.bottom - 2, y))];
    const paths: string[] = [];
    const branch = (x: number, y: number, angle: number, steps: number, len: number) => {
      let path = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      for (let k = 0; k < steps; k++) {
        angle += (rand() - .5) * 1.5; [x, y] = inside(x + Math.cos(angle) * len * (.55 + rand() * .7), y + Math.sin(angle) * len * (.55 + rand() * .7));
        path += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
        if (k === 1 && steps > 2) branch(x, y, angle + (rand() < .5 ? 1 : -1) * (.7 + rand() * .6), 2, len * .7);
      }
      paths.push(path);
    };
    points.forEach((p) => { const base = rand() * 6.28; for (let k = 0; k < 3; k++) branch(p.x, p.y, base + k * 2.09 + (rand() - .5) * .5, 3 + (k === 0 ? 1 : 0), p.s * .5); });
    if (points.length > 1) {
      const spine = doc.createElementNS(SVG, 'path'); spine.setAttribute('class', 'bw-spine'); spine.setAttribute('pathLength', '1');
      spine.setAttribute('d', points.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ')); cracks.append(spine);
      run(spine, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: TRACE_MS, delay: TRACE_AT, fill: 'both', easing: 'cubic-bezier(.4,0,.6,1)' });
      const lengths = points.map((p, k) => k ? Math.hypot(p.x - points[k - 1].x, p.y - points[k - 1].y) : 0), total = lengths.reduce((a, c) => a + c, 0) || 1; let walked = 0;
      const frames = points.map((p, k) => { walked += lengths[k]; return { transform: `translate(${p.x}px,${p.y}px) scale(1)`, opacity: 1, offset: walked / total }; });
      run(pulse, [...frames.slice(0, -1), { ...frames.at(-1)!, transform: frames.at(-1)!.transform.replace('scale(1)', 'scale(2.4)'), opacity: 0 }], { duration: TRACE_MS + 60, delay: TRACE_AT, fill: 'both', easing: 'cubic-bezier(.4,0,.6,1)' });
    }
    paths.forEach((path, i) => {
      for (const kind of ['bw-crack-dark', 'bw-crack']) {
        const el = doc.createElementNS(SVG, 'path'); el.setAttribute('class', kind); el.setAttribute('d', path); el.setAttribute('pathLength', '1'); cracks.append(el);
        run(el, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: CRACK_MS, delay: CRACK_AT + (i % 7) * 22, fill: 'both', easing: 'cubic-bezier(.2,.7,.3,1)' });
      }
    });
    tiles.forEach((tile, i) => {
      const at = TRACE_AT + (tiles.length > 1 ? i / (tiles.length - 1) : 0) * TRACE_MS;
      later(at, () => { tile.classList.add('latched', 'bw-chase'); sound.strike(i); });
      run(tile, [{ transform: 'scale(1)' }, { transform: 'scale(.93)', offset: .24 }, { transform: 'scale(1.05)', offset: .6 }, { transform: 'scale(1)' }], { duration: 300, delay: at, easing: 'cubic-bezier(.3,.6,.3,1)' });
    });
    // The held breath: the whole board compresses a touch and everything stops, then one impact.
    run(board, [{ transform: 'scale(1)' }, { transform: 'scale(.972)' }], { duration: BREAK_AT - PAUSE_AT, delay: PAUSE_AT, fill: 'forwards', easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  /** Pieces of the tiles that are on screen, cut from their own pictures at their own grid positions. */
  function shatter() {
    const b = board.getBoundingClientRect(), mx = b.left + b.width / 2, my = b.top + b.height / 2, u = Math.max(.5, b.width / 620);
    board.querySelectorAll<HTMLElement>('.reels [data-cell]').forEach((tile) => {
      const img = tile.querySelector<HTMLImageElement>(':scope>img');
      original.set(tile, tile.style.visibility); tile.style.visibility = 'hidden';
      if (!img?.complete || !img.naturalWidth) return;
      const r = tile.getBoundingClientRect(), nw = img.naturalWidth, nh = img.naturalHeight, cover = Math.max(r.width / nw, r.height / nh), sw = r.width / cover, sh = r.height / cover;
      const px = .32 + Math.random() * .36, py = .32 + Math.random() * .36, corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (let k = 0; k < 4; k++) {
        const a = corners[k], c = corners[(k + 1) % 4], gx = (a[0] + c[0] + px) / 3, gy = (a[1] + c[1] + py) / 3;
        const x = r.left + gx * r.width, y = r.top + gy * r.height, away = Math.atan2(y - my, x - mx) + (Math.random() - .5) * .7, speed = (850 + Math.random() * 900) * u;
        shards.push({ img, sx: (nw - sw) / 2, sy: (nh - sh) / 2, sw, sh, w: r.width, h: r.height, poly: [a, c, [px, py]].map((p) => [(p[0] - gx) * r.width, (p[1] - gy) * r.height]), ox: -gx * r.width, oy: -gy * r.height,
          x, y, vx: Math.cos(away) * speed, vy: Math.sin(away) * speed - 260 * u, z: 0, vz: 1.3 + Math.random() * 1.9, rz: 0, vrz: (Math.random() - .5) * 9, rx: 0, vrx: (Math.random() - .5) * 12, ry: 0, vry: (Math.random() - .5) * 12 });
      }
    });
    for (let k = 0; k < (W < 520 ? 26 : 44); k++) { const a = Math.random() * 6.283, v = (300 + Math.random() * 900) * u; sparks.push({ x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200 * u, life: .5 + Math.random() * .7, age: 0, r: (1 + Math.random() * 1.8) * u }); }
  }
  function breakThrough(now: number) {
    phase = 'arrive'; stage.dataset.phase = 'arrive'; tBreak = now; dress(); layout();
    const b = board.getBoundingClientRect(); ox = b.left + b.width / 2 - cx; oy = b.top + b.height / 2 - cy;
    shatter(); cracks.style.opacity = '0'; stage.classList.add('is-through');
    sound.bass(); message.textContent = 'The wheel breaks through.';
    later(210, () => words[0].classList.add('is-on')); later(390, () => words[1].classList.add('is-on'));
    turned = 450; arrive(0, 0);
  }
  function arrive(a: number, dt: number) {
    const e = clamp01(a / ARRIVE_SECONDS), p = easeOutCubic(e), k = easeOutBack(e);
    pose(ox * (1 - p), oy * (1 - p) - Math.sin(Math.PI * e) * d * .05, -150 * (1 - k), -26 * (1 - k), 58 * (1 - k), .05 + .95 * k);
    turn(arriveDeg(a), dt, .8);
  }
  function ready() {
    phase = 'ready'; stage.dataset.phase = 'ready'; rig.style.transform = ''; wheel.hold(0); wheel.throwBy(0); turn(0); turned = 0; pointer.rest(); point(); if (smear) smear.style.opacity = '0'; smeared = 0;
    reactions?.destroy(); reactions = undefined; animations.forEach((a) => a.cancel()); animations.length = 0; cracks.replaceChildren();
    words.forEach((w) => w.classList.add('is-on'));
    message.textContent = 'Grab the rim and throw it, or press Spin It.'; spin.disabled = false; hub.disabled = false; skip.textContent = 'Skip wheel';
    spin.focus({ preventScroll: true });
  }
  /** `thrown` is the speed the player let go at, in degrees a second. Without one the wheel is pressed: it pulls back, then goes. */
  function start(thrown = 0) {
    if (closed || phase !== 'ready') return; grab = null; stage.classList.remove('is-held');
    plan = planSpin(index, thrown ? { from: wheel.angle, velocity: thrown } : { from: wheel.angle, velocity: -PRESS_THROW, press: true }); rest = plan.rest;
    phase = 'spinning'; stage.dataset.phase = 'spinning'; spin.disabled = true; hub.disabled = true; hub.classList.add('is-dip'); later(170, () => hub.classList.remove('is-dip'));
    message.textContent = award ? 'The wheel is spinning.' : 'Demo wheel spinning. No account rewards.'; skip.textContent = 'Skip spin'; stage.focus({ preventScroll: true });
    if (plan.press) wheel.press(plan.velocity); else wheel.throwBy(plan.velocity);
    tEnd = 0; sound.thump();
    if (reduced) resultNow();
  }
  /** Before the throw the wheel is live: it follows a hand on the rim and swings back to a wedge when let go. */
  function readyFrame(dt: number) {
    if (grab) { wheel.hold(wheel.angle + (grab.angle - wheel.angle) * (1 - Math.exp(-dt * 45))); turn(wheel.angle, dt); }
    else if (!wheel.still || Math.abs(pointer.deg) > .05) { wheel.advance(dt); turn(wheel.angle, dt); }
  }
  function spinFrame(now: number, dt: number) {
    if (!plan) return;
    wheel.advance(dt); turn(wheel.angle, dt); const s = wheel.still ? plan.seconds : wheel.time;
    const cam = spinCamera(s, plan), tip = project(cam, 0, -.52, .04, PERSPECTIVE), py = cy + tip.y * d, px = cx + tip.x * d, edge = Math.min(34, W * .08);
    // Width-aware framing: the push-ins may crop the outer rim, never the pointer.
    if (py < safeTop) cam.y += (safeTop - py) / d;
    if (px < edge) cam.x += (edge - px) / d; else if (px > W - edge) cam.x -= (px - (W - edge)) / d;
    pose(cam.x * d, cam.y * d, cam.rz, cam.ry, cam.rx, cam.scale);
    // A short beat on the stopped wheel before the amount lands.
    if (wheel.still) { tEnd ||= now; if (now - tEnd > 240) resultNow(); }
  }
  function resultNow() {
    if (result || closed) return; result = true; phase = 'result';
    if (wedgeOf(rest) !== index) rest = -index * 45;
    turn(rest); pointer.rest(); point(); rig.style.transform = ''; if (smear) smear.style.opacity = '0';
    // Read back from the rotor's own resting angle, so the amount shown is the wedge under the pointer.
    const selected = wedgeAtPointer(rest), p = DEMO_WEDGES[selected], spins = p.kind === 'spins';
    rotor.querySelector(`[data-wedge="${selected}"]`)?.classList.add('is-result');
    q<HTMLElement>('.bw-amount').textContent = '+' + p.amount; q<HTMLElement>('.bw-kind').textContent = p.kind === 'xp' ? 'XP' : p.amount === 1 ? 'SPIN' : 'SPINS';
    prize.hidden = false; prize.setAttribute('aria-label', (award ? 'You won ' : 'Demo result: plus ') + prizeLabel(p));
    if (award) {
      q<HTMLElement>('.bw-prize small').textContent = spins ? 'They play right now' : 'Added to your XP'; back.textContent = spins ? 'Play free spins' : 'Back to reels';
      message.textContent = `You won ${prizeLabel(p)}.`;
    } else {
      const totals = recordDemoPrize(ticket.spinId, selected);
      message.textContent = `Demo +${prizeLabel(p)}. Visit demo total: ${totals.xp} XP, ${totals.spins} spins. Nothing credited to your account.`;
    }
    back.hidden = false; skip.hidden = true; spin.disabled = true; hub.disabled = true; stage.dataset.phase = 'result'; layout();
    sound.thump(); sound.tone(784, .3, { gain: .018 }); sound.tone(1175, .42, { gain: .012, delay: .1 });
    if (!reduced && !fallback && ctx) later(140, toss);
    back.focus({ preventScroll: true });
  }
  /** Leaving early. A demonstration just closes; a won wheel goes straight to the prize it already holds. */
  function leave() {
    if (phase === 'spinning') { resultNow(); return; }
    if (!award || phase === 'result') { close(); return; }
    if (phase === 'reaction') { dress(); layout(); stage.classList.add('is-through'); }
    if (phase !== 'ready') { shards.length = 0; ready(); }
    resultNow();
  }
  /** Gold records tossed up from behind the amount in tumbling arcs. */
  function toss() {
    const u = Math.max(.55, Math.min(W, H) / 780), count = W < 520 ? 12 : 20, fromY = cy + d * .1;
    for (let k = 0; k < count; k++) { const dir = k % 2 ? 1 : -1; records.push({ x: cx + dir * d * (.05 + Math.random() * .2), y: fromY, vx: dir * (90 + Math.random() * 430) * u, vy: -(620 + Math.random() * 520) * u, r: (26 + Math.random() * 40) * u, turn: Math.random() * 6, vturn: (Math.random() - .5) * 5, flip: Math.random() * 6, vflip: 4 + Math.random() * 7, wait: Math.random() * .4 }); }
  }
  function drawFx(now: number, dt: number) {
    if (!ctx || !(shards.length || sparks.length || records.length)) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, fx.width, fx.height);
    if (shards.length) {
      // A quick impulse, a held moment of slow motion, then gravity takes the pieces down past the camera.
      const a = (now - tBreak) / 1000, slow = a < .13 ? 1 : a < .2 ? 1 - (a - .13) / .07 * .9 : a < .62 ? .1 : a < .84 ? .1 + (a - .62) / .22 * .9 : 1, k = dt * slow, g = 2500 * Math.max(.5, W / 900);
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i]; s.vy += g * k * (a > .2 ? 1 : .2); s.vx *= Math.pow(.2, k); s.x += s.vx * k; s.y += s.vy * k; s.z += s.vz * k; s.rz += s.vrz * k; s.rx += s.vrx * k; s.ry += s.vry * k;
        const depth = 1 + s.z * .9, x = W / 2 + (s.x - W / 2) * (1 + s.z * .3), y = H / 2 + (s.y - H / 2) * (1 + s.z * .3), alpha = clamp01(1.5 - s.z * .42);
        if (alpha <= 0 || y - s.h * depth > H || x < -s.w * depth || x > W + s.w * depth) { shards.splice(i, 1); continue; }
        ctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr); ctx.rotate(s.rz); ctx.scale(depth * Math.max(.12, Math.abs(Math.cos(s.ry))), depth * Math.max(.12, Math.abs(Math.cos(s.rx))));
        ctx.globalAlpha = alpha; ctx.beginPath(); s.poly.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
        ctx.save(); ctx.clip(); ctx.drawImage(s.img, s.sx, s.sy, s.sw, s.sh, s.ox, s.oy, s.w, s.h); ctx.restore();
        ctx.lineWidth = 1.2 / depth; ctx.strokeStyle = 'rgba(255,224,150,.85)'; ctx.stroke();
      }
    }
    if (sparks.length) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.age += dt; if (s.age > s.life) { sparks.splice(i, 1); continue; }
        s.vy += 900 * dt; s.vx *= Math.pow(.3, dt); s.x += s.vx * dt; s.y += s.vy * dt;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1 - s.age / s.life; ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    const lp = artImages.lp;
    if (records.length && lp) {
      const g = 1500 * Math.max(.55, Math.min(W, H) / 780), top = cy + (parseFloat(stage.style.getPropertyValue('--bw-lift')) || 0) - d * .45;
      for (let i = records.length - 1; i >= 0; i--) {
        const r = records[i]; if (r.wait > 0) { r.wait -= dt; continue; }
        r.vy += g * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.turn += r.vturn * dt; r.flip += r.vflip * dt;
        if (r.y - r.r > H && r.vy > 0) { records.splice(i, 1); continue; }
        // The landed wedge under the pointer stays clear: a record crossing it fades out of the way.
        const near = Math.hypot(r.x - cx, (r.y - (top + d * .14)) * 1.2), clear = clamp01((near - d * .13) / (d * .1));
        if (clear <= .02) continue;
        ctx.setTransform(dpr, 0, 0, dpr, r.x * dpr, r.y * dpr); ctx.rotate(r.turn); ctx.scale(Math.max(.1, Math.abs(Math.cos(r.flip))), 1); ctx.globalAlpha = clear;
        ctx.drawImage(lp, -r.r, -r.r, r.r * 2, r.r * 2);
      }
    }
    ctx.globalAlpha = 1;
  }
  function tick(now: number) {
    if (closed) return;
    const dt = previous ? Math.min(.05, (now - previous) / 1000) : 0; previous = now;
    if (phase === 'reaction') {
      const t = now - t0; reactions?.draw(clamp01((t - 120) / 380));
      if (t >= BREAK_AT) breakThrough(now);
    } else if (phase === 'arrive') {
      const a = (now - tBreak) / 1000; reactions?.draw(clamp01(1 - (a - .25) / .5)); arrive(a, dt);
      if (a >= ARRIVE_SECONDS) ready();
    } else if (phase === 'spinning') spinFrame(now, dt);
    else if (phase === 'ready' && !reduced) readyFrame(dt);
    drawFx(now, dt);
    frame = requestAnimationFrame(tick);
  }
  function close(notify = true) {
    if (closed) return; closed = true; cancelAnimationFrame(frame); timers.forEach(clearTimeout);
    animations.forEach((a) => a.cancel()); reactions?.destroy(); shards.length = sparks.length = records.length = 0;
    tiles.forEach((tile) => tile.classList.remove('latched', 'bw-chase'));
    for (const [tile, visibility] of original) tile.style.visibility = visibility;
    board.classList.remove('bw-wheel-open'); root.classList.remove('bw-active'); locked.forEach((el) => { el.inert = false; });
    win.removeEventListener('resize', resize); doc.removeEventListener('keydown', key, true); doc.removeEventListener('visibilitychange', visibility);
    stage.removeEventListener('wheel', hush); stage.removeEventListener('touchmove', hush);
    // The same board is already back underneath; the night sky lets go of it rather than cutting.
    if (notify && !reduced) { stage.inert = true; stage.classList.add('is-closing'); win.setTimeout(() => stage.remove(), 320); } else stage.remove();
    if (focusBack?.isConnected) focusBack.focus({ preventScroll: true });
    if (notify) onDone();
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); leave(); return; }
    if (e.key === 'Tab') {
      // Focus stays inside the scene, moving between whichever of its controls are usable right now.
      const items = Array.from(stage.querySelectorAll<HTMLButtonElement>('button')).filter((b) => !b.disabled && !b.hidden && b.getClientRects().length);
      e.preventDefault(); e.stopImmediatePropagation(); if (!items.length) { stage.focus({ preventScroll: true }); return; }
      const at = items.indexOf(doc.activeElement as HTMLButtonElement); items[(at + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus({ preventScroll: true }); return;
    }
    // Prevent document-level spin shortcuts behind this scene, without swallowing keyboard clicks on its buttons.
    if (e.key === ' ' || e.key === 'Enter') { const inButton = (e.target as Element | null)?.closest?.('.bw-stage button'); if (!inButton) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && phase === 'ready') start(); } }
  }
  const hush = (e: Event) => { e.preventDefault(); };
  const visibility = () => { previous = 0; };
  // A resize during the hit lands the wheel in place rather than breaking from stale cell positions.
  function resize() { layout(); if (phase === 'reaction' || phase === 'arrive') { if (phase === 'reaction') { dress(); stage.classList.add('is-through'); tBreak = performance.now(); } shards.length = 0; ready(); } }
  // The rim follows the finger. Letting go while it moves throws the wheel at that speed, in that direction.
  let grab: { id: number; last: number; angle: number; moved: number; x: number; y: number; trail: { at: number; angle: number }[] } | null = null;
  const bearing = (e: PointerEvent) => Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
  rigbox.addEventListener('pointerdown', (e) => {
    if (phase !== 'ready' || grab || e.button > 0 || Math.hypot(e.clientX - cx, e.clientY - cy) < d * .17) return;
    grab = { id: e.pointerId, last: bearing(e), angle: wheel.angle, moved: 0, x: e.clientX, y: e.clientY, trail: [{ at: e.timeStamp, angle: wheel.angle }] };
    if (!reduced) wheel.hold(wheel.angle);
    try { rigbox.setPointerCapture(e.pointerId); } catch { /* The pointer already left. */ }
    stage.classList.add('is-held');
  });
  rigbox.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const a = bearing(e), step = angularDelta(grab.last, a); grab.last = a; grab.angle += step; grab.moved += Math.abs(step);
    grab.trail.push({ at: e.timeStamp, angle: grab.angle }); while (grab.trail.length > 2 && e.timeStamp - grab.trail[0].at > 90) grab.trail.shift();
  });
  const letGo = (e: PointerEvent) => {
    if (!grab || e.pointerId !== grab.id) return; const g = grab, first = g.trail[0]; grab = null; stage.classList.remove('is-held');
    if (reduced) { if (e.type === 'pointerup' && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 35) start(); return; }
    const last = g.trail.at(-1)!, idle = e.timeStamp - last.at > 80, v = idle ? 0 : (last.angle - first.angle) / Math.max(.016, (last.at - first.at) / 1000);
    if (e.type === 'pointerup' && g.moved > 8 && Math.abs(v) > 170) start(v); else wheel.throwBy(Math.max(-60, Math.min(60, v)));
  };
  rigbox.addEventListener('pointerup', letGo); rigbox.addEventListener('pointercancel', letGo);
  spin.addEventListener('click', () => start()); hub.addEventListener('click', () => start()); back.addEventListener('click', () => close());
  skip.addEventListener('click', leave);
  doc.addEventListener('keydown', key, true); win.addEventListener('resize', resize); doc.addEventListener('visibilitychange', visibility);
  stage.addEventListener('wheel', hush, { passive: false }); stage.addEventListener('touchmove', hush, { passive: false });
  layout(); stage.focus({ preventScroll: true });
  const still = () => { if (closed) return; dress(); layout(); stage.classList.add('is-through'); words.forEach((w) => w.classList.add('is-on')); ready(); frame = requestAnimationFrame(tick); };
  if (reduced) void Promise.race([artReady, new Promise((done) => win.setTimeout(done, 900))]).then(still);
  else void prepareReactions(root, board).then((value) => {
    if (closed) { value.destroy(); return; }
    reactions = value; t0 = performance.now(); hit(); frame = requestAnimationFrame(tick);
  }).catch(still);
  return () => close(false);
}
