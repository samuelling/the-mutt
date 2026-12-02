#!/usr/bin/env python3
"""Reduce the Groove MIDI Dataset (CC BY 4.0, Google Magenta) to per-style
groove statistics: per-step hit probability, velocity and microtiming on a
2-bar sixteenth grid, plus measured swing.  Only aggregate statistics leave
this script; no performance is copied.

usage: python3 -I gmd_extract.py <groove_dir> <out.js>
"""
import csv, json, re, sys, collections
import numpy as np
import mido

root, out = sys.argv[1], sys.argv[2]

VOICE = {}
for n in (36,): VOICE[n] = 'kick'
for n in (38, 40): VOICE[n] = 'snare'
for n in (37,): VOICE[n] = 'rim'
for n in (42, 22, 44): VOICE[n] = 'chh'
for n in (46, 26): VOICE[n] = 'ohh'
for n in (51, 59, 53): VOICE[n] = 'ride'
for n in (49, 55, 57, 52): VOICE[n] = 'crash'
for n in (48, 50): VOICE[n] = 'tomH'
for n in (45, 47, 43, 58): VOICE[n] = 'tomL'
VOICES = ['kick', 'snare', 'rim', 'chh', 'ohh', 'ride', 'crash', 'tomH', 'tomL']
VI = {v: i for i, v in enumerate(VOICES)}
STEPS = 32

def label(style):
    a = style.split('/')
    if len(a) > 1 and re.match(r'groove\d+$', a[1]):
        return a[0]
    return '/'.join(a)

def onsets(path):
    mid = mido.MidiFile(path)
    tpb = mid.ticks_per_beat
    ev = []
    for tr in mid.tracks:
        t = 0
        for m in tr:
            t += m.time
            if m.type == 'note_on' and m.velocity > 0 and m.note in VOICE:
                if m.note == 44:      # pedal hat: timekeeping foot, skip
                    continue
                ev.append((t / tpb, VOICE[m.note], m.velocity))
    return ev

rows = list(csv.DictReader(open(f'{root}/info.csv')))
by = collections.defaultdict(list)
bpm = collections.defaultdict(list)
for r in rows:
    if r['beat_type'] != 'beat' or r['time_signature'] != '4-4':
        continue
    L = label(r['style'])
    try:
        ev = onsets(f"{root}/{r['midi_filename']}")
    except Exception as e:
        continue
    if len(ev) < 16:
        continue
    by[L].append(ev)
    bpm[L].append(int(r['bpm']))

def peak(ph, lo, hi, default):
    sel = ph[(ph >= lo) & (ph <= hi)]
    if len(sel) < 40:
        return default
    h, edges = np.histogram(sel, bins=24, range=(lo, hi))
    h = np.convolve(h, [1, 2, 1], mode='same')
    i = int(np.argmax(h))
    c = (edges[i] + edges[i + 1]) / 2
    near = sel[np.abs(sel - c) < (hi - lo) / 12]
    return float(near.mean()) if len(near) else c

def warp(ph, a, b):
    """piecewise-linear map of [0,1): a -> b"""
    return np.where(ph < a, ph * b / a, b + (ph - a) * (1 - b) / (1 - a))

def kmeans(X, k, iters=30, seed=1):
    rng = np.random.default_rng(seed)
    C = X[rng.choice(len(X), k, replace=False)].astype(float)
    for _ in range(iters):
        d = ((X[:, None, :] - C[None]) ** 2).sum(-1)
        a = d.argmin(1)
        for j in range(k):
            if (a == j).any():
                C[j] = X[a == j].mean(0)
    return a

def digits(arr, scale=9):
    return ''.join('.' if v <= 0 else str(int(min(9, max(1, round(v * scale))))) for v in arr)

