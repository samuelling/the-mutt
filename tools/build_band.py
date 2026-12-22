#!/usr/bin/env python3
"""Build the recorded band (instruments/samples/, one folder per set) that the Studio sound plays its strings, winds,
brass, voices, keyboards and plucked instruments with; js/recorded.js says which part gets which set.

    SAMPLE_SRC=/path/to/clones FLUID=FluidR3_GM.sf2 VOCALSET=/path/FULL CHOIR=/path/epic-choir OLPC=/path python3 -I tools/build_band.py [set ...]

SAMPLE_SRC holds clones of sgossner/VSCO-2-CE, sgossner/VCSL, sfzinstruments/{aliexpress-erhu, karoryfer-bigcat.cello, ganjo,
jlearman.SteelDrum, jlearman.jRhodes3c, GregSullivan.E-Pianos, Discord-SFZ-GM-Bank} and freepats/{spanish-classical-guitar, ukulele1,
button-accordion-HN, bagpipe, old-piano-FB}. Licences and credits are in CREDITS.md; the method is in tools/bandlib.py.
"""
import os
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bandlib import *  # noqa: E402,F403
from bandlib import SR, Note, track, best_sung, blend, fluid, listing, lowpass, shelf, mono, named, onset, read, sfz, straighten, sung, fadein, tune_of, write, OUT, SRC  # noqa: E402

V = 'VSCO-2-CE'
VS2 = 'VSCO 2 Community Edition, Versilian Studios, CC0'
FL = 'FluidR3 GM by Frank Wen, MIT licence'
N = r'(?P<n>[A-G]#?-?\d)'
SETS = {}


def band(f):
    SETS[f.__name__] = f
    return f


# ------------------------------------------------------------------------------------------------------ bowed strings
def vln(kind):
    return named(V, rf'Strings/Violin Section/{kind}/.*_{N}_(?P<v>v\d)', {'v1': 74, 'v2': 127})


def vla(kind):
    return named(V, rf'Strings/Viola Section/{kind}/.*_{N}_(?P<v>v\d)', {'v1': 74, 'v2': 127})


def vcl(kind):
    return named(V, rf'Strings/Cello Section/{kind}/.*_{N}_(?P<v>v\d)', {'v1': 74, 'v2': 127, 'v3': 127})


def cut(ns, lo, hi):
    return [n for n in ns if lo <= n.root <= hi]


@band
def strings():
    s = cut(vcl('susvib'), 36, 53) + cut(vla('susvib'), 54, 63) + cut(vln('susVib'), 64, 100)
    p = cut(vcl('spic'), 36, 53) + cut(vla('spic'), 54, 63) + cut(vln('Spic'), 64, 100)
    write('strings', s, step=4, held='section', maxlen=3.6, short=p, stereo=True, kbps=112, release=0.45, takes=2, title='String orchestra: cellos, violas and violins', source=VS2)


@band
def violins():
    write('violins', vln('susVib'), held='section', maxlen=3.6, short=vln('Spic'), stereo=True, kbps=112, release=0.4, title='Violin section', source=VS2)


@band
def celli():
    write('celli', vcl('susvib'), held='section', maxlen=3.6, short=vcl('spic'), stereo=True, kbps=112, release=0.4, title='Cello section', source=VS2)


@band
def contrabass():
    t = {'v1': 74, 'v3': 127}
    write('contrabass', named(V, rf'Solo Contrabass/SusVib/.*_{N}_(?P<v>v\d)', t), held='solo', maxlen=3.2, short=named(V, rf'Solo Contrabass/Spic/.*_{N}_(?P<v>v\d)', t), release=0.3, title='Double bass, bowed', source=VS2)


@band
def violin():
    write('violin', named(V, rf'Solo Violin/Arco Vib/.*_{N}_(?P<v>[pf])\.', {'p': 74, 'f': 127}), held='solo', maxlen=3, short=named(V, rf'Solo Violin/spic/.*_{N}_(?P<v>v\d)', {'v1': 74, 'v2': 127}),
          release=0.16, title='Solo violin', source=VS2)


