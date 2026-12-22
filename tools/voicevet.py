"""Is each voice of the 16-bit band about as bright as the real instrument? Reads what tools/voicevet.cjs rendered (every
instrument the styles ask for, at the pitches they play it) and compares its tilt with recordings of that instrument at
the same pitches (tools/brightref.json; two sound sets, whose spread is the +/- column).

Real instruments vary by about 10 dB between soft and loud playing, so only errors well beyond the spread mean anything.
A reference marked k is a relative of the instrument, not the instrument (a nylon guitar for an oud).

usage: node tools/voicevet.cjs && python3 -I tools/voicevet.py
"""
import json, os, re
from pathlib import Path
import numpy as np
from scipy import signal

SR = 48000
DIR = Path(os.environ.get('DIR', '/tmp/voicevet'))
A = json.loads((Path(__file__).resolve().parent / 'brightref.json').read_text())['notes']
# instrument a style asks for -> the recorded instruments to compare with, and k for a relative
M=[(r'^sampler:(piano|pianosoft)$|^hammerwork:|^tapestry:(worn|lounge)$','acoustic_grand_piano','' ),(r'^tine:(keys)$','electric_piano_1',''),(r'^pluck:clav$','clavinet',''),(r'^pluck:harpsi$','harpsichord',''),
(r'^tonewheel:(rock|gospel)$','rock_organ percussive_organ',''),(r'^tonewheel:','drawbar_organ',''),(r'^silk:(accordion|concertina|bandoneon)$','accordion tango_accordion',''),(r'^silk:harmonium$','reed_organ',''),(r'^silk:(sho|khaen)$','harmonica reed_organ','k'),(r'^sampler:harmonica','harmonica',''),
(r'^tapestry:vibes$','vibraphone',''),(r'^bigmacro:marimba$','marimba',''),(r'^sampler:glock$','glockenspiel',''),(r'^sampler:(kalimba|mbira)$','kalimba',''),(r'^bronze:ranat$','xylophone','k'),(r'^bronze:pan$','steel_drums',''),
(r'^pluck:(nylon)$|^acoustic:classical$','acoustic_guitar_nylon',''),(r'^pluck:(ukulele)$','acoustic_guitar_nylon','k'),(r'^acoustic:|^pluck:(mandolin|dobro|twelve|clean|tres)$','acoustic_guitar_steel',''),(r'^guitar:(clean|funk|trem|chorus|twang|surf)$|^pluck:(pedalsteel|lapsteel)$','electric_guitar_clean',''),(r'^guitar:(jazz|warm)$','electric_guitar_jazz',''),(r'^guitar:(crunch|edge|blues)$','overdriven_guitar',''),(r'^guitar:(dist|metal|fuzz|lead)$','distortion_guitar',''),
(r'^banjo:|^pluck:banjo$','banjo',''),(r'^pluck:shamisen$','shamisen',''),(r'^pluck:dombra$','acoustic_guitar_nylon','k'),(r'^pluck:rawap$','shamisen','k'),(r'^pluck:(sitar)$','sitar',''),(r'^pluck:(veena|tanpura)$','sitar','k'),
(r'^pluck:koto$','koto',''),(r'^pluck:gayageum$','koto orchestral_harp','k'),(r'^pluck:guqin$','koto acoustic_guitar_nylon','k'),(r'^pluck:pipa$','shamisen acoustic_guitar_steel','k'),(r'^pluck:(santur|yangqin)$','dulcimer',''),(r'^pluck:kora$','orchestral_harp acoustic_guitar_nylon','k'),(r'^pluck:oud$','acoustic_guitar_nylon','k'),(r'^pluck:harp$','orchestral_harp',''),
(r'^(ensemble:(strings|lush|dry)|silk:strings|tapestry:strings)$','string_ensemble_1',''),(r'^(juniper|vapoly):(strings|solina)$','synth_strings_1',''),(r'^ensemble:violins$|^silk:violins$','string_ensemble_1 violin',''),(r'^silk:(violin)$','violin',''),(r'^silk:fiddle$','fiddle',''),(r'^silk:(erhu|haegeum|jinghu|sarangi|rebab|kamancheh)$','violin viola','k'),(r'^silk:(celli|morin)$|^ensemble:cellos$','cello',''),
(r'^horns:(trumpet|trumpetlead|cornet)$','trumpet',''),(r'^horns:harmon$','muted_trumpet',''),(r'^horns:section$','brass_section',''),(r'^horns:flugelhorn$','trumpet french_horn','k'),(r'^horns:(trombone|bonesection)$','trombone',''),(r'^horns:frenchhorn$','french_horn',''),(r'^horns:tuba$','tuba',''),
(r'^sampler:tenorsax$','tenor_sax',''),(r'^sampler:altosax$','alto_sax',''),(r'^sampler:barisax$','baritone_sax',''),(r'^sampler:saxsection$','alto_sax tenor_sax',''),(r'^blown:clarinet$','clarinet',''),(r'^silk:oboe$','oboe',''),(r'^silk:(shehnai|suona|pinai|hichiriki|piri)$','shanai',''),(r'^silk:(bagpipe|uilleann)$','bagpipe',''),(r'^silk:bassoon$','bassoon',''),
(r'^blown:flute$|^tapestry:flute$|^silk:(tinwhistle|bansuri|dizi|shinobue|ryuteki|daegeum|suling)$','flute',''),(r'^blown:breathy$|^silk:(shakuhachi|ney)$','shakuhachi',''),
(r'^voice:(aahs|choir|gang)$|^tapestry:choir$','choir_aahs',''),(r'^voice:oohs$','voice_oohs',''),(r'^voice:','choir_aahs','k'),
(r'^chip:(lead|pwm|arp)$','lead_1_square',''),(r'^(juniper|monolith|vapoly):lead$|^vapoly:supersaw$','lead_2_sawtooth',''),
(r'^sampler:upright$','acoustic_bass',''),]


