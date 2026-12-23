#!/usr/bin/env python3
"""The icon: a mutt's face in the pins of the matrix. Writes css/icon-180.png, css/icon-512.png and the app's 1024.  Needs cairocffi."""
import cairocffi as cairo, math, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
BOARD, HOLE, YELLOW, CORAL, WHITE = (rgb(x) for x in ("1f2d2a", "40524d", "f2c230", "e86a4a", "f3f5ef"))
def draw(px, path):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, px, px); c = cairo.Context(s); c.scale(px / 1024, px / 1024)
    c.set_source_rgb(*BOARD); c.paint()
    X, Y = (232, 512, 792), (252, 524, 796)
    def disc(x, y, r, col): c.set_source_rgb(*col); c.arc(x, y, r, 0, 2 * math.pi); c.fill()
    def pin(x, y, r, col, split=None):
        for dy, k in ((r * 0.1, 0.72), (0, 1)):      # its edge, then its face
            disc(x, y + dy, r, tuple(v * k for v in col))
            if split: c.save(); c.rectangle(x, 0, 1024, 1024); c.clip(); disc(x, y + dy, r, tuple(v * k for v in split)); c.restore()
    for i, x in enumerate(X):
        for j, y in enumerate(Y):
            if (i, j) in {(1, 0), (0, 2), (2, 2)}: disc(x, y, 40, HOLE)
    pin(X[0], Y[0], 138, YELLOW); pin(X[2], Y[0], 138, CORAL)          # ears, one from each parent
    pin(X[0] + 74, Y[1], 62, WHITE); pin(X[2] - 74, Y[1], 62, WHITE)   # eyes
    pin(X[1], Y[2] - 8, 138, YELLOW, CORAL)                            # the nose is both
    s.write_to_png(path)
draw(180, os.path.join(ROOT, "css/icon-180.png")); draw(512, os.path.join(ROOT, "css/icon-512.png"))
draw(1024, os.path.join(ROOT, "ios/Mutt/Assets.xcassets/AppIcon.appiconset/AppIcon.png"))
