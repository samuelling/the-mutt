"""The 16-bit bank, step 2: turn the sounds tools/spc_render.cjs played into SNES-style samples.

Each pitched instrument becomes ONE short sample: its attack, then a loop of whole periods that the engine holds for as
long as the note lasts (the way a console's sound chip plays an instrument). Each drum is a one-shot. Everything is
resampled to a low rate, given a treble lift that offsets the dulling of the chip's Gaussian interpolation, cut to
16-sample blocks, and put through the chip's own 4-bit codec (BRR, tools/spc/brr.c), so what ships is what the codec
leaves. Writes instruments/spc/bank.brr and bank.json, and prints a line per sample to check by.

Usage: gcc -O2 -o /tmp/spc/brr tools/spc/brr.c && python3 -I tools/build_spc.py
"""
import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parent.parent
SRC = Path('/tmp/spc/src')
OUT = Path(os.environ['SPC_OUT']) if os.environ.get('SPC_OUT') else ROOT / 'instruments' / 'spc'      # SPC_OUT: build somewhere else, to compare
SR = 48000
RATES = [8000, 11025, 16000, 22050, 32000]
P = json.loads((ROOT / 'tools' / 'spc_palette.json').read_text())
IDX = json.loads((SRC / 'index.json').read_text())

# longest a one-shot may be (seconds) and the lowest rate it may be stored at, by General MIDI voice
SHOT = {'kick': (0.7, 11025), 'rim': (0.18, 22050), 'snare': (0.45, 32000), 'clap': (0.4, 32000), 'chh': (0.16, 32000), 'phh': (0.14, 32000),
        'ohh': (0.5, 32000), 'tomL': (0.6, 16000), 'tomM': (0.6, 16000), 'tomH': (0.5, 16000), 'crash': (1.0, 22050), 'ride': (0.8, 22050)}
LONG = 0.5          # a one-shot longer than this is stored at 22 kHz at most (cymbals and gongs, as the consoles did)


def load(file: str) -> np.ndarray:
    return np.fromfile(SRC / file, dtype=np.float32).astype(np.float64)


def resample(x: np.ndarray, rate: float) -> np.ndarray:
    n = int(round(len(x) * rate / SR))
    return signal.resample(x, n) if n > 8 else np.zeros(16)


def preemph(x: np.ndarray, cap_db: float) -> np.ndarray:
    """Lift the treble by what the 4-tap Gaussian interpolation takes off a sample played at its own rate
    (centre tap 0.637, neighbours 0.18 each: 4 dB down at a quarter of the rate, 11 dB at half), up to a cap."""
    X = np.fft.rfft(x)
    w = np.linspace(0, np.pi, len(X))
    g = 1 / np.maximum(0.637 + 0.363 * np.cos(w), 1e-3)
    X *= np.minimum(g, 10 ** (cap_db / 20))
    return np.fft.irfft(X, len(x))


def envelope(x: np.ndarray, win: int) -> np.ndarray:
    win = max(8, win)
    return np.sqrt(np.convolve(x * x, np.ones(win) / win, 'same') + 1e-12)


def period(x: np.ndarray, expect: float) -> float:
    """The period in samples near the expected one (within a semitone and a half), from the autocorrelation."""
    lo, hi = int(expect * 0.915), int(np.ceil(expect * 1.09))
    x = x - x.mean()
    n = len(x) - hi - 1
    if n < expect * 2:
        return expect
    ac = np.array([np.dot(x[:n], x[l:l + n]) / (np.linalg.norm(x[:n]) * np.linalg.norm(x[l:l + n]) + 1e-12) for l in range(lo, hi + 1)])
    k = int(np.argmax(ac))
    if 0 < k < len(ac) - 1:
        a, b, c = ac[k - 1], ac[k], ac[k + 1]
        d = 0.5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) != 0 else 0
    else:
        d = 0
    return lo + k + d if ac[k] > 0.5 else expect


def brr(pcm: np.ndarray, loop_block: int, tag: str) -> bytes:
    a, b = Path('/tmp/spc/enc.s16'), Path('/tmp/spc/enc.brr')
    pcm.astype('<i2').tofile(a)
    subprocess.run(['/tmp/spc/brr', str(a), str(b), str(loop_block)], check=True)
    return b.read_bytes()


