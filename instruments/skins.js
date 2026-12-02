// Skins: drums, small gongs, cymbals and clappers of the traditional Asian ensembles, synthesized. Each sound
// is a few ringing modes plus a burst of filtered noise:
//   a drum head   = the modes of a stretched membrane, starting sharp and settling as the head relaxes
//   a tuned head  = the same with a weighted centre (tabla, mridangam), which pulls the modes into a harmonic series
//   a small gong  = inharmonic modes whose pitch glides: Peking opera's big gong falls, its small gong rises
//   cymbals       = a dense inharmonic cluster under a wash of high noise
//   wood          = two or three short bar modes and a click
// A kit is a table from note number to such a recipe. Every kit answers the General MIDI drum notes (so it can
// be the drum kit of any style: taiko under a house beat) and a second range used by the percussion sets.
//
// Same five-call contract as the other instruments; sample-accurate and deterministic in an AudioWorklet.

const NAME = 'mutt-skins-1';
const PARAMS = [
  { id: 'tune', name: 'Tuning', min: -12, max: 12, def: 0, unit: 'st' },
  { id: 'decay', name: 'Ring', min: 0.3, max: 2.5, def: 1 },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.8, cc: 7 },
];

const MEM = [1, 1.59, 2.14, 2.3, 2.65, 2.92];
const mem = (f, d, o = {}) => ({ f, r: MEM, a: [1, 0.5, 0.28, 0.22, 0.12, 0.08], d, dk: 0.55, b: 2, bt: 0.05, n: 0.4, nf: f * 6, nq: 1.2, nd: 0.03, ...o });
const tun = (f, d, o = {}) => ({ f, r: [1, 2, 3, 4, 5], a: [1, 0.7, 0.45, 0.25, 0.12], d, dk: 0.7, b: 0, bt: 0.05, n: 0.25, nf: f * 5, nq: 2, nd: 0.015, ...o });
const clk = (f, o = {}) => ({ f, r: [1, 2.31], a: [0.6, 0.3], d: 0.04, dk: 0.6, b: 0, bt: 0.05, n: 1, nf: f, nq: 3, nd: 0.025, ...o });
const wood = (f, d, o = {}) => ({ f, r: [1, 2.76, 5.4], a: [1, 0.45, 0.2], d, dk: 0.5, b: 0, bt: 0.05, n: 0.5, nf: f * 3, nq: 1.5, nd: 0.01, ...o });
const gng = (f, d, o = {}) => ({ f, r: [1, 1.5, 2, 2.67, 3.36, 4.2], a: [1, 0.5, 0.6, 0.4, 0.3, 0.2], d, dk: 0.75, b: 0, bt: 0.2, n: 0.15, nf: f * 4, nq: 1, nd: 0.05, ...o });
const cym = (f, d, o = {}) => ({ f, r: [1, 1.34, 1.72, 2.19, 2.83, 3.57], a: [0.5, 0.5, 0.45, 0.4, 0.35, 0.3], d, dk: 0.85, b: 0, bt: 0.05, n: 0.9, nf: 7000, nq: 0.6, nd: d * 0.6, ...o });

// General MIDI kit notes, then the percussion-set range
const K = { kick: 36, rim: 37, snare: 38, clap: 39, chh: 42, phh: 44, tomL: 45, ohh: 46, tomM: 47, crash: 49, tomH: 50, ride: 51 };
export const PAD = { low: 60, mid: 61, high: 62, slap: 63, time: 64, bell: 65, gong: 66, tick: 67, cym: 68, shake: 69, tamb: 70, gong2: 71, gong3: 72, time2: 73, a: 74, b: 75, c: 76, d: 77, e: 78, f: 79, g: 80, h: 81 };
const kit = (kitNotes, pads) => { const o = {}; for (const k in kitNotes) o[K[k]] = kitNotes[k]; for (const k in pads) o[PAD[k]] = pads[k]; return o; };

