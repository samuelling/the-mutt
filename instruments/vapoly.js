// VA Poly: the analog and virtual-analog polysynths of synth-pop, house, trance and rave, written for The Mutt after
// SynthLand's VA Poly engine (Matt Crump's Poly Five and Jove Eight), a lite version in new code.
// Per voice: two oscillators (saw, pulse with width, triangle) with up to seven stacked, detuned copies each (the
// supersaw spreads them on the JP-8000's uneven curve and keeps the centre one), a sub square and noise; a four-pole
// low-pass ladder with resonance and drive; filter and amp envelopes; a pitch envelope (the hoover's dip and rise);
// an LFO to pitch, pulse width and filter; glide in one-voice mode. After the voices, a stereo chorus.
// Same five-call contract as the other instruments; sample-accurate and deterministic in an AudioWorklet.

const NAME = 'mutt-vapoly-1';
const PARAMS = [
  { id: 'w1', name: 'Osc 1 wave (0 saw, 1 pulse, 2 triangle)', min: 0, max: 2, def: 0, step: 1 },
  { id: 'w2', name: 'Osc 2 wave', min: 0, max: 2, def: 0, step: 1 },
  { id: 'mix2', name: 'Osc 2 level', min: 0, max: 1, def: 0.5 },
  { id: 'oct2', name: 'Osc 2 octave', min: -2, max: 2, def: 0, step: 1 },
  { id: 'det', name: 'Osc 2 detune', min: -50, max: 50, def: 7, unit: 'cents' },
  { id: 'pw', name: 'Pulse width', min: 0.05, max: 0.5, def: 0.5 },
  { id: 'uni', name: 'Stacked copies', min: 1, max: 7, def: 1, step: 1 },
  { id: 'spread', name: 'Stack spread', min: 0, max: 1, def: 0.3 },
  { id: 'sub', name: 'Sub level', min: 0, max: 1, def: 0 },
  { id: 'noise', name: 'Noise', min: 0, max: 1, def: 0 },
  { id: 'cut', name: 'Cutoff', min: 40, max: 18000, def: 3000, unit: 'Hz', curve: 'exp', cc: 74 },
  { id: 'res', name: 'Resonance', min: 0, max: 1, def: 0.2 },
  { id: 'fenv', name: 'Filter envelope', min: -1, max: 1, def: 0.4 },
  { id: 'key', name: 'Filter key tracking', min: 0, max: 1, def: 0.5 },
  { id: 'fa', name: 'Filter attack', min: 0.001, max: 4, def: 0.005, unit: 's', curve: 'exp' },
  { id: 'fd', name: 'Filter decay', min: 0.01, max: 6, def: 0.4, unit: 's', curve: 'exp' },
  { id: 'fs', name: 'Filter sustain', min: 0, max: 1, def: 0.3 },
  { id: 'fr', name: 'Filter release', min: 0.01, max: 6, def: 0.3, unit: 's', curve: 'exp' },
  { id: 'aa', name: 'Attack', min: 0.001, max: 4, def: 0.004, unit: 's', curve: 'exp' },
  { id: 'ad', name: 'Decay', min: 0.01, max: 6, def: 0.5, unit: 's', curve: 'exp' },
  { id: 'as', name: 'Sustain', min: 0, max: 1, def: 0.8 },
  { id: 'ar', name: 'Release', min: 0.01, max: 6, def: 0.25, unit: 's', curve: 'exp' },
  { id: 'penv', name: 'Pitch envelope', min: -24, max: 24, def: 0, unit: 'st' },
  { id: 'pt', name: 'Pitch envelope time', min: 0.005, max: 1, def: 0.08, unit: 's', curve: 'exp' },
  { id: 'lrate', name: 'LFO rate', min: 0.05, max: 12, def: 5, unit: 'Hz', curve: 'exp' },
  { id: 'lpitch', name: 'LFO to pitch', min: 0, max: 1, def: 0, unit: 'st' },
  { id: 'lpw', name: 'LFO to pulse width', min: 0, max: 0.45, def: 0 },
  { id: 'lcut', name: 'LFO to cutoff', min: 0, max: 2, def: 0, unit: 'oct' },
  { id: 'mono', name: 'One voice', min: 0, max: 1, def: 0, step: 1 },
  { id: 'glide', name: 'Glide', min: 0, max: 0.5, def: 0, unit: 's' },
  { id: 'drive', name: 'Drive', min: 0, max: 1, def: 0.2 },
  { id: 'chorus', name: 'Chorus', min: 0, max: 1, def: 0.3 },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.6, cc: 7 },
];
const P = (o) => ({ ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), ...o });
const PRESETS = {
  // Poly Five and Jove Eight territory
  brass: P({ w1: 0, w2: 0, det: 9, cut: 900, res: 0.1, fenv: 0.55, fa: 0.06, fd: 0.5, fs: 0.45, aa: 0.03, ar: 0.25, chorus: 0.2 }),
  strings: P({ w1: 0, w2: 1, pw: 0.3, lpw: 0.15, lrate: 0.6, det: 6, cut: 3800, res: 0.05, fenv: 0, aa: 0.45, ad: 1, as: 1, ar: 1.2, chorus: 0.8, level: 0.55 }),
  pad: P({ w1: 0, w2: 0, det: 9, uni: 2, spread: 0.1, cut: 1600, res: 0.15, fenv: 0.25, fa: 1.2, fd: 2, fs: 0.6, aa: 0.9, as: 1, ar: 2.2, chorus: 0.7, level: 0.5 }),
  stab: P({ w1: 0, w2: 0, det: 10, cut: 700, res: 0.3, fenv: 0.75, fd: 0.18, fs: 0, ad: 0.25, as: 0, ar: 0.12, chorus: 0.3 }),
  lead: P({ w1: 0, w2: 1, mix2: 0.3, pw: 0.25, cut: 4200, res: 0.25, fenv: 0.3, mono: 1, glide: 0.015, lpitch: 0.12, lrate: 5.5, drive: 0.4, chorus: 0.1, level: 0.5 }),
  bass: P({ w1: 0, w2: 1, oct2: -1, mix2: 0.6, pw: 0.4, sub: 0.4, cut: 480, res: 0.35, fenv: 0.55, fd: 0.22, fs: 0.1, ad: 0.4, as: 0.7, ar: 0.08, mono: 1, glide: 0.008, drive: 0.4, chorus: 0, level: 0.7 }),
  // virtual analog: trance and rave
  supersaw: P({ w1: 0, w2: 0, det: 0, mix2: 0.5, uni: 7, spread: 0.42, cut: 7000, res: 0.1, fenv: 0.1, aa: 0.01, ad: 1, as: 0.9, ar: 0.5, drive: 0.25, chorus: 0.5, level: 0.42 }),
  trancepluck: P({ w1: 0, w2: 0, uni: 5, spread: 0.22, cut: 900, res: 0.3, fenv: 0.8, fd: 0.16, fs: 0, ad: 0.3, as: 0, ar: 0.25, chorus: 0.5, level: 0.5 }),
  hoover: P({ w1: 0, w2: 1, pw: 0.3, lpw: 0.2, lrate: 3.5, mix2: 0.8, oct2: -1, uni: 3, spread: 0.6, det: 15, cut: 2600, res: 0.2, fenv: 0.1, penv: -12, pt: 0.09, aa: 0.01, as: 1, ar: 0.3,
    mono: 1, glide: 0.03, drive: 0.5, chorus: 0.9, level: 0.45 }),
  solina: P({ w1: 0, w2: 0, oct2: 1, mix2: 0.6, det: 2, cut: 5000, res: 0, fenv: 0, aa: 0.25, as: 1, ar: 0.9, chorus: 1, lpitch: 0.05, lrate: 6, level: 0.5 }),
};

