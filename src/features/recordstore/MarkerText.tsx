import { useEffect, useRef } from "react";
import { marker, markerWidth } from "./shop/marker";

/** A few words in the shop's own handwriting. The real text stays in the page for readers and search. */
export function MarkerText({ text, size, color = "#1d1522", className }: { text: string; size: number; color?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = Math.ceil(markerWidth(text, size) + size * 0.3), h = Math.ceil(size * 1.5);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const k = Math.min(3, window.devicePixelRatio || 1);
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext("2d");
    if (!g) return;
    g.scale(k, k);
    marker(g, text, size * 0.15, size * 1.22, size, { color, weight: 0.14 });
  }, [text, size, color, w, h]);
  return (
    <span className={className}>
      <canvas ref={ref} aria-hidden style={{ width: w, height: h, maxWidth: "100%", display: "block" }} />
      <span className="sr-only">{text}</span>
    </span>
  );
}