// ---- Japan: festival and stage taiko
const odaiko = mem(52, 1.6, { b: 3, bt: 0.07, n: 0.35, nf: 180, nq: 0.8, nd: 0.05, g: 1.3 });
const nagado = (f) => mem(f, 0.8, { b: 2.5, bt: 0.05, n: 0.45, nf: f * 5, nd: 0.03 });
const shime = mem(330, 0.2, { b: 1, bt: 0.02, n: 0.7, nf: 1900, nq: 1.5, nd: 0.035, dk: 0.5 });
const ka = clk(1500, { r: [1, 2.6], a: [0.5, 0.3], d: 0.05 });
const kane = (d, ck) => gng(1750, d, { r: [1, 1.48, 2.3, 3.1], a: [1, 0.6, 0.4, 0.3], n: 0.3, nf: 5000, nd: 0.02, ck, g: 0.7 });
const chappa = (d, ck) => cym(2600, d, { ck, g: 0.7 });
const TAIKO = kit(
  { kick: odaiko, snare: shime, rim: ka, clap: chappa(0.25, 2), chh: kane(0.07, 1), ohh: kane(0.5, 1), phh: chappa(0.06, 2), tomL: nagado(75), tomM: nagado(95), tomH: nagado(120), crash: chappa(1.2, 2), ride: kane(0.25, 1) },
  { low: nagado(85), mid: shime, high: { ...shime, f: 400 }, slap: ka, time: kane(0.07, 1), bell: kane(0.5, 1), gong: odaiko, tick: wood(1100, 0.06, { n: 0.8 }), cym: chappa(0.9, 2), shake: cym(5200, 0.12, { a: [0.2, 0.2, 0.2, 0.2, 0.2, 0.2], g: 0.5 }), tamb: chappa(0.06, 2) });

// ---- Japan: the three gagaku percussion (kakko, shoko, taiko)
const kakko = (f) => mem(f, 0.1, { b: 0.5, bt: 0.015, n: 0.8, nf: f * 5, nq: 1.4, nd: 0.02, dk: 0.5 });
const shoko = gng(2100, 0.35, { r: [1, 1.52, 2.4, 3.3], a: [1, 0.5, 0.35, 0.2], n: 0.35, nf: 6000, nd: 0.015, g: 0.6 });
const gaku = (g) => mem(68, 1.4, { b: 1.5, bt: 0.08, n: 0.25, nf: 200, nq: 0.8, nd: 0.06, g });
const GAGAKU = kit(
  { kick: gaku(1.2), snare: kakko(420), rim: kakko(520), clap: shoko, chh: shoko, ohh: shoko, phh: kakko(520), tomL: gaku(0.8), tomM: kakko(360), tomH: kakko(420), crash: gaku(1.3), ride: shoko },
  { low: gaku(0.6), mid: kakko(420), high: kakko(500), slap: kakko(560), time: kakko(460), bell: shoko, gong: gaku(0.8), gong3: gaku(1.3), tick: shoko, cym: shoko });

// ---- Korea: samulnori's four (janggu, buk, kkwaenggwari, jing)
const buk = mem(85, 0.45, { b: 1.5, bt: 0.03, n: 0.6, nf: 400, nq: 0.9, nd: 0.03, g: 1.2 });
const kung = mem(112, 0.45, { b: 2, bt: 0.04, n: 0.3, nf: 500, nd: 0.02 });
const deok = mem(340, 0.12, { b: 0.5, bt: 0.01, n: 0.9, nf: 2400, nq: 1.3, nd: 0.03, dk: 0.45 });
const jrim = clk(1900, { d: 0.03 });
const kkw = (d, ck) => gng(1150, d, { r: [1, 1.41, 2.09, 2.83, 3.6, 4.7], a: [0.8, 0.9, 0.8, 0.6, 0.5, 0.4], dk: 0.9, n: 0.4, nf: 5500, nd: 0.03, ck, g: 0.65 });
const jing = gng(190, 4.5, { a: [1, 0.35, 0.5, 0.25, 0.2, 0.12], b: -0.6, bt: 0.5, n: 0.1, nf: 700, nd: 0.1, dk: 0.7, g: 1.1 });
const SAMUL = kit(
  { kick: buk, snare: deok, rim: jrim, clap: { ...deok, f: 300 }, chh: kkw(0.07, 1), ohh: kkw(0.6, 1), phh: kkw(0.05, 1), tomL: kung, tomM: { ...kung, f: 135 }, tomH: { ...deok, f: 260, d: 0.18 }, crash: jing, ride: kkw(0.3, 1) },
  { low: buk, mid: kung, high: deok, slap: jrim, time: kkw(0.07, 1), bell: kkw(0.6, 1), gong: jing, tick: jrim, cym: jing, time2: deok });

