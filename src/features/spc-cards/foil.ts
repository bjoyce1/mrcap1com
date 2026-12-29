// Holographic foil from the supplied preview, unchanged apart from types.
export const W = 500;
export const H = 806;
export const RAD = Math.PI / 180;
const SPECTRUM = ["#fa5286", "#ffae32", "#fff573", "#58ffca", "#57bcff", "#9263ff", "#f98ade", "#ff7088"];

export interface FoilState { i: number; angle: number; tilt: number; glow: number; px: number; py: number }

/** Paints one face (k = 0 front, 1 back) for the card's current angle, tilt and pointer position. */
export function foil(ctx: CanvasRenderingContext2D, c: FoilState, k: 0 | 1) {
  ctx.clearRect(0, 0, W, H);
  if (c.glow < 0.002) return;
  const a = (c.angle - 180 * Math.round(c.angle / 180)) * RAD, u = Math.sin(a), v = Math.sin(c.tilt * RAD);
  const power = c.glow, t = 235 + u * 530 + v * 300 + c.px * 72, y = 390 + v * 820 + c.py * 98;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const rainbow = ctx.createLinearGradient(t - 310, y - 105, t + 310, y + 105);
  for (let i = 0; i <= 21; i++) rainbow.addColorStop(i / 21, SPECTRUM[i % 7]);
  ctx.fillStyle = rainbow; ctx.globalAlpha = 0.58 * power;
  ctx.fillRect(65, 70, 67, 64);
  ctx.globalAlpha = 0.11 * power; ctx.fillRect(47, 66, 405, 85);
  ctx.save(); ctx.beginPath(); ctx.rect(46, 192, 409, 567); ctx.clip();
  ctx.globalAlpha = power * (k ? 0.025 : 0.067); ctx.fillRect(46, 192, 409, 567);
  ctx.globalAlpha = 0.36 * power;
  let seed = 298 + c.i * 10;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const facets = k ? 34 : 112;
  for (let n = 0; n < facets; n++) {
    const xx = n % 2 ? 453 : 47, yy = k ? 196 + rnd() * 125 : 192 + rnd() * 566, sign = n % 2 ? -1 : 1;
    const length = 7 + rnd() * 40, offset = rnd() * 46 + 3;
    const flash = Math.pow(0.5 + 0.5 * Math.cos((yy + t * 1.5 + xx + v * 240) * 0.038 + rnd() * 6), 4);
    ctx.globalAlpha = power * (0.04 + flash * 0.51); ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + sign * length, yy - offset); ctx.lineTo(xx + sign * rnd() * 14, yy + 14); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = power * 0.61;
  for (let i = 0; i < 480; i++) {
    const xx = 48 + 404 * rnd(), yy = 194 + 560 * rnd(), d = xx + 0.48 * (yy - 400) - t, sz = 1.4 * rnd();
    if (Math.abs(d) < 90 && (!k || yy < 358 || yy > 646)) ctx.fillRect(xx, yy, sz, sz);
  }
  ctx.restore();
  const bar = ctx.createLinearGradient(t - 125, 315, t + 125, 440);
  for (const [p, z] of [[0, 0], [0.23, 0.05], [0.4, 0.16], [0.49, 0.29], [0.51, 0.41], [0.56, 0.17], [0.75, 0.05], [1, 0]]) bar.addColorStop(p, `rgba(245,251,255,${z})`);
  ctx.fillStyle = bar; ctx.globalAlpha = power * (k ? 0.55 : 0.79); ctx.fillRect(0, 0, W, H);
  const shine = ctx.createRadialGradient(t, y, 0, t, y, 275); shine.addColorStop(0, "#fffce33b"); shine.addColorStop(1, "#ffffff00"); ctx.fillStyle = shine; ctx.globalAlpha = power; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = power * 0.88; ctx.strokeStyle = rainbow; ctx.lineWidth = 4; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(9, 9, W - 18, H - 18, 31); else ctx.rect(9, 9, W - 18, H - 18); ctx.stroke();
  ctx.restore();
}