@band
def cello():
    src = 'Karoryfer x bigcat cello, CC0'
    write('cello', named('karoryfer-bigcat.cello', r'Samples/sus/(?P<n>[A-G]b?\d)_(?P<v>mp|f)_[dg]', {'mp': 80, 'f': 127}), held='solo', maxlen=3, short=named('karoryfer-bigcat.cello', r'Samples/staccato/(?P<n>[A-G]b?\d)_(?P<v>mf|f)_[12]\.', {'mf': 80, 'f': 127}),
          release=0.2, title='Solo cello', source=src, takes=1)


@band
def erhu():
    write('erhu', named('aliexpress-erhu', r'Samples/sus/erhu_(?P<n>[a-g]b?\d)_sus', {}), held='solo', maxlen=2.8, short=named('aliexpress-erhu', r'Samples/stac/erhu_(?P<n>[a-g]b?\d)_stac', {}), step=2, release=0.14, eq=shelf(3000, 6),
          title='Erhu', source='aliexpress-erhu, sfzinstruments, CC0')


# -------------------------------------------------------------------------------------------------------- winds, brass
@band
def flute():
    s = named(V, rf'Flute/expvib/.*_{N}_', {}) + named(V, rf'Flute/susvib/.*_{N}_', {})
    write('flute', s, held='solo', maxlen=3, short=named(V, rf'Flute/stac/.*_{N}_(?P<v>v\d)', {'v2': 127}), release=0.12, title='Flute', source=VS2)


@band
def fluteplain():
    write('fluteplain', named(V, rf'Flute/susNV/.*_{N}_(?P<v>v\d)', {'v1': 80, 'v3': 127}), held='solo', maxlen=3, short=named(V, rf'Flute/stac/.*_{N}_(?P<v>v\d)', {'v2': 127}), release=0.12, title='Flute, no vibrato', source=VS2)


@band
def clarinet():
    write('clarinet', named(V, rf'Clarinet/susLong/.*_{N}_(?P<v>v\d)', {'v1': 74, 'v3': 127}), held='solo', maxlen=3, short=named(V, rf'Clarinet/stac/.*_{N}_(?P<v>v\d)', {'v2': 127}), release=0.1, title='Clarinet', source=VS2)


@band
def oboe():
    write('oboe', named(V, rf'Oboe/Vib/.*_{N}_(?P<v>v\d)', {'v1': 74, 'v3': 127}), held='solo', maxlen=3, short=named(V, rf'Oboe/Stacc/.*_{N}_(?P<v>v\d)', {'v2': 127}), release=0.1, title='Oboe', source=VS2)


@band
def bassoon():
    write('bassoon', named(V, rf'Bassoon/vib/.*_{N}_(?P<v>v\d)', {'v2': 127}) + named(V, rf'Bassoon/sus/.*_{N}_(?P<v>v\d)', {'v2': 127}), held='solo', maxlen=3, short=named(V, rf'Bassoon/stac/.*_{N}_(?P<v>v\d)', {'v2': 127}), release=0.12, takes=1, title='Bassoon', source=VS2)


@band
def trumpet():
    write('trumpet', named(V, rf'Trumpet/susvib/.*_{N}_(?P<v>v\d)', {'v1': 80, 'v2': 127}), held='solo', maxlen=3, short=named(V, rf'Trumpet/stac/.*_{N}_(?P<v>v\d)', {'v1': 80, 'v3': 127, 'v2': 127}), release=0.12, title='Trumpet', source=VS2)


@band
def harmon():
    write('harmon', named(V, rf'Trumpet/harmonM-sus/.*_{N}_(?P<v>v\d)', {'v1': 80, 'v3': 127}), held='solo', maxlen=3, release=0.14, title='Trumpet with a harmon mute', source=VS2)


