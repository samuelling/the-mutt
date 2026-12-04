// Electric guitar: real guitars recorded straight from the pickups (the eguitar, eguitarmute and jazzguitar sample
// sets, CC0), played through an amplifier built here. The recording carries what a string model fakes badly (the
// pick, the pickup, the way a note blooms and dies); the amp carries the style. One signal path, as on a stage:
//
//   guitar -> compressor (clean styles) -> tightening high-pass and a pedal's mid hump -> one or two clipping
//   stages, 4x oversampled so the distortion does not alias into fizz -> tone stack -> speaker cabinet
//   (a cone's low thump, a presence peak, and a steep roll-off above 5 kHz) -> tremolo, chorus or spring reverb
//
// All notes share the amp, so a distorted chord intermodulates the way a real one does. Same five calls as the
// other instruments; the notes themselves are played by the sampler.
import sampler from './sampler.js';

// in: level into the amp; comp: compressor amount 0..1; tight: high-pass before clipping (Hz); hump: pedal mid boost (dB);
// gain: drive into each stage; stages: 0 clean, 1 crunch, 2 high gain; asym: tube asymmetry; fuzz: square-wave fuzz;
// cap: the coupling capacitor after a stage, as a high-pass in Hz (a bass amp's is far lower, or the low string thins out);
// bass/mid/treble: tone stack (dB); cab: speaker type; fx: tremolo, chorus, spring, slap (amounts 0..1)
const AMP = (o) => ({ in: 2, comp: 0, tight: 80, hump: 0, gain: 1, stages: 0, asym: 0.85, fuzz: 0, cap: 70, bass: 0, mid: 0, treble: 0, cab: 'open', trem: 0, chorus: 0, spring: 0, slap: 0, out: 1, ...o });
const AMPS = {
  clean: AMP({ comp: 0.5, gain: 0.9, mid: -2, treble: 3, cab: 'open' }),
  chorus: AMP({ comp: 0.6, gain: 0.8, mid: -3, treble: 4, cab: 'open', chorus: 0.6 }),
  funk: AMP({ comp: 0.9, tight: 160, gain: 0.9, bass: -3, mid: -4, treble: 6, cab: 'open' }),
  mute: AMP({ comp: 0.7, tight: 110, gain: 1, mid: 0, treble: -3, cab: 'open' }),
  twang: AMP({ comp: 0.8, tight: 130, gain: 1.1, bass: -2, mid: 1, treble: 6, cab: 'open', slap: 0.3 }),
  surf: AMP({ comp: 0.4, tight: 110, gain: 1, bass: -1, mid: -2, treble: 5, cab: 'open', spring: 0.5 }),
  trem: AMP({ comp: 0.4, gain: 1.1, mid: -1, treble: 2, cab: 'open', trem: 0.6, spring: 0.2 }),
  jazz: AMP({ comp: 0.12, gain: 0.9, bass: 1, mid: 1, treble: -4, cab: 'jazz' }),
  warm: AMP({ comp: 0.5, gain: 0.9, bass: 0, mid: 0, treble: 6, cab: 'open' }),
  edge: AMP({ comp: 0.2, tight: 120, hump: 3, gain: 3.2, stages: 1, bass: 0, mid: 2, treble: 2, cab: 'tweed' }),
  crunch: AMP({ tight: 140, hump: 5, gain: 7, stages: 1, bass: 1, mid: 3, treble: 2, cab: 'stack' }),
  blues: AMP({ tight: 150, hump: 7, gain: 5, stages: 1, bass: 0, mid: 4, treble: 1, cab: 'tweed' }),
  dist: AMP({ tight: 180, hump: 8, gain: 9, stages: 2, bass: 2, mid: 2, treble: 2, cab: 'stack' }),
  metal: AMP({ tight: 260, hump: 9, gain: 14, stages: 2, bass: 4, mid: -5, treble: 0, cab: 'stack' }),
  chug: AMP({ tight: 240, hump: 9, gain: 12, stages: 2, bass: 4, mid: -3, treble: -1, cab: 'stack' }),
  lead: AMP({ tight: 200, hump: 10, gain: 10, stages: 2, bass: 0, mid: 5, treble: -1, cab: 'stack' }),
  fuzz: AMP({ tight: 90, hump: 2, gain: 14, stages: 1, fuzz: 1, bass: 2, mid: 1, treble: -2, cab: 'tweed' }),
  // a bass guitar through a bass rig: picked and gritty for rock, or fuzzed
  bassrock: AMP({ in: 1.5, cap: 30, comp: 0.6, tight: 35, gain: 2.6, stages: 1, bass: 3, mid: 2, treble: 4, cab: 'bass' }),
  bassfuzz: AMP({ in: 1.5, cap: 30, comp: 0.4, tight: 45, gain: 9, stages: 1, fuzz: 1, bass: 4, mid: 2, treble: 0, cab: 'bass' }),
  bassgrind: AMP({ in: 1.5, cap: 30, comp: 0.4, tight: 55, hump: 4, gain: 6, stages: 1, bass: 3, mid: 4, treble: 3, cab: 'bass' }),       // a big valve head pushed hard
  basschorus: AMP({ in: 1.5, cap: 30, comp: 0.6, tight: 40, hump: 2, gain: 2.0, stages: 1, bass: 2, mid: 3, treble: 8, cab: 'di', chorus: 0.55 }),            // clean, picked, chorused: the 80s
  basstube: AMP({ in: 1.4, cap: 30, comp: 0.25, tight: 30, gain: 1.7, stages: 1, asym: 0.8, bass: 2, mid: 1, treble: -3, cab: 'fifteen' }), // a small valve combo with one 15: fat, soft on top
  bassdub: AMP({ in: 1.4, comp: 0.35, tight: 25, gain: 1, bass: 4, mid: -4, treble: -10, cab: 'sub' }),                             // all bottom: the top is gone above 700 Hz
  basspick: AMP({ in: 1.5, cap: 30, comp: 0.5, tight: 40, hump: 3, gain: 2.4, stages: 1, bass: 1, mid: 4, treble: 9, cab: 'di' }),                                 // picked, at the edge of breaking up, all its top: the clank (the recording itself is dark)
  bassdi: AMP({ in: 1.5, comp: 0.9, tight: 30, gain: 0.9, bass: 2, mid: -3, treble: 6, cab: 'di' }),                               // straight into the desk and squashed
};
// speaker cabinets as filter chains: [type, Hz, dB, Q]
const CABS = {
  open: [['highpass', 75, 0, 0.8], ['peaking', 100, 2, 1.2], ['peaking', 480, -1.5, 0.9], ['peaking', 2800, 3, 1.1], ['lowpass', 6200, 0, 0.7], ['lowpass', 7000, 0, 1.0]],
  jazz: [['highpass', 65, 0, 0.8], ['peaking', 110, 2, 1.0], ['peaking', 800, 1, 0.7], ['lowpass', 3600, 0, 0.7], ['lowpass', 4800, 0, 0.8]],
  tweed: [['highpass', 90, 0, 0.9], ['peaking', 130, 3, 1.3], ['peaking', 900, 2, 0.8], ['peaking', 2400, 3, 1.4], ['lowpass', 4600, 0, 0.8], ['lowpass', 5200, 0, 1.1]],
  fifteen: [['highpass', 35, 0, 0.8], ['peaking', 80, 2, 0.8], ['peaking', 500, -2, 0.8], ['lowpass', 2400, 0, 0.7], ['lowpass', 3000, 0, 0.9]],
  sub: [['highpass', 30, 0, 0.8], ['peaking', 80, 3, 0.7], ['lowpass', 700, 0, 0.7], ['lowpass', 900, 0, 0.8]],
  di: [['highpass', 30, 0, 0.7], ['peaking', 60, 2, 1.0], ['peaking', 3000, 2, 0.8], ['lowpass', 9000, 0, 0.7]],
  bass: [['highpass', 38, 0, 0.8], ['peaking', 90, 3, 1.0], ['peaking', 800, 2, 0.8], ['peaking', 2200, 3, 1.2], ['lowpass', 4200, 0, 0.7], ['lowpass', 5000, 0, 0.9]],
  stack: [['highpass', 85, 0, 1.0], ['peaking', 115, 4, 1.5], ['peaking', 420, -3, 1.0], ['peaking', 2500, 4, 1.4], ['peaking', 3600, -2, 3], ['lowpass', 4800, 0, 0.8], ['lowpass', 5300, 0, 1.2]],
};

