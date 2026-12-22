// Standard MIDI file export: one track per part, General MIDI programs, drums on channel 10, section markers.
import { clamp } from './rng.js';
import { barAt } from './compose.js';

// rough General MIDI program for each instrument preset
const GM = {
  guitar: 27, 'guitar:clean': 27, 'guitar:chorus': 27, 'guitar:funk': 27, 'guitar:mute': 28, 'guitar:twang': 27, 'guitar:surf': 27, 'guitar:trem': 27, 'guitar:jazz': 26, 'guitar:warm': 26,
  'guitar:edge': 29, 'guitar:crunch': 29, 'guitar:blues': 29, 'guitar:dist': 30, 'guitar:metal': 30, 'guitar:chug': 28, 'guitar:lead': 30, 'guitar:fuzz': 30, 'guitar:bassrock': 34, 'guitar:bassfuzz': 34, 'guitar:bassgrind': 34, 'guitar:basspick': 34, 'guitar:basschorus': 34, 'guitar:basstube': 33, 'guitar:bassdub': 33, 'guitar:bassfunk': 33,
  voice: 53, 'voice:oohs': 53, 'voice:breathy': 53, 'voice:croon': 53, 'voice:aahs': 52, 'voice:choir': 52, 'voice:gang': 52, 'voice:tenor': 54, 'voice:baritone': 54, 'voice:alto': 54, 'voice:soprano': 54, 'voice:soul': 54, 'voice:scat': 54, 'voice:chant': 54,
  'pluck:ebass': 33, 'pluck:pick': 34, 'pluck:slap': 36, 'pluck:upright': 32, 'pluck:clean': 27, 'pluck:jazz': 26, 'pluck:funk': 27, 'pluck:mute': 28, 'pluck:overdrive': 29, 'pluck:dist': 30,
  'pluck:lead': 30, 'pluck:nylon': 24, 'pluck:banjo': 105, 'pluck:harp': 46, 'pluck:harpsi': 6, 'pluck:koto': 107, 'pluck:oud': 24, 'pluck:sitar': 104,
  acoustic: 25, hammerwork: 0, 'hammerwork:honky': 3, tine: 4, 'tine:bell': 11, 'tine:bass': 39, 'tine:wurly': 4, 'tine:pad': 88, tonewheel: 16, 'tonewheel:rock': 18, 'tonewheel:flutes': 21,
  juniper: 81, 'juniper:pad': 89, 'juniper:strings': 50, 'juniper:brass': 62, 'juniper:bass': 38, 'juniper:keys': 5, 'juniper:pluck': 84, monolith: 80, 'monolith:bass': 38, 'monolith:brass': 58, 'monolith:soft': 79,
  poly: 81, 'poly:bass': 38, 'poly:keys': 5, ensemble: 48, 'ensemble:violins': 40, 'ensemble:cellos': 42, tapestry: 48, 'tapestry:flute': 73, 'tapestry:choir': 52, 'tapestry:brass': 61, 'tapestry:vibes': 11,
  blown: 71, 'blown:flute': 73, 'blown:reed': 65, 'blown:breathy': 75, 'blown:lowreed': 58, chip: 80, 'chip:bass': 38, acid: 38, wobbler: 87, bigmacro: 88, 'bigmacro:voice': 54, 'bigmacro:bell': 14, 'bigmacro:marimba': 12,
  complexosc: 98, bass808: 38, banjo: 105, 'silk:fiddle': 110, 'silk:violins': 48, 'silk:violas': 48, 'silk:celli': 48, 'silk:basses': 48, 'silk:strings': 48, 'silk:accordion': 21, 'silk:bandoneon': 23,
  'silk:concertina': 21, 'silk:bagpipe': 109, 'silk:pipedrones': 109, 'silk:uilleann': 109, 'silk:tinwhistle': 78, 'pluck:clav': 7, 'pluck:clavwah': 7, 'pluck:mandolin': 105, 'pluck:ukulele': 24,
  'pluck:twelve': 25, 'pluck:tres': 25, 'pluck:cuatro': 24, 'pluck:kora': 46, 'pluck:pedalsteel': 26, 'pluck:lapsteel': 26, 'pluck:dobro': 25, 'bronze:pan': 114, 'bronze:basspan': 114,
  'sampler:dantranh': 107, 'sampler:saron': 12, 'sampler:gender': 11, 'sampler:bonang': 14, 'sampler:gambang': 13, 'sampler:kenong': 14, 'sampler:kempul': 47, 'sampler:timpani': 47, 'sampler:chimes': 14, 'sampler:glock': 9, 'sampler:mbira': 108, 'sampler:kalimba': 108, 'sampler:balafon': 12, horns: 56, 'horns:trumpetlead': 56, 'horns:cornet': 56, 'horns:flugelhorn': 56, 'horns:trombone': 57, 'horns:bonesection': 57, 'horns:frenchhorn': 60, 'horns:tuba': 58,
  'horns:harmon': 59, 'horns:cup': 59, 'horns:section': 61, 'sampler:altosax': 65, 'sampler:altosection': 65, 'sampler:tenorsax': 66, 'sampler:saxsection': 66, 'sampler:barisax': 67,
  'sampler:barisection': 67, 'sampler:harmonica': 22, 'sampler:harmonicachords': 22, 'silk:oboe': 68, 'silk:englishhorn': 69, 'silk:bassoon': 70, sampler: 0, 'sampler:ebass': 33, 'sampler:ebassdark': 33, 'sampler:ebassmute': 33, 'sampler:pbass': 33, 'sampler:pbassdark': 33, 'sampler:pbassmute': 33, 'sampler:pickbass': 34, 'sampler:upright': 32, 'sampler:piano': 0, 'sampler:pianosoft': 0,
  bronze: 14, 'bronze:saron': 13, 'bronze:gender': 11, 'bronze:gangsa': 13, 'bronze:ranat': 13, 'bronze:bowl': 14, 'bronze:bonang': 114, 'bronze:kulintang': 114, 'bronze:khong': 114,
  silk: 110, 'silk:violin': 40, 'silk:morin': 42, 'silk:suona': 111, 'silk:shehnai': 111, 'silk:pinai': 111, 'silk:hichiriki': 68, 'silk:piri': 68, 'silk:dungchen': 58,
  'silk:shakuhachi': 77, 'silk:dizi': 72, 'silk:bansuri': 73, 'silk:daegeum': 73, 'silk:ryuteki': 72, 'silk:suling': 73, 'silk:ney': 75, 'silk:shinobue': 72, 'silk:danbau': 79,
  'silk:sho': 20, 'silk:harmonium': 20, 'silk:khaen': 22, 'pluck:shamisen': 106, 'pluck:pipa': 105, 'pluck:yangqin': 15, 'pluck:santur': 15, 'pluck:guqin': 107, 'pluck:gayageum': 107,
  'pluck:veena': 104, 'pluck:tanpura': 104, 'pluck:dantranh': 107, 'pluck:rawap': 105, 'pluck:dombra': 105, 'complexosc:bell': 14, 'complexosc:bass': 39,
};
const vlq = (v) => { const b = [v & 0x7F]; while ((v >>= 7) > 0) b.unshift((v & 0x7F) | 0x80); return b; };
const str = (s) => [...s].map((c) => c.charCodeAt(0) & 0x7F);

