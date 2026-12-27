import * as THREE from "three";
import { fmtDuration } from "@/components/music/catalog";
import { marker } from "./marker";
import { priceLabel, type Sleeve } from "../stock";

/** Everything printed or written in the shop, drawn on canvases. */
const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
};

export function toTexture(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const speckle = (g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${Math.random() > 0.5 ? "255,240,210" : "40,20,10"},${Math.random() * a})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
};

/**
 * Crate divider: worn card with a year or a section in marker. The back carries the
 * shop's name upside down, so it reads the right way once the card is flipped over.
 */
export function dividerTexture(label: string, back = false): THREE.Texture {
  const [c, g] = canvas(512, 576);
  const bg = g.createLinearGradient(0, 0, 0, 576);
  bg.addColorStop(0, "#f0dfb6");
  bg.addColorStop(1, "#d9bf8a");
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 576);
  speckle(g, 512, 576, 900, 0.1);
  g.strokeStyle = "rgba(90,50,20,.35)";
  g.lineWidth = 8;
  g.strokeRect(2, 2, 508, 572);
  if (back) {
    // plum board with a gold line, quiet enough to leave the record above it alone
    const b = g.createLinearGradient(0, 0, 0, 576);
    b.addColorStop(0, "#2c1640");
    b.addColorStop(1, "#1a0c28");
    g.fillStyle = b;
    g.fillRect(0, 0, 512, 576);
    speckle(g, 512, 576, 1400, 0.09);
    g.translate(512, 576);
    g.rotate(Math.PI);
    g.strokeStyle = g.fillStyle = "#c9973f";
    g.lineWidth = 3;
    g.strokeRect(30, 30, 452, 516);
    g.lineWidth = 1.5;
    g.strokeRect(39, 39, 434, 498);
    g.textAlign = "center";
    g.font = "400 116px Anton, Impact, sans-serif";
    g.fillText("MR. CAP'S", 256, 268);
    g.fillRect(96, 300, 320, 3);
    g.font = "400 50px Anton, Impact, sans-serif";
    g.fillText("RECORD SHOP", 256, 372);
    speckle(g, 512, 576, 500, 0.12);
    return toTexture(c);
  }
  // violet header like the tab on the paper card, so the two read as one system
  const v = g.createLinearGradient(0, 0, 0, 104);
  v.addColorStop(0, "#7431bd");
  v.addColorStop(1, "#4d1a88");
  g.fillStyle = v;
  g.fillRect(0, 0, 512, 104);
  speckle(g, 512, 104, 400, 0.1);
  g.fillStyle = "#e0ab3c";
  g.fillRect(0, 104, 512, 9);
  marker(g, label, 256, 77, 58, { align: "center", max: 440, weight: 0.15, color: "#fbf0d3" });
  g.fillStyle = "rgba(58,30,78,.78)";
  g.textAlign = "center";
  g.font = "400 92px Anton, Impact, sans-serif";
  g.fillText("MR. CAP'S", 256, 300);
  g.font = "400 40px Anton, Impact, sans-serif";
  g.fillText("RECORD SHOP", 256, 362);
  g.fillRect(146, 320, 220, 2);
  g.font = `400 23px "Space Mono", monospace`;
  g.fillText("Houston, Texas", 256, 424);
  return toTexture(c);
}

/** Two colors pulled from the cover, so the back of the sleeve belongs to the front. */
function inks(img: CanvasImageSource | null): { bg: string; deep: string; ink: string } {
  if (!img) return { bg: "#2a1a38", deep: "#150b1e", ink: "#ecd9b0" };
  const [c, g] = canvas(16, 16);
  g.drawImage(img, 0, 0, 16, 16);
  const d = g.getImageData(0, 0, 16, 16).data;
  let r = 0, gr = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const w = 0.15 + (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255;
    r += d[i] * w;
    gr += d[i + 1] * w;
    b += d[i + 2] * w;
    n += w;
  }
  const hsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(r / n / 255, gr / n / 255, b / n / 255).getHSL(hsl);
  const at = (l: number, s = Math.min(0.5, hsl.s)) => `hsl(${(hsl.h * 360).toFixed(0)} ${(s * 100).toFixed(0)}% ${(l * 100).toFixed(0)}%)`;
  return { bg: at(0.2), deep: at(0.085), ink: at(0.92, Math.min(0.5, hsl.s)) };
}

