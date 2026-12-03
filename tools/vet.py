"""Vetting, step 2: measure the renders tools/vet.cjs left in /tmp/vet and flag what looks wrong.

For each instrument setting, on its test phrase:
  nan      any not-a-number sample (a broken filter)
  lat      milliseconds from note-on until the note reaches a tenth of its peak (late notes blur the groove)
  tune     cents off pitch, worst single note (only where the partials agree on a pitch)
  even     spread of loudness across the test notes, dB
  dyn      loud note minus soft note, dB (0 = no touch response)
  hf       share of energy above 7 kHz, dB (near 0 = fizz or hiss)
  pres     share of energy from 2 to 5 kHz, dB (presence: very low = dull, boxy)
  sub      for the highest test note, energy well below its fundamental, dB (aliasing or rumble)
  click    high-frequency burst at note-off over the level just before it, dB
  tail     level 2 s after the last note-off relative to the notes, dB (a note that never stops)
  dc       constant offset relative to peak

Usage: python3 -I tools/vet.py [index.json ...]
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_samples as b  # noqa: E402

SR = 48000
db = lambda x: 20 * np.log10(max(float(x), 1e-9))  # noqa: E731


def seg(x: np.ndarray, t: float, d: float) -> np.ndarray:
    return x[int(t * SR):int((t + d) * SR)]


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(x * x))) if len(x) else 0.0


def band_share(x: np.ndarray, lo: float, hi: float) -> float:
    if len(x) < 256:
        return -99.0
    s = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return 10 * np.log10((s[(f >= lo) & (f < hi)].sum() + 1e-20) / (s.sum() + 1e-20))


def highpassed(x: np.ndarray, hz: float) -> np.ndarray:
    s = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    s[f < hz] = 0
    return np.fft.irfft(s, len(x))


def vet(e: dict) -> dict:
    x = np.fromfile(e['file'], dtype=np.float32).astype(np.float64)
    r: dict = {'key': e['key'], 'role': e['role'], 'n': e['n'], 'flags': []}
    nan = int(np.sum(~np.isfinite(x)))
    if nan:
        r['flags'].append(f'NAN {nan}')
        x = np.nan_to_num(x)
    pk = float(np.max(np.abs(x))) if len(x) else 0
    r['peak'] = round(pk, 3)
    if pk < 1e-4:
        r['flags'].append('SILENT')
        return r
    marks = e['marks']
    if marks[0]['kind'] == 'hit':
        quiet = [m['note'] for m in marks if np.max(np.abs(seg(x, m['t'], m['d']))) < pk * 0.01]
        r['hits'] = {m['note']: round(db(np.max(np.abs(seg(x, m['t'], m['d']))) / pk)) for m in marks}
        if quiet:
            r['flags'].append('no sound for notes ' + ','.join(map(str, quiet)))
        return r
    singles = [m for m in marks if m['kind'] == 'single']
    lv, lats, cents = [], [], []
    for m in singles:
        s = seg(x, m['t'], m['d'])
        lv.append(db(rms(s)))
        env = np.abs(s)
        p = env.max()
        first = int(np.argmax(env > 0.1 * p)) if p > 0 else 0
        lats.append(1000 * first / SR)
        c = b.cents_off(seg(x, m['t'] - 0.0, m['d'] + 0.2), m['note'], 'comb')
        cents.append(None if c != c else round(c))
    r['lat'] = round(float(np.median(lats)))
    r['even'] = round(max(lv) - min(lv), 1)
    r['levels'] = [round(v) for v in lv]
    known = [c for c in cents if c is not None]
    r['tune'] = max(known, key=abs) if known else None
    r['cents'] = cents
    soft = next(m for m in marks if m['kind'] == 'soft')
    loud = next(m for m in marks if m['kind'] == 'loud')
    r['dyn'] = round(db(rms(seg(x, loud['t'], loud['d']))) - db(rms(seg(x, soft['t'], soft['d']))), 1)
    body = np.concatenate([seg(x, m['t'] + 0.05, m['d'] - 0.05) for m in singles])
    r['hf'] = round(band_share(body, 7000, 24000), 1)
    r['pres'] = round(band_share(body, 2000, 5000), 1)
    r['cen'] = int(round(float((np.fft.rfftfreq(len(body), 1 / SR) * np.abs(np.fft.rfft(body)) ** 2).sum() / (np.abs(np.fft.rfft(body)) ** 2).sum())))
    top = singles[-1]
    f0 = 440 * 2 ** ((top['note'] - 69) / 12)
    r['sub'] = round(band_share(seg(x, top['t'] + 0.08, top['d'] - 0.1), 40, 0.7 * f0), 1)
    # click at note-off: the top octave's burst in the 4 ms after release against the 30 ms before it
    hp = highpassed(x, 6000)
    cl = []
    for m in singles:
        off = m['t'] + m['d']
        before, after = rms(seg(hp, off - 0.03, 0.03)), np.max(np.abs(seg(hp, off, 0.006))) if len(seg(hp, off, 0.006)) else 0
        note_pk = np.max(np.abs(seg(x, m['t'], m['d']))) + 1e-9
        if after > 0.02 * note_pk:
            cl.append(db(after / (before * 3 + 1e-6 * note_pk)))
    r['click'] = round(max(cl), 1) if cl else None
    tail = next(m for m in marks if m['kind'] == 'tail')
    chord = next(m for m in marks if m['kind'] == 'chord')
    ref = rms(seg(x, chord['t'], chord['d'])) + 1e-9
    r['tail'] = round(db(rms(seg(x, tail['t'] + 2.0, 0.45)) / ref))
    r['dc'] = round(abs(float(np.mean(seg(x, chord['t'], chord['d'])))) / pk, 3)
    role, F = e['role'], r['flags']
    if r['lat'] > (90 if role == 'pad' else 45):
        F.append(f"late {r['lat']}ms")
    if r['tune'] is not None and abs(r['tune']) > 12:
        F.append(f"tuning {r['tune']:+d}c")
    if r['even'] > 14:
        F.append(f"uneven {r['even']}dB")
    if r['dyn'] < 3:
        F.append(f"no dynamics {r['dyn']}dB")
    if r['dyn'] > 32:
        F.append(f"soft notes vanish {r['dyn']}dB")
    if r['hf'] > -9:
        F.append(f"fizzy {r['hf']}dB above 7k")
    if r['sub'] > -18:
        F.append(f"junk below the note {r['sub']}dB")
    if r['click'] is not None and r['click'] > 14:
        F.append(f"click at release {r['click']}dB")
    if r['tail'] > -32 and role != 'pad':
        F.append(f"rings on {r['tail']}dB at 2s")
    if r['dc'] > 0.05:
        F.append(f"dc {r['dc']}")
    return r


if __name__ == '__main__':
    files = sys.argv[1:] or ['/tmp/vet/index.json']
    rows = []
    for f in files:
        for e in json.loads(Path(f).read_text()):
            if e.get('failed'):
                rows.append({'key': e['key'], 'role': e['role'], 'n': e['n'], 'flags': ['FAILED TO LOAD']})
            else:
                rows.append(vet(e))
    for r in rows:
        if 'hits' in r or 'lat' not in r:
            print(f"{r['key']:22s} {r['role']:5s} x{r['n']:<3d} peak {r.get('peak', 0):5.2f}  {r.get('hits', '')}  {'; '.join(r['flags'])}")
        else:
            print(f"{r['key']:22s} {r['role']:5s} x{r['n']:<3d} peak {r['peak']:5.2f} lat {r['lat']:3d} tune {str(r['tune']):>4s} even {r['even']:4.1f} dyn {r['dyn']:4.1f} hf {r['hf']:5.1f} pres {r['pres']:5.1f} cen {r['cen']:5d} sub {r['sub']:5.1f} click {str(r['click']):>5s} tail {r['tail']:4d}  {'; '.join(r['flags'])}")
    bad = [r for r in rows if r['flags']]
    print(f'\n{len(rows)} settings, {len(bad)} flagged')
    Path('/tmp/vet/report.json').write_text(json.dumps(rows))
