// Texas Vinyl's win spin. Presentation only: it is handed a winning tile by the hit show and never sees a board,
// an outcome or a reward. The record turns in flat disc space inside the artwork's fixed tilted projection, so the
// frame, smoke, nameplate, highlights, arm and needle never move.
import './vinyl-spin.css';
import { VINYL_ART, VINYL_GEOMETRY, VINYL_PLANE, discMatrix } from './vinyl-art';

/** One spin: a short spin-up, two clockwise turns and a coast back to upright, inside one win step. */
export const VINYL_SPIN_MS = 1450;
export const VINYL_TURNS = 2;
const NS = 'http://www.w3.org/2000/svg';
const LIGHT = '#fff6cf', DARK = '#6b3d05';
// Etched arcs that ride the disc: [radius, start degrees, sweep degrees, width, colour, opacity]. Uneven on purpose,
// so the eye can track them round the spindle. Gold grooves first, then two on the silver band.
const ARCS: readonly (readonly [number, number, number, number, string, number])[] = [
  // matte etched patches
  [232, 110, 55, 16, DARK, .38], [305, 280, 40, 18, DARK, .36], [340, 30, 30, 12, DARK, .4],
  // bright cuts
  [214, 20, 60, 5, LIGHT, .95], [268, 300, 46, 6, LIGHT, .95], [297, 180, 70, 5, LIGHT, .9], [348, 215, 50, 5, LIGHT, .9], [322, 95, 26, 6, LIGHT, .95],
  // dark cuts
  [250, 200, 90, 4, DARK, .7], [322, 250, 100, 5, DARK, .65], [283, 60, 30, 5, DARK, .7],
  // silver band
  [162, 310, 80, 5, '#34343c', .6], [176, 110, 50, 5, '#ffffff', .95],
];
// Short radial ticks, like a platter's strobe marks but in uneven groups: [inner radius, outer radius, degrees].
const TICKS: readonly (readonly [number, number, number])[] = [[328, 354, 150], [328, 354, 156], [328, 354, 162], [204, 226, 335], [204, 226, 342], [298, 332, 70]];
// Small tracked marks: [radius, degrees, size].
const MARKS: readonly (readonly [number, number, number])[] = [[230, 250, 8], [290, 35, 9], [338, 118, 7], [198, 300, 6]];
const polar = (r: number, deg: number) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];

function grooves() {
  const svg = document.createElementNS(NS, 'svg');
  const half = VINYL_PLANE / 2;
  svg.setAttribute('class', 'tv-grooves'); svg.setAttribute('viewBox', `${-half} ${-half} ${VINYL_PLANE} ${VINYL_PLANE}`);
  for (const [r, start, sweep, width, colour, opacity] of ARCS) {
    const [x0, y0] = polar(r, start), [x1, y1] = polar(r, start + sweep);
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`);
    path.setAttribute('stroke', colour); path.setAttribute('stroke-width', String(width)); path.setAttribute('stroke-opacity', String(opacity));
    svg.append(path);
  }
  for (const [inner, outer, deg] of TICKS) for (const [shift, colour, width] of [[0, DARK, 5], [1.6, LIGHT, 2.5]] as const) {
    const [x0, y0] = polar(inner, deg + shift), [x1, y1] = polar(outer, deg + shift), line = document.createElementNS(NS, 'path');
    line.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`);
    line.setAttribute('stroke', colour); line.setAttribute('stroke-width', String(width)); line.setAttribute('stroke-opacity', '.85');
    svg.append(line);
  }
  for (const [r, deg, size] of MARKS) {
    const [x, y] = polar(r, deg), dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1)); dot.setAttribute('r', String(size));
    dot.setAttribute('fill', LIGHT); dot.setAttribute('stroke', DARK); dot.setAttribute('stroke-width', '2');
    svg.append(dot);
  }
  return svg;
}

const image = (name: string, src: string) => {
  const img = document.createElement('img');
  img.className = name; img.src = src; img.alt = ''; img.decoding = 'sync'; img.draggable = false;
  return img;
};

/** Warm the three small pieces, so the first winning record has nothing to wait for. Safe to call often. */
let warmed = false;
export function preloadVinylSpin() {
  if (warmed || typeof Image === 'undefined') return;
  warmed = true;
  for (const src of [VINYL_ART.blank, VINYL_ART.logo, VINYL_ART.over]) { const img = new Image(); img.decoding = 'async'; img.src = src; }
}

export type VinylSpin = {
  /** Turn the record after `delay` ms. Returns a stop that also removes the layer; it is safe to call twice. */
  start(delay?: number): () => void;
};

/**
 * Lay the still spin pieces over a Texas Vinyl tile. Until start() they show exactly the resting artwork, so the
 * caller can wait for its images to decode with the tile's own image. Returns null where it cannot run.
 */
export function prepareVinylSpin(tile: HTMLElement): VinylSpin | null {
  const art = tile.querySelector<HTMLImageElement>(':scope > img');
  if (!art || typeof art.animate !== 'function') return null;
  const g = VINYL_GEOMETRY, layer = document.createElement('span'), stage = document.createElement('span');
  layer.className = 'tv-spin'; layer.setAttribute('aria-hidden', 'true'); stage.className = 'tv-stage';
  const blank = image('tv-blank', VINYL_ART.blank);
  blank.style.cssText = `left:${g.blank.x}px;top:${g.blank.y}px;width:${g.blank.w}px;height:${g.blank.h}px`;
  const plane = document.createElement('span'), rot = document.createElement('span'), marks = grooves();
  plane.className = 'tv-plane'; plane.style.cssText = `width:${VINYL_PLANE}px;height:${VINYL_PLANE}px;transform:${discMatrix()}`;
  rot.className = 'tv-rot';
  const logo = image('tv-logo', VINYL_ART.logo), inset = (VINYL_PLANE - g.logoBox) / 2;
  logo.style.cssText = `left:${inset}px;top:${inset}px;width:${g.logoBox}px;height:${g.logoBox}px`;
  rot.append(marks, logo); plane.append(rot);
  stage.append(blank, plane, image('tv-over', VINYL_ART.over)); layer.append(stage); tile.append(layer);
  let running: Animation[] = [], done = false;
  const stop = () => { if (done) return; done = true; running.forEach(a => a.cancel()); running = []; layer.remove(); };
  return {
    start(delay = 0) {
      if (done) return stop;
      // The tile crops its square artwork (object-fit: cover); the stage takes the same scale and offset.
      const w = art.offsetWidth, h = art.offsetHeight;
      if (!w || !h) { stop(); return stop; }
      const k = Math.max(w, h) / g.size;
      stage.style.transform = `translate(${(art.offsetLeft + (w - g.size * k) / 2).toFixed(2)}px,${(art.offsetTop + (h - g.size * k) / 2).toFixed(2)}px) scale(${k.toFixed(5)})`;
      const timing = { duration: VINYL_SPIN_MS, delay, fill: 'both' as const };
      const turn = rot.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${360 * VINYL_TURNS}deg)` }], { ...timing, easing: 'cubic-bezier(.4,0,.12,1)' });
      const etch = marks.animate([{ opacity: 0 }, { opacity: 1, offset: .16 }, { opacity: 1, offset: .66 }, { opacity: 0 }], timing);
      running = [turn, etch];
      // Upright again: the resting artwork underneath is identical, so the layer can go.
      turn.finished.then(stop, () => {});
      return stop;
    },
  };
}