// ---- China: the luogu of opera and festival bands
const dagu = mem(95, 0.6, { b: 2, bt: 0.04, n: 0.45, nf: 450, nd: 0.03, g: 1.1 });
const bangu = (f) => wood(f, 0.035, { r: [1, 1.9, 3.2], n: 1.2, nf: f * 2.5, nq: 2, nd: 0.015 });
const ban = wood(720, 0.05, { n: 0.9, nf: 2400, nd: 0.012 });
const xiaoluo = (d, ck) => gng(720, d, { b: -3.2, bt: 0.22, a: [1, 0.6, 0.5, 0.3, 0.2, 0.1], n: 0.25, nf: 3000, nd: 0.03, ck, g: 0.8 });   // rises
const daluo = gng(350, 1.7, { b: 3.4, bt: 0.4, a: [1, 0.7, 0.7, 0.5, 0.4, 0.3], n: 0.35, nf: 1800, nd: 0.08, g: 1.1 });                      // falls
const naobo = (d, ck) => cym(1500, d, { n: 1, nf: 5200, ck, g: 0.8 });
const LUOGU = kit(
  { kick: dagu, snare: bangu(900), rim: ban, clap: naobo(0.12, 2), chh: bangu(1100), ohh: xiaoluo(0.8, 1), phh: ban, tomL: { ...dagu, f: 80 }, tomM: { ...dagu, f: 120, d: 0.4 }, tomH: { ...dagu, f: 160, d: 0.3 }, crash: daluo, ride: xiaoluo(0.5, 1) },
  { low: dagu, mid: bangu(850), high: bangu(1050), slap: ban, time: xiaoluo(0.8, 1), bell: naobo(0.5, 2), gong: daluo, tick: ban, cym: naobo(0.9, 2), tamb: naobo(0.08, 2) });

