"""Drum balance, step 2: measure each kit voice tools/drumvet.cjs rendered.

For every kit: the kick's peak against the snare's, and how loud each other voice is against the snare, weighted the
way the ear hears (A-weighting, so a hi-hat's 8 kHz counts for more than a kick's 60 Hz) over the first 150 ms.
TARGET is the balance a mix engineer would aim for; the table prints each voice's distance from it in dB.
Also each kick's and snare's character: where its energy centres, and how long it rings.

Usage: python3 -I tools/drumvet.py [--json out.json]
"""
import json
import sys
from pathlib import Path

import numpy as np

SR = 48000
TARGET = {'rim': -5, 'clap': -1, 'chh': -12, 'phh': -16, 'ohh': -8, 'ride': -11, 'crash': -5, 'tomL': -1, 'tomH': -1}   # dB(A) against the snare
KICK = 1.0                                                                                                              # kick peak over snare peak, dB


def aweight(x: np.ndarray) -> np.ndarray:
    s = np.fft.rfft(x)
    f2 = np.fft.rfftfreq(len(x), 1 / SR) ** 2
    a = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2) + 1e-30) * 1.2589
    return np.fft.irfft(s * a, len(x))


def measure(e: dict) -> dict:
    x = np.fromfile(e['file'], dtype=np.float32).astype(np.float64)
    xa = aweight(x)
    out = {}
    for v in e['voices']:
        a = int(v['t'] * SR)
        s, sa = x[a:a + int((e['gap'] - 0.05) * SR)], xa[a:a + int(0.15 * SR)]
        pk = float(np.max(np.abs(s))) + 1e-9
        spec = np.abs(np.fft.rfft(s[:int(0.3 * SR)] * np.hanning(int(0.3 * SR)))) ** 2
        f = np.fft.rfftfreq(int(0.3 * SR), 1 / SR)
        env = np.abs(s)
        w = 240
        e5 = np.array([env[i:i + w].max() for i in range(0, len(env) - w, w)])
        below = np.nonzero(e5 < pk * 10 ** (-30 / 20))[0]
        out[v['voice']] = {'peak': 20 * np.log10(pk), 'loud': 20 * np.log10(float(np.sqrt(np.mean(sa ** 2))) + 1e-9), 'centre': float((f * spec).sum() / (spec.sum() + 1e-20)),
                           'ring': float(below[0] * w / SR) if len(below) else e['gap'], 'low': float(f[np.argmax(np.where(f < 400, spec, 0))])}
    return out


if __name__ == '__main__':
    idx = json.loads(Path('/tmp/drumvet/index.json').read_text())
    res = {}
    print('kit                 uses | kick  | ' + ' '.join(f'{k:>6s}' for k in TARGET) + ' | kick: thump Hz, ring s, brightness | snare: body Hz, ring s, brightness')
    for e in idx:
        m = measure(e)
        sn = m['snare']
        off = {'kick': m['kick']['peak'] - sn['peak'] - KICK, **{k: m[k]['loud'] - sn['loud'] - t for k, t in TARGET.items()}}
        res[e['key']] = {'off': off, 'm': m}
        silent = [k for k in m if m[k]['peak'] < -60]
        print(f"{e['key']:19s} x{e['n']:<3d} | {off['kick']:+5.1f} | " + ' '.join(f"{off[k]:+6.1f}" if k not in silent else '     -' for k in TARGET)
              + f" | {m['kick']['low']:4.0f} {m['kick']['ring']:.2f} {m['kick']['centre']:5.0f} | {m['snare']['low']:4.0f} {m['snare']['ring']:.2f} {m['snare']['centre']:5.0f}")
    if '--json' in sys.argv:
        Path(sys.argv[sys.argv.index('--json') + 1]).write_text(json.dumps(res))
