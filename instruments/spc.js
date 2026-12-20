// SPC: the 16-bit sound. One small sampler in the mould of a 1990s console's sound chip plays every part of the band.
//
// What it keeps of that chip (the Super NES's S-DSP):
//   - every instrument is ONE short sample: its attack, then a loop of whole periods held for as long as the note
//     lasts, pitched by playing it faster or slower; every drum is a one-shot
//   - the samples are stored in the chip's 4-bit codec (BRR: 16 samples in 9 bytes) at low rates, 8 to 32 kHz
//   - voices are mixed at 32 kHz, and a sample is read between its points with the chip's four-point Gaussian
//     interpolation, which is a low-pass that moves with the note: the "warm" sound of the machine
//   - a volume envelope per voice and nothing else: no filter, no velocity layers, no round robins
// What it does not keep: the chip's limit of eight voices at once (the arrangements were not written for it) and its
// 64 KB of memory (the bank is about 1.4 MB, most of it the percussion of 185 styles).
//
// The Gaussian table here is computed, not copied: a bell curve fitted to the chip's known weights (0.637 on the
// nearest point and 0.18 on each neighbour when a sample is read on the point), normalised at every phase.
//
// The bank (instruments/spc/bank.brr, bank.json) is built by tools/spc_render.cjs and tools/build_spc.py from the
// instruments this project already had: each sample is a recording of one of them playing one note.

const NAME = 'mutt-spc';
const HERE = new URL('spc/', import.meta.url);
const BANK = await (async () => { try { return await (await fetch(new URL('bank.json', HERE))).json(); } catch (_) { return null; } })();

const PARAMS = [
  { id: 'level', name: 'Level', min: 0, max: 2, def: 1, cc: 7 },
  { id: 'tune', name: 'Tune', min: -24, max: 24, def: 0, unit: 'st' },
  { id: 'decay', name: 'Decay', min: 0.1, max: 4, def: 1 },          // scales how long a struck or plucked note rings
];
const PRESETS = {};
if (BANK) {
  for (const [name, i] of Object.entries(BANK.instruments)) PRESETS[name] = { sample: name, ...i };
  for (const [name, k] of Object.entries(BANK.kits)) PRESETS[name] = { kit: name, title: k.title };
}

// ---- the bank: fetched once, decoded sample by sample as instruments ask
let brrP = null;
const pcmCache = new Map();
function fetchBrr() {
  if (!brrP) { brrP = fetch(new URL('bank.brr', HERE)).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)); brrP.catch(() => { brrP = null; }); }
  return brrP;
}
let BRR = null;
// the chip's decoder: a 4-bit number, a shift and one of four predictors per block of sixteen
function decode(off, blocks) {
  const out = new Int16Array(blocks * 16); let p1 = 0, p2 = 0, o = 0;
  for (let b = 0; b < blocks; b++) {
    const k = off + b * 9, h = BRR[k], sh = h >> 4, fl = (h >> 2) & 3;
    for (let i = 0; i < 16; i++) {
      const byte = BRR[k + 1 + (i >> 1)]; let nib = i & 1 ? byte & 15 : byte >> 4; if (nib >= 8) nib -= 16;
      let s = (nib << sh) >> 1; const q = p2 >> 1;
      if (fl === 1) { s += p1 >> 1; s += (-p1) >> 5; }
      else if (fl === 2) { s += p1; s -= q; s += q >> 4; s += (p1 * -3) >> 6; }
      else if (fl === 3) { s += p1; s -= q; s += (p1 * -13) >> 7; s += (q * 3) >> 4; }
      s = s > 32767 ? 32767 : s < -32768 ? -32768 : s; s = ((s * 2) << 16) >> 16;
      out[o++] = s; p2 = p1; p1 = s;
    }
  }
  return out;
}
function sample(name) {
  if (!pcmCache.has(name)) {
    const m = BANK.samples[name]; if (!m) return null;
    pcmCache.set(name, { pcm: decode(m[0], m[1]), loop: m[2] < 0 ? -1 : m[2] * 16, rate: m[3], root: m[4], gain: m[5] });
  }
  return pcmCache.get(name);
}

