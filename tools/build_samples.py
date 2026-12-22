#!/usr/bin/env python3
"""Build the sampled instruments in instruments/samples/ from CC0 libraries.

Every source here is CC0 (public domain): Karoryfer's Growlybass, Meatbass, Big Rusty Drums and Unruly Drums, and
the Versilian Community Sample Library (Steinway B, claps). Each set is a folder of short mono MP3s and a map.json
that instruments/sampler.js reads.

    SAMPLE_SRC=/path/to/clones python3 -I tools/build_samples.py [set ...]

SAMPLE_SRC holds blob-less clones of github.com/sfzinstruments/karoryfer.{growlybass,meatbass,big-rusty-drums,
unruly-drums} (as k-<name>) and github.com/sgossner/VCSL (as VCSL); files are checked out on demand.

What happens to a sample: decode at 48 kHz, mix the microphones (close and overhead, as an engineer would),
find the true pitch of pitched samples (so a library's octave naming cannot put a note in the wrong place), trim
the silence before the onset, cut the tail where it falls under -60 dB or at the set's length limit with a fade,
normalise the whole set by one gain (so velocity layers keep their real loudness relations), encode.
Three kits are also made by treatment: 'linn' (8-bit companded at 28 kHz, as the early PCM drum machines),
'sp' (12-bit at 26 kHz, as the late-80s sampling drum machines) and 'gated' (the 80s gated room on snare and toms).
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 48000
SRC = Path(os.environ.get('SAMPLE_SRC', '/home/claude/dl/src'))
OUT = Path(__file__).resolve().parent.parent / 'instruments' / 'samples'
_tree: dict[str, list[str]] = {}


def tree(repo: str) -> list[str]:
    if repo not in _tree:
        out = subprocess.run(['git', '-C', str(SRC / repo), '-c', 'core.quotepath=off', 'ls-tree', '-r', '--name-only', 'HEAD'], capture_output=True, text=True, check=True).stdout
        _tree[repo] = out.splitlines()
    return _tree[repo]


def fetch(repo: str, paths: list[str]) -> None:
    """Write the wanted files straight from the repository's objects: a checkout would apply the repo's own
    end-of-line rules, and one library marks every file as text, which corrupts its audio."""
    for p in paths:
        dst = SRC / repo / p
        if dst.exists() and dst.stat().st_size > 0 and (dst.parent / ('.raw-' + dst.name)).exists():
            continue
        dst.parent.mkdir(parents=True, exist_ok=True)
        with open(dst, 'wb') as f:
            subprocess.run(['git', '-C', str(SRC / repo), 'cat-file', 'blob', 'HEAD:' + p], check=True, stdout=f)
        (dst.parent / ('.raw-' + dst.name)).touch()


def load(repo: str, path: str) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC / repo / path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def mix(parts: list[tuple[np.ndarray, float]]) -> np.ndarray:
    n = max(len(x) for x, _ in parts)
    y = np.zeros(n)
    for x, g in parts:
        y[:len(x)] += g * x
    return y


def f0(x: np.ndarray) -> float:
    """Fundamental by normalised autocorrelation over a steady stretch (skips the attack), 25-2000 Hz."""
    a = int(0.06 * SR)
    seg = x[a:a + int(0.35 * SR)]
    if len(seg) < 4096:
        seg = x[:int(0.35 * SR)]
    seg = seg - seg.mean()
    n = len(seg)
    spec = np.fft.rfft(seg, 2 * n)
    ac = np.fft.irfft(spec * np.conj(spec))[:n]
    ac /= ac[0] + 1e-12
    lo, hi = int(SR / 2000), int(SR / 25)
    neg = np.nonzero(ac[lo:hi] < 0)[0]                     # search past the first dip, so the attack's hiss cannot win
    lo = lo + (int(neg[0]) if len(neg) else 0)
    lag = lo + int(np.argmax(ac[lo:hi]))
    # prefer the shortest lag that is nearly as good (avoids reading an octave low)
    for d in range(2, 5):
        cand = lag // d
        if cand >= lo:
            w = 6
            j = cand - w + int(np.argmax(ac[cand - w:cand + w]))
            if ac[j] > 0.86 * ac[lag]:
                lag = j
    return SR / lag


def midi_of(hz: float) -> float:
    return 69 + 12 * np.log2(hz / 440)


def prep(x: np.ndarray, maxlen: float, fade: float = 0.25, pre: float = 0.002, onset: float = 0.02) -> np.ndarray:
    """onset: the share of the peak that counts as the note starting. A picked guitar needs a high one: the pick
    rests on the string for 15 to 20 ms before it lets go, and it is the letting go that belongs on the beat."""
    pk = np.max(np.abs(x)) + 1e-12
    on = int(np.argmax(np.abs(x) > onset * pk))
    x = x[max(0, on - int(pre * SR)):].copy()
    if onset > 0.05:
        k = min(len(x), int(0.001 * SR))
        x[:k] *= np.linspace(0, 1, k)
    env = np.abs(x)
    thr = pk * 10 ** (-60 / 20)
    above = np.nonzero(env > thr)[0]
    end = min(len(x), int(maxlen * SR), (above[-1] + int(0.05 * SR)) if len(above) else len(x))
    x = x[:end].copy()
    f = min(int(fade * SR), len(x) // 3)
    if f > 0:
        x[-f:] *= 0.5 * (1 + np.cos(np.linspace(0, np.pi, f)))
    return x


def encode(x: np.ndarray, path: Path, kbps: int) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', str(path)],
                   input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)


def resample(x: np.ndarray, sr_from: int, sr_to: int) -> np.ndarray:
    n = int(round(len(x) * sr_to / sr_from))
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)


def lowpass(x: np.ndarray, hz: float) -> np.ndarray:
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (f / hz) ** 8)
    return np.fft.irfft(X, len(x))


def crush(x: np.ndarray, rate: int, bits: int, mu: bool) -> np.ndarray:
    """An early PCM drum machine: band-limit, sample at its rate with no anti-alias filter on the way out, quantise."""
    y = resample(lowpass(x, rate * 0.45), SR, rate)
    pk = np.max(np.abs(y)) + 1e-12
    y = y / pk
    q = 2 ** (bits - 1) - 1
    if mu:
        m = 255.0
        c = np.sign(y) * np.log1p(m * np.abs(y)) / np.log1p(m)
        c = np.round(c * q) / q
        y = np.sign(c) * ((1 + m) ** np.abs(c) - 1) / m
    else:
        y = np.round(y * q) / q
    idx = np.floor(np.arange(int(len(y) * SR / rate)) * rate / SR).astype(int)      # zero-order hold back up
    return y[np.minimum(idx, len(y) - 1)] * pk


def gated_room(x: np.ndarray, length: float = 0.32, amount: float = 0.9, seed: int = 7) -> np.ndarray:
    """The 80s gated room: a dense, bright reverb cut off flat by a noise gate."""
    r = np.random.default_rng(seed)
    n = int(length * SR)
    ir = r.standard_normal(n) * np.exp(-np.linspace(0, 1.2, n))
    ir[-int(0.02 * SR):] *= np.linspace(1, 0, int(0.02 * SR))
    ir = lowpass(ir, 7000)
    ir /= np.sqrt(np.sum(ir ** 2))
    wet = np.fft.irfft(np.fft.rfft(x, len(x) + n) * np.fft.rfft(ir, len(x) + n), len(x) + n)
    y = np.concatenate([x, np.zeros(n)]) + amount * wet * (np.max(np.abs(x)) / (np.max(np.abs(wet)) + 1e-12))
    return y


# ------------------------------------------------------------------------------------------------- pitched sets
NOTE = {'c': 0, 'c#': 1, 'db': 1, 'd': 2, 'd#': 3, 'eb': 3, 'e': 4, 'f': 5, 'f#': 6, 'gb': 6, 'g': 7, 'g#': 8, 'ab': 8, 'a': 9, 'a#': 10, 'bb': 10, 'b': 11}


def named(path: str) -> int:
    m = re.search(r'(?:^|[/_])([A-Ga-g](?:#|b)?)(-?\d)[_.]', path)
    return 12 * (int(m.group(2)) + 1) + NOTE[m.group(1).lower()] if m else None


def pitched(name: str, repo: str, pick: list[tuple[str, int]], maxlen, kbps: int, release: float, title: str, src: str, lo: float = 0, hi: float = 127, onset: float = 0.02, pre: float = 0.002, even: float = 0) -> dict:
    """pick: (path, velocity-top). The note name gives the root; the measured pitches decide which octave the
    library's naming means (a majority vote, so one misread sample cannot move the set)."""
    fetch(repo, [p for p, _ in pick])
    out, zones, xs = OUT / name, {}, []
    for p, top in pick:
        x = load(repo, p)
        xs.append((p, top, x, named(p), midi_of(f0(x))))
    nm = [(n, d) for _, _, _, n, d in xs if n is not None]
    shift = 12 * int(np.median([round((d - n) / 12) for n, d in nm])) if nm else 0
    bad = sum(1 for n, d in nm if abs(d - (n + shift)) > 0.6)
    print(f'{name}: library octave {"+" if shift >= 0 else ""}{shift // 12}, {bad} of {len(nm)} named samples measured off their name (kept by name); {len(xs) - len(nm)} unnamed, placed by measured pitch')
    for p, top, x, n, d in xs:
        root = n + shift if n is not None else int(round(d))
        if root < lo or root > hi:
            continue
        ml = maxlen(root) if callable(maxlen) else maxlen
        zones.setdefault(root, []).append((top, prep(x, ml, pre=pre, onset=onset)))
    if even > 0:
        # level the notes against each other (a direct-recorded guitar is far louder on its low strings): each
        # root moves most of the way to the middle loudness, and its dynamic layers move together
        loud = {r: max(float(np.sqrt(np.mean(x[:SR] ** 2))) for _, x in z) for r, z in zones.items()}
        mid = float(np.median(list(loud.values())))
        for r, z in zones.items():
            g = float(np.clip((mid / loud[r]) ** even, 0.35, 4))
            zones[r] = [(top, x * g) for top, x in z]
    gain = 0.89 / max(np.max(np.abs(x)) for z in zones.values() for _, x in z)
    roots = sorted(zones)
    m = {'title': title, 'source': src, 'license': 'CC0 1.0', 'kind': 'pitched', 'release': release, 'zones': []}
    for i, r in enumerate(roots):
        layers = {}
        for top, x in sorted(zones[r], key=lambda t: t[0]):
            f = f'{r}_{top}_{len(layers.get(top, []))}.mp3'
            encode(x * gain, out / f, kbps)
            layers.setdefault(top, []).append(f)
        m['zones'].append({'root': r, 'layers': [{'top': t, 'files': fs} for t, fs in sorted(layers.items())]})
    (out / 'map.json').write_text(json.dumps(m, indent=1))
    print(f'{name}: {len(roots)} roots {roots[0]}..{roots[-1]}, {sum(len(l["files"]) for z in m["zones"] for l in z["layers"])} files')
    return m


