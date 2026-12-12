"""One-time import of the approved SPC-Trio.png sprite sheet (Rapper K, PSK-13, Komodo DBX).

Splits the three equal cells exactly as supplied (no redraw) and cuts each into the four game textures with the
owner's mask paths from Trio-map.txt (native 724 px coordinates, scaled to the real cell):
  rest  = the full panel            char  = the figure path, soft edge
  plate = the plate and crown path  bg    = the panel with the figure filled from the scenery around it
Usage:  python3 scripts/legends-trio-import.py <SPC-Trio.png> <out-dir>
Needs:  pillow numpy scipy and rsvg-convert. Upload the results with lovable-assets; nothing is fetched at runtime.
"""
import subprocess
import sys
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

NATIVE = 724
TRIO = {
    "rapper-k": {
        "figure": [
            "M74 521 Q67 491 103 453 Q112 421 135 414 Q158 381 185 382 Q210 377 231 392 L251 381 Q216 341 213 272 Q192 278 197 237 Q189 202 214 186 L226 186 C246 59 328 11 421 16 C552 17 639 144 568 242 L551 281 Q566 298 534 334 L525 348 Q552 358 562 400 Q624 424 622 488 L614 521 L589 512 L535 534 L515 537 L506 556 L460 562 L284 562 L191 552 L190 526 Q114 553 74 521 Z",
            "M202 252 Q177 285 163 306 L122 388 Q86 424 74 469 L62 505 L83 508 L171 437 L257 392 L220 304 Z",
            "M521 341 Q575 400 601 420 L625 485 L558 454 L479 406 Z",
        ],
        "plate": "M0 553 L165 553 L223 572 L525 552 L548 541 L534 525 L560 528 L570 524 L585 531 L595 512 L606 525 L622 519 L631 529 L645 521 L641 549 L724 551 V724 H0Z",
    },
    "psk-13": {
        "figure": [
            "M84 510 Q65 462 126 400 Q158 350 224 342 Q197 339 205 313 Q160 259 190 246 L174 235 Q123 110 204 50 Q238 22 275 18 Q281 0 319 5 C421 -5 489 30 504 86 L522 142 Q641 158 534 192 Q548 196 544 258 Q565 282 542 288 L539 352 Q572 365 595 395 Q637 425 661 451 Q678 506 636 530 L568 549 L491 559 L452 554 L418 551 L375 527 L315 549 L240 560 L203 551 L188 535 Q113 552 84 510Z",
        ],
        "plate": "M0 548 L145 549 L224 566 L304 551 L312 539 L329 543 L341 534 L351 543 L363 525 L374 543 L391 536 L402 543 L418 537 L414 554 L490 559 L572 550 L724 550 V724 H0Z",
    },
    "komodo-dbx": {
        "figure": [
            "M58 539 Q59 477 84 458 L123 431 L154 405 L169 382 Q159 357 182 356 Q212 355 207 403 L230 384 L225 361 Q176 335 193 279 Q175 273 194 228 Q209 184 228 182 Q248 94 320 40 Q377 2 459 10 Q504 3 544 38 C701 108 738 302 495 350 Q487 402 447 400 L402 424 Q454 429 489 468 L530 529 L474 554 L402 557 L347 511 L291 553 L217 560 L121 552 Q74 559 58 539Z",
        ],
        "plate": "M0 554 L163 551 L240 561 L300 550 L289 531 L304 521 L326 533 L344 508 L365 529 L384 522 L399 532 L391 555 L498 551 L724 553 V724 H0Z",
    },
}


def mask(paths, size):
    """Rasterises the native-coordinate paths at the cell size; rsvg antialiases the edge."""
    body = "".join(f'<path d="{d}" fill="#fff"/>' for d in paths)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {NATIVE} {NATIVE}"><rect width="{NATIVE}" height="{NATIVE}"/>{body}</svg>'
    png = subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size)], input=svg.encode(), capture_output=True, check=True).stdout
    return np.asarray(Image.open(BytesIO(png)).convert("L"), dtype=np.float32) / 255


def cutout(cell, alpha):
    rgba = np.dstack([np.asarray(cell), (np.clip(alpha, 0, 1) * 255).round().astype(np.uint8)])
    return Image.fromarray(rgba, "RGBA")


def scenery(cell, figure, plate):
    """The panel with the performer removed: the figure area is filled from the scenery around it and darkened a
    little, as the existing backgrounds are, so no second head or hands sit behind the moving figure."""
    size = cell.size[0]
    rgb = np.asarray(cell, dtype=np.float32)
    hole = ndimage.binary_dilation(figure > .02, iterations=round(size * .012))
    # The plate is always drawn over this area, so its pixels are not used as a source either.
    known = ~hole & ~(plate > .5)
    frame = round(size * .03)
    inner = np.zeros_like(hole)
    inner[frame:-frame, frame:-frame] = True
    fill = rgb.copy()
    # Where a hat crosses the frame, each frame row is continued straight across from its clean ends.
    for y in range(frame):
        cols = np.flatnonzero(hole[y])
        if not cols.size:
            continue
        a, b = max(cols[0] - 1, 0), min(cols[-1] + 1, size - 1)
        t = ((cols - a) / max(b - a, 1))[:, None]
        fill[y, cols] = rgb[y, a] * (1 - t) + rgb[y, b] * t
    body = hole & inner
    weight = known.astype(np.float32)
    colour = rgb * weight[..., None]
    result = np.zeros_like(rgb)
    done = np.zeros(hole.shape, dtype=bool)
    # Normalised blurs, widest last, pull the surrounding skyline colours into the hole.
    for sigma in (size * .02, size * .05, size * .11, size * .25):
        w = ndimage.gaussian_filter(weight, sigma)
        c = np.dstack([ndimage.gaussian_filter(colour[..., i], sigma) for i in range(3)])
        ok = (w > .08) & ~done
        result[ok] = c[ok] / w[ok][:, None]
        done |= ok
    result[~done] = result[done].mean(axis=0) if done.any() else 0
    result = np.dstack([ndimage.gaussian_filter(result[..., i], size * .03) for i in range(3)]) * .62
    soft = ndimage.gaussian_filter(body.astype(np.float32), size * .008)[..., None]
    fill = fill * (1 - soft) + result * soft
    return Image.fromarray(np.clip(fill, 0, 255).round().astype(np.uint8), "RGB")


def main(sheet_path, out):
    sheet = Image.open(sheet_path).convert("RGB")
    size = sheet.height
    assert sheet.width == size * 3, "the sheet must be three equal square cells"
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for i, (artist, paths) in enumerate(TRIO.items()):
        cell = sheet.crop((i * size, 0, (i + 1) * size, size))
        figure, plate = mask(paths["figure"], size), mask([paths["plate"]], size)
        save = lambda img, name: img.save(out / f"{artist}-{name}.webp", quality=92, method=6)
        save(cell, "rest")
        save(cutout(cell, figure), "char")
        save(cutout(cell, plate), "plate")
        save(scenery(cell, figure, plate), "bg")
        print(artist, size)


if __name__ == "__main__":
    main(*sys.argv[1:3])
