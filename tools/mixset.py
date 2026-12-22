"""Sets each style's brightness gene and its six level genes, and measures the corrections that make them true.

Two things are written to js/mixes.js for every style:

  the genes   what the style is: how bright it is mixed (xBright) and how forward each part of the band sits (vDrums
              ... vPad). These come straight from the tables below (TILT: a class from -2 dark to +2 very bright;
              BAL: each part's offset in dB from where that part usually sits). They are a reading of how each genre
              is mixed: bass and drums forward in dub, guitars over everything in shoegaze, the soloist in front in
              jazz. They are judgement, and they are what the workshop shows and what a blend mixes.
  the trims   what this engine needs to deliver that (kTilt, kDrums ... kPad, in dB; hidden genes). tools/mixvet.cjs
              renders each part of the band alone and the whole mix, on two songs per style (SEEDS=2). From those:
              brightness is the mix's level above 3.5 kHz against its level from 150 Hz to 1.5 kHz, and a part's
              level is its gated loudness. A trim is the distance left between the measurement and the target once
              the genes are set.

Targets. Brightness is compared inside a family (except in the families of OWN, below), because a jazz trio and a trance track do not have the same spectrum
and should not: the reference is the family's median tilt, pulled 30% of the way to where the family's class would put
it against all styles; a style's target is that plus 2.5 dB for each class it stands from its family. The tilt trim
is limited to 3 dB (2 dB in the families of MIXED).
A part's target is where that part sits in most bands (the median over all styles, against the middle of each band)
plus the style's offset; trims are centred so the band as a whole is no louder, and limited to 8 dB.

usage:  python3 -I tools/mixset.py /tmp/mix/a_*.jsonl            writes js/mixes.js. The measurement must have been taken
                                                                  with the js/mixes.js now on disk (--baseline: with none;
                                                                  --rebase: also retake the yardsticks from it;
                                                                  --retilt: retake only the brightness ones, after the
                                                                  bank has changed, with the trims taken out by sum)
        python3 -I tools/mixset.py --check /tmp/mix/b_*.jsonl    how far each style now is from its target
A measurement of only some styles re-solves those and leaves every other style's line as it is.
"""
import json, math, os, re, statistics, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# SOUND=studio: solve the Studio band's own trims into js/mixes_studio.js. The genes and the level targets are the same (they are
# the style's); its brightness yardsticks are its own (tools/mixref_studio.json, retaken with --retilt).
STUDIO = os.environ.get('SOUND') == 'studio'
OUT = ROOT / 'js' / ('mixes_studio.js' if STUDIO else 'mixes.js')
ROLES = ['drums', 'perc', 'bass', 'comp', 'lead', 'pad']
GENE = {'drums': 'vDrums', 'perc': 'vPerc', 'bass': 'vBass', 'comp': 'vComp', 'lead': 'vLead', 'pad': 'vPad'}
STEP = 2.5            # dB of tilt per brightness class
PULL = 0.3            # how far a family's reference moves from its own median toward its class against all styles
# families whose members are different kinds of ensemble (a solo shakuhachi and a taiko troupe; ragtime and a film
# score; a tango quartet and a salsa band): a family median says less about any one of them, so their tilt trim is
# held to 2 dB. Elsewhere it is held to 3: most of a mix's tilt is its instruments, and a shelf should not fight them.
MIXED = {'latin', 'country'}
# families with no common ensemble at all: a shakuhachi, a taiko troupe and a gagaku orchestra share a region, not a sound.
# Comparing them only pulled each toward the others (a shakuhachi that matched real ones was asked for 15 dB more treble).
# Their brightness is what their instruments make it, plus the style's class (xBright); no tilt trim. The instruments
# themselves are held to recordings: docs/brightness.md.
OWN = {'ambient', 'modal', 'eastasia', 'southasia', 'seasia', 'centralasia'}
SOLO = {'kora', 'shanty'}      # and two styles without a band in families of bands

# ---- brightness classes: family, then the styles that differ
TILT_FAM = {'hiphop': -0.5, 'house': 0.5, 'techno': 0, 'breaks': 0, 'jamaican': -1, 'latin': 0, 'african': 0, 'jazz': -1, 'blues': -1, 'rock': 0, 'metal': 0,
            'country': 0, 'pop': 0.5, 'ambient': -0.5, 'modal': 0, 'eastasia': 0, 'southasia': 0, 'seasia': 0, 'centralasia': 0}