// ---- Southeast Asia: kendang, kethuk, ceng-ceng, Thai taphon and ching, the kulintang's dabakan and babandil
const kdLow = mem(92, 0.35, { b: 2.5, bt: 0.04, n: 0.3, nf: 380, nd: 0.02, g: 1.1 });
const kdMid = mem(150, 0.25, { b: 1.5, bt: 0.03, n: 0.35, nf: 600, nd: 0.02 });
const kdTak = mem(240, 0.09, { b: 0.5, bt: 0.01, n: 1, nf: 1700, nq: 1.2, nd: 0.03, dk: 0.4 });
const kdSlap = clk(1300, { n: 1.2, nq: 1.5, nd: 0.035 });
const kethuk = gng(520, 0.1, { r: [1, 1.5, 2.1], a: [1, 0.3, 0.2], n: 0.3, nf: 1500, nd: 0.01, g: 0.8 });
const ceng = (d, ck) => cym(2100, d, { n: 1.1, nf: 6500, ck, g: 0.65 });
const ching = (d, ck) => gng(2700, d, { r: [1, 1.012, 2.76, 2.79], a: [1, 0.9, 0.3, 0.3], dk: 0.8, n: 0.2, nf: 8000, nd: 0.008, ck, g: 0.6 });
const taphon = (f) => tun(f, 0.4, { b: 1, bt: 0.03, n: 0.3, nf: f * 5 });
const dabakan = (f) => mem(f, 0.16, { b: 1, bt: 0.02, n: 0.9, nf: f * 7, nd: 0.025, dk: 0.5 });
const babandil = gng(980, 0.14, { r: [1, 1.6, 2.5, 3.7], a: [0.7, 0.8, 0.6, 0.4], n: 0.5, nf: 4200, nd: 0.012, g: 0.6 });
// the colotomic gongs, unpitched here (the pitched ones are Bronze): the big gong, the kenong pot and the kempul
const gongAgeng = gng(62, 7, { r: [1, 1.5, 2.01, 2.4, 3], a: [1, 0.25, 0.5, 0.15, 0.1], b: 0, n: 0.05, nf: 300, nd: 0.1, dk: 0.7, g: 1.2 });
const kenong = gng(330, 2.2, { r: [1, 1.51, 1.98, 2.53, 3.07], a: [1, 0.2, 0.55, 0.15, 0.1], dk: 0.6, n: 0.15, nf: 1500, nd: 0.02, g: 0.8 });
const kempul = gng(165, 3, { r: [1, 1.48, 2, 2.6, 3.1], a: [1, 0.3, 0.35, 0.15, 0.1], dk: 0.6, n: 0.08, nf: 700, nd: 0.04, g: 0.9 });
const SEA = kit(
  { kick: kdLow, snare: kdTak, rim: kdSlap, clap: ceng(0.08, 1), chh: ceng(0.07, 1), ohh: ceng(0.45, 1), phh: kethuk, tomL: taphon(110), tomM: kdMid, tomH: dabakan(200), crash: ceng(0.9, 1), ride: ching(1, 2) },
  { low: kdLow, mid: kdMid, high: kdTak, slap: kdSlap, time: ceng(0.07, 1), bell: kenong, gong: gongAgeng, gong2: kempul, tick: kethuk, cym: ceng(0.9, 1), a: ching(1, 2), b: ching(0.05, 2), c: babandil, d: taphon(110), e: taphon(190), f: dabakan(180), g: dabakan(250), h: taphon(150) });

// ---- South India: mridangam, ghatam, kanjira, talam
const thom = mem(84, 0.5, { r: [1, 1.5, 2, 2.5], a: [1, 0.3, 0.2, 0.1], b: -1.5, bt: 0.12, n: 0.25, nf: 300, nd: 0.02, g: 1.2 });
const dhin = tun(292, 0.5, { n: 0.2 });
const nam = tun(292, 0.22, { a: [0.3, 0.8, 0.9, 0.6, 0.4], n: 0.4, nf: 2600, nd: 0.012 });
const ta = clk(1100, { r: [1, 2], a: [0.5, 0.3], n: 1.1, nq: 1.6, nd: 0.02 });
const ghTuk = wood(310, 0.07, { r: [1, 2.2, 3.9], n: 0.7, nf: 1500, nd: 0.012 });
const ghLow = mem(98, 0.22, { r: [1, 2.1], a: [1, 0.2], b: 0, n: 0.15, nf: 300 });
const kanjira = mem(125, 0.3, { b: -3, bt: 0.1, n: 0.7, nf: 6000, nq: 0.8, nd: 0.07 });
const talam = (d, ck) => gng(2500, d, { r: [1, 1.01, 2.7, 2.74], a: [1, 0.9, 0.3, 0.3], dk: 0.8, n: 0.15, nf: 8000, nd: 0.008, ck, g: 0.55 });
const CARNATIC = kit(
  { kick: thom, snare: ta, rim: nam, clap: { f: 1150, r: [1], a: [0.02], d: 0.02, dk: 1, b: 0, bt: 0.05, n: 1.6, nf: 1150, nq: 0.7, nd: 0.07, g: 1.1 }, chh: clk(2600, { n: 0.5, d: 0.02 }), ohh: dhin, phh: talam(0.05, 1), tomL: ghLow, tomM: dhin, tomH: { ...dhin, f: 330, d: 0.3 }, crash: talam(1.2, 1), ride: nam },
  { low: thom, mid: dhin, high: nam, slap: ta, time: ghTuk, bell: talam(1, 1), tick: talam(0.05, 1), tamb: kanjira, shake: kanjira, time2: ghLow });

