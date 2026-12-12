// Texas Vinyl artwork and the disc's projection. The pieces are cut by scripts/legends-vinyl-compose.py from the
// original tile and the South Park Coalition logo; this file only names them and holds the shared geometry.
import rest from '@/assets/legends/vinyl/vinyl-spc.webp.asset.json';
import blank from '@/assets/legends/vinyl/vinyl-label-blank.webp.asset.json';
import logo from '@/assets/legends/vinyl/vinyl-label-logo.webp.asset.json';
import over from '@/assets/legends/vinyl/vinyl-over.webp.asset.json';

/** rest: the tile everywhere it shows. blank, logo and over: the bare label, the turning logo and the still arm of a win spin. */
export const VINYL_ART = Object.freeze({ rest: rest.url, blank: blank.url, logo: logo.url, over: over.url });
/** Measured on the 1024 square artwork: spindle, vertical squash, perspective strength, logo box and bare label patch. */
export const VINYL_GEOMETRY = Object.freeze({ size: 1024, cx: 513, cy: 435, squash: .785, perspective: .00048, logoBox: 280, blank: Object.freeze({ x: 353, y: 323, w: 319, h: 238 }) });
/** Side of the flat disc plane, in disc pixels, centred on the spindle. */
export const VINYL_PLANE = 800;

/** Where a point of the flat disc (pixels from the spindle, y toward the viewer) lands on the artwork. */
export function projectDisc(u: number, v: number, g = VINYL_GEOMETRY): [number, number] {
  const w = 1 - g.perspective * v;
  return [g.cx + u / w, g.cy + g.squash * v / w];
}

/** The CSS matrix3d that lays the flat disc plane (origin at its top left) onto the artwork with the same projection. */
export function discMatrix(g = VINYL_GEOMETRY, plane = VINYL_PLANE): string {
  const half = plane / 2, k = g.perspective, m = 1 + half * k;
  const n = (value: number) => +value.toFixed(10);
  return 'matrix3d(' + [
    n(1 / m), 0, 0, 0,
    n(-g.cx * k / m), n((g.squash - g.cy * k) / m), 0, n(-k / m),
    0, 0, 1, 0,
    n((g.cx * m - half) / m), n((g.cy * m - half * g.squash) / m), 0, 1,
  ].join(',') + ')';
}
