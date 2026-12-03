// Voice: a sung vocal line by source-filter synthesis, written for The Mutt because so many styles are led by a
// singer and the library only had a speech chip and a tape choir.
//
// The source is the pulse of the vocal folds: a band-limited sawtooth, tilted darker for a soft voice and brighter
// for a pushed one, with breath noise that rides each pulse. The filter is the throat and mouth: five resonances
// in a chain (formants), whose first three name the vowel. A sung note is not a held vowel, so each note moves:
// it opens from a consonant-like closure into its vowel (so a line comes out as "da la doo" and not "aaaa"),
// scoops up to pitch, and takes on vibrato once it has settled. Notes that touch are sung in one breath, the pitch
// and vowel gliding. Above the first formant a singer opens the jaw to follow the pitch; so does this.
// Same five calls as the other instruments, sample-accurate in an AudioWorklet. No samples.

const NAME = 'mutt-voice-1';
const PARAMS = [
  { id: 'size', name: 'Voice size (small → large)', min: 0, max: 1, def: 0.5 },
  { id: 'effort', name: 'Effort (soft → pushed)', min: 0, max: 1, def: 0.5, cc: 74 },
  { id: 'breath', name: 'Breath', min: 0, max: 1, def: 0.15 },
  { id: 'vowels', name: 'Vowels', options: ['ah', 'ah oh', 'la da doo', 'oo', 'ah eh ee', 'oh'], min: 0, max: 5, def: 2, step: 1 },
  { id: 'conson', name: 'Consonant at each note', min: 0, max: 1, def: 0.6 },
  { id: 'vib', name: 'Vibrato depth', min: 0, max: 100, def: 35, unit: 'cents' },
  { id: 'vibRate', name: 'Vibrato rate', min: 3, max: 8, def: 5.6, unit: 'Hz' },
  { id: 'vibDelay', name: 'Vibrato delay', min: 0, max: 1, def: 0.28, unit: 's' },
  { id: 'scoop', name: 'Scoop into the note', min: 0, max: 300, def: 60, unit: 'cents' },
  { id: 'glide', name: 'Glide between joined notes', min: 0, max: 0.4, def: 0.07, unit: 's' },
  { id: 'attack', name: 'Attack', min: 0.005, max: 0.6, def: 0.03, unit: 's', curve: 'exp' },
  { id: 'release', name: 'Release', min: 0.02, max: 1.5, def: 0.12, unit: 's', curve: 'exp' },
  { id: 'octave', name: 'Sing the line this many octaves away', min: -2, max: 1, def: 0, step: 1 },
  { id: 'mono', name: 'One singer', min: 0, max: 1, def: 1, step: 1 },
  { id: 'unison', name: 'Singers per note', min: 1, max: 3, def: 1, step: 1 },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.7, cc: 7 },
];
const P = (o) => ({ ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), ...o });
const PRESETS = {
  // solo singers
  tenor: P({ size: 0.7, effort: 0.6, vowels: 2, vib: 38, octave: -1 }),
  baritone: P({ size: 0.9, effort: 0.5, vowels: 1, vib: 32, vibRate: 5.2, octave: -1 }),
  alto: P({ size: 0.4, effort: 0.55, vowels: 2, vib: 34 }),
  soprano: P({ size: 0.2, effort: 0.6, vowels: 0, vib: 45, vibRate: 6 }),
  soul: P({ size: 0.5, effort: 0.75, vowels: 1, vib: 42, scoop: 110, glide: 0.1, breath: 0.2 }),          // pushed, scooping, melismatic
  croon: P({ size: 0.8, effort: 0.3, octave: -1, vowels: 1, vib: 30, vibDelay: 0.35, breath: 0.3, attack: 0.05, glide: 0.09 }),
  scat: P({ size: 0.55, effort: 0.6, vowels: 2, conson: 1, vib: 18, vibDelay: 0.3, scoop: 40, release: 0.06, attack: 0.012 }),
  chant: P({ size: 0.75, effort: 0.7, octave: -1, vowels: 0, conson: 0.3, vib: 14, vibDelay: 0.5, scoop: 140, glide: 0.14 }),   // devotional and call-and-response leads: straight tone, long slides
  breathy: P({ size: 0.35, effort: 0.2, vowels: 3, breath: 0.6, vib: 20, attack: 0.07, release: 0.2 }),
  // groups (several notes at once)
  oohs: P({ size: 0.45, effort: 0.25, vowels: 3, conson: 0.15, breath: 0.35, vib: 16, mono: 0, unison: 2, attack: 0.09, release: 0.3, scoop: 20 }),
  aahs: P({ size: 0.5, effort: 0.5, vowels: 0, conson: 0.15, breath: 0.2, vib: 22, mono: 0, unison: 2, attack: 0.08, release: 0.3, scoop: 20 }),
  choir: P({ size: 0.6, effort: 0.45, vowels: 1, conson: 0.1, breath: 0.25, vib: 20, mono: 0, unison: 3, attack: 0.14, release: 0.45, scoop: 10 }),
  gang: P({ size: 0.65, effort: 0.85, octave: -1, vowels: 5, conson: 0.7, vib: 8, mono: 0, unison: 3, attack: 0.015, release: 0.1, scoop: 50 }),       // shouted group vocals
};