# Sets whose recordings sit off equal temperament: a recorded bari sax that plays sharp, single-take bass notes, and
# kalimba and mbira tines tuned the African way. Each file gets its measured offset in cents, and the sampler plays it
# back by that much lower, so every note lands on the song's pitch. comb: harmonic sounds, fitted on eight partials;
# peak: tines and bars, whose overtones are not harmonic, so only the fundamental counts. Piano stays as recorded
# (its top octaves are stretched on purpose), and timpani and bells have no single partial to trust.
RETUNE = {'pbass': 'comb', 'pbassmute': 'comb', 'pickbass': 'comb', 'dantranh': 'comb', 'eguitar': 'comb', 'eguitarmute': 'comb', 'jazzguitar': 'comb', 'ebass': 'comb', 'ebassmute': 'comb', 'upright': 'comb', 'barisax': 'comb', 'harmonica': 'comb', 'kalimba': 'peak', 'mbira': 'peak', 'balafon': 'peak'}


def decoded(path: Path) -> np.ndarray:
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(np.float64)


def cents_off(x: np.ndarray, root: int, how: str) -> float:
    """How far a sample sits from its root, in cents (positive = sharp)."""
    a = int(0.05 * SR)
    seg = x[a:a + int(0.8 * SR)]
    if len(seg) < 8192:
        seg = x[:int(0.8 * SR)]
    seg = (seg - seg.mean()) * np.hanning(len(seg))
    n = 1 << 19
    mag = np.abs(np.fft.rfft(seg, n))
    f0r = 440 * 2 ** ((root - 69) / 12)
    if how == 'peak':
        f = np.fft.rfftfreq(n, 1 / SR)
        m = (f > f0r * 2 ** (-1.1 / 12)) & (f < f0r * 2 ** (1.1 / 12))
        i = int(np.argmax(np.where(m, mag, 0)))
        la, lb, lc = np.log(mag[i - 1:i + 2] + 1e-12)
        return float(1200 * np.log2((i + 0.5 * (la - lc) / (la - 2 * lb + lc)) * SR / n / f0r))
    lg = np.log(mag + 1e-9)

    def fit(c: float) -> float:
        f = f0r * 2 ** (c / 1200)
        ks = [k for k in range(1, 9) if k * f < 5000]
        w = [k ** -0.3 for k in ks]
        return sum(wk * lg[int(round(k * f * n / SR))] for k, wk in zip(ks, w)) / sum(w)
    c = max(np.arange(-100, 100.5, 1.0), key=fit)
    c = float(max(np.arange(c - 1, c + 1.01, 0.1), key=fit))
    # trust the fit only when the partials agree with it: a short muted thud has no steady pitch to correct
    hz = np.fft.rfftfreq(n, 1 / SR)
    devs = []
    for k in range(1, 9):
        if k * f0r > 5000:
            break
        m = (hz > k * f0r * 2 ** (-1 / 12)) & (hz < k * f0r * 2 ** (1 / 12))
        i = int(np.argmax(np.where(m, mag, 0)))
        if mag[i] > 3 * np.median(mag[m]):
            devs.append(1200 * np.log2(hz[i] / (k * f0r)))
    if len(devs) < 3:
        return float('nan')
    md = float(np.median(devs))
    return c if np.median(np.abs(np.array(devs) - md)) < 15 and abs(c - md) < 15 else float('nan')


def retune(name: str) -> None:
    """Each file is measured on its own: velocity layers and round robins of one note were separate takes."""
    out = OUT / name
    m = json.loads((out / 'map.json').read_text())
    for z in m['zones']:
        z.pop('cents', None)
        for lay in z['layers']:
            cs = [cents_off(decoded(out / f), z['root'], RETUNE[name]) for f in lay['files']]
            cs = [0 if c != c else round(c) for c in cs]               # nan: no steady pitch, left as recorded
            if any(abs(c) >= 5 for c in cs):
                lay['cents'] = [c if abs(c) >= 5 else 0 for c in cs]
            else:
                lay.pop('cents', None)
    (out / 'map.json').write_text(json.dumps(m, indent=1))
    print(f'{name}: retuned', {z['root']: [c for lay in z['layers'] for c in lay.get('cents', [0] * len(lay['files']))] for z in m['zones']})


def guitars() -> None:
    """Electric guitars recorded straight from the pickups (no amplifier), so the amp in instruments/guitar.js
    shapes them: a bright solid-body and a dark hollow-body with flatwound strings. Every third semitone,
    three dynamics, two takes of the louder ones."""
    vel = {'p': 60, 'mf': 100, 'f': 127}
    bg = tree('k-bg-guitars')
    roots = sorted({m.group(1) for p in bg if (m := re.match(r'Samples/black/ord/twang_([a-g]b?\d)_f_rr1\.wav', p))}, key=lambda n: named('x/' + n + '_.wav') or 0)[::3]
    pick = [(f'Samples/black/ord/twang_{n}_{d}_rr{r}.wav', vel[d]) for n in roots for d, rrs in (('f', (1, 2)), ('mf', (1, 2)), ('p', (1,))) for r in rrs]
    pitched('eguitar', 'k-bg-guitars', [q for q in pick if q[0] in bg], 5.0, 112, 0.08, 'Electric guitar, solid body, recorded direct', 'Black And Green Guitars by Karoryfer Lecolds, CC0', onset=0.25, pre=0.004, even=0.8)
    st = [(f'Samples/black/stac/staccato_{n}_rr{r}.wav', 127) for n in roots for r in (1, 2, 3)]
    pitched('eguitarmute', 'k-bg-guitars', [q for q in st if q[0] in bg], 0.8, 112, 0.04, 'Electric guitar, muted staccato', 'Black And Green Guitars by Karoryfer Lecolds, CC0', onset=0.25, pre=0.004, even=0.8)
    em = tree('k-emilyguitar')
    pick = [(p, vel[m.group(1)]) for p in em if (m := re.match(r'notes/[a-g]b?\d_(p|mf|f)_rr([12])\.wav', p)) and not (m.group(1) == 'p' and m.group(2) == '2')]
    pitched('jazzguitar', 'k-emilyguitar', pick, 4.0, 96, 0.1, 'Electric guitar, hollow body, flatwound strings, recorded direct', 'Emilyguitar by Karoryfer Lecolds, CC0', onset=0.25, pre=0.004, even=0.8)


# ---------------------------------------------------------------------------------------------------------------
# Hand percussion, a marching kit and a rack of snares: voices gathered by file-name pattern from libraries whose
# folders are laid out in other ways than the drum kits above.
DYN = {'pp': 1, 'p': 2, 'mp': 3, 'mf': 4, 'f': 5, 'ff': 6, 'fff': 7}


def voice(repo: str, folder: str, pattern: str | None = None, files: list[list[str]] | None = None, maxlen: float = 1.2, notes: list[int] = (), want: int = 3, rr: int = 2,
          mics: dict[str, float] | None = None, choke: str | None = None, boost: float = 1.0) -> dict:
    """pattern: a regex on the file name with optional named groups v (velocity: a number or pp..fff), r (round
    robin) and m (microphone, weighed by mics). files: the layers spelled out, softest first, each a list of takes.
    boost: a quiet recording (a shaker beside a conga) is raised before it is encoded, so it is not stored 30 dB down."""
    if files is not None:
        layers = [(i + 1, [[(f'{folder}/{f}', boost)] for f in takes[:max(rr, 1)]]) for i, takes in enumerate(files)]
    else:
        by: dict[int, dict[str, list]] = {}
        for pth in tree(repo):
            if not pth.startswith(folder + '/'):
                continue
            m = re.fullmatch(pattern + r'\.(?:wav|flac)', pth[len(folder) + 1:])
            if not m:
                continue
            g = m.groupdict()
            v = g.get('v') or '1'
            vl = DYN[v] if v in DYN else int(v)
            mic = g.get('m')
            if mics is not None and mic not in mics:
                continue
            by.setdefault(vl, {}).setdefault(g.get('r') or '1', []).append((pth, (mics[mic] if mics else 1.0) * boost))
        vls = sorted(by)
        if not vls:
            raise SystemExit(f'nothing for {repo} {folder} {pattern}')
        chosen = sorted({vls[round(i * (len(vls) - 1) / max(1, want - 1))] for i in range(want)})
        layers = [(vl, [by[vl][r] for r in sorted(by[vl])[:rr]]) for vl in chosen]
    return {'repo': repo, 'layers': layers, 'maxlen': maxlen, 'notes': list(notes), **({'choke': choke} if choke else {})}