const wrap = (g: CanvasRenderingContext2D, text: string, max: number) => {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > max && line) {
      out.push(line);
      line = w;
    } else line = t;
  }
  return line ? [...out, line] : out;
};

const put = (s: Sleeve) => (s.label ? `Released on ${s.label}` : "");

/** Back of the sleeve: title, who, the track list, the price in marker. All of it from the catalog. */
export function backTexture(s: Sleeve, img: CanvasImageSource | null, scale = 1): THREE.Texture {
  const S = 1024, M = 72;
  const [c, g] = canvas(S * scale, S * scale);
  g.scale(scale, scale);
  const k = inks(img);
  const bg = g.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, k.bg);
  bg.addColorStop(1, k.deep);
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
  if (img && !s.cover?.includes("/recordstore/sleeves/")) { // a house sleeve has nothing on the front but its sticker
    g.globalAlpha = 0.2;
    g.drawImage(img, S * 0.3, S * 0.2, S * 0.95, S * 0.95);
    g.globalAlpha = 1;
    const v = g.createLinearGradient(0, 0, S, 0);
    v.addColorStop(0.3, k.bg);
    v.addColorStop(0.8, "transparent");
    g.fillStyle = v;
    g.fillRect(0, 0, S, S);
  }
  g.fillStyle = k.ink;
  let size = 104;
  let lines: string[];
  do {
    g.font = `400 ${size}px Anton, Impact, sans-serif`;
    lines = wrap(g, s.title.toUpperCase(), S - M * 2 - 150);
    size -= 6;
  } while (lines.length > 2 && size > 50);
  let y = M + size * 0.92;
  for (const l of lines) {
    g.fillText(l, M, y);
    y += size * 1.12;
  }
  g.font = "600 30px Archivo, sans-serif";
  g.globalAlpha = 0.85;
  g.fillText([s.credit, s.year].filter(Boolean).join("  /  "), M, y - size * 0.32);
  g.globalAlpha = 1;
  y += 22;
  g.fillRect(M, y - size * 0.1, S - M * 2, 3);
  y += 40;

  if (s.playable.length || (s.kind === "album" && s.tracks.length)) {
    const credits = s.kind === "single" ? [s.note?.replace(/\.$/, ""), put(s), s.track?.credits?.trim()].filter(Boolean).join(". ") : "";
    const two = s.tracks.length > 12, rows = two ? Math.ceil(s.tracks.length / 2) : s.tracks.length;
    const room = S - M - 70 - y, lh = Math.min(58, room / rows), fs = Math.min(32, lh * 0.62), colW = two ? (S - M * 2 - 40) / 2 : S - M * 2;
    s.tracks.forEach((t, i) => {
      const x = M + (two && i >= rows ? colW + 40 : 0), yy = y + (i % rows) * lh + fs;
      g.font = `400 ${fs}px "Space Mono", monospace`;
      g.globalAlpha = 0.6;
      g.fillText(String(t.track_number ?? i + 1).padStart(2, "0"), x, yy);
      const d = fmtDuration(t.duration);
      if (d) g.fillText(d, x + colW - g.measureText(d).width, yy);
      g.globalAlpha = 1;
      g.font = `600 ${fs}px Archivo, sans-serif`;
      let name = t.title;
      const max = colW - fs * 4.6;
      while (g.measureText(name).width > max && name.length > 4) name = `${name.slice(0, -2).trimEnd()}\u2026`;
      g.fillText(name, x + fs * 1.7, yy);
    });
    if (credits) {
      g.font = "500 27px Archivo, sans-serif";
      g.globalAlpha = 0.82;
      wrap(g, credits.replace(/\s*\n+\s*/g, ". "), S - M * 2 - 40).slice(0, 9).forEach((l, i) => g.fillText(l, M, y + 120 + i * 40));
      g.globalAlpha = 1;
    }
  } else {
    g.font = "600 38px Archivo, sans-serif";
    const say = s.kind === "single" ? ["Single", "Not streaming on the site yet", put(s)] : [`${s.album?.track_count ?? ""} tracks`.trim(), "Streaming soon"];
    say.forEach((l, i) => {
      g.globalAlpha = i ? 0.7 : 1;
      g.fillText(l, M, y + 40 + i * 54);
    });
    g.globalAlpha = 1;
  }
  g.font = `400 24px "Space Mono", monospace`;
  g.globalAlpha = 0.6;
  g.fillText(`mrcap1.com${s.href}`, M, S - M + 14);
  g.globalAlpha = 1;
  const price = priceLabel(s.priceCents);
  if (price) {
    g.save();
    g.translate(S - 130, 128);
    g.rotate(0.12);
    g.fillStyle = "#f2c53d";
    g.beginPath();
    g.arc(0, 0, 82, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(120,60,0,.35)";
    g.lineWidth = 4;
    g.stroke();
    marker(g, price, 0, 22, 46, { align: "center", max: 136, weight: 0.17 });
    g.restore();
  }
  speckle(g, S, S, 500, 0.05);
  return toTexture(c);
}

