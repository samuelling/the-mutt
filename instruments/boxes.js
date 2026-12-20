// Boxes: the analog drum machines of electro, house, techno, hip-hop and synth-pop, as their circuits work. Written
// for The Mutt after the Analog mode of SynthLand's drum engine (Matt Crump), a lite version: the same voice
// architectures, fewer controls, new code.
//   808 kick   a bridged-T resonator pinged by a short pulse; for its first milliseconds the pulse shifts its
//              pitch up (the attack), and a loud hit rides a little sharp (the sigh)
//   909 kick   a triangle oscillator swept down from above, rounded toward a sine, plus a click of noise
//   808 snare  two resonators (tune and twice it) and snappy noise through a high-pass
//   909 snare  two triangle oscillators (tune and 1.83 tune) with a small pitch drop, and low-passed noise
//   toms       a resonator with a pitch bend at the strike and a little noisy skin
//   rim, claves, cowbell, clap (noise through a band-pass, fired as a burst train then a tail), maracas
//   metal      six square oscillators at the 808's inharmonic ratios, shared: hats on a high band, the cymbal on
//              three bands with their own decays, the cowbell on two of them
// Machines are presets: 808, 909, 606, CR-78 style, plus kits voiced for trap, electro, house and techno.
// Same five-call contract as the other instruments; sample-accurate and deterministic in an AudioWorklet.

