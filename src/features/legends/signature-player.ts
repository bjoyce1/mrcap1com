import { layersFor, type Layers } from './layers';
import { SIGNATURES, signatureRenderer, type Textures } from './signatures';

export const TILE_GESTURE_MS = 1380;
export const HERO_GESTURE_MS = 2150;
export type PortraitLayer = keyof Textures;

export async function decodePortrait(layers: Layers): Promise<Textures> {
  const result = {} as Textures;
  await Promise.all((['rest','bg','char','plate'] as const).map(async key => {
    const image = new Image();
    image.src = layers[key];
    await image.decode();
    result[key] = image;
  }));
  return result;
}

// Each run owns its canvas and clock. Cancelling an earlier request also prevents
// a late image decode from painting into a subsequent spotlight or spin.
export function playSignature(host: HTMLElement, id: string, options: {
  delay?: number; duration?: number; images?: Textures; tile?: boolean;
} = {}) {
  let frame = 0, stopped = false;
  let canvas: HTMLCanvasElement | undefined, relief: HTMLElement | undefined;
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    canvas?.remove();relief?.remove();
    if (!host.querySelector('.lg-signature')) host.classList.remove('with-signature');
  };
  const layers = layersFor(id);
  const disabled = () => !host.isConnected || !!host.closest('.reduce-motion, [hidden]') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!layers || !SIGNATURES[id] || disabled()) return stop;
  const start = (images: Textures) => {
    if (stopped || disabled()) return;
    const renderer = signatureRenderer(id, images, options.tile ? 256 : 512);
    canvas = renderer.canvas;
    canvas.className = 'lg-signature';
    canvas.setAttribute('aria-hidden','true');
    relief=renderer.relief;host.append(canvas,relief);
    host.classList.add('with-signature');
    const begin = performance.now() + (options.delay ?? 0);
    const run = (now: number) => {
      if (stopped || disabled()) { stop(); return; }
      const phase = (now - begin) / (options.duration ?? HERO_GESTURE_MS);
      if (phase >= 1) {
        renderer.render(1);
        // Hold the last frame until HitShow removes the entire overlay.
        return;
      }
      if (phase > 0) renderer.render(phase);
      frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
  };
  if (options.images) {
    try { start(options.images); } catch { stop(); }
  } else {
    void decodePortrait(layers).then(start).catch(stop);
  }
  return stop;
}
