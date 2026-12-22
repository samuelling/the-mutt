"""Does each instrument play in tune? Reads what tools/voicevet.cjs rendered (every instrument the styles ask for, seven notes
over the range they play it in, at the length they play) and tracks the pitch of every note.

For a note: `off` is the mean of its pitch track over its middle, in cents from the note asked for, so vibrato averages out and
what is left is how sharp or flat it is heard; `wander` is how far the track, vibrato smoothed away, drifts within the note.
About 10 cents is where a held note starts to sound off beside others.

usage: SOUND=studio DIR=/tmp/vv node tools/voicevet.cjs && DIR=/tmp/vv python3 -I tools/tunevet.py
"""
import json
import os
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bandlib import SR, track, yin  # noqa: E402

DIR = Path(os.environ.get('DIR', '/tmp/voicevet'))
rows = []
for i, v in enumerate(json.loads((DIR / 'voices.json').read_text())):
    f = DIR / f'{i}.f32'
    if not f.exists():
        continue
    x, gap, off, wan, octv = np.fromfile(f, np.float32).astype(float), v['len'] + 0.25, [], [], 0
    for k, n in enumerate(v['notes']):
        a = 0.1 + k * gap
        seg = x[int((a + min(0.06, v['len'] * 0.3)) * SR):int((a + v['len'] + 0.05) * SR)]
        if len(seg) < 0.12 * SR or np.abs(seg).max() < 1e-4:
            continue
        _, c, l = track(seg, n, hop=0.01, win=0.08)
        if len(c) < 3:
            continue
        ok = l > 0.2 * l.max()
        c, l = c[ok], l[ok]
        md = np.median(c)
        g = np.abs(c - md) < 70
        off.append(float(np.average(c[g], weights=l[g])))
        w = min(g.sum(), 18)
        s = np.convolve(c[g], np.ones(w) / w, 'valid')
        wan.append(float(s.max() - s.min()))
    if off:
        rows.append((float(np.median(np.abs(off))), max(off, key=abs), float(np.median(wan)), v, off))
rows.sort(key=lambda r: -r[0])
A = np.array([abs(o) for r in rows for o in r[4]])
print(f'{len(rows)} instruments, {len(A)} notes: median {np.median(A):.1f} cents off; more than 10 cents off: {(A > 10).mean() * 100:.0f}% of notes, more than 20: {(A > 20).mean() * 100:.0f}%')
for m, w, wa, v, off in rows:
    if '-v' in sys.argv or m > 8 or abs(w) > 20:
        print(f"{m:5.1f} worst {w:+5.0f} wanders {wa:4.0f}  {v['role']:4s} {v['inst']:20s} len {v['len']:.2f} {' '.join(f'{n}:{o:+.0f}' for n, o in zip(v['notes'], off))}")
