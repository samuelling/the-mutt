// Silk & Bamboo: the sustained solo voices the borrowed library had no room for, built for the traditional
// Asian styles: bowed fiddles (erhu, haegeum, morin khuur, sarangi), double reeds (suona, hichiriki, piri,
// shehnai), bamboo flutes (shakuhachi, dizi, bansuri, daegeum) and free reeds (sho, harmonium).
//
// What these instruments share matters more than what separates them: the note is not a key that is pressed
// but a pitch that is steered. So the model is built around the steering. A source (bowed-string sawtooth,
// reed pulse, or flute tone with breath) goes through a three-peak body filter, and the pitch of every note
//   - slides in from below (scoop), by an amount that varies from note to note,
//   - glides from the previous note when the two are joined (one voice, legato),
//   - gets a vibrato that arrives late and wanders in speed,
//   - drifts slightly, as a held breath or bow does.
// Notes may be fractional, so the composer can ask for any tuning.
//
// Same five-call contract as the other instruments; sample-accurate and deterministic in an AudioWorklet.

const NAME = 'mutt-silk-1';
const PARAMS = [
  { id: 'kind', name: 'Source (0 bow, 1 reed, 2 flute, 3 free reed)', min: 0, max: 3, def: 0, step: 1 },
  { id: 'mono', name: 'One voice, joined notes glide', min: 0, max: 1, def: 1, step: 1 },
  { id: 'attack', name: 'Attack', min: 0.005, max: 1, def: 0.05, unit: 's', curve: 'exp' },
  { id: 'release', name: 'Release', min: 0.02, max: 2, def: 0.12, unit: 's', curve: 'exp' },
  { id: 'bright', name: 'Brightness', min: 0, max: 1, def: 0.7, cc: 74 },
  { id: 'noise', name: 'Bow or breath noise', min: 0, max: 1, def: 0.15 },
  { id: 'buzz', name: 'Membrane buzz', min: 0, max: 1, def: 0 },
  { id: 'f1', name: 'Body peak 1', min: 150, max: 2000, def: 700, unit: 'Hz', curve: 'exp' },
  { id: 'f2', name: 'Body peak 2', min: 400, max: 4000, def: 1500, unit: 'Hz', curve: 'exp' },
  { id: 'f3', name: 'Body peak 3', min: 1000, max: 6000, def: 3200, unit: 'Hz', curve: 'exp' },
  { id: 'fq', name: 'Body sharpness', min: 1, max: 12, def: 5 },
  { id: 'fmix', name: 'Body amount', min: 0, max: 1, def: 0.65 },
  { id: 'vib', name: 'Vibrato depth', min: 0, max: 100, def: 25, unit: 'cents' },
  { id: 'vibRate', name: 'Vibrato speed', min: 2, max: 9, def: 5.5, unit: 'Hz' },
  { id: 'vibDelay', name: 'Vibrato arrives after', min: 0, max: 1, def: 0.18, unit: 's' },
  { id: 'scoop', name: 'Slide into the note', min: 0, max: 300, def: 60, unit: 'cents' },
  { id: 'scoopT', name: 'Slide time', min: 0.01, max: 0.6, def: 0.07, unit: 's', curve: 'exp' },
  { id: 'glide', name: 'Glide between joined notes', min: 0, max: 0.4, def: 0.07, unit: 's' },
  { id: 'drift', name: 'Pitch drift', min: 0, max: 30, def: 4, unit: 'cents' },
  { id: 'swell', name: 'Breathing swell', min: 0, max: 1, def: 0 },
  { id: 'players', name: 'Players per note (a section)', min: 1, max: 6, def: 1, step: 1 },
  { id: 'spread', name: 'Section detune spread', min: 0, max: 30, def: 9, unit: 'cents' },
  { id: 'loose', name: 'Section timing spread', min: 0, max: 0.06, def: 0.025, unit: 's' },
  { id: 'musette', name: 'Musette: reeds tuned apart', min: 0, max: 30, def: 0, unit: 'cents' },
  { id: 'octave', name: 'Octave reed', min: -1, max: 1, def: 0 },
  { id: 'drone', name: 'Open-string drone under each note', min: 0, max: 1, def: 0 },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.7, cc: 7 },
];
const P = (o) => ({ ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), ...o });
const PRESETS = {
  // bowed
  erhu: P({ kind: 0, bright: 0.75, noise: 0.12, f1: 620, f2: 1350, f3: 3000, fq: 5, fmix: 0.7, vib: 28, vibRate: 5.8, vibDelay: 0.16, scoop: 60, scoopT: 0.07, glide: 0.07 }),
  jinghu: P({ kind: 0, bright: 1, noise: 0.1, f1: 1100, f2: 2400, f3: 4000, fq: 6, fmix: 0.75, vib: 20, vibRate: 6.2, scoop: 80, scoopT: 0.05, glide: 0.05, attack: 0.03 }),
  haegeum: P({ kind: 0, bright: 0.8, noise: 0.3, f1: 800, f2: 1800, f3: 3000, fq: 7, fmix: 0.8, vib: 55, vibRate: 4.6, vibDelay: 0.1, scoop: 90, scoopT: 0.1, glide: 0.09, drift: 8 }),
  morin: P({ kind: 0, bright: 0.55, noise: 0.18, f1: 280, f2: 650, f3: 1500, fq: 4, fmix: 0.6, vib: 30, vibRate: 5, scoop: 50, glide: 0.1, attack: 0.07 }),
  sarangi: P({ kind: 0, bright: 0.65, noise: 0.14, f1: 450, f2: 1100, f3: 2600, fq: 5, fmix: 0.7, vib: 22, vibRate: 5.2, scoop: 70, scoopT: 0.12, glide: 0.14 }),
  kamancheh: P({ kind: 0, bright: 0.7, noise: 0.16, f1: 600, f2: 1500, f3: 2800, fq: 5, fmix: 0.7, vib: 30, vibRate: 5.6, scoop: 50, glide: 0.08 }),
  violin: P({ kind: 0, bright: 0.7, noise: 0.1, f1: 300, f2: 1000, f3: 2500, fq: 3.5, fmix: 0.55, vib: 45, vibRate: 5.2, vibDelay: 0.08, scoop: 80, scoopT: 0.1, glide: 0.12 }),
  // double reeds and horns
  suona: P({ kind: 1, bright: 1, noise: 0.06, f1: 1200, f2: 2600, f3: 3800, fq: 4, fmix: 0.6, vib: 25, vibRate: 6, scoop: 50, glide: 0.05, attack: 0.02 }),
  hichiriki: P({ kind: 1, bright: 0.85, noise: 0.1, f1: 900, f2: 1900, f3: 3100, fq: 5, fmix: 0.7, vib: 0, scoop: 120, scoopT: 0.18, glide: 0.12, drift: 10, attack: 0.06 }),
  piri: P({ kind: 1, bright: 0.8, noise: 0.12, f1: 850, f2: 1700, f3: 2900, fq: 5, fmix: 0.7, vib: 50, vibRate: 4.5, vibDelay: 0.1, scoop: 90, scoopT: 0.12, glide: 0.1, drift: 8 }),
  shehnai: P({ kind: 1, bright: 0.9, noise: 0.08, f1: 1000, f2: 2200, f3: 3300, fq: 4.5, fmix: 0.65, vib: 30, vibRate: 5.5, scoop: 60, scoopT: 0.1, glide: 0.1 }),
  pinai: P({ kind: 1, bright: 0.8, noise: 0.1, f1: 800, f2: 1700, f3: 2900, fq: 5, fmix: 0.7, vib: 18, vibRate: 5.5, scoop: 40, glide: 0.07 }),
  // Western double reeds, on the same reed source: the oboe's nasal peaks, the bassoon's dark low ones
  oboe: P({ kind: 1, bright: 0.75, noise: 0.06, f1: 1100, f2: 2800, f3: 3800, fq: 5, fmix: 0.6, vib: 18, vibRate: 5.5, vibDelay: 0.2, scoop: 15, scoopT: 0.05, glide: 0.04, drift: 2, attack: 0.03 }),
  englishhorn: P({ kind: 1, bright: 0.6, noise: 0.06, f1: 950, f2: 2300, f3: 3400, fq: 5, fmix: 0.6, vib: 14, vibRate: 5.2, scoop: 15, glide: 0.05, drift: 2, attack: 0.035 }),
  bassoon: P({ kind: 1, bright: 0.5, noise: 0.07, f1: 450, f2: 1150, f3: 2600, fq: 4.5, fmix: 0.6, vib: 10, vibRate: 5, scoop: 10, glide: 0.05, drift: 2, attack: 0.04 }),
  dungchen: P({ kind: 1, bright: 0.35, noise: 0.12, f1: 220, f2: 500, f3: 1200, fq: 3, fmix: 0.5, vib: 0, scoop: 150, scoopT: 0.3, glide: 0.2, drift: 15, attack: 0.25, release: 0.4 }),
  // bamboo flutes
  shakuhachi: P({ kind: 2, bright: 0.6, noise: 0.5, f1: 900, f2: 1800, f3: 3600, fmix: 0.25, vib: 35, vibRate: 4.2, vibDelay: 0.35, scoop: 90, scoopT: 0.12, glide: 0.1, attack: 0.07, drift: 6 }),
  dizi: P({ kind: 2, bright: 0.9, noise: 0.2, buzz: 0.7, f1: 1200, f2: 2600, f3: 4200, fmix: 0.3, vib: 22, vibRate: 5.5, scoop: 30, glide: 0.04, attack: 0.03 }),
  bansuri: P({ kind: 2, bright: 0.65, noise: 0.3, f1: 800, f2: 1700, f3: 3200, fmix: 0.2, vib: 25, vibRate: 5, scoop: 50, scoopT: 0.1, glide: 0.12, attack: 0.05 }),
  daegeum: P({ kind: 2, bright: 0.75, noise: 0.35, buzz: 0.5, f1: 700, f2: 1900, f3: 3500, fmix: 0.3, vib: 60, vibRate: 4.3, vibDelay: 0.12, scoop: 60, scoopT: 0.12, glide: 0.1, drift: 8 }),
  ryuteki: P({ kind: 2, bright: 0.8, noise: 0.4, f1: 1100, f2: 2400, f3: 4000, fmix: 0.3, vib: 0, scoop: 60, scoopT: 0.15, glide: 0.09, drift: 8, attack: 0.06 }),
  suling: P({ kind: 2, bright: 0.55, noise: 0.45, f1: 900, f2: 2000, f3: 3600, fmix: 0.2, vib: 18, vibRate: 6, scoop: 20, glide: 0.03, attack: 0.03 }),
  ney: P({ kind: 2, bright: 0.5, noise: 0.7, f1: 700, f2: 1600, f3: 3000, fmix: 0.25, vib: 20, vibRate: 5, scoop: 40, scoopT: 0.1, glide: 0.08, attack: 0.06 }),
  shinobue: P({ kind: 2, bright: 1, noise: 0.25, f1: 1500, f2: 3000, f3: 4500, fmix: 0.25, vib: 15, vibRate: 6.5, scoop: 30, glide: 0.03, attack: 0.02 }),
  rebab: P({ kind: 0, bright: 0.6, noise: 0.2, f1: 500, f2: 1200, f3: 2500, fq: 6, fmix: 0.7, vib: 20, vibRate: 5.3, scoop: 70, glide: 0.12 }),
  // the Vietnamese monochord: one harmonic, bent far by the flexible neck
  danbau: P({ kind: 2, bright: 0.3, noise: 0.02, f1: 600, f2: 1400, f3: 3000, fmix: 0.4, vib: 40, vibRate: 5, vibDelay: 0.2, scoop: 200, scoopT: 0.25, glide: 0.25, attack: 0.008, release: 0.6, drift: 6 }),
  // fiddles: a bowed string with grit, a quick vibrato and slides (the open-string drone stays off: the strings are
  // tuned G D A E whatever key the song is in, so in most keys the drone would sit outside it)
  fiddle: P({ kind: 0, mono: 0, bright: 0.8, noise: 0.22, f1: 320, f2: 1100, f3: 2700, fq: 3.5, fmix: 0.6, vib: 22, vibRate: 6, vibDelay: 0.15, scoop: 70, scoopT: 0.06, glide: 0.05, attack: 0.025 }),
  // sections: several players a note, each a little out of tune and out of time, each with its own vibrato
  violins: P({ kind: 0, mono: 0, players: 5, spread: 6, loose: 0.025, bright: 0.65, noise: 0.08, f1: 300, f2: 1000, f3: 2600, fq: 3, fmix: 0.5, vib: 18, vibRate: 5.3, vibDelay: 0.1, scoop: 20, glide: 0, attack: 0.12, release: 0.35, level: 0.6 }),
  violas: P({ kind: 0, mono: 0, players: 4, spread: 6, loose: 0.025, bright: 0.55, noise: 0.08, f1: 250, f2: 800, f3: 2200, fq: 3, fmix: 0.5, vib: 16, vibRate: 5.1, vibDelay: 0.1, scoop: 15, glide: 0, attack: 0.14, release: 0.4, level: 0.6 }),
  celli: P({ kind: 0, mono: 0, players: 4, spread: 6, loose: 0.03, bright: 0.5, noise: 0.08, f1: 200, f2: 600, f3: 1800, fq: 3, fmix: 0.5, vib: 16, vibRate: 5, vibDelay: 0.12, scoop: 15, glide: 0, attack: 0.15, release: 0.45, level: 0.65 }),
  basses: P({ kind: 0, mono: 0, players: 3, spread: 7, loose: 0.03, bright: 0.4, noise: 0.08, f1: 120, f2: 400, f3: 1200, fq: 3, fmix: 0.5, vib: 10, vibRate: 4.8, vibDelay: 0.15, scoop: 10, glide: 0, attack: 0.16, release: 0.4, level: 0.7 }),
  strings: P({ kind: 0, mono: 0, players: 5, spread: 6, loose: 0.03, bright: 0.55, noise: 0.07, f1: 260, f2: 900, f3: 2400, fq: 3, fmix: 0.5, vib: 15, vibRate: 5.2, vibDelay: 0.12, scoop: 15, glide: 0, attack: 0.25, release: 0.6, level: 0.55 }),
  // Celtic winds: the Highland pipes' hard chanter, the uilleann's sweeter one, the tin whistle
  bagpipe: P({ kind: 1, mono: 1, bright: 1, noise: 0.05, f1: 1300, f2: 2900, f3: 4200, fq: 4, fmix: 0.55, vib: 0, scoop: 0, glide: 0.006, drift: 1, attack: 0.008, release: 0.02, octave: 0 }),
  pipedrones: P({ kind: 1, mono: 0, bright: 0.85, noise: 0.03, f1: 700, f2: 2000, f3: 3500, fq: 4, fmix: 0.5, vib: 0, scoop: 0, glide: 0, drift: 1, attack: 0.3, release: 0.4, level: 0.55 }),
  uilleann: P({ kind: 1, mono: 1, bright: 0.75, noise: 0.08, f1: 1000, f2: 2300, f3: 3500, fq: 4.5, fmix: 0.6, vib: 6, vibRate: 5.5, scoop: 20, glide: 0.015, attack: 0.012, release: 0.04 }),
  tinwhistle: P({ kind: 2, mono: 1, bright: 1, noise: 0.3, f1: 1500, f2: 3000, f3: 4500, fmix: 0.2, vib: 12, vibRate: 6, vibDelay: 0.25, scoop: 20, glide: 0.01, attack: 0.015 }),
  // the free reeds of the squeezeboxes: the accordion's musette (three reeds a few cents apart beat against each
  // other), the bandoneon's dry reeds with the octave below, the concertina
  accordion: P({ kind: 3, mono: 0, musette: 14, bright: 0.75, noise: 0.02, f1: 900, f2: 2200, f3: 3600, fq: 3, fmix: 0.45, vib: 0, scoop: 0, glide: 0, drift: 1, attack: 0.04, release: 0.07, swell: 0.15, level: 0.6 }),
  bandoneon: P({ kind: 3, mono: 0, musette: 0, octave: -0.7, bright: 0.55, noise: 0.03, f1: 700, f2: 1700, f3: 3000, fq: 3, fmix: 0.5, vib: 0, scoop: 0, glide: 0, drift: 1, attack: 0.05, release: 0.08, swell: 0.3, level: 0.6 }),
  concertina: P({ kind: 3, mono: 0, musette: 5, bright: 0.8, noise: 0.02, f1: 1100, f2: 2500, f3: 3800, fq: 3, fmix: 0.4, vib: 0, scoop: 0, glide: 0, drift: 1, attack: 0.03, release: 0.06, level: 0.6 }),
  // free reeds: many voices, no steering
  khaen: P({ kind: 3, mono: 0, bright: 0.8, noise: 0.05, f1: 900, f2: 2000, f3: 3500, fq: 3, fmix: 0.4, vib: 0, scoop: 0, glide: 0, drift: 2, attack: 0.03, release: 0.08, swell: 0.2 }),
  sho: P({ kind: 3, mono: 0, bright: 0.7, noise: 0.03, f1: 1500, f2: 3000, f3: 4500, fq: 3, fmix: 0.4, vib: 0, scoop: 0, glide: 0, drift: 3, attack: 0.35, release: 0.5, swell: 0.5 }),
  harmonium: P({ kind: 3, mono: 0, bright: 0.55, noise: 0.02, f1: 500, f2: 1200, f3: 2400, fq: 2.5, fmix: 0.35, vib: 0, scoop: 0, glide: 0, drift: 2, attack: 0.04, release: 0.12 }),
};