@band
def trombone():
    write('trombone', named(V, rf'Tenor Trombone/vib/.*_{N}_', {}) + named(V, rf'Tenor Trombone/sus/.*_{N}_(?P<v>v\d)', {'v1': 80, 'v2': 127}), held='solo', maxlen=3, short=named(V, rf'Tenor Trombone/stac/.*_{N}_(?P<v>v\d)', {'v1': 80, 'v2': 127}), release=0.14, title='Tenor trombone', source=VS2)


@band
def horn():
    write('horn', named(V, rf'F Horn/sus/.*_{N}_(?P<v>v\d)', {'v1': 74, 'v3': 127, 'v2': 127}), held='solo', maxlen=3, short=named(V, rf'F Horn/stac/.*_{N}_(?P<v>v\d)', {'v2': 127}), release=0.2, title='French horn', source=VS2)


@band
def tuba():
    write('tuba', named(V, rf'Tuba/sus/.*_{N}_(?P<v>v\d)', {'v1': 74, 'v3': 127, 'v2': 127}), held='solo', maxlen=2.5, short=named(V, rf'Tuba/stac/.*_{N}_(?P<v>v\d)', {'v2': 127, 'v3': 127}), below=0.35, release=0.12, title='Tuba', source=VS2)


def old_bone():
    return named(V, rf'OldTrombone/Sustain/.*_{N}_(?P<v>v\d)', {'v1': 80, 'v3': 127})


def tsax():
    return [Note(read(SRC / 'VCSL' / p, dur=4), r, t) for p, r, t in _tsax()]


def _tsax():
    import re
    from build_samples import NOTE
    out = []
    for p, m in listing('VCSL', r'Tenor Saxophone/Non-Vibrato/.*_(?P<n>[A-G]#?)(?P<o>\d)_.*'):
        out.append((p, 12 * (int(m['o']) + 1) + NOTE[m['n'].lower()], 127))
    return out


@band
def hornsection():
    """Two trumpets, a trombone and the other trombone, each a recording of its own, standing apart."""
    tr, tr2 = (named(V, rf'Trumpet/{k}/.*_{N}_(?P<v>v\d)', t) for k, t in (('susvib', {'v1': 80, 'v2': 127}), ('sus', {'v1': 80, 'v3': 127})))
    tb, ob = named(V, rf'Tenor Trombone/sus/.*_{N}_(?P<v>v\d)', {'v1': 80, 'v2': 127}), old_bone()
    st, sb = named(V, rf'Trumpet/stac/.*_{N}_(?P<v>v\d)', {'v2': 127}), named(V, rf'Tenor Trombone/stac/.*_{N}_(?P<v>v\d)', {'v2': 127})
    long = blend([(tb, 0, -0.45, 1), (ob, 0, 0.45, 0.9), (tr, 12, 0.15, 0.4)], list(range(46, 58, 3)), [80, 127]) + blend([(tr, 0, -0.35, 1), (tr2, 0, 0.35, 0.9), (tb, 0, 0.0, 0.7), (ob, -12, 0.5, 0.45)], list(range(58, 83, 3)), [80, 127])
    sh = blend([(sb, 0, -0.4, 1), (sb, 1, 0.4, 0.9)], list(range(46, 58, 3)), [127], False) + blend([(st, 0, -0.35, 1), (st, 2, 0.35, 0.8), (sb, 0, 0, 0.8)], list(range(58, 83, 3)), [127], False)
    write('hornsection', long, held='section', maxlen=2.4, a0=0.45, short=sh, below=0.3, stereo=True, kbps=112, release=0.12, title='Horn section: trumpets and trombones', source=VS2)


