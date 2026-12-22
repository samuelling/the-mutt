// Sound: loads the instruments a song asks for, wires them into a small mixer, and plays or renders it.
// Instruments are MEGAjam's library (plus Acoustic and Pluck), all behind the same five calls:
//   create(ctx, out, params, env) -> { noteOn(note, vel, t), noteOff(note, t), set(id, v, t), allOff(t), dispose() }
import { LEVELS as LEVELS16 } from './levels.js';
import { LEVELS as LEVELS_STUDIO } from './levels_studio.js';
import { sixteen } from './sixteen.js';
import { mulberry } from './rng.js';

export const SR = 48000;
// The band plays through the 16-bit console sampler (instruments/spc.js, mapped by js/sixteen.js). The instruments
// it was sampled from are still here and can be heard with ?sound=studio in the address; tools/spc_render.cjs uses
// that to make the bank. Their mix is no longer looked after.
import { SOUND } from './sound.js';
export { SOUND };
const LOOKAHEAD = 0.32;                                       // seconds of notes handed to the instruments ahead of time
const BASE = new URL('../', import.meta.url).href;            // site root (instruments/ sits beside js/)
const defs = new Map();                                        // instrument id -> Promise<definition>
const inited = new WeakMap();                                  // ctx -> Map(key -> Promise)

const ACOUSTIC = { dreadnought: 'strum', parlor: 'fingerstyle', classical: 'nylon' };
// trims by ear-free rule of thumb for each role, before the genome's own levels
const ROLE_GAIN = { drums: 0.8, perc: 0.7, bass: 0.45, comp: 0.8, lead: 0.95, pad: 0.55 };
const REV_SEND = { drums: 0.22, perc: 0.45, bass: 0.04, comp: 0.6, lead: 0.8, pad: 1 };
const DLY_SEND = { drums: 0.06, perc: 0.2, bass: 0, comp: 0.45, lead: 0.85, pad: 0.2 };

function loadDef(id) {
  if (!defs.has(id)) {
    defs.set(id, (async () => {
      if (EXTERNAL[id]) {
        const base = BASE + 'instruments/' + id + '/';
        const mod = await import(base + 'megajam/' + id + '.js');
        return { id, ...(await mod.default(EXTERNAL[id].arg, { base })) };
      }
      const mod = await import(`${BASE}instruments/${id}.js`);
      return mod.default;
    })());
  }
  return defs.get(id);
}

// Sam's own physically modelled instruments, run through their MEGAjam adapters. Their hands (strumming, rolling)
// run on a live clock, so an offline render substitutes the plucked-string model.
const EXTERNAL = {
  acoustic: { arg: 'guitar', preset: (p) => ACOUSTIC[p] || 'strum', extra: { sync: 0, reverb: 0.35, humanize: 0.5 }, offline: (p) => ['pluck', p === 'classical' ? 'nylon' : 'clean'] },
  banjo: { arg: 'banjo', preset: (p) => p, extra: { sync: 1, reverb: 0.3 }, offline: () => ['pluck', 'banjo'] },
};
function paramsFor(def, id, preset) {
  if (EXTERNAL[id]) { const d = {}; for (const q of def.params || []) d[q.id] = q.def; return { ...d, ...(def.presets[EXTERNAL[id].preset(preset)] || {}), ...EXTERNAL[id].extra }; }
  const p = def.presets || {}, out = {};
  for (const q of def.params || []) out[q.id] = q.def;
  if (!p[preset] && Object.keys(p).length) console.warn('unknown preset', id + ':' + preset);
  return { ...out, ...(p[preset] || p[Object.keys(p)[0]] || {}) };
}

function impulse(ctx, seconds) {
  const sr = ctx.sampleRate, n = Math.floor(sr * seconds), buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const r = mulberry(4242 + ch * 77), d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, env = Math.pow(1 - t, 2.2) * (i < sr * 0.004 ? i / (sr * 0.004) : 1);
      const x = (r() * 2 - 1) * env;
      lp += (0.25 + 0.7 * (1 - t)) * (x - lp);                 // the tail darkens as it decays
      d[i] = lp * 0.9;
    }
  }
  return buf;
}
function driveCurve(k) {
  const n = 2048, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * (1 + k * 6)) / Math.tanh(1 + k * 6); }
  return c;
}
function crushCurve(levels) {
  const n = 4096, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.round(x * levels) / levels; }
  return c;
}