TILT = {
    'boombap': -1.5, 'trap': 0, 'drill': 0, 'lofi': -2, 'gfunk': 0, 'crunk': 0.5, 'newjack': 0.5, 'neosoul': -1, 'rnb': 0, 'grime': 0.5,
    'chicago': 0, 'deephouse': -0.5, 'frenchfilter': 0, 'amapiano': -0.5, 'gqom': -0.5,
    'dubtechno': -1.5, 'hardtechno': 0.5, 'trance': 1.5, 'psytrance': 1, 'electro': 0.5, 'gabber': 1,
    'jungle': 0.5, 'dnb': 0.5, 'liquid': 0.5, 'bigbeat': 0.5, 'ukfunky': 0.5, 'triphop': -1.5, 'idm': -1,
    'ska': 0, 'roots': -1.5, 'steppers': -1.5, 'dub': -2, 'dancehall': 0,
    'salsa': 1, 'mambo': 0.5, 'bolero': -1, 'merengue': 0.5, 'bachata': 0.5, 'reggaeton': 0.5, 'bossa': -1, 'tango': -0.5, 'soca': 1, 'zouk': 1, 'steelband': 0.5, 'son': 0,
    'afrobeat': -0.5, 'afrobeats': 0.5, 'soukous': 0.5, 'ethiojazz': -1, 'gnawa': -0.5, 'desertblues': -0.5,
    'bebop': -0.5, 'modal': -1.5, 'latinjazz': -0.5, 'fusion': 0.5, 'manouche': -0.5, 'smoothjazz': 0.5,
    'delta': -2, 'motown': 0, 'gospel': 0, 'jbfunk': 0, 'pfunk': 0, 'secondline': -0.5, 'gogo': 0,
    'rockabilly': -0.5, 'britinvasion': -0.5, 'psychedelic': -0.5, 'punk': 0.5, 'newwave': 0.5, 'grunge': -0.5, 'mathrock': 0.5,
    'heavymetal': 0.5, 'thrash': 0.5, 'doom': -2, 'blackmetal': 1,
    'oldtime': -0.5, 'bluegrass': 0.5, 'honkytonk': -0.5, 'westernswing': -0.5, 'outlaw': -0.5, 'popcountry': 1, 'shanty': -0.5, 'hawaiian': -0.5, 'musette': -0.5,
    'girlgroup': -1, 'citypop': 1, 'eurodance': 1.5, 'kpop': 1.5, 'hyperpop': 2, 'vaporwave': -2, 'chiptune': 1.5,
    'ambient': -1.5, 'drone': -2, 'minimalism': 0, 'baroque': 0, 'waltz': 0, 'march': 0, 'filmscore': 0, 'newage': 0,
    'filmi': 0.5, 'bhangra': 1, 'honkyoku': -0.5, 'guqin': -1, 'jingju': 1, 'chuida': 1,
}

