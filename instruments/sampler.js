// Sampler: recorded instruments from CC0 libraries, built by tools/build_samples.py into instruments/samples/<set>/
// (a folder of short MP3s and a map.json). Two kinds of set:
//   pitched: zones with a root note and velocity layers; a note plays the nearest root, re-pitched, and its
//            release fades it. The basses are one voice, as a bass player mutes the last note with the next.
//            a layer may carry cents, one per file: how far each recording sits off its root, taken out at playback
//   kit:     General MIDI drum notes to voices with velocity layers and round robins; hi-hats choke each other.
// Sets: ebass, ebassmute (a Jazz Bass, fingers, Growlybass), pbass, pbassmute, pickbass (Black And Blue Basses), upright (Meatbass pizzicato), piano (VCSL Steinway B),
// and the kits rock, brushes (Big Rusty Drums), funk (Unruly Drums), gated, linn and sp (those treated in the build).
// Same five-call contract as the other instruments. Samples load once per page; every render waits for them.

const PARAMS = [
  { id: 'tone', name: 'Tone', min: 800, max: 20000, def: 18000, curve: 'exp', unit: 'Hz', cc: 74 },
  { id: 'tune', name: 'Tune', min: -12, max: 12, def: 0, unit: 'st' },
  { id: 'release', name: 'Release', min: 0.2, max: 4, def: 1 },
  { id: 'mono', name: 'One voice', min: 0, max: 1, def: 0, step: 1 },
  { id: 'vib', name: 'Vibrato on held notes', min: 0, max: 40, def: 0, unit: 'cents' },
  // how a recorded player is played (sets from tools/build_band.py carry the measurements these use)
  { id: 'speak', name: 'Speaks within', min: 0.005, max: 0.4, def: 0.03, unit: 's' },
  { id: 'legato', name: 'Tied notes', min: 0, max: 1, def: 0, step: 1 },
  { id: 'slide', name: 'Slide between tied notes', min: 0, max: 0.2, def: 0, unit: 's' },
  { id: 'scoop', name: 'Scoop into a note', min: 0, max: 200, def: 0, unit: 'cents' },
  { id: 'dyn', name: 'Soft notes darker', min: 0, max: 1, def: 0, step: 1 },
  { id: 'strum', name: 'Strum', min: 0, max: 30, def: 0, unit: 'ms' },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.8, cc: 7 },
];
const P = (set, o = {}) => ({ ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), set, ...o });
const PRESETS = {
  // basses
  ebass: P('ebass', { mono: 1, tone: 9000 }),
  ebassdark: P('ebass', { mono: 1, tone: 1000 }),          // flatwound-ish: the tone rolled off
  ebassmute: P('ebassmute', { mono: 1, tone: 6000 }),
  // a second bass guitar, fingers on the neck pickup: round and warm where the Jazz Bass growls; rolled off, it is the
  // foam-muted flatwound thump of 60s soul and of reggae; and its muted staccato notes
  pbass: P('pbass', { mono: 1, tone: 5000 }), pbassdark: P('pbass', { mono: 1, tone: 700 }), pbassmute: P('pbassmute', { mono: 1, tone: 3500 }),
  // a third, played with a pick on the bridge pickup: the clank of new wave, post-punk and power pop
  pickbass: P('pickbass', { mono: 1, tone: 12000 }),
  upright: P('upright', { mono: 1, tone: 8000 }),
  // keys
  piano: P('piano'),
  pianosoft: P('piano', { tone: 3500, level: 0.85 }),
  // reeds and harmonica (one voice for a solo line; the section presets play chords)
  altosax: P('altosax', { mono: 1 }), tenorsax: P('tenorsax', { mono: 1 }), barisax: P('barisax', { mono: 1 }),
  saxsection: P('tenorsax'), altosection: P('altosax'), barisection: P('barisax'),
  harmonica: P('harmonica', { mono: 1 }), harmonicachords: P('harmonica'),
  // orchestral percussion and African tuned idiophones
  timpani: P('timpani', { release: 2 }), chimes: P('chimes', { release: 3 }), glock: P('glock', { release: 2 }),
  mbira: P('mbira', { release: 2 }), kalimba: P('kalimba', { release: 2 }), balafon: P('balafon'),
  // drum kits
  rock: P('rock'), brushes: P('brushes'), funk: P('funk'), gated: P('gated'), linn: P('linn'), sp: P('sp', { tone: 11000 }),
  // the same recorded kits tuned, damped and equalised the way each style's drums are (see DESK below)
  metal: P('rock', { desk: 'metal' }), punk: P('rock', { desk: 'punk' }), arena: P('rock', { desk: 'arena' }), garage: P('rock', { desk: 'garage' }), indie: P('rock', { desk: 'indie' }),
  soul: P('funk', { desk: 'soul' }), motown: P('funk', { desk: 'motown' }), reggae: P('funk', { desk: 'reggae' }), disco: P('funk', { desk: 'disco' }), latin: P('funk', { desk: 'latin' }),
  afro: P('funk', { desk: 'afro' }), breaks: P('funk', { desk: 'breaks' }), fusion: P('funk', { desk: 'fusion' }), country: P('funk', { desk: 'country' }), pop: P('funk', { desk: 'pop' }),
  jazzkit: P('brushes', { desk: 'jazz' }),
  // sampling drum machines: real drums through the early converters (linn and sp are built that way), voiced as the
  // DMX (punchier, drier than the Linn) and the MPC60 (cleaner and rounder than the SP-1200)
  dmx: P('linn', { desk: 'dmx' }), mpc: P('sp', { desk: 'mpc', tone: 14000 }),
  // drum lines: the old field drums (a deep rope-tension snare, marching bass drum, clash cymbals), the modern corps
  // with a metal snare, and that corps cranked high and dry as a pipe band's side drums are
  marching: P('marching', { desk: 'march' }), drumline: P('drumline', { desk: 'corps' }), pipeband: P('drumline', { desk: 'pipes' }),
  // congas, bongos, darbuka, frame drums, cajon, djembe and the small percussion, recorded (notes 60 to 98)
  handperc: P('handperc'),
  // the Vietnamese zither, with the left hand's vibrato on a ringing string
  dantranh: P('dantranh', { release: 2, vib: 12 }),
  // a Javanese gamelan, recorded bar by bar (Casa da Musica, Porto): saron (thick bars, damped as the next note is
  // struck), gender and slenthem (thin bars over resonators, left singing), bonang (pots), gambang (wooden bars),
  // kenong (big pots left to ring) and the hanging gongs from kempul down to the gong ageng. The two tunings are
  // pooled, and each bar is retuned to the note asked for, so they follow the song's own tuning.
  saron: P('gsaron', { release: 2.5, mallet: 1 }), gender: P('ggender', { release: 3, mallet: 1 }), bonang: P('gbonang', { release: 2.5, mallet: 1 }),
  gambang: P('ggambang', { release: 2, mallet: 1 }), kenong: P('gkenong', { release: 3, mallet: 1 }), kempul: P('ggong', { release: 2.5 }),
};
// The snare a style's drummer would bring. A desk can name one of these and it replaces the kit's own snare and
// cross-stick: a different drum, not the same drum retuned (see SNARES in tools/build_samples.py).
const SWAP = {
  reggae: 'snare_piccolo', afro: 'snare_piccolo', breaks: 'snare_piccolo', fusion: 'snare_piccolo', latin: 'snare_small',
  motown: 'snare_tamb', soul: 'snare_dead', disco: 'snare_dead', pop: 'snare_maple', indie: 'snare_maple', garage: 'snare_maple', punk: 'snare_maple', country: 'snare_maple',
  metal: 'snare_deep', arena: 'snare_deep',
};