V, SW, FS = 'VCSL', 'k-swirly-drums', 'k-frankensnare'
MEM, IDI = 'Membranophones/Struck Membranophones', 'Idiophones/Struck Idiophones'
VR = r'_v(?P<v>\d)_rr(?P<r>\d)'


def handperc() -> None:
    """Congas, bongos, darbuka, frame drums, cajon, djembe and the small percussion of a Latin, African or Middle
    Eastern band, each with soft-to-loud layers and alternating takes so a pattern never repeats one recording."""
    c, bo, da, fr, ca = MEM + '/Conga', MEM + '/Bongos', MEM + '/Darbuka', MEM + '/Frame Drum', IDI + '/Cajon'
    vs = {
        'tumba': voice(V, c, 'Tumba_HitN' + VR + '_Sum', notes=[60], boost=3), 'tumbaMute': voice(V, c, 'Tumba_HitFM' + VR + '_Sum', notes=[61]),
        'conga': voice(V, c, 'Conga_HitN' + VR + '_Sum', notes=[62]), 'congaMute': voice(V, c, 'Conga_HitFM' + VR + '_Sum', notes=[63]),
        'quinto': voice(V, c, 'Quinto_HitN' + VR + '_Sum', notes=[64]), 'quintoMute': voice(V, c, 'Quinto_HitFM1' + VR + '_Sum', notes=[65]),
        'bongoL': voice(V, bo, 'BongoL_Hit1' + VR + '_Mid', notes=[66]), 'bongoLMute': voice(V, bo, 'BongoL_HitMuted2' + VR + '_Mid', notes=[67]),
        'bongoH': voice(V, bo, 'BongoH_Hit1' + VR + '_Mid', notes=[68]), 'bongoHMute': voice(V, bo, 'BongoH_HitMuted1' + VR + '_Mid', notes=[69]),
        # the darbuka's strokes from the deep open dum to the sharp tek at the rim (ordered by how bright they measure)
        'dum': voice(V, da, r'Darbuka_1_hit_vl(?P<v>\d)_rr(?P<r>\d)', notes=[70]), 'dumMute': voice(V, da, r'Darbuka_4_hit_vl(?P<v>\d)_rr(?P<r>\d)', notes=[71]),
        'darMid': voice(V, da, r'Darbuka_5_hit_vl(?P<v>\d)_rr(?P<r>\d)', notes=[72]), 'ka': voice(V, da, r'Darbuka_3_hit_vl(?P<v>\d)_rr(?P<r>\d)', notes=[73]),
        'tek': voice(V, da, r'Darbuka_2_hit_vl(?P<v>\d)_rr(?P<r>\d)', notes=[74]),
        'cajonBass': voice(V, ca, r'Cajon_hit3_(?P<v>pp|p|mp|mf|f|ff|fff)_rr(?P<r>\d)', notes=[75]), 'cajonLow': voice(V, ca, r'Cajon_hit2_(?P<v>pp|p|mp|mf|f|ff|fff)_rr(?P<r>\d)', notes=[76]),
        'cajonSlap': voice(V, ca, r'Cajon_hit1_(?P<v>pp|p|mp|mf|f|ff|fff)_rr(?P<r>\d)', notes=[77]),
        'frame': voice(V, fr, 'HDrumL_Hit' + VR + '_Sum', maxlen=1.8, notes=[78]), 'frameMute': voice(V, fr, 'HDrumL_HitMuted' + VR + '_Sum', notes=[79]),
        'frameS': voice(V, fr, 'HDrumS_Hit' + VR + '_Sum', maxlen=1.5, notes=[80]), 'frameSMute': voice(V, fr, 'HDrumS_HitMuted' + VR + '_Sum', notes=[81]),
        'djembe': voice(SW, 'Samples/djembe', r'djembe_vl(?P<v>\d+)_rr(?P<r>\d)', want=4, notes=[82]),
        'clave': voice(V, IDI + '/Claves', r'Claves1_Hit_v(?P<v>\d)_rr1_Mid', maxlen=0.6, notes=[83]),
        'cowbell': voice(V, IDI + '/Cowbells', r'Cowbell1_Normal_v(?P<v>\d)_rr1_Mid', notes=[84]), 'cowbellMute': voice(V, IDI + '/Cowbells', r'Cowbell1_Muted_v(?P<v>\d)_rr1_Mid', maxlen=0.6, notes=[85]),
        'agogoH': voice(V, IDI + '/Agogo Bells', r'Agogo_High_v(?P<v>\d)_rr1_Mid', notes=[86], boost=3), 'agogoL': voice(V, IDI + '/Agogo Bells', r'Agogo_Low_v(?P<v>\d)_rr1_Mid', notes=[87], boost=4),
        'guiro': voice(V, IDI + '/Guiro', files=[['Guiro_Med_rr1_Mid.wav', 'Guiro_Slow_rr2_Mid.wav', 'Legacy/guiro_long.wav']], rr=3, maxlen=0.9, notes=[88], boost=16),
        'guiroShort': voice(V, IDI + '/Guiro', files=[['Guiro_Hit_rr1_Mid.wav', 'Guiro_Hit_rr2_Mid.wav', 'Guiro_Fast_rr1_Mid.wav', 'Legacy/guiro_short2.wav']], rr=4, maxlen=0.4, notes=[89], boost=8),
        'cabasa': voice(V, IDI + '/Cabasa', r'Cabasa1_Hit_rr(?P<r>\d)_Mid', maxlen=0.4, notes=[90], boost=6),
        'shakerDown': voice(V, IDI + '/Shaker, Small', r'Mid_ShakerHighFaster_Down_rr(?P<r>\d)', maxlen=0.4, notes=[91], boost=16),
        'shakerUp': voice(V, IDI + '/Shaker, Small', r'Mid_ShakerHighFaster_Up_rr(?P<r>\d)', maxlen=0.4, notes=[92], boost=8),
        'tamb': voice(V, IDI + '/Tambourine 1', r'Tamb1_Hit_v(?P<v>\d)_rr1_Mid', maxlen=0.7, notes=[93]), 'tambShake': voice(V, IDI + '/Tambourine 1', r'Tamb1_Shake_rr(?P<r>\d)_Mid', maxlen=0.6, notes=[94], boost=4),
        'claps': voice(V, IDI + '/Claps', r'Clap_rr(?P<r>\d)', rr=6, maxlen=0.6, notes=[95]), 'clap': voice(V, IDI + '/Claps', r'SoloClap_vl(?P<v>\d)', want=4, maxlen=0.5, notes=[96]),
        'triangle': voice(V, IDI + '/Triangles', files=[['Legacy/1/triangle1_hit_pp.wav'], ['Legacy/1/triangle1_hit_mp.wav', 'Legacy/1/triangle1_hit_mp_pt3.wav'], ['Legacy/1/triangle1_hit_mf_pt2.wav']], maxlen=1.6, notes=[97], boost=4),
        'triangleMute': voice(V, IDI + '/Triangles', files=[['Legacy/1/triangle1_hit_pp_muted.wav'], ['Legacy/1/triangle1_hit_mp_muted1.wav', 'Legacy/1/triangle1_hit_mp_muted2.wav']], maxlen=0.4, notes=[98], boost=3),
    }
    kit('handperc', 'Hand drums and small percussion', 'VCSL by Versilian Studios and contributors (CC0); djembe from Swirly Drums by Karoryfer Lecolds (CC0)', vs)