# ---- balance offsets in dB against where each part usually sits: D drums, P percussion, B bass, C comp, L lead, A pad
BAL_FAM = {
    'hiphop': 'D+1 B+2 C-1', 'house': 'D+2 B+1 L-1 A+1', 'techno': 'D+3 B+1 C-1 L-2', 'breaks': 'D+3 B+2 L-1', 'jamaican': 'D+1 B+4 C-1 L-1',
    'latin': 'P+3 D-2 B+1 L+1', 'african': 'P+2 B+1 C+1', 'jazz': 'D-2 B+1 C-1 L+3', 'blues': 'B+1 L+2', 'rock': 'D+1 C+2 L+1', 'metal': 'D+2 B-1 C+3',
    'country': 'D-1 C+1 L+2', 'pop': 'D+1 L+2', 'ambient': 'D-4 B-1 A+5', 'modal': 'P+2 L+2', 'eastasia': 'L+3', 'southasia': 'L+3 A+1', 'seasia': 'P-1 B+1 C+1 L+1',
    'centralasia': 'L+3',
}
BAL = {
    'boombap': 'D+2 B+1 C-1', 'trap': 'D+1 B+3 C-1', 'drill': 'D+1 B+3 C-1', 'lofi': 'D-1 B+1 C+1 L-1', 'gfunk': 'D+1 B+2 L+1', 'crunk': 'D+2 B+3 C-1', 'newjack': 'D+2 B+1 L+1',
    'neosoul': 'D-1 B+1 C+1', 'rnb': 'D+1 B+1 L+1', 'grime': 'D+1 B+2',
    'disco': 'D+1 B+1 A+1', 'deephouse': 'D+2 B+1 C+1 A+2 L-1', 'acidhouse': 'D+2 B+3 L-1', 'amapiano': 'D-1 P+1 B+3 A+1', 'gqom': 'D+3 B+1 L-1',
    'dubtechno': 'B+1 C+2 A+2 L-2', 'trance': 'D+2 B+1 L+2 A+2', 'gabber': 'D+5 B+1 L-1', 'ebm': 'D+2 B+3 L-1', 'electro': 'D+2 B+1',
    'liquid': 'D+2 B+2 A+2', 'dubstep': 'D+2 B+4 L-1', 'triphop': 'D+1 B+2 C-1 L+1 A+1', 'idm': 'D+2 B+1', 'ukfunky': 'D+3 P+1 B+2 L-1',
    'ska': 'D+1 B+1 L+1', 'rocksteady': 'D+1 B+4 C-1 L+1', 'dub': 'D+2 B+5 C-2 L-3', 'dancehall': 'D+2 B+3',
    'bolero': 'D-5 L+2 B+1', 'chacha': 'D-6 P+3 B+1 L+1',      # cha-cha: the kit only ticks a rim, the percussion carries the rhythm
    'bossa': 'D-3 B0 C+1 L+1', 'tango': 'D-2 C+1 L+2', 'reggaeton': 'D+2 B+2 P+1', 'samba': 'P+4 D-2 B+1 L+1', 'cumbia': 'P+2 D-1 B+1 L+1',
    'bachata': 'P+2 D-2 B+1 L+2', 'soca': 'D+1 P+2 B+1 L+1', 'zouk': 'D+1 P+2 B+1 L+1', 'steelband': 'P+2 D-1 C+1 L+2', 'son': 'P+1 D-2 B+1 C+1 L+1',
    'afrobeats': 'D+1 P+1 B+2', 'kora': 'L+2 C+1', 'mbira': 'L+2 C+1 P+1',
    'swing': 'D-2 B+1 C-2 L+2', 'hardbop': 'D-1 B+1 C-1 L+3', 'fusion': 'D+1 B+1 L+2', 'smoothjazz': 'D-1 B+1 L+3', 'manouche': 'D-2 B+1 C+1 L+2',
    'delta': 'D-4 C+2 L+1', 'motown': 'P+3 B+2 L+1', 'stax': 'B+2 L+1', 'jbfunk': 'D+1 B+2 C+1 L+1', 'pfunk': 'D+1 B+3 L+1', 'gospel': 'C+1 L+2 B+1', 'secondline': 'D+1 B+1 L+2', 'gogo': 'D+1 P+3 B+1 L+1',
    'psychedelic': 'D+1 B+1 C+2 L+1', 'punk': 'D+1 C+3', 'shoegaze': 'D-1 C+4 L-2 A+1', 'postpunk': 'D+1 B+3 L+1', 'newwave': 'D+1 A+1 L+1', 'surf': 'D+1 L+3', 'prog': 'D+1 C+1 L+1 A+1', 'grunge': 'D+1 C+3 L+1',
    'mathrock': 'D+2 C+2', 'motorik': 'D+2 B+1 L+1',
    'doom': 'B+1 C+4', 'blackmetal': 'B-2 C+3', 'death': 'D+3 C+3',
    'bluegrass': 'B+1 C+1 L+2', 'oldtime': 'B+1 C+1 L+2', 'popcountry': 'D+1 C+1 L+2', 'celtic': 'D-1 L+3', 'honkytonk': 'D-2.5 C+1 L+2', 'outlaw': 'D-1 C+2 L+2', 'zydeco': 'P+1 B+1 L+2', 'polka': 'B+1 L+2 C+1', 'pipeband': 'D+2 L+3 A+2',
    'girlgroup': 'P+2 L+2 A+2', 'synthpop': 'D+1 B+1 L+2 A+1', 'eurodance': 'D+3 B+1 L+2', 'kpop': 'D+1 B+1 L+2', 'hyperpop': 'D+2 B+2 L+2', 'vaporwave': 'D-1 B+1 C+1 A+2',
    'chiptune': 'L+2', 'synthwave': 'D+1 B+1 L+1 A+2', 'citypop': 'D+1 B+1 C+1 L+2', 'yachtrock': 'D+1 C+1 L+2',
    'drone': 'D-4 B+2 A+6', 'berlin': 'D-2 C+2 L+1 A+2', 'minimalism': 'D-3 C+2 L+1 A+1', 'baroque': 'D-4 B+1 C+1 L+2', 'waltz': 'D-3 L+2 A+1', 'ragtime': 'D-4',
    'march': 'B+1 L+2', 'filmscore': 'D+2 P+1 B+2 A+1', 'newage': 'D-4 L+1 A+4',
    'raga': 'P+1 L+3 A+1', 'balkan7': 'D+1 P+2 B+1 L+2', 'gamelan': 'C+1 L+1', 'bhangra': 'D+1 P+3 L+2', 'filmi': 'P+1 L+3',
    'gagaku': 'L+3 C+3 A-2', 'tibetan': 'P+3 L+3', 'kumidaiko': 'D+4 P+2', 'samulnori': 'P+4', 'qawwali': 'P+2 L+3 C-1',
}
# parts that belong where they are but measure faint, because their strokes are short or few beside ringing strings and gongs: trimmed
# like any other (Mindanao's drum, the Jiangnan clapper, the Vietnamese song lang)
WHOLE = {'kulintang perc', 'sizhu perc', 'vietnam perc'}
CODE = {'D': 'drums', 'P': 'perc', 'B': 'bass', 'C': 'comp', 'L': 'lead', 'A': 'pad'}


