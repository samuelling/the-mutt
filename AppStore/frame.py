#!/usr/bin/env python3
"""Captions the raw captures (AppStore/raw/{iphone,ipad}, from the Screenshots workflow) for the store: iPhone 6.9" at 1320x2868 and
iPad 13" at 2064x2752, into AppStore/screenshots/.   python3 AppStore/frame.py [raw folder]"""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "raw")
SIZES = {"iphone": (1320, 2868), "ipad": (2064, 2752)}
BOARD, HOLE, SHEET = (31, 45, 42), (64, 82, 77), (243, 245, 239)
YELLOW, CORAL, GREEN, BLUE, PINK = (242, 194, 48), (232, 106, 74), (86, 226, 154), (88, 178, 226), (226, 88, 178)
CAPTIONS = {   # headline, line below, the two parents of the pin that ends the headline
    "radio": ("A radio that\nbreeds as it goes", "185 styles, from town to town, without end", (BLUE, YELLOW)),
    "matrix": ("Cross any styles,\nlayer by layer", "The tune from one, the drums from another", (GREEN, CORAL)),
    "song": ("A whole new song\nevery time", "Written by rules on your phone. No loops", (YELLOW, PINK)),
    "styles": ("From tango to\ntrap to qawwali", "Pick two or more and press Play", (CORAL, GREEN)),
    "genome": ("Open up\nthe genome", "About 150 rules in every style, all yours to bend", (PINK, BLUE)),
}
font = lambda w, s: ImageFont.truetype(os.path.join(HERE, "fonts", f"jost-latin-{w}-normal.woff2"), s)

def disc(img, x, y, r, a, b=None):
    s = 4; t = Image.new("RGBA", (int(2 * r * s) + 8,) * 2); d = ImageDraw.Draw(t); box = (2, 2, 2 * r * s, 2 * r * s)
    d.ellipse(box, fill=a)
    if b: d.pieslice(box, -90, 90, fill=b)
    t = t.resize((t.width // s, t.height // s), Image.LANCZOS); img.paste(t, (int(x - r), int(y - r)), t)

def frame(path, device, name, out):
    W, H = SIZES[device]; k = W / 1320 if device == "iphone" else W / 1750
    img = Image.new("RGB", (W, H), BOARD); d = ImageDraw.Draw(img); step = 66 * k
    y = step / 2
    while y < H:      # the empty holes of the matrix
        x = (W % step) / 2 + step / 2 - step
        while x < W + step: disc(img, x, y, 5 * k, HOLE); x += step
        y += step
    head, sub, (a, b) = CAPTIONS[name]
    if device == "ipad": sub = sub.replace("phone", "iPad")
    f, g, pad = font(500, int(134 * k)), font(400, int(54 * k)), int(84 * k); y = int(92 * k); lh = int(136 * k)
    lines = head.split("\n"); width = max(f.getlength(t) for t in lines); 
    d.rectangle((0, 0, W, y + lh * len(lines) + int(122 * k)), fill=BOARD)
    for i, t in enumerate(lines):
        d.text((pad, y + lh * (i + 1) - int(28 * k)), t, font=f, fill=SHEET, anchor="ls")
        if i == len(lines) - 1: disc(img, pad + f.getlength(t) + 62 * k, y + lh * (i + 1) - 62 * k, 34 * k, a, b)
    y += lh * len(lines); d.text((pad + 4 * k, y + int(48 * k)), sub, font=g, fill=(176, 194, 186), anchor="ls")
    top = y + int(116 * k); shot = Image.open(path).convert("RGB"); w = int(W - 2 * pad); shot = shot.resize((w, round(shot.height * w / shot.width)), Image.LANCZOS)
    r = int((96 if device == "iphone" else 50) * k); m = Image.new("L", (shot.width * 2, shot.height * 2), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, m.width - 1, m.height - 1), r * 2, fill=255); m = m.resize(shot.size, Image.LANCZOS)
    e = int(12 * k); d.rounded_rectangle((pad - e, top - e, pad + w + e, top + shot.height + e), r + e, fill=(12, 20, 18))
    img.paste(shot, (pad, top), m); img.save(out)

for device in SIZES:
    files = sorted(glob.glob(os.path.join(RAW, device, "*.png"))); os.makedirs(os.path.join(HERE, "screenshots", device), exist_ok=True)
    for p in files:
        name = os.path.basename(p)[2:-4]; frame(p, device, name, os.path.join(HERE, "screenshots", device, os.path.basename(p))); print(device, name)
        if device == "iphone":   # the 6.3" set, which App Store Connect asks for first: the same shape to within 0.1%
            small = os.path.join(HERE, "screenshots", "iphone-63"); os.makedirs(small, exist_ok=True)
            Image.open(os.path.join(HERE, "screenshots", device, os.path.basename(p))).resize((1206, 2622), Image.LANCZOS).save(os.path.join(small, os.path.basename(p)))
