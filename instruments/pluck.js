// Pluck: plucked and picked strings by waveguide (Karplus-Strong) synthesis, written for the genre matrix
// because the borrowed library had no string bass, electric guitar, banjo or harp. Same five-call contract
// as the MEGAjam instruments, sample-accurate and deterministic in an AudioWorklet.
//
// One string = a delay line as long as one period, fed back through a gentle low-pass. The pluck is a burst
// of seeded noise shaped by where the string is picked; letting go damps the string. A two-resonance "body"
// colours the acoustic presets; a drive stage and speaker filter turn it into overdriven or distorted guitar.

const NAME = 'mutt-pluck-1';
const PARAMS = [
  { id: 'bright', name: 'Brightness', min: 0, max: 1, def: 0.5, cc: 74 },
  { id: 'sustain', name: 'Sustain', min: 0.1, max: 12, def: 3, unit: 's', curve: 'exp' },
  { id: 'pick', name: 'Pick position', min: 0.04, max: 0.5, def: 0.18 },
  { id: 'release', name: 'Damping on release', min: 0.02, max: 2, def: 0.09, unit: 's', curve: 'exp' },
  { id: 'body', name: 'Body', min: 0, max: 1, def: 0 },
  { id: 'bodyF', name: 'Body tone', min: 80, max: 2500, def: 220, unit: 'Hz', curve: 'exp' },
  { id: 'thump', name: 'Attack thump', min: 0, max: 1, def: 0 },
  { id: 'oct', name: 'Octave string', min: 0, max: 1, def: 0 },
  { id: 'buzz', name: 'Bridge buzz', min: 0, max: 1, def: 0 },
  { id: 'vib', name: 'Vibrato', min: 0, max: 1, def: 0 },
  { id: 'drive', name: 'Drive', min: 0, max: 1, def: 0 },
  { id: 'cab', name: 'Speaker', min: 0, max: 1, def: 0 },
  { id: 'slide', name: 'Slide (a ringing string glides to the next note)', min: 0, max: 0.4, def: 0, unit: 's' },
  { id: 'swell', name: 'Volume swell', min: 0, max: 1.5, def: 0, unit: 's' },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.7, cc: 7 },
];
const P = (o) => ({ ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), ...o });
const PRESETS = {
  // basses
  ebass: P({ bright: 0.3, sustain: 5, pick: 0.2, release: 0.07, thump: 0.25, level: 0.9 }),
  pick: P({ bright: 0.55, sustain: 4.5, pick: 0.12, release: 0.06, thump: 0.15, drive: 0.12, cab: 0.5, level: 0.85 }),
  slap: P({ bright: 0.85, sustain: 3, pick: 0.07, release: 0.05, thump: 0.6, level: 0.8 }),
  upright: P({ bright: 0.2, sustain: 1.6, pick: 0.3, release: 0.12, body: 0.6, bodyF: 110, thump: 0.5, level: 0.95 }),
  // guitars
  clean: P({ bright: 0.6, sustain: 3.5, pick: 0.16, release: 0.1, body: 0.15, bodyF: 400, level: 0.7 }),
  jazz: P({ bright: 0.28, sustain: 2.6, pick: 0.3, release: 0.1, body: 0.3, bodyF: 260, level: 0.8 }),
  funk: P({ bright: 0.8, sustain: 1.2, pick: 0.1, release: 0.035, level: 0.7 }),
  mute: P({ bright: 0.3, sustain: 0.3, pick: 0.12, release: 0.03, level: 0.8 }),
  overdrive: P({ bright: 0.55, sustain: 5, pick: 0.14, release: 0.08, drive: 0.4, cab: 0.7, level: 0.6 }),
  dist: P({ bright: 0.6, sustain: 8, pick: 0.12, release: 0.06, drive: 0.85, cab: 0.9, level: 0.5 }),
  lead: P({ bright: 0.6, sustain: 10, pick: 0.15, release: 0.09, drive: 0.7, cab: 0.8, vib: 0.5, level: 0.5 }),
  nylon: P({ bright: 0.35, sustain: 2.4, pick: 0.25, release: 0.12, body: 0.5, bodyF: 200, level: 0.8 }),
  // others
  banjo: P({ bright: 0.9, sustain: 0.8, pick: 0.07, release: 0.06, body: 0.7, bodyF: 700, level: 0.7 }),
  harp: P({ bright: 0.5, sustain: 5, pick: 0.4, release: 1.2, body: 0.3, bodyF: 300, level: 0.75 }),
  harpsi: P({ bright: 0.95, sustain: 2.2, pick: 0.06, release: 0.04, oct: 0.6, body: 0.25, bodyF: 500, level: 0.6 }),
  koto: P({ bright: 0.7, sustain: 2.5, pick: 0.09, release: 0.5, body: 0.4, bodyF: 450, level: 0.7 }),
  oud: P({ bright: 0.45, sustain: 1.4, pick: 0.13, release: 0.15, body: 0.6, bodyF: 180, oct: 0.25, level: 0.8 }),
  sitar: P({ bright: 0.95, sustain: 7, pick: 0.06, release: 0.6, buzz: 0.8, body: 0.35, bodyF: 600, level: 0.6 }),
  // Asian plucked and struck strings
  shamisen: P({ bright: 0.95, sustain: 1.2, pick: 0.05, release: 0.12, body: 0.75, bodyF: 900, buzz: 0.55, thump: 0.3, level: 0.65 }),
  pipa: P({ bright: 0.85, sustain: 2, pick: 0.08, release: 0.3, body: 0.45, bodyF: 500, level: 0.7 }),
  yangqin: P({ bright: 0.8, sustain: 4, pick: 0.12, release: 1.5, body: 0.3, bodyF: 600, thump: 0.1, level: 0.65 }),
  santur: P({ bright: 0.9, sustain: 4.5, pick: 0.1, release: 1.8, body: 0.3, bodyF: 700, oct: 0.3, level: 0.6 }),
  guqin: P({ bright: 0.25, sustain: 4, pick: 0.2, release: 0.6, body: 0.55, bodyF: 160, vib: 0.3, level: 0.9 }),
  gayageum: P({ bright: 0.5, sustain: 2.5, pick: 0.18, release: 0.4, body: 0.5, bodyF: 300, vib: 1, level: 0.8 }),
  veena: P({ bright: 0.75, sustain: 4, pick: 0.08, release: 0.4, buzz: 0.35, body: 0.5, bodyF: 250, vib: 0.6, level: 0.7 }),
  tanpura: P({ bright: 0.8, sustain: 8, pick: 0.1, release: 2, buzz: 1, body: 0.4, bodyF: 200, level: 0.55 }),
  dantranh: P({ bright: 0.75, sustain: 3, pick: 0.1, release: 0.5, body: 0.35, bodyF: 500, vib: 0.8, level: 0.7 }),
  rawap: P({ bright: 0.9, sustain: 1.8, pick: 0.07, release: 0.2, body: 0.7, bodyF: 650, buzz: 0.3, thump: 0.2, oct: 0.3, level: 0.65 }),
  // clavinet: a tangent strikes a short, bright string near its end; yarn damps it the moment the key lifts
  clav: P({ bright: 1, sustain: 1.6, pick: 0.035, release: 0.012, body: 0, thump: 0.1, drive: 0.15, cab: 0.2, level: 0.7 }),
  clavwah: P({ bright: 0.85, sustain: 1.2, pick: 0.05, release: 0.012, body: 0.6, bodyF: 1100, thump: 0.1, drive: 0.3, cab: 0.4, level: 0.65 }),
  // more strings: mandolin, ukulele, twelve-string, the Cuban tres and Venezuelan cuatro, the Mande kora
  mandolin: P({ bright: 0.9, sustain: 1.1, pick: 0.09, release: 0.08, body: 0.6, bodyF: 420, oct: 0.12, level: 0.7 }),
  ukulele: P({ bright: 0.45, sustain: 1.2, pick: 0.22, release: 0.1, body: 0.6, bodyF: 380, level: 0.85 }),
  twelve: P({ bright: 0.75, sustain: 3, pick: 0.14, release: 0.12, body: 0.4, bodyF: 220, oct: 0.6, level: 0.65 }),
  tres: P({ bright: 0.85, sustain: 1.6, pick: 0.1, release: 0.1, body: 0.55, bodyF: 300, oct: 0.45, level: 0.7 }),
  cuatro: P({ bright: 0.6, sustain: 1.4, pick: 0.15, release: 0.1, body: 0.6, bodyF: 340, level: 0.8 }),
  kora: P({ bright: 0.65, sustain: 3.5, pick: 0.3, release: 0.8, body: 0.75, bodyF: 150, buzz: 0.12, level: 0.8 }),
  // slide strings: pedal steel (swells and glides), lap steel, the resonator guitar
  pedalsteel: P({ bright: 0.6, sustain: 9, pick: 0.2, release: 0.5, body: 0.1, bodyF: 500, vib: 0.25, slide: 0.15, swell: 0.22, drive: 0.05, cab: 0.4, level: 0.6 }),
  lapsteel: P({ bright: 0.7, sustain: 6, pick: 0.15, release: 0.3, body: 0.15, bodyF: 600, vib: 0.5, slide: 0.1, swell: 0.04, level: 0.6 }),
  dobro: P({ bright: 0.8, sustain: 3.5, pick: 0.12, release: 0.25, body: 0.8, bodyF: 750, vib: 0.4, slide: 0.08, level: 0.6 }),
  dombra: P({ bright: 0.6, sustain: 1.2, pick: 0.15, release: 0.12, body: 0.6, bodyF: 300, level: 0.8 }),
};