result = []
for L, files in sorted(by.items()):
    # timekeeping voices only for swing estimation
    ph = np.array([t % 1 for ev in files for (t, v, vel) in ev if v in ('chh', 'ride', 'ohh', 'snare', 'kick')])
    s8 = peak(ph, 0.42, 0.76, 0.5)
    if abs(s8 - 0.5) < 0.035:
        s8 = 0.5
    w = warp(ph, s8, 0.5)
    # sixteenth swing: position of the 2nd and 4th sixteenths after the eighth warp
    q2 = peak(w, 0.17, 0.40, 0.25)
    q4 = peak(w, 0.67, 0.90, 0.75)
    s16 = 0.5 + ((q2 - 0.25) + (q4 - 0.75))  # 0.5 straight
    if abs(s16 - 0.5) < 0.03:
        s16 = 0.5
    s16 = float(min(0.68, max(0.5, s16)))

    segs = []   # (hit[9,32], vel[9,32], off[9,32])
    for ev in files:
        if not ev:
            continue
        nseg = int(max(t for t, _, _ in ev) // 8) + 1
        hit = np.zeros((nseg, 9, STEPS)); vel = np.zeros_like(hit); off = np.zeros_like(hit)
        for t, v, ve in ev:
            p = t % 1
            p = float(warp(np.array([p]), s8, 0.5)[0])
            # undo sixteenth swing inside each half beat
            half = p % 0.5
            a16 = (s16 * 0.5)
            half = half * 0.25 / a16 if half < a16 else 0.25 + (half - a16) * 0.25 / (0.5 - a16)
            p = (p // 0.5) * 0.5 + half
            tt = (t // 1) + p
            g = round(tt * 4)
            o = tt * 4 - g
            s = g // STEPS
            if s >= nseg or s < 0:
                continue
            st = g % STEPS
            i = VI[v]
            if ve > vel[s, i, st]:
                hit[s, i, st] = 1; vel[s, i, st] = ve / 127; off[s, i, st] = o
        for s in range(nseg):
            if hit[s].sum() >= 6 and hit[s, 0].sum() + hit[s, 1].sum() + hit[s, 2].sum() >= 2:
                segs.append((hit[s], vel[s], off[s]))
    n = len(segs)
    if n < 12:
        continue
    H = np.array([s[0] for s in segs]); V = np.array([s[1] for s in segs]); O = np.array([s[2] for s in segs])
    k = 1 if n < 60 else 2 if n < 160 else 3 if n < 500 else 4
    # cluster on the kick/snare/rim skeleton so each prototype is one coherent beat
    X = H[:, :3, :].reshape(n, -1)
    a = kmeans(X, k) if k > 1 else np.zeros(n, int)
    for j in range(k):
        m = a == j
        if m.sum() < 8:
            continue
        p = H[m].mean(0)
        cnt = np.maximum(H[m].sum(0), 1)
        v = V[m].sum(0) / cnt
        o = O[m].sum(0) / cnt
        voices, vels, lag = {}, {}, {}
        for i, name in enumerate(VOICES):
            if p[i].max() < 0.2:
                continue
            voices[name] = digits(p[i])
            vels[name] = digits(np.where(p[i] > 0.05, v[i], 0))
            wgt = H[m][:, i, :].sum()
            lag[name] = round(float(O[m][:, i, :].sum() / max(wgt, 1)), 3)
        result.append(dict(id='gmd:' + L + (f'#{j+1}' if k > 1 else ''), style=L, n=int(m.sum()),
                           bpm=int(np.median(bpm[L])), s8=round(s8, 3), s16=round(s16, 3),
                           v=voices, vel=vels, lag=lag))

hdr = ("// Derived from the Groove MIDI Dataset (Gillick et al. 2019, Google Magenta), CC BY 4.0.\n"
       "// Aggregate per-style statistics only: hit probability, velocity and microtiming on a 2-bar\n"
       "// sixteenth grid (digits 1-9 = probability or velocity in ninths, '.' = none).\n")
with open(out, 'w') as f:
    f.write(hdr + 'export const GMD = ' + json.dumps(result, separators=(',', ':')).replace('},{', '},\n{') + ';\n')
print(len(result), 'grooves from', len(by), 'labels')
for r in result:
    print(f"{r['id']:34s} n={r['n']:4d} bpm={r['bpm']:3d} s8={r['s8']:.2f} s16={r['s16']:.2f}  K {r['v'].get('kick','')[:16]}  S {r['v'].get('snare','')[:16]}  H {r['v'].get('chh', r['v'].get('ride',''))[:16]}")
