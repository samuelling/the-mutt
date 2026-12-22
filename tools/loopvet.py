"""Do the loops of the recorded band click? Plays every looped file of instruments/samples/ round its joint, as a browser would,
with the few hundred samples of padding an MP3 decoder may leave in front (0, 529 and 1105), and compares the sharpest corner at
the joint with the sharpest corners elsewhere in the note. One is reported when it is
three times sharper than the note's own and within 20 dB of its level; the two sides of a joint differ by the MP3 coder's noise, 20 to 30 dB down.
usage: python3 -I tools/loopvet.py [set ...]"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bandlib import OUT, SR, mono, read  # noqa: E402

n = bad = 0
for d in sorted(OUT.iterdir()):
    if not (d / 'map.json').exists() or (sys.argv[1:] and d.name not in sys.argv[1:]):
        continue
    m = json.loads((d / 'map.json').read_text())
    for z in m.get('zones', []):
        for lay in z['layers']:
            for f, lp in zip(lay['files'], lay.get('loop', [])):
                if not lp:
                    continue
                x = mono(read(d / f))
                n += 1
                worst, step, click = 0.0, 0.0, -99.0
                for pad in (0, 529, 1105):
                    y = np.concatenate([np.zeros(pad), x])
                    s, e = round(lp[0] * SR), round(lp[1] * SR)
                    k = int(0.03 * SR)
                    j = np.concatenate([y[e - k:e], y[s:s + k]])
                    c = np.abs(np.diff(j, 2))
                    ref = np.percentile(np.abs(np.diff(y[s:e], 2)), 99.9) + 1e-5
                    worst = max(worst, c[k - 4:k + 2].max() / ref)
                    click = max(click, 20 * np.log10(c[k - 4:k + 2].max() / (np.sqrt(np.mean(y[s:e] ** 2)) + 1e-6)))
                    r = lambda q: np.sqrt(np.mean(q ** 2)) + 1e-6  # noqa: E731
                    step = max(step, abs(20 * np.log10(r(j[:k]) / r(j[k:]))))
                if worst > 3 and click > -20:                       # smaller ones are the MP3 coder's own noise, which differs on the two sides
                    bad += 1
                    print(f'{d.name}/{f}: corner {worst:.1f}x, {click:.0f} dB against the note, level step {step:.1f} dB')
print(f'{n} loops, {bad} suspect')