const PROCESSOR = `
const RATE = 32000, NV = 20;
// four weights for each of 256 positions between two sample points (see the note on the Gaussian table above)
const G = new Float32Array(256 * 4);
{ const g = (d) => Math.max(0, Math.exp(-1.255 * d * d) - Math.exp(-5.02));
  for (let f = 0; f < 256; f++) { const x = f / 256, w = [g(1 + x), g(x), g(1 - x), g(2 - x)], s = w[0] + w[1] + w[2] + w[3]; for (let k = 0; k < 4; k++) G[f * 4 + k] = w[k] / s / 32768; } }
const PAN = { chh: 0.18, phh: 0.18, ohh: 0.18, ride: -0.22, crash: 0.25, tomL: -0.28, tomM: 0, tomH: 0.28 };
const ALIAS = { 35: 36, 40: 38, 41: 45, 43: 45, 48: 47, 52: 49, 55: 49, 57: 49, 53: 51, 59: 51 };

class Spc extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const po = o.processorOptions; this.p = po.params; this.inst = po.inst || null; this.kit = po.kit || null;
    this.q = []; this.v = []; for (let i = 0; i < NV; i++) this.v.push({ on: false });
    this.ph = 1; this.pl = 0; this.pr = 0; this.cl = 0; this.cr = 0; this.age = 0; this.live = 0;
    this.port.onmessage = (e) => { const m = e.data; if (m.frame == null) m.frame = 0; let i = this.q.length; while (i > 0 && this.q[i - 1].frame > m.frame) i--; this.q.splice(i, 0, m); };
  }
  free() {
    // a free voice, else the quietest one that is already dying away, else the oldest
    let best = 0, score = Infinity;
    for (let i = 0; i < NV; i++) { const v = this.v[i]; if (!v.on) return v; const s = v.stage === 2 ? v.env : 10 + v.born; if (s < score) { score = s; best = i; } }
    return this.v[best];
  }
  start(s, step, gain, pan, o) {
    const v = this.free();
    v.on = true; v.s = s; v.pcm = s.pcm; v.len = s.pcm.length; v.loop = s.loop; v.pos = 0; v.step = v.base = step; v.born = this.age++; v.t = 0;
    v.gl = gain * Math.min(1, 1 - pan); v.gr = gain * Math.min(1, 1 + pan);
    v.aInc = o.a > 0.0005 ? 1 / (o.a * RATE) : 2; v.env = o.a > 0.0005 ? 0 : 1; v.stage = o.a > 0.0005 ? 0 : 1;
    v.k = o.tau > 0 ? Math.exp(-1 / (o.tau * RATE)) : 1; v.r = o.r; v.rDec = 0; v.note = o.note; v.cls = o.cls || '';
    v.vib = o.vib || 0; v.vibRate = o.vibRate || 5.5; v.vibDelay = o.vibDelay || 0.3;
    return v;
  }
  on(m) {
    const p = this.p, vel = Math.pow(Math.max(1, m.vel) / 127, 1.3);
    if (this.kit) {
      const n = Math.round(m.note), e = this.kit[n] || this.kit[ALIAS[n]]; if (!e) return;
      if (e.cls === 'chh' || e.cls === 'phh') for (const v of this.v) if (v.on && v.cls === 'ohh') { v.stage = 2; v.rDec = v.env / (0.012 * RATE); }   // a closed hat chokes the open one
      this.start(e.s, e.s.rate / RATE * Math.pow(2, (p.tune || 0) / 12), vel * e.s.gain * e.gain * p.level, PAN[e.cls] || 0, { a: 0, tau: 0, r: 0.03, note: n, cls: e.cls });
      return;
    }
    const s = this.inst; if (!s) return;
    const hz = 440 * Math.pow(2, (m.note + (p.tune || 0) - 69) / 12);
    if (p.mono) for (const v of this.v) if (v.on && v.stage !== 2) { v.stage = 2; v.rDec = v.env / (0.015 * RATE); }
    for (const v of this.v) if (v.on && v.note === m.note && v.stage !== 2) { v.stage = 2; v.rDec = v.env / (0.01 * RATE); }
    // a higher note of a struck or plucked instrument dies away sooner, as its string or bar would
    const tau = p.tau > 0 ? p.tau * (p.decay || 1) * Math.pow(s.root / hz, 0.5) : 0;
    this.start(s, hz / s.root * s.rate / RATE, vel * s.gain * p.level, 0, { a: p.a || 0, tau, r: p.r || 0.1, note: m.note, vib: p.vib, vibRate: p.vibRate, vibDelay: p.vibDelay });
  }
  off(m) { for (const v of this.v) if (v.on && v.note === m.note && v.stage !== 2) { v.stage = 2; v.rDec = Math.max(v.env, 0.001) / (Math.max(0.004, v.r) * RATE); } }
  tick() {
    let L = 0, R = 0, live = 0;
    for (let n = 0; n < NV; n++) {
      const v = this.v[n]; if (!v.on) continue;
      if (v.stage === 0) { v.env += v.aInc; if (v.env >= 1) { v.env = 1; v.stage = 1; } }
      else if (v.stage === 1) { if (v.k < 1 && v.loop >= 0 && v.pos >= v.loop) { v.env *= v.k; if (v.env < 0.0004) { v.on = false; continue; } } }
      else { v.env -= v.rDec; if (v.env <= 0) { v.on = false; continue; } }
      if (v.vib && (v.t & 15) === 0) { const t = v.t / RATE - v.vibDelay; v.step = t > 0 ? v.base * Math.pow(2, Math.min(1, t / 0.3) * v.vib * Math.sin(6.2832 * v.vibRate * t) / 1200) : v.base; }
      v.t++;
      const pcm = v.pcm, len = v.len, i = v.pos | 0, f = ((v.pos - i) * 256) | 0, g = f * 4;
      let s0, s1, s2, s3;
      if (i >= 1 && i + 2 < len) { s0 = pcm[i - 1]; s1 = pcm[i]; s2 = pcm[i + 1]; s3 = pcm[i + 2]; }
      else {
        // at the ends: silence before the start, the loop's own start after its end (or silence after a one-shot)
        const lp = v.loop, ll = len - lp;
        s0 = i >= 1 ? pcm[i - 1] : 0; s1 = pcm[i];
        s2 = i + 1 < len ? pcm[i + 1] : lp >= 0 ? pcm[lp + (i + 1 - len) % ll] : 0; s3 = i + 2 < len ? pcm[i + 2] : lp >= 0 ? pcm[lp + (i + 2 - len) % ll] : 0;
      }
      const x = (s0 * G[g] + s1 * G[g + 1] + s2 * G[g + 2] + s3 * G[g + 3]) * v.env;
      L += x * v.gl; R += x * v.gr; live++;
      v.pos += v.step;
      if (v.pos >= len) { if (v.loop >= 0) v.pos = v.loop + (v.pos - len) % (len - v.loop); else v.on = false; }
    }
    this.live = live;
    this.pl = this.cl; this.pr = this.cr; this.cl = L; this.cr = R;
  }
  process(_, outputs) {
    const out = outputs[0], Lo = out[0], Ro = out[1] || Lo, n = Lo.length, inc = RATE / sampleRate;
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') this.on(m);
        else if (m.type === 'off') this.off(m);
        else if (m.type === 'alloff') { for (const v of this.v) if (v.on) { v.stage = 2; v.rDec = Math.max(v.env, 0.001) / (0.02 * RATE); } }
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      if (!this.live && !this.cl && !this.cr && !this.pl && !this.pr && !this.v.some((v) => v.on)) { Lo[i] = 0; if (Ro !== Lo) Ro[i] = 0; continue; }
      this.ph += inc;
      while (this.ph >= 1) { this.tick(); this.ph -= 1; }
      // from the chip's 32 kHz to the rate the browser runs at: a straight line between its samples
      Lo[i] = this.pl + (this.cl - this.pl) * this.ph; if (Ro !== Lo) Ro[i] = this.pr + (this.cr - this.pr) * this.ph;
    }
    return true;
  }
}
registerProcessor('${NAME}', Spc);
`;