const NAME = 'mutt-boxes-1';
const PARAMS = [
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.8, cc: 7 },
  { id: 'drive', name: 'Drive', min: 0, max: 1, def: 0.1 },
];
const K = {
  // kick: model 0 = 808 bridged-T, 1 = 909 swept triangle
  bdModel: 0, bdTune: 52, bdDecay: 0.55, bdTone: 0.35, bdAttack: 0.5, bdSweep: 24, bdSweepT: 0.02, bdClick: 0.4, bdLevel: 1,
  // snare: model 0 = 808, 1 = 909
  sdModel: 0, sdTune: 185, sdDecay: 0.16, sdTone: 0.45, sdSnappy: 0.6, sdSnapDecay: 0.18, sdLevel: 0.8,
  tomTune: [95, 135, 185], tomDecay: 0.4, tomNoise: 0.15, tomLevel: 0.7,
  rimTune: 455, rimLevel: 0.55, clTune: 2500, clLevel: 0.5,
  cpTune: 1100, cpDecay: 0.2, cpBursts: 4, cpSpacing: 0.011, cpLevel: 0.75,
  maLevel: 0.4, cbTune: 540, cbLevel: 0.45,
  metal: 1, chDecay: 0.045, ohDecay: 0.36, cyDecay: 1.4, hhTone: 7100, hhLevel: 0.5, cyLevel: 0.45,
};
const kit = (o) => ({ ...PARAMS.reduce((a, p) => ({ ...a, [p.id]: p.def }), {}), ...K, ...o });
const PRESETS = {
  808: kit({}),
  909: kit({ bdModel: 1, bdTune: 50, bdDecay: 0.42, bdSweep: 30, bdSweepT: 0.028, bdClick: 0.55, sdModel: 1, sdTune: 220, sdDecay: 0.18, sdSnappy: 0.75, sdSnapDecay: 0.2,
    tomTune: [100, 145, 200], tomDecay: 0.32, cpDecay: 0.24, metal: 1.12, chDecay: 0.06, ohDecay: 0.42, hhTone: 8200, cyDecay: 1.8, drive: 0.2 }),
  // the 707 played samples, dry and short where the 909 booms: here the 909's circuits pulled tight to stand in for it
  707: kit({ bdModel: 1, bdTune: 58, bdDecay: 0.24, bdSweep: 18, bdSweepT: 0.018, bdClick: 0.5, sdModel: 1, sdTune: 245, sdDecay: 0.11, sdSnappy: 0.8, sdSnapDecay: 0.12,
    tomTune: [110, 160, 220], tomDecay: 0.22, cpDecay: 0.18, metal: 1.1, chDecay: 0.04, ohDecay: 0.26, hhTone: 9000, cyDecay: 1.0, drive: 0.05 }),
  606: kit({ bdTune: 62, bdDecay: 0.22, bdTone: 0.5, sdTune: 240, sdDecay: 0.09, sdSnappy: 0.85, sdSnapDecay: 0.1, tomTune: [130, 180, 240], tomDecay: 0.2, metal: 1.2,
    chDecay: 0.035, ohDecay: 0.22, hhTone: 8800, hhLevel: 0.42, cyDecay: 0.9 }),
  cr78: kit({ bdTune: 64, bdDecay: 0.24, bdTone: 0.25, bdAttack: 0.2, sdTune: 260, sdDecay: 0.08, sdSnappy: 0.35, sdSnapDecay: 0.08, sdLevel: 0.6, tomTune: [160, 220, 300], tomDecay: 0.18,
    tomNoise: 0, cpTune: 1500, cpDecay: 0.1, cpBursts: 2, metal: 1.4, chDecay: 0.03, ohDecay: 0.18, hhTone: 9500, hhLevel: 0.35, cyDecay: 0.7, cbTune: 600, drive: 0 }),
  trap: kit({ bdTune: 44, bdDecay: 2.4, bdTone: 0.3, bdAttack: 0.7, bdLevel: 1.1, sdTune: 200, sdSnappy: 0.7, cpDecay: 0.18, cpLevel: 0.9, chDecay: 0.03, hhTone: 8500, drive: 0.25 }),
  electro: kit({ bdTune: 48, bdDecay: 0.9, bdAttack: 0.6, sdTune: 210, sdDecay: 0.14, sdSnappy: 0.7, cpBursts: 5, cpDecay: 0.28, cpLevel: 0.85, metal: 1.05, chDecay: 0.04, drive: 0.15 }),
  house: kit({ bdModel: 1, bdTune: 52, bdDecay: 0.5, bdSweep: 26, bdClick: 0.45, sdModel: 1, sdTune: 215, sdSnappy: 0.7, cpDecay: 0.3, cpLevel: 0.9, metal: 1.12, chDecay: 0.05,
    ohDecay: 0.48, hhTone: 8000, drive: 0.15 }),
  techno: kit({ bdModel: 1, bdTune: 47, bdDecay: 0.62, bdSweep: 34, bdSweepT: 0.034, bdClick: 0.7, bdLevel: 1.1, sdModel: 1, sdTune: 200, sdDecay: 0.2, sdSnappy: 0.8, metal: 1.18,
    chDecay: 0.055, ohDecay: 0.34, hhTone: 9000, cyDecay: 2.2, drive: 0.45 }),
};
// The mix of each machine, set by measurement (tools/drumvet.py: every voice against the snare, weighed as the ear
// does). The 808 family was rebalanced after its snare was mended (see the strike in the processor): with a real
// snare to measure against, the snare comes up 5 to 10 dB and the rimshot and clap come down. The 909 family's
// rimshot, clap, toms and cymbals sat 6 to 12 dB over.
const TRIM = {
  808: { sdLevel: 1.71, rimLevel: 0.36, cpLevel: 0.59, hhLevel: 1.33, cyLevel: 0.84, tomLevel: 1.3 },
  606: { sdLevel: 1.76, rimLevel: 0.35, cpLevel: 0.59, hhLevel: 2.17, cyLevel: 0.87, tomLevel: 1.5 },
  cr78: { sdLevel: 3.17, rimLevel: 0.31, cpLevel: 0.58, hhLevel: 2.61, cyLevel: 0.81, tomLevel: 1.25 },
  electro: { sdLevel: 1.78, rimLevel: 0.41, cpLevel: 0.52, hhLevel: 1.46, cyLevel: 0.9, tomLevel: 1.46 },
  trap: { sdLevel: 1.71, rimLevel: 0.36, cpLevel: 0.59, hhLevel: 1.68, cyLevel: 0.75, tomLevel: 1.3 },
  909: { rimLevel: 0.4, clLevel: 0.5, cpLevel: 0.5, cyLevel: 0.5, tomLevel: 0.45 }, house: { rimLevel: 0.4, clLevel: 0.5, cpLevel: 0.4, cyLevel: 0.5, tomLevel: 0.4 },
  techno: { rimLevel: 0.4, clLevel: 0.5, cpLevel: 0.5, cyLevel: 0.45, tomLevel: 0.5 }, 707: { rimLevel: 0.4, clLevel: 0.5, cpLevel: 0.5, cyLevel: 0.5, tomLevel: 0.45 },
};
for (const k in TRIM) if (PRESETS[k]) for (const id in TRIM[k]) PRESETS[k][id] = +(PRESETS[k][id] * TRIM[k][id]).toFixed(3);

