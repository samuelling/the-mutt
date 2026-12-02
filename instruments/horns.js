// Horns: brass by additive synthesis on Risset's analysis of the trumpet (1960s, Bell Labs). What makes a sound
// brassy is not its spectrum but how the spectrum moves with loudness: the lips close harder at higher pressure,
// the wave steepens, and the upper partials grow faster than the fundamental. So here every partial's amplitude is
// the note's loudness raised to a power that rises with the partial's number: soft notes are nearly sine-like
// and dark, loud ones bright and brassy, and every crescendo is a change of colour. On top of that:
//   the attack: higher partials arrive later; a short overshoot and a scoop up from flat (the lips finding the slot)
//   the bell: a fixed resonance and a roll-off, shaped as weights on the partials (and the mutes as extra shapes:
//             the harmon's narrow nasal peak with the lows cut, the cup's dull low-pass)
//   the player: breath noise in the attack, a late, small vibrato, a slow wander of pitch
//   a section: a second, slightly detuned player per note, so stacked chords beat like a horn line
// Notes may be fractional (micro). Same five-call contract as the other instruments, deterministic in an AudioWorklet.

const NAME = 'mutt-horns-1';
const PARAMS = [
  { id: 'gamma', name: 'Brassiness (how fast the upper partials grow with loudness)', min: 0, max: 2, def: 0.9 },
  { id: 'fc', name: 'Bell roll-off', min: 200, max: 6000, def: 2600, unit: 'Hz', curve: 'exp' },
  { id: 'roll', name: 'Roll-off steepness', min: 0.5, max: 4, def: 1.6 },
  { id: 'pf', name: 'Bell resonance', min: 150, max: 4000, def: 1200, unit: 'Hz', curve: 'exp' },
  { id: 'pk', name: 'Resonance height', min: 0, max: 4, def: 1 },
  { id: 'pw', name: 'Resonance width (octaves)', min: 0.15, max: 2, def: 0.8 },
  { id: 'cut', name: 'Low cut (mute)', min: 0, max: 1500, def: 0, unit: 'Hz' },
  { id: 'attack', name: 'Attack', min: 0.005, max: 0.4, def: 0.03, unit: 's', curve: 'exp' },
  { id: 'lag', name: 'Upper partials arrive later', min: 0, max: 0.01, def: 0.0015, unit: 's' },
  { id: 'over', name: 'Attack overshoot', min: 0, max: 0.6, def: 0.2 },
  { id: 'release', name: 'Release', min: 0.02, max: 1, def: 0.09, unit: 's', curve: 'exp' },
  { id: 'scoop', name: 'Scoop into the note', min: 0, max: 150, def: 40, unit: 'cents' },
  { id: 'breath', name: 'Breath noise', min: 0, max: 1, def: 0.15 },
  { id: 'vib', name: 'Vibrato', min: 0, max: 40, def: 8, unit: 'cents' },
  { id: 'vibRate', name: 'Vibrato speed', min: 3, max: 8, def: 5.5, unit: 'Hz' },
  { id: 'drift', name: 'Pitch wander', min: 0, max: 15, def: 3, unit: 'cents' },
  { id: 'ens', name: 'Second player (section)', min: 0, max: 1, def: 0 },
  { id: 'mono', name: 'One voice, joined notes slur', min: 0, max: 1, def: 0, step: 1 },
  { id: 'glide', name: 'Slur time', min: 0, max: 0.2, def: 0.03, unit: 's' },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.7, cc: 7 },
];
const P = (o) => ({ ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), ...o });
const PRESETS = {
  trumpet: P({}),
  trumpetlead: P({ mono: 1, vib: 14, scoop: 55, over: 0.25 }),
  cornet: P({ gamma: 0.75, fc: 2000, pf: 1000, pk: 0.8, attack: 0.035, vib: 10 }),
  flugelhorn: P({ gamma: 0.55, fc: 1300, roll: 2, pf: 800, pk: 0.6, attack: 0.05, over: 0.08, breath: 0.25, vib: 10, mono: 1 }),
  trombone: P({ gamma: 0.85, fc: 1500, pf: 600, pk: 1, attack: 0.045, lag: 0.002, over: 0.15, scoop: 30, glide: 0.06 }),
  frenchhorn: P({ gamma: 0.6, fc: 900, roll: 2.2, pf: 450, pk: 0.8, attack: 0.08, lag: 0.003, over: 0.05, breath: 0.1, vib: 3, release: 0.18 }),
  tuba: P({ gamma: 0.7, fc: 700, roll: 1.8, pf: 250, pk: 1, attack: 0.06, lag: 0.003, over: 0.1, scoop: 20, vib: 2, mono: 1 }),
  harmon: P({ gamma: 1.1, fc: 4000, roll: 2.5, pf: 1800, pk: 4, pw: 0.35, cut: 900, breath: 0.2, vib: 6, mono: 1, level: 0.8 }),
  cup: P({ gamma: 0.8, fc: 1400, roll: 2.8, pf: 1000, pk: 1.5, pw: 0.5, cut: 250, breath: 0.12 }),
  section: P({ ens: 0.8, vib: 5, scoop: 30, over: 0.25 }),
  bonesection: P({ gamma: 0.85, fc: 1500, pf: 600, pk: 1, attack: 0.045, lag: 0.002, over: 0.15, scoop: 25, ens: 0.8 }),
};