// ---- Tibet: nga, rolmo and silnyen cymbals, tingsha, hand bell, damaru
const nga = (f, g) => mem(f, 1.2, { b: 1.5, bt: 0.08, n: 0.3, nf: 220, nq: 0.8, nd: 0.06, g });
const rolmo = cym(900, 2.4, { a: [0.6, 0.6, 0.5, 0.5, 0.4, 0.4], n: 0.8, nf: 4200, nq: 0.5, g: 0.9 });
const tingsha = (d, ck) => gng(2900, d, { r: [1, 1.008, 2.71, 2.73], a: [1, 0.95, 0.35, 0.3], dk: 0.85, n: 0.1, nf: 9000, nd: 0.005, ck, g: 0.55 });
const drilbu = gng(1320, 2.2, { r: [1, 1.005, 2.4, 3.9, 5.2], a: [1, 0.8, 0.5, 0.3, 0.2], dk: 0.7, n: 0.2, nf: 6000, nd: 0.01, g: 0.5 });
const damaru = mem(380, 0.08, { b: 0.5, bt: 0.01, n: 0.9, nf: 2200, nd: 0.02, dk: 0.4 });
const TIBET = kit(
  { kick: nga(62, 1.2), snare: damaru, rim: { ...damaru, f: 460 }, clap: tingsha(0.05, 1), chh: tingsha(0.05, 1), ohh: tingsha(3, 1), phh: drilbu, tomL: nga(55, 1), tomM: nga(75, 1), tomH: nga(95, 0.9), crash: rolmo, ride: drilbu },
  { low: nga(62, 1.1), mid: nga(80, 0.9), high: damaru, slap: { ...damaru, f: 460 }, time: drilbu, bell: tingsha(3, 1), gong: nga(55, 1.3), tick: tingsha(0.05, 1), cym: rolmo });

// ---- West Africa: the talking drum (its pitch bent by squeezing the cords: up on a squeeze, down as it lets go),
// the dundun bass, the shekere's beaded gourd, the double bell
const talk = (f, b, d = 0.35) => mem(f, d, { r: [1, 1.5, 1.98, 2.44], a: [1, 0.35, 0.18, 0.1], b, bt: 0.12, n: 0.25, nf: f * 5, nd: 0.02, g: 1.1 });
const dundun = mem(78, 0.5, { b: 2, bt: 0.05, n: 0.35, nf: 300, nd: 0.03, g: 1.2 });
const shekere = cym(6000, 0.12, { r: [1], a: [0.02], n: 1.3, nf: 5200, nq: 0.6, nd: 0.09, g: 0.6 });
const gankogui = (f) => gng(f, 0.4, { r: [1, 2.38, 3.9], a: [1, 0.5, 0.25], n: 0.35, nf: 4000, nd: 0.01, g: 0.6 });
const AFRO = kit(
  { kick: dundun, snare: talk(260, 3, 0.2), rim: clk(1400), clap: shekere, chh: shekere, ohh: { ...shekere, nd: 0.25 }, phh: gankogui(1300), tomL: talk(120, -4), tomM: talk(170, -5), tomH: talk(230, 4), crash: cym(1800, 1.2), ride: gankogui(880) },
  { low: dundun, mid: talk(150, -6), high: talk(210, 5), slap: talk(300, 2, 0.12), time: gankogui(880), time2: gankogui(1320), bell: gankogui(880), shake: shekere, shake2: { ...shekere, nd: 0.05 }, tamb: shekere, tick: clk(1400) });