// One Rig per AudioContext per song family: tracks (instrument instances), role buses, effects, master.
export class Rig {
  constructor(ctx, { offline = false } = {}) {
    this.ctx = ctx; this.offline = offline; this.tracks = new Map(); this.bpm = 120; this.t0 = 0;
    this.sound = SOUND;                                            // a rig plays one band for its whole life (js/sound.js)
    const c = ctx;
    this.master = c.createGain(); this.master.gain.value = 0.95; this.fader = c.createGain();
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 3; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.12;
    // the limiter takes 2 ms to act, and a hard drum hit got through it at up to 1.12 of full scale. A last stage
    // that is a straight wire below 0.8 and rounds the rest off under 1.0 catches what the limiter is late for.
    const clip = c.createWaveShaper(); { const n = 2049, k = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 4 - 2, a = Math.abs(x); k[i] = a < 0.8 ? x : Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2)); } clip.curve = k; clip.oversample = '2x'; }
    const drive2 = c.createGain(); drive2.gain.value = 0.5; const back = c.createGain(); back.gain.value = 1;
    const glue = c.createDynamicsCompressor(); glue.threshold.value = -16; glue.knee.value = 12; glue.ratio.value = 2.5; glue.attack.value = 0.02; glue.release.value = 0.25;
    this.shelf = c.createBiquadFilter(); this.shelf.type = 'highshelf'; this.shelf.frequency.value = 3500; this.shelf.gain.value = 0;
    this.lofiLP = c.createBiquadFilter(); this.lofiLP.type = 'lowpass'; this.lofiLP.frequency.value = 20000; this.lofiLP.Q.value = 0.5;
    this.lofiHP = c.createBiquadFilter(); this.lofiHP.type = 'highpass'; this.lofiHP.frequency.value = 28;
    this.crush = c.createWaveShaper(); this.crush.curve = crushCurve(40); this.crushWet = c.createGain(); this.crushWet.gain.value = 0; this.crushDry = c.createGain();
    this.drive = c.createWaveShaper(); this.drive.curve = driveCurve(0.35); this.drive.oversample = '2x';
    this.driveWet = c.createGain(); this.driveWet.gain.value = 0; this.driveDry = c.createGain();
    this.pre = c.createGain(); this.pre.gain.value = 0.5;      // headroom, so the limiter catches peaks instead of flattening everything
    // pre -> drive (wet/dry) -> crush (wet/dry) -> lofi filters -> shelf -> glue -> limiter -> soft clip -> master
    const afterDrive = c.createGain(), afterCrush = c.createGain();
    this.pre.connect(this.driveDry).connect(afterDrive); this.pre.connect(this.drive).connect(this.driveWet).connect(afterDrive);
    afterDrive.connect(this.crushDry).connect(afterCrush); afterDrive.connect(this.crush).connect(this.crushWet).connect(afterCrush);
    afterCrush.connect(this.lofiLP).connect(this.lofiHP).connect(this.shelf).connect(glue).connect(lim).connect(drive2).connect(clip).connect(back).connect(this.fader).connect(this.master).connect(c.destination);
    this.out = this.master;
    // effects
    this.revOut = c.createGain(); this.revOut.gain.value = 0.9;
    if (this.sound === '16') {
      // the console's one effect: an echo of about an eighth of a second that feeds back through a low-pass (its
      // 8-tap filter), which is what stood in for reverb. The two sides are set a little apart for width.
      this.rev = c.createGain();
      const merge = c.createChannelMerger(2);
      [0.128, 0.160].forEach((d, ch) => {
        const dl = c.createDelay(0.5); dl.delayTime.value = d;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.5;
        const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
        const fb = c.createGain(); fb.gain.value = 0.52;
        this.rev.connect(dl).connect(lp).connect(hp); hp.connect(fb).connect(dl); hp.connect(merge, 0, ch);
      });
      merge.connect(this.revOut).connect(this.pre);
    } else { this.rev = c.createConvolver(); this.rev.buffer = impulse(c, 2.6); this.rev.connect(this.revOut).connect(this.pre); }
    this.dly = c.createDelay(2); this.dlyFb = c.createGain(); this.dlyFb.gain.value = 0.42; this.dlyLP = c.createBiquadFilter(); this.dlyLP.type = 'lowpass'; this.dlyLP.frequency.value = 2800;
    this.dly.connect(this.dlyLP).connect(this.dlyFb).connect(this.dly); this.dlyLP.connect(this.pre); this.dlyLP.connect(this.rev);
    // the kick ducks everything that isn't drums
    this.pump = c.createGain(); this.pump.connect(this.pre); this.pumpDepth = 0;
    this.bus = {};
    for (const role of Object.keys(ROLE_GAIN)) {
      const g = c.createGain(); g.gain.value = ROLE_GAIN[role];
      const rs = c.createGain(); rs.gain.value = 0; const ds = c.createGain(); ds.gain.value = 0;
      g.connect(role === 'drums' || role === 'perc' ? this.pre : this.pump); g.connect(rs).connect(this.rev); g.connect(ds).connect(this.dly);
      this.bus[role] = { g, rs, ds };
    }
    this.env = { audioTime: (ms) => ms / 1000, roomTime: (t) => t * 1000, bpm: () => this.bpm, beatAt: (ms) => (ms / 1000 - this.t0) * this.bpm / 60, timeOf: (beat) => (this.t0 + beat * 60 / this.bpm) * 1000 };
  }

  // make sure every track of the song has a live instrument; returns when all are ready
  async ensure(song, onProgress) {
    this.bpm = song.bpm; this.barBeats = song.beatsPerBar || 4; this.tuning = song.tuning ? song.tuning.cents : null;
    this.dly.delayTime.value = Math.min(1.9, 0.75 * 60 / song.bpm);
    const want = Object.values(song.tracks).filter((t) => !this.tracks.has(t.id));
    let done = 0;
    await Promise.all(want.map(async (t) => {
      let [id, preset] = t.role === 'perc' && !t.inst.includes(':') ? ['pads', t.inst] : t.inst.split(':');
      let voiced = null;
      const asked = (id === 'pads' ? 'pads' : id) + ':' + preset;                       // levels are kept by the instrument the style asked for
      if (this.sound === '16') { voiced = sixteen(t.role, t.inst); id = 'spc'; preset = voiced.preset; }
      if (EXTERNAL[id] && this.offline) [id, preset] = EXTERNAL[id].offline(preset);   // their hands run on a live clock
      let def, inst = null;
      try {
        def = await loadDef(id);
        const params = voiced ? { ...paramsFor(def, id, preset), ...voiced.params } : paramsFor(def, id, preset);
        if (def.init) {
          let m = inited.get(this.ctx); if (!m) { m = new Map(); inited.set(this.ctx, m); }
          const k = id + (id === 'pads' || def.perPreset ? ':' + preset : '');
          if (!m.has(k)) m.set(k, Promise.resolve(def.init(this.ctx, params)));
          await m.get(k);
        }
        const g = this.ctx.createGain();
        const lk = this.sound === '16' ? asked : (id === 'pads' ? 'pads' : id) + ':' + preset, LEVELS = this.sound === '16' ? LEVELS16 : LEVELS_STUDIO;
        g.gain.value = (LEVELS[t.role + '|' + lk] ?? LEVELS[lk] ?? 1);           // a part's own trim where it has one (tools/calibrate.cjs)
        g.connect(this.bus[t.role].g);
        // every instrument passes a 24 Hz high-pass on its way in: several models leave a standing offset while a
        // note sounds (an electric piano's pickup, a pulse wave), which eats headroom and thumps at note edges
        const dcb = this.ctx.createBiquadFilter(); dcb.type = 'highpass'; dcb.frequency.value = 24; dcb.Q.value = 0.707; dcb.connect(g);
        inst = def.create(this.ctx, dcb, params, this.env);
        this.tracks.set(t.id, { inst, g, role: t.role, drums: !!def.drums || t.role === 'drums' || t.role === 'perc', micro: !!def.micro, id, preset });
      } catch (e) {
        console.warn('instrument failed', t.inst, e);
        this.tracks.set(t.id, { inst: { noteOn() {}, noteOff() {}, set() {}, allOff() {}, dispose() {} }, role: t.role, failed: true });
      }
      onProgress && onProgress(++done, want.length, t.inst);
    }));
  }

  // one note. when = AudioContext time of beat 0
  // deferOff: hand the note's end back to the caller instead of posting it now. The live player posts ends
  // only as they come due, so stopping leaves no far-future note-offs behind to cut the next run's notes.
  play(e, when, deferOff = false) {
    const tr = this.tracks.get(e.tr); if (!tr) return null;
    const spb = 60 / this.bpm, t = when + e.t * spb;
    const n = tr.micro && this.tuning ? e.n + this.tuning[e.n % 12] / 100 : e.n;      // non-equal tunings, on instruments that take them
    tr.inst.noteOn(n, Math.max(1, Math.min(127, Math.round(e.v * 127))), t, t * 1000);
    let off = null;
    if (!tr.drums) { const tOff = t + Math.max(0.03, e.d * spb); if (deferOff) off = { inst: tr.inst, n, t: tOff }; else tr.inst.noteOff(n, tOff, tOff * 1000); }
    if (tr.role === 'drums' && e.n === 36 && this.pumpDepth > 0.02) {
      const p = this.pump.gain, d = this.pumpDepth;
      p.setValueAtTime(1, t); p.linearRampToValueAtTime(1 - d, t + 0.012); p.setTargetAtTime(1, t + 0.03, 0.09 * Math.min(1.5, 120 / this.bpm));
    }
    return off;
  }

  // a section's mix and effects, glided in at time t
  section(sec, t, fast = false) {
    const k = fast ? 0.02 : 0.25, f = sec.fx, c = this.ctx;
    const tt = Math.max(t, c.currentTime);
    // with no drum kit there is nothing to sit under: bring the rest up
    const lift = sec.on && !sec.on.drums ? 2 : 1;
    for (const role of Object.keys(this.bus)) {
      const b = this.bus[role], lvl = sec.lvl[role] ?? 0.6;
      const trim = Math.pow(10, ((sec.trim && sec.trim[role]) || 0) / 20);      // the measured correction for this part (js/mixes.js)
      b.g.gain.setTargetAtTime(ROLE_GAIN[role] * (0.25 + 0.95 * lvl) * trim * (role === 'drums' ? 1 : lift), tt, k);
      b.rs.gain.setTargetAtTime(REV_SEND[role] * f.rev * 0.9, tt, k);
      b.ds.gain.setTargetAtTime(DLY_SEND[role] * f.delay * 0.7, tt, k);
    }
    this.dlyFb.gain.setTargetAtTime(0.25 + 0.4 * f.delay, tt, k);
    this.driveWet.gain.setTargetAtTime(Math.min(0.55, f.drive * 0.6), tt, k); this.driveDry.gain.setTargetAtTime(1 - Math.min(0.5, f.drive * 0.5), tt, k);
    this.crushWet.gain.setTargetAtTime(f.lofi > 0.55 ? (f.lofi - 0.55) * 1.2 : 0, tt, k); this.crushDry.gain.setTargetAtTime(f.lofi > 0.55 ? 1 - (f.lofi - 0.55) * 1.2 : 1, tt, k);
    this.lofiLP.frequency.setTargetAtTime(20000 * Math.pow(0.11, f.lofi), tt, k);
    this.lofiHP.frequency.setTargetAtTime(28 + 30 * f.lofi * f.lofi, tt, k);        // a cassette loses its bottom below about 60 Hz, not the bass line (290 Hz at first; at 90 a bass still needed 8 dB)
    this.shelf.gain.setTargetAtTime((f.bright - 0.5) * 14 + (f.tilt || 0), tt, k);
    this.pumpDepth = f.pump * 0.7;
    // a song that fades goes down at the desk, so a chord that is already ringing goes down with the rest
    const m = this.fader.gain; m.cancelScheduledValues(tt);
    if (sec.fade) { const dur = ((sec.len || sec.bars * this.barBeats) * 60) / this.bpm; m.setValueAtTime(1, tt); m.setTargetAtTime(0, tt + dur * 0.1, dur * 0.3); } else m.setTargetAtTime(1, tt, 0.02);
  }

  allOff(t, later = false) { for (const tr of this.tracks.values()) { try { tr.inst.allOff(t ?? this.ctx.currentTime); } catch (e) { /* ignore */ } } if (!later) { this.pump.gain.cancelScheduledValues(0); this.pump.gain.setValueAtTime(1, this.ctx.currentTime); } }
  dispose() { for (const tr of this.tracks.values()) { try { tr.inst.dispose(); } catch (e) { /* ignore */ } } this.tracks.clear(); try { this.master.disconnect(); } catch (e) { /* ignore */ } }
}