const PROCESSOR = `
const SR = sampleRate, TAU = 2 * Math.PI, NV = 8;
// vowels as [F1, F2, F3] for a large (man's) and a small (woman's) voice; F4 and F5 are set by size alone
const VOW = {
  ah: [[730, 1090, 2440], [850, 1220, 2810]], oh: [[570, 840, 2410], [590, 920, 2710]], oo: [[300, 870, 2240], [370, 950, 2670]],
  eh: [[530, 1840, 2480], [610, 2330, 2990]], ee: [[270, 2290, 3010], [310, 2790, 3310]],
};
const SETS = [['ah'], ['ah', 'oh'], ['ah', 'ah', 'oo'], ['oo'], ['ah', 'eh', 'ee'], ['oh']];
// where the mouth starts for the consonant that opens each syllable: [F1, F2, F3] scale, and how much the sound dips
const CONS = [[0.45, 1.25, 1.05, 0.25], [0.5, 0.75, 0.95, 0.2], [0.45, 1.4, 1.1, 0.35], [0.55, 1.0, 0.85, 0.3]];   // d, b/m, l, n-ish
const BW = [70, 95, 115, 170, 220];
class Voice extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.p = Object.assign({}, o.processorOptions.params);
    this.q = []; this.count = 0; this.last = null;
    this.v = [];
    for (let i = 0; i < NV * 3; i++) this.v.push({ on: false, gate: false, note: 60, key: -1, f: 220, ft: 220, ph: 0, env: 0, age: 0, vph: 0, seed: 1 + i * 7919, tilt: 0, drift: 0, nz: 0, hp: 0,
      F: new Float32Array(5), Ft: new Float32Array(5), y1: new Float32Array(5), y2: new Float32Array(5), pw: 0.04, yp: 0, open: 1, dip: 0, det: 0, pan: 0, vel: 0.7, k: 0 });
    this.port.onmessage = (e) => { const m = e.data; let i = this.q.length; while (i > 0 && this.q[i - 1].frame > m.frame) i--; this.q.splice(i, 0, m); };
  }
  rnd(v) { let t = (v.seed = (v.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }
  target(v, note) {
    const p = this.p, set = SETS[p.vowels | 0] || SETS[0], name = set[(this.count + Math.round(note)) % set.length], s = 1 - p.size, V = VOW[name];
    for (let j = 0; j < 3; j++) v.Ft[j] = V[0][j] + (V[1][j] - V[0][j]) * s;
    v.Ft[3] = 3300 + 600 * s; v.Ft[4] = 3850 + 1100 * s;
  }
  start(note, vel) {
    const p = this.p, f = 440 * Math.pow(2, (note + 12 * Math.round(p.octave || 0) - 69) / 12), U = Math.max(1, Math.min(3, p.unison | 0));   // a man sings the tune an octave under where a flute would play it
    this.count++;
    // one singer: a note that arrives while the last is still held is sung in the same breath
    if (p.mono >= 0.5 && this.last !== null) {
      const held = this.v.filter((x) => x.on && x.gate);
      if (held.length) { for (const v of held) { v.key = note; v.note = note; v.ft = f * Math.pow(2, v.det / 1200); this.target(v, note); v.vel += (0.35 + 0.65 * vel / 127 - v.vel) * 0.6; } this.last = note; return; }
      for (const v of this.v) if (v.on) v.gate = false;
    }
    for (let u = 0; u < U; u++) {
      let v = this.v.find((x) => !x.on);
      if (!v) { v = this.v[0]; for (const x of this.v) if (x.age > v.age) v = x; }
      v.on = true; v.gate = true; v.key = note; v.note = note; v.age = 0; v.env = 0; v.vph = this.rnd(v) * 3; v.k = u;
      v.det = U === 1 ? 0 : (u - (U - 1) / 2) * 11 + this.rnd(v) * 3; v.pan = U === 1 ? 0 : (u - (U - 1) / 2) * 0.5;
      v.vel = 0.35 + 0.65 * vel / 127;
      v.ft = f * Math.pow(2, v.det / 1200); v.f = v.ft * Math.pow(2, -(p.scoop * (0.6 + 0.4 * this.rnd(v))) / 1200);
      this.target(v, note);
      // open from a consonant: the formants start pulled toward a closure and the sound dips for a moment
      const c = CONS[(this.count + u) % CONS.length], amt = p.conson;
      for (let j = 0; j < 5; j++) v.F[j] = v.Ft[j] * (j < 3 ? 1 + (c[j] - 1) * amt : 1);
      v.dip = c[3] * amt; v.open = 0;
      v.y1.fill(0); v.y2.fill(0); v.pw = 0.04;
    }
    this.last = note;
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, p = this.p;
    const kA = 1 - Math.exp(-1 / (Math.max(0.004, p.attack) * SR)), kR = 1 - Math.exp(-1 / (Math.max(0.01, p.release) * SR * 0.35));
    const kG = p.glide > 0.002 ? 1 - Math.exp(-1 / (p.glide * SR * 0.3)) : 1, kS = 1 - Math.exp(-1 / (0.035 * SR)), kF = 1 - Math.exp(-1 / (0.022 * SR)), kO = 1 - Math.exp(-1 / (0.03 * SR)), kP = 1 - Math.exp(-1 / (0.03 * SR));
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') this.start(m.note, m.vel);
        else if (m.type === 'off') { for (const v of this.v) if (v.on && v.key === m.note) v.gate = false; }
        else if (m.type === 'alloff') { for (const v of this.v) v.gate = false; }
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      let sl = 0, sr = 0;
      for (const v of this.v) {
        if (!v.on) continue;
        v.age++;
        v.env += ((v.gate ? 1 : 0) - v.env) * (v.gate ? kA : kR);
        if (!v.gate && v.env < 2e-4) { v.on = false; continue; }
        // pitch: glide or scoop to the note, drift a little as any voice does, and bring in vibrato once settled
        v.f += (v.ft - v.f) * (Math.abs(v.ft - v.f) > v.ft * 0.02 ? kG : kS);
        if ((v.age & 63) === 0) v.drift += (this.rnd(v) * 6 - v.drift) * 0.08;
        const t = v.age / SR, va = t > p.vibDelay ? Math.min(1, (t - p.vibDelay) / 0.35) : 0;
        v.vph += p.vibRate * (1 + 0.04 * v.k) / SR;
        const cents = p.vib * va * Math.sin(TAU * v.vph) + v.drift;
        const f = v.f * Math.pow(2, cents / 1200), dp = f / SR;
        // the folds: a band-limited sawtooth (each cycle one closing of the folds)
        v.ph += dp; if (v.ph >= 1) v.ph -= 1;
        let s = 2 * v.ph - 1;
        if (v.ph < dp) { const x = v.ph / dp; s -= x + x - x * x - 1; } else if (v.ph > 1 - dp) { const x = (v.ph - 1) / dp; s -= x * x + x + x + 1; }
        // spectral tilt: a soft voice loses its upper harmonics, a pushed one keeps them
        const eff = Math.min(1, p.effort * (0.55 + 0.6 * v.vel)), tc = 1 - Math.exp(-TAU * (700 + 6500 * eff) / SR);
        v.tilt += tc * (s - v.tilt);
        // breath: noise let through as the folds open, brighter than the tone
        const w = this.rnd(v), nz = w - v.nz; v.nz = w;
        let x = v.tilt * (1 - 0.5 * p.breath) + nz * p.breath * (0.25 + 0.75 * (1 - v.ph)) * 0.5;
        // the mouth opens from the consonant into the vowel, and follows the pitch when it climbs past the first formant
        v.open += (1 - v.open) * kO;
        let y = x * 0.5;
        for (let j = 0; j < 5; j++) {
          let Ft = v.Ft[j]; if (j === 0 && Ft < f * 1.05) Ft = f * 1.05;
          v.F[j] += (Ft - v.F[j]) * kF;
          const Fj = Math.min(v.F[j], SR * 0.45), bw = (j === 0 ? BW[0] + Math.max(0, f - 350) * 0.25 : BW[j]) * (1 + 0.5 * p.breath), r = Math.exp(-Math.PI * bw / SR), c = -r * r, b = 2 * r * Math.cos(TAU * Fj / SR), a = 1 - b - c;
          const o = a * y + b * v.y1[j] + c * v.y2[j]; v.y2[j] = v.y1[j]; v.y1[j] = o; y = o;
        }
        // remove the standing pressure the chain passes, then shape and place
        // sound leaving the lips favours the highs (radiation): without it a sung vowel is muffled
        const lip = y + 5 * (y - v.yp); v.yp = y;
        const hp = lip - v.hp; v.hp += hp * 0.004;
        // a singer evens out the loudness of high and low notes and of open and closed vowels; so does this, by
        // following the tone's own power and steering it to one level before touch and envelope are applied
        v.pw += (hp * hp - v.pw) * kP;
        const even = Math.min(4, 0.2 / Math.sqrt(v.pw + 1e-5));
        const g = even * v.env * v.vel * (1 - v.dip * (1 - v.open)) * (0.6 + 0.4 * eff);
        sl += hp * g * (1 - Math.max(0, v.pan)); sr += hp * g * (1 + Math.min(0, v.pan));
      }
      const k = p.level * 0.9;
      L[i] = Math.tanh(sl * k); if (R !== L) R[i] = Math.tanh(sr * k);
    }
    return true;
  }
}
registerProcessor('${NAME}', Voice);
`;