// The mixing desk for a recorded kit: what a drummer and an engineer do to make one kit suit a style. Per group of
// voices: tune (semitones), gain (dB), damp (seconds: tape or a wallet on the head shortens the ring), and an
// equaliser. kick: low = the thump around 65 Hz, click = the beater around 3.5 kHz. snare: body around 200 Hz,
// crack = the wires and stick above 5 kHz. hats and cym: gain, and tone = a low-pass that takes the edge off.
// The snare tunings are for the drum each style swaps in (SWAP above): measured, the funk kit's own snare sits at
// 177 Hz and the swapped ones at 205 (deep), 260 (maple and the muted one), 275 (piccolo) and 293 Hz (the 10-inch).
const DESK = {
  // rock family (the big 24-inch kit)
  metal: { kick: { tune: 1, low: 2, click: 9, damp: 0.16 }, snare: { tune: 1, body: 1, crack: 3 }, hats: { gain: -2, tone: 11000 }, cym: { gain: 1 }, toms: { tune: -1, gain: 1 } },
  punk: { kick: { click: 4, damp: 0.2 }, snare: { tune: 1, crack: 1, damp: 0.25, gain: -1.5 }, hats: { gain: 1 }, cym: { gain: 2 } },
  arena: { kick: { tune: -1, low: 4, click: 3 }, snare: { tune: -2, body: 4, crack: 2, gain: -1 }, toms: { tune: -2, gain: 2 }, cym: { gain: 1 } },
  garage: { kick: { low: 1, click: -2 }, snare: { tune: -1, body: 2, crack: -2, gain: -1.5 }, hats: { tone: 9000 }, cym: { tone: 10000 } },
  indie: { kick: { low: 1, damp: 0.25 }, snare: { damp: 0.3, gain: -1.5 }, hats: { gain: -1 } },
  // funk family (the tight 20-inch kit)
  soul: { kick: { tune: -2, low: 4, click: -3 }, snare: { tune: -4, body: 4, crack: -1, gain: -2 }, hats: { gain: -1, tone: 9000 } },
  motown: { kick: { tune: -1, low: 2, click: -4, gain: -1 }, snare: { tune: 4, body: 1 }, hats: { gain: -2, tone: 9500 } },
  reggae: { kick: { tune: -3, low: 6, click: -8, damp: 0.3 }, snare: { tune: 2, body: -2, crack: 1, damp: 0.5 }, hats: { gain: -1, tone: 10000 }, toms: { tune: 3 } },
  disco: { kick: { low: 3, click: 2, damp: 0.16 }, snare: { tune: -2, body: 3, crack: 1, damp: 0.18, gain: -1 }, hats: { gain: 2 }, toms: { tune: 2 } },
  latin: { kick: { gain: -3, click: -2, damp: 0.18 }, snare: { tune: 2, crack: 1, gain: -1 }, hats: { gain: -1 }, toms: { tune: 4 } },
  afro: { kick: { low: 1, damp: 0.18 }, snare: { tune: 1, gain: -1, damp: 0.2 }, hats: { gain: 1 } },
  breaks: { kick: { tune: 1, low: 2, click: 3, damp: 0.14 }, snare: { tune: 1, body: 1, crack: 3, damp: 0.2 }, hats: { gain: 1 } },
  fusion: { kick: { low: 1, click: 3, damp: 0.16 }, snare: { crack: 1 }, toms: { tune: 2 } },
  country: { kick: { low: 2, click: -3 }, snare: { tune: -1, body: 2, gain: -2 }, hats: { gain: -2, tone: 9000 } },
  pop: { kick: { low: 3, click: 2, damp: 0.2 }, snare: { body: 2, crack: 1, gain: -2 }, hats: { gain: -1 } },
  // the brush kit with the bass drum tuned up and left to sing, as a jazz drummer has it
  dmx: { kick: { tune: 2, low: 2, click: 4, damp: 0.13 }, snare: { tune: -1, body: 3, crack: 2, damp: 0.16 }, hats: { gain: -1, tone: 9500 }, toms: { tune: 1 } },
  mpc: { kick: { low: 4, click: 1 }, snare: { body: 2, crack: 2 }, hats: { gain: -1 } },
  jazz: { kick: { tune: 5, gain: -4, click: -4 }, snare: { tune: 1 }, hats: { gain: -2 }, cym: { gain: 3 } },
  // the field drums with their wires brought forward; the corps snare tuned up; a pipe band's side drums, cranked high and dry
  march: { kick: { low: 2 }, snare: { tune: 2, body: -3, crack: 6 }, hats: { tune: 2 } },
  corps: { kick: { low: 2 }, snare: { tune: 3, crack: 2 }, hats: { tune: 3 } },
  pipes: { kick: { low: 2 }, snare: { tune: 6, body: -3, crack: 4, damp: 0.22 }, hats: { tune: 6 }, toms: { tune: 3 } },
};
// These kits' bass drums are big and tuned very low: their fundamental sits near 29 Hz, under what most speakers
// (and all laptops and phones) can play, so the kick was felt on a subwoofer and missing everywhere else. Each kit's
// kick is raised to where a kick of its kind is tuned: about 50 Hz for the rock and funk drums, 65 for the jazz one.
const KICK_UP = { rock: 9, sp: 9, gated: 9, funk: 10, linn: 10, brushes: 14 };
const GROUP = { kick: 'kick', snare: 'snare', rim: 'snare', clap: 'snare', chh: 'hats', phh: 'hats', ohh: 'hats', ride: 'cym', bell: 'cym', crash: 'cym', tomH: 'toms', tomM: 'toms', tomL: 'toms' };

