import { useEffect, useRef, useState } from "react";
import { editionDataUrl } from "./edition";
import { foil, H, RAD, W, type FoilState } from "./foil";
import { EDITION_SIZE, backUrl, frontUrl, two } from "./model";

interface Props { index: number; name: string; serial: number }

/**
 * The supplied slab viewer: drag to rotate, tap or press Flip to turn it over, foil that follows
 * the pointer. The pointer maths and easing are the reference implementation's, kept in refs so
 * React never re-renders during a drag.
 */
const CardViewer = ({ index, name, serial }: Props) => {
  const mount = useRef<HTMLDivElement>(null);
  const slab = useRef<HTMLDivElement>(null);
  const films = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)];
  const flipRef = useRef<() => void>(() => {});
  const resetRef = useRef<(i: number) => void>(() => {});
  const [showingBack, setShowingBack] = useState(false);

  useEffect(() => {
    const el = mount.current, body = slab.current;
    const ctxs = films.map((f) => f.current?.getContext("2d") ?? null);
    if (!el || !body) return;
    const c: FoilState = { i: 0, angle: 0, tilt: 0, glow: 0.14, px: 0, py: 0 };
    let drag: { id: number; x: number; y: number; start: number } | null = null;
    let rot = 0, tilt = 0, frame = 0, back = false;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = media.matches;

    const queue = () => { if (!frame) frame = requestAnimationFrame(render); };
    function render() {
      frame = 0;
      const factor = reduced ? 1 : drag ? 0.5 : 0.18;
      c.angle += (rot - c.angle) * factor; c.tilt += (tilt - c.tilt) * factor;
      const d = Math.abs(rot - c.angle) + Math.abs(tilt - c.tilt);
      c.glow = reduced ? 0 : Math.min(0.94, 0.095 + Math.abs(c.px) * 0.3 + d * 0.054 + (drag ? 0.32 : 0));
      if (d < 0.08) { c.angle = rot; c.tilt = tilt; } else queue();
      body!.style.transform = `rotateX(${c.tilt}deg) rotateY(${c.angle}deg)`;
      if (ctxs[0]) foil(ctxs[0], c, 0);
      if (ctxs[1]) foil(ctxs[1], c, 1);
      const nowBack = Math.cos(c.angle * RAD) <= 0;
      if (nowBack !== back) { back = nowBack; setShowingBack(nowBack); }
    }
    const flip = () => { rot = 180 * (Math.round(rot / 180) + 1); tilt = c.px = c.py = 0; queue(); };
    const settle = () => { drag = null; rot = 180 * Math.round(rot / 180); tilt = c.px = c.py = 0; queue(); };
    flipRef.current = flip;
    resetRef.current = (i) => { drag = null; rot = tilt = c.tilt = c.angle = c.px = c.py = 0; c.i = i; queue(); };

    const down = (e: PointerEvent) => {
      if (drag || e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: c.angle }; rot = c.angle; queue();
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      if (drag) {
        if (e.pointerId !== drag.id) return;
        rot = drag.start + 230 * (e.clientX - drag.x) / r.width;
        tilt = Math.max(-40, Math.min(40, 120 * (drag.y - e.clientY) / r.height));
      } else if (!reduced && e.pointerType !== "touch") {
        c.px = 2 * (e.clientX - r.left) / r.width - 1; c.py = 2 * (e.clientY - r.top) / r.height - 1;
        rot = 180 * Math.round(rot / 180) + c.px * 10; tilt = -c.py * 9;
      }
      queue();
    };
    const leave = () => { if (!drag) settle(); };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const tap = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6;
      settle(); if (tap) flip();
    };
    const lost = () => { if (drag) settle(); };
    const motion = () => { reduced = media.matches; queue(); };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", settle);
    el.addEventListener("lostpointercapture", lost);
    media.addEventListener("change", motion);
    queue();
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", settle);
      el.removeEventListener("lostpointercapture", lost);
      media.removeEventListener("change", motion);
    };
    // the viewer is wired once; card changes go through resetRef below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a new card or copy always opens on its front, as in the reference
  useEffect(() => { resetRef.current(index); }, [index, serial]);

  // the artwork itself carries 01/87; later copies get the vector plate over the same spot, both sides
  const plate = serial === 1 ? null : editionDataUrl(serial);
  const label = `${name}, edition ${two(serial)} of ${EDITION_SIZE}`;

  return (
    <div className="s01-stage">
      <div ref={mount} className="s01-mount" role="group" aria-label={`Interactive trading card: ${label}, ${showingBack ? "back" : "front"} showing`} data-side={showingBack ? "back" : "front"} data-testid="s01-card">
        <div ref={slab} className="s01-slab">
          <div className="s01-side">
            <img src={frontUrl(index)} alt={`${name} Series 01 card front in its case`} draggable={false} data-testid="s01-front" />
            {plate && <img className="s01-num" src={plate} alt="" draggable={false} data-testid="s01-num-front" />}
            <canvas ref={films[0]} width={W} height={H} aria-hidden="true" />
          </div>
          <div className="s01-side s01-back">
            <img src={backUrl(index)} alt={`${name} Series 01 card back in its case`} draggable={false} data-testid="s01-back" />
            {plate && <img className="s01-num" src={plate} alt="" draggable={false} data-testid="s01-num-back" />}
            <canvas ref={films[1]} width={W} height={H} aria-hidden="true" />
          </div>
          <div className="s01-edge s01-left" />
          <div className="s01-edge s01-right" />
        </div>
      </div>
      <div className="s01-controls">
        <button type="button" className="s01-flip" onClick={() => flipRef.current()} aria-label={showingBack ? "Flip card to front" : "Flip card to back"}>
          <span aria-hidden="true">↻</span> Flip card
        </button>
        <span className="s01-hint">Drag to rotate · tap the card to flip</span>
      </div>
      <p className="sr-only" role="status">{showingBack ? "Back of card showing" : "Front of card showing"}</p>
    </div>
  );
};

export default CardViewer;