def marching() -> None:
    """A drum line: a rope-tensioned field snare, a marching bass drum and a pair of clash cymbals. There is no
    hi-hat in a parade, so the notes a kit would put on one are soft taps on the snare, as the drum line plays them."""
    rs = MEM + '/Snare Drum, Rope Tension'
    mk = {'beater': 1.0, 'reso': 0.7}
    taps = voice(V, rs, r'(?:Hi|Low)/RopeSnare_hi_sn_Main_vl(?P<v>[12])_rr(?P<r>\d)', want=2, maxlen=0.5)
    vs = {
        'kick': voice(SW, 'Samples/marching_kick', r'marching_kick_vl(?P<v>\d+)_rr(?P<r>\d)_(?P<m>beater|reso)', mics=mk, want=4, maxlen=1.0, notes=[35, 36]),
        'snare': voice(V, rs, r'(?:Hi|Low)/RopeSnare_hi_sn_Main_vl(?P<v>\d)_rr(?P<r>\d)', want=4, maxlen=1.0, notes=[38, 40]),
        'rim': voice(V, rs, r'RopeSnare_sidestick_Main_vl(?P<v>\d)_rr(?P<r>\d)', maxlen=0.4, notes=[37]),
        'clap': voice(V, rs, r'RopeSnare_stick_Main_vl(?P<v>\d)_rr(?P<r>\d)', maxlen=0.3, notes=[39]),
        'chh': {**taps, 'notes': [42]}, 'phh': {**taps, 'notes': [44]}, 'ohh': {**voice(V, rs, r'(?:Hi|Low)/RopeSnare_low_tsn_Main_vl(?P<v>[12])_rr(?P<r>\d)', want=2, maxlen=0.6), 'notes': [46]},
        'ride': {**taps, 'notes': [51, 53, 59]},
        'tomL': voice(V, rs, r'(?:Hi|Low)/RopeSnare_low_ns_Main_vl(?P<v>\d)_rr(?P<r>\d)', maxlen=1.0, notes=[41, 43, 45]),
        'tomH': voice(V, rs, r'(?:Hi|Low)/RopeSnare_low_sn_Main_vl(?P<v>\d)_rr(?P<r>\d)', maxlen=1.0, notes=[47, 48, 50]),
        'crash': voice(V, IDI + '/Clash Cymbals 1', files=[['cymbal_crash1_pp1.wav', 'cymbal_crash1_pp2.wav'], ['cymbal_crash1_mf1.wav', 'cymbal_crash1_mf2.wav'], ['cymbal_crash1_ff2.wav', 'cymbal_crash1_ff3.wav']], maxlen=2.6, notes=[49, 52, 55, 57]),
    }
    kit('marching', 'Field drums (rope-tension snare, marching bass drum, clash cymbals)', 'Rope-tension snare and clash cymbals from VCSL (CC0); marching bass drum from Swirly Drums by Karoryfer Lecolds (CC0)', vs)
    # the modern corps: the rope drum is deep and dark, so this line has a deep metal snare in its place, the rope
    # drum with its snares off for the tenors, and soft taps on that same snare where a kit would have a hi-hat
    fm = {'top': 1.0, 'btm': 0.35, 'oh': 0.5}
    tap = voice(FS, 'Samples/14a_basic', r'(?P<m>top|btm|oh)/sn_vl(?P<v>[123])_rr(?P<r>\d)', mics=fm, want=2, maxlen=0.5)
    line = {**vs, 'snare': {**piece(FS, 'Samples/14a_basic', 'sn', fm, 4, 2, 1.0), 'notes': [38, 40]}, 'rim': {**piece(FS, 'Samples/14a_basic', 'ss', fm, 2, 2, 0.5), 'notes': [37]},
            'chh': {**tap, 'notes': [42]}, 'phh': {**tap, 'notes': [44]}, 'ohh': {**voice(FS, 'Samples/14a_basic', r'(?P<m>top|btm|oh)/sn_vl(?P<v>[45])_rr(?P<r>\d)', mics=fm, want=2, maxlen=0.6), 'notes': [46]},
            'ride': {**tap, 'notes': [51, 53, 59]}, 'clap': {**piece(FS, 'Samples/14a_rimshot', 'sr', fm, 3, 2, 1.0), 'notes': [39]}}   # the accent a kit claps is a rimshot here
    kit('drumline', 'Marching drum line (corps snare, tenors, bass drum, clash cymbals)', 'Snare from Frankensnare and bass drum from Swirly Drums, both by Karoryfer Lecolds (CC0); tenors and clash cymbals from VCSL (CC0)', line)


# A rack of other snare drums. A style's kit can swap one in for its own snare (and its cross-stick): the drum itself
# changes, which tuning and equalising one snare cannot do.
SNARES = {
    'snare_small': ('10_basic', 'sn', '10_basic', '10 x 6 inch ash: small, high and short'),
    'snare_piccolo': ('12_basic', 'sn', '12_basic', '12 x 5 inch steel: bright, ringing crack'),
    'snare_maple': ('14d_basic', 'sn', '14d_basic', '14 x 5 inch maple: the all-round snare'),
    'snare_dead': ('14p_muted', 'sm', '14p_basic', '14 x 6.5 inch maple, muted: the dry, fat snare of the 1970s'),
    'snare_deep': ('14a_basic', 'sn', '14a_basic', '14 x 8 inch aluminium: deep and loud'),
    'snare_tamb': ('13b_tamb', 'sn', '13b_basic', '13 x 9 inch birch with a tambourine on the head'),
}


def snares() -> None:
    mics = {'top': 1.0, 'btm': 0.35, 'oh': 0.5}
    for name, (folder, art, ssfolder, what) in SNARES.items():
        vs = {'snare': {**piece(FS, 'Samples/' + folder, art, mics, 4, 2, 1.0), 'notes': [38, 40]}}
        try:
            vs['rim'] = {**piece(FS, 'Samples/' + ssfolder, 'ss', mics, 2, 2, 0.5), 'notes': [37]}
        except SystemExit:
            pass
        kit(name, 'Snare drum, ' + what, 'Frankensnare by Karoryfer Lecolds (CC0)', vs)


# ---------------------------------------------------------------------------------------------------------------
# The Javanese gamelan of Casa da Musica, Porto (Digitopia, Artistic License 2.0): one recording of every bar, pot
# and gong in both tunings. Here the two tunings are pooled as one supply of bronze: each recording is placed at the
# equal-tempered note nearest its measured pitch and carries its offset in cents, so the sampler plays any note the
# song asks for, in the song's own tuning, from the nearest bar.
GAM = 'cdm-gamelan'
# the pitch of each scale degree in the slenthem's octave (Hz, measured): a file's name says which degree it is, and
# the fundamental is looked for at that pitch in every octave, since on bars and pots an overtone is often louder
GAM_PL = {1: 141.0, 2: 153.0, 3: 167.8, 4: 197.3, 5: 210.2, 6: 225.9, 7: 245.2}
GAM_SL = {1: 130.0, 2: 150.4, 3: 171.3, 5: 198.6, 6: 225.6}


def gam_files(folder: str, pattern: str) -> list[str]:
    return sorted(p for p in tree(GAM) if '/' + folder + '/' in p and re.fullmatch(pattern + r'\.wav', p.rsplit('/', 1)[1]))


def gam_spectrum(x: np.ndarray):
    env = np.abs(x)
    on = int(np.argmax(env > 0.1 * env.max()))
    # read the pitch while the note is still above the room: a wooden bar is gone in a third of a second, a gender rings for ten
    blocks = np.array([env[i:i + 2205].max() for i in range(on, len(x) - 2205, 2205)])
    gone = next((i for i, v in enumerate(blocks) if v < env.max() * 10 ** (-35 / 20)), len(blocks)) * 0.05
    seg = x[on + int(0.04 * SR):on + int(min(1.5, max(0.3, gone)) * SR)]
    n = 1 << 18
    mag = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
    hz = np.fft.rfftfreq(n, 1 / SR)

    def peak_near(f: float, cents: float) -> tuple[float, float]:
        lo, hi = np.searchsorted(hz, [f * 2 ** (-cents / 1200), f * 2 ** (cents / 1200)])
        k = lo + int(np.argmax(mag[lo:hi]))
        a, b, c = np.log(mag[k - 1:k + 2] + 1e-18)
        return float(mag[k]), float((k + 0.5 * (a - c) / (a - 2 * b + c + 1e-18)) * SR / n)
    return mag, hz, peak_near


def gam_name(stem: str):
    """(instrument letters, degree's pitch in the slenthem's octave, octave marks) from a name like SBSL1h or GPL6ll."""
    m = re.fullmatch(r'([A-Za-z]+?)(PL|SL)(\d)([lh]*)s?[fp]?', stem)
    return (m.group(1), (GAM_PL if m.group(2) == 'PL' else GAM_SL)[int(m.group(3))], m.group(4).count('h') - m.group(4).count('l')) if m else None


def gam_pitches(xs: dict[str, np.ndarray]) -> dict[str, float]:
    """The fundamental of each recording in Hz. On bars and pots an overtone, or the thump of the frame, is often
    the loudest thing in the sound, so the name decides where to look: the scale degree gives the pitch, the marks
    (l, h, hh) give the octave against the instrument's unmarked bars, and those are placed by a vote of their
    strongest partials. The big gongs have no degree: they take their strongest partial under 400 Hz."""
    spec = {k: gam_spectrum(x) for k, x in xs.items()}
    votes: dict[str, list[int]] = {}
    for k in xs:
        nm = gam_name(k)
        if nm and nm[2] == 0:
            cands = [(spec[k][2](nm[1] * 2 ** o, 100)[0], o) for o in range(-1, 5) if 60 < nm[1] * 2 ** o < 4500]
            votes.setdefault(nm[0], []).append(max(cands)[1])
    base = {i: int(np.median(v)) for i, v in votes.items()}
    out = {}
    for k in xs:
        nm = gam_name(k)
        mag, hz, peak_near = spec[k]
        if nm and nm[0] in base and not (k.startswith('GK') and nm[2]):        # the two low kempul do not sit where their names say
            out[k] = peak_near(nm[1] * 2 ** (base[nm[0]] + nm[2]), 100)[1]       # the degrees are at least 110 cents apart, and an instrument's octaves run up to 95 cents wide of the slenthem's
        else:
            lo, hi = np.searchsorted(hz, [40, 400])
            out[k] = peak_near(float(hz[lo + int(np.argmax(mag[lo:hi]))]), 30)[1]
    for k in list(out):                      # a gong struck softly is the same gong: it takes the pitch read from the hard stroke
        if k.endswith('p') and k[:-1] + 'f' in out:
            out[k] = out[k[:-1] + 'f']
    return out