const PROCESSOR = `
const TAU = Math.PI * 2, NV = 8, MAXU = 7;
const SPREAD7 = [-1, -0.62, -0.31, 0, 0.29, 0.6, 0.97];    // the supersaw's uneven fan of detunes
function blep(t, dt) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }
function wave(kind, ph, dt, pw) {
  if (kind === 0) return 2 * ph - 1 - blep(ph, dt);
  if (kind === 1) { let p2 = ph + 1 - pw; if (p2 >= 1) p2 -= 1; return (2 * ph - 1 - blep(ph, dt)) - (2 * p2 - 1 - blep(p2, dt)) + (1 - 2 * pw) * 0; }
  return 2 * Math.abs(2 * ph - 1) - 1;
}
class Env { constructor() { this.v = 0; this.st = 0; }
  on() { this.st = 1; } off() { this.st = 4; }
  tick(a, d, s, r, sr) {
    if (this.st === 1) { this.v += (1.3 - this.v) * (1 - Math.exp(-1 / (a * sr))); if (this.v >= 1) { this.v = 1; this.st = 2; } }
    else if (this.st === 2) { this.v += (s - this.v) * (1 - Math.exp(-1 / (d * sr * 0.3))); }
    else if (this.st === 4) { this.v *= Math.exp(-1 / (r * sr * 0.3)); if (this.v < 1e-5) { this.v = 0; this.st = 0; } }
    return this.v; } }
class VaPoly extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.p = Object.assign({}, o.processorOptions.params);
    this.q = []; this.t = 0; this.seed = 404;
    this.v = [];
    for (let i = 0; i < NV; i++) this.v.push({ on: false, gate: false, note: 60, cur: 60, vel: 0.8, age: 0, ph1: new Float64Array(MAXU), ph2: new Float64Array(MAXU), sub: 0, ae: new Env(), fe: new Env(), s: [0, 0, 0, 0], pt: 0, lph: i * 0.37 });
    for (const v of this.v) for (let k = 0; k < MAXU; k++) { v.ph1[k] = ((k * 0.6180339) % 1); v.ph2[k] = ((k * 0.4142) % 1); }
    this.dl = new Float32Array(4096); this.dw = 0; this.cph = 0;
    this.port.onmessage = (e) => { this.q.push(e.data); this.q.sort((a, b) => a.frame - b.frame); };
  }
  rnd() { let t = (this.seed = (this.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }
  noteOn(note, vel) {
    const p = this.p;
    let v;
    if (p.mono >= 0.5) { v = this.v[0]; if (!(v.on && v.ae.v > 0.01)) v.cur = note; }
    else { v = this.v.find((x) => x.on && x.note === note) || this.v.find((x) => !x.on); if (!v) { v = this.v[0]; for (const x of this.v) if (x.age > v.age) v = x; } v.cur = note; }
    const legato = p.mono >= 0.5 && v.gate;
    v.note = note; v.vel = 0.4 + 0.6 * vel / 127; v.on = true; v.gate = true; v.age = 0;
    if (!legato) { v.ae.on(); v.fe.on(); v.pt = 0; }
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, p = this.p, sr = sampleRate;
    const U = Math.max(1, Math.min(MAXU, Math.round(p.uni))), gk = p.glide > 0.001 ? 1 - Math.exp(-1 / (p.glide * sr)) : 1;
    const norm = 1 / Math.sqrt(U), res = p.res * 3.9, drv = 1 + 3 * p.drive;
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') this.noteOn(m.note, m.vel);
        else if (m.type === 'off') { for (const v of this.v) if (v.on && v.gate && v.note === m.note) { v.gate = false; v.ae.off(); v.fe.off(); } }
        else if (m.type === 'alloff') { for (const v of this.v) if (v.on) { v.gate = false; v.ae.off(); v.fe.off(); } }
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      let sum = 0;
      for (const v of this.v) {
        if (!v.on) continue;
        v.age++;
        const a = v.ae.tick(p.aa, p.ad, p.as, p.ar, sr); if (v.ae.st === 0) { v.on = false; v.s.fill(0); continue; }
        const fe = v.fe.tick(p.fa, p.fd, p.fs, p.fr, sr);
        v.cur += (v.note - v.cur) * gk;
        v.lph += p.lrate / sr; if (v.lph >= 1) v.lph -= 1;
        const lfo = Math.sin(TAU * v.lph);
        v.pt++;
        const pe = p.penv !== 0 ? p.penv * Math.exp(-v.pt / (p.pt * sr)) * (p.penv < 0 ? Math.min(1, v.pt / (0.004 * sr)) : 1) : 0;
        const base = v.cur + pe + lfo * p.lpitch;
        const f1 = 440 * Math.pow(2, (base - 69) / 12), f2 = f1 * Math.pow(2, p.oct2 + p.det / 1200);
        const pw = Math.max(0.05, Math.min(0.5, p.pw + lfo * p.lpw));
        let o = 0;
        for (let k = 0; k < U; k++) {
          const d = U === 1 ? 0 : (U === 7 ? SPREAD7[k] : (k / (U - 1)) * 2 - 1) * p.spread * 0.06;     // up to about ±100 cents
          const g = U === 7 && k === 3 ? 1.4 : 1;
          const dt1 = Math.min(0.45, f1 * (1 + d) / sr), dt2 = Math.min(0.45, f2 * (1 - d * 0.7) / sr);
          v.ph1[k] += dt1; if (v.ph1[k] >= 1) v.ph1[k] -= 1;
          v.ph2[k] += dt2; if (v.ph2[k] >= 1) v.ph2[k] -= 1;
          o += g * (wave(p.w1, v.ph1[k], dt1, pw) + p.mix2 * wave(p.w2, v.ph2[k], dt2, pw));
        }
        o *= norm * 0.6;
        if (p.sub > 0) { v.sub += f1 / (2 * sr); if (v.sub >= 1) v.sub -= 1; o += p.sub * (v.sub < 0.5 ? 0.6 : -0.6); }
        if (p.noise > 0) o += p.noise * this.rnd() * 0.5;
        // the ladder: four one-pole stages in a feedback loop, the input driven
        const fc = Math.min(sr * 0.42, p.cut * Math.pow(2, p.fenv * 6 * fe * (0.6 + 0.4 * v.vel) + p.key * (base - 60) / 12 + lfo * p.lcut));
        const g = 1 - Math.exp(-TAU * fc / sr), s = v.s;
        const x = Math.tanh((o - res * s[3]) * drv) / drv * 1.2;
        s[0] += g * (x - s[0]); s[1] += g * (s[0] - s[1]); s[2] += g * (s[1] - s[2]); s[3] += g * (s[2] - s[3]);
        sum += s[3] * (1 + res * 0.4) * a * v.vel;
      }
      // chorus: two modulated taps on a short line, one per side
      const ch = p.chorus;
      this.dl[this.dw & 4095] = sum; this.cph += 0.6 / sr; if (this.cph >= 1) this.cph -= 1;
      const tap = (off) => { const d = (0.007 + 0.003 * Math.sin(TAU * (this.cph + off))) * sr, r = this.dw - d, i0 = Math.floor(r), f = r - i0; return this.dl[i0 & 4095] * (1 - f) + this.dl[(i0 + 1) & 4095] * f; };
      const cl = ch > 0 ? tap(0) : 0, cr = ch > 0 ? tap(0.5) : 0;
      this.dw++;
      const lv = p.level * 0.7;
      L[i] = (sum * (1 - 0.4 * ch) + cl * ch * 0.8) * lv;
      if (R !== L) R[i] = (sum * (1 - 0.4 * ch) + cr * ch * 0.8) * lv;
    }
    return true;
  }
}
registerProcessor('${NAME}', VaPoly);
`;