const PROCESSOR = `
const VOICES = 8, TAU = Math.PI * 2;
function blep(t, dt) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }
class Silk extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.p = Object.assign({}, o.processorOptions.params);
    this.q = [];
    this.v = [];
    for (let i = 0; i < VOICES; i++) this.v.push({ on: false, note: -1, gate: false, env: 0, vel: 0.7, velT: 0.7, cur: 60, tgt: 60, sc: 0, ph: 0, lph: i * 1.7, age: 0, held: 0, dr: 0, drT: 0, wand: 0, lp: 0, lp2: 0, nlp: 0, bl: 0, bb: 0, seed: 77 + i * 131, sw: i * 0.9, count: 0, np: 1, pl: Array.from({ length: 8 }, () => ({ ph: 0, lph: 0, cents: 0, mul: 1, g: 1, delay: 0, vm: 1 })) });
    this.bq = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    this.hp = 0; this.hpx = 0; this.t = 0;
    this.port.onmessage = (e) => { this.q.push(e.data); this.q.sort((a, b) => a.frame - b.frame); };
  }
  rnd(v) { let t = (v.seed = (v.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }
  start(note, vel) {
    const p = this.p, k = vel / 127;
    let v, joined = false;
    if (p.mono >= 0.5) {
      v = this.v[0];
      joined = v.on && v.env > 0.04;                    // the last note is still sounding: steer to the new pitch
    } else {
      v = this.v.find((x) => x.on && x.note === note) || this.v.find((x) => !x.on);
      if (!v) { v = this.v[0]; for (const x of this.v) if (x.age > v.age) v = x; }
    }
    v.count++;
    const r = Math.abs(this.rnd(v));
    if (joined) { v.sc = -p.scoop * 0.25 * (r < 0.3 ? 1 : 0); }
    else { v.cur = note; v.sc = -p.scoop * (0.25 + 0.75 * r); v.ph = 0; v.age = 0; if (!v.on) { v.env = 0; v.lp = 0; v.lp2 = 0; } }
    v.tgt = note; v.note = note; v.on = true; v.gate = true; v.velT = 0.25 + 0.75 * k; if (!joined) v.vel = v.velT; v.held = 0;
    if (!joined) {
      // the players on this note: a section of slightly different players, the reeds of a musette, an octave reed, an open string
      const pl = v.pl, n = Math.max(1, Math.min(6, Math.round(p.players)));
      let m = 0;
      const add = (cents, mul, g, delay, vm) => { if (m >= 8) return; const q = pl[m++]; q.cents = cents; q.mul = mul; q.g = g; q.delay = delay; q.vm = vm; q.ph = Math.abs(this.rnd(v)); q.lph = Math.abs(this.rnd(v)) * TAU; };
      if (p.musette > 0.5) { add(0, 1, 1, 0, 1); add(p.musette, 1, 0.9, 0, 1); add(-p.musette * 0.8, 1, 0.8, 0, 1); }
      else for (let i = 0; i < n; i++) add(n === 1 ? 0 : p.spread * (i / (n - 1) * 2 - 1) + this.rnd(v) * 2, 1, 1, n === 1 ? 0 : Math.abs(this.rnd(v)) * p.loose * sampleRate, 0.85 + 0.3 * Math.abs(this.rnd(v)));
      if (Math.abs(p.octave) > 0.02) add(0, p.octave > 0 ? 2 : 0.5, Math.abs(p.octave), 0, 1);
      if (p.drone > 0.02) { const open = [55, 62, 69, 76].filter((o) => o <= note - 3).pop(); if (open) add(0, Math.pow(2, (open - note) / 12), p.drone * 0.6, 0, 0); }
      let gs = 0; for (let i = 0; i < m; i++) gs += pl[i].g;
      v.np = m; v.pg = 1 / Math.sqrt(Math.max(1, gs * gs / Math.max(1, m)));
    }
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, p = this.p, sr = sampleRate;
    const kind = Math.round(p.kind);
    const ak = 1 - Math.exp(-1 / (p.attack * sr)), rk = Math.exp(-1 / (p.release * sr * 0.35));
    const gk = p.glide > 0.002 ? 1 - Math.exp(-1 / (p.glide * sr * 0.4)) : 1, sk = Math.exp(-1 / (p.scoopT * sr * 0.45));
    const vd = p.vibDelay * sr, vr = TAU * p.vibRate / sr;
    const bf = (f, q) => { const w = TAU * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; return [al / a0, -2 * Math.cos(w) / a0, (1 - al) / a0]; };
    const B = [bf(p.f1, p.fq), bf(p.f2, p.fq), bf(p.f3, p.fq * 0.8)], bg = [1, 0.8, 0.5];
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') this.start(m.note, m.vel);
        else if (m.type === 'off') { for (const v of this.v) if (v.on && v.note === m.note) v.gate = false; }
        else if (m.type === 'alloff') { for (const v of this.v) v.gate = false; }
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      this.t++;
      let sum = 0;
      for (const v of this.v) {
        if (!v.on) continue;
        v.age++; v.held++;
        if (v.gate) v.env += (1 - v.env) * ak; else { v.env *= rk; if (v.env < 0.0005) { v.on = false; continue; } }
        v.vel += (v.velT - v.vel) * 0.0008;
        // ---- pitch: glide, scoop, late wandering vibrato, drift
        v.cur += (v.tgt - v.cur) * gk; v.sc *= sk;
        let cents = v.sc;
        if (p.vib > 0 && v.held > vd) {
          if ((v.age & 1023) === 0) v.wand += 0.3 * (this.rnd(v) * 0.12 - v.wand);
          v.lph += vr * (1 + v.wand);
          cents += p.vib * Math.min(1, (v.held - vd) / (0.25 * sr)) * Math.sin(v.lph);
        }
        if (p.drift > 0) { if ((v.age & 2047) === 0) v.drT = this.rnd(v); v.dr += (v.drT - v.dr) * 0.00008; cents += p.drift * v.dr; }
        const f = 440 * Math.pow(2, (v.cur - 69 + cents / 100) / 12);
        const e = v.env * v.vel;
        v.nlp += 0.25 * (this.rnd(v) - v.nlp);
        const vibAmt = p.vib > 0 && v.held > vd ? p.vib * Math.min(1, (v.held - vd) / (0.25 * sr)) : 0;
        let s = 0;
        for (let q = 0; q < v.np; q++) {
          const P = v.pl[q];
          if (v.age < P.delay) continue;
          let fq = f * P.mul;
          if (P.cents || (vibAmt && v.np > 1)) {
            let c = P.cents;
            if (vibAmt && v.np > 1 && P.vm > 0) { P.lph += vr * P.vm; c += vibAmt * (Math.sin(P.lph) - Math.sin(v.lph)) * 0.35; }   // each player's own vibrato
            fq *= Math.pow(2, c / 1200);
          }
          const dt = Math.min(0.45, fq / sr);
          P.ph += dt; if (P.ph >= 1) P.ph -= 1;
          const ph = P.ph;
          let x;
          if (kind === 0) {                                                    // bowed string: a sawtooth with a little grit riding on it
            x = 2 * ph - 1 - blep(ph, dt);
            x = x * (1 + p.noise * 1.4 * v.nlp) + p.noise * 0.25 * v.nlp;
          } else if (kind === 1 || kind === 3) {                               // reed: a narrow pulse, narrower when blown harder
            const duty = kind === 3 ? 0.32 : 0.14 + 0.1 * (1 - e);
            let ph2 = ph + duty; if (ph2 >= 1) ph2 -= 1;
            x = (2 * ph - 1 - blep(ph, dt)) - (2 * ph2 - 1 - blep(ph2, dt));
            x = x * (1 + p.noise * v.nlp) * 0.9;
          } else {                                                             // flute: a nearly pure tone, overtones growing with effort
            const a = TAU * ph, h = 0.15 + 0.5 * p.bright * e;
            x = Math.sin(a) + h * 0.6 * Math.sin(2 * a) + h * 0.3 * Math.sin(3 * a);
            if (p.buzz > 0) x += p.buzz * 0.8 * (Math.tanh(3 * x) - x);       // the dizi's rice-paper membrane
            x *= 0.8;
          }
          s += x * P.g;
        }
        s *= v.pg || 1;
        if (kind === 2) {                                                      // breath: noise around the second partial, strongest while the note speaks
          const w = Math.min(0.9, TAU * f * 2.2 / sr);
          v.bl += w * v.bb; const hpv = v.nlp * 3 - v.bl - 0.6 * v.bb; v.bb += w * hpv;
          s += p.noise * v.bb * (0.6 + 1.6 * (1 - v.env)) * 0.8;
        }
        // tone: brighter when louder
        const cut = Math.min(0.9, TAU * (f * 1.5 + (300 + 9000 * p.bright * p.bright) * (0.35 + 0.65 * e)) / sr);
        v.lp += cut * (s - v.lp); v.lp2 += cut * (v.lp - v.lp2);
        let o = v.lp2 * e;
        if (p.swell > 0) o *= 1 - p.swell * 0.35 * (1 + Math.sin(TAU * 0.13 * this.t / sr + v.sw));
        sum += o;
      }
      // body
      let y = sum;
      if (p.fmix > 0.01) {
        let b = 0;
        for (let k = 0; k < 3; k++) { const c = B[k], z = this.bq[k]; const yk = c[0] * sum - c[0] * z[1] - c[1] * z[2] - c[2] * z[3]; z[1] = z[0]; z[0] = sum; z[3] = z[2]; z[2] = yk; b += yk * bg[k]; }
        y = sum * (1 - p.fmix * 0.75) + b * p.fmix * 2.2;
      }
      const yh = y - this.hpx + 0.996 * this.hp; this.hpx = y; this.hp = yh;
      const z = Math.tanh(yh * 0.9) * p.level * 0.6;
      L[i] = z; if (R !== L) R[i] = z;
    }
    return true;
  }
}
registerProcessor('${NAME}', Silk);
`;

export default {
  id: 'silk', name: 'Silk & Bamboo', family: 'Steered solo voices', blurb: 'Bowed fiddles, double reeds, bamboo flutes and free reeds whose notes slide, glide and waver the way the players\' do.',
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
    const params = { ...PRESETS.erhu, ...init };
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