export default {
  id: 'spc', name: '16-bit', family: 'Console sampler', micro: true, perPreset: false, params: PARAMS, presets: PRESETS,
  blurb: 'Every part of the band through one sampler built like a 1990s console sound chip: one short looped sample per instrument, 4-bit samples at low rates, Gaussian interpolation, mixed at 32 kHz.',
  bank: BANK,
  async init(ctx) {
    if (!BANK) throw new Error('16-bit bank missing');
    if (!BRR) BRR = await fetchBrr();
    ctx.__muttWorklets = ctx.__muttWorklets || new Set();
    if (ctx.__muttWorklets.has(NAME)) return;
    const url = URL.createObjectURL(new Blob([PROCESSOR], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    ctx.__muttWorklets.add(NAME);
  },
  create(ctx, out, init = {}) {
    const params = { level: 1, tune: 0, decay: 1, ...init };
    const opts = { params };
    if (params.kit) {
      const kit = {};
      for (const [note, [s, gain, cls]] of Object.entries(BANK.kits[params.kit].voices)) { const smp = sample(s); if (smp) kit[note] = { s: smp, gain, cls }; }
      opts.kit = kit;
    } else opts.inst = sample(params.sample);
    const node = new AudioWorkletNode(ctx, NAME, { numberOfInputs: 0, outputChannelCount: [2], processorOptions: opts });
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
