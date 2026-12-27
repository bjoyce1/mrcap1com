// ═══════════════════════════════════════════════════════════════════════════════
// Mr. CAP — "Step inside the ISM" immersive intro
//
//   const intro = await mountIntro(hostElement, { onEnter, onNavigate, insert, signal });
//   intro.destroy();
//
// Everything (WebGL, audio, Lenis scroll, DOM, listeners, timers) lives inside `host`
// and is torn down by destroy() — or by aborting `signal` while it is still booting.
// ═══════════════════════════════════════════════════════════════════════════════
import '@fontsource/archivo/600.css';
import '@fontsource/archivo/800.css';
import '@fontsource/archivo/500-italic.css';
import '@fontsource/archivo/700-italic.css';
import './intro.css';

import * as THREE from 'three';
import Lenis from 'lenis';
import { createEngine } from './gl/engine.js';
import { createBooth } from './gl/booth.js';
import { createUniverse, uForAlbum } from './gl/universe.js';
import { railSample } from './gl/path.js';
import { loadImage, recordLabel } from './gl/textures.js';
import { createAudio } from './audio/engine.js';
import { createStations } from './ui/stations.js';
import { createPlayer } from './ui/player.js';
import { createModals } from './ui/modals.js';
import { createNav } from './ui/nav.js';
import { TOTAL, SCENE_SWITCH, MOMENTS, WORDS, STATIONS, YEARS, range, smooth, clamp, lerp } from './core/timeline.js';
import { TRACKS, ALBUMS, HERO_TRACK, LATEST, SINGLES, HOUSE_CHARTS, albumTracks, bySlug } from './data/catalog.js';
import { CONTACT, TIMELINE } from './data/content.js';

const SKELETON = /* html */ `
  <div class="loader" data-el="loader" role="dialog" aria-modal="true" aria-label="Mr. CAP intro">
    <div class="loader__inner">
      <img class="loader__coin" src="/intro/img/brand/cap-coin@640.webp" alt="" width="120" height="120" />
      <div class="loader__bar" data-el="loader-bar" role="progressbar" aria-label="Loading the intro" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-el="loader-fill"></span></div>
      <p class="loader__label" aria-hidden="true"><span data-el="loader-text">Pressing the vinyl</span> · <span data-el="loader-pct">0%</span></p>
      <div class="loader__gate" data-el="gate" hidden>
        <button class="btn btn--gold" data-enter="sound"><span class="i-sound" aria-hidden="true"></span>Enter with sound</button>
        <button class="btn btn--ghost" data-enter="silent">Enter in silence</button>
        <p class="loader__hint">Headphones up.</p>
      </div>
      <button class="loader__skip" data-action="enter-site">Skip the intro <span aria-hidden="true">→</span></button>
    </div>
  </div>
  <canvas id="gl" aria-hidden="true"></canvas>
  <header class="topbar">
    <a class="brand" href="#top" data-goto="0" aria-label="Mr. CAP, back to the top of the intro">
      <img src="/intro/img/brand/cap-coin@640.webp" alt="" width="36" height="36" />
      <span><b>MR. CAP</b><small>EST. HOUSTON TX</small></span>
    </a>
    <nav class="topbar__right" aria-label="Quick actions">
      <button class="link-btn" data-action="toggle-motion" aria-pressed="false">Pause motion</button>
      <button class="link-btn" data-open="crate">The Crate <em>${TRACKS.length}</em></button>
      <button class="link-btn" data-open="booking">Book Mr. CAP</button>
      <button class="btn btn--enter" data-action="enter-site">Enter site <span class="arrow" aria-hidden="true">→</span></button>
    </nav>
  </header>
  <main class="stations" data-el="stations"></main>
  <nav class="chapters" data-el="chapters" aria-label="Chapters"></nav>
  <div class="progress-rail" aria-hidden="true"><span data-el="progress-fill"></span></div>
  <aside class="player" data-el="player" aria-label="Intro music player"></aside>
  <button class="screw" data-el="screw" type="button" aria-pressed="false" aria-keyshortcuts="S">
    <span class="screw__disc" aria-hidden="true"><i></i></span>
    <span class="screw__label"><b>Chop &amp; screw</b><small>Hold it</small></span>
  </button>
  <div data-el="modals" data-lenis-prevent></div>
  <div class="toast" data-el="toast" role="status" aria-live="polite"></div>
  <div class="exit-veil" data-el="veil" aria-hidden="true"></div>
  <div class="scroll-track" data-el="track" aria-hidden="true"></div>
`;

// Page-level state (html classes, scroll restoration) is reference-counted so a stale
// instance finishing its teardown can never strip it from a live one.
let live = 0, prevRestore = 'auto';
function claimPage() {
  if (live++ === 0) {
    prevRestore = history.scrollRestoration;
    document.documentElement.classList.add('intro-active');
    history.scrollRestoration = 'manual';
  }
}
const PAGE_CLASSES = ['intro-active', 'intro-snap', 'modal-open', 'modal-crate', 'lenis', 'lenis-smooth', 'lenis-stopped', 'lenis-scrolling'];
function releasePage() {
  if (--live > 0) return;
  live = 0;
  const strip = () => { if (live === 0) document.documentElement.classList.remove(...PAGE_CLASSES); };
  strip();
  // Lenis can fire one pending class update just after destroy() — sweep again once it has
  setTimeout(strip, 150);
  setTimeout(strip, 900);
  history.scrollRestoration = prevRestore;
}

