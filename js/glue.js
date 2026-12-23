// The glue: what a mixing desk's bus compressor does, twice. Once on the drums and percussion together, blended with the
// untouched drums so that their hits keep their front, and once on the whole band.
//
// A compressor with a fixed threshold does nothing to a quiet style and flattens a loud one, and these songs differ by 10 dB
// before they get here. So the threshold hangs a set distance from the song's own running level (about eight seconds of it),
// and every style is held about as firmly. What makes it glue and not pumping:
//   - it listens above 100 Hz, so the kick and the bass do not push the rest of the band down;
//   - it is slow enough to let a drum hit's front through, and holds what rings after it;
//   - it lets go in two stages: a short peak is forgotten in a tenth of a second, a loud passage over a second or more;
//   - on the drums, the few thousandths of a second that get through in front of it are rounded off softly, as tape does,
//     instead of being left for the limiter, which would duck the whole band for them;
//   - what it takes off on average it gives back, so it changes the shape of the mix and not its loudness.
// `level` leans a song's overall loudness part of the way to a common one, which the radio needs.
export const GLUE = `
const db = (x) => 10 * Math.log10(x + 1e-12);
registerProcessor('mutt-glue', class extends AudioWorkletProcessor {
  constructor(o) {
    super(); const p = this.p = { off: -2, ratio: 2, knee: 8, attack: 0.02, release: 0.12, hold: 1.1, rms: 0.008, hp: 100, mix: 1, clip: 0, level: 0, target: -15, start: -20, ...(o.processorOptions || {}) };
    this.ref = Math.pow(10, p.start / 10); this.ms = 0; this.fast = 0; this.slow = 0; this.mean = 0; this.gain = 1; this.lp = [0, 0]; this.lp2 = [0, 0]; this.lean = 0; this.n = 0; this.heard = 0; this.sum = 0; this.top = 0;
    this.port.onmessage = (e) => { if (e.data === 'stat') this.port.postMessage({ mean: this.sum / Math.max(1, this.n), top: this.top, lean: this.lean, ref: db(this.ref) }); };
  }
  process(ins, outs) {
    const i = ins[0], o = outs[0]; if (!i.length) { for (const c of o) c.fill(0); return true; }
    const L = i[0], R = i[1] || i[0], OL = o[0], OR = o[1] || o[0], p = this.p, N = L.length, B = 16, dt = B / sampleRate, k = 1 - Math.exp(-6.2832 * p.hp / sampleRate), m = 1 - Math.exp(-1 / (p.rms * sampleRate));
    const A = 1 - Math.exp(-dt / p.attack), F = 1 - Math.exp(-dt / p.release), S = 1 - Math.exp(-dt / p.hold), SA = 1 - Math.exp(-dt / 0.35), slope = 1 - 1 / p.ratio;
    for (let b = 0; b < N; b += B) {
      for (let j = b; j < b + B; j++) {
        this.lp[0] += k * (L[j] - this.lp[0]); this.lp[1] += k * (R[j] - this.lp[1]); const x = L[j] - this.lp[0], y = R[j] - this.lp[1];
        this.lp2[0] += k * (x - this.lp2[0]); this.lp2[1] += k * (y - this.lp2[1]); const u = x - this.lp2[0], v = y - this.lp2[1];
        this.ms += m * ((u * u + v * v) / 2 - this.ms);
      }
      const l = db(this.ms);
      if (l > -58) { this.heard += dt; const q = 1 - Math.exp(-dt / Math.min(8, 1.5 + this.heard)); this.ref += q * (this.ms - this.ref); }      // finds the level sooner at the start
      const r = Math.max(-34, Math.min(-10, db(this.ref))), over = l - (r + p.off), half = p.knee / 2;
      const want = over <= -half ? 0 : slope * (over >= half ? over : (over + half) ** 2 / (2 * p.knee));
      this.fast += (want > this.fast ? A : F) * (want - this.fast);
      this.slow += (want > this.slow ? SA : S) * (want - this.slow);
      const gr = Math.max(this.fast, this.slow);
      if (l > -58) { this.mean += dt / 6 * (gr - this.mean); this.lean += dt / 6 * (Math.max(-3, Math.min(3, p.level * (p.target - r))) - this.lean); this.n++; this.sum += gr; this.top = Math.max(this.top, gr); }
      const to = Math.pow(10, (this.mean + this.lean - gr) / 20), step = (to - this.gain) / B;
      // straight up to half of c, then bending towards c
      const c = p.clip ? Math.pow(10, (r + p.clip) / 20) : 0, h = c / 2, round = (x) => { const a = Math.abs(x); return a < h ? x : Math.sign(x) * (h + h * Math.tanh((a - h) / h)); };
      for (let j = b; j < b + B; j++) { this.gain += step; const g = 1 - p.mix + p.mix * this.gain; OL[j] = c ? round(L[j] * g) : L[j] * g; OR[j] = c ? round(R[j] * g) : R[j] * g; }
    }
    return true;
  }
});`;

// the two of them, by band. The 16-bit band is drier and spikier, so its drums are held a little harder.
export const DRUMS = { 16: { off: 0, ratio: 3, knee: 6, attack: 0.004, release: 0.09, hold: 0.25, rms: 0.003, hp: 60, mix: 0.7, clip: 13, start: -26 }, studio: { off: 0, ratio: 3, knee: 6, attack: 0.006, release: 0.1, hold: 0.3, rms: 0.003, hp: 60, mix: 0.6, clip: 14, start: -26 } };
export const BAND = { 16: { off: -4, ratio: 2.2, clip: 16, level: 0.6, target: -19 }, studio: { off: -4, ratio: 2, clip: 16, level: 0.6, target: -19 } };
export const MAKEUP = 1.45;      // into the limiter: about what the plain compressor before it added by itself
export const glue = (ctx, options) => new AudioWorkletNode(ctx, 'mutt-glue', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit', processorOptions: options });