export default {
  id: 'voice', name: 'Voice', family: 'Voices', drums: false, micro: true, params: PARAMS, presets: PRESETS,
  blurb: 'A sung line by source and filter: the pulse of the vocal folds through five formants. Each note opens from a consonant into a vowel, scoops to pitch and takes on vibrato; joined notes are sung in one breath. Solo singers, crooner, soul, scat, chant, and oohs, aahs and choir for chords.',
  presetNames: { tenor: 'Tenor', baritone: 'Baritone', alto: 'Alto', soprano: 'Soprano', soul: 'Soul singer', croon: 'Crooner', scat: 'Scat', chant: 'Chant', breathy: 'Breathy', oohs: 'Oohs', aahs: 'Aahs', choir: 'Choir', gang: 'Gang vocals' },
  async init(ctx) {
    ctx.__muttWorklets = ctx.__muttWorklets || new Set();
    if (ctx.__muttWorklets.has(NAME)) return;
    const url = URL.createObjectURL(new Blob([PROCESSOR], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    ctx.__muttWorklets.add(NAME);
  },
  create(ctx, out, init = {}) {
    const params = { ...PRESETS.tenor, ...init };
    const node = new AudioWorkletNode(ctx, NAME, { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { params } });
    node.connect(out);
    const fr = (t) => Math.max(0, Math.round((t ?? ctx.currentTime) * ctx.sampleRate));
    return {
      noteOn(note, vel, t) { node.port.postMessage({ type: 'on', note, vel, frame: fr(t) }); },
      noteOff(note, t) { node.port.postMessage({ type: 'off', note, frame: fr(t) }); },
      set(id, value, t) { node.port.postMessage({ type: 'set', id, value, frame: fr(t) }); },
      allOff(t) { node.port.postMessage({ type: 'alloff', frame: fr(t) }); },
      dispose() { try { node.port.postMessage({ type: 'alloff', frame: 0 }); node.disconnect(); } catch (e) { /* already gone */ } },
    };
  },
};