const PROCESSOR = `
const NV = 10, NH = 28, TAB = 4096, TAU = Math.PI * 2;
const SIN = new Float32Array(TAB + 1); for (let i = 0; i <= TAB; i++) SIN[i] = Math.sin(TAU * i / TAB);
const sn = (ph) => { const x = ph * TAB, i = x | 0, f = x - i; return SIN[i] + (SIN[i + 1] - SIN[i]) * f; };
class Horns extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.p = Object.assign({}, o.processorOptions.params);
    this.q = [];
    this.v = [];
    for (let i = 0; i < NV; i++) this.v.push({ on: false, gate: false, note: 60, cur: 60, vel: 0.8, e: 0, ph: new Float64Array(NH), ph2: new Float64Array(NH), ek: new Float64Array(NH), am: new Float64Array(NH), da: new Float64Array(NH), nk: 0, norm: 0, age: 0, held: 0, sc: 0, seed: 31 + i * 977, lph: (i * 0.7) % 1, dr: 0, drT: 0, nb: 0, nl: 0 });
    this.port.onmessage = (e) => { this.q.push(e.data); this.q.sort((a, b) => a.frame - b.frame); };
  }
  rnd(v) { let t = (v.seed = (v.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }
  noteOn(note, vel) {
    const p = this.p;
    let v, joined = false;
    if (p.mono >= 0.5) { v = this.v[0]; joined = v.on && v.gate && v.e > 0.05; }
    else { v = this.v.find((x) => x.on && x.note === note) || this.v.find((x) => !x.on); if (!v) { v = this.v[0]; for (const x of this.v) if (x.age > v.age) v = x; } }
    const r = Math.abs(this.rnd(v));
    v.vel = 0.25 + 0.75 * Math.pow(vel / 127, 1.2);
    if (!joined) { v.cur = note; v.e = 0; v.ek.fill(0); v.am.fill(0); v.da.fill(0); v.age = 0; v.sc = -p.scoop * (0.4 + 0.6 * r); for (let k = 0; k < NH; k++) { v.ph[k] = 0; v.ph2[k] = (k * 0.37) % 1; } }
    else v.sc = -p.scoop * 0.2 * r;
    v.note = note; v.on = true; v.gate = true; v.held = 0;
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, p = this.p, sr = sampleRate;
    const aK = 1 - Math.exp(-1 / (p.attack * sr * 0.35)), rK = Math.exp(-1 / (p.release * sr * 0.3)), sK = Math.exp(-1 / (0.035 * sr));
    const CK = this.ck || (this.ck = new Float64Array(NH)); for (let k = 1; k <= NH; k++) CK[k - 1] = 1 - Math.exp(-16 / (sr * (0.001 + p.lag * k)));
    const gK = p.glide > 0.001 ? 1 - Math.exp(-1 / (p.glide * sr * 0.4)) : 1, vR = p.vibRate / sr, vD = 0.25 * sr;
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') this.noteOn(m.note, m.vel);
        else if (m.type === 'off') { for (const v of this.v) if (v.on && v.gate && v.note === m.note) v.gate = false; }
        else if (m.type === 'alloff') { for (const v of this.v) v.gate = false; }
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      let sum = 0;
      for (const v of this.v) {
        if (!v.on) continue;
        v.age++; v.held++;
        // breath pressure: rises with an overshoot, settles, falls on release
        const tgt = v.gate ? 1 + p.over * Math.exp(-v.age / (0.045 * sr)) : 0;
        if (v.gate) v.e += (tgt - v.e) * aK; else { v.e *= rK; if (v.e < 0.0004) { v.on = false; continue; } }
        // pitch: slur, scoop, late vibrato, wander
        v.cur += (v.note - v.cur) * gK; v.sc *= sK;
        let cents = v.sc;
        if (p.vib > 0 && v.held > vD) { v.lph += vR; if (v.lph >= 1) v.lph -= 1; cents += p.vib * Math.min(1, (v.held - vD) / (0.3 * sr)) * sn(v.lph); }
        if (p.drift > 0) { if ((v.age & 2047) === 0) v.drT = this.rnd(v); v.dr += (v.drT - v.dr) * 0.0001; cents += p.drift * v.dr; }
        const f0 = 440 * Math.pow(2, (v.cur - 69 + cents / 100) / 12);
        // partial amplitudes at control rate (every 16 samples), ramped between
        if ((v.age & 15) === 1 || v.age === 1) {
          const lvl = Math.min(1.4, v.e) * v.vel;
          let norm = 0; v.nk = 0;
          for (let k = 1; k <= NH; k++) {
            const fk = f0 * k; if (fk > sr * 0.45) break;
            // the bell: roll-off, a resonance, the mute's low cut, as fixed weights per partial
            let w = fk < p.fc ? 1 : Math.pow(p.fc / fk, p.roll);
            const lo = Math.log2(fk / p.pf) / p.pw; w *= 1 + p.pk * Math.exp(-0.5 * lo * lo);
            if (p.cut > 0) w *= fk / Math.sqrt(fk * fk + p.cut * p.cut);
            w /= k * 0.6 + 0.4;
            // Risset: partial k follows the loudness to the power 1 + gamma (k - 1) / 2, and arrives a little later
            v.ek[k - 1] += (lvl - v.ek[k - 1]) * CK[k - 1];
            const a = w * Math.pow(Math.max(0, v.ek[k - 1]), 1 + p.gamma * (k - 1) * 0.5);
            v.da[k - 1] = (a - v.am[k - 1]) / 16; norm += w; v.nk = k;
          }
          v.norm = 1 / (norm * 0.35 + 0.1);
        }
        let o = 0;
        const det = 1 + 0.0025 * p.ens, nk = v.nk || 0;
        for (let k = 1; k <= nk; k++) {
          const fk = f0 * k, j = k - 1;
          v.am[j] += v.da[j];
          v.ph[j] += fk / sr; if (v.ph[j] >= 1) v.ph[j] -= 1;
          let s = sn(v.ph[j]);
          if (p.ens > 0.01) { v.ph2[j] += fk * det / sr; if (v.ph2[j] >= 1) v.ph2[j] -= 1; s = (s + p.ens * sn(v.ph2[j])) / (1 + p.ens * 0.6); }
          o += v.am[j] * s;
        }
        o *= v.norm || 0;
        const lvl = Math.min(1.4, v.e) * v.vel;
        // breath: noise around the upper partials, strongest while the note speaks
        if (p.breath > 0) { v.nl += 0.35 * (this.rnd(v) - v.nl); v.nb += 0.15 * (v.nl - v.nb); o += p.breath * (v.nl - v.nb) * lvl * (0.25 + 1.5 * Math.exp(-v.age / (0.06 * sr))) * 0.6; }
        sum += o;
      }
      const y = Math.tanh(sum * p.level * 0.8) * 0.85;
      L[i] = y; if (R !== L) R[i] = y;
    }
    return true;
  }
}
registerProcessor('${NAME}', Horns);
`;

export default {
  id: 'horns', name: 'Horns', family: 'Additive brass', drums: false, micro: true, params: PARAMS, presets: PRESETS,
  blurb: 'Trumpet, cornet, flugelhorn, trombone, French horn and tuba, harmon and cup mutes, and horn sections, by Risset\'s rule: louder is brighter.',
  async init(ctx) {
    ctx.__muttWorklets = ctx.__muttWorklets || new Set();
    if (ctx.__muttWorklets.has(NAME)) return;
    const url = URL.createObjectURL(new Blob([PROCESSOR], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    ctx.__muttWorklets.add(NAME);
  },
  create(ctx, out, init = {}) {
    const params = { ...PRESETS.trumpet, ...init };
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