// ---- the salsa band's timbales: two metal-shelled single heads that ring, the shell (paila) played as a pattern,
// and the cowbell and block mounted on the stand
const timbal = (f) => mem(f, 0.55, { r: [1, 1.59, 2.14, 2.65, 3.5], a: [1, 0.6, 0.45, 0.3, 0.25], dk: 0.7, b: 1, bt: 0.02, n: 0.6, nf: f * 8, nq: 1.5, nd: 0.03, g: 0.9 });
const paila = wood(1700, 0.04, { r: [1, 2.3, 3.9], a: [1, 0.6, 0.3], n: 0.9, nf: 3500, nd: 0.008, g: 0.7 });
const cencerro = gng(820, 0.25, { r: [1, 1.48, 2.24], a: [1, 0.6, 0.3], dk: 0.6, n: 0.3, nf: 3000, nd: 0.008, g: 0.7 });
const SALSA = kit(
  { kick: mem(70, 0.4, { b: 2, n: 0.3, nf: 300, g: 1.1 }), snare: timbal(330), rim: paila, clap: paila, chh: paila, ohh: cencerro, phh: paila, tomL: timbal(250), tomM: timbal(290), tomH: timbal(340), crash: cym(1500, 1.4), ride: cencerro },
  { low: timbal(250), mid: timbal(330), high: timbal(360), slap: { ...timbal(330), n: 1.2, d: 0.15 }, time: paila, bell: cencerro, tick: wood(1100, 0.05, { n: 0.8 }), cym: cym(1500, 1.4) });

const PRESETS = { afro: { kit: AFRO }, salsa: { kit: SALSA }, taiko: { kit: TAIKO }, gagaku: { kit: GAGAKU }, samul: { kit: SAMUL }, luogu: { kit: LUOGU }, sea: { kit: SEA }, carnatic: { kit: CARNATIC }, tibet: { kit: TIBET } };