@band
def bones():
    tb, ob = named(V, rf'Tenor Trombone/sus/.*_{N}_(?P<v>v\d)', {'v1': 80, 'v2': 127}), old_bone()
    sb = named(V, rf'Tenor Trombone/stac/.*_{N}_(?P<v>v\d)', {'v2': 127})
    long = blend([(tb, 0, -0.45, 1), (ob, 0, 0.45, 1), (tb, 2, 0.05, 0.7)], list(range(40, 71, 3)), [80, 127])
    write('bones', long, held='section', maxlen=2.4, a0=0.45, short=blend([(sb, 0, -0.4, 1), (sb, 2, 0.4, 0.9)], list(range(40, 71, 3)), [127], False), below=0.3, stereo=True, kbps=112, release=0.14, title='Trombone section', source=VS2)


# --------------------------------------------------------------------------------------------------------------- voices
CH = Path(os.environ.get('CHOIR', '/tmp/vs/ec'))
CHS = 'epic-choir by thepok, made from VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018), CC BY 4.0'
VSS = 'cut from VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018), CC BY 4.0'


def choir(vowel, parts, dyn=(('p', 74), ('f', 127))):
    from build_samples import NOTE
    import re
    out = []
    for part, lo, hi in parts:
        for d, top in dyn:
            for p in sorted((CH / 'samples' / part).glob(f'{part}_{vowel}_{d}_*.wav')):
                m = re.search(r'_([A-G])(s?)(\d)$', p.stem)
                r = 12 * (int(m[3]) + 1) + NOTE[m[1].lower()] + (1 if m[2] else 0)
                if lo <= r <= hi:
                    out.append(Note(fadein(read(p, ss=0.6, dur=5), 0.06), r, top))
    return out


SATB = [('B', 40, 50), ('T', 51, 59), ('A', 60, 67), ('S', 68, 90)]


@band
def aahs():
    write('aahs', choir('ah', SATB), how='centre', step=4, held='section', maxlen=3.8, stereo=True, kbps=112, release=0.5, licence='CC BY 4.0', title='Mixed choir, ah', source=CHS)


@band
def oohs():
    write('oohs', choir('oo', SATB), how='centre', step=4, held='section', maxlen=3.8, stereo=True, kbps=112, release=0.5, licence='CC BY 4.0', title='Mixed choir, oo', source=CHS)


@band
def menoh():
    write('menoh', choir('oh', [('B', 40, 53), ('T', 54, 72)]), how='centre', step=4, held='section', maxlen=3.4, stereo=True, kbps=112, release=0.4, licence='CC BY 4.0', title="Men's choir, oh", source=CHS)


@band
def crowd():
    write('crowd', choir('ah', [('B', 40, 53), ('T', 54, 62), ('A', 63, 80)], (('f', 127),)), how='centre', step=4, held='section', maxlen=2.2, stereo=True, kbps=112, release=0.2, licence='CC BY 4.0', title='A group singing ah, loud', source=CHS)


def solo(name, singer, long, brief, vowels, lo, hi, title):
    """One singer: held notes from one way of singing, short ones from a steadier way (VocalSet's belt or breathy exercises
    have the least vibrato, so a sixteenth note lands on its pitch and not somewhere in a wobble)."""
    k = lambda t: [(e, x) for x in t for e in ('scales', 'arpeggios')]  # noqa: E731
    write(name, best_sung(sung(singer, k(long), vowels, lo, hi), 3), held='solo', maxlen=1.8, step=2, takes=3, release=0.14, fade=4, unsteady=80, least=0.17, skip=0.1,
          short=best_sung(sung(singer, k(brief), vowels, lo, hi, least=0.25, settle=25), 2), below=0.3, shortlen=0.42, licence='CC BY 4.0', title=title, source=VSS)


@band
def soulvox():
    solo('soulvox', 'female8', ('slow_piano', 'slow_forte'), ('belt',), 'aoe', 56, 82, 'Solo singer, chest voice')


@band
def breathyvox():
    solo('breathyvox', 'female6', ('breathy', 'slow_piano'), ('breathy',), 'aou', 56, 82, 'Solo singer, breathy')


