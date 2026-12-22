"""Minimal SoundFont 2 reader: presets -> zones with samples, roots, loops, tuning."""
import struct, numpy as np
from pathlib import Path
class SF2:
    def __init__(s, path):
        d = s.d = Path(path).read_bytes(); s.ck = {}
        def walk(o, e):
            while o < e - 8:
                i, n = d[o:o+4], struct.unpack('<I', d[o+4:o+8])[0]
                if i in (b'RIFF', b'LIST'): walk(o+12, o+8+n)
                else: s.ck[i] = (o+8, n)
                o += 8 + n + (n & 1)
        walk(0, len(d))
        rec = lambda c, f: [struct.unpack_from(f, d, s.ck[c][0]+k) for k in range(0, s.ck[c][1], struct.calcsize(f))]
        s.phdr = rec(b'phdr', '<20sHHHIII'); s.pbag = rec(b'pbag', '<HH'); s.pgen = rec(b'pgen', '<Hh')
        s.inst = rec(b'inst', '<20sH'); s.ibag = rec(b'ibag', '<HH'); s.igen = rec(b'igen', '<Hh'); s.shdr = rec(b'shdr', '<20sIIIIIBbHH')
        s.smpl = s.ck[b'smpl'][0]
    n = staticmethod(lambda b: b.split(b'\0')[0].decode('latin1'))
    def presets(s): return [(p[2], p[1], s.n(p[0]), i) for i, p in enumerate(s.phdr[:-1])]
    def gens(s, bag, gen, a, b):
        g = []
        for k in range(a, b):
            z = {}
            for o, v in gen[bag[k][0]:bag[k+1][0]]: z[o] = v
            g.append(z)
        return g
    def zones(s, pi):
        out = []; pz = s.gens(s.pbag, s.pgen, s.phdr[pi][3], s.phdr[pi+1][3]); pg = {}
        for k, z in enumerate(pz):
            if 41 not in z:
                if k == 0: pg = z
                continue
            z = {**pg, **z}; ii = z[41]; ig = {}
            for j, q in enumerate(s.gens(s.ibag, s.igen, s.inst[ii][1], s.inst[ii+1][1])):
                if 53 not in q:
                    if j == 0: ig = q
                    continue
                q = {**ig, **q}; h = s.shdr[q[53]]
                rng = lambda g, o: ((g[o] & 255), (g[o] >> 8) & 255) if o in g else (0, 127)
                a, b = rng(z, 43), rng(q, 43); va, vb = rng(z, 44), rng(q, 44)
                kl, vl = (max(a[0], b[0]), min(a[1], b[1])), (max(va[0], vb[0]), min(va[1], vb[1]))
                if kl[0] > kl[1] or vl[0] > vl[1]: continue
                root = q[58] if q.get(58, -1) >= 0 else h[6]
                cents = h[7] + q.get(52, 0) + z.get(52, 0) + 100*(q.get(51, 0) + z.get(51, 0))
                out.append(dict(inst=s.n(s.inst[ii][0]), sample=s.n(h[0]), sid=q[53], key=kl, vel=vl, root=root, cents=cents, rate=h[5], n=h[2]-h[1], loop=(h[3]-h[1], h[4]-h[1]), mode=q.get(54, 0) & 3, pan=q.get(17, 0), type=h[9], att=q.get(48, 0) + z.get(48, 0), scale=q.get(56, 100)))
        return out
    def audio(s, sid):
        h = s.shdr[sid]; return np.frombuffer(s.d, '<i2', h[2]-h[1], s.smpl + 2*h[1]).astype(np.float64) / 32768
