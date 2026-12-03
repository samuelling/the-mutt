// Bronze: struck metal and wood by modal synthesis, written for the gamelan, gong-circle and singing-bowl
// styles. A bar, a pot gong or a bowl is a handful of vibration modes at fixed, mostly inharmonic ratios, each
// ringing down at its own rate. Here every mode is one decaying resonator; the instrument is the table of
// ratios, strengths and decay times.
//
// Two things make it sound like a gamelan rather than a vibraphone. Paired tuning: Balinese and Javanese
// instruments are built in pairs tuned a few hertz apart so the whole ensemble shimmers (ombak, "wave"); every
// mode here can run as such a pair. And tuning by ear to no keyboard: notes may be fractional, so the composer
// can ask for slendro, pelog or any other tuning.
//
// Same five-call contract as the other instruments; sample-accurate and deterministic in an AudioWorklet.

const NAME = 'mutt-bronze-1';
const PARAMS = [
  { id: 'sustain', name: 'Ring time', min: 0.1, max: 20, def: 2.5, unit: 's', curve: 'exp' },
  { id: 'release', name: 'Damping on release (0 = rings on)', min: 0, max: 2, def: 0.15, unit: 's' },
  { id: 'beat', name: 'Pair detune (shimmer)', min: 0, max: 12, def: 0, unit: 'Hz' },
  { id: 'hard', name: 'Mallet hardness', min: 0, max: 1, def: 0.6 },
  { id: 'strike', name: 'Strike noise', min: 0, max: 1, def: 0.4 },
  { id: 'attack', name: 'Soft-mallet rise', min: 0, max: 0.08, def: 0, unit: 's' },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.7, cc: 7 },
];
const BAR = [1, 2.756, 5.404, 8.933];                 // a free bar
const POT = [1, 1.51, 1.98, 2.53, 3.07, 3.9];         // a knobbed pot gong: the boss pulls one mode near the octave
const P = (o) => ({ ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), ratios: BAR, amps: [1, 0.35, 0.18, 0.08], decs: [1, 0.35, 0.2, 0.12], ...o });
const PRESETS = {
  // Javanese
  saron: P({ sustain: 2.2, release: 0.12, hard: 0.6, strike: 0.5 }),
  gender: P({ amps: [1, 0.12, 0.05, 0.02], sustain: 4.5, release: 0.25, beat: 2.5, hard: 0.2, strike: 0.1, attack: 0.006 }),
  bonang: P({ ratios: POT, amps: [1, 0.25, 0.5, 0.2, 0.15, 0.08], decs: [1, 0.5, 0.6, 0.3, 0.25, 0.2], sustain: 2, release: 0.4, beat: 1.5, hard: 0.5, strike: 0.35 }),
  kenong: P({ ratios: POT, amps: [1, 0.2, 0.55, 0.15, 0.1, 0.05], decs: [1, 0.5, 0.7, 0.3, 0.25, 0.2], sustain: 3.5, release: 0, beat: 1.2, hard: 0.35, strike: 0.2, attack: 0.003 }),
  kempul: P({ ratios: [1, 1.48, 2, 2.6, 3.1], amps: [1, 0.3, 0.35, 0.15, 0.1], decs: [1, 0.5, 0.6, 0.3, 0.2], sustain: 5, release: 0, beat: 2, hard: 0.2, strike: 0.08, attack: 0.01 }),
  gong: P({ ratios: [1, 1.5, 2.01, 2.4, 3], amps: [1, 0.2, 0.45, 0.12, 0.1], decs: [1, 0.4, 0.7, 0.25, 0.2], sustain: 11, release: 0, beat: 1.8, hard: 0.1, strike: 0.03, attack: 0.03, level: 0.9 }),
  // Balinese: harder mallets, faster shimmer
  gangsa: P({ amps: [1, 0.5, 0.3, 0.15], sustain: 1.6, release: 0.06, beat: 7, hard: 0.9, strike: 0.7 }),
  // gong rows and circles
  kulintang: P({ ratios: POT, amps: [1, 0.3, 0.5, 0.3, 0.2, 0.12], decs: [1, 0.5, 0.6, 0.3, 0.25, 0.2], sustain: 1.3, release: 0.3, beat: 0.8, hard: 0.8, strike: 0.6 }),
  khong: P({ ratios: POT, amps: [1, 0.2, 0.45, 0.2, 0.12, 0.06], decs: [1, 0.5, 0.6, 0.3, 0.25, 0.2], sustain: 1.8, release: 0.35, beat: 0.6, hard: 0.45, strike: 0.3 }),
  // wood
  ranat: P({ ratios: [1, 3.01, 6.2], amps: [1, 0.3, 0.1], decs: [1, 0.25, 0.12], sustain: 0.35, release: 0, hard: 0.9, strike: 0.8 }),
  // the Trinidad steel pan: each note area is tuned so its overtones land on the octave and the twelfth, which is
  // why a pan sings rather than clanks; struck with a rubber-tipped stick
  pan: P({ ratios: [1, 2, 3, 4.02], amps: [1, 0.75, 0.3, 0.12], decs: [1, 0.7, 0.45, 0.3], sustain: 1.4, release: 0.6, beat: 0.6, hard: 0.35, strike: 0.08, attack: 0.002 }),
  basspan: P({ ratios: [1, 2, 3, 4.02], amps: [1, 0.9, 0.5, 0.2], decs: [1, 0.75, 0.5, 0.3], sustain: 1.1, release: 0.4, beat: 0.3, hard: 0.25, strike: 0.05, attack: 0.004, level: 0.85 }),
  // bowls and bells
  bowl: P({ ratios: [1, 2.72, 5, 7.8], amps: [1, 0.6, 0.3, 0.12], decs: [1, 0.7, 0.4, 0.2], sustain: 9, release: 0, beat: 1.2, hard: 0.4, strike: 0.2 }),
};