@band
def altovox():
    solo('altovox', 'female5', ('slow_forte', 'slow_piano'), ('belt', 'breathy'), 'aoe', 55, 82, 'Mezzo-soprano')


@band
def sopranovox():
    solo('sopranovox', 'female7', ('slow_piano', 'slow_forte'), ('belt', 'breathy'), 'aoe', 56, 88, 'Soprano')


@band
def tenorvox():
    solo('tenorvox', 'male9', ('slow_forte', 'slow_piano'), ('belt', 'breathy'), 'aoe', 46, 80, 'High male voice')


@band
def baritonevox():
    solo('baritonevox', 'male3', ('vibrato', 'slow_forte'), ('belt', 'slow_piano'), 'aoe', 43, 76, 'Baritone')


@band
def croonvox():
    solo('croonvox', 'male6', ('slow_piano',), ('breathy', 'belt'), 'aou', 45, 72, 'A soft male voice')


# ---------------------------------------------------------------------------------------------------- keys and squeezers
@band
def rhodes():
    ns = sfz('jRhodes3c-looped-flac-sfz/_jRhodes-mono-looped.sfz', 'jlearman.jRhodes3c', secs=8)
    vel = sorted({n.top for n in ns})
    keep = {vel[1]: 72, vel[-2]: 105, 127: 127}
    ns = [n for n in ns if n.top in keep]
    for n in ns:
        n.top = keep[n.top]
    write('rhodes', ns, maxlen=4.5, takes=1, release=0.18, tail=1.5, licence='CC BY 4.0', title='Rhodes Mark I, 1977', source='jRhodes3c by Jeff Learman, CC BY 4.0')


@band
def wurli():
    ns = sfz('Wurlitzer EP200/Wurlitzer EP200.sfz', 'GregSullivan.E-Pianos', secs=6)
    keep = {t: t for t in sorted({n.top for n in ns})[1:]}
    write('wurli', [n for n in ns if n.top in keep], maxlen=3.2, takes=1, release=0.14, tail=1.2, licence='CC BY 3.0', title='Wurlitzer EP200', source="Greg Sullivan's E-Pianos, CC BY 3.0")


@band
def honky():
    ns = [Note(read(p, dur=5), 0) for p in []] or named('old-piano-FB', r'^samples/(?P<n>[A-G]#?\d)\.flac', {}, secs=5)
    for n in ns:                                             # keep it sour, but around the band's pitch: a third of each string's error
        n.x = onset(n.x)
        n.cents = tune_of(n, False)[0] * 0.67
    write('honky', ns, maxlen=3.4, release=0.2, tail=1.2, eq=shelf(2000, 6), title='An old upright piano, not quite in tune', source='FreePats Old Piano FB, CC0', lo=28)


@band
def uprightpiano():
    ns = named('VCSL', r'Upright Piano, Knight/Sustains/Player_(?P<v>vl\d)_rr1_(?P<n>[A-G]#?-?\d)\.', {'vl1': 80, 'vl2': 127}, secs=6)
    write('uprightpiano', ns, maxlen=3.4, release=0.2, tail=1.2, stretch=True, eq=shelf(2000, 9), lo=28, title='Knight upright piano', source='VCSL, Versilian Studios, CC0')


@band
def accordion():
    write('accordion', fluid(21, 0, 90, 5), held='section', maxlen=4, a0=0.35, stereo=True, kbps=112, release=0.08, licence='MIT', title='Accordion', source=FL)


@band
def dulcimer():
    write('dulcimer', fluid(15), maxlen=2.4, stereo=True, kbps=112, release=0.6, tail=1.0, licence='MIT', title='Hammered dulcimer', source=FL)


@band
def bagpipe():
    ns = sfz('Bagpipe 20260806.sfz', 'bagpipe', secs=8)
    write('bagpipe', [n for n in ns if n.root > 58], held='solo', maxlen=3, step=1, takes=1, release=0.05, title='Bagpipe chanter', source='FreePats Bagpipe, CC0')
    write('drones', [n for n in ns if n.root <= 58], held='section', maxlen=6, takes=1, release=0.5, title='Bagpipe drones', source='FreePats Bagpipe, CC0')


