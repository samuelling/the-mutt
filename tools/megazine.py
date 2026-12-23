#!/usr/bin/env python3
"""Draws css/megazine.svg, the megaZINE logo as on megazine.org's light page: black MEGA, blue zine, and a pink pass printed slightly
out of register. Outlines, so the app needs no font download. Both faces are under the SIL Open Font License 1.1.
python3 tools/megazine.py <Bowlby One SC 400.woff2> <Spline Sans 600.woff2>"""
import os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

INK, BLUE, PINK, EM = "#18181b", "#0055b3", "#f2369b", 100

def word(path, text, size, track, x, y):
    """The word's outline with its left edge at x and its baseline at y, and where the next letter would start."""
    font = TTFont(path); glyphs, cmap, k = font.getGlyphSet(), font.getBestCmap(), size / font["head"].unitsPerEm
    pen, box = SVGPathPen(glyphs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip(".")), BoundsPen(glyphs)
    for c in text:
        g = glyphs[cmap[ord(c)]]; t = (k, 0, 0, -k, x, y)
        g.draw(TransformPen(pen, t)); g.draw(TransformPen(box, t)); x += g.width * k + track * size
    return pen.getCommands(), x, box.bounds

mega, x, a = word(sys.argv[1], "MEGA", EM, -0.02, 0, 0)
# .6em, raised .7 of its own em, as the site's stylesheet has it
zine, x, b = word(sys.argv[2], "zine", 0.6 * EM, -0.04, x + 0.036 * EM, -0.42 * EM)
slip, tilt = (3.5, 3), 0.6
x0, y0, x1, y1 = min(a[0], b[0]) - 1, min(a[1], b[1]) - 3, max(a[2], b[2]) + 5, max(a[3], b[3]) + 5
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "css", "megazine.svg")
open(out, "w").write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.1f} {y0:.1f} {x1 - x0:.1f} {y1 - y0:.1f}">
<path fill="{PINK}" transform="translate({slip[0]} {slip[1]}) rotate(-{tilt})" d="{mega}{zine}"/>
<path fill="{INK}" d="{mega}"/>
<path fill="{BLUE}" d="{zine}"/>
</svg>
''')
print(out, f"{x1 - x0:.1f} x {y1 - y0:.1f}, baseline {y1:.1f} from the bottom", os.path.getsize(out), "bytes")
