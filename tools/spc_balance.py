"""Balance the 16-bit kits: read tools/drumvet.py's measurements of the kits as the 16-bit band plays them and write
each voice's correction (dB against the kit's snare) into tools/spc_palette.json as the kit's `trim`.

Only the kits with a Western layout are balanced (kick, snare, hats, toms, cymbals); the taiko, samul nori, luogu and
mridangam sets map other instruments onto those keys and keep their recorded balance.

Usage: node tools/drumvet.cjs && python3 -I tools/drumvet.py --json /tmp/drumvet/res.json && python3 -I tools/spc_balance.py
       then python3 -I tools/build_spc.py, and repeat once to confirm.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REP = {'std': 'sampler:rock', 'dry': 'sampler:funk', 'brush': 'sampler:brushes', 'power': 'sampler:metal', 'machine': 'sampler:linn',
       'e808': 'boxes:808', 'e909': 'boxes:909', 'march': 'sampler:drumline'}          # a style-side name that plays each kit
NOTES = {'kick': ['36'], 'rim': ['37'], 'clap': ['39'], 'chh': ['42'], 'phh': ['44'], 'ohh': ['46'], 'ride': ['51'], 'crash': ['49'], 'tomL': ['45', '47'], 'tomH': ['50']}

if __name__ == '__main__':
    res = json.loads(Path('/tmp/drumvet/res.json').read_text())
    path = ROOT / 'tools' / 'spc_palette.json'
    P = json.loads(path.read_text())
    for kit, key in REP.items():
        off, trim = res[key]['off'], dict(P['kits'][kit].get('trim') or {})
        snare = trim.pop('38', 0)
        for voice, notes in NOTES.items():
            if res[key]['m'][voice]['peak'] < -60: continue
            for n in notes:
                trim[n] = round(max(-12.0, min(12.0, trim.get(n, 0) - off[voice])), 1)
        # hold the kit's overall level: move the snare instead when everything else wants to go the same way
        vals = sorted(trim.values()); mid = vals[len(vals) // 2]
        P['kits'][kit]['trim'] = {n: round(v - mid, 1) for n, v in trim.items()} | {'38': round(snare - mid, 1)}
        print(f"{kit:8s} " + ' '.join(f"{n}:{v:+.1f}" for n, v in sorted(P['kits'][kit]['trim'].items())))
    path.write_text(json.dumps(P, indent=1) + '\n')
