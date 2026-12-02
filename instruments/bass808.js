// 808 Bass: the trap and drill bass, which is the 808's kick drum tuned to the bass line. A sine whose pitch drops
// from above at the strike (the kick's punch), decaying slowly, pushed into saturation so its harmonics carry it on
// small speakers, and one voice that glides when a new note lands before the last has died (the trap slide).
// Same five-call contract as the other instruments; sample-accurate and deterministic in an AudioWorklet.

const NAME = 'mutt-808bass-1';
const PARAMS = [
  { id: 'decay', name: 'Decay', min: 0.15, max: 6, def: 1.8, unit: 's', curve: 'exp' },
  { id: 'punch', name: 'Punch (pitch drop at the strike)', min: 0, max: 24, def: 12, unit: 'st' },
  { id: 'punchT', name: 'Punch time', min: 0.003, max: 0.08, def: 0.018, unit: 's', curve: 'exp' },
  { id: 'click', name: 'Click', min: 0, max: 1, def: 0.2 },
  { id: 'drive', name: 'Saturation', min: 0, max: 1, def: 0.35 },
  { id: 'glide', name: 'Slide time', min: 0, max: 0.3, def: 0.07, unit: 's' },
  { id: 'release', name: 'Release', min: 0.01, max: 1, def: 0.06, unit: 's', curve: 'exp' },
  { id: 'level', name: 'Level', min: 0, max: 1, def: 0.8, cc: 7 },
];
const P = (o) => ({ ...Object.fromEntries(PARAMS.map((p) => [p.id, p.def])), ...o });
const PRESETS = {
  808: P({}),
  long: P({ decay: 3.5, punch: 10, drive: 0.3, glide: 0.09 }),
  dist: P({ decay: 2, punch: 14, drive: 0.8, click: 0.3 }),
  short: P({ decay: 0.55, punch: 16, drive: 0.4, click: 0.35, glide: 0.04 }),
};

const PROCESSOR = `
const TAU = Math.PI * 2;
class Bass808 extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.p = Object.assign({}, o.processorOptions.params);
    this.q = []; this.on = false; this.gate = false; this.note = 36; this.cur = 36; this.ph = 0; this.env = 0; this.t = 0; this.rel = 1; this.click = 0; this.vel = 1; this.lp = 0; this.dc = 0; this.dcx = 0;
    this.port.onmessage = (e) => { this.q.push(e.data); this.q.sort((a, b) => a.frame - b.frame); };
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, p = this.p, sr = sampleRate;
    const dK = Math.exp(-6.9 / (p.decay * sr)), rK = Math.exp(-1 / (p.release * sr * 0.3)), gK = p.glide > 0.001 ? 1 - Math.exp(-1 / (p.glide * sr * 0.3)) : 1;
    const drv = 1 + 6 * p.drive, drvN = 1 / Math.tanh(drv);
    for (let i = 0; i < n; i++) {
      const frame = currentFrame + i;
      while (this.q.length && this.q[0].frame <= frame) {
        const m = this.q.shift();
        if (m.type === 'on') {
          const legato = this.on && this.env > 0.05 && (this.gate || this.rel > 0.3);   // still sounding, or let go a moment ago
          this.note = m.note; this.vel = 0.3 + 0.7 * m.vel / 127; this.gate = true; this.on = true; this.rel = 1;
          if (!legato) { this.cur = m.note; this.t = 0; this.env = 1; this.click = p.click; this.ph = 0; }   // a fresh strike; otherwise slide
        } else if (m.type === 'off') { if (m.note === this.note) this.gate = false; }
        else if (m.type === 'alloff') this.gate = false;
        else if (m.type === 'set') this.p[m.id] = m.value;
      }
      if (!this.on) { L[i] = 0; if (R !== L) R[i] = 0; continue; }
      this.t++;
      this.cur += (this.note - this.cur) * gK;
      const punch = p.punch * Math.exp(-this.t / (p.punchT * sr));
      const f = 440 * Math.pow(2, (this.cur + punch - 69) / 12);
      this.ph += f / sr; if (this.ph >= 1) this.ph -= 1;
      this.env *= dK; if (!this.gate) { this.rel *= rK; if (this.rel < 1e-4) { this.on = false; } }
      let x = Math.sin(TAU * this.ph) * this.env * this.rel * this.vel;
      if (this.click > 0.0005) { x += this.click * (this.t < 30 ? 1 - this.t / 30 : 0) * this.vel; this.click *= 0.99; }
      x = Math.tanh(drv * x) * drvN;
      const y = x - this.dcx + 0.9995 * this.dc; this.dcx = x; this.dc = y;
      const o = y * p.level * 0.85;
      L[i] = o; if (R !== L) R[i] = o;
    }
    return true;
  }
}
registerProcessor('${NAME}', Bass808);
`;

export default {
  id: 'bass808', name: '808 Bass', family: 'Tuned kick bass', drums: false, micro: true, params: PARAMS, presets: PRESETS,
  blurb: 'The 808 kick played as a bass line: a punchy pitch drop, a long saturated sine, and slides between notes.',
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
      noteOff(note, t) { node.port.postMessage({ type: 'off', note, frame: fr(t) }); },
      set(id, value, t) { node.port.postMessage({ type: 'set', id, value, frame: fr(t) }); },
      allOff(t) { node.port.postMessage({ type: 'alloff', frame: fr(t) }); },
      dispose() { try { node.port.postMessage({ type: 'alloff', frame: 0 }); node.disconnect(); } catch (e) { /* gone */ } },
    };
  },
};