function clipCurve(D, asym, fuzz) {
  const n = 4096, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = ((i / (n - 1)) * 2 - 1) * D;
    if (fuzz) c[i] = u >= 0 ? 1 - Math.exp(-3 * u) : -0.75 * (1 - Math.exp(4 * u));      // transistor fuzz: hard, lopsided
    else c[i] = u >= 0 ? Math.tanh(u) : asym * Math.tanh(u / asym);                       // a valve clips one side sooner
  }
  return c;
}
function springIR(ctx) {
  // a spring tank: a dense, bright-then-dark tail with the fluttery echoes of the springs' round trips
  const sr = ctx.sampleRate, n = Math.floor(sr * 2.2), buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let s = 1234567 + ch * 7919, lp = 0, hp = 0, px = 0;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return s / 2147483648; };
    const trip = Math.floor(sr * (0.033 + 0.004 * ch));
    for (let i = Math.floor(sr * 0.012); i < n; i++) {
      const t = i / sr, flutter = 0.6 + 0.4 * Math.cos(2 * Math.PI * (i % trip) / trip);
      const x = rnd() * Math.exp(-t * 2.6) * flutter;
      lp += 0.32 * (x - lp); hp = 0.985 * (hp + lp - px); px = lp;
      d[i] = hp * 0.5;
    }
  }
  return buf;
}

