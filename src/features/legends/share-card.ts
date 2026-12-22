// The picture a player can post after a win: the real board, the Legends that hit and the XP, drawn in the browser.
import { symbolUrl } from "./motion";
import logo from "./assets/spc-legends-logo.png.asset.json";

export type ShareWin = { board: string[][]; hitCells: readonly string[]; xp: number; title: string };
export const SHARE_URL = "https://mrcap1.com/legends";
export const CARD = Object.freeze({ width: 1080, height: 1350 });
export const shareText = (win: Pick<ShareWin, "xp" | "title">) => `${win.title}: ${win.xp.toLocaleString("en-US")} XP on SPC Legends: Spin the Mix. Your turn.`;

const load = (src: string) => new Promise<HTMLImageElement | null>((resolve) => {
  const image = new Image(); image.onload = () => resolve(image); image.onerror = () => resolve(null); image.src = src;
});
/** The largest size that keeps `text` inside `width`. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number, max: number, family: string) {
  let size = max; ctx.font = `400 ${size}px ${family}`;
  const wide = ctx.measureText(text).width; if (wide > width) { size = Math.floor((size * width) / wide); ctx.font = `400 ${size}px ${family}`; }
  return size;
}

export async function drawShareCard(win: ShareWin): Promise<Blob | null> {
  const { width: W, height: H } = CARD, canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d"); if (!ctx) return null;
  const ids = [...new Set(win.board.flat())];
  const [sky, mark, ...tiles] = await Promise.all([load("/games/spc-legends/wheel/spc-night.webp"), load(logo.url), ...ids.map((id) => load(symbolUrl(id)))]);
  await document.fonts?.load("400 80px 'Russo One'").catch(() => undefined);
  const art = new Map(ids.map((id, i) => [id, tiles[i]])), display = "'Russo One', Impact, sans-serif";
  ctx.fillStyle = "#170629"; ctx.fillRect(0, 0, W, H);
  if (sky) { const k = Math.max(W / sky.width, H / sky.height), w = sky.width * k, h = sky.height * k; ctx.drawImage(sky, (W - w) / 2, (H - h) / 2, w, h); }
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgba(18,5,34,.2)"); shade.addColorStop(0.42, "rgba(18,5,34,.55)"); shade.addColorStop(1, "rgba(10,3,20,.94)");
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
  if (mark) { const w = 620, h = (w * mark.height) / mark.width; ctx.drawImage(mark, (W - w) / 2, 28, w, h); }

  // The board: every tile as it landed, the winning ones bright and edged in gold.
  const x0 = 54, y0 = 420, gap = 10, size = (W - x0 * 2 - gap * 5) / 6, hits = new Set(win.hitCells);
  ctx.fillStyle = "rgba(8,3,18,.82)"; ctx.beginPath(); ctx.roundRect(x0 - 18, y0 - 18, W - (x0 - 18) * 2, size * 3 + gap * 2 + 36, 24); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = "#e9b84c"; ctx.stroke();
  win.board.forEach((col, x) => col.forEach((id, y) => {
    const left = x0 + x * (size + gap), top = y0 + y * (size + gap), image = art.get(id), hit = hits.has(`${x}:${y}`);
    ctx.save(); ctx.beginPath(); ctx.roundRect(left, top, size, size, 12); ctx.clip();
    ctx.globalAlpha = hit ? 1 : 0.34; if (image) ctx.drawImage(image, left, top, size, size); ctx.restore();
    if (hit) { ctx.beginPath(); ctx.roundRect(left, top, size, size, 12); ctx.lineWidth = 6; ctx.strokeStyle = "#ffd76a"; ctx.stroke(); }
  }));

  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  const base = y0 + size * 3 + gap * 2;
  ctx.fillStyle = "#fff4d4"; fit(ctx, win.title, W - 140, 58, display); ctx.fillText(win.title, W / 2, base + 104);
  const amount = `+${win.xp.toLocaleString("en-US")} XP`, px = fit(ctx, amount, W - 140, 156, display), gold = ctx.createLinearGradient(0, base + 260 - px * 0.75, 0, base + 260);
  gold.addColorStop(0, "#fff6cf"); gold.addColorStop(0.5, "#ffd76a"); gold.addColorStop(1, "#c98b22");
  ctx.fillStyle = gold; ctx.fillText(amount, W / 2, base + 260);
  ctx.fillStyle = "#ffffff"; fit(ctx, "mrcap1.com/legends", W - 200, 46, display); ctx.fillText("mrcap1.com/legends", W / 2, H - 92);
  ctx.fillStyle = "#d8c6ea"; ctx.font = "500 25px Inter, system-ui, sans-serif"; ctx.fillText("Free to start. Virtual XP only, no cash prizes.", W / 2, H - 48);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}

/** Runs the share sheet: preview, then share, save or copy the link. Returns its opener and a cleanup. */
export function mountShare(root: HTMLElement) {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>(`[data-lg="${id}"]`)!;
  const sheet = $("share-sheet"), preview = $<HTMLImageElement>("share-img"), go = $<HTMLButtonElement>("share-go"), save = $<HTMLAnchorElement>("share-save"), copy = $<HTMLButtonElement>("share-copy"), note = $("share-note");
  let file: File | null = null, url = "", win: ShareWin | null = null, opener: HTMLElement | null = null, turn = 0;
  const drop = () => { if (url) URL.revokeObjectURL(url); url = ""; file = null; preview.removeAttribute("src"); };
  const canShare = () => { try { return !!file && !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
  const close = () => { if (sheet.hidden) return; turn++; sheet.hidden = true; drop(); opener?.focus?.({ preventScroll: true }); };
  async function open(next: ShareWin) {
    const mine = ++turn; drop(); win = next; opener = document.activeElement as HTMLElement | null;
    sheet.hidden = false; sheet.classList.add("is-loading"); go.hidden = true; save.hidden = true; note.textContent = "Drawing your win…"; copy.focus({ preventScroll: true });
    const blob = await drawShareCard(next).catch(() => null);
    if (mine !== turn) return;
    sheet.classList.remove("is-loading");
    if (!blob) { note.textContent = "The picture could not be drawn. You can still copy the link."; return; }
    file = new File([blob], "spc-legends-win.jpg", { type: "image/jpeg" }); url = URL.createObjectURL(blob);
    preview.src = url; preview.alt = shareText(next); save.href = url; save.hidden = false; go.hidden = !canShare(); note.textContent = "";
    if (!go.hidden) go.focus({ preventScroll: true });
  }
  const onGo = () => { if (file && win) void navigator.share({ files: [file], text: shareText(win), url: SHARE_URL }).catch(() => { /* closed by the player */ }); };
  const onCopy = async () => {
    try { await navigator.clipboard.writeText(SHARE_URL); note.textContent = "Link copied."; }
    catch { note.textContent = SHARE_URL; }
  };
  const onClose = (e: Event) => { if ((e.target as HTMLElement).closest('[data-lg="share-close"]')) close(); };
  const onKey = (e: KeyboardEvent) => {
    if (sheet.hidden) return;
    if (e.key === "Escape") { close(); return; }
    if (e.key !== "Tab") return;
    const stops = [...sheet.querySelectorAll<HTMLElement>("button,a[href]")].filter((n) => !n.hidden), i = stops.indexOf(document.activeElement as HTMLElement);
    e.preventDefault(); stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
  };
  go.addEventListener("click", onGo); copy.addEventListener("click", onCopy); sheet.addEventListener("click", onClose); document.addEventListener("keydown", onKey);
  return { open: (w: ShareWin) => void open(w), isOpen: () => !sheet.hidden, close, destroy() { turn++; drop(); go.removeEventListener("click", onGo); copy.removeEventListener("click", onCopy); sheet.removeEventListener("click", onClose); document.removeEventListener("keydown", onKey); } };
}
