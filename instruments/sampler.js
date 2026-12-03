// Sampler: recorded instruments from CC0 libraries, built by tools/build_samples.py into instruments/samples/<set>/
// (a folder of short MP3s and a map.json). Two kinds of set:
//   pitched: zones with a root note and velocity layers; a note plays the nearest root, re-pitched, and its
//            release fades it. The basses are one voice, as a bass player mutes the last note with the next.
//            a layer may carry cents, one per file: how far each recording sits off its root, taken out at playback
//   kit:     General MIDI drum notes to voices with velocity layers and round robins; hi-hats choke each other.
// Sets: ebass, ebassmute (a Jazz Bass, fingers, Growlybass), upright (Meatbass pizzicato), piano (VCSL Steinway B),
// and the kits rock, brushes (Big Rusty Drums), funk (Unruly Drums), gated, linn and sp (those treated in the build).
// Same five-call contract as the other instruments. Samples load once per page; every render waits for them.

const PARAMS = [
  { id: 'tone', name: 'Tone', min: 800, max: 20000, def: 18000, curve: 'exp', unit: 'Hz', cc: 74 },
  { id: 'tune', name: 'Tune', min: -12, max: 12, def: 0, unit: 'st' },
  { id: 'release', name: 'Release', min: 0.2, max: 4, def: 1 },
  { id: 'mono', name: 'One voice', min: 0, max: 1, def: 0, step: 1 },
  { id: 'vib', name: 'Vibrato on held notes', min: 0, max: 40, def: 0, unit: 'cents' },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.8, cc: 7 },
];
const P = (set, o = {}) => ({ ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), set, ...o });
const PRESETS = {
  // basses
  ebass: P('ebass', { mono: 1, tone: 9000 }),
  ebassdark: P('ebass', { mono: 1, tone: 2200 }),          // flatwound-ish: the tone rolled off
  ebassmute: P('ebassmute', { mono: 1, tone: 6000 }),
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
};

// a kit without a voice plays its nearest relative: no clap on a brush kit, so the cross-stick answers
const STANDIN = { 39: 37, 37: 38, 46: 42, 51: 42, 49: 51, 45: 41, 47: 45, 48: 45, 50: 45, 43: 41, 41: 45, 54: 42, 56: 37 };
const BASE = new URL('./samples/', import.meta.url);
const raw = new Map();                                   // set -> Promise<{ map, files: Map(name -> ArrayBuffer) }>
function fetchSet(set) {
  if (!raw.has(set)) {
    const p = (async () => {
      const b = new URL(set + '/', BASE), map = await (await fetch(new URL('map.json', b))).json(), files = new Map();
      const names = map.kind === 'kit' ? Object.values(map.voices).flatMap((v) => v.layers.flatMap((l) => l.files)) : map.zones.flatMap((z) => z.layers.flatMap((l) => l.files));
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
      else { s.zones = map.zones.slice().sort((a, b) => a.root - b.root); }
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
  async init(ctx, params) { await setFor(ctx, (params && params.set) || 'piano'); },
  create(ctx, out, init = {}) {
    const p = { ...PRESETS.piano, ...init };
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = p.tone;
    const master = ctx.createGain(); master.gain.value = p.level; lp.connect(master); master.connect(out);
    let S = null; setFor(ctx, p.set).then((s) => { S = s; }).catch(() => {});
    const live = new Set(), byNote = new Map(), hats = new Set();
    let last = null, rr = 0;
    const stop = (v, t, tau = 0.015) => { try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tau); v.src.stop(t + tau * 8 + 0.02); } catch (_) { /* gone */ } };
    // vibrato: one slow oscillator bends every held note, coming in after the note has settled, as a finger does
    let vibOsc = null;
    if (p.vib > 0) { vibOsc = ctx.createOscillator(); vibOsc.frequency.value = 5.4; vibOsc.start(); }
    const play = (buf, rate, gain, t) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
      const g = ctx.createGain(); g.gain.value = gain;
      const at = Math.max(t, ctx.currentTime);
      src.connect(g).connect(lp); src.start(at);
      const v = { src, g }; live.add(v);
      if (vibOsc) { const vg = ctx.createGain(); vg.gain.value = 0; vg.gain.setValueAtTime(0, at + 0.2); vg.gain.linearRampToValueAtTime(p.vib, at + 0.65); vibOsc.connect(vg); vg.connect(src.detune); v.vg = vg; }
      src.onended = () => { live.delete(v); hats.delete(v); try { g.disconnect(); if (v.vg) { vibOsc.disconnect(v.vg); v.vg.disconnect(); } } catch (_) { /* gone */ } };
      return v;
    };
    return {
      noteOn(note, vel, t) {
        if (!S) return;
        t = t ?? ctx.currentTime;
        const k = Math.max(1, vel);
        if (S.map.kind === 'kit') {
          const voice = S.byNote.get(Math.round(note)) || S.byNote.get(STANDIN[Math.round(note)]); if (!voice) return;
          const layer = voice.layers.find((l) => k <= l.top) || voice.layers[voice.layers.length - 1];
          const buf = S.bufs.get(layer.files[rr++ % layer.files.length]); if (!buf) return;
          if (voice.choke === 'hh') { for (const v of hats) stop(v, t, 0.01); hats.clear(); }
          const v = play(buf, Math.pow(2, p.tune / 12), Math.pow(k / layer.top, 0.6) * 1.1, t);
          if (voice.name === 'ohh') hats.add(v);
          return;
        }
        const z = S.zones; let zi = 0;
        for (let i = 1; i < z.length; i++) if (Math.abs(z[i].root - note) < Math.abs(z[zi].root - note)) zi = i;
        const zone = z[zi], layer = zone.layers.find((l) => k <= l.top) || zone.layers[zone.layers.length - 1];
        const fi = rr++ % layer.files.length, buf = S.bufs.get(layer.files[fi]); if (!buf) return;
        const off = layer.cents ? layer.cents[fi] / 100 : 0;
        if (p.mono >= 0.5 && last) { stop(last, t, 0.012); last = null; }
        const prev = byNote.get(note); if (prev) stop(prev, t, 0.02);
        const v = play(buf, Math.pow(2, (note + p.tune - zone.root - off) / 12), Math.pow(k / layer.top, 0.55), t);
        byNote.set(note, v); last = v;
      },
      noteOff(note, t) {
        const v = byNote.get(note); if (!v) return;
        byNote.delete(note);
        stop(v, t ?? ctx.currentTime, Math.max(0.01, ((S && S.map.release) || 0.2) * p.release / 3));
        if (last === v) last = null;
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
