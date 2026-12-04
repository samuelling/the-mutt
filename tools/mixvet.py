"""Reads what tools/mixvet.cjs measured (each part of each style, alone, in dB) and lists the parts that sit far from
where that part sits in most styles. A part's level is taken against the middle of its own band, so a loud style and a
quiet one compare; the genome's level genes are printed beside it, since a style may mean a part to be loud.
usage: python3 -I tools/mixvet.py /tmp/mix/part_*.jsonl [limit dB]"""
import json, sys, math, statistics, subprocess
files = [a for a in sys.argv[1:] if a.endswith('.jsonl')]
lim = next((float(a) for a in sys.argv[1:] if not a.endswith('.jsonl')), 7.0)
rows = [json.loads(l) for f in files for l in open(f)]
genes = json.loads(subprocess.run(['node', '-e', "import('./js/genres.js').then(m=>console.log(JSON.stringify(Object.fromEntries(m.GENRES.map(x=>[x.id,{drums:x.genome.vDrums,perc:x.genome.vPerc,bass:x.genome.vBass,comp:x.genome.vComp,lead:x.genome.vLead,pad:x.genome.vPad,fam:x.family}])))))"], capture_output=True, text=True).stdout)
ROLES = ['drums', 'perc', 'bass', 'comp', 'lead', 'pad']
rel = {r: [] for r in ROLES}
for x in rows:
    db = {r: 20 * math.log10(v) for r, v in x.get('rms', {}).items() if v > 0}
    if len(db) < 2:
        continue
    mid = statistics.median(db.values())
    x['rel'] = {r: v - mid for r, v in db.items()}
    for r, v in x['rel'].items():
        rel[r].append(v)
med = {r: statistics.median(v) for r, v in rel.items() if v}
print('where each part usually sits against the middle of its band (dB):', ' '.join(f'{r} {med[r]:+.1f}' for r in ROLES if r in med))
out = []
for x in rows:
    for r, v in x.get('rel', {}).items():
        d = v - med[r]
        if abs(d) >= lim:
            inst = ' + '.join(t.split('|')[1] for t in x['tracks'] if t.startswith(r + '|'))
            out.append((d, x['id'], r, inst, genes[x['id']][r]))
for d, i, r, inst, g in sorted(out):
    print(f'{d:+6.1f} dB  {i:13s} {r:5s} {inst:40s} level gene {g}')
print(len(out), 'parts beyond', lim, 'dB of', sum(len(x.get('rel', {})) for x in rows))