export default {
  id: 'vapoly', name: 'VA Poly', family: 'Analog and virtual-analog polysynth', drums: false, micro: true, params: PARAMS, presets: PRESETS,
  blurb: 'Brass, strings, pads and stabs of the analog polys; the supersaw, trance pluck and hoover of the virtual analogs; a string machine. After SynthLand\'s VA Poly engine.',
  async init(ctx) {
    ctx.__muttWorklets = ctx.__muttWorklets || new Set();
    if (ctx.__muttWorklets.has(NAME)) return;
    const url = URL.createObjectURL(new Blob([PROCESSOR], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    ctx.__muttWorklets.add(NAME);
  },
  create(ctx, out, init = {}) {
    const params = { ...PRESETS.brass, ...init };
    const node = new AudioWorkletNode(ctx, NAME, { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { params } });
    node.connect(out);
    const fr = (t) => Math.max(0, Math.round((t ?? ctx.currentTime) * ctx.sampleRate));
    return {
      noteOn(note, vel, t) { node.port.postMessage({ type: 'on', note, vel, frame: fr(t) }); },
      noteOff(note, t) { node.port.postMessage({ type: 'off', note, frame: fr(t) }); },
      set(id, value, t) { node.port.postMessage({ type: 'set', id, value, frame: fr(t) }); },
      allOff(t) { node.port.postMessage({ type: 'alloff', frame: fr(t) }); },
      dispose() { try { node.port.postMessage({ type: 'alloff', frame: 0 }); node.disconnect(); } catch (e) { /* gone */ } },
    };
  },
};