/** Grooves in polar form: u runs around the record, v from the label out to the edge. */
export function grooveTextures(): { color: THREE.Texture; rough: THREE.Texture } {
  const H = 512;
  const [c, g] = canvas(4, H);
  const [r, q] = canvas(4, H);
  const gaps = [0.17, 0.33, 0.5, 0.66, 0.83];
  for (let y = 0; y < H; y++) {
    const v = y / H, gap = gaps.some((a) => Math.abs(v - a) < 0.006) || v < 0.03 || v > 0.985;
    const n = gap ? 30 : 13 + Math.random() * 12;
    g.fillStyle = `rgb(${n},${n},${n + 2})`;
    g.fillRect(0, y, 4, 1);
    const k = gap ? 70 : 96 + Math.random() * 46;
    q.fillStyle = `rgb(${k},${k},${k})`;
    q.fillRect(0, y, 4, 1);
  }
  const rough = toTexture(r, false);
  const color = toTexture(c);
  return { color, rough };
}

/** Meter face for the amp. */
export function meterTexture(): THREE.Texture {
  const [c, g] = canvas(256, 200);
  const bg = g.createRadialGradient(128, 190, 20, 128, 140, 190);
  bg.addColorStop(0, "#fff0bf");
  bg.addColorStop(0.6, "#f0b64a");
  bg.addColorStop(1, "#8a4f12");
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 200);
  g.lineWidth = 5;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (1.22 + 0.056 * i);
    g.strokeStyle = i > 7 ? "#a01818" : "#2a1606";
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 128, 196 + Math.sin(a) * 128);
    g.lineTo(128 + Math.cos(a) * (i % 5 ? 144 : 152), 196 + Math.sin(a) * (i % 5 ? 144 : 152));
    g.stroke();
  }
  g.fillStyle = "#2a1606";
  g.font = "700 26px Archivo, sans-serif";
  g.textAlign = "center";
  g.fillText("VU", 128, 128);
  return toTexture(c);
}

/** Cassette face: paper label with the song written on it, window cut in the middle. */
export function tapeTexture(title: string): THREE.Texture {
  const [c, g] = canvas(640, 402);
  g.fillStyle = "#26222b";
  g.fillRect(0, 0, 640, 402);
  g.fillStyle = "#ece2cb";
  g.beginPath();
  g.roundRect(36, 30, 568, 262, 14);
  g.fill();
  g.fillStyle = "#6e30c9";
  g.fillRect(36, 176, 568, 40);
  g.fillStyle = "#d9a441";
  g.fillRect(36, 216, 568, 40);
  g.strokeStyle = "rgba(60,40,80,.35)";
  g.lineWidth = 2;
  for (const y of [84, 122]) {
    g.beginPath();
    g.moveTo(66, y);
    g.lineTo(574, y);
    g.stroke();
  }
  marker(g, title || "Mr. CAP", 70, 118, 56, { max: 500, weight: 0.13 });
  g.fillStyle = "#17131b";
  g.beginPath();
  g.roundRect(170, 164, 300, 84, 42);
  g.fill();
  g.fillStyle = "#1b171f";
  g.beginPath();
  g.moveTo(130, 402);
  g.lineTo(160, 318);
  g.lineTo(480, 318);
  g.lineTo(510, 402);
  g.fill();
  g.fillStyle = "#0d0b10";
  for (const x of [40, 600, 200, 440]) {
    g.beginPath();
    g.arc(x === 40 ? 28 : x === 600 ? 612 : x, x < 100 || x > 500 ? 376 : 364, 8, 0, 7);
    g.fill();
  }
  return toTexture(c);
}