@band
def shehnai():
    ns = sfz('Discord GM/Melodic/112-Shanai/Shanai.sfz', 'Discord-SFZ-GM-Bank', secs=6)
    for n in ns:
        n.root += 24                                         # the sfz numbers its octaves its own way
    write('shehnai', ns, unsteady=60, held='solo', maxlen=3, takes=1, release=0.1, title='Shehnai', source='Dr. Narayan Bhagawan Raikar, Discord SFZ GM Bank, CC0')


# ------------------------------------------------------------------------------------------------------ plucked, struck
@band
def steelguitar():
    ns = sfz('Discord GM/Melodic/026-Acoustic Guitar (steel)/_MartinGM2-loop-sw.sfz', 'Discord-SFZ-GM-Bank', pick=lambda o: o.get('sw_last') == '21', secs=6)
    write('steelguitar', ns, maxlen=4.2, kbps=112, release=0.12, tail=1.5, title='Steel-string guitar, Martin HD28', source='Jeff Learman, Discord SFZ GM Bank, CC0')


@band
def nylon():
    ns = sfz('SpanishClassicalGuitar-20190618.sfz', 'spanish-classical-guitar', secs=5)
    write('nylon', ns, maxlen=3.6, kbps=112, release=0.12, tail=1.4, title='Classical guitar, nylon strings', source='FreePats Spanish Classical Guitar, CC0')


@band
def ukulele():
    write('ukulele', sfz('Ukulele 20260811.sfz', 'ukulele1', secs=3), lo=55, maxlen=2, release=0.08, tail=0.8, title='Ukulele', source='FreePats Ukulele, CC0')


@band
def banjo():
    write('banjo', named('ganjo', r'Common/.* - (?P<n>[A-G]#?\d)(?:_\d+)?\.wav', {}, secs=3), maxlen=1.8, step=2, takes=2, release=0.05, tail=0.8, eq=shelf(2200, 12), title='Banjo, six strings', source='ganjo by itsclipping, CC0')


@band
def sitar():
    ns = sfz('Discord GM/Melodic/105-Sitar/Sitar.sfz', 'Discord-SFZ-GM-Bank', secs=6)
    write('sitar', ns, eq=shelf(3000, 6), maxlen=3.6, takes=1, release=0.4, tail=1.4, title='Sitar', source='Dr. Narayan Bhagawan Raikar, Discord SFZ GM Bank, CC0')


@band
def shamisen():
    write('shamisen', fluid(106), maxlen=1.6, release=0.06, tail=0.6, licence='MIT', title='Shamisen', source=FL)


@band
def steelpan():
    ns = sfz('jSteelDrum-noxfade.sfz', 'jlearman.SteelDrum', pick=lambda o: True, secs=3)
    tops = sorted({n.top for n in ns})
    ns = [n for n in ns if n.top in (tops[1], tops[-1])]
    write('steelpan', ns, maxlen=1.8, takes=1, step=2, release=0.35, tail=0.9, how='peak', licence='The Unlicense', title='Steel pan', source='jSteelDrum by Jeff Learman, public domain')


@band
def harp():
    write('harp', named('VCSL', r'Concert Harp/KSHarp_(?P<n>[A-G]\d)_(?P<v>mf|f|p)\d', {'mf': 90, 'f': 127, 'p': 127}, secs=6), maxlen=3.6, stereo=True, kbps=112, release=0.6, tail=1.4, title='Concert harp', source='VCSL, Versilian Studios, CC0')


@band
def vibes():
    write('vibes', named('VCSL', r'Vibraphone/Soft Mallets/Vibes_soft_(?P<n>[A-G]#?\d)_(?P<v>v\d)_rr1', {'v1': 80, 'v2': 127}, secs=6), maxlen=3.6, stereo=True, kbps=112, release=0.7, tail=1.4, how='peak', title='Vibraphone, soft mallets', source='VCSL, Versilian Studios, CC0')