const PROCESSOR = `
const TAU = Math.PI * 2, LN1000 = 6.907755;
const t60 = (s) => Math.exp(-LN1000 / Math.max(1, s * sampleRate));
const tau = (s) => Math.exp(-1 / Math.max(1, s * sampleRate));
// what to multiply a pulse of this length by so that a resonator at f rings at the pulse's own height
const strike = (f, len) => { const w = TAU * f / sampleRate, n = Math.max(1, Math.floor(len * sampleRate)); return w / Math.max(0.05, 1 - Math.cos(Math.min(Math.PI, n * w))); };
// a two-pole resonator (the bridged-T's ring): struck by an input pulse, rings at f with a T60 decay
class Res { constructor() { this.y1 = 0; this.y2 = 0; this.a1 = 0; this.a2 = 0; this.g = 1; }
  set(f, dec) { const r = Math.exp(-LN1000 / (Math.max(0.005, dec) * sampleRate)), w = TAU * Math.min(f, sampleRate * 0.45) / sampleRate; this.a1 = 2 * r * Math.cos(w); this.a2 = -r * r; this.g = Math.sin(w); }
  tick(x) { const y = this.a1 * this.y1 + this.a2 * this.y2 + x * this.g; this.y2 = this.y1; this.y1 = y; return y; }
  reset() { this.y1 = this.y2 = 0; } }
// state-variable filter, trapezoidal (stable at any setting): tick returns the band-pass, .h is the high-pass
class Svf { constructor() { this.c1 = 0; this.c2 = 0; this.set(1000, 1); }
  set(f, q) { const g = Math.tan(Math.PI * Math.min(f, sampleRate * 0.45) / sampleRate); this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2; }
  tick(x) { const v3 = x - this.c2, v1 = this.a1 * this.c1 + this.a2 * v3, v2 = this.c2 + this.a2 * this.c1 + this.a3 * v3;
    this.c1 = 2 * v1 - this.c1; this.c2 = 2 * v2 - this.c2; this.b = v1; this.h = x - this.k * v1 - v2; return v1; }
  reset() { this.c1 = this.c2 = 0; } }
const tri = (p) => 4 * Math.abs(p - Math.floor(p + 0.5)) - 1;
const triSine = (x) => Math.sin(x * Math.PI / 2);      // the 909's shaper rounds its triangle toward a sine

class Boxes extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.p = Object.assign({}, o.processorOptions.params);
    this.q = []; this.seed = 9091; this.mph = new Float64Array(6); this.mf = [205.3, 304.4, 369.6, 522.7, 540, 800];
    const R = () => new Res(), S = () => new Svf();
    this.v = {
      bd: { on: false, r: R(), t: 0, lp: 0, ph: 0, env: 0, click: 0, n: 0 },
      sd: { on: false, ra: R(), rb: R(), t: 0, ne: 0, hp: S(), lp: 0, p1: 0, p2: 0, e1: 0, e2: 0 },
      tm: [0, 1, 2].map(() => ({ on: false, r: R(), t: 0, ne: 0, bend: 0, f: 100, lp: 0 })),
      rs: { on: false, ra: R(), rb: R(), t: 0 }, cl: { on: false, r: R(), t: 0 },
      cp: { on: false, bp: S(), t: 0, env: 0 }, ma: { on: false, hp: S(), env: 0, t: 0 },
      cb: { on: false, bp: S(), eF: 0, eS: 0, t: 0 },
      ch: { on: false, bp: S(), hp: S(), env: 0, k: 0.99 }, oh: { on: false, bp: S(), hp: S(), env: 0, k: 0.99 },
      cy: { on: false, b1: S(), b2: S(), hp: S(), e: [0, 0, 0], k: [0.99, 0.99, 0.99] },
    };
    this.dc = 0; this.dcx = 0;
    this.port.onmessage = (e) => { this.q.push(e.data); this.q.sort((a, b) => a.frame - b.frame); };
  }
  rnd() { let t = (this.seed = (this.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }
  hit(note, vel) {
    const p = this.p, a = 0.3 + 0.7 * Math.pow(vel / 127, 1.4), v = this.v;      // accent: louder hits drive the shapers harder
    const V = { 35: 'bd', 36: 'bd', 37: 'rs', 38: 'sd', 40: 'sd', 39: 'cp', 41: 'tm0', 43: 'tm0', 45: 'tm0', 47: 'tm1', 48: 'tm1', 50: 'tm2', 42: 'ch', 44: 'ch', 46: 'oh',
      49: 'cy', 52: 'cy', 55: 'cy', 57: 'cy', 51: 'cy', 59: 'cy', 53: 'cb', 56: 'cb', 75: 'cl', 76: 'cl', 70: 'ma', 82: 'ma', 54: 'ma' }[Math.round(note)];
    if (!V) return;
    if (V === 'bd') { const x = v.bd; x.on = true; x.t = 0; x.a = a; x.ph = 0; x.env = 1; x.click = p.bdClick * a; x.r.set(p.bdTune * (1 + 0.35 * p.bdAttack), p.bdDecay); }
    else if (V === 'sd') { const x = v.sd; x.on = true; x.t = 0; x.a = a; x.ne = 1; x.e1 = x.e2 = 1; x.p1 = x.p2 = 0; x.ra.set(p.sdTune, p.sdDecay); x.rb.set(2 * p.sdTune, p.sdDecay * 0.6); x.hp.set(p.sdModel ? 2000 : 1500, 0.7);
      x.ga = strike(p.sdTune, 0.0008); x.gb = strike(2 * p.sdTune, 0.0008); }
    else if (V[0] === 't' && V[1] === 'm') { const x = v.tm[+V[2]]; x.on = true; x.t = 0; x.a = a; x.ne = 1; x.bend = 0.15; x.f = p.tomTune[+V[2]]; x.r.set(x.f * 1.15, p.tomDecay); x.g = strike(x.f * 1.15, 0.001); }
    else if (V === 'rs') { const x = v.rs; x.on = true; x.t = 0; x.a = a; x.ra.set(p.rimTune, 0.04); x.rb.set(p.rimTune * 3.664, 0.03); }
    else if (V === 'cl') { const x = v.cl; x.on = true; x.t = 0; x.a = a; x.r.set(p.clTune, 0.12); }
    else if (V === 'cp') { const x = v.cp; x.on = true; x.t = 0; x.a = a; x.bp.set(p.cpTune, 1.8); }
    else if (V === 'ma') { const x = v.ma; x.on = true; x.t = 0; x.a = a; x.env = 1; x.hp.set(5000, 0.8); }
    else if (V === 'cb') { const x = v.cb; x.on = true; x.t = 0; x.a = a; x.eF = x.eS = 1; x.bp.set(2640 * p.cbTune / 540, 1.4); }
    else if (V === 'ch' || V === 'oh') {
      const x = v[V]; x.on = true; x.a = a; x.env = 1; x.bp.set(p.hhTone, 1.2); x.hp.set(p.hhTone * 0.9, 0.7);
      x.k = t60(V === 'ch' ? (note === 44 ? 0.03 : p.chDecay) : p.ohDecay);
      if (V === 'ch' && v.oh.on) v.oh.k = t60(0.025);                         // a closed hat chokes the open one
    } else { const x = v.cy; x.on = true; x.a = a; x.e = [1, 1, 1]; const d = note === 51 || note === 59 ? 0.6 : 1; x.k = [t60(p.cyDecay * 0.12 * d), t60(p.cyDecay * 0.45 * d), t60(p.cyDecay * d)]; x.b1.set(3440, 1.2); x.b2.set(7100, 1.2); x.hp.set(6000, 0.7); }
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, p = this.p, sr = sampleRate, v = this.v;
    const kAtt = tau(0.006), kBend = tau(0.01), kNsd = t60(p.sdSnapDecay), kCbF = t60(0.03), kCbS = t60(0.35), kMa = t60(0.06), kTomN = t60(p.tomDecay * 0.4);
    const kEnv909 = t60(p.bdDecay), kSweep = tau(p.bdSweepT), kClick = tau(0.004), sd1 = t60(p.sdDecay), sd2 = t60(p.sdDecay * 0.7), sdPe = tau(0.015);
    const drv = 1 + 5 * p.drive, drvN = 1 / Math.tanh(drv);
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') this.hit(m.note, m.vel);
        else if (m.type === 'alloff') { for (const k of ['bd', 'sd', 'rs', 'cl', 'cp', 'ma', 'cb', 'ch', 'oh', 'cy']) v[k].on = false; for (const t of v.tm) t.on = false; }
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      let s = 0;
      // ---- metal bank: six squares, shared
      const metalOn = v.ch.on || v.oh.on || v.cy.on || v.cb.on;
      let metal = 0, bell = 0;
      if (metalOn) for (let k = 0; k < 6; k++) { this.mph[k] += this.mf[k] * p.metal / sr; if (this.mph[k] >= 1) this.mph[k] -= 1; const sq = this.mph[k] < 0.5 ? 1 : -1; metal += sq; if (k >= 4) bell += sq; }
      // ---- kick
      const bd = v.bd;
      if (bd.on) {
        let y;
        if (p.bdModel < 0.5) {
          const pulse = bd.t < sr * 0.001 ? bd.a * 3 * (1 - bd.t / (sr * 0.001)) : 0;
          if (bd.t === Math.floor(sr * 0.006)) bd.r.set(p.bdTune, p.bdDecay);      // the attack shift ends
          y = bd.r.tick(pulse);
          y = Math.tanh(y * (1.5 + 2 * bd.a)) / Math.tanh(1.5 + 2 * bd.a);
          bd.lp += (0.05 + 0.6 * p.bdTone) * (y - bd.lp); y = bd.lp * 1.3;
        } else {
          const f = p.bdTune * Math.pow(2, (p.bdSweep / 12) * Math.exp(-bd.t / (p.bdSweepT * sr)));
          bd.ph += f / sr; if (bd.ph >= 1) bd.ph -= 1;
          bd.env *= kEnv909;
          y = triSine(tri(bd.ph)) * bd.env * (0.6 + 0.4 * bd.a);
          if (bd.click > 0.0005) { y += bd.click * (bd.t < sr * 0.0003 ? 1 : 0.6 * this.rnd()); bd.click *= kClick; }
        }
        s += y * p.bdLevel; if (++bd.t > sr * (p.bdDecay * 2.5 + 0.05)) bd.on = false;
      }
      // ---- snare
      const sd = v.sd;
      if (sd.on) {
        let tone;
        if (p.sdModel < 0.5) {
          // The strike is scaled so each resonator rings at the hit's own level. Unscaled, the 0.8 ms pulse drove the
          // shell about thirty times too hard: the output limiter squared it off into a 185 Hz thump and the snappy
          // noise sat 35 dB underneath, so the "snare" had no snare in it.
          const pulse = sd.t < sr * 0.0008 ? sd.a : 0;
          tone = (Math.cos(p.sdTone * Math.PI / 2) * sd.ra.tick(pulse * sd.ga) + Math.sin(p.sdTone * Math.PI / 2) * sd.rb.tick(pulse * sd.gb)) * 0.8;
        } else {
          const pe = 1 + 0.25 * Math.exp(-sd.t / (0.015 * sr));
          sd.p1 += p.sdTune * pe / sr; sd.p2 += p.sdTune * 1.833 * pe / sr; sd.p1 %= 1; sd.p2 %= 1; sd.e1 *= sd1; sd.e2 *= sd2;
          tone = (triSine(tri(sd.p1)) * sd.e1 + 0.6 * triSine(tri(sd.p2)) * sd.e2) * (0.5 + 0.5 * sd.a);
        }
        sd.ne *= kNsd;
        let nz = this.rnd(); if (p.sdModel >= 0.5) { sd.lp += 0.6 * (nz - sd.lp); nz = sd.lp; }
        sd.hp.tick(nz);
        s += (tone * 0.7 + sd.hp.h * sd.ne * p.sdSnappy * sd.a * 0.9) * p.sdLevel;
        if (++sd.t > sr * Math.max(p.sdDecay, p.sdSnapDecay) * 2.5) sd.on = false;
      }
      // ---- toms
      for (const tm of v.tm) {
        if (!tm.on) continue;
        const pulse = tm.t < sr * 0.001 ? tm.a * 4.5 * tm.g : 0;      // scaled as the snare's strike is (it was about twice this hot)
        if (tm.bend > 0.002) { tm.bend *= kBend; if ((tm.t & 31) === 0) { const y1 = tm.r.y1, y2 = tm.r.y2; tm.r.set(tm.f * (1 + tm.bend), p.tomDecay); tm.r.y1 = y1; tm.r.y2 = y2; } }
        tm.ne *= kTomN; tm.lp += 0.2 * (this.rnd() - tm.lp);
        s += (tm.r.tick(pulse) * 0.22 + tm.lp * tm.ne * p.tomNoise * tm.a) * p.tomLevel;
        if (++tm.t > sr * (p.tomDecay * 2.5 + 0.05)) tm.on = false;
      }
      // ---- rim, claves
      if (v.rs.on) { const x = v.rs, pulse = x.t < sr * 0.0003 ? x.a * 4 : 0; s += Math.tanh(2 * (x.ra.tick(pulse) + 0.7 * x.rb.tick(pulse))) * p.rimLevel; if (++x.t > sr * 0.15) x.on = false; }
      if (v.cl.on) { const x = v.cl, pulse = x.t < sr * 0.0002 ? x.a * 4 : 0; s += x.r.tick(pulse) * p.clLevel; if (++x.t > sr * 0.35) x.on = false; }
      // ---- clap: a burst train, then the tail
      if (v.cp.on) {
        const x = v.cp, sp = p.cpSpacing * sr, nb = Math.round(p.cpBursts), k = x.t / sp;
        let e;
        if (k < nb) { const ph = (x.t % sp) / sp; e = Math.exp(-ph * 5) * (k < nb - 1 ? 0.8 : 1); }
        else e = Math.exp(-(x.t - nb * sp) / (p.cpDecay * sr / LN1000 * 2.3));
        s += x.bp.tick(this.rnd()) * e * x.a * 2.2 * p.cpLevel;
        if (++x.t > sr * (p.cpDecay * 1.5 + 0.1)) x.on = false;
      }
      // ---- maracas
      if (v.ma.on) { const x = v.ma; x.env *= kMa; x.hp.tick(this.rnd()); s += x.hp.h * x.env * x.a * p.maLevel; if (++x.t > sr * 0.3) x.on = false; }
      // ---- cowbell: two squares through a band-pass, a fast and a slow decay
      if (v.cb.on) { const x = v.cb; x.eF *= kCbF; x.eS *= kCbS; s += x.bp.tick(bell * 0.5) * (0.6 * x.eF + 0.4 * x.eS) * x.a * 2 * p.cbLevel; if (++x.t > sr * 1.2) x.on = false; }
      // ---- hats
      for (const key of ['ch', 'oh']) {
        const x = v[key]; if (!x.on) continue;
        x.env *= x.k; x.bp.tick(metal / 6); x.hp.tick(x.bp.b);
        s += x.hp.h * x.env * x.a * 4.5 * p.hhLevel;
        if (x.env < 0.0003) x.on = false;
      }
      // ---- cymbal: three bands, three decays
      if (v.cy.on) {
        const x = v.cy; for (let k = 0; k < 3; k++) x.e[k] *= x.k[k];
        const lo = x.b1.tick(metal / 6), hi = x.b2.tick(metal / 6); x.hp.tick(hi);
        s += (lo * x.e[0] * 0.5 + x.hp.h * (0.5 * x.e[1] + 0.7 * x.e[2])) * x.a * 3.5 * p.cyLevel;
        if (x.e[2] < 0.0003) x.on = false;
      }
      // ---- out: DC block, drive, soft limit
      const y0 = s - this.dcx + 0.9993 * this.dc; this.dcx = s; this.dc = y0;
      let y = Math.tanh(drv * y0 * 0.6) * drvN;
      y *= p.level;
      L[i] = y; if (R !== L) R[i] = y;
    }
    return true;
  }
}
registerProcessor('${NAME}', Boxes);
`;