// a kit without a voice plays its nearest relative: no clap on a brush kit, so the cross-stick answers
const STANDIN = { 39: 37, 37: 38, 46: 42, 51: 42, 49: 51, 45: 41, 47: 45, 48: 45, 50: 45, 43: 41, 41: 45, 54: 42, 56: 37 };
const BASE = new URL('./samples/', import.meta.url);
const raw = new Map();                                   // set -> Promise<{ map, files: Map(name -> ArrayBuffer) }>
function fetchSet(set) {
  if (!raw.has(set)) {
    const p = (async () => {
      const b = new URL(set + '/', BASE), map = await (await fetch(new URL('map.json', b))).json(), files = new Map();
      const names = map.kind === 'kit' ? Object.values(map.voices).flatMap((v) => v.layers.flatMap((l) => l.files)) : [...map.zones, ...((map.short && map.short.zones) || [])].flatMap((z) => z.layers.flatMap((l) => l.files));
      await Promise.all(names.map(async (f) => { const r = await fetch(new URL(f, b)); if (!r.ok) throw new Error(r.status + ' ' + f); files.set(f, await r.arrayBuffer()); }));
      return { map, files };
    })();
    p.catch(() => raw.delete(set));
    raw.set(set, p);
  }
  return raw.get(set);
}
const decoded = new WeakMap();                           // ctx -> Map(set -> Promise<prepared set>)
function setFor(ctx, set) {
  let m = decoded.get(ctx); if (!m) { m = new Map(); decoded.set(ctx, m); }
  if (!m.has(set)) {
    m.set(set, (async () => {
      const { map, files } = await fetchSet(set), bufs = new Map();
      await Promise.all([...files].map(async ([f, ab]) => bufs.set(f, await ctx.decodeAudioData(ab.slice(0)))));
      const s = { map, bufs };
      if (map.kind === 'kit') { s.byNote = new Map(); for (const [name, v] of Object.entries(map.voices)) for (const n of v.notes) if (!s.byNote.has(n)) s.byNote.set(n, { name, ...v }); }
      else { s.zones = map.zones.slice().sort((a, b) => a.root - b.root); if (map.short) s.short = map.short.zones.slice().sort((a, b) => a.root - b.root); }
      s.ready = true;
      return s;
    })());
  }
  return m.get(set);
}