const PROCESSOR = `
const VOICES = 18, MAXP = 6;
class Bronze extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.p = Object.assign({}, o.processorOptions.params);
    this.q = [];
    this.v = [];
    for (let i = 0; i < VOICES; i++) this.v.push({ on: false, note: -1, gate: false, age: 0, life: 0, env: 1, att: 1, n: 0, c: new Float64Array(MAXP * 2), r2: new Float64Array(MAXP * 2), s1: new Float64Array(MAXP * 2), s2: new Float64Array(MAXP * 2), nz: 0, nlp: 0, nk: 0, seed: 1 });
    this.hp = 0; this.hpx = 0;
    this.port.onmessage = (e) => { this.q.push(e.data); this.q.sort((a, b) => a.frame - b.frame); };
  }
  rnd(v) { let t = (v.seed = (v.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }
  start(note, vel) {
    const p = this.p, sr = sampleRate;
    let v = this.v.find((x) => x.on && x.note === note) || this.v.find((x) => !x.on);
    if (!v) { v = this.v[0]; for (const x of this.v) if (x.age > v.age) v = x; }
    const f = 440 * Math.pow(2, (note - 69) / 12), k = vel / 127;
    const R = p.ratios, A = p.amps, D = p.decs, n = Math.min(MAXP, R.length), pair = p.beat > 0.01;
    // low notes ring longer; a soft stroke excites the upper modes less
    const T0 = p.sustain * Math.pow(220 / f, 0.35);
    let norm = 0;
    for (let i = 0; i < n; i++) norm += A[i];
    for (let i = 0; i < n; i++) {
      for (let h = 0; h < 2; h++) {
        const j = i * 2 + h, fi = (f + (pair ? (h ? 0.5 : -0.5) * p.beat : 0)) * R[i];   // the pair straddles the note: one a little under, one a little over
        if (fi > sr * 0.45 || (h && !pair)) { v.c[j] = 0; v.r2[j] = 0; v.s1[j] = 0; v.s2[j] = 0; continue; }
        const w = 2 * Math.PI * fi / sr, T60 = Math.max(0.03, T0 * D[i]), r = Math.pow(10, -3 / (T60 * sr));
        const a = (A[i] / norm) * Math.pow(k, 1 + (1 - p.hard) * i * 0.9 + i * 0.25) * (pair ? 0.6 : 1) * (0.3 + 0.7 * k);
        v.c[j] = 2 * r * Math.cos(w); v.r2[j] = r * r; v.s1[j] = 0; v.s2[j] = -a * Math.sin(w) / r;
      }
    }
    v.n = n; v.on = true; v.note = note; v.gate = true; v.age = 0; v.env = 1; v.life = Math.ceil(T0 * 1.3 * sr);
    v.att = p.attack > 0.0005 ? 0 : 1; v.ak = p.attack > 0.0005 ? 1 - Math.exp(-1 / (p.attack * sr)) : 1;
    v.seed = 5231 + Math.round(note * 97) + Math.round(vel) * 13;
    v.nz = p.strike * (0.2 + 0.8 * k) * 0.5; v.nk = Math.exp(-1 / ((0.004 + 0.012 * (1 - p.hard)) * sr)); v.nlp = 0; v.na = 0.08 + 0.5 * p.hard * (0.4 + 0.6 * k);
    v.rk = p.release > 0.005 ? Math.exp(-6.9 / (p.release * sr)) : 1;
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, p = this.p;
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') this.start(m.note, m.vel);
        else if (m.type === 'off') { for (const v of this.v) if (v.on && v.note === m.note) v.gate = false; }
        else if (m.type === 'alloff') { for (const v of this.v) { v.gate = false; if (v.rk === 1) v.rk = 0.9995; } }
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      let sum = 0;
      for (const v of this.v) {
        if (!v.on) continue;
        let o = 0;
        const c = v.c, r2 = v.r2, s1 = v.s1, s2 = v.s2, m2 = v.n * 2;
        for (let j = 0; j < m2; j++) { const y = c[j] * s1[j] - r2[j] * s2[j]; s2[j] = s1[j]; s1[j] = y; o += y; }
        if (v.att < 1) { v.att += (1 - v.att) * v.ak; o *= v.att; }
        if (v.nz > 0.0005) { v.nlp += v.na * (this.rnd(v) - v.nlp); o += v.nlp * v.nz; v.nz *= v.nk; }
        if (!v.gate) { v.env *= v.rk; o *= v.env; }
        sum += o;
        if (++v.age > v.life || v.env < 0.0004) v.on = false;
      }
      const y0 = sum - this.hpx + 0.9985 * this.hp; this.hpx = sum; this.hp = y0;
      const y = y0 * p.level * 0.9;
      L[i] = y; if (R !== L) R[i] = y;
    }
    return true;
  }
}
registerProcessor('${NAME}', Bronze);
`;

export default {
  id: 'bronze', name: 'Bronze', family: 'Modal bars and gongs', blurb: 'Gamelan metallophones, pot gongs, hanging gongs, a wooden xylophone and singing bowls, with paired-tuning shimmer.',
  drums: false, micro: true, params: PARAMS, presets: PRESETS,
  async init(ctx) {
    ctx.__muttWorklets = ctx.__muttWorklets || new Set();
    if (ctx.__muttWorklets.has(NAME)) return;
    const url = URL.createObjectURL(new Blob([PROCESSOR], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    ctx.__muttWorklets.add(NAME);
  },
  create(ctx, out, init = {}) {
    const params = { ...PRESETS.saron, ...init };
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
