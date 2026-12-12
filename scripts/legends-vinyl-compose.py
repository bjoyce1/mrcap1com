#!/usr/bin/env python3
"""Texas Vinyl: put the South Park Coalition logo on the record's silver label and cut the pieces its win spin needs.

Reads the original 1024 square tile and the SPC logo, never redraws the frame, smoke, nameplate, rings or tonearm.
Writes to an output folder (default /tmp/vinyl/out):
  vinyl-spc.webp         the resting tile, logo upright, used everywhere the symbol shows
  vinyl-label-blank.webp the bare silver label, shown under the turning logo during a win
  vinyl-label-logo.webp  the logo alone in flat disc space, the part that turns
  vinyl-over.webp        spindle and the original arm and cartridge, kept still on top
  vinyl-geometry.json    the disc projection shared with src/features/legends/vinyl-art.ts
Usage: python3 scripts/legends-vinyl-compose.py <original vinyl.webp> [out dir]
"""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import map_coordinates, gaussian_filter1d, binary_dilation

SRC = sys.argv[1] if len(sys.argv) > 1 else 'public/games/spc-legends/symbols/vinyl.webp'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/vinyl/out'
LOGO = 'public/games/spc-legends/ui/spc-logo.webp'
# Disc projection measured on the artwork: spindle, vertical squash and perspective strength (image pixels).
CX, CY, C, K = 513.0, 435.0, 0.785, 0.00048
LABEL_R = 143.0      # bare silver inside the existing gold ring
LOGO_R = 137.0       # the logo's farthest ink from the spindle
SPRITE = 640         # logo sprite size; it spans LOGO_BOX disc pixels
LOGO_BOX = 2 * 140.0
SS = 2               # supersampling

def to_disc(x, y):
    Y = y - CY
    den = C + K * Y
    return (x - CX) * C / den, Y / den

base = Image.open(SRC).convert('RGB')
W = base.size[0]
big = np.asarray(base.resize((W * SS, W * SS), Image.LANCZOS)).astype(np.float32)
ys, xs = np.mgrid[0:W * SS, 0:W * SS].astype(np.float32)
u, v = to_disc((xs + .5) / SS, (ys + .5) / SS)
r = np.hypot(u, v)
theta = np.arctan2(v, u)

# Polished silver: each angle keeps the colour of the clean silver just inside the gold ring, so the studio
# highlights of the original run straight through the label.
BINS = 1440
ang = (np.arange(BINS) + .5) / BINS * 2 * math.pi - math.pi
orig = np.asarray(base).astype(np.float32)
profile = np.zeros((BINS, 3), np.float32)
samples = []
for rr in np.arange(131.0, 140.5, 1.0):
    du, dv = rr * np.cos(ang), rr * np.sin(ang)
    w = 1 - K * dv
    px, py = CX + du / w, CY + C * dv / w
    samples.append(np.stack([map_coordinates(orig[..., ch], [py, px], order=1) for ch in range(3)], -1))
profile = np.median(np.stack(samples), 0)
profile = gaussian_filter1d(profile, 5, axis=0, mode='wrap')
idx = ((theta + math.pi) / (2 * math.pi) * BINS).astype(np.int32) % BINS
silver = profile[idx]
# Lightly brushed rings and a touch more depth toward the spindle keep it metal, not flat grey.
rings = 1 + .028 * np.sin(r / 3.1) + .02 * np.sin(r / 11.0 + 1.3)
silver = np.clip(silver * (rings * (.9 + .1 * np.clip(r / LABEL_R, 0, 1)))[..., None], 0, 255)
label_a = np.clip((LABEL_R - r) / 1.5 + .5, 0, 1)[..., None]
blank = big * (1 - label_a) + silver * label_a
# Thin gold rim around the label.
rim = np.clip(1 - np.abs(r - (LABEL_R + .5)) / 1.6, 0, 1)[..., None]
gold = np.stack([255 - 70 * (np.sin(theta * 2 + .6) * .5 + .5), 214 - 90 * (np.sin(theta * 2 + .6) * .5 + .5), 120 - 90 * (np.sin(theta * 2 + .6) * .5 + .5)], -1)
blank = blank * (1 - rim) + gold * rim