def offsets(text: str) -> dict[str, float]:
    return {CODE[m.group(1)]: float(m.group(2)) for m in re.finditer(r'([DPBCLA])([+-]?\d+(?:\.\d+)?)', text)}


def db(x: float) -> float:
    return 20 * math.log10(x)


def styles() -> dict:
    js = ("import('./js/sound.js').then(s=>import('./js/genres.js').then(m=>{%s;return m})).then(m=>console.log(JSON.stringify(Object.fromEntries(m.GENRES.map(x=>[x.id,{fam:x.family,cPad:x.genome.cPad,xBright:x.genome.xBright,"
          "vDrums:x.genome.vDrums,vPerc:x.genome.vPerc,vBass:x.genome.vBass,vComp:x.genome.vComp,vLead:x.genome.vLead,vPad:x.genome.vPad,"
          "kTilt:x.genome.kTilt||0,kDrums:x.genome.kDrums||0,kPerc:x.genome.kPerc||0,kBass:x.genome.kBass||0,kComp:x.genome.kComp||0,kLead:x.genome.kLead||0,kPad:x.genome.kPad||0}])))))")
    js = js.replace('%s', "s.setSound('studio')" if STUDIO else '')
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, cwd=ROOT, check=True).stdout)


def measured(files: list[str]) -> dict:
    """style -> {'loud': {role: dB}, 'tilt': dB}, the mean over the songs measured"""
    acc: dict = {}
    for f in files:
        for line in open(f):
            x = json.loads(line)
            if 'err' in x:
                continue
            a = acc.setdefault(x['id'], {'loud': {r: [] for r in ROLES}, 'tilt': []})
            # Sam's Acoustic and BanJo engines play from a live clock and cannot be rendered offline: a plucked-string
            # stand-in is rendered in their place, and its level says nothing about theirs. Those parts get no trim.
            standin = {t.split('|')[0] for t in x['tracks'] if t.split('|')[1].startswith(('acoustic:', 'banjo:'))}
            for r, v in x['loud'].items():
                if v > 1e-4 and r not in standin:
                    a['loud'][r].append(db(v))
            a['tilt'].append(x['tilt']['high'])
    return {i: {'loud': {r: statistics.mean(v) for r, v in a['loud'].items() if v}, 'tilt': statistics.mean(a['tilt'])} for i, a in acc.items()}