const PROCESSOR = `
const VOICES = 20, MAXLEN = 4096;
class Pluck extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.p = Object.assign({}, o.processorOptions.params);
    this.q = [];           // pending events, sorted by frame
    this.v = [];
    for (let i = 0; i < VOICES; i++) this.v.push({ on: false, buf: new Float32Array(MAXLEN), buf2: new Float32Array(MAXLEN), w: 0, D: 100, D2: 50, lp: 0, lp2: 0, g: 0.99, a: 0.3, note: -1, gate: false, amp: 0, age: 0, ph: 0, thump: 0, tph: 0, tf: 60 });
    this.b1 = [0, 0, 0, 0]; this.b2 = [0, 0, 0, 0];
    this.hp = 0; this.hpx = 0; this.c1 = 0; this.c2 = 0; this.pre = 0; this.prex = 0; this.dc = 0; this.dcx = 0;
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'set') { this.q.push(m); }
      else this.q.push(m);
      this.q.sort((a, b) => a.frame - b.frame);
    };
  }
  rnd(v) { let t = (v.seed = (v.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }
  start(note, vel) {
    const p = this.p;
    // slide: the last string still ringing glides to the new pitch instead of being plucked again (steel, dobro)
    if (p.slide > 0.005 && this.last && this.last.on && this.last.gate && Math.abs(note - this.last.note) <= 7) {
      const v = this.last, f = 440 * Math.pow(2, (note - 69) / 12), period = sampleRate / f;
      v.Dt = Math.max(4, Math.min(MAXLEN - 4, period - v.a / (1 - v.a))); v.note = note; v.f = f;
      v.g = Math.pow(10, -3 / (f * Math.max(0.08, p.sustain * Math.pow(220 / f, 0.4))));
      return;
    }
    let v = this.v.find((x) => x.on && x.note === note) || this.v.find((x) => !x.on);
    if (!v) { v = this.v[0]; for (const x of this.v) if (x.age > v.age) v = x; }
    const f = 440 * Math.pow(2, (note - 69) / 12), k = vel / 127;
    const bright = Math.min(1, p.bright * (0.55 + 0.6 * k));
    v.a = 0.04 + (1 - bright) * 0.5;                                  // loop low-pass
    const T60 = Math.max(0.08, p.sustain * Math.pow(220 / f, 0.4));
    v.g = Math.pow(10, -3 / (f * T60));
    v.gRel = Math.pow(10, -3 / (f * Math.max(0.02, p.release)));
    const period = sampleRate / f;
    v.D = Math.max(4, Math.min(MAXLEN - 4, period - v.a / (1 - v.a)));
    v.D2 = Math.max(4, v.D / 2);
    const L = Math.ceil(period), pk = Math.max(1, Math.round(p.pick * period));
    v.seed = 9173 + note * 131 + Math.round(vel) * 7;
    // the pluck: noise, darkened by a soft touch, comb-filtered by the pick position
    let s = 0; const ex = 0.25 + 0.7 * bright;
    const tmp = v.buf2;
    for (let i = 0; i < L; i++) { s += ex * (this.rnd(v) - s); tmp[i] = s; }
    v.buf.fill(0);
    let mean = 0;
    for (let i = 0; i < L; i++) { const x = tmp[i] - tmp[(i + L - pk) % L]; v.buf[i] = x; mean += x; }
    mean /= L; let pkv = 0;
    for (let i = 0; i < L; i++) { v.buf[i] -= mean; pkv = Math.max(pkv, Math.abs(v.buf[i])); }
    const amp = (0.25 + 0.75 * k * k) / (pkv || 1) * Math.min(2.6, Math.max(1, Math.pow(f / 196, 0.42)));   // a short string holds less energy here, so the high notes are lifted
    for (let i = 0; i < L; i++) v.buf[i] *= amp;
    v.buf2.fill(0);
    if (p.oct > 0) for (let i = 0; i < Math.ceil(v.D2) + 2; i++) v.buf2[i] = v.buf[(i * 2) % L] * p.oct * 0.6;
    v.w = L; v.w2 = Math.ceil(v.D2) + 2; v.lp = 0; v.lp2 = 0; v.on = true; v.note = note; v.gate = true; v.age = 0; v.ph = 0; v.f = f;
    v.thump = p.thump * (0.4 + 0.6 * k); v.tph = 0; v.tf = Math.min(160, f * 0.9);
    v.Dt = v.D; v.sw = p.swell > 0.005 ? 0 : 1; this.last = v;
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, p = this.p, sr = sampleRate;
    const vibRate = 2 * Math.PI * 5.3 / sr, slideK = p.slide > 0.005 ? 1 - Math.exp(-1 / (p.slide * sr * 0.35)) : 1, swK = p.swell > 0.005 ? 1 - Math.exp(-1 / (p.swell * sr * 0.4)) : 1;
    // body resonances and speaker filter coefficients
    const bf = (f, q) => { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q); const a0 = 1 + al; return [al / a0, -2 * Math.cos(w) / a0, (1 - al) / a0]; };
    const B1 = bf(p.bodyF, 3), B2 = bf(p.bodyF * 2.1, 4);
    const drive = p.drive, pre = 1 + 40 * drive * drive, norm = 1 / Math.tanh(Math.min(3, 0.6 * pre));
    const cabHz = 6500 - 3400 * p.cab, ck = 1 - Math.exp(-2 * Math.PI * cabHz / sr), hk = Math.exp(-2 * Math.PI * (70 + 80 * drive) / sr);
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') this.start(m.note, m.vel);
        else if (m.type === 'off') { for (const v of this.v) if (v.on && v.note === m.note) v.gate = false; }
        else if (m.type === 'alloff') { for (const v of this.v) v.gate = false; }
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      let sum = 0;
      for (const v of this.v) {
        if (!v.on) continue;
        v.age++;
        if (v.Dt !== undefined && v.Dt !== v.D) { v.D += (v.Dt - v.D) * slideK; v.D2 = Math.max(4, v.D / 2); if (Math.abs(v.Dt - v.D) < 1e-4) v.D = v.Dt; }
        let D = v.D;
        if (p.vib > 0 && v.age > sr * 0.18) { v.ph += vibRate; D *= 1 + 0.0035 * p.vib * Math.min(1, (v.age - sr * 0.18) / (sr * 0.3)) * Math.sin(v.ph); }
        const buf = v.buf, w = v.w & (MAXLEN - 1);
        const rp = v.w - D, i0 = Math.floor(rp), fr = rp - i0;
        const x0 = buf[i0 & (MAXLEN - 1)], x1 = buf[(i0 + 1) & (MAXLEN - 1)];
        let o = x0 + (x1 - x0) * fr;
        v.lp += (1 - v.a) * (o - v.lp);
        let fb = v.lp * (v.gate ? v.g : v.gRel);
        if (p.buzz > 0) { const z = Math.tanh(2.5 * fb) / 2.5; fb += p.buzz * 0.3 * (z - fb); }                  // the bridge clips the wave: brighter when loud, never louder
        buf[w] = fb; v.w++;
        if (p.oct > 0) {
          const b2 = v.buf2, w2 = v.w2 & (MAXLEN - 1), r2 = v.w2 - v.D2, j0 = Math.floor(r2), f2 = r2 - j0;
          const y = b2[j0 & (MAXLEN - 1)] + (b2[(j0 + 1) & (MAXLEN - 1)] - b2[j0 & (MAXLEN - 1)]) * f2;
          v.lp2 += (1 - v.a * 0.7) * (y - v.lp2); b2[w2] = v.lp2 * (v.gate ? v.g : v.gRel); v.w2++; o += y;
        }
        if (v.thump > 0.001) { v.tph += 2 * Math.PI * v.tf / sr; o += v.thump * 0.5 * Math.sin(v.tph); v.thump *= 0.9988; v.tf *= 0.99992; }
        if (v.sw < 1) { v.sw += (1 - v.sw) * swK; o *= v.sw * v.sw; }
        sum += o;
        if (v.age > sr * 0.05 && (v.age & 255) === 0) { let e = 0; for (let k2 = 0; k2 < 64; k2++) e += Math.abs(buf[(v.w - k2) & (MAXLEN - 1)]); if (e < 0.002 && v.thump < 0.002) v.on = false; }
      }
      // body
      if (p.body > 0) {
        const a = this.b1, b = this.b2;
        const y1 = B1[0] * sum - B1[0] * a[1] - B1[1] * a[2] - B1[2] * a[3]; a[1] = a[0]; a[0] = sum; a[3] = a[2]; a[2] = y1;
        const y2 = B2[0] * sum - B2[0] * b[1] - B2[1] * b[2] - B2[2] * b[3]; b[1] = b[0]; b[0] = sum; b[3] = b[2]; b[2] = y2;
        sum += p.body * (2.2 * y1 + 1.4 * y2);
      }
      // drive and speaker
      if (drive > 0.01) {
        const x = sum - this.prex + 0.985 * this.pre; this.prex = sum; this.pre = x;          // tighten the lows before clipping
        const mix = Math.min(1, drive * 2.5);
        let d = Math.tanh(Math.min(3, 0.6 * pre) * (sum * (1 - mix * 0.6) + x * mix * 0.6) * 1.6) * norm * 0.5;
        sum = d;
      }
      if (p.cab > 0.01) { this.c1 += ck * (sum - this.c1); this.c2 += ck * (this.c1 - this.c2); sum = sum + p.cab * (this.c2 - sum); }
      const hpv = sum - this.hpx + hk * this.hp; this.hpx = sum; this.hp = hpv;
      const y = hpv * p.level * 0.8;
      L[i] = y; if (R !== L) R[i] = y;
    }
    return true;
  }
}
registerProcessor('${NAME}', Pluck);
`;

export default {
  id: 'pluck', name: 'Pluck', family: 'Waveguide strings', blurb: 'String bass, electric and nylon guitar, banjo, harp, harpsichord, oud and sitar from one plucked-string model.',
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
    const params = { ...PRESETS.clean, ...init };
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