/** Small wall card for the CD shelf. */
export function tagTexture(text: string, bg = "#f2c53d"): THREE.Texture {
  const [c, g] = canvas(512, 160);
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 160);
  speckle(g, 512, 160, 200, 0.08);
  marker(g, text, 256, 118, 82, { align: "center", max: 460, weight: 0.14 });
  return toTexture(c);
}

/** Inside of the CD booklet: the real track list, or an honest note. */
export function bookletTexture(s: Sleeve): THREE.Texture {
  const [c, g] = canvas(720, 640);
  g.fillStyle = "#efe6d2";
  g.fillRect(0, 0, 720, 640);
  speckle(g, 720, 640, 400, 0.05);
  g.fillStyle = "#1d1522";
  g.font = "400 58px Anton, Impact, sans-serif";
  let title = s.title.toUpperCase();
  while (g.measureText(title).width > 624 && title.length > 4) title = title.slice(0, -1);
  g.fillText(title, 48, 96);
  g.font = "600 24px Archivo, sans-serif";
  g.fillStyle = "#6e30c9";
  g.fillText([s.credit, s.year].filter(Boolean).join("  /  "), 48, 134);
  g.fillStyle = "#1d1522";
  g.fillRect(48, 154, 624, 3);
  if (!s.tracks.length) {
    g.font = "600 32px Archivo, sans-serif";
    g.fillText(`${s.album?.track_count ?? ""} tracks`.trim(), 48, 214);
    g.fillText("Streaming soon", 48, 258);
  }
  const lh = Math.min(42, 420 / Math.max(1, s.tracks.length));
  s.tracks.forEach((t, i) => {
    g.font = `400 ${lh * 0.56}px "Space Mono", monospace`;
    g.globalAlpha = 0.6;
    g.fillText(String(t.track_number ?? i + 1).padStart(2, "0"), 48, 200 + i * lh);
    g.globalAlpha = 1;
    g.font = `600 ${lh * 0.62}px Archivo, sans-serif`;
    g.fillText(t.title, 104, 200 + i * lh);
  });
  return toTexture(c);
}

/** Soft round sprite for dust, bulbs and the needle's shadow. */
export function dotTexture(): THREE.Texture {
  const [c, g] = canvas(64, 64);
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.4, "rgba(255,255,255,.35)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return toTexture(c);
}

/** Streaks of street light on the shop window. */
export function glassTexture(): THREE.Texture {
  const [c, g] = canvas(256, 256);
  const r = g.createLinearGradient(0, 0, 256, 200);
  r.addColorStop(0, "rgba(190,150,255,.5)");
  r.addColorStop(0.28, "rgba(190,150,255,.08)");
  r.addColorStop(0.42, "rgba(255,220,180,.34)");
  r.addColorStop(0.5, "rgba(255,220,180,.05)");
  r.addColorStop(0.62, "rgba(190,150,255,.2)");
  r.addColorStop(1, "rgba(120,90,200,.12)");
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  return toTexture(c);
}