def denoise(x: np.ndarray, f0: float = 0, beta: float = 4.0, floor_db: float = -24.0) -> np.ndarray:
    """The hall's air conditioning is under every recording, up to 35 dB below a note's peak. It is steady, so its
    spectrum is read from the quietest quarter of the file's second half (smoothed across frequency, so a bar still
    ringing there is not mistaken for noise) and each moment of each band is turned down by how little it rises
    above that. Rumble under the note's fundamental is filtered off."""
    from scipy import signal
    n, h = 2048, 512
    f, t, X = signal.stft(x, SR, window='hann', nperseg=n, noverlap=n - h)
    P = np.abs(X) ** 2
    N = np.percentile(P[:, P.shape[1] // 2:], 25, axis=1)
    N = signal.medfilt(N, 31)
    G = np.sqrt(np.clip(1 - beta * N[:, None] / (P + 1e-30), 10 ** (floor_db / 10), 1))
    G = np.maximum.reduce([np.roll(G, k, axis=1) for k in (-2, -1, 0, 1, 2)])         # hold each opening a few frames: no chirping
    if f0 > 0:
        G *= (1 / (1 + (0.6 * f0 / np.maximum(f, 1e-6)) ** 8))[:, None]
    return signal.istft(X * G, SR, window='hann', nperseg=n, noverlap=n - h)[1][:len(x)]


def hiss(y: np.ndarray) -> float:
    """The steady noise of the room under a recording, A-weighted, in dB under the note's peak: the same reading of
    the noise that denoise() works from (the quietest quarter of the second half, per band, smoothed across bands)."""
    from scipy import signal
    f, _, X = signal.stft(y, SR, window='hann', nperseg=2048, noverlap=1536)
    P = np.abs(X) ** 2
    N = signal.medfilt(np.percentile(P[:, P.shape[1] // 2:], 25, axis=1), 31)
    f2 = f ** 2
    A = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2) + 1e-30) * 1.2589
    return float(10 * np.log10((N * A ** 2).sum() / 0.75 + 1e-30) - 20 * np.log10(np.max(np.abs(y))))


def partial(y: np.ndarray, hz: float) -> float:
    return gam_spectrum(y)[2](hz, 30)[0]


def gam_set(name: str, title: str, files: list[tuple[str, int]], maxlen, kbps: int, release: float) -> None:
    """files: (path, velocity-top). Recordings that land on the same note alternate as round robins."""
    fetch(GAM, [p for p, _ in files])
    out, zones, stats = OUT / name, {}, []
    raws = {p.rsplit('/', 1)[1][:-4]: load(GAM, p) for p, _ in files}
    pitch = gam_pitches(raws)
    for p, top in files:
        stem = p.rsplit('/', 1)[1][:-4]
        raw, hz = raws[stem], pitch[stem]
        d = midi_of(hz)
        root = int(round(d))
        clean = denoise(raw, hz)
        stats.append((hiss(raw), hiss(clean), abs(20 * np.log10(partial(clean, hz) / partial(raw, hz)))))
        x = prep(clean, maxlen(root) if callable(maxlen) else maxlen, pre=0.004, onset=0.1)
        x = x / (np.sqrt(np.mean(x[:int(0.5 * SR)] ** 2)) + 1e-9)        # one dynamic per bar, recorded at very different levels: level them
        x = x * (1.0 if top >= 127 else 0.4)                               # a soft stroke, where there is one, stays 8 dB under the hard one
        zones.setdefault(root, {}).setdefault(top, []).append((x, round((d - root) * 100, 1)))
    gain = 0.89 / max(np.max(np.abs(x)) for z in zones.values() for l in z.values() for x, _ in l)
    for old in out.glob('*.mp3'):            # roots can move between builds: leave no file the map does not name
        old.unlink()
    m = {'title': title, 'source': 'CDM Gamelan Sample Library, Digitopia - Casa da Musica, Porto (github.com/Digitopia/CDM-GAMELAN-SAMPLE-LIBRARY)',
         'license': 'Artistic License 2.0. Modified from the original: trimmed, noise-reduced, levelled, encoded as MP3, and retuned at playback.',
         'kind': 'pitched', 'release': release, 'zones': []}
    for r in sorted(zones):
        layers = []
        for top in sorted(zones[r]):
            fs = []
            for i, (x, c) in enumerate(zones[r][top]):
                fs.append(f'{r}_{top}_{i}.mp3')
                encode(x * gain, out / fs[-1], kbps)
            layers.append({'top': top, 'files': fs, 'cents': [c for _, c in zones[r][top]]})
        m['zones'].append({'root': r, 'layers': layers})
    (out / 'map.json').write_text(json.dumps(m, indent=1))
    a, b, c = np.array(stats).T
    roots = sorted(zones)
    print(f'{name}: {len(files)} recordings on {len(roots)} roots {roots[0]}..{roots[-1]}; steady room noise under the peak (A-weighted): {np.median(a):.0f} dB (worst {a.max():.0f}) -> {np.median(b):.0f} dB (worst {b.max():.0f}); the fundamental moved by at most {c.max():.2f} dB')


def gamelan() -> None:
    long = lambda root: 6.0 if root < 60 else 4.5 if root < 72 else 3.5
    gam_set('gsaron', 'Saron (demung, barung, peking): thick bronze bars', [(p, 127) for p in gam_files('SARON', r'S[BDP](PL|SL)\d\w*')], lambda r: 3.5 if r < 80 else 2.5, 80, 0.4)
    gam_set('ggender', 'Gender and slenthem: thin bronze bars over tube resonators', [(p, 127) for p in gam_files('GENDER', r'G[BPS](PL|SL)\d\w*')], long, 72, 1.2)
    gam_set('gbonang', 'Bonang (barung, panerus): bronze pots', [(p, 127) for p in gam_files('BONANG', r'B[BP](PL|SL)\d\w*')], 3.0, 80, 0.8)
    gam_set('ggambang', 'Gambang: wooden bars', [(p, 127) for p in gam_files('GAMBANG', r'G(PL|SL)\d\w*')], 1.3, 80, 0.25)
    gam_set('gkenong', 'Kenong: large bronze pots, left to ring', [(p, 127) for p in gam_files('KENONG', r'K(PL|SL)\d\w*s')], 4.0, 72, 2.0)
    # the hanging gongs: kempul on twelve pitches, the gong suwukan and the gong ageng under them, each struck soft and hard
    gam_set('ggong', 'Hanging gongs: kempul, gong suwukan, gong ageng', [(p, 127 if p.endswith('f.wav') else 84) for p in gam_files('GONG', r'G[AKS]\w*[fp]')], 7.0, 64, 3.0)


# The balance of a kit, as an engineer would set it: the libraries give every microphone at its recorded level, so a
# hi-hat's close mic comes out as loud as the snare. Each voice's loudness is measured the way the ear weighs it
# (A-weighted, first 150 ms, loudest layer) against the snare and moved to its place in a mix; the kick is matched to
# the snare by peak. The gains go in the kit's map and the sampler applies them, so nothing is re-encoded.
MIX = {'rim': -5, 'clap': -1, 'chh': -12, 'phh': -16, 'ohh': -8, 'ride': -11, 'bell': -9, 'crash': -5, 'tomH': -1, 'tomM': -1, 'tomL': -1}
KITS = ['rock', 'brushes', 'funk', 'gated', 'linn', 'sp', 'marching', 'drumline', 'handperc'] + ['snare_' + x for x in ('small', 'piccolo', 'maple', 'dead', 'deep', 'tamb')]
# Hand percussion, in dB against a kit's snare: open drum tones sit just under it, muted strokes behind them, and the
# small percussion level with them or over. A shaker or a tambourine is a small sound that plays alone in most styles:
# set where a percussionist would balance it against congas, it needed 5 to 8 dB of trim to sit where percussion sits
# in a band (tools/mixset.py), and the tambourine on a Motown backbeat most of all. These levels took those trims in.
PERC_MIX = {**{k: -5 for k in ('tumbaMute', 'congaMute', 'quintoMute', 'bongoLMute', 'bongoHMute', 'dumMute', 'frameMute', 'frameSMute', 'darMid', 'cajonLow')},
            'clave': -1, 'cowbell': -2, 'cowbellMute': -4, 'agogoH': -2, 'agogoL': -2, 'guiro': 0, 'guiroShort': 1, 'cabasa': 1, 'shakerDown': 1, 'shakerUp': 0,
            'tamb': 4, 'tambShake': 1, 'claps': -3, 'clap': -4, 'triangle': 0, 'triangleMute': -2}


def aweighted(x: np.ndarray) -> np.ndarray:
    s = np.fft.rfft(x)
    f2 = np.fft.rfftfreq(len(x), 1 / SR) ** 2
    a = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2) + 1e-30) * 1.2589
    return np.fft.irfft(s * a, len(x))


def balance(name: str) -> None:
    out = OUT / name
    m = json.loads((out / 'map.json').read_text())

    def top(v: dict) -> list[np.ndarray]:
        return [decoded(out / f) for f in v['layers'][-1]['files']]

    def loud(v: dict) -> float:
        return float(np.mean([20 * np.log10(np.sqrt(np.mean(aweighted(np.pad(x, (0, SR))[:SR])[:int(0.15 * SR)] ** 2)) + 1e-9) for x in top(v)]))

    def peak(v: dict) -> float:
        return float(np.mean([20 * np.log10(np.max(np.abs(x)) + 1e-9) for x in top(v)]))
    if 'snare' not in m['voices']:
        # hand percussion has no snare to hang the mix on: each voice is set against the funk kit's balanced snare.
        # A scrape or a shake swells after it starts, so these are measured over their loudest 150 ms, not their first.
        def loudest(v: dict) -> float:
            r = []
            for x in top(v):
                e = np.cumsum(aweighted(np.pad(x, (0, SR))[:SR]) ** 2)
                n = int(0.15 * SR)
                r.append(10 * np.log10(np.max(e[n:] - e[:-n]) / n + 1e-18))
            return float(np.mean(r))
        ref = json.loads((OUT / 'funk' / 'map.json').read_text())['snareLoud']
        for vn, v in m['voices'].items():
            v['gain'] = round(10 ** (min(ref + PERC_MIX.get(vn, -3) - loudest(v), -1 - peak(v)) / 20), 3)   # and no voice peaks above a kit's kick
        (out / 'map.json').write_text(json.dumps(m, indent=1))
        print(f'{name}: balanced against the funk snare, gains', {k: v['gain'] for k, v in m['voices'].items()})
        return
    sn = m['voices']['snare']
    sl, sp = loud(sn), peak(sn)
    db = {'snare': 0.0}
    if 'kick' in m['voices']:
        db['kick'] = sp + 1.0 - peak(m['voices']['kick'])
    for vn, v in m['voices'].items():
        if vn in MIX:
            db[vn] = MIX[vn] - (loud(v) - sl)
    lift = -2 - sp                                          # the whole kit is then set so its snare peaks 2 dB under full scale
    for vn, v in m['voices'].items():
        v['gain'] = round(10 ** ((db.get(vn, 0) + lift) / 20), 3)
    m['snareLoud'] = round(sl + lift, 1)                    # how loud the balanced snare is: a swapped-in snare is matched to it
    (out / 'map.json').write_text(json.dumps(m, indent=1))
    print(f'{name}: balanced (dB)', {k: round(v + lift, 1) for k, v in db.items()})


def ebass() -> None:
    fs = [p for p in tree('k-growlybass') if p.startswith('sustain/') and p.endswith('_rr1.wav')]
    vel = {'pp': 48, 'p': 80, 'f': 108, 'ff': 127}
    pick = []
    for p in fs:
        m = re.match(r'sustain/([a-g]b?)(\d)_(pp|p|f|ff)_rr1\.wav', p)
        if m:
            pick.append((p, vel[m.group(3)]))
    pitched('ebass', 'k-growlybass', pick, 4.0, 80, 0.12, 'Electric bass (Jazz Bass, fingers, both pickups)', 'Growlybass by Karoryfer Lecolds, CC0', hi=64)
    st = [(p, 127) for p in tree('k-growlybass') if p.startswith('staccato/') and p.endswith('_rr1.wav')]
    pitched('ebassmute', 'k-growlybass', st, 0.9, 80, 0.05, 'Electric bass, muted staccato', 'Growlybass by Karoryfer Lecolds, CC0', hi=64)


def basses() -> None:
    """Two more bass guitars (Black And Blue Basses): a 5-string played with the fingers on its neck pickup, round and
    warm where the Jazz Bass growls, with its muted staccato notes; and a Thunderbird-shaped bass played with a pick
    on its bridge pickup. Every third note, two takes of each so repeated notes are not one recording."""
    roots = {'b1', 'd2', 'f2', 'ab2', 'b2', 'd3', 'f3', 'ab3', 'b3', 'd4', 'f4', 'ab4', 'b4', 'd5'}
    src = 'Black And Blue Basses by Karoryfer Lecolds, CC0'
    long = lambda r: 4.0 if r < 40 else 3.0
    vel = {'p': 64, 'mf': 100, 'f': 127}
    pick = [(p, vel[m.group(2)]) for p in tree('k-bbb') if (m := re.fullmatch(r'Samples/darkblack/reg/darkblack_([a-g]b?\d)_(p|mf|f)_rr[12]\.wav', p)) and m.group(1) in roots]
    pitched('pbass', 'k-bbb', pick, long, 80, 0.12, 'Electric bass, fingers, neck pickup (round and warm)', src, hi=64, onset=0.2, pre=0.004)
    st = [(p, 127) for p in tree('k-bbb') if (m := re.fullmatch(r'Samples/darkblack/stac/darkblack_([a-g]b?\d)_stac_rr[12]\.wav', p)) and m.group(1) in roots]
    pitched('pbassmute', 'k-bbb', st, 0.9, 80, 0.05, 'Electric bass, fingers, muted staccato', src, hi=64, onset=0.2, pre=0.004)
    vel = {'f': 96, 'ff': 127}
    pk = [(p, vel[m.group(2)]) for p in tree('k-bbb') if (m := re.fullmatch(r'Samples/babyblue/reg/babyblue_([a-g]b?\d)_(f|ff)_rr[12]\.wav', p)) and m.group(1) in roots]
    pitched('pickbass', 'k-bbb', pk, long, 80, 0.1, 'Electric bass, pick, bridge pickup', src, hi=64, onset=0.2, pre=0.004)


def upright() -> None:
    vel = {'1': 50, '2': 80, '3': 108, '4': 127}
    pick = []
    for p in tree('k-meatbass'):
        m = re.match(r'Samples/pizz/([a-g]b?)(\d)_vl([1-4])_rr1\.wav', p)
        if m and m.group(3) in ('2', '4'):
            pick.append((p, {'2': 80, '4': 127}[m.group(3)]))
    pitched('upright', 'k-meatbass', pick, 2.6, 80, 0.15, 'Upright bass, pizzicato', 'Meatbass by Karoryfer Lecolds, CC0', hi=64)


def piano() -> None:
    pick = []
    for p in tree('VCSL'):
        m = re.match(r'Chordophones/Zithers/Grand Piano, Steinway B/NoSus/JHPiano_NoSus_Close_(C|E|G#)(\d)_vl([24])_rr1\.wav', p)
        if m:
            pick.append((p, {'2': 74, '4': 127}[m.group(3)]))
    pitched('piano', 'VCSL', pick, lambda r: float(np.clip(9 - (r - 36) * 0.09, 2.5, 8)), 96, 0.35, 'Grand piano (Steinway B)', 'VCSL, Versilian Studios and contributors, CC0', lo=24, hi=104)


def saxes() -> None:
    pick = [(p, {'p': 80, 'f': 127}[m.group(1)]) for p in tree('k-weresax') if (m := re.match(r'Samples/alto/[a-g]b?\d_(p|f)_rr1_cnd\.wav$', p))]
    pitched('altosax', 'k-weresax', pick, 5.0, 96, 0.12, 'Alto saxophone', 'Weresax by Karoryfer Lecolds, CC0')
    pick = [(p, {'2': 80, '3': 127}[m.group(1)]) for p in tree('VCSL') if (m := re.match(r'Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato/BrettTenor_NV_Main_[A-G]#?\d_vl([23])_rr1\.wav$', p))]
    pitched('tenorsax', 'VCSL', pick, 5.0, 96, 0.12, 'Tenor saxophone', 'VCSL, Versilian Studios and contributors, CC0')
    pick = [(p, {'2': 80, '4': 127}[m.group(1)]) for p in tree('k-bear-sax') if (m := re.match(r'Samples/[a-g]b?\d_vl([24])_rr1\.wav$', p))]
    pitched('barisax', 'k-bear-sax', pick, 4.0, 96, 0.12, 'Baritone saxophone (1926 Conn)', 'Bear Sax by Karoryfer Lecolds, CC0')


def orchestral() -> None:
    V = 'Membranophones/Struck Membranophones/Timpani 2/Hit/'
    pick = [(p, {'2': 70, '5': 127}[m.group(1)]) for p in tree('VCSL') if p.startswith(V) and (m := re.search(r'_hit_v([25])_rr1_main\.wav$', p))]
    pitched('timpani', 'VCSL', pick, 4.0, 96, 0.6, 'Timpani', 'VCSL, Versilian Studios and contributors, CC0', lo=33, hi=62)
    T = 'Idiophones/Struck Idiophones/Tubular Bells 1/'
    pick = [(p, {'pp': 60, 'f': 110, 'ff': 127}.get(m.group(1), 90)) for p in tree('VCSL') if p.startswith(T) and (m := re.search(r'_(pp|p|mf|f|ff)_rr1\.wav$', p))]
    pitched('chimes', 'VCSL', pick, 5.0, 96, 1.2, 'Tubular bells', 'VCSL, Versilian Studios and contributors, CC0')
    G = 'Idiophones/Struck Idiophones/Glockenspiel/'
    pick = [(p, 127) for p in tree('VCSL') if p.startswith(G) and re.search(r'glock_loud_[A-G]#?\d_01\.wav$', p)]
    pitched('glock', 'VCSL', pick, 3.0, 96, 0.8, 'Glockenspiel', 'VCSL, Versilian Studios and contributors, CC0')


def african() -> None:
    M = 'Idiophones/Plucked Idiophones/Mbira dzaVadzimu Nyamaropa, Zimbabwe, Low B/'
    seen, pick = set(), []
    for p in sorted(x for x in tree('VCSL') if x.startswith(M) and x.endswith('.wav')):
        if named(p) not in seen: seen.add(named(p)); pick.append((p, 127))
    pitched('mbira', 'VCSL', pick, 3.0, 96, 1.0, 'Mbira dzaVadzimu (Zimbabwe)', 'VCSL, Versilian Studios and contributors, CC0')
    K = 'Idiophones/Plucked Idiophones/Kalimba, Tanzania/'
    pick = [(p, 127) for p in tree('VCSL') if p.startswith(K) and p.endswith('.wav')]
    seen, uniq = set(), []
    for p, t in pick:
        n = named(p)
        if n not in seen: seen.add(n); uniq.append((p, t))
    pitched('kalimba', 'VCSL', uniq, 3.0, 96, 1.0, 'Kalimba (Tanzania)', 'VCSL, Versilian Studios and contributors, CC0')
    B = 'Idiophones/Struck Idiophones/Balafon/Traditional Mallet/'
    pick = [(p, {'1': 70, '3': 127}.get(m.group(1), 100)) for p in tree('VCSL') if p.startswith(B) and (m := re.search(r'_vl([13])_rr1_', p))]
    pick = pick or [(p, 110) for p in tree('VCSL') if p.startswith(B) and p.endswith('.wav')]
    pitched('balafon', 'VCSL', pick, 2.0, 96, 0.5, 'Balafon', 'VCSL, Versilian Studios and contributors, CC0')


def dantranh() -> None:
    """The Vietnamese zither, plucked: every third string or so, three dynamics."""
    vel = {'mf': 80, 'f': 105, 'ff': 127}
    fs = [(p, vel[m.group(1)]) for p in tree(V) if (m := re.search(r'Zithers/Dan Tranh/Normal/[A-Ga-g]#?\d_(mf|f|ff)_1\.wav$', p))]
    pitched('dantranh', V, fs, 4.0, 80, 0.5, 'Dan tranh (Vietnamese zither)', 'VCSL by Versilian Studios and contributors, CC0', onset=0.25, pre=0.004, even=0.8)


def harmonica() -> None:
    base = 'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/'
    pick = [(p, 80) for p in tree('VCSL') if p.startswith(base + 'Normal/') and p.endswith('.wav')]
    pick += [(p, 127) for p in tree('VCSL') if p.startswith(base + 'Vib/') and p.endswith('.wav')]
    pitched('harmonica', 'VCSL', pick, 5.0, 96, 0.1, 'Harmonica (Hohner Special 20)', 'VCSL, Versilian Studios and contributors, CC0')


# ------------------------------------------------------------------------------------------------- kits
BR, UN = 'k-big-rusty-drums', 'k-unruly-drums'


def layers_of(repo: str, folder: str, art: str, mics: dict[str, float], want: int, rr: int, top_skip: int = 0) -> list[tuple[int, list[list[tuple[str, float]]]]]:
    """Velocity layers of one articulation: [(layer number, [ [ (path, gain) per mic ] per round robin ])]."""
    files = [p for p in tree(repo) if p.startswith(folder + '/')]
    by = {}
    for p in files:
        m = re.search(rf'/{re.escape(art)}_vl(\d+)_rr(\d+)\.(flac|wav)$', p) or re.search(rf'/{re.escape(art)}_rr(\d+)\.(flac|wav)$', p)
        if not m:
            continue
        mic = next((k for k in mics if f'/{k}/' in p), None)
        if not mic:
            continue
        vl, r = (int(m.group(1)), int(m.group(2))) if m.lastindex == 3 else (1, int(m.group(1)))
        by.setdefault(vl, {}).setdefault(r, []).append((p, mics[mic]))
    vls = sorted(by)
    if top_skip:
        vls = vls[:-top_skip] if len(vls) > top_skip + 1 else vls
    if not vls:
        raise SystemExit(f'nothing for {repo} {folder} {art}')
    chosen = sorted({vls[round(i * (len(vls) - 1) / max(1, want - 1))] for i in range(want)})
    return [(vl, [by[vl][r] for r in sorted(by[vl])[:rr]]) for vl in chosen]


def piece(repo: str, folder: str, art: str, mics: dict[str, float], want: int = 3, rr: int = 2, maxlen: float = 1.2, top_skip: int = 0):
    return dict(repo=repo, layers=layers_of(repo, folder, art, mics, want, rr, top_skip), maxlen=maxlen)


def taiko() -> None:
    """A taiko group. The big drum is a large barrel-sized hand drum of VSCO's played with mallets and with sticks; the smaller
    drums are its stick strokes and a tight bongo raised in pitch; kane and chappa are a small bell and a pair of cymbals."""
    G, P1 = 'VSCO 1 Percussion/drums/other/ethnic/giant', 'VSCO 1 Percussion'
    X = 'VSCO-2-CE'
    st = [['EthnicLargeSticks_hit_p_1.wav'], ['EthnicLargeSticks_hit_mf_1.wav', 'EthnicLargeSticks_hit_mf_2.wav'], ['EthnicLargeSticks_hit_f_1.wav', 'EthnicLargeSticks_hit_f_2.wav']]
    bongo = lambda n: voice(V, MEM + '/Bongos', 'BongoH_Hit1' + VR + '_Mid', maxlen=0.5, notes=n)  # noqa: E731
    cl = P1 + '/varMetal/Cymbals/clash'
    ag = lambda n, m: voice(V, IDI + '/Agogo Bells', r'Agogo_High_v(?P<v>\d)_rr1_Mid', maxlen=m, notes=n, boost=3, choke='hh')  # noqa: E731
    vs = {
        'odaiko': voice(X, G + '/mallet', files=[['EthnicLargeMallet_hit_pp_1.wav'], ['EthnicLargeMallet_hit_mf_1.wav'], ['EthnicLargeMallet_hit_ff_1.wav', 'EthnicLargeMallet_hit_ff_2.wav']], maxlen=2.2, notes=[35, 36, 66]),
        'nagadoL': voice(X, G + '/sticks', files=st, maxlen=1.4, notes=[41, 43, 45, 60]), 'nagadoM': voice(X, G + '/sticks', files=st, maxlen=1.2, notes=[47]), 'nagadoH': voice(X, G + '/sticks', files=st, maxlen=1.0, notes=[48, 50]),
        'shime': bongo([38, 40, 61]), 'shimeH': bongo([62]),
        'ka': voice(X, G, files=[['EthnicLargeStick_rimshot_1.wav', 'EthnicLargeStick_rimshot_2.wav', 'EthnicLargeStick_rimshot_3.wav']], rr=3, maxlen=0.4, notes=[37, 63]),
        'kaneShort': ag([42, 64], 0.09), 'kane': ag([46, 51, 59, 53, 65], 0.8),
        'chappaShort': voice(X, cl, files=[['crash_hit_ff_verytight.wav', 'crash_hit_ff_tight.wav']], maxlen=0.18, notes=[39, 44, 70]), 'chappa': voice(X, cl, files=[['crash_hit_pp_loose.wav'], ['crash_hit_mp_loose.wav'], ['crash_hit_ff_loose.wav']], maxlen=1.6, notes=[49, 55, 57, 52, 68]),
        'wood': voice(X, P1 + '/varWood', files=[['wood_click_mp.wav'], ['wood_click_f.wav', 'wood_click_f2.wav']], maxlen=0.3, notes=[67]), 'bells': voice(X, P1 + '/varMetal/various', files=[['sleighbell1_hit_1.wav', 'sleighbell1_hit_2.wav', 'sleighbell1_hit_3.wav']], rr=3, maxlen=0.4, notes=[69]),
    }
    up = {'nagadoL': 3, 'nagadoM': 6, 'nagadoH': 9, 'shime': 4, 'shimeH': 7, 'chappaShort': 6, 'chappa': 6}

    def treat(name: str, x: np.ndarray) -> np.ndarray:
        k = 2 ** (up.get(name, 0) / 12)
        return np.interp(np.arange(int(len(x) / k)) * k, np.arange(len(x)), x)
    kit('taiko', 'Taiko', 'VSCO 2 Community Edition and VCSL by Versilian Studios (CC0)', vs, treat)
    # each voice as loud as the same voice of the synthesized taiko kit, which the styles' mixes were set with
    gains = {'odaiko': 0.96, 'nagadoL': 1.55, 'nagadoM': 2.57, 'nagadoH': 2.13, 'shime': 2.31, 'shimeH': 4.05, 'ka': 5.12, 'kaneShort': 1.26, 'kane': 3.21, 'chappaShort': 3.24, 'chappa': 5.26, 'wood': 1.9, 'bells': 9.36}
    f = OUT / 'taiko' / 'map.json'
    m = json.loads(f.read_text())
    for n, g in gains.items():
        m['voices'][n]['gain'] = g
    f.write_text(json.dumps(m, indent=1))


def kit(name: str, title: str, src: str, voices: dict[str, dict], treat=None, kbps: int = 96) -> None:
    out = OUT / name
    rendered = {}
    for vname, v in voices.items():
        paths = [p for _, rrs in v['layers'] for mics in rrs for p, _ in mics]
        fetch(v['repo'], paths)
        lay = []
        for vl, rrs in v['layers']:
            xs = []
            for mics in rrs:
                x = mix([(load(v['repo'], p), g) for p, g in mics])
                x = prep(x, v['maxlen'], fade=min(0.3, v['maxlen'] / 3), pre=0.001)
                if treat:
                    x = treat(vname, x)
                xs.append(x)
            lay.append(xs)
        rendered[vname] = lay
    gain = 0.89 / max(np.max(np.abs(x)) for lay in rendered.values() for xs in lay for x in xs)
    m = {'title': title, 'source': src, 'license': 'CC0 1.0', 'kind': 'kit', 'voices': {}}
    for vname, lay in rendered.items():
        v = voices[vname]
        n = len(lay)
        layers = []
        for i, xs in enumerate(lay):
            top = int(round(127 * (i + 1) / n))
            files = []
            for j, x in enumerate(xs):
                f = f'{vname}_{i + 1}_{j + 1}.mp3'
                encode(x * gain, out / f, kbps)
                files.append(f)
            layers.append({'top': top, 'files': files})
        m['voices'][vname] = {'notes': v['notes'], 'layers': layers, 'choke': v.get('choke')}
    (out / 'map.json').write_text(json.dumps(m, indent=1))
    print(f'{name}: {len(rendered)} voices, {sum(len(xs) for lay in rendered.values() for xs in lay)} files')


def claps(want: int = 2) -> dict:
    fs = sorted(p for p in tree('VCSL') if p.startswith('Idiophones/Struck Idiophones/Claps/') and p.endswith('.wav'))
    pick = fs[:: max(1, len(fs) // want)][:want]
    return dict(repo='VCSL', layers=[(i + 1, [[(p, 1.0)]]) for i, p in enumerate(pick)], maxlen=0.6)


def rock_voices(brush: bool = False) -> dict:
    K = {'kick': 1.0, 'oh': 0.55}
    S = {'top': 1.0, 'btm': 0.35, 'oh': 0.55}
    H = {'cl': 1.0, 'oh': 0.55}
    if brush:
        return {
            'kick': {**piece(BR, 'Samples/kick_24/kick', 'k', K, 3, 2, 0.9, top_skip=4), 'notes': [35, 36]},
            'snare': {**piece(BR, 'Samples/snare_14/brush', 'sn_b', S, 4, 2, 1.0), 'notes': [38, 40]},
            'rim': {**piece(BR, 'Samples/snare_14/sidestick', 'sn_ss', S, 2, 2, 0.5), 'notes': [37]},
            'chh': {**piece(BR, 'Samples/hihat_14/cl_brush', 'ht_cl_b', H, 3, 2, 0.6), 'notes': [42], 'choke': 'hh'},
            'phh': {**piece(BR, 'Samples/hihat_14/chik', 'ht_chik', H, 2, 2, 0.5), 'notes': [44], 'choke': 'hh'},
            'ohh': {**piece(BR, 'Samples/hihat_14/open_brush', 'ht_open_b', H, 2, 2, 1.6), 'notes': [46], 'choke': 'hh'},
            'tomH': {**piece(BR, 'Samples/tom_14/brush', 't14_b', H, 2, 1, 1.0), 'notes': [48, 50]},
            'tomM': {**piece(BR, 'Samples/tom_18/brush', 't18_b', H, 2, 1, 1.0), 'notes': [47]},
            'tomL': {**piece(BR, 'Samples/tom_18/brush', 't18_b', H, 2, 1, 1.0), 'notes': [41, 43, 45]},
            'ride': {**piece(BR, 'Samples/ride_22/brush', 'rd_b', H, 3, 2, 2.6), 'notes': [51, 53, 59]},
            'crash': {**piece(BR, 'Samples/crash_17/brush', 'cr_b', H, 2, 1, 2.6), 'notes': [49, 52, 55, 57]},
        }
    return {
        'kick': {**piece(BR, 'Samples/kick_24/kick', 'k', K, 4, 2, 0.9), 'notes': [35, 36]},
        'snare': {**piece(BR, 'Samples/snare_14/center', 'sn_center', S, 4, 2, 1.0), 'notes': [38, 40]},
        'rim': {**piece(BR, 'Samples/snare_14/sidestick', 'sn_ss', S, 2, 2, 0.5), 'notes': [37]},
        'clap': {**claps(), 'notes': [39]},
        'chh': {**piece(BR, 'Samples/hihat_14/cl', 'ht_cl', H, 3, 2, 0.6), 'notes': [42], 'choke': 'hh'},
        'phh': {**piece(BR, 'Samples/hihat_14/chik', 'ht_chik', H, 2, 2, 0.5), 'notes': [44], 'choke': 'hh'},
        'ohh': {**piece(BR, 'Samples/hihat_14/open', 'ht_open', H, 2, 2, 1.6), 'notes': [46], 'choke': 'hh'},
        'tomH': {**piece(BR, 'Samples/tom_14/center', 't14', H, 2, 1, 1.2), 'notes': [48, 50]},
        'tomM': {**piece(BR, 'Samples/tom_18/center', 't18', H, 2, 1, 1.4), 'notes': [47]},
        'tomL': {**piece(BR, 'Samples/tom_22/center', 't22', H, 2, 1, 1.6), 'notes': [41, 43, 45]},
        'ride': {**piece(BR, 'Samples/ride_22/rd', 'rd', H, 3, 2, 2.6), 'notes': [51, 59]},
        'bell': {**piece(BR, 'Samples/ride_22/bl', 'rd_bl', H, 2, 1, 2.0), 'notes': [53]},
        'crash': {**piece(BR, 'Samples/crash_17/cr', 'cr', H, 2, 1, 2.8), 'notes': [49, 52, 55, 57]},
    }


def funk_voices() -> dict:
    K = {'in': 1.0, 'oh': 0.45}
    S = {'top': 1.0, 'btm': 0.3, 'ohl': 0.3, 'ohr': 0.3}
    H = {'cl': 1.0, 'ohl': 0.3, 'ohr': 0.3}
    C = {'cl': 1.0, 'oh': 0.5}
    BRT = {'cl': 1.0, 'oh': 0.5}
    return {
        'kick': {**piece(UN, 'Samples/k20', 'kick_clean', K, 4, 2, 0.7), 'notes': [35, 36]},
        'snare': {**piece(UN, 'Samples/s13', 's13_center', S, 5, 2, 0.8), 'notes': [38, 40]},
        'rim': {**piece(UN, 'Samples/s13', 's13_sstick', S, 2, 2, 0.4), 'notes': [37]},
        'clap': {**claps(), 'notes': [39]},
        'chh': {**piece(UN, 'Samples/h14', 'hh_tight_tip', H, 3, 2, 0.5), 'notes': [42], 'choke': 'hh'},
        'phh': {**piece(UN, 'Samples/h14', 'hh_footchik', H, 2, 2, 0.4), 'notes': [44], 'choke': 'hh'},
        'ohh': {**piece(UN, 'Samples/h14', 'hh_open_tip', H, 2, 2, 1.4), 'notes': [46], 'choke': 'hh'},
        'tomH': {**piece(BR, 'Samples/tom_14/center', 't14', BRT, 2, 1, 1.0), 'notes': [48, 50]},
        'tomM': {**piece(BR, 'Samples/tom_18/center', 't18', BRT, 2, 1, 1.2), 'notes': [47]},
        'tomL': {**piece(BR, 'Samples/tom_22/center', 't22', BRT, 2, 1, 1.4), 'notes': [41, 43, 45]},
        'ride': {**piece(UN, 'Samples/r20', 'ride_bow', C, 3, 2, 2.4), 'notes': [51, 59]},
        'bell': {**piece(UN, 'Samples/r20', 'ride_bell', C, 2, 1, 1.8), 'notes': [53]},
        'crash': {**piece(UN, 'Samples/c16', 'cr_edge', C, 2, 1, 2.4), 'notes': [49, 52, 55, 57]},
    }


def kits(which: set[str]) -> None:
    if 'rock' in which:
        kit('rock', 'Rock kit (big room)', 'Big Rusty Drums by Karoryfer Lecolds (CC0); claps from VCSL (CC0)', rock_voices())
    if 'brushes' in which:
        kit('brushes', 'Brushes kit', 'Big Rusty Drums by Karoryfer Lecolds (CC0)', rock_voices(brush=True))
    if 'funk' in which:
        kit('funk', 'Funk and soul kit (tight, dry)', 'Unruly Drums and Big Rusty Drums by Karoryfer Lecolds (CC0); claps from VCSL (CC0)', funk_voices())
    if 'gated' in which:
        def g(v, x):
            return gated_room(x, 0.3, 1.1) if v in ('snare', 'tomH', 'tomM', 'tomL', 'clap') else x
        kit('gated', '80s gated-room kit', 'Big Rusty Drums by Karoryfer Lecolds (CC0), gated room added here', rock_voices(), treat=g)
    if 'linn' in which:
        kit('linn', 'Early PCM drum machine (8-bit, 28 kHz)', 'Unruly and Big Rusty Drums by Karoryfer Lecolds (CC0), resampled to 8-bit companded 28 kHz here',
            funk_voices(), treat=lambda v, x: crush(x, 28000, 8, True))
    if 'sp' in which:
        kit('sp', 'Sampling drum machine (12-bit, 26 kHz)', 'Big Rusty Drums by Karoryfer Lecolds (CC0), resampled to 12-bit 26 kHz here',
            rock_voices(), treat=lambda v, x: crush(x, 26040, 12, False) * (1.15 if v in ('kick', 'snare') else 1))


ALL = ['taiko', 'orchestral', 'african', 'saxes', 'harmonica', 'gamelan', 'basses', 'dantranh', 'handperc', 'marching', 'snares', 'guitars', 'ebass', 'upright', 'piano', 'rock', 'brushes', 'funk', 'gated', 'linn', 'sp']
if __name__ == '__main__':
    if sys.argv[1:2] == ['balance']:                         # set each kit's mix from the built MP3s
        for nm in sys.argv[2:] or KITS:
            balance(nm)
        sys.exit()
    if sys.argv[1:2] == ['retune']:                          # measure and record tuning only, from the built MP3s
        for nm in sys.argv[2:] or RETUNE:
            retune(nm)
        sys.exit()
    want = set(sys.argv[1:]) or set(ALL)
    if 'orchestral' in want:
        orchestral()
    if 'african' in want:
        african()
    if 'saxes' in want:
        saxes()
    if 'harmonica' in want:
        harmonica()
    if 'gamelan' in want:
        gamelan()
    if 'basses' in want:
        basses()
    if 'dantranh' in want:
        dantranh()
    if 'taiko' in want:
        taiko()
    if 'handperc' in want:
        handperc()
    if 'marching' in want:
        marching()
    if 'snares' in want:
        snares()
    if 'guitars' in want:
        guitars()
    if 'ebass' in want:
        ebass()
    if 'upright' in want:
        upright()
    if 'piano' in want:
        piano()
    kits(want)
    built = {'basses': ['pbass', 'pbassmute', 'pickbass'], 'dantranh': ['dantranh'], 'guitars': ['eguitar', 'eguitarmute', 'jazzguitar'], 'ebass': ['ebass', 'ebassmute'], 'upright': ['upright'], 'saxes': ['barisax'], 'african': ['kalimba', 'mbira', 'balafon']}
    for step, names in built.items():                       # every build ends by recording the tuning it measured
        if step in want:
            for nm in names:
                retune(nm)