// ---- live player with a look-ahead scheduler
export class Player {
  constructor() { this.ctx = null; this.rig = null; this.song = null; this.playing = false; this.idx = 0; this.t0 = 0; this.secIdx = -1; this.onTick = null; this.onEnd = null; this.onLoad = null; this.offs = []; this.quietUntil = 0; }
  async ready() {
    if (!this.ctx) { // 48 kHz on purpose: it is the rate the borrowed instruments are tested at (Tapestry's flute and vibes go silent at 44.1 kHz)
      this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback', sampleRate: SR }); this.rig = new Rig(this.ctx); }
    if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => {});
  }
  get beat() { return this.playing ? Math.max(0, (this.ctx.currentTime - this.t0) * this.song.bpm / 60) : this.pausedBeat || 0; }
  async load(song) {
    await this.ready();
    await this.rig.ensure(song, this.onLoad);
    const wasPlaying = this.playing, at = this.beat, tempoChanged = this.song && this.song.bpm !== song.bpm;
    this.song = song;
    if (wasPlaying) {
      // swap the song under the playhead: keep the position (in beats), drop what was queued, carry on
      const b = Math.min(at, song.beats - 0.01);
      if (tempoChanged) { const start = this.hush() + 0.03; this.unhush(start); this.t0 = start - b * 60 / song.bpm; this.rig.t0 = this.t0; }
      this.rig.bpm = song.bpm;
      const horizon = b + (LOOKAHEAD) * song.bpm / 60;
      this.idx = song.events.findIndex((e) => e.t >= (tempoChanged ? b : horizon)); if (this.idx < 0) this.idx = song.events.length;
      this.secIdx = -1;
    }
  }
  async play(fromBeat = 0) {
    if (!this.song) return;
    await this.ready();
    this.stop(true);
    const s = this.song, spb = 60 / s.bpm;
    // never start inside the quiet window a stop leaves behind, or its closing all-notes-off would cut the new notes
    const start = Math.max(this.ctx.currentTime + 0.12, this.quietUntil + 0.03);
    this.unhush(start);
    this.t0 = start - fromBeat * spb;
    this.rig.t0 = this.t0;
    this.idx = s.events.findIndex((e) => e.t >= fromBeat - 1e-6); if (this.idx < 0) this.idx = s.events.length;
    this.secIdx = -1; this.playing = true;
    this.timer = setInterval(() => this.pump(), 40); this.pump();
  }
  pump() {
    if (!this.playing) return;
    const s = this.song, spb = 60 / s.bpm, now = this.ctx.currentTime, until = (now + LOOKAHEAD - this.t0) / spb;
    // section mix
    const b = (now - this.t0) / spb;
    let si = 0; for (let i = 0; i < s.sections.length; i++) if (s.sections[i].beat0 <= b + 0.3) si = i;
    if (si !== this.secIdx) { this.rig.section(s.sections[si], this.t0 + s.sections[si].beat0 * spb, this.secIdx < 0); this.secIdx = si; }
    while (this.idx < s.events.length && s.events[this.idx].t < until) {
      const e = s.events[this.idx++];
      if (this.t0 + e.t * spb >= now - 0.02) { const off = this.rig.play(e, this.t0, true); if (off) this.offs.push(off); }
    }
    // note ends, posted only as they come due
    if (this.offs.length) this.offs = this.offs.filter((o) => { if (o.t >= now + LOOKAHEAD) return true; o.inst.noteOff(o.n, o.t, o.t * 1000); return false; });
    this.onTick && this.onTick(b, si);
    if (b > s.beats + 3 * (s.bpm / 60)) { this.stop(); this.onEnd && this.onEnd(); }
  }
  // Silence everything, including notes already handed to the instruments for the next LOOKAHEAD seconds: close
  // the output, release what sounds now, and release again once those queued notes have started. Returns the time
  // the quiet window ends.
  hush() {
    const now = this.ctx.currentTime, g = this.rig.master.gain;
    this.offs = [];
    g.cancelScheduledValues(now); g.setTargetAtTime(0, now, 0.02);
    this.rig.allOff(now);
    if (this.playing || this.quietUntil > now) { this.quietUntil = Math.max(this.quietUntil, now + LOOKAHEAD + 0.05); this.rig.allOff(this.quietUntil, true); }
    return Math.max(now, this.quietUntil);
  }
  // The band changed (js/sound.js): a new rig on the same context, and the song carries on from the same beat. The
  // old rig is let go once the notes already handed to it have been released.
  async resound(song) {
    if (!this.ctx) { this.song = song; return; }
    const playing = this.playing, at = this.beat;
    this.stop(true);
    const old = this.rig; this.rig = new Rig(this.ctx); this.song = null;
    setTimeout(() => old.dispose(), (LOOKAHEAD + 0.5) * 1000);
    if (song) { await this.load(song); if (playing) await this.play(Math.min(at, song.beats - 0.01)); }
  }
  unhush(at) { const g = this.rig.master.gain; g.setTargetAtTime(0.95, Math.max(this.ctx.currentTime, at - 0.02), 0.008); }
  stop(silent) {
    if (this.timer) clearInterval(this.timer); this.timer = null;
    if (this.rig) this.hush();
    if (this.playing) this.pausedBeat = 0;
    this.playing = false;
    if (!silent && this.onTick) this.onTick(0, 0);
  }
}

