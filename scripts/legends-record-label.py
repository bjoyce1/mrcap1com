"""Cuts the round 713 MIXHOUSE label for deck B's record in Screw Time.

Usage: py -3 scripts/legends-record-label.py "<713Mixhouse Logo.png>"
The logo is used as supplied (full colour on black). Only the black outside its house shape is removed.
"""
import sys
import cv2
import numpy as np
from PIL import Image

OUT = 'public/games/spc-legends/ui/713-mixhouse-label.webp'
SIZE, WORK = 640, 1280

logo = np.array(Image.open(sys.argv[1]).convert('RGB'))
logo = cv2.copyMakeBorder(logo, 40, 40, 40, 40, cv2.BORDER_CONSTANT)
h, w = logo.shape[:2]
# Everything the shape encloses stays: close small gaps in its outline, then flood the black from outside.
solid = (logo.max(2) > 20).astype(np.uint8)
solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
flood = solid.copy()
cv2.floodFill(flood, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 2)
inside = (flood != 2).astype(np.uint8)
n, parts, stats, _ = cv2.connectedComponentsWithStats(inside)
inside = (parts == 1 + stats[1:, cv2.CC_STAT_AREA].argmax()).astype(np.uint8)
alpha = cv2.GaussianBlur(inside * 255, (0, 0), 1.6)

# The smallest circle around the shape becomes the printed area of the label.
(cx, cy), r = cv2.minEnclosingCircle(cv2.findNonZero(inside))
k = WORK / 2 * .955 / r
move = np.float32([[k, 0, WORK / 2 - cx * k], [0, k, WORK / 2 - cy * k]])
art = cv2.warpAffine(logo, move, (WORK, WORK), flags=cv2.INTER_AREA).astype(np.float32)
a = cv2.warpAffine(alpha, move, (WORK, WORK), flags=cv2.INTER_AREA).astype(np.float32)[..., None] / 255

y, x = np.mgrid[:WORK, :WORK]
d = np.hypot(x - WORK / 2 + .5, y - WORK / 2 + .5)[..., None] / (WORK / 2)
paper = np.float32([157, 78, 221]) * np.clip(1.05 - d, 0, 1) + np.float32([74, 26, 120]) * np.clip(d, 0, 1)
label = paper * (1 - a) + art * a
gold = np.exp(-((d - .978) / .013) ** 2)
label = label * (1 - gold) + np.float32([242, 192, 111]) * gold
disc = np.clip((1 - d) * WORK / 2, 0, 1) * 255
image = Image.fromarray(np.dstack([np.clip(label, 0, 255), disc]).astype(np.uint8), 'RGBA').resize((SIZE, SIZE), Image.LANCZOS)
image.save(OUT, quality=88, method=6)