const PROCESSOR = `
const VOICES = 16, MAXP = 6, TAU = Math.PI * 2;
class Skins extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.p = Object.assign({}, o.processorOptions.params);
    this.q = [];
    this.v = [];
    for (let i = 0; i < VOICES; i++) this.v.push({ on: false, note: -1, age: 0, life: 0, ph: new Float64Array(MAXP), w: new Float64Array(MAXP), a: new Float64Array(MAXP), dk: new Float64Array(MAXP), n: 0, b: 0, bk: 1, nz: 0, nk: 1, nw: 0.1, nq: 1, bl: 0, bb: 0, g: 1, ck: 0, kill: 1, seed: 1 });
    this.hp = 0; this.hpx = 0;
    this.port.onmessage = (e) => { this.q.push(e.data); this.q.sort((a, b) => a.frame - b.frame); };
  }
  rnd(v) { let t = (v.seed = (v.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }
  start(note, vel) {
    const p = this.p, sr = sampleRate, s = p.kit[Math.round(note)];
    if (!s) return;
    if (s.ck) for (const x of this.v) if (x.on && x.ck === s.ck) x.kill = 0.997;         // open and closed strokes of one instrument cut each other
    let v = this.v.find((x) => !x.on);
    if (!v) { v = this.v[0]; for (const x of this.v) if (x.age / x.life > v.age / v.life) v = x; }
    const k = vel / 127, f = s.f * Math.pow(2, p.tune / 12), n = Math.min(MAXP, s.r.length), d = s.d * p.decay;
    let norm = 0; for (let i = 0; i < n; i++) norm += s.a[i];
    for (let i = 0; i < n; i++) {
      const fi = f * s.r[i];
      v.w[i] = fi < sr * 0.45 ? TAU * fi / sr : 0; v.ph[i] = 0;
      v.a[i] = v.w[i] ? (s.a[i] / norm) * Math.pow(k, 0.4 * i) : 0;
      v.dk[i] = Math.exp(-6.9 / (Math.max(0.01, d * Math.pow(s.dk, i)) * sr));
    }
    v.n = n; v.b = s.b || 0; v.bk = Math.exp(-1 / ((s.bt || 0.05) * sr));
    v.nz = (s.n || 0) * (0.3 + 0.7 * k); v.nk = Math.exp(-6.9 / (Math.max(0.004, s.nd || 0.02) * sr)); v.nw = Math.min(0.95, TAU * Math.min(s.nf || 1000, sr * 0.3) / sr); v.nq = 1 / (s.nq || 1); v.bl = 0; v.bb = 0;
    v.g = (s.g || 1) * (0.12 + 0.88 * k * k); v.ck = s.ck || 0; v.kill = 1; v.amp = 1;
    v.on = true; v.note = note; v.age = 0; v.life = Math.ceil(Math.max(d, s.nd || 0) * 1.25 * sr) + 64;
    v.seed = 9001 + Math.round(note) * 211 + Math.round(vel) * 5;
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, p = this.p;
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') this.start(m.note, m.vel);
        else if (m.type === 'alloff') { for (const v of this.v) v.kill = 0.999; }
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      let sum = 0;
      for (const v of this.v) {
        if (!v.on) continue;
        const x = v.b * 0.057762, bend = 1 + x + 0.5 * x * x; v.b *= v.bk;
        let o = 0;
        for (let j = 0; j < v.n; j++) { if (!v.w[j]) continue; v.ph[j] += v.w[j] * bend; if (v.ph[j] > TAU) v.ph[j] -= TAU; o += v.a[j] * Math.sin(v.ph[j]); v.a[j] *= v.dk[j]; }
        if (v.nz > 0.0004) { v.bl += v.nw * v.bb; const h = this.rnd(v) - v.bl - v.nq * v.bb; v.bb += v.nw * h; o += v.bb * v.nz; v.nz *= v.nk; }
        if (v.kill < 1) { v.amp *= v.kill; if (v.amp < 0.0005) v.on = false; }
        sum += o * v.g * v.amp;
        if (++v.age > v.life) v.on = false;
      }
      const y0 = sum - this.hpx + 0.9985 * this.hp; this.hpx = sum; this.hp = y0;
      const y = Math.tanh(y0 * 1.1) * p.level;
      L[i] = y; if (R !== L) R[i] = y;
    }
    return true;
  }
}
registerProcessor('${NAME}', Skins);
`;

export default {
  id: 'skins', name: 'Skins', family: 'Synthesized world percussion', blurb: 'Taiko, gagaku percussion, samulnori, Peking-opera gongs, kendang and ching, mridangam and ghatam, Tibetan drums and cymbals.',
  drums: true, params: PARAMS, presets: PRESETS,
  async init(ctx) {
    ctx.__muttWorklets = ctx.__muttWorklets || new Set();
    if (ctx.__muttWorklets.has(NAME)) return;
    const url = URL.createObjectURL(new Blob([PROCESSOR], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    ctx.__muttWorklets.add(NAME);
  },
  create(ctx, out, init = {}) {
    const params = { ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), ...PRESETS.taiko, ...init };
    const node = new AudioWorkletNode(ctx, NAME, { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { params } });
    node.connect(out);
    const fr = (t) => Math.max(0, Math.round((t ?? ctx.currentTime) * ctx.sampleRate));
    return {
      noteOn(note, vel, t) { node.port.postMessage({ type: 'on', note, vel, frame: fr(t) }); },
      noteOff() {},
      set(id, value, t) { node.port.postMessage({ type: 'set', id, value, frame: fr(t) }); },
      allOff(t) { node.port.postMessage({ type: 'alloff', frame: fr(t) }); },
      dispose() { try { node.port.postMessage({ type: 'alloff', frame: 0 }); node.disconnect(); } catch (e) { /* already gone */ } },
    };
  },
};