export default {
  id: 'sampler', name: 'Sampler', family: 'Recorded instruments', micro: true, perPreset: true,
  blurb: 'Recorded electric and upright bass, a Steinway grand, and acoustic drum kits from rock to brushes, plus the same drums through early PCM drum machines. All CC0.',
  params: PARAMS, presets: PRESETS,
  async init(ctx, params) { const sw = params && SWAP[params.desk]; await Promise.all([setFor(ctx, (params && params.set) || 'piano'), sw ? setFor(ctx, sw).catch(() => null) : null]); },
  // let a set's recordings go: tens of megabytes once decoded, which adds up over an hour of radio. Asking again loads it again.
  forget(ctx, params) { const set = (params && params.set) || 'piano', m = decoded.get(ctx); if (m) m.delete(set); raw.delete(set); return true; },
  create(ctx, out, init = {}) {
    const p = { ...PRESETS.piano, ...init };
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = p.tone;
    const master = ctx.createGain(); master.gain.value = p.level; lp.connect(master); master.connect(out);
    let S = null; setFor(ctx, p.set).then((s) => { S = s; }).catch(() => {});
    // the style's own snare, if its desk names one: matched in loudness to the snare it replaces, so the rest of
    // the kit's balance still holds. If it fails to load, the kit's own snare plays.
    let W = null;
    if (SWAP[p.desk]) Promise.all([setFor(ctx, p.set), setFor(ctx, SWAP[p.desk])]).then(([s, w]) => {
      const match = Math.pow(10, ((s.map.snareLoud ?? 0) - (w.map.snareLoud ?? 0)) / 20);
      W = new Map(); for (const [n, v] of w.byNote) W.set(n, { ...v, gain: (v.gain ?? 1) * match, bufs: w.bufs });
    }).catch(() => {});
    // a kit with a desk: each group of drums gets its own equaliser on the way to the kit's output
    const desk = p.desk ? DESK[p.desk] : null, strip = {};
    if (desk) {
      const bq = (type, f, g, q = 0.8) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = g; b.Q.value = q; return b; };
      const chain = (nodes) => { const live2 = nodes.filter(Boolean); if (!live2.length) return null; for (let i = 0; i < live2.length - 1; i++) live2[i].connect(live2[i + 1]); live2[live2.length - 1].connect(lp); return live2[0]; };
      const k = desk.kick || {}, sn = desk.snare || {}, h = desk.hats || {}, c = desk.cym || {};
      strip.kick = chain([k.low ? bq('lowshelf', 90, k.low) : null, k.click ? bq('peaking', 3500, k.click, 0.9) : null]);
      strip.snare = chain([sn.body ? bq('peaking', 210, sn.body, 1) : null, sn.crack ? bq('highshelf', 5000, sn.crack) : null]);
      strip.hats = chain([h.tone ? bq('lowpass', h.tone, 0, 0.6) : null]);
      strip.cym = chain([c.tone ? bq('lowpass', c.tone, 0, 0.6) : null]);
    }
    const live = new Set(), byNote = new Map(), hats = new Set();
    let last = null, rr = 0, strumT = -1, strumN = 0;
    const stop = (v, t, tau = 0.015) => { try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tau); v.src.stop(t + tau * 8 + 0.02); } catch (_) { /* gone */ } };
    // vibrato: one slow oscillator bends every held note, coming in after the note has settled, as a finger does
    let vibOsc = null;
    if (p.vib > 0) { vibOsc = ctx.createOscillator(); vibOsc.frequency.value = 5.4; vibOsc.start(); }
    // from: seconds into the recording to start at; fadeIn: how long it takes to come in there; loop: [start, end]
    const play = (buf, rate, gain, t, to = lp, damp = 0, cut = 0, { from = 0, fadeIn = 0, loop = null, bend = 0, bendTime = 0.08 } = {}) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
      const g = ctx.createGain(); g.gain.value = gain;
      const at = Math.max(t, ctx.currentTime);
      if (damp > 0) { g.gain.setValueAtTime(gain, at + damp * 0.35); g.gain.setTargetAtTime(0, at + damp * 0.35, damp * 0.4); }
      // cut: a low-pass of this note's own, for a bar struck softly (see mallet)
      const f = cut > 0 ? ctx.createBiquadFilter() : null; if (f) { f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.5; }
      if (fadeIn > 0 && !damp) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + fadeIn); }
      if (loop) {
        src.loop = true; src.loopStart = loop[0]; src.loopEnd = loop[1];
        // a held note is a breath or a bow running out: it sinks a little for as long as it goes round
        const db = S.map.fade || 1.2; g.gain.setTargetAtTime(0, at + Math.max(fadeIn, (loop[0] - from) / rate), 8.686 / db);
      }
      if (bend) { src.detune.setValueAtTime(bend, at); src.detune.linearRampToValueAtTime(0, at + bendTime); }
      (f ? src.connect(f) : src).connect(g).connect(to); src.start(at, from);
      const v = { src, g }; live.add(v);
      if (vibOsc) { const vg = ctx.createGain(); vg.gain.value = 0; vg.gain.setValueAtTime(0, at + 0.2); vg.gain.linearRampToValueAtTime(p.vib, at + 0.65); vibOsc.connect(vg); vg.connect(src.detune); v.vg = vg; }
      src.onended = () => { live.delete(v); hats.delete(v); try { g.disconnect(); if (f) f.disconnect(); if (v.vg) { vibOsc.disconnect(v.vg); v.vg.disconnect(); } } catch (_) { /* gone */ } };
      return v;
    };
    return {
      noteOn(note, vel, t, room, dur) {
        if (!S) return;
        t = t ?? ctx.currentTime;
        const k = Math.max(1, vel);
        if (S.map.kind === 'kit') {
          const n = Math.round(note), voice = (W && W.get(n)) || S.byNote.get(n) || S.byNote.get(STANDIN[n]); if (!voice) return;
          const layer = voice.layers.find((l) => k <= l.top) || voice.layers[voice.layers.length - 1];
          const buf = (voice.bufs || S.bufs).get(layer.files[rr++ % layer.files.length]); if (!buf) return;
          if (voice.choke === 'hh') { for (const v of hats) stop(v, t, 0.01); hats.clear(); }
          // the balance an engineer sets (voice.gain, measured by tools/build_samples.py balance), then the desk
          const grp = GROUP[voice.name], d = (desk && desk[grp]) || {};
          const v = play(buf, Math.pow(2, (p.tune + (d.tune || 0) + (grp === 'kick' ? KICK_UP[p.set] || 0 : 0)) / 12), Math.pow(k / layer.top, 0.6) * 1.1 * (voice.gain ?? 1) * Math.pow(10, (d.gain || 0) / 20), t, strip[grp] || lp, d.damp || 0);
          if (voice.name === 'ohh') hats.add(v);
          return;
        }
        // a chord on a strummed instrument: the strings one after another
        if (p.strum > 0) { if (Math.abs(t - strumT) < 1e-4) strumN++; else { strumT = t; strumN = 0; } t += strumN * p.strum / 1000; }
        // a note too short to bow or blow is a different stroke, recorded as one
        const z = S.short && dur > 0 && dur < S.map.short.below ? S.short : S.zones; let zi = 0;
        for (let i = 1; i < z.length; i++) if (Math.abs(z[i].root - note) < Math.abs(z[zi].root - note)) zi = i;
        const zone = z[zi], layer = zone.layers.find((l) => k <= l.top) || zone.layers[zone.layers.length - 1];
        const fi = rr++ % layer.files.length, buf = S.bufs.get(layer.files[fi]); if (!buf) return;
        const off = layer.cents ? layer.cents[fi] / 100 : 0, rate = Math.pow(2, (note + p.tune - zone.root - off) / 12);
        // A recorded bow or breath takes its time to speak (layer.att). It is started up to 50 ms ahead of the beat, and
        // if that is not enough, from further into the recording, so that it is heard on the beat.
        const att = layer.att ? layer.att[fi] / rate : 0, late = Math.max(0, att - p.speak);
        const early = Math.min(late, 0.05, Math.max(0, t - ctx.currentTime - 0.005));
        const o = { from: (late - early) * rate, fadeIn: late > early ? 0.012 : 0, loop: layer.loop ? layer.loop[fi] : null };
        // one voice: the last note ends where this one starts. If the two touch and the instrument can tie notes, this
        // one has no attack of its own: it comes in past its onset as the last one goes, sliding if the player would.
        const held = last && (last.off == null || last.off > t - 0.03) ? last : null;
        if (p.mono >= 0.5 && held && held.n !== note) {
          const tie = p.legato >= 0.5 && Math.abs(held.n - note) < 8 && z === S.zones;
          stop(held, t - early, tie ? 0.018 : 0.012);
          if (tie) { o.from = (att + 0.02) * rate; o.fadeIn = 0.03; if (p.slide > 0) { o.bend = Math.max(-300, Math.min(300, (held.n - note) * 100)); o.bendTime = p.slide; } }
          else if (p.scoop) o.bend = -p.scoop;
        } else if (p.scoop) o.bend = -p.scoop;
        if (o.loop && o.from > o.loop[0]) o.from = o.loop[0];
        const prev = byNote.get(note); if (prev) stop(prev, t, 0.02);
        // mallet: a set with one recording per bar has no soft strokes of its own, so a soft note is made from the
        // hard one as a mallet makes it: quieter by more than the usual law, and with the clang above the first
        // overtones taken off (the low-pass opens from 3 to 16 times the note's pitch with the stroke)
        const hz = 440 * Math.pow(2, (note - 69) / 12), m = p.mallet ? k / 127 : 0;
        const cut = m ? Math.min(18000, hz * (3 + 13 * m * m)) : p.dyn >= 0.5 && zone.layers.length === 1 ? Math.min(20000, 1900 * Math.pow(2, 3.4 * k / 127)) : 0;
        const v = play(buf, rate, m ? Math.pow(m, 1.3) : Math.pow(k / layer.top, 0.55), t - early, lp, 0, cut, o);
        v.n = note; v.off = null; byNote.set(note, v); last = v;
      },
      noteOff(note, t) {
        const v = byNote.get(note); if (!v) return;
        byNote.delete(note);
        v.off = t ?? ctx.currentTime;
        stop(v, v.off, Math.max(0.01, ((S && S.map.release) || 0.2) * p.release / 3));
      },
      set(id, value, t) {
        p[id] = value;
        if (id === 'tone') lp.frequency.setTargetAtTime(value, t ?? ctx.currentTime, 0.02);
        else if (id === 'level') master.gain.setTargetAtTime(value, t ?? ctx.currentTime, 0.02);
      },
      allOff(t) { for (const v of live) stop(v, t ?? ctx.currentTime, 0.02); byNote.clear(); hats.clear(); last = null; },
      dispose() { for (const v of live) stop(v, ctx.currentTime); try { master.disconnect(); if (vibOsc) { vibOsc.stop(); vibOsc.disconnect(); } } catch (_) { /* gone */ } },
    };
  },
};