def tilt(f: Path) -> float:
    x = np.fromfile(f, dtype=np.float32).astype(float)
    hp, m1, m2 = (signal.butter(2, c, t, fs=SR, output='sos') for c, t in ((3500, 'hp'), (150, 'hp'), (1500, 'lp')))
    h, m = signal.sosfilt(hp, signal.sosfilt(hp, x)), x
    for s in (m1, m2, m1, m2):
        m = signal.sosfilt(s, m)
    return float(10 * np.log10(((h * h).sum() + 1e-12) / ((m * m).sum() + 1e-12)))


def curve(names: str) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    P: dict[int, list[float]] = {}
    for n in names.split():
        for b in A[n].values():
            for k, t in b.items():
                P.setdefault(int(k), []).append(t)
    k = sorted(P)
    return np.array(k), np.array([np.mean(P[x]) for x in k]), np.array([np.std(P[x]) for x in k])


if __name__ == '__main__':
    rows = []
    for i, v in enumerate(json.loads((DIR / 'voices.json').read_text())):
        hit = next(((ref, kin) for pat, ref, kin in M if re.search(pat, v['inst'])), None)
        if not hit or not (DIR / f'{i}.f32').exists():
            continue
        k, m, s = curve(hit[0]); n = np.array(v['notes'])
        ref = float(10 * np.log10(np.mean(10 ** (np.interp(n, k, m) / 10))))
        rows.append((tilt(DIR / f'{i}.f32') - ref, float(np.interp(n, k, s).mean()), v, ref, hit[1]))
    e = np.array([r[0] for r in rows])
    print(f'{len(e)} voices with a reference: typical error {np.median(abs(e)):.1f} dB, beyond 6 dB {(abs(e) > 6).sum()}, beyond 10 dB {(abs(e) > 10).sum()}')
    for d, sd, v, ref, kin in sorted(rows, key=lambda r: r[0]):
        print(f"{d:+6.1f} +/-{sd:.0f}  {v['role']:4s} {v['inst']:22s} -> {v['spc']:12s} real {ref:.0f}{kin}  {len(v['styles'])} styles")