/** Shrink wrap: long soft creases, as a normal map. */
export function wrapTexture(): THREE.Texture {
  const N = 256, [c, g] = canvas(N, N), h = new Float32Array(N * N);
  const lines = Array.from({ length: 26 }, () => ({ x: Math.random() * N, y: Math.random() * N, a: (Math.random() - 0.5) * 1.1 + (Math.random() > 0.5 ? 0 : Math.PI / 2), w: 2 + Math.random() * 6, l: 30 + Math.random() * 110, k: 0.3 + Math.random() * 0.8 }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = Math.sin(x * 0.021 + Math.sin(y * 0.017) * 2) * 0.5;
    for (const q of lines) {
      const dx = x - q.x, dy = y - q.y, along = dx * Math.cos(q.a) + dy * Math.sin(q.a), off = -dx * Math.sin(q.a) + dy * Math.cos(q.a);
      v += q.k * Math.exp(-(off * off) / (q.w * q.w)) * Math.exp(-(along * along) / (q.l * q.l));
    }
    h[y * N + x] = v;
  }
  const d = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = (a: number, b: number) => h[((b + N) % N) * N + ((a + N) % N)];
    const nx = (at(x - 1, y) - at(x + 1, y)) * 2.2, ny = (at(x, y - 1) - at(x, y + 1)) * 2.2, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    d.data[i] = (nx / l) * 127 + 128;
    d.data[i + 1] = (ny / l) * 127 + 128;
    d.data[i + 2] = (1 / l) * 127 + 128;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return toTexture(c, false);
}

/** The ribbed black strip down the hinge side of a CD case. */
export function hingeTexture(): THREE.Texture {
  const [c, g] = canvas(16, 512);
  g.fillStyle = "#17141b";
  g.fillRect(0, 0, 16, 512);
  for (let y = 26; y < 486; y += 8) {
    g.fillStyle = "#3b3643";
    g.fillRect(3, y, 10, 2);
    g.fillStyle = "#09070b";
    g.fillRect(3, y + 2, 10, 2);
  }
  return toTexture(c);
}

/** What shows when nothing is on the platter. */
export function slipmatTexture(): THREE.Texture {
  const [c, g] = canvas(512, 512);
  g.fillStyle = "#1b1025";
  g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 2600, 0.1);
  g.translate(256, 256);
  g.strokeStyle = g.fillStyle = "#c9973f";
  g.lineWidth = 4;
  for (const r of [236, 92]) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.font = "400 76px Anton, Impact, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const words = "MR. CAP'S RECORD SHOP";
  for (const [i, ch] of [...words].entries()) {
    g.save();
    g.rotate((i - (words.length - 1) / 2) * ((Math.PI * 2) / (words.length + 1.5)));
    g.fillText(ch, 0, -164);
    g.restore();
  }
  return toTexture(c);
}

/** Printed side of the CD: brushed silver, the title and who made it. */
export function cdTexture(s: Sleeve): THREE.Texture {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = "#c9c6cf";
  g.fillRect(0, 0, 1024, 1024);
  g.translate(512, 512);
  g.fillStyle = "#3a1d63";
  g.beginPath();
  g.arc(0, 0, 492, Math.PI * 0.06, Math.PI * 0.94);
  g.fill();
  g.fillStyle = "#17101d";
  g.textAlign = "center";
  let size = 104;
  const t = s.title.toUpperCase();
  do g.font = `400 ${(size -= 4)}px Anton, Impact, sans-serif`; while (g.measureText(t).width > 660 && size > 40);
  g.fillText(t, 0, -218);
  g.fillStyle = "#f2c53d";
  g.font = "400 78px Anton, Impact, sans-serif";
  g.fillText(s.credit.toUpperCase(), 0, 306);
  g.font = `400 34px "Space Mono", monospace`;
  g.fillStyle = "#e9dcf5";
  g.fillText([s.year, s.tracks.length ? `${s.tracks.length} tracks` : ""].filter(Boolean).join("  /  "), 0, 366);
  return toTexture(c);
}

/** Green tube digits. */
export function windowTexture(text: string): THREE.Texture {
  const [c, g] = canvas(512, 132);
  g.fillStyle = "#04140f";
  g.fillRect(0, 0, 512, 132);
  g.font = `700 92px "Space Mono", monospace`;
  g.textAlign = "right";
  g.fillStyle = "rgba(80,255,190,.09)";
  g.fillText("888888888", 494, 98, 480);
  g.shadowColor = "#3bffb0";
  g.shadowBlur = 16;
  g.fillStyle = "#7dffcb";
  g.fillText(text, 494, 98, 480);
  g.shadowBlur = 0;
  g.fillStyle = "rgba(0,0,0,.28)";
  for (let y = 0; y < 132; y += 4) g.fillRect(0, y, 512, 1.4);
  return toTexture(c);
}

/** Soft dark that gathers where the records meet the floor of the crate. */
export function footTexture(): THREE.Texture {
  const [c, g] = canvas(64, 128);
  const s = g.createLinearGradient(0, 0, 0, 128);
  s.addColorStop(0, "rgba(6,2,8,.94)");
  s.addColorStop(0.42, "rgba(6,2,8,.8)");
  s.addColorStop(0.62, "rgba(6,2,8,.36)");
  s.addColorStop(1, "rgba(6,2,8,0)");
  g.fillStyle = s;
  g.fillRect(0, 0, 64, 128);
  return toTexture(c);
}