def decode(b: bytes) -> np.ndarray:
    out, p1, p2 = [], 0, 0
    for k in range(0, len(b), 9):
        h = b[k]; sh, fl = h >> 4, (h >> 2) & 3
        for i in range(16):
            byte = b[k + 1 + i // 2]; nib = (byte >> 4) if i % 2 == 0 else (byte & 15)
            if nib >= 8: nib -= 16
            s = (nib << sh) >> 1; q = p2 >> 1
            if fl == 1: s += p1 >> 1; s += (-p1) >> 5
            elif fl == 2: s += p1; s -= q; s += q >> 4; s += (p1 * -3) >> 6
            elif fl == 3: s += p1; s -= q; s += (p1 * -13) >> 7; s += (q * 3) >> 4
            s = max(-32768, min(32767, s)); s = ((s * 2 + 32768) % 65536) - 32768
            out.append(s); p2 = p1; p1 = s
    return np.array(out, dtype=np.float64)


def instrument(name: str, i: dict) -> tuple[np.ndarray, dict, str]:
    src = IDX['instruments'][name]
    x = load(src['file'])
    pk = np.abs(x).max()
    t0 = int(src['t0'] * SR)
    on = t0 + int(np.argmax(np.abs(x[t0:]) > 0.01 * pk))
    x = x[max(0, on - int(0.002 * SR)): on + int((src['hold'] + 0.4) * SR)]
    if i.get('shelf'):                                       # the voice's own tone control: [corner Hz, dB] high shelf
        S = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / SR)
        x = np.fft.irfft(S * 10 ** (i['shelf'][1] / 20 * (fr ** 2 / (fr ** 2 + i['shelf'][0] ** 2))), len(x))
    if i.get('excite'):                                      # [corner Hz, dB]: upper harmonics the source model lacks, made from the note itself
        e = signal.sosfiltfilt(signal.butter(2, i['excite'][0], 'hp', fs=SR, output='sos'), np.tanh(4 * x / pk) * envelope(x, int(0.02 * SR)))
        x = x + e * 10 ** (i['excite'][1] / 20)
    kind = i['kind']
    atk = i.get('atk', {'dec': 0.45, 'solo': 0.12, 'ens': 0.2}[kind])
    if kind == 'dec' and 'atk' not in i:
        # A struck or plucked note is brightest at the strike and mellows within a few tenths of a second; a loop
        # freezes whatever tone it is cut from. So the note is kept as it was played until it has fallen to an eighth
        # of its peak (or 0.45 s, whichever comes first, and never less than 0.12 s), and only the tail is looped.
        e0 = envelope(x, int(2 * SR / (440 * 2 ** ((i['note'] - 69) / 12))))
        pk0 = int(np.argmax(e0)); low = np.where(e0[pk0:] < e0[pk0] * 0.125)[0]
        if len(low): atk = float(np.clip((pk0 + low[0]) / SR, 0.12, atk))
    want = i.get('loop', {'dec': 0.06, 'solo': 0.045, 'ens': 0.3}[kind])
    f_e = 440 * 2 ** ((i['note'] - 69) / 12)
    a0 = int(atk * SR)
    # the pitch where the loop will sit (a recorded or modelled note is rarely dead on, and may carry vibrato)
    per = period(x[a0: a0 + int(max(want, 0.1) * SR) + int(4 * SR / f_e)], SR / f_e)
    f0 = SR / per
    if kind == 'dec':
        # A struck bar or a plucked string has partials that are not whole multiples of its note, and they fool a
        # measure of the period (the saron read 20 cents flat and so played 20 cents sharp). It has no vibrato
        # either, so its fundamental is read straight off the spectrum where the loop will sit.
        seg = x[a0: a0 + int(0.5 * SR)]; nfft = 1 << 19
        S = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), nfft)); fr = np.fft.rfftfreq(nfft, 1 / SR)
        near = (fr > f_e * 2 ** (-80 / 1200)) & (fr < f_e * 2 ** (80 / 1200))
        if S[near].max() > S.max() * 10 ** (-25 / 20):
            f0 = float(fr[near][np.argmax(S[near])])
    if abs(1200 * np.log2(f0 / f_e)) > 20:      # bars, bells and gongs fool the measure; a real instrument is not that far out
        f0 = f_e
    # an even number of periods (a multiple of four in a long loop), so that a sub-octave or a partial at a half or a
    # quarter of a harmonic, which many of these instruments have, also comes round whole
    K = max(2, 2 * int(round(want * f0 / 2)))
    if K >= 16: K = 4 * int(round(K / 4))
    m = max(1, int(round(K * i['rate'] / f0 / 16)))
    rate = 16 * m * f0 / K                          # so that K periods are exactly m blocks
    L = 16 * m
    y = resample(x, rate)
    ls = max(16, int(round(atk * rate / 16)) * 16)
    if ls + L + 8 > len(y):
        raise SystemExit(f'{name}: source too short')
    tau = i.get('tau')
    if kind == 'dec':
        e = envelope(y, int(2 * rate / f0))
        seg = e[ls: min(len(e), ls + int(1.6 * rate))]
        tt = np.arange(len(seg)) / rate
        ok = seg > seg.max() * 0.03
        if tau is None:
            slope = np.polyfit(tt[ok], np.log(seg[ok]), 1)[0] if ok.sum() > 50 else -3
            tau = float(np.clip(-1 / min(slope, -0.05), 0.15, 6))
        # hold the loop region level, so the engine's own decay is the only one from the loop on
        lo = max(0, ls - L)
        y[lo: ls + L] *= e[ls] / e[lo: ls + L]
    xf = int(L * {'dec': 0.5, 'solo': 0.25, 'ens': 0.3}[kind])
    xf = min(xf, ls)
    w = np.linspace(0, 1, xf, endpoint=False)
    y = y[: ls + L].copy()
    y[ls + L - xf:] = y[ls + L - xf:] * (1 - w) + y[ls - xf: ls] * w
    # the treble lift is a filter: run it over the sample with the loop's own start laid after its end, so the last
    # samples are shaped by what really follows them (unpadded, every loop clicked at its join)
    pad = 256
    y = preemph(np.concatenate([np.zeros(pad), y, np.tile(y[ls:], 1 + pad // L)[:pad]]), 6)[pad: pad + ls + L]
    y *= 0.9 / np.abs(y).max()
    loop_rms = float(np.sqrt(np.mean(y[ls:] ** 2)))
    gain = 0.5 if kind == 'dec' else float(np.clip(0.11 / loop_rms, 0.2, 1.2))
    pcm = np.round(y * 32767)
    # is there a click where the loop joins? the sharpest corner at the join against the sharpest corners anywhere in
    # the loop (second difference of the loop laid end to end; about 1 or less means the join is like any other moment)
    lp = pcm[ls:]; tiled = np.concatenate([lp, lp[:4]]); d2 = np.abs(tiled[2:] - 2 * tiled[1:-1] + tiled[:-2])
    step = float(d2[-4:].max() / (np.percentile(d2[:-4], 99.5) + 1))
    meta = dict(rate=round(rate, 3), root=round(f0, 4), loop=ls // 16, gain=round(gain, 3), kind=kind, title=i['title'])
    env = dict(a=i.get('a', 0), tau=round(tau, 3) if tau else 0, r=i.get('r', 0.15 if kind == 'dec' else 0.1))
    for k in ('vib', 'vibRate', 'vibDelay'):
        if k in i: env[k] = i[k]
    line = f"{name:<13} {i['src']:<22} note {i['note']} off {1200 * np.log2(f0 / f_e):+5.0f} c  rate {rate:7.0f}  attack {ls / rate * 1000:4.0f} ms  loop {L:5d} = {K:3d} periods ({L / rate * 1000:4.0f} ms)  tau {tau or 0:4.2f}  join {step:4.2f}"
    return pcm, dict(meta, **env), line


def shot(src: str, note: int, cls: str | None, shelf: list | None = None) -> tuple[np.ndarray, dict, str]:
    s = IDX['shots'][src]
    x = load(s['file'])
    t = int(s['notes'][str(note)] * SR)
    seg = x[max(0, t - int(0.002 * SR)): t + int((s['gap'] - 0.15) * SR)]
    if shelf:                                                # a kit's own tone control on one voice: [corner Hz, dB] high shelf
        S = np.fft.rfft(seg); fr = np.fft.rfftfreq(len(seg), 1 / SR)
        seg = np.fft.irfft(S * 10 ** (shelf[1] / 20 * (fr ** 2 / (fr ** 2 + shelf[0] ** 2))), len(seg))
    pk = np.abs(seg).max()
    if pk < 1e-4:
        return None, None, f'  {src} {note}: silent'
    on = int(np.argmax(np.abs(seg) > 0.01 * pk)); seg = seg[max(0, on - int(0.001 * SR)):]
    longest, floor = SHOT.get(cls, (1.1, 11025))
    e = envelope(seg, 240)
    live = np.where(e > e.max() * 10 ** (-45 / 20))[0]
    n = min(int(longest * SR), int(live[-1]) + int(0.01 * SR) if len(live) else len(seg))
    seg = seg[:n].copy()
    f = int(min(0.012 * SR, n // 4)); seg[-f:] *= np.linspace(1, 0, f) ** 2
    # the lowest rate that keeps 98.5% of the energy, but not below the voice's floor
    S = np.abs(np.fft.rfft(seg)) ** 2; fr = np.fft.rfftfreq(len(seg), 1 / SR); c = np.cumsum(S) / S.sum()
    f985 = fr[int(np.searchsorted(c, 0.985))]
    rate = next((r for r in RATES if r >= floor and r / 2 >= f985 * 1.05), 32000)
    if n / SR > LONG: rate = min(rate, 22050)
    y = resample(seg, rate)
    y = preemph(np.concatenate([np.zeros(64), y, np.zeros(64)]), 8)[64: 64 + len(y)]
    y = np.concatenate([y, np.zeros((-len(y)) % 16)])
    orig = np.abs(y).max()
    y *= 0.9 / orig
    meta = dict(rate=rate, root=0, loop=-1, gain=round(float(orig / 0.9), 4))
    return np.round(y * 32767), meta, f"  {src:<18} {note:3d} {cls or '':<6} rate {rate:5d}  {len(y) / rate * 1000:5.0f} ms  peak {20 * np.log10(pk):+5.1f} dB"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    blob, samples, lines = bytearray(), {}, []

    def add(name: str, pcm: np.ndarray, meta: dict) -> None:
        b = brr(pcm, meta['loop'], name)
        got = decode(b)
        meta['snr'] = round(float(10 * np.log10((pcm ** 2).mean() / (((pcm - got) ** 2).mean() + 1e-9))), 1)
        samples[name] = [len(blob), len(b) // 9, meta['loop'], meta['rate'], meta['root'], meta['gain']]
        blob.extend(b)

    inst = {}
    for name, i in P['instruments'].items():
        pcm, meta, line = instrument(name, i)
        add(name, pcm, meta)
        inst[name] = {k: v for k, v in meta.items() if k in ('title', 'kind', 'a', 'tau', 'r', 'vib', 'vibRate', 'vibDelay')}
        lines.append(line + f"  codec {meta['snr']:4.1f} dB  {samples[name][1] * 9 / 1024:5.1f} KB")
    shots = {}

    made = {}

    def voice(src: str, note: int, cls: str | None, keep: bool = True, shelf: list | None = None):
        key = f"{src}@{note}" + (f"~{shelf[0]}~{shelf[1]}" if shelf else '')
        if key not in made:
            made[key] = shot(src, note, cls, shelf)
        pcm, meta, line = made[key]
        if pcm is None:
            return None
        name = 's_' + src.replace(':', '_') + '_' + str(note) + ('e' if shelf else '')
        if keep and key not in shots:
            lines.append(line); add(name, pcm, meta); shots[key] = (name, meta['gain'])
        return (name, meta['gain'])

    kits = {}
    for kname, k in P['kits'].items():
        v = {}
        for note, cls in P['gm'].items():
            sh = (k.get('share') or {}).get(note)
            own = voice((k.get('over') or {}).get(note, k['src']), int(note), cls, keep=not sh, shelf=(k.get('shelf') or {}).get(note))
            if own is None: continue
            name, gain, rel = own[0], own[1], 1.0
            if sh:                                               # another kit's recording of this voice, at this kit's own level
                other = P['kits'][sh]
                o = voice((other.get('over') or {}).get(note, other['src']), int(note), cls)
                if o: name, rel = o[0], gain / o[1]
            # the kit's balance against its snare, from tools/drumvet (dB per voice; see spc_palette.json)
            v[note] = [name, round(rel * 10 ** ((k.get('trim') or {}).get(note, 0) / 20), 3), cls]
        kits['kit_' + kname] = dict(title=k['title'], voices=v)
    for pname, s in P['perc'].items():
        v = {}
        for note in s['notes']:
            o = voice(s['src'], note, None)
            if o: v[str(note)] = [o[0], 1.0, '']
        kits[pname] = dict(title=s['title'], voices=v)
    (OUT / 'bank.brr').write_bytes(bytes(blob))
    (OUT / 'bank.json').write_text(json.dumps(dict(v=1, samples=samples, instruments=inst, kits=kits), separators=(',', ':')))
    # the names the page shows for each voice
    names = {n: i['title'] for n, i in inst.items()} | {n: k['title'] for n, k in kits.items()}
    (ROOT / 'js' / 'voices.js').write_text('// The 16-bit band\'s voices by name, written by tools/build_spc.py from tools/spc_palette.json.\nexport const VOICES = '
                                           + json.dumps(names, ensure_ascii=False, indent=1).replace('\n ', ' ').replace('\n}', ' }') + ';\n')
    Path('/tmp/spc/build.log').write_text('\n'.join(lines) + '\n')
    for l in lines:
        if not l.startswith('  '): print(l)
    print(f"{len(inst)} instruments, {len(kits)} kits and sets, {len(samples)} samples, {len(blob) / 1024:.0f} KB of BRR ({len(blob) / 9 * 16 / 1000:.0f} thousand samples)")


if __name__ == '__main__':
    main()