# Logo sprite in flat disc space, with a fine dark edge so the white ribbons read against bright silver.
logo = Image.open(LOGO).convert('RGBA')
la = np.asarray(logo)[..., 3] > 40
yy, xx = np.nonzero(la)
lcx, lcy = (xx.min() + xx.max()) / 2, (yy.min() + yy.max()) / 2
far = np.hypot(xx - lcx, yy - lcy).max()
scale = (LOGO_R / (LOGO_BOX / 2)) * (SPRITE / 2) / far
size = (round(logo.size[0] * scale), round(logo.size[1] * scale))
small = logo.resize(size, Image.LANCZOS)
sprite = Image.new('RGBA', (SPRITE, SPRITE), (0, 0, 0, 0))
ox, oy = round(SPRITE / 2 - lcx * scale), round(SPRITE / 2 - lcy * scale)
edge_src = Image.new('L', (SPRITE, SPRITE), 0)
edge_src.paste(small.split()[3], (ox, oy))
edge = Image.fromarray((binary_dilation(np.asarray(edge_src) > 60, iterations=5) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))
dark = Image.new('RGBA', (SPRITE, SPRITE), (22, 10, 8, 0))
dark.putalpha(edge.point(lambda p: int(p * .82)))
sprite = Image.alpha_composite(sprite, dark)
layer = Image.new('RGBA', (SPRITE, SPRITE), (0, 0, 0, 0))
layer.paste(small, (ox, oy))
sprite = Image.alpha_composite(sprite, layer)

# Bake the upright logo through the same projection the game turns it in.
sp = np.asarray(sprite).astype(np.float32)
sx = u / LOGO_BOX * SPRITE + SPRITE / 2 - .5
sy = v / LOGO_BOX * SPRITE + SPRITE / 2 - .5
warped = np.stack([map_coordinates(sp[..., ch], [sy, sx], order=1, mode='constant', cval=0) for ch in range(4)], -1)
wa = warped[..., 3:4] / 255
rest = blank * (1 - wa) + warped[..., :3] * wa

# Small gold spindle with a fixed highlight.
SP_R = 6.5
sa = np.clip((SP_R - r) / .8 + .5, 0, 1)[..., None]
shade = np.clip(1 - np.hypot(u + 1.8, v + 2.2) / (SP_R * 1.5), 0, 1)[..., None]
spindle = np.array([150, 96, 22], np.float32) * (1 - shade) + np.array([255, 240, 190], np.float32) * shade
ring = np.clip(1 - np.abs(r - SP_R) / 1.1, 0, 1)[..., None]
spindle = spindle * (1 - ring * .7) + np.array([70, 38, 6], np.float32) * ring * .7
rest = rest * (1 - sa) + spindle * sa

def down(arr):
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).resize((W, W), Image.LANCZOS)

rest_img = down(rest)
rest_img.save(f'{OUT}/vinyl-spc.webp', quality=92, method=6)

# Bare label patch for under the turning logo.
pad = 4
bx0, bx1 = int(CX - LABEL_R * 1.09 - pad), int(CX + LABEL_R * 1.09 + pad)
by0, by1 = int(CY - C * LABEL_R / (1 + K * LABEL_R) - pad - 2), int(CY + C * LABEL_R / (1 - K * LABEL_R) + pad + 2)
patch_a = np.clip((LABEL_R + 3 - r) / 1.5 + .5, 0, 1)
blank_img = down(blank).convert('RGBA')
blank_img.putalpha(Image.fromarray((patch_a * 255).astype(np.uint8)).resize((W, W), Image.LANCZOS))
blank_img.crop((bx0, by0, bx1, by1)).save(f'{OUT}/vinyl-label-blank.webp', quality=92, method=6)
sprite.save(f'{OUT}/vinyl-label-logo.webp', quality=92, method=6)

# Still top layer: the spindle plus the original arm, headshell and cartridge, so nothing turning ever crosses them.
ARM = [(780,150),(940,150),(940,330),(835,330),(832,440),(822,480),(800,520),(765,555),(740,562),(712,572),(705,650),(660,655),(650,690),(600,705),(552,690),(548,585),(690,512),(745,498),(775,470),(785,430),(783,250),(770,200)]
mask = Image.new('L', (W * SS, W * SS), 0)
ImageDraw.Draw(mask).polygon([(x * SS, y * SS) for x, y in ARM], fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(2 * SS)).resize((W, W), Image.LANCZOS)
over_a = np.maximum(np.asarray(mask).astype(np.float32) / 255, np.asarray(Image.fromarray((sa[..., 0] * 255).astype(np.uint8)).resize((W, W), Image.LANCZOS)).astype(np.float32) / 255)
over = rest_img.convert('RGBA')
over.putalpha(Image.fromarray((over_a * 255).astype(np.uint8)))
over.save(f'{OUT}/vinyl-over.webp', quality=92, method=6)

json.dump({'size': W, 'cx': CX, 'cy': CY, 'squash': C, 'perspective': K, 'logoBox': LOGO_BOX,
           'blank': {'x': bx0, 'y': by0, 'w': bx1 - bx0, 'h': by1 - by0}}, open(f'{OUT}/vinyl-geometry.json', 'w'), indent=1)
print('ok', size, (bx0, by0, bx1, by1))