def main() -> None:
    check = '--check' in sys.argv
    files = [a for a in sys.argv[1:] if a.endswith('.jsonl')]
    if '--baseline' in sys.argv:                 # the measurement was taken before there was a js/mixes.js: read the genes as they were then
        (ROOT / 'js' / 'mixes.js').write_text('export const MIXES = {};\n')
    # a style that is not in these measurements keeps the line it already has, so a few styles can be re-solved alone
    kept = {} if check else {m.group(1): m.group(0) for m in re.finditer(r'(?m)^  (\w+): \{ .* \}', OUT.read_text())}
    G, M = styles(), measured(files)
    # The yardsticks: where each part usually sits against the middle of its own band, and each family's median tilt.
    # They are taken once (--rebase, from a measurement made before any trims) and kept in tools/mixref.json: read
    # afresh from songs that already carry the trims, they would follow their own corrections around.
    refp = ROOT / 'tools' / ('mixref_studio.json' if STUDIO else 'mixref.json')
    if STUDIO and not refp.exists():
        refp.write_text((ROOT / 'tools' / 'mixref.json').read_text())
    if '--rebase' in sys.argv:
        rel = {r: [] for r in ROLES}
        for i, m in M.items():
            if len(m['loud']) >= 2:
                mid = statistics.median(m['loud'].values())
                for r, v in m['loud'].items():
                    rel[r].append(v - mid)
        refp.write_text(json.dumps({'norm': {r: round(statistics.median(v), 2) for r, v in rel.items()}, 'all': round(statistics.median(m['tilt'] for m in M.values()), 2),
                                    'family': {f: round(statistics.median(m['tilt'] for i, m in M.items() if G[i]['fam'] == f), 2) for f in TILT_FAM}}, indent=1) + '\n')
    if '--retilt' in sys.argv:
        raw = {i: m['tilt'] - G[i]['kTilt'] - (G[i]['xBright'] - 0.5) * 14 for i, m in M.items()}
        old = json.loads(refp.read_text())
        old['all'] = round(statistics.median(raw.values()), 2)
        old['family'] = {f: round(statistics.median(v for i, v in raw.items() if G[i]['fam'] == f), 2) for f in TILT_FAM}
        refp.write_text(json.dumps(old, indent=1) + '\n')
    ref = json.loads(refp.read_text())
    norm, ref_all, med_fam = ref['norm'], ref['all'], ref['family']
    ref_fam = {f: v + PULL * (ref_all + STEP * TILT_FAM[f] - v) for f, v in med_fam.items()}
    print('where each part usually sits against the middle of its band (dB):', ' '.join(f'{r} {norm[r]:+.1f}' for r in ROLES))
    print(f'tilt (above 3.5 kHz against 150 Hz to 1.5 kHz), all styles {ref_all:+.1f} dB; family medians:', ' '.join(f'{f} {v:+.0f}' for f, v in med_fam.items()))
    out, err_t, err_l, big, faint = {}, [], [], [], []
    DEF = {'drums': 0.8, 'perc': 0.55, 'bass': 0.8, 'comp': 0.6, 'lead': 0.7, 'pad': 0.45}       # the level genes' defaults (js/genes.js)
    KG = {'drums': 'kDrums', 'perc': 'kPerc', 'bass': 'kBass', 'comp': 'kComp', 'lead': 'kLead', 'pad': 'kPad'}
    for i in G:
        if i not in M:
            continue
        g, m = G[i], M[i]
        cls = TILT.get(i, TILT_FAM[g['fam']])
        off = offsets(BAL.get(i, BAL_FAM[g['fam']]))                  # a style's own line replaces its family's
        want_tilt = ref_fam[g['fam']] + STEP * (cls - TILT_FAM[g['fam']])
        k = 0.5 + 0.5 * min(1, max(0, g['cPad'] * 1.4))               # the pad's level is its gene times this (js/compose.js)
        bus = lambda r, gene, trim=0.0: (0.25 + 0.95 * gene * (k if r == 'pad' else 1)) * 10 ** (trim / 20)
        if check:                                                     # the song was rendered with the genes and trims in place
            dt = want_tilt - m['tilt']
            d = {r: norm[r] + off.get(r, 0) - v for r, v in m['loud'].items()}
        else:
            new = {k: g[k] for k in ('xBright', *GENE.values())} if STUDIO else {'xBright': round(min(0.9, max(0.1, 0.5 + cls * STEP / 14)), 2)}
            for r in [] if STUDIO else ROLES:                         # the gene that puts the part off dB from its default
                new[GENE[r]] = round(min(1, max(0.1, ((0.25 + 0.95 * DEF[r]) * 10 ** (off.get(r, 0) / 20) - 0.25) / 0.95)), 2)
            # what the measurement would have read with those genes (it was taken with the old ones and the old trims)
            dt = want_tilt - (m['tilt'] + (new['xBright'] - g['xBright']) * 14 - g['kTilt'])
            d = {r: norm[r] + off.get(r, 0) - (v + db(bus(r, new[GENE[r]]) / bus(r, g[GENE[r]], g[KG[r]]))) for r, v in m['loud'].items()}
        # A part that barely plays (a kit reduced to a few ticks, as in cha-cha-cha) measures far under where a whole
        # part of its kind sits; raising it that far would only make its stray hits loud. A part that would need more
        # than 12 dB up (before centring) is left untrimmed and out of the centring.
        if len(d) >= 3:
            for r in [r for r, v in d.items() if v - statistics.median(d.values()) > 12 and f'{i} {r}' not in WHOLE]:
                faint.append(f'{i} {r}'); del d[r]
        centre = statistics.mean(d.values()) if d else 0
        d = {r: v - centre for r, v in d.items()}
        if g['fam'] in OWN or i in SOLO: dt = 0.0
        else: err_t.append((abs(dt), i, dt))
        err_l += [(abs(v), i + ' ' + r, v) for r, v in d.items()]
        if check:
            continue
        cap = 2 if g['fam'] in MIXED else 3
        new['kTilt'] = round(max(-cap, min(cap, dt)) * 2) / 2
        for r, v in d.items():
            new[KG[r]] = round(max(-8, min(8, v)) * 2) / 2
            big.append((abs(v), i, r, v))
        for r in ROLES:                                               # a part that was not in the songs measured keeps the trim it had
            if r not in d and g[KG[r]] and f'{i} {r}' not in faint:
                new[KG[r]] = g[KG[r]]
        out[i] = {k: v for k, v in new.items() if k.startswith('k')} if STUDIO else new
    for name, e, lim in (('tilt', err_t, 2.0), ('levels', err_l, 3.0)):
        if not e:
            continue
        a = sorted(x[0] for x in e)
        print(f"{name}: {'distance from target' if check else 'correction needed'}, median {a[len(a) // 2]:.1f} dB, 90th percentile {a[int(len(a) * 0.9)]:.1f} dB, beyond {lim} dB: {sum(x > lim for x in a)} of {len(a)}")
        print('   furthest:', ', '.join(f'{x[1]} {x[2]:+.1f}' for x in sorted(e, reverse=True)[:12]))
    if faint:
        print('parts too faint to trim (more than 12 dB under where such a part sits):', ', '.join(faint))
    if check:
        return
    head = ('// Each style\'s mix: its brightness gene and level genes (what the style is: tools/mixset.py holds the tables) and\n'
            '// the hidden trims in dB that this engine was measured to need to deliver them (kTilt, kDrums ... kPad).\n'
            '// Do not edit by hand: change a target in tools/mixset.py, measure every style with tools/mixvet.cjs (SEEDS=2),\n'
            '// then run tools/mixset.py on the result.\n')
    if STUDIO:
        head = ('// The hidden mix trims (dB) the Studio band needs to deliver each style\'s mix, for the Sound switch\'s Studio setting. The\n'
                '// brightness and level genes themselves always come from js/mixes.js. Do not edit by hand: measure with\n'
                '// SOUND=studio SEEDS=2 node tools/mixvet.cjs, then run SOUND=studio python3 -I tools/mixset.py on the result.\n')
    line = lambda i, o: f"  {i}: {{ " + ', '.join(f'{k}: {v:g}' for k, v in o.items()) + ' }'
    body = ',\n'.join(line(i, out[i]) if i in out else kept[i] for i in G if i in out or i in kept)
    OUT.write_text(head + f'export const {"MIXES_STUDIO" if STUDIO else "MIXES"} = {{\n' + body + ',\n};\n')
    print(f'wrote {OUT.name}: {len(out)} styles solved, {sum(i in kept and i not in out for i in G)} kept as they were')


if __name__ == '__main__':
    main()