@band
def marimba():
    write('marimba', named('VCSL', r'Struck Idiophones/Marimba/Marimba_hit_Outrigger_(?P<n>[A-G]#?\d)_(?P<v>med|loud)_', {'med': 90, 'loud': 127}, secs=4), maxlen=1.6, release=0.5, tail=0.7, how='peak', title='Marimba', source='VCSL, Versilian Studios, CC0')


@band
def harpsichord():
    write('harpsichord', named('VCSL', r'Harpsichord, French/Sustains/Harpsi2_Normal_(?P<n>[A-G]#?\d)_rr1', {}, secs=5), maxlen=3, release=0.1, tail=1, title='French harpsichord', source='VCSL, Versilian Studios, CC0')


@band
def tanpura():
    """A tanpura is plucked round and round and never stops. Each note here is one string of the sitar recordings, softened,
    plucked every 1.2 s into its own ringing; the loop is exactly one turn of that, so it has no seam."""
    ns, out = sfz('Discord GM/Melodic/105-Sitar/Sitar.sfz', 'Discord-SFZ-GM-Bank', secs=6), []
    T = int(1.2 * SR)
    for n in ns:
        if not 36 <= n.root <= 66 or n.root % 3:
            continue
        x = lowpass(3200)(onset(n.x), n.root)
        k = int(0.012 * SR)
        x[:k] *= np.linspace(0, 1, k)[:, None]
        x = x[:5 * T] * (0.5 * (1 + np.cos(np.linspace(0, np.pi, min(len(x), 5 * T)))))[:, None]
        y = np.zeros((9 * T, 2))
        for i in range(9):
            e = min(len(y), i * T + len(x))
            y[i * T:e] += x[:e - i * T]
        q = Note(y, n.root, 127, tune_of(Note(x, n.root), False)[0])
        q.loop = (5 * T, 6 * T)
        out.append(q)
    write('tanpura', out, held='given', maxlen=8, step=3, release=1.5, fade=0.01, title='Tanpura, made from the sitar recordings', source='Dr. Narayan Bhagawan Raikar, Discord SFZ GM Bank, CC0; arranged here')


@band
def retune():
    """Sets of tools/build_samples.py that were left as recorded. The Steinway's middle octaves are 10 to 18 cents sharp of its own
    low ones and of the band; it gets the gentle stretch of a tuned piano instead. The dan tranh's and the muted basses' files are
    measured again with the pitch track used here."""
    import json
    for name, piano in (('piano', True), ('dantranh', False), ('ebassmute', False), ('pbassmute', False), ('jazzguitar', False), ('barisax', False)):
        p = OUT / name / 'map.json'
        m = json.loads(p.read_text())
        for z in m['zones']:
            for lay in z['layers']:
                cs = []
                for i, f in enumerate(lay['files']):
                    x, r = mono(read(OUT / name / f)), z['root']
                    t, c, l = track(x[int(0.05 * SR):int(1.3 * SR)], r)
                    old = lay.get('cents', [0] * 9)[i]
                    if len(c) < 4 or len(x) < 0.3 * SR:
                        cs.append(old)
                        continue
                    ok = l > 0.3 * l.max()
                    d = float(np.average(c[ok], weights=l[ok]))
                    d = old if abs(d) > 70 or np.std(c[ok]) > 25 else d
                    if piano:
                        d -= max(0.0, r - 62) ** 1.5 * 0.055 - max(0.0, 45 - r) * 0.25
                    cs.append(round(d, 1))
                lay['cents'] = cs
        p.write_text(json.dumps(m, indent=1))
        print(name, 'retuned', ' '.join(f"{z['root']}:{z['layers'][-1]['cents'][0]:+.0f}" for z in m['zones']), flush=True)