export default {
  id: 'boxes', name: 'Boxes', family: 'Analog drum machines', drums: true, params: PARAMS, presets: PRESETS,
  blurb: 'The analog drum machines as circuits: 808, 909, 606 and CR-78 voicings, a 707-style kit, and kits for trap, electro, house and techno. After SynthLand\'s drum engine.',
  async init(ctx) {
    ctx.__muttWorklets = ctx.__muttWorklets || new Set();
    if (ctx.__muttWorklets.has(NAME)) return;
    const url = URL.createObjectURL(new Blob([PROCESSOR], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    ctx.__muttWorklets.add(NAME);
  },
  create(ctx, out, init = {}) {
    const params = { ...PRESETS[808], ...init };
    const node = new AudioWorkletNode(ctx, NAME, { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { params } });
    node.connect(out);
    const fr = (t) => Math.max(0, Math.round((t ?? ctx.currentTime) * ctx.sampleRate));
    return {
      noteOn(note, vel, t) { node.port.postMessage({ type: 'on', note, vel, frame: fr(t) }); },
      noteOff() {},
      set(id, value, t) { node.port.postMessage({ type: 'set', id, value, frame: fr(t) }); },
      allOff(t) { node.port.postMessage({ type: 'alloff', frame: fr(t) }); },
      dispose() { try { node.port.postMessage({ type: 'alloff', frame: 0 }); node.disconnect(); } catch (e) { /* gone */ } },
    };
  },
};