function buildAmp(ctx, a) {
  const nodes = [], lfos = [];
  const keep = (n) => (nodes.push(n), n);
  const gain = (v) => { const g = keep(ctx.createGain()); g.gain.value = v; return g; };
  const bq = ([type, f, g, q]) => { const b = keep(ctx.createBiquadFilter()); b.type = type; b.frequency.value = f; b.gain.value = g; b.Q.value = q; return b; };
  const lfo = (hz, phase = 0) => { const o = keep(ctx.createOscillator()); o.frequency.value = hz; o.start(Math.max(0, ctx.currentTime) + phase / hz); lfos.push(o); return o; };
  const input = gain(a.in);
  let x = input;
  const to = (n) => { x.connect(n); x = n; return n; };
  if (a.comp > 0) {
    const c = keep(ctx.createDynamicsCompressor());
    c.threshold.value = -18 - 16 * a.comp; c.knee.value = 10; c.ratio.value = 2 + 6 * a.comp; c.attack.value = 0.012; c.release.value = 0.18;
    to(c); to(gain(1 + 1.6 * a.comp));
  }
  to(bq(['highpass', a.tight, 0, 0.7]));
  if (a.hump) to(bq(['peaking', 760, a.hump, 0.7]));
  if (a.stages === 0) {
    // a clean amp still rounds the loudest peaks
    const sh = keep(ctx.createWaveShaper()); sh.curve = clipCurve(1.6, 0.9, 0); sh.oversample = '2x';
    to(gain(a.gain * 0.5)); to(sh); to(gain(1.5));
  } else {
    for (let s = 0; s < a.stages; s++) {
      const sh = keep(ctx.createWaveShaper()); sh.curve = clipCurve(a.fuzz ? 6 : 5, a.asym, a.fuzz && s === 0); sh.oversample = '4x';
      to(gain(s === 0 ? a.gain * 0.5 : 2.2)); to(sh);
      to(bq(['highpass', s === 0 ? a.cap : a.cap * 1.6, 0, 0.7])); to(bq(['lowpass', s === 0 ? 7500 : 6500, 0, 0.6]));   // coupling cap, and the treble a stage loses
    }
    to(gain(0.55));
  }
  to(bq(['lowshelf', 150, a.bass, 0.7])); to(bq(['peaking', 620, a.mid, 0.7])); to(bq(['highshelf', 2800, a.treble, 0.7]));
  for (const f of CABS[a.cab] || CABS.open) to(bq(f));
  if (a.trem > 0) {
    const g = gain(1 - a.trem * 0.45), o = lfo(5.2), d = gain(a.trem * 0.45);
    o.connect(d); d.connect(g.gain); to(g);
  }
  const output = gain(a.out);
  x.connect(output);
  if (a.chorus > 0) {
    // two modulated delays, a quarter turn apart, either side of the dry signal
    [[-1, 0.0115, 0.72, 0], [1, 0.0155, 0.61, 0.25]].forEach(([pan, base, hz, ph]) => {
      const d = keep(ctx.createDelay(0.05)); d.delayTime.value = base;
      const o = lfo(hz, ph), dep = gain(0.0028); o.connect(dep); dep.connect(d.delayTime);
      const g = gain(0.55 * a.chorus), p = keep(ctx.createStereoPanner()); p.pan.value = pan * 0.8;
      x.connect(d); d.connect(g); g.connect(p); p.connect(output);
    });
  }
  if (a.slap > 0) {
    const d = keep(ctx.createDelay(0.3)); d.delayTime.value = 0.115;
    const g = gain(a.slap), lp = bq(['lowpass', 3200, 0, 0.6]);
    x.connect(d); d.connect(lp); lp.connect(g); g.connect(output);
  }
  if (a.spring > 0) {
    const cv = keep(ctx.createConvolver()); cv.buffer = springIR(ctx);
    const g = gain(a.spring * 1.4);
    x.connect(cv); cv.connect(g); g.connect(output);
  }
  return { input, output, dispose() { for (const o of lfos) { try { o.stop(); } catch (_) { /* stopped */ } } for (const n of nodes) { try { n.disconnect(); } catch (_) { /* gone */ } } } };
}