// ---- offline render -> AudioBuffer (and WAV)
export async function renderSong(song, { sampleRate = SR, seconds, onProgress } = {}) {
  const dur = Math.min(seconds || song.seconds, 600);
  const ctx = new OfflineAudioContext(2, Math.ceil(dur * sampleRate), sampleRate);
  const rig = new Rig(ctx, { offline: true });
  await rig.ensure(song, onProgress);
  const spb = 60 / song.bpm, t0 = 0.05;
  rig.t0 = t0;
  song.sections.forEach((sec, i) => rig.section(sec, t0 + sec.beat0 * spb, i === 0));
  for (const e of song.events) { if (t0 + e.t * spb < dur - 0.05) rig.play(e, t0); }
  // offline rendering runs faster than the worklets' message queues: pause one block in so every timestamped
  // note has reached its instrument before the render races ahead (the same hold MEGAjam uses for bounces)
  const hold = ctx.suspend(256 / sampleRate).then(async () => { await new Promise((r) => setTimeout(r, Math.min(2500, 120 + song.events.length / 20))); ctx.resume(); });
  const buf = await ctx.startRendering(); await hold;
  rig.dispose();
  return buf;
}

export function wavBlob(buf) {
  const n = buf.length, ch = buf.numberOfChannels, sr = buf.sampleRate, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const d = []; for (let c = 0; c < ch; c++) d.push(buf.getChannelData(c));
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const x = Math.max(-1, Math.min(1, d[c][i])); out.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7FFF, true); o += 2; }
  return new Blob([out.buffer], { type: 'audio/wav' });
}
