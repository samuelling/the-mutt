"""What tools/build_band.py builds the recorded band with: the sampled strings, winds, brass, voices, keyboards and plucked instruments that the
Studio sound plays where it used to play synthesis models (js/recorded.js says which part gets which set).

Each set is a folder of short MP3s and a map.json for
instruments/sampler.js, as tools/build_samples.py makes them, with these additions:

  cents   every file's measured distance from its note, taken out at playback. A held note is measured as the mean of
          its pitch track, so vibrato averages out; a plucked one by a comb over its partials.
  att     seconds until the note speaks (half its level). The player starts a slow bow or breath that much earlier.
  loop    [start, end] in seconds for held notes. The joint is baked in: the end of the loop fades into a copy of what
          comes before its start, and 60 ms past the end repeat what follows the start, so the few hundred samples an
          MP3 decoder may add in front do not open a seam.
  short   a second set of zones, real staccato or spiccato strokes, for notes shorter than `below` seconds.

Every file is set to one loudness (K-weighted, so a high note is not louder than a low one) times the player's own
velocity curve at the top of its layer, so the step from one layer to the next is a change of tone and not of level.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_samples as b  # noqa: E402

SR = b.SR
SRC = b.SRC
OUT = b.OUT


# ------------------------------------------------------------------------------------------------ reading and measuring
def read(path, ss: float = 0, dur: float = 0) -> np.ndarray:
    """-> float array (n, 2) at 48 kHz"""
    a = ['ffmpeg', '-v', 'error'] + (['-ss', str(ss)] if ss else []) + (['-t', str(dur)] if dur else []) + ['-i', str(path), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, np.float32).astype(np.float64).reshape(-1, 2)


def mono(x: np.ndarray) -> np.ndarray:
    return x.mean(1) if x.ndim == 2 else x


def hz(n: float) -> float:
    return 440 * 2 ** ((n - 69) / 12)


GRID = np.arange(-120, 121, 2.0)


def track(x: np.ndarray, root: float, hop: float = 0.02, win: float = 0.09) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Pitch against root, in cents, frame by frame, by a comb over eight partials; (times, cents, level)."""
    w = int(max(win, 5 / hz(root)) * SR)
    n = 1 << int(np.ceil(np.log2(w * 6)))
    h = int(hop * SR)
    starts = np.arange(0, max(1, len(x) - w), h)
    win_ = np.hanning(w)
    f = hz(root) * 2 ** (GRID / 1200)
    ks = [k for k in range(1, 9) if k * hz(root) < 6000]
    idx = np.array([np.clip(np.round(k * f * n / SR), 0, n // 2).astype(int) for k in ks])
    wt = np.array([k ** -0.4 for k in ks])[:, None]
    cs, lv = [], []
    for s in starts:
        seg = x[s:s + w]
        if len(seg) < w:
            break
        m = np.abs(np.fft.rfft(seg * win_, n))
        fit = (np.log(m[idx] + 1e-7) * wt).sum(0)
        i = int(np.argmax(fit))
        c = GRID[i]
        if 0 < i < len(GRID) - 1:
            la, lb, lc = fit[i - 1:i + 2]
            d = la - 2 * lb + lc
            c += 2 * 0.5 * (la - lc) / d if d else 0
        cs.append(c)
        lv.append(np.sqrt(np.mean(seg ** 2)))
    return starts[:len(cs)] / SR + w / SR / 2, np.array(cs), np.array(lv)


def yin(x: np.ndarray, lo: float, hi: float, hop: float = 0.01, win: float = 0.04) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Free pitch track (MIDI numbers), clarity and level: normalised autocorrelation, frame by frame."""
    w, h = int(win * SR), int(hop * SR)
    a, z = int(SR / hi), int(SR / lo)
    starts = np.arange(0, len(x) - w - z, h)
    n = 1 << int(np.ceil(np.log2(2 * w + z)))
    P, C, L = [], [], []
    for s in starts:
        u, v = x[s:s + w], x[s:s + w + z]
        ac = np.fft.irfft(np.fft.rfft(v, n) * np.conj(np.fft.rfft(u, n)), n)[:z]
        cs = np.concatenate([[0], np.cumsum(v ** 2)])
        e = cs[w:w + z] - cs[:z]
        nc = ac / np.sqrt(e * e[0] + 1e-12)
        r = nc[a:z]
        pk = r.max()
        i = a + int(np.argmax(r > 0.93 * pk))
        while i + 1 < z and nc[i + 1] > nc[i]:
            i += 1
        d = 0.0
        if 0 < i < z - 1:
            p, q, t = nc[i - 1:i + 2]
            d = 0.5 * (p - t) / (p - 2 * q + t) if (p - 2 * q + t) else 0
        P.append(69 + 12 * np.log2(SR / (i + d) / 440)); C.append(pk); L.append(np.sqrt(np.mean(u ** 2)))
    return starts / SR, np.array(P), np.array(C), np.array(L)


def straighten(x: np.ndarray, root: float, smooth: float = 0.25, lo: float = 75, hi: float = 1300) -> np.ndarray:
    """Hold a sung or blown note at its pitch: what is left of the pitch track after smoothing over `smooth` seconds (a slow
    drift, a scoop, a singer's aim) is taken out by reading the recording a little faster or slower there. Vibrato quicker
    than that stays, and so does the tone: the change is a fraction of a semitone."""
    m = np.concatenate([mono(x), np.zeros(int(SR / lo) + int(0.05 * SR))])
    with np.errstate(all='ignore'):
        t, p, c, l = yin(m, lo, hi, hop=0.005, win=0.03)
        ok = (c > 0.75) & (l > 0.05 * l.max()) & (np.abs(p - root) < 3)
    if ok.sum() < 8:
        return x
    d = np.interp(np.arange(len(t)), np.nonzero(ok)[0], (p - root)[ok])
    k = max(1, int(smooth / 0.005)) | 1
    w = np.hanning(k + 2)[1:-1]
    e = np.convolve(np.pad(d, k // 2, mode='edge'), w / w.sum(), 'valid')
    pos = np.arange(len(x))
    rate = 2 ** (-np.interp(pos / SR, t + 0.015, e) / 12)
    tau = np.concatenate([[0], np.cumsum(1 / rate)])[:len(x)]
    at = np.interp(np.arange(int(tau[-1])), tau, pos)
    return np.stack([np.interp(at, pos, x[:, i]) for i in range(x.shape[1])], 1)


_K = {}


def loud(x: np.ndarray, secs: float = 1.0) -> float:
    """K-weighted level of the loudest stretch of up to `secs`, linear."""
    m = mono(x)
    n = 1 << 17
    if n not in _K:
        f = np.fft.rfftfreq(n, 1 / SR)
        hp = (f / 60) ** 2 / (1 + (f / 60) ** 2)
        sh = 10 ** (4 / 20 / (1 + (1500 / np.maximum(f, 1)) ** 2))
        _K[n] = hp * sh
    y = np.fft.irfft(np.fft.rfft(m[:n], n) * _K[n], n)[:min(len(m), n)] ** 2
    w = max(1, min(len(y), int(0.3 * SR)))
    c = np.concatenate([[0], np.cumsum(y)])
    return float(np.sqrt(np.max(c[w:] - c[:-w]) / w)) + 1e-9


# ------------------------------------------------------------------------------------------------------- shaping a note
def onset(x: np.ndarray, share: float = 0.02) -> np.ndarray:
    m = np.abs(mono(x))
    on = int(np.argmax(m > share * m[:int(3 * SR)].max()))
    x = x[max(0, on - int(0.003 * SR)):].copy()
    k = min(len(x), int(0.002 * SR))
    x[:k] *= np.linspace(0, 1, k)[:, None]
    return x


def fadein(x: np.ndarray, secs: float = 0.02) -> np.ndarray:
    k = min(len(x), int(secs * SR))
    x = x.copy()
    x[:k] *= np.linspace(0, 1, k)[:, None]
    return x


def speaks(x: np.ndarray) -> float:
    """Seconds until the note reaches half the level it settles to in its first second."""
    m = mono(x)
    w = int(0.02 * SR)
    e = np.sqrt(np.convolve(m[:int(1.2 * SR)] ** 2, np.ones(w) / w, 'same'))
    if len(e) < w * 2:
        return 0.0
    ref = np.percentile(e[int(0.05 * SR):], 75) if len(e) > int(0.1 * SR) else e.max()
    return round(float(np.argmax(e > 0.5 * ref)) / SR, 3)


def fade_out(x: np.ndarray, secs: float) -> np.ndarray:
    f = min(int(secs * SR), len(x) // 2)
    x = x.copy()
    x[-f:] *= (0.5 * (1 + np.cos(np.linspace(0, np.pi, f))))[:, None]
    return x


def loop_solo(x: np.ndarray, root: float, a0: float, end: float, least: float = 0.45) -> tuple[np.ndarray, list[float]] | None:
    """Loop points where the wave and its vibrato meet themselves: the pair of moments whose surroundings correlate best."""
    m = mono(x)[:int(end * SR)]
    k = int(0.05 * SR)
    lo, hi = int(a0 * SR), len(m) - k - int(0.03 * SR)
    if hi - lo < least * SR:
        return None
    best = (-9, 0, 0)
    n = 1 << 18
    for e in np.linspace(max(lo + least * SR, lo + 0.55 * (hi - lo)), hi, 14).astype(int):
        ref = m[e - k:e + k]
        seg = m[lo - k:int(e - least * SR) + k]
        if len(seg) <= len(ref) + 8:
            continue
        cc = np.fft.irfft(np.fft.rfft(seg, n) * np.conj(np.fft.rfft(ref, n)), n)[:len(seg) - len(ref)]
        cs = np.concatenate([[0], np.cumsum(seg ** 2)])
        en = cs[len(ref):len(ref) + len(cc)] - cs[:len(cc)]
        nc = cc / np.sqrt(en * (ref @ ref) + 1e-12)
        i = int(np.argmax(nc))
        lev = abs(np.log(en[i] / (ref @ ref + 1e-12)))
        sc = nc[i] - 0.05 * lev + 0.02 * (e - (lo + i)) / SR
        if sc > best[0]:
            best = (sc, lo + i, e)
    _, s, e = best
    return bake(x, s, e, min(int(0.06 * SR), s, (e - s) // 2), power=False)


def loop_section(x: np.ndarray, a0: float, end: float, xf: float = 0.5) -> tuple[np.ndarray, list[float]] | None:
    """Many players: nothing lines up, so the end of the loop cross-fades with constant power into the run-up to its start."""
    s, e = int(a0 * SR), min(len(x), int(end * SR))
    f = min(int(xf * SR), s - 1, (e - s) // 2)
    if f < int(0.1 * SR):
        return None
    return bake(x, s, e, f, power=True)


def bake(x: np.ndarray, s: int, e: int, f: int, power: bool) -> tuple[np.ndarray, list[float]]:
    pad = min(1300, f // 2)                                  # the last stretch before the joint is all copy (27 ms: longer than a decoder's padding)
    r = np.clip(np.linspace(0, f / (f - pad), f), 0, 1)
    gi, go = (np.sin(r * np.pi / 2), np.cos(r * np.pi / 2)) if power else (r, 1 - r)
    y = x[:e].copy()
    y[e - f:e] = y[e - f:e] * go[:, None] + x[s - f:s] * gi[:, None]
    tail = y[s:s + int(0.06 * SR)]
    return np.concatenate([y, tail]), [round(s / SR, 6), round(e / SR, 6)]


# ------------------------------------------------------------------------------------------------------------ the sets
class Note:
    """One recording on its way into a set."""
    def __init__(self, x: np.ndarray, root: float, top: int = 127, cents: float | None = None, tag: str = '', pan: float = 0):
        self.x, self.root, self.top, self.cents, self.tag = x, root, top, cents, tag


def tune_of(n: Note, held: bool, how: str = 'comb') -> tuple[float, float]:
    """(cents from its note, unsteadiness: how far the pitch, vibrato averaged out, wanders)"""
    m = mono(n.x)
    if not held:
        c = b.cents_off(m, int(n.root), how)
        if c != c and hz(n.root) > 200:                      # high notes have too few partials to agree: the lowest one alone
            c = b.cents_off(m, int(n.root), 'peak')
        return (0.0 if c != c else c), 0.0
    if how == 'centre':                                      # a group: where the middle of its spread lies, over six partials
        a = int((speaks(n.x) + 0.1) * SR)
        q = m[a:a + int(2.7 * SR)]
        N = 1 << 19
        P = np.abs(np.fft.rfft(q * np.hanning(len(q)), N)) ** 2
        f = np.arange(len(P)) * SR / N
        num = den = 0.0
        for k in range(1, 7):
            f1 = k * hz(n.root)
            g = (f > f1 * 2 ** (-70 / 1200)) & (f < f1 * 2 ** (70 / 1200))
            e = P[g].sum() ** 0.5
            num += e * float((1200 * np.log2(f[g] / f1) * P[g]).sum() / P[g].sum())
            den += e
        return num / den, 0.0
    a = int((speaks(n.x) + 0.08) * SR)
    t, c, l = track(m[a:a + int(3.5 * SR)], n.root)
    if len(c) < 4:
        t, c, l = track(m, n.root)
    if not len(c):
        return 0.0, 99.0
    ok = l > 0.25 * l.max()
    c, l = c[ok], l[ok]
    md = float(np.median(c))
    keep = np.abs(c - md) < 80
    mean = float(np.average(c[keep], weights=l[keep]))
    k = min(len(c), 11)                                      # 0.22 s: a vibrato cycle
    slow = np.convolve(c[keep], np.ones(k) / k, 'valid') if keep.sum() >= k else c[keep]
    return mean, float(slow.max() - slow.min()) if len(slow) else 99.0


def thin(roots: list[int], step: int) -> list[int]:
    out: list[int] = []
    for r in sorted(roots):
        if not out or r - out[-1] >= step:
            out.append(r)
    return out


def write(name: str, notes: list[Note], *, held: str | None = None, maxlen: float = 3.0, short: list[Note] | None = None, below: float = 0.24, stereo: bool = False,
          kbps: int = 96, release: float = 0.2, step: int = 3, title: str = '', source: str = '', licence: str = 'CC0 1.0', how: str = 'comb', lo: int = 0, hi: int = 127, takes: int = 2,
          tops: dict[int, int] | None = None, unsteady: float = 45, tail: float = 0.35, shortlen: float = 0.7, share: float = 0.02, a0: float = 0.5, eq=None, keep_tuning: bool = False, fade: float = 0, least: float = 0.45, skip: float = 0.22, stretch: bool = False, settle: float = 0) -> None:
    """held: None (the note dies away), 'solo' or 'section' (how its loop is made)."""
    out = OUT / name
    out.mkdir(parents=True, exist_ok=True)
    for f in out.glob('*.mp3'):
        f.unlink()
    m = {'title': title, 'source': source, 'license': licence, 'kind': 'pitched', 'release': release}
    if fade:
        m['fade'] = fade
    size, report = 0, []

    def zones(ns: list[Note], is_held: str | None, ml: float, pre: str) -> list[dict]:
        nonlocal size
        ns = [n for n in ns if lo <= n.root <= hi]
        for n in ns:
            n.x = onset(n.x, share)
            if settle and is_held:                           # a flute that slides up into its note: start where it has arrived
                t, c, l = track(mono(n.x)[:int(1.2 * SR)], n.root, hop=0.01, win=0.05)
                md = float(np.median(c[len(c) // 2:]))
                g = np.nonzero(np.abs(c - md) < settle)[0]
                if len(g) and t[g[0]] > 0.04:
                    n.x = onset(fadein(n.x[int((t[g[0]] - 0.03) * SR):]), 0)
        by: dict[int, list[Note]] = {}
        for n in ns:
            c, u = tune_of(n, bool(is_held) and is_held != 'given', how)
            n.off, n.wander = (n.cents if n.cents is not None else c), u
            if stretch:                                      # a piano's octaves are tuned a little wide, its middle is not
                n.off -= max(0.0, (n.root - 62)) ** 1.5 * 0.055 - max(0.0, 45 - n.root) * 0.25
            by.setdefault(int(n.root), []).append(n)
        # drop takes that wander, unless a note would be left with none
        for r in list(by):
            good = [n for n in by[r] if n.wander <= unsteady and abs(n.off) < 90]
            if good:
                by[r] = good
            elif len(by) > 4:
                report.append(f'{r} dropped ({by[r][0].off:+.0f}c, wanders {by[r][0].wander:.0f})')
                del by[r]
        z = []
        for r in thin(list(by), step):
            layers: dict[int, list[Note]] = {}
            for n in by[r]:
                layers.setdefault(n.top, []).append(n)
            zl = []
            tl = sorted(layers)
            for i, top in enumerate(tl):
                fs, cs, at, lp = [], [], [], []
                for j, n in enumerate(sorted(layers[top], key=lambda n: n.wander)[:takes]):
                    x, loop = n.x, None
                    if is_held == 'given':                   # the maker of the note knows where it goes round
                        x, loop = bake(x, *n.loop, int(0.06 * SR), power=False)
                    elif is_held:
                        att = speaks(x)
                        end = min(ml, len(x) / SR - 0.05)
                        # stop before the player lets go
                        e = np.sqrt(np.convolve(mono(x) ** 2, np.ones(4800) / 4800, 'same'))[:int(end * SR)]
                        mid = np.median(e[int(min(att + 0.1, end / 2) * SR):])
                        above = np.nonzero(e > 0.5 * mid)[0]
                        end = min(end, above[-1] / SR) if len(above) else end
                        r2 = loop_solo(x, r, att + skip, end, least) if is_held == 'solo' else loop_section(x, att + a0, end)
                        if r2:
                            x, loop = r2
                        else:
                            x = fade_out(x[:int(min(ml, len(x) / SR) * SR)], 0.12)
                    else:
                        x = fade_out(x[:int(ml * SR)], tail if ml > 1 else 0.1)
                    if eq is not None:
                        x = eq(x, r)
                    x = x * (0.12 * (top / 127) ** 0.55 / loud(x))
                    pk = np.abs(x).max()
                    if pk > 0.98:
                        x = x * 0.98 / pk
                    f = f'{pre}{r}_{top}_{j}.mp3'
                    enc(x if stereo else mono(x)[:, None], out / f, kbps)
                    size += (out / f).stat().st_size
                    fs.append(f); cs.append(0 if keep_tuning else round(n.off, 1)); at.append(speaks(x)); lp.append(loop)
                L = {'top': 127 if i == len(tl) - 1 else top, 'files': fs, 'cents': cs}
                if max(at) > 0.012:
                    L['att'] = at
                if any(lp):
                    L['loop'] = lp
                zl.append(L)
            z.append({'root': r, 'layers': zl})
        return z

    # is each note in the octave it is filed under? a free pitch track settles it, by majority
    d = []
    for n in notes[::max(1, len(notes) // 9)]:
        q = mono(onset(n.x, share))[int(0.05 * SR):int(1.2 * SR)]
        if len(q) > 0.3 * SR and 36 < n.root < 90:
            with np.errstate(all='ignore'):
                _, p, c, l = yin(q, 40, 1500)
            g = (c > 0.8) & (l > 0.2 * l.max())
            if g.sum() > 3:
                d.append(round((float(np.median(p[g])) - n.root) / 12, 1))
    if d and abs(np.median(d)) > 0.4:
        report.append(f'OCTAVE? measured minus filed, in octaves: {d}')
    m['zones'] = zones(notes, held, maxlen, '')
    if short:
        m['short'] = {'below': below, 'zones': zones(short, None, shortlen, 's')}
    (out / 'map.json').write_text(json.dumps(m, separators=(',', ':')))
    cs = [c for z in m['zones'] for l in z['layers'] for c in l['cents']]
    lp = [q for z in m['zones'] for l in z['layers'] for q in l.get('loop', [])]
    print(f"{name}: {len(m['zones'])} notes {m['zones'][0]['root']}..{m['zones'][-1]['root']}, {len(cs)} files" + (f" + {sum(len(l['files']) for z in m['short']['zones'] for l in z['layers'])} short" if short else '')
          + f", {size >> 10} KB; as recorded {min(cs):+.0f}..{max(cs):+.0f} cents" + (f', {sum(1 for q in lp if q)} of {len(lp)} loop' if lp else '') + (' | ' + '; '.join(report) if report else ''), flush=True)


def enc(x: np.ndarray, path: Path, kbps: int) -> None:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', str(path)],
                   input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)


def listing(repo: str, pat: str) -> list[tuple[str, re.Match]]:
    return [(p, m) for p in b.tree(repo) if (m := re.search(pat, p))]


def named(repo: str, pat: str, tops: dict[str, int], octave: int | None = None, secs: float = 6) -> list[Note]:
    """Files whose name holds the note (group n, as A#3), a dynamic (v) and a take. The octave a library means is
    settled by what the recordings measure, by majority."""
    out, shifts = [], []
    for p, m in listing(repo, pat):
        g = m.groupdict()
        v = (g.get('v') or '').lower()
        if tops and v not in tops:
            continue
        q = re.fullmatch(r'([A-Ga-g])([#sb]?)(-?\d)', g['n'])
        r = 12 * (int(q[3]) + 1) + b.NOTE[q[1].lower()] + {'#': 1, 's': 1, 'b': -1, '': 0}[q[2]]
        x = read(SRC / repo / p, dur=secs)
        if len(x) < 2000:
            continue
        if octave is None and len(shifts) < 24:
            shifts.append(round((b.midi_of(b.f0(mono(onset(x)))) - r) / 12))
        out.append(Note(x, r, tops.get(v, 127) if tops else 127, tag=p))
    sh = octave if octave is not None else int(np.median(shifts))
    for n in out:
        n.root += 12 * sh
    return out


def sfz(path: str, repo: str, pick=None, secs: float = 6, base: str = '') -> list[Note]:
    """Regions of an sfz file: sample, root, top velocity."""
    txt = (SRC / repo / path).read_text(errors='replace')
    txt = re.sub(r'//.*', '', txt)
    for k, v in re.findall(r'#define\s+(\$\w+)\s+(\S+)', txt):
        txt = txt.replace(k, v)
    dp = re.search(r'default_path=(\S.*)', txt)
    folder = (SRC / repo / path).parent / ((dp[1].strip() if dp else '') + base)
    out, G, seen = [], {}, set()
    NAMES = {**b.NOTE}

    def key(s: str) -> int:
        q = re.fullmatch(r'([a-g][#b]?)(-?\d)', s.lower())
        return 12 * (int(q[2]) + 1) + NAMES[q[1]] if q else int(float(s))
    lev = {'global': 0, 'master': 1, 'group': 2, 'region': 3}
    stack = [{}, {}, {}, {}]

    def flush() -> None:
        o = {**stack[0], **stack[1], **stack[2], **stack[3]}
        if 'sample' not in o or not stack[3]:
            return
        f = folder / o['sample'].replace('\\', '/')
        if pick and not pick(o):
            return
        k = (str(f), o.get('hivel'))
        if k in seen or not f.exists():
            return
        seen.add(k)
        out.append(Note(read(f, dur=secs), key(o.get('pitch_keycenter', o.get('key', '60'))), int(o.get('hivel', 127)), tag=f.name))
    for h, body in re.findall(r'<(\w+)>([^<]*)', txt):
        if h not in lev:
            continue
        flush_needed = h == 'region' or True
        if flush_needed and stack[3]:
            flush()
        i = lev[h]
        stack[i] = {k.lower(): v.strip() for k, v in re.findall(r'(\w+)=(.*?)(?=\s+\w+=|\s*$)', body.strip().replace('\n', ' '))}
        for j in range(i + 1, 4):
            stack[j] = {}
    flush()
    return out


def lowpass(f0: float):
    return lambda x, r: np.stack([b.lowpass(x[:, c], f0) for c in range(x.shape[1])], 1)


def shelf(f0: float, db: float):
    """A treble shelf, for a recording made with a dull microphone or from too far off (docs/studio.md has the measurements)."""
    def go(x: np.ndarray, r: float) -> np.ndarray:
        q = (np.fft.rfftfreq(len(x), 1 / SR) / f0) ** 2
        g = 10 ** (db / 20 * q / (1 + q))
        return np.stack([np.fft.irfft(np.fft.rfft(x[:, c]) * g, len(x)) for c in range(x.shape[1])], 1)
    return go


def panned(x: np.ndarray, p: float) -> np.ndarray:
    m = mono(x)
    return np.stack([m * np.cos((p + 1) * np.pi / 4), m * np.sin((p + 1) * np.pi / 4)], 1) * 1.2


def near(ns: list[Note], root: float, top: int) -> Note:
    return min(ns, key=lambda n: (abs(n.root - root), abs(n.top - top)))


def blend(groups: list[tuple[list[Note], int, float, float]], roots: list[int], tops: list[int], held: bool = True) -> list[Note]:
    """A section made of single players: for every note, one recording of each player, moved to pitch, set beside each
    other. groups: (notes, transpose, pan, gain). Each player keeps a few cents and milliseconds of his own."""
    rng = np.random.default_rng(5)
    out = []
    for r in roots:
        for top in tops:
            parts = []
            for ns, tr, p, g in groups:
                n = near(ns, r + tr, top)
                if abs(n.root - r - tr) > 5:
                    continue
                if not hasattr(n, 'off'):
                    n.x = onset(n.x)
                    n.off, n.wander = tune_of(n, held)
                ratio = 2 ** ((r + tr - n.root - n.off / 100 + rng.normal(0, 0.04)) / 12)
                t = np.arange(int(len(n.x) / ratio)) * ratio
                y = np.interp(t, np.arange(len(n.x)), mono(n.x))
                s = int(max(0, speaks(y[:, None]) - 0.03) * SR)        # line their attacks up
                y = y[max(0, s - int(rng.uniform(0, 0.012) * SR)):]
                y[:96] *= np.linspace(0, 1, min(96, len(y)))
                parts.append(panned((y / loud(y[:, None]) * g)[:, None], p))
            if len(parts) < 2:
                continue
            L = min(len(q) for q in parts)
            out.append(Note(np.sum([q[:L] for q in parts], 0), r, top, 0.0))
    return out


_SF = {}


def fluid(program: int, lo: int = 0, hi: int = 127, secs: float = 4.0, at: int = 100) -> list[Note]:
    """The recordings behind one FluidR3 preset at velocity `at`, left and right joined; a short one is run on through its
    own loop so that it lasts."""
    import sf2
    if 'f' not in _SF:
        _SF['f'] = sf2.SF2(os.environ.get('FLUID', '/tmp/fluid/usr/share/sounds/sf2/FluidR3_GM.sf2'))
    f = _SF['f']
    pi = next(i for bk, p, _, i in f.presets() if bk == 0 and p == program)
    by: dict[int, dict[int, np.ndarray]] = {}
    for z in f.zones(pi):
        if not z['vel'][0] <= at <= z['vel'][1] or not lo <= z['root'] <= hi:
            continue
        x, (s, e), r = f.audio(z['sid']), z['loop'], z['rate']
        if z['mode'] and e > s + 8 and len(x) < secs * r:
            x = np.concatenate([x[:e], np.tile(x[s:e], int(np.ceil((secs * r - e) / (e - s))) + 1)])
        x = x[:int(secs * r)]
        n = int(len(x) * SR / r)
        X = np.fft.rfft(x)
        Y = np.zeros(n // 2 + 1, complex)
        k = min(len(X), len(Y))
        Y[:k] = X[:k]
        y = np.fft.irfft(Y, n) * n / len(x)
        by.setdefault(z['root'], {}).setdefault(int(np.sign(z['pan'])), y)
    out = []
    for r, c in by.items():
        l = c.get(-1, c.get(0, c.get(1)))
        q = c.get(1, l)
        m = min(len(l), len(q))
        out.append(Note(np.stack([l[:m], q[:m]], 1), r))
    return out


VS = Path(os.environ.get('VOCALSET', '/tmp/vs/FULL'))


def sung(singer: str, takes: list[tuple[str, str]], vowels: str, lo: float, hi: float, top: int = 127, least: float = 0.38, settle: float = 60) -> list[Note]:
    """Single notes cut out of a singer's scales and arpeggios (VocalSet). A note is a stretch where the pitch, vibrato
    smoothed away, stays put, from where it first comes within `settle` cents of its own mean. takes: (exercise, technique)."""
    out = []
    a, z = (75, 700) if singer.startswith('male') else (130, 1150)
    for ex, tech in takes:
        for p in sorted((VS / singer / ex / tech).glob('*.wav')):
            if p.stem[-1] not in vowels:
                continue
            x = read(p)
            m = mono(x)
            with np.errstate(all='ignore'):
                t, pt, c, l = yin(m, a, z)
                ok = (c > 0.8) & (l > 0.08 * l.max()) & np.isfinite(pt)
                v = np.pad(np.where(ok, pt, np.nan), 10, constant_values=np.nan)
                import warnings
                with warnings.catch_warnings():
                    warnings.simplefilter('ignore')
                    sm = np.array([np.nanmedian(v[i:i + 21]) if np.isfinite(v[i:i + 21]).sum() > 10 else np.nan for i in range(len(pt))])
            i = 0
            while i < len(sm):
                if not np.isfinite(sm[i]):
                    i += 1
                    continue
                j = i
                while j + 1 < len(sm) and np.isfinite(sm[j + 1]) and abs(sm[j + 1] - np.median(sm[i:j + 1])) < 0.55:
                    j += 1
                secs = (j - i) * 0.01
                g = ok[i:j + 1]
                if secs >= least and g.mean() > 0.9:
                    mean = float(np.mean(pt[i:j + 1][g]))
                    r = round(mean)
                    if lo <= r <= hi:
                        near_ = np.nonzero(np.abs(pt[i:j + 1] - mean) * 100 < settle)[0]
                        i += int(max(0, near_[0] - 1)) if len(near_) else 0
                        s, e = int(t[i] * SR), int((t[j] + 0.02) * SR)
                        q = x[max(0, s - int(0.02 * SR)):e].copy()
                        k = int(0.012 * SR)
                        q[:k] *= np.linspace(0, 1, k)[:, None]
                        nt = Note(straighten(q, r, 0.3 if settle > 30 else 0.07), r, top, 0.0, tag=f'{singer} {tech} {p.stem[-1]}')
                        nt.secs, nt.aim = secs, abs(100 * (mean - r))
                        out.append(nt)
                i = j + 1
    return out


def best_sung(ns: list[Note], per: int) -> list[Note]:
    """The longest notes at each pitch, those sung nearest to it first, spread over the vowels."""
    out = []
    for r in sorted({n.root for n in ns}):
        c = sorted((n for n in ns if n.root == r), key=lambda n: n.aim / 60 - n.secs)
        pick, vow = [], set()
        for n in c:
            if n.tag[-1] not in vow and len(pick) < per:
                pick.append(n)
                vow.add(n.tag[-1])
        out += pick
    return out