const base = Object.fromEntries(sampler.params.map((p) => [p.id, p.def]));
const G = (set, amp, o = {}) => ({ ...base, set, amp, release: 0.9, ...o });
const PRESETS = {
  // clean
  clean: G('eguitar', 'clean'),                                     // a solid-body into a clean combo
  chorus: G('eguitar', 'chorus'),                                   // the 80s clean: compressed, chorused
  funk: G('eguitar', 'funk', { release: 0.5 }),                     // thin, bright, squashed: sixteenth-note scratching
  mute: G('eguitarmute', 'mute', { release: 0.5, tone: 5500 }),                 // muted single notes and stabs
  twang: G('eguitar', 'twang'),                                     // country: bright, with a slap echo
  surf: G('eguitar', 'surf'),                                       // drenched in spring reverb
  trem: G('eguitar', 'trem'),                                       // tremolo: swamp, soul ballads, spaghetti western
  jazz: G('jazzguitar', 'jazz', { tone: 5000 }),                    // hollow body, flatwounds, the tone rolled back
  warm: G('jazzguitar', 'warm'),                                    // the same guitar opened up: soul and R&B
  // driven
  edge: G('eguitar', 'edge'),                                       // a small amp starting to break up
  crunch: G('eguitar', 'crunch'),                                   // classic rock rhythm
  blues: G('eguitar', 'blues', { vib: 14, mono: 0 }),               // overdriven lead with a finger vibrato
  dist: G('eguitar', 'dist'),                                       // high-gain rhythm
  metal: G('eguitar', 'metal'),                                     // tight, scooped, saturated
  chug: G('eguitarmute', 'chug', { release: 0.5 }),                 // palm mutes through the same amp
  lead: G('eguitar', 'lead', { vib: 18 }),                          // singing lead: more mids, less fizz, vibrato
  fuzz: G('eguitar', 'fuzz'),                                       // 60s fuzz box
  // bass guitars through a bass rig: the picked one for rock, the fingered neck-pickup one for the old valve sounds,
  // the Jazz Bass where it should growl or go straight to the desk
  bassrock: G('pickbass', 'bassrock', { mono: 1, release: 1 }),     // picked and gritty: rock, hard rock, grunge
  bassgrind: G('pickbass', 'bassgrind', { mono: 1, release: 1 }),   // picked through a head pushed hard: punk, hardcore, metal
  basspick: G('pickbass', 'basspick', { mono: 1, release: 1 }),     // picked, clean and bright: new wave, post-punk, power pop
  basschorus: G('pickbass', 'basschorus', { mono: 1, release: 1 }), // the same with a chorus pedal: goth, dream pop, 80s ballads
  basstube: G('pbass', 'basstube', { mono: 1, release: 1 }),        // fingers into a small valve combo: 60s and 70s rock, blues, soul
  bassdub: G('pbass', 'bassdub', { mono: 1, release: 1 }),          // nothing but bottom: dub, roots reggae, trip-hop
  bassfunk: G('ebass', 'bassdi', { mono: 1, release: 1 }),          // the Jazz Bass direct and compressed: funk, disco, 80s pop
  bassfuzz: G('ebass', 'bassfuzz', { mono: 1, release: 1 }),        // fuzz bass: doom, stoner, psych
};

export default {
  id: 'guitar', name: 'Electric guitar', family: 'Recorded instruments', micro: true, perPreset: true, drums: false,
  blurb: 'Real electric guitars recorded direct, through a modelled amplifier and speaker: clean, chorus, funk, twang, surf, jazz, crunch, high gain, lead and fuzz.',
  params: sampler.params, presets: PRESETS,
  async init(ctx, params) { await sampler.init(ctx, params); },
  create(ctx, out, init = {}) {
    const p = { ...PRESETS.clean, ...init };
    const amp = buildAmp(ctx, AMPS[p.amp] || AMPS.clean);
    amp.output.connect(out);
    const inst = sampler.create(ctx, amp.input, p);
    // the compressor looks 6 ms ahead, which makes everything through it 6 ms late: notes are sent that much early
    const lead = (AMPS[p.amp] || AMPS.clean).comp > 0 ? 0.006 : 0, early = (t) => (t == null ? t : Math.max(ctx.currentTime, t - lead));
    return { ...inst, noteOn: (n, v, t) => inst.noteOn(n, v, early(t)), noteOff: (n, t) => inst.noteOff(n, early(t)), dispose() { inst.dispose(); amp.dispose(); try { amp.output.disconnect(); } catch (_) { /* gone */ } } };
  },
};