const coarse = matchMedia('(pointer: coarse)').matches;
// phones load the @640 variants of the 3D textures (generated next to the originals)
const sized = (url) => (coarse && url.startsWith('/intro/img/') ? url.replace(/(\.\w+)$/, '@640$1') : url);

export async function mountIntro(host, { onEnter, onNavigate, insert, track: report, signal: outer } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ac = new AbortController();
  const { signal } = ac;
  if (outer?.aborted) return { exit() {}, destroy() {} };
  outer?.addEventListener('abort', () => ac.abort(), { once: true });
  let destroyed = false, released = false, raf = 0, exitTimer = 0, lostTimer = 0;

  host.classList.add('cap-intro');
  host.innerHTML = SKELETON;
  claimPage();
  const release = () => { if (!released) { released = true; releasePage(); } };
  const el = (k) => host.querySelector(`[data-el="${k}"]`);
  scrollTo(0, 0);

  // Everything behind the loader stays inert until the visitor walks in.
  const behind = [...host.children].filter((n) => !n.matches('.loader, .toast'));
  behind.forEach((n) => (n.inert = true));

  // Skip works from the very first frame — even if loading stalls or fails.
  let booted = false;
  host.addEventListener('click', (e) => {
    if (!booted && e.target.closest('[data-action="enter-site"]')) { e.preventDefault(); report?.('intro_skipped', { at: 'loading', to: '/' }); onEnter?.(); }
  }, { signal });

  // ── loader ──────────────────────────────────────────────────────────────────
  const fillEl = el('loader-fill'), pctEl = el('loader-pct'), barEl = el('loader-bar');
  let pct = 0;
  const setProgress = (p) => {
    pct = Math.max(pct, p);
    fillEl.style.transform = `scaleX(${pct})`;
    pctEl.textContent = `${Math.round(pct * 100)}%`;
    barEl.setAttribute('aria-valuenow', String(Math.round(pct * 100)));
  };
  // Only the booth gates the loader; the universe streams in while the visitor is in the booth.
  const bootMgr = new THREE.LoadingManager();
  bootMgr.onProgress = (_, loaded, total) => setProgress(0.25 + 0.35 * (loaded / total));
  const bootLoader = new THREE.TextureLoader(bootMgr);
  // The world's pictures wait until the gate is up, so on a phone nothing competes with getting in the door.
  const imageLoader = new THREE.ImageLoader(), waiting = [];
  let doorOpen = false;
  const lazyLoader = {
    load(url, done, progress, fail) {
      const t = new THREE.Texture();
      const go = () => imageLoader.load(url, (img) => { t.image = img; t.needsUpdate = true; done?.(t); }, progress, fail);
      if (doorOpen) go(); else waiting.push(go);
      return t;
    },
  };
  const texCache = new Map();
  const makeTex = (loader, url) => {
    const key = sized(url);
    if (texCache.has(key)) return texCache.get(key);
    const t = loader.load(key, undefined, undefined, () => {
      if (key !== url) loader.load(url, (img) => { t.image = img.image; t.needsUpdate = true; }); // fall back to the full-size file
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    texCache.set(key, t);
    return t;
  };
  const bootTex = (url) => makeTex(bootLoader, url);
  const lazyTex = (url) => makeTex(lazyLoader, url);

  // ── boot (no WebGL, blocked fetch → straight into the site; abort → silent cleanup) ──
  let engine, audio, booth, universe, exit = () => onEnter?.();
  const checkAborted = () => { if (signal.aborted) throw new DOMException('intro aborted', 'AbortError'); };
  try {
    engine = createEngine(host.querySelector('#gl'), {
      signal,
      onContextLost: () => { cancelAnimationFrame(raf); raf = 0; lostTimer = setTimeout(() => exit('/'), 2500); },
      onContextRestored: (envs) => {
        clearTimeout(lostTimer);
        if (booth) booth.scene.environment = envs.room;
        if (universe) universe.scene.environment = envs.brand;
        if (!destroyed && !raf) raf = requestAnimationFrame(frame);
      },
    });
    audio = createAudio();
    await Promise.all([
      document.fonts.load('120px "Alfa Slab One"'),
      document.fonts.load('600 30px "Archivo"'),
      document.fonts.load('italic 700 58px "Archivo"'),
      document.fonts.load('180px "Anton"'),
    ]).catch(() => {});
    checkAborted();
    setProgress(0.1);
    const [logoImg, fontAnton] = await Promise.all([
      loadImage('/intro/img/brand/logo.webp').catch(() => null),
      fetch('/intro/fonts/anton.typeface.json').then((r) => { if (!r.ok) throw new Error(`typeface ${r.status}`); return r.json(); }),
    ]);
    checkAborted();
    setProgress(0.25);
    const label = recordLabel(logoImg);
    booth = createBooth({ envMap: engine.envs.room, assets: { portrait: bootTex('/intro/img/brand/cap-portrait.webp'), label } });
    universe = await createUniverse({ envMap: engine.envs.brand, tex: lazyTex, assets: { fontAnton, label }, renderer: engine.renderer });
    checkAborted();
    await new Promise((res) => {
      if (bootMgr.itemsTotal === 0 || bootMgr.itemsLoaded >= bootMgr.itemsTotal) return res();
      bootMgr.onLoad = res;
      setTimeout(res, 8000); // never trap anyone behind a slow image
    });
    checkAborted();
    setProgress(0.7);
    await engine.compile([booth.scene, universe.scene]).catch(() => {});
    checkAborted();
    setProgress(1);
    doorOpen = true;
    waiting.splice(0).forEach((go) => go());
  } catch (err) {
    const aborted = signal.aborted;
    if (!aborted) console.warn('[intro] could not start, continuing to the site', err);
    ac.abort();
    audio?.destroy();
    try { universe?.dispose(); engine?.dispose([booth?.scene, universe?.scene].filter(Boolean)); } catch { /* context already gone */ }
    host.innerHTML = '';
    host.classList.remove('cap-intro');
    release();
    if (!aborted) onEnter?.();
    return { exit() {}, destroy() {} };
  }
  const { camera, renderer } = engine;

  // textures upload one per frame while the visitor is in the booth (no mid-flight hitches)
  const warm = [];
  universe.scene.traverse((o) => {
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const v of Object.values(m.uniforms ?? m)) {
        const t = v?.value?.isTexture ? v.value : v?.isTexture ? v : null;
        if (t && !t.isVideoTexture && !t.isCubeTexture && !warm.includes(t)) warm.push(t);
      }
    }
  });

  // ── scroll ──────────────────────────────────────────────────────────────────
  const track = el('track');
  let vh = innerHeight, vw = innerWidth;
  // Phones: a flick settles on the nearest beat (a card, a chapter word, a year, an album) instead of
  // stopping between them. Native proximity snapping, so it rides the phone's own momentum.
  const snapOn = coarse && !reduced && !(import.meta.env.DEV && new URLSearchParams(location.search).has('sc-verify'));
  const SNAP_U = [
    ...WORDS.map((w) => w.u[1]),
    ...['caption', 'stepInside', 'who', 'latest', 'first', 'book', 'screening', 'booking', 'merch'].map((k) => (STATIONS[k][0] + STATIONS[k][1]) / 2),
    ...TIMELINE.map((_, i) => YEARS.at(i, TIMELINE.length)),
    ...ALBUMS.map((_, i) => uForAlbum(i)),
  ];
  const snaps = snapOn ? SNAP_U.map((u) => {
    const m = document.createElement('i');
    m.className = 'snap-pt';
    track.appendChild(m);
    return [u, m];
  }) : [];
  const setSnap = (on) => document.documentElement.classList.toggle('intro-snap', on && snapOn);
  const sizeTrack = () => {
    track.style.height = `${(TOTAL + 1) * vh}px`;
    for (const [u, m] of snaps) m.style.top = `${u * vh}px`;
  };
  sizeTrack();
  const lenis = new Lenis({ lerp: reduced ? 1 : 0.075, wheelMultiplier: 0.85, touchMultiplier: 1.2, smoothWheel: !reduced });
  lenis.stop();
  let currentU = 0;
  const goto = (u, opts = {}) => {
    const immediate = reduced || !!opts.immediate;
    // snapping would catch every frame of a programmatic glide, so it steps aside until the glide lands
    setSnap(false);
    lenis.scrollTo(u * vh, { duration: immediate ? 0 : Math.min(6, 1.2 + Math.abs(u - currentU) * 0.12), immediate, force: true, lock: false, onComplete: () => setSnap(entered) });
  };

  // ── UI ──────────────────────────────────────────────────────────────────────
  const toastEl = el('toast');
  let toastTimer;
  const hideToast = () => { toastEl.classList.remove('is-on'); toastTimer = setTimeout(() => { if (!toastEl.classList.contains('is-on')) toastEl.textContent = ''; }, 500); };
  const toast = (html, ms = 5200) => {
    toastEl.innerHTML = html;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, ms);
  };
  // a keyboard user tabbing into the toast's link keeps it on screen
  toastEl.addEventListener('focusin', () => clearTimeout(toastTimer), { signal });
  toastEl.addEventListener('focusout', () => { toastTimer = setTimeout(hideToast, 2500); }, { signal });

  // Motion pause (topbar) — freezes every autonomous animation; scroll still drives the camera.
  let still = reduced;
  const motionBtn = host.querySelector('[data-action="toggle-motion"]');
  const setStill = (v) => {
    still = v;
    host.classList.toggle('is-still', v);
    motionBtn.setAttribute('aria-pressed', String(v));
    motionBtn.textContent = v ? 'Resume motion' : 'Pause motion';
  };
  setStill(still);

  const catalogQueue = () => {
    const seen = new Set();
    return [...LATEST, ...SINGLES, ...HOUSE_CHARTS, ...TRACKS].filter((t) => t.audio && !seen.has(t.id) && seen.add(t.id));
  };
  // Dev-only `?sc-verify`: speak the scroll-craft harness contract (shoot.mjs). Stripped from production builds.
  const VERIFY = import.meta.env.DEV && new URLSearchParams(location.search).has('sc-verify');
  const stations = createStations(el('stations'), { verify: VERIFY });
  const player = createPlayer(el('player'), audio, { toast, defaultQueue: () => [HERO_TRACK, ...catalogQueue()] });
  const modals = createModals(el('modals'), { audio, lenis, toast, insert, signal });
  const nav = createNav(el('chapters'), { goto, fill: el('progress-fill') });

  // ── leaving the intro: a turntable power-off, a flare, then the site ──────────
  let exiting = false, exitK = 0, finished = false;
  exit = (path = '/') => {
    if (exiting) return;
    exiting = true;
    // left before the end: say which stop they were on, and where they went
    if (!finished) report?.('intro_skipped', { at: entered ? Object.keys(STATIONS).reverse().find((k) => currentU >= STATIONS[k][0]) : 'gate', to: path });
    screwHeld = false;
    modals.close(true);
    audio.recordStop(reduced ? 0.2 : 0.85);
    el('veil').classList.add('is-on');
    exitTimer = setTimeout(() => {
      if (destroyed) return;
      if (path === '/') onEnter?.(); else onNavigate?.(path);
    }, reduced ? 80 : 850);
  };

  // ── actions ─────────────────────────────────────────────────────────────────
  let soundOn = false, autoDropped = false, entered = false, userPaused = false;
  // a deliberate pause silences the booth crackle too
  audio.on((t) => {
    if (t === 'pause' && !audio.state.ended && !exiting) userPaused = true;
    if (t === 'play') userPaused = false;
  });
  booted = true;
  host.addEventListener('click', (e) => {
    // same-site links leave the intro and route inside the SPA
    const a = e.target.closest('a[href^="/"]');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); exit(a.getAttribute('href')); return; }
    const act = e.target.closest('[data-action]');
    const open = e.target.closest('[data-open]');
    const go = e.target.closest('[data-goto]');
    if (go) { e.preventDefault(); goto(Number(go.dataset.goto)); }
    if (open) {
      if (open.dataset.open === 'crate') modals.crate();
      if (open.dataset.open === 'booking') modals.booking();
    }
    if (!act) return;
    const k = act.dataset.action;
    if (k === 'enter-site') exit('/');
    if (k === 'toggle-motion') setStill(!still);
    if (k === 'play-hero') {
      soundOn = true;
      audio.play([HERO_TRACK, ...catalogQueue()]);
      autoDropped = true;
      if (currentU < MOMENTS.needleDrop[1]) goto(MOMENTS.needleDrop[1] + 0.2);
    }
    if (k === 'play-catalog') audio.play(catalogQueue());
    if (k === 'play-track') {
      const q = catalogQueue();
      const t = bySlug[act.dataset.slug];
      if (t) audio.play(q, q.findIndex((x) => x.id === t.id));
    }
    if (k === 'play-album') audio.play(albumTracks(act.dataset.album));
    if (k === 'open-crate') modals.crate(act.dataset.album);
    if (k === 'open-booking') modals.booking();
    if (k === 'open-video') modals.video(act.dataset.id);
    if (k === 'wall-prev' || k === 'wall-next') goto(uForAlbum(clamp(stations.wallIndex + (k === 'wall-next' ? 1 : -1), 0, ALBUMS.length - 1)));
  }, { signal });

  host.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-form="legacy"]');
    if (!f) return;
    e.preventDefault();
    const email = f.email.value.trim().toLowerCase();
    const status = f.querySelector('[data-form-status]');
    if (!f.email.checkValidity()) {
      f.email.setAttribute('aria-invalid', 'true');
      status.textContent = 'That email doesn’t look right. Check it and try again.';
      f.email.focus();
      return;
    }
    f.email.removeAttribute('aria-invalid');
    status.textContent = 'Adding you…';
    const ok = await modals.insert('newsletter_subscribers', { email, source: 'immersive_intro' });
    if (ok) { status.textContent = 'You’re on the Legacy List. New music hits your inbox first.'; f.reset(); }
    else location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent('Add me to the Legacy List')}&body=${encodeURIComponent(email)}`;
  }, { signal });

  // ── signature: hold to chop & screw ─────────────────────────────────────────
  // Houston slowed it down first. Holding sags the record to a syrup tempo and slows the world's
  // clock with it; letting go chops the last half-beat back in.
  const screwEl = el('screw');
  let screwHeld = false, screwAmt = 0, chopK = 0, screwShown = false, screwHinted = false, screwTipped = false;
  screwEl.inert = true;
  const holdScrew = (on) => {
    if (on === screwHeld || (on && (exiting || !screwShown))) return;
    screwHeld = on;
    screwEl.setAttribute('aria-pressed', String(on));
    host.classList.toggle('is-screwed', on);
    if (on && (!audio.state.track || audio.el.paused)) {
      soundOn = true; autoDropped = true;
      if (audio.state.track) audio.toggle(); else audio.play([HERO_TRACK, ...catalogQueue()]);
    }
    if (!on && screwAmt > 0.35 && audio.chop()) { chopK = 1; navigator.vibrate?.(12); }
  };
  screwEl.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    try { screwEl.setPointerCapture(e.pointerId); } catch { /* capture unavailable */ }
    holdScrew(true);
  }, { signal });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) screwEl.addEventListener(t, () => holdScrew(false), { signal });
  screwEl.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  const holdKey = (e) => e.key === ' ' || e.key === 'Enter';
  screwEl.addEventListener('keydown', (e) => { if (holdKey(e)) { e.preventDefault(); if (!e.repeat) holdScrew(true); } }, { signal });
  screwEl.addEventListener('keyup', (e) => { if (holdKey(e)) { e.preventDefault(); holdScrew(false); } }, { signal });
  addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== 's' || modals.isOpen) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    holdScrew(true);
  }, { signal });
  addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 's') holdScrew(false); }, { signal });
  addEventListener('blur', () => holdScrew(false), { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) holdScrew(false); }, { signal });

  // ── 3D interaction (universe only) ──────────────────────────────────────────
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2(9, 9);
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  const canHover = matchMedia('(hover: hover)').matches;
  let hovered = null, pointerMoved = false, lastPickU = -1;
  addEventListener('pointermove', (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    pointerMoved = true;
    if (e.pointerType === 'mouse') { parallax.tx = pointer.x; parallax.ty = pointer.y; }
  }, { passive: true, signal });
  const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
  const candidates = [];
  function pick() {
    if (currentU < SCENE_SWITCH || modals.isOpen) return null;
    candidates.length = 0;
    for (const c of universe.clickables) if (shown(c)) candidates.push(c);
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects(candidates, false);
    const hit = hits.find((h) => (h.object.material.uniforms?.uOpacity?.value ?? 1) > 0.4);
    return hit ? hit.object : null;
  }
  host.querySelector('#gl').addEventListener('click', () => {
    const o = pick();
    if (!o) return;
    const d = o.userData;
    if (d.album) { if (d.album.streamOnly) modals.crate(d.album.slug); else audio.play(albumTracks(d.album.slug)); toast(`Now spinning <b>${d.album.title}</b>`, 2600); }
    else if (d.track) {
      if (d.track.audio) { const q = catalogQueue(); audio.play(q, q.findIndex((x) => x.id === d.track.id)); }
      else window.open(d.track.spotify || d.track.apple, '_blank', 'noopener');
    } else if (d.video) modals.video(d.video);
    else if (d.onClick) d.onClick();
    else if (d.href?.startsWith('/')) exit(d.href);
    else if (d.href) window.open(d.href, '_blank', 'noopener');
  }, { signal });

  // ── first draws ─────────────────────────────────────────────────────────────
  // A mesh's first draw uploads its geometry and links its program, which used to land as a stutter
  // mid-flight. The booth is drawn once now, behind the loader; the universe goes one piece per frame
  // (see step) while the visitor is still reading the gate.
  engine.render(booth.scene, 0, false);
  const cold = universe.scene.children.filter((c) => !c.isLight);
  const everyPart = [...cold];
  function warmPart(part) {
    const was = everyPart.map((p) => p.visible), inner = [];
    for (const p of everyPart) p.visible = p === part;
    part.traverse((o) => { if (o !== part) { inner.push([o, o.visible, o.frustumCulled]); o.visible = true; } o.frustumCulled = false; });
    engine.warm(universe.scene);
    part.frustumCulled = true;
    for (const [o, v, f] of inner) { o.visible = v; o.frustumCulled = f; }
    everyPart.forEach((p, i) => (p.visible = was[i]));
  }
  // The same goes for the words: the browser's first paint of a panel (its type, glass and gradients)
  // stalls it for a tenth of a second. Each one is painted once behind the loader, two frames apiece,
  // starting with the ones that used to stall the most.
  const unpainted = ['.screw', '.toast', '.chapters', '[data-station="outro"]', '.station:not(.station--hero, [data-station="outro"])']
    .flatMap((s) => [...host.querySelectorAll(s)]);
  let priming = null, primeFor = 0;
  function primePanel() {
    if (primeFor-- > 0 && !entered) return;
    priming?.classList.remove('is-priming');
    priming = entered ? null : unpainted.shift();
    if (entered) unpainted.length = 0;
    priming?.classList.add('is-priming');
    primeFor = 1;
  }

  // ── sound gate ──────────────────────────────────────────────────────────────
  el('loader-text').textContent = 'Ready';
  el('gate').hidden = false;
  el('gate').querySelector('[data-enter="sound"]').focus({ preventScroll: true });
  el('loader').addEventListener('click', (e) => {
    const b = e.target.closest('[data-enter]');
    if (!b) return;
    soundOn = b.dataset.enter === 'sound';
    if (soundOn) audio.unlock();
    enter();
  }, { signal });
  function enter() {
    if (entered) return;
    entered = true;
    report?.('intro_entered', { sound: soundOn });
    el('loader').classList.add('is-done');
    el('loader').inert = true;
    behind.forEach((n) => (n.inert = false));
    const h1 = host.querySelector('.hero__title');
    if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    lenis.start();
    setSnap(true);
    const h = location.hash.slice(1);
    const w = WORDS.find((x) => x.id === h);
    if (w) goto(w.u[0] + 0.05, { immediate: true });
    else if (STATIONS[h]) goto(STATIONS[h][0] + 0.4, { immediate: true });
  }
  if (import.meta.env.DEV && (VERIFY || new URLSearchParams(location.search).has('skip'))) queueMicrotask(enter);
  let verifyState = null;
  if (VERIFY) {
    // flow markers so the harness samples each stretch of the flight; the canvas is the world, so it is never hidden
    const marks = [[0, 1.1], [STATIONS.caption[1], SCENE_SWITCH], [SCENE_SWITCH, WORDS[0].u[0]], ...WORDS.map((w) => [w.u[0], w.u[3]]),
      ...Object.entries(STATIONS).filter(([k]) => k !== 'hero').map(([, [a, b]]) => [a, Math.min(b, TOTAL)])];
    const layMarks = () => {
      track.querySelectorAll('[data-sc-act]').forEach((n) => n.remove());
      for (const [a, b] of marks) {
        const m = document.createElement('div');
        m.dataset.scAct = 'flow';
        m.style.cssText = `position:absolute;left:0;width:1px;top:${a * vh}px;height:${(b - a) * vh}px`;
        track.appendChild(m);
      }
    };
    layMarks();
    addEventListener('resize', layMarks, { signal });
    const glEl = host.querySelector('#gl');
    glEl.setAttribute('data-sc-world', '');
    // settle(): the harness waits until every "clip" has arrived at its target
    window.ScrollCraft = { instances: [{ clips: [{ ready: true, el: { seeking: false }, get cur() { return currentU * 0.2; }, get target() { return clamp(lenis.targetScroll / vh, 0, TOTAL) * 0.2; } }] }] };
    verifyState = () => {
      const p = camera.position;
      glEl.setAttribute('data-sc-verify-state', `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}|${camera.fov.toFixed(1)}|${film.uFlash.value.toFixed(2)}|${screwAmt.toFixed(2)}`);
      // the close is an authored hold: the record is landed and ENTER SITE waits
      glEl.setAttribute('data-sc-verify-hold', String(currentU > STATIONS.outro[0] + 0.8));
    };
    document.documentElement.classList.add('sc-ready');
  }

  // ── resize ──────────────────────────────────────────────────────────────────
  addEventListener('resize', () => {
    const widthChanged = innerWidth !== vw;
    const bigHeight = Math.abs(innerHeight - vh) / vh > 0.2;
    if (!widthChanged && !bigHeight) return;
    const u = currentU;
    vw = innerWidth; vh = innerHeight;
    sizeTrack();
    booth.buildRail(innerWidth / innerHeight);
    universe.buildRail(innerWidth / innerHeight);
    lenis.resize();
    goto(u, { immediate: true });
  }, { signal });

  // ── the loop ────────────────────────────────────────────────────────────────
  const sample = railSample(), ahead = railSample();
  const film = engine.film.uniforms;
  const canvas = host.querySelector('#gl');
  const right = new THREE.Vector3(), upv = new THREE.Vector3(), tmp = new THREE.Vector3();
  let lastT = performance.now(), lastFov = 0, crackle = -1, clock = 0, bank = 0, lastU = 0;
  let sheetK = 0, lift = 0, lastLift = 0, opening = false;

  /** Point the camera for one world at scroll position u. */
  function aim(world, u, time, levels) {
    const inBooth = world === booth;
    world.rail.sample(u, sample);
    let calm = 1;
    if (inBooth) calm = 1 - range(u, 1.6, 2.4);
    else for (const w of WORDS) calm = Math.min(calm, clamp(Math.abs(u - w.u[2]) / 0.4));
    if (reduced) calm = 0;
    camera.position.copy(sample.p);
    camera.up.copy(sample.up);
    camera.lookAt(sample.t);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    upv.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const amp = inBooth ? 0.35 : 0.9;
    camera.position
      .addScaledVector(right, (parallax.x * amp + Math.sin(time * 0.31) * 0.08) * calm)
      .addScaledVector(upv, (parallax.y * amp * 0.6 + Math.cos(time * 0.27) * 0.06) * calm);
    camera.lookAt(sample.t);
    // dolly-zoom as we thread each word + a tick on every kick
    let kick = 0;
    if (!reduced) {
      for (const w of WORDS) kick += Math.sin(Math.PI * range(u, w.u[1], w.u[2] + 0.1)) * 10;
      kick += levels.kick * 0.8;
    }
    const fov = sample.fov + kick + (reduced ? 0 : screwAmt * 4);
    if (Math.abs(fov - lastFov) > 0.01) { camera.fov = lastFov = fov; camera.updateProjectionMatrix(); }
    return calm;
  }

  function step(now) {
    const realDt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    // the world's clock stops when motion is paused; scroll still moves the camera
    // chopped & screwed: the hold sags in like a tape slowing, and lets go quicker
    screwAmt += ((screwHeld ? 1 : 0) - screwAmt) * Math.min(1, realDt * (screwHeld ? 2.4 : 6));
    if (!screwHeld && screwAmt < 0.01) screwAmt = 0;
    chopK *= Math.exp(-realDt * 9);
    const dt = still ? 0 : realDt * (1 - 0.62 * screwAmt);
    clock += dt;
    const time = clock;
    lenis.raf(now);
    currentU = clamp(lenis.animatedScroll / vh, 0, TOTAL);
    const u = currentU;
    const levels = audio.sample(now / 1000);
    audio.screw(screwAmt);

    if (soundOn && !autoDropped && u >= MOMENTS.needleDrop[1] - 0.05 && u < SCENE_SWITCH) {
      autoDropped = true;
      if (!audio.state.track) audio.play([HERO_TRACK, ...catalogQueue()]);
    }
    const wantCrackle = soundOn && entered && !exiting && !userPaused && u < SCENE_SWITCH && !levels.playing ? 0.55 : 0;
    if (wantCrackle !== crackle) { crackle = wantCrackle; audio.setCrackle(crackle); }

    // word crossings: a rising whoosh on approach, a sub boom as you punch through
    if (soundOn && entered && !exiting && u > lastU) {
      for (const w of WORDS) {
        if (lastU < w.u[1] - 0.16 && u >= w.u[1] - 0.16) audio.whoosh(0.8);
        if (lastU < w.u[2] && u >= w.u[2]) { audio.boom(); navigator.vibrate?.(16); }
      }
      if (lastU < MOMENTS.portal[0] && u >= MOMENTS.portal[0]) audio.whoosh(0.9); // the groove opens
    }
    lastU = u;

    // ── camera
    const inBooth = u < SCENE_SWITCH;
    const active = entered && !modals.isOpen;
    parallax.x += (parallax.tx - parallax.x) * 0.04;
    parallax.y += (parallax.ty - parallax.y) * 0.04;
    // the groove opens: the tunnel is drawn first, from its own camera, and shows through the opening
    const open = inBooth ? range(u, ...MOMENTS.portal) : 0;
    if (open > 0 && (active || exiting)) {
      aim(universe, u, time, levels);
      universe.update(u, time, dt, levels, camera, still);
      engine.openPortal(universe.scene, reduced ? smooth(open) : Math.pow(open, 2.2), reduced);
    } else engine.openPortal(null, 0);
    const calm = aim(inBooth ? booth : universe, u, time, levels);
    // bank into the turns (universe only)
    if (!inBooth && !reduced) {
      universe.rail.sample(Math.min(u + 0.2, TOTAL), ahead);
      const swing = tmp.copy(ahead.t).sub(sample.t).dot(right);
      let wordNear = 0;
      for (const w of WORDS) wordNear = Math.max(wordNear, 1 - clamp(Math.abs(u - w.u[1]) / 0.9));
      bank += (clamp(-swing * 0.012, -0.06, 0.06) * calm * (1 - wordNear) - bank) * Math.min(1, realDt * 3);
    } else bank *= 0.9;
    if (Math.abs(bank) > 1e-4) camera.rotateZ(bank);
    // phones: while a card sheet is up, the world rises into the space above it instead of hiding behind it
    const liftTo = vw < vh * 0.9 ? sheetK * (vh < 650 ? 0.21 : 0.17) : 0;
    lift += (liftTo - lift) * Math.min(1, realDt * 5);
    if (Math.abs(lift - lastLift) > 2e-4) {
      lastLift = lift;
      if (lift > 2e-3) camera.setViewOffset(vw, vh, 0, vh * lift, vw, vh); else camera.clearViewOffset();
    }

    // ── worlds
    let frontAlbum, speed = 0;
    if (inBooth) booth.update(u, time, dt, levels);
    else ({ frontAlbum, speed } = universe.update(u, time, dt, levels, camera, still));
    const dive = range(u, ...MOMENTS.dive);
    const inside = inBooth ? open * open : 1; // the light follows the portal, so the switch itself never shows
    engine.bloom.strength = lerp(0.5 + dive * 0.2 + levels.bass * 0.25, 0.8 + levels.bass * 0.35 + levels.kick * 0.25, inside);
    // photos/covers top out ~0.84 linear → only emissive light (rings, nodes, beams) blooms
    engine.bloom.threshold = lerp(0.82, 0.9, inside);

    // ── the lens
    if (exiting) exitK = Math.min(1, exitK + realDt / 0.85);
    film.uTime.value = time;
    film.uFlash.value = exitK * exitK * 0.9;
    film.uSpeed.value = reduced ? 0 : inBooth ? range(u, 3.0, SCENE_SWITCH) * 0.6 : clamp((speed - 0.35) / 0.65);
    film.uPunch.value = reduced ? 0 : Math.max(levels.kick, chopK);
    film.uScrew.value = screwAmt;
    film.uWobble.value = reduced ? 0 : 1;

    if (active || exiting) engine.render(inBooth ? booth.scene : universe.scene, realDt, active && !still);

    // ── overlays
    // chop & screw arrives with the needle and is taught during the silent ride down the arm, before any
    // words need the screen. The close stands still: it steps aside once ENTER SITE has landed.
    const showScrew = entered && !exiting && u >= MOMENTS.needleDrop[1] - 0.05 && u < STATIONS.outro[0] + 0.3;
    const quiet = u < STATIONS.stepInside[0];
    if (showScrew !== screwShown) {
      screwShown = showScrew;
      screwEl.classList.toggle('is-on', showScrew);
      screwEl.inert = !showScrew;
      if (!showScrew) holdScrew(false);
      // phones show the disc alone; its label rides out beside it the first time it appears
      if (showScrew && !screwTipped && quiet) {
        screwTipped = true;
        screwEl.classList.add('is-hint');
        if (canHover) toast('Hold <b>Chop &amp; screw</b> (or the S key) to slow the whole record down.', 5200);
      }
    }
    if (screwTipped && !quiet && !screwHinted) {
      screwHinted = true;
      screwEl.classList.remove('is-hint');
      if (canHover) hideToast();
    }
    // phones: the opening is the name, the face and two buttons; the player slides in once there is music or a needle down
    const wantOpening = u < MOMENTS.needleLift[0] && !levels.playing;
    if (wantOpening !== opening) { opening = wantOpening; host.classList.toggle('is-opening', opening); }
    if (entered && !finished && u > STATIONS.outro[0] + 0.3) { finished = true; report?.('intro_finished', { sound: soundOn }); }
    if (!inBooth && canHover && (pointerMoved || Math.abs(u - lastPickU) > 0.002)) {
      pointerMoved = false;
      lastPickU = u;
      const o = pick();
      if (o !== hovered) {
        if (hovered) hovered.userData.hovered = false;
        hovered = o;
        if (o) o.userData.hovered = true;
        host.style.cursor = o ? 'pointer' : '';
      }
    }

    if (priming || unpainted.length) primePanel();
    // first draws, then one waiting texture per frame, while we're still in the booth
    if (cold.length) warmPart(cold.shift());
    else if (inBooth && warm.length) {
      const i = warm.findIndex((t) => t.image);
      if (i >= 0) renderer.initTexture(warm.splice(i, 1)[0]);
    }

    sheetK = stations.update(u, { frontAlbum });
    nav.update(u, TOTAL);
    player.tick(levels);
    verifyState?.();
  }
  // `?intro&hud`: a small on-device readout, so a real phone can report how the intro runs on it
  const hud = new URLSearchParams(location.search).has('hud') ? document.createElement('output') : null;
  let hudFrames = 0, hudSince = performance.now(), hudWorst = 0, hudLast = performance.now();
  if (hud) {
    hud.style.cssText = 'position:fixed;left:10px;top:62px;z-index:99;padding:6px 9px;border-radius:10px;background:rgba(0,0,0,.72);color:#f3d58a;font:600 11px/1.45 ui-monospace,monospace;white-space:pre;pointer-events:none';
    host.appendChild(hud);
  }
  function frame(now) {
    if (destroyed) return;
    step(now);
    if (hud) {
      hudFrames++;
      hudWorst = Math.max(hudWorst, now - hudLast);
      hudLast = now;
      if (now - hudSince > 1000) {
        const fps = Math.round((hudFrames * 1000) / (now - hudSince));
        hud.textContent = `${fps} fps · worst ${Math.round(hudWorst)}ms\ntier ${engine.tier} · dpr ${renderer.getPixelRatio().toFixed(2)}\n${innerWidth}×${innerHeight} · u ${currentU.toFixed(1)}`;
        hudFrames = 0; hudWorst = 0; hudSince = now;
      }
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  if (import.meta.env.DEV) {
    // QA hooks: render frames by hand (works while the tab is hidden) and ship them to /__snap
    window.__intro = {
      goto, audio, lenis, engine, get u() { return currentU; },
      async shot(u) { goto(u, { immediate: true }); for (let i = 0; i < 40; i++) step(performance.now() + i * 16); return currentU.toFixed(2); },
      async snap(u, name = `u${u}`) {
        await this.shot(u); step(performance.now());
        const c = document.createElement('canvas');
        c.width = 960; c.height = Math.round(960 * canvas.clientHeight / canvas.clientWidth);
        c.getContext('2d').drawImage(renderer.domElement, 0, 0, c.width, c.height);
        await fetch(`/__snap?name=${encodeURIComponent(name)}`, { method: 'POST', body: c.toDataURL('image/jpeg', 0.84).split(',')[1] });
        return name;
      },
    };
  }

  return {
    exit: (path) => exit(path),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      clearTimeout(exitTimer);
      clearTimeout(lostTimer);
      clearTimeout(toastTimer);
      ac.abort();
      lenis.destroy();
      audio.destroy();
      universe.dispose();
      engine.dispose([booth.scene, universe.scene]);
      texCache.clear();
      host.innerHTML = '';
      host.classList.remove('cap-intro', 'is-still', 'is-opening');
      host.style.cursor = '';
      release();
      if (import.meta.env.DEV) { delete window.__intro; delete window.ScrollCraft; document.documentElement.classList.remove('sc-ready'); }
    },
  };
}
