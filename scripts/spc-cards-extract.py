"""Unpack the 24 owner-supplied Series 01 card faces from the store preview file.

Usage: python3 scripts/spc-cards-extract.py <SPC-Legends-Store-Preview.html>
Writes public/nft/spc-legends/cards/NN-front.webp and NN-back.webp byte for byte.
Nothing is redrawn, resized or re-encoded.
"""
import base64, hashlib, json, re, sys
from pathlib import Path

src = Path(sys.argv[1]).read_text(encoding="utf-8")
match = re.search(r"const artists=(\[.*?\]),art=(\[\[.*?\]\]);", src, re.S)
if not match:
    sys.exit("artists/art assignment not found")
artists, art = json.loads(match.group(1)), json.loads(match.group(2))
assert len(artists) == 12 and len(art) == 12 and all(len(pair) == 2 for pair in art)
out = Path(__file__).resolve().parent.parent / "public/nft/spc-legends/cards"
out.mkdir(parents=True, exist_ok=True)
for i, pair in enumerate(art):
    for side, uri in zip(("front", "back"), pair):
        head, data = uri.split(",", 1)
        assert head == "data:image/webp;base64", head
        raw = base64.b64decode(data, validate=True)
        assert raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"
        target = out / f"{i + 1:02d}-{side}.webp"
        target.write_bytes(raw)
        print(target.name, len(raw), hashlib.sha256(raw).hexdigest()[:12], artists[i])