export function midiFile(song0) {
  // a song that speeds up is written in even bars with the tempo changing under them, so it lines up with a DAW's grid
  let song = song0;
  if (song0.tempoMap) {
    const back = (t) => barAt(song0, t) * song0.beatsPerBar;
    song = { ...song0, beats: song0.bars * song0.beatsPerBar, events: song0.events.map((e) => ({ ...e, t: back(e.t), d: Math.max(0.03, back(e.t + e.d) - back(e.t)) })), sections: song0.sections.map((s) => ({ ...s, beat0: back(s.beat0) })) };
  }
  const PPQ = 480, tracks = [];
  const meta = (dt, type, data) => [...vlq(dt), 0xFF, type, ...vlq(data.length), ...data];
  // conductor: tempo, time signature, section markers
  const us = Math.round(60000000 / song.bpm);
  const m = { '4/4': [4, 2], '3/4': [3, 2], '6/8': [6, 3], '12/8': [12, 3], '7/8': [7, 3], '9/8': [9, 3], '5/4': [5, 2], buleria: [12, 3], '10/8': [10, 3], '10/8e': [10, 3], '7/8r': [7, 3], '9/8c': [9, 3] }[song.meter] || [4, 2];
  let c = [...meta(0, 0x03, str(song.title)), ...meta(0, 0x51, [(us >> 16) & 255, (us >> 8) & 255, us & 255]), ...meta(0, 0x58, [m[0], m[1], 24, 8])];
  let last = 0;
  const marks = song.sections.map((s) => [Math.round(s.beat0 * PPQ), 0x06, str(s.name)]);
  if (song0.tempoMap) { const P = song0.tempoMap.bars; for (let b = 0; b + 1 < P.length; b++) { const q = Math.round((us * (P[b + 1] - P[b])) / song0.beatsPerBar); marks.push([Math.round(b * song0.beatsPerBar * PPQ), 0x51, [(q >> 16) & 255, (q >> 8) & 255, q & 255]]); } }
  marks.sort((a, b) => a[0] - b[0]);
  for (const [t, type, data] of marks) { c.push(...meta(t - last, type, data)); last = t; }
  c.push(...meta(Math.round(song.beats * PPQ) - last + PPQ * 4, 0x2F, []));
  tracks.push(c);
  let ch = 0;
  const drumEv = [];
  for (const tr of Object.values(song.tracks)) {
    const ev = song.events.filter((e) => e.tr === tr.id);
    if (!ev.length) continue;
    if (tr.role === 'drums' || tr.role === 'perc') { for (const e of ev) drumEv.push({ ...e, n: e.gm || e.n }); continue; }
    if (ch === 9) ch++;
    const channel = Math.min(15, ch++);
    const prog = GM[tr.inst] ?? GM[tr.inst.split(':')[0]] ?? 0;
    tracks.push(noteTrack(ev, channel, `${tr.role}: ${tr.inst}`, prog, PPQ));
  }
  if (drumEv.length) tracks.push(noteTrack(drumEv, 9, 'drums', null, PPQ));
  const head = [...str('MThd'), 0, 0, 0, 6, 0, 1, (tracks.length >> 8) & 255, tracks.length & 255, (PPQ >> 8) & 255, PPQ & 255];
  const body = tracks.flatMap((t) => [...str('MTrk'), (t.length >>> 24) & 255, (t.length >> 16) & 255, (t.length >> 8) & 255, t.length & 255, ...t]);
  return new Uint8Array([...head, ...body]);

  function noteTrack(ev, channel, name, prog, ppq) {
    const msgs = [];
    for (const e of ev) {
      const on = Math.max(0, Math.round(e.t * ppq)), off = on + Math.max(10, Math.round(Math.min(e.d, 16) * ppq));
      msgs.push([on, 1, 0x90 | channel, e.n, clamp(Math.round(e.v * 127), 1, 127)]);
      msgs.push([off, 0, 0x80 | channel, e.n, 0]);
    }
    msgs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out = [...meta(0, 0x03, str(name))];
    if (prog !== null) out.push(0, 0xC0 | channel, prog & 127);
    let t = 0;
    for (const mm of msgs) { out.push(...vlq(mm[0] - t), mm[2], mm[3], mm[4]); t = mm[0]; }
    out.push(...meta(0, 0x2F, []));
    return out;
  }
}