OL = Path(os.environ.get('OLPC', '/tmp/olpc/x'))
LL = 'Lisa Lim, OLPC sound samples (Berklee, Richard Boulanger), CC BY 3.0'
OP = 'OpenPathMusic, OLPC sound samples (Berklee, Richard Boulanger), CC BY 3.0'


def olpc(folder, files, secs=5):
    return [Note(read(OL / folder / f'{f}.wav', dur=secs), r) for f, r in files.items()]


@band
def guzheng():
    """Three recorded strings of a guzheng for the low half, a dan tranh (the same family of zither) above."""
    lo = olpc('LisaLim44', {'koto-guzhengD37': 38, 'koto-guzhengA57': 57, 'koto-guzhengD61': 62})
    write('guzheng', lo, maxlen=3.2, release=0.5, tail=1.4, licence='CC BY 3.0', title='Guzheng', source=LL)


@band
def shakuhachi():
    ns = olpc('LisaLim44', {'shakuhachiD62': 62, 'shakuhachiB71': 71})
    for n in ns:
        n.x, n.cents = straighten(onset(n.x), n.root), 0.0
    write('shakuhachi', ns, held='solo', maxlen=3.6, release=0.14, licence='CC BY 3.0', title='Shakuhachi', source=LL)


@band
def mandolin():
    write('mandolin', olpc('OpenPathMusic44V3', {'mandolin-C-octave0': 60, 'mandolin-C-octave1': 72, 'mandolin-C-octave2': 84}), maxlen=2.4, release=0.1, tail=1, licence='CC BY 3.0', title='Mandolin', source=OP)


@band
def clavinet():
    write('clavinet', olpc('OpenPathMusic44V4', {'clavinet-electric-octave0': 36, 'clavinet-electric-octave1': 48, 'clavinet-electric-octave2': 60}), maxlen=1.0, release=0.04, tail=0.2, licence='CC BY 3.0', title='Clavinet', source=OP)


@band
def flugel():
    write('flugel', olpc('OpenPathMusic44V2', {'flugel-C': 72}) + [n for n in named(V, rf'Trumpet/sus/.*_{N}_(?P<v>v\d)', {'v1': 127}) if n.root < 66], held='solo', maxlen=3, release=0.14, eq=lowpass(3200), licence='CC BY 3.0', title='Flugelhorn', source=OP + '; low notes: a soft trumpet from ' + VS2)


@band
def bowl():
    write('bowl', olpc('OpenPathMusic44V1', {'prayer bowl Bb': 82, 'prayer bowl Db': 73, 'prayer bowl G': 79}, 8), maxlen=6, eq=lambda x, r: x - lowpass(150)(x, r), step=2, release=1, tail=3, how='peak', licence='CC BY 3.0', title='Prayer bowls', source=OP)


@band
def slapbass():
    write('slapbass', fluid(36, 0, 70, 2.5), maxlen=2.2, release=0.06, tail=1, licence='MIT', title='Slap bass', source=FL)


@band
def recorder():
    write('recorder', named('VCSL', r'Baroque Soprano Recorder/Sustain/.*_(?P<n>[A-G]#?\d)_', {}), held='solo', maxlen=2.6, release=0.07, title='Soprano recorder', source='VCSL, Versilian Studios, CC0')


@band
def tenorrecorder():
    write('tenorrecorder', named('VCSL', r'Baroque Tenor Recorder/SusVib/.*_(?P<n>[A-G]#?\d)_', {}), held='solo', maxlen=2.8, release=0.1, title='Tenor recorder with vibrato', source='VCSL, Versilian Studios, CC0')


if __name__ == '__main__':
    todo = sys.argv[1:] or list(SETS)
    for s in todo:
        try:
            SETS[s]()
        except Exception as e:
            print(f'{s}: FAILED {type(e).__name__}: {e}', flush=True)
            if os.environ.get('DEBUG'):
                raise
