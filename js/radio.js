// Mutt radio: an endless mix that wanders the planet.
//
// A station is a seed. The seed draws a route through the styles by where they are at home (js/atlas.js), and the matrix
// never holds still: each style on the route takes the eight columns from the one before it, one at a time and in its own
// order, and has lost them all again two stops later. So two to four styles are in the matrix at any moment, and no column
// ever changes hands faster than its pins can slide.
//
// Time runs in stops (phi): style k starts to arrive at phi = k. The music is written in legs of about a quarter of a
// minute by the ordinary composer (js/compose.js, with its second argument). Every leg of a station has the same seed, so
// the matrix at the end of one leg and the start of the next ask for the same notes: the odds slide, nothing is cut.
import { u, n, clamp, pickMap, pick, hex8 } from './rng.js';
import { GENRE, GENRES } from './genres.js';
import { GROUP_IDS, genomeAt } from './blend.js';
import { METERS } from './theory.js';
import { compose } from './compose.js';
import { isBlues } from './harmony.js';
import { breed, cross, isMutt, placeOf } from './mutts.js';

export const PACES = { quick: ['Quick', 45], steady: ['Steady', 90], slow: ['Slow', 180] };      // seconds from one stop to the next
const SPREAD = 1.3, SLIDE = 0.3, HOLD = 0.45;      // in stops: how long a style takes to arrive in all columns, how long one column slides, the least it is held
const START = 0.92;                                 // the station opens on one style, with the second about to arrive
const STRAYS = 0.6, PAST = 14;                     // mutt radio: how many of the stops are strays, and how many stops back the other parent may have come through
const MEMORY = 70;                                  // stops before a style may come round again
const RHYTHM = ['drums', 'feel', 'bass'], NOTES = ['harmony', 'comp', 'melody'];

const rad = Math.PI / 180;
export function km(a, b) {
  const [, la, lo] = placeOf(a), [, lb, lp] = placeOf(b);
  const x = Math.sin(((lb - la) * rad) / 2) ** 2 + Math.cos(la * rad) * Math.cos(lb * rad) * Math.sin(((lp - lo) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(x)));
}
const wrap = (d) => ((d + 540) % 360) - 180;
const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const octave = (x) => Math.abs(x - Math.round(x));      // tempos an octave apart are the same pulse

// the longest stretch of a leg with no note sounding, in seconds
function hush(song) {
  let end = 0, gap = 0; for (const e of song.events) { gap = Math.max(gap, e.t - end); end = Math.max(end, e.t + e.d); }
  return (Math.max(gap, song.beats - end) * 60) / song.bpm;
}

export class Station {
  // breeds: 'mutt', where styles that meet on the way have offspring, or 'pure'. from, key: where on the route to begin and in
  // which key, for a station that changes its pace on the way. first: the style it opens on.
  constructor(seed, pace = 'steady', { breeds = 'mutt', from = START, key = null, first = null } = {}) {
    this.breeds = breeds === 'pure' ? 'pure' : 'mutt'; this.from = from; this.key = key; this.sent = [];
    this.seed = seed >>> 0; this.pace = PACES[pace] ? pace : 'steady'; this.stops = []; this.entries = []; this.plans = []; this.i = 0;
    if (first) this.put(0, first);
  }
  get code() { return hex8(this.seed); }

  // ---- the route. From each place on to one a flight of a couple of thousand kilometres away, all in all in one direction,
  // preferring styles whose pulse and meter are close to where the music is now. Now and then a long haul.
  stop(k) {
    while (this.stops.length <= k) {
      const j = this.stops.length, s = this.seed;
      if (!j) { this.stops.push(pick(s, ['home'], GENRES.map((g) => g.id))); continue; }
      const here = this.stops[j - 1], G = GENRE[here].genome, seen = new Set(this.stops.slice(-MEMORY).map((id) => GENRE[id].host || id)), way = u(s, 'heading') < 0.5 ? 1 : -1, far = u(s, 'haul', j) < 0.08 ? 7000 : 1700;
      const fams = this.stops.slice(-2).map((id) => GENRE[id].family), mt = pickMap(s, ['meter'], G.meter);
      let best = null, top = -Infinity;
      for (const g of GENRES) {
        if (seen.has(g.id)) continue;
        const d = Math.max(60, km(here, g.id)), dl = wrap(placeOf(g.id)[2] - placeOf(here)[2]) * way;
        const score = -1.5 * Math.log(d / far) ** 2 + 2.4 * Math.tanh(dl / 12) - 5 * octave(Math.log2(g.genome.tempo / G.tempo)) - (pickMap(s, ['meter'], g.genome.meter) === mt ? 0 : 0.8)
          - (fams.includes(g.family) ? 0.8 : 0) + 0.7 * n(s, 'whim', j, g.id);
        if (score > top) { top = score; best = g.id; }
      }
      this.stops.push(this.stray(j, best) || best);
    }
    return this.stops[k];
  }
  // On mutt radio the style at home where the music arrives has often had young with one that came through a while ago. Which
  // one: any of the last stops but the one before, mutts among them, so lines cross and cross again; sooner one whose
  // pulse is near, and one that the listener put on the air is the most popular.
  stray(j, local) {
    const s = this.seed; if (this.breeds !== 'mutt' || j < 2 || u(s, 'stray', j) >= STRAYS) return null;
    const past = [...new Set(this.stops.slice(Math.max(0, j - PAST), j - 1))].filter((id) => id !== local);
    if (!past.length) return null;
    const t = GENRE[local].genome.tempo, dam = pick(s, ['traveller', j], past, past.map((id) => Math.exp(-5 * octave(Math.log2(GENRE[id].genome.tempo / t))) * (isMutt(id) && !GENRE[id].host ? 4 : 1)));
    return cross(s, j, dam, local);
  }
  // when style k takes each column. Rhythm columns go close together and so do the ones that hold the notes, so for a while
  // one style's band plays another's tune.
  entry(k) {
    while (this.entries.length <= k) {
      const j = this.entries.length, e = {};
      const first = u(this.seed, 'lead', j) < 0.5 ? RHYTHM : NOTES, then = first === RHYTHM ? NOTES : RHYTHM;
      const shuffled = (a, tag) => a.slice().sort((x, y) => u(this.seed, tag, j, x) - u(this.seed, tag, j, y));
      const order = [...shuffled(first, 'ord'), ...shuffled(then, 'ord')];
      order.splice(Math.floor(u(this.seed, 'timbre', j) * 7), 0, 'timbre'); order.splice(Math.floor(u(this.seed, 'form', j) * 8), 0, 'form');
      order.forEach((c, x) => { e[c] = j ? Math.max(j + (SPREAD * x) / 7, this.entries[j - 1][c] + HOLD) : -9; });
      this.entries.push(e);
    }
    return this.entries[k];
  }
  // the matrix at a moment: the styles in it, oldest first, and how far each pin is in. A column's pins always add up to one.
  matrix(phi) {
    const rows = [];
    for (let k = Math.max(0, Math.floor(phi) - 4); k <= phi + 0.01; k++) {
      const a = this.entry(k), b = this.entry(k + 1), w = {}; let sum = 0;
      for (const c of GROUP_IDS) { w[c] = smooth((phi - a[c]) / SLIDE) - smooth((phi - b[c]) / SLIDE); if (w[c] < 1e-6) w[c] = 0; sum += w[c]; }
      if (sum > 0) rows.push({ k, genre: this.stop(k), w, share: sum / GROUP_IDS.length });
    }
    return rows;
  }
  // how far along the route the music is: 3.4 is four tenths of the way from stop 3 to stop 4
  along(phi) { let s = 0; for (const r of this.matrix(phi)) s += r.k * r.share; return s; }

  // ---- the legs. A plan is everything about a leg that does not need the notes.
  patch(phi0, phi1, bars) {
    const ks = new Set([...this.matrix(phi0), ...this.matrix(phi1), ...this.matrix((phi0 + phi1) / 2)].map((r) => r.k)), rows = [...ks].sort((a, b) => a - b).map((k) => ({ k, genre: this.stop(k), w: {} }));
    const zero = Object.fromEntries(GROUP_IDS.map((c) => [c, 0]));
    const path = (bar) => { const at = new Map(this.matrix(phi0 + (phi1 - phi0) * clamp(bar / bars)).map((r) => [r.k, r.w])); return rows.map((r) => ({ ...(at.get(r.k) || zero) })); };
    path(0).forEach((w, i) => { rows[i].w = w; });
    return { v: 1, seed: this.seed, rows, mode: 'morph', sharp: 1, mods: [], macro: 0.5, overrides: {}, path };
  }
  plan(i) {
    while (this.plans.length <= i) {
      const p = this.plans[this.plans.length - 1], s = this.seed, at = p ? p.phi1 : this.from, R = PACES[this.pace][1];
      const G = genomeAt(this.patch(at, at, 1), null).G, meter = pickMap(s, ['meter'], G.meter) || '4/4', m = METERS[meter];
      const bpm = clamp(G.tempo, 40, 220), barSec = (m.beats * 60) / bpm;
      // a leg is a phrase: a chorus of the blues, otherwise a power of two of bars that lasts 11 to 22 seconds
      let bars = isBlues(G, s) ? 12 : 8;
      if (bars === 8) { while (bars * barSec > 23 && bars > 2) bars /= 2; while (bars * barSec < 11 && bars < 16) bars *= 2; }
      const phi1 = at + (bars * barSec) / R, patch = this.patch(at, phi1, bars);
      // the speed at every bar line. When the lead passes to a style an octave away the count of beats halves or doubles,
      // which may only happen where a leg begins.
      const speed = []; let last = bpm;
      for (let b = 0; b <= bars; b++) { let t = genomeAt(patch, b, bars).G.tempo; while (t / last > 1.415) t /= 2; while (last / t > 1.415) t *= 2; speed.push(t / bpm); last = t; }
      // the key moves when the Harmony column has a new owner, mostly by a fourth or a fifth
      const own = this.matrix(at).reduce((a, r) => (r.w.harmony > a.w.harmony ? r : a)).k;
      let key = p ? p.key : this.key ?? Math.floor(u(s, 'key') * 12);
      if (p && own !== p.own) key = (key + pick(s, ['move', own], [0, 5, 7, 2, 10, 3, 9], [2, 3, 3, 1, 1, 1, 1])) % 12;
      const turn = !!p && (meter !== p.meter || Math.abs(Math.log2(bpm / p.end)) > 0.2);      // a new meter or a new count
      this.plans.push({ i: this.plans.length, phi0: at, phi1, patch, G, meter, bpm, bars, speed, end: last, own, key, turn, move: !!p && key !== p.key, since: !p || turn ? 0 : p.since + 1 });
    }
    return this.plans[i];
  }
  leg(i) {
    const p = this.plan(i), q = this.plan(i + 1), s = this.seed, main = this.matrix((p.phi0 + p.phi1) / 2).reduce((a, r) => (r.share > a.share ? r : a)).k;
    // two tunes to a stop, laid out a a b a b b
    const tune = 2 * main + [0, 0, 1, 0, 1, 1][i % 6];
    let role = 'main', energy = clamp(0.68 + 0.16 * Math.sin(i * 0.9 + 6 * u(s, 'wave')) + 0.06 * n(s, 'push', i), 0.5, 0.95), layers = { drums: 1, perc: 1, bass: 1, comp: 1, pad: 1, lead: 1 }, solo;
    if (i === 0) { role = 'intro'; energy = 0.45; layers = { ...layers, drums: 0.5, lead: p.G.cPres < 0.5 && p.G.cPad < 0.3 ? 1 : 0 }; }
    else if (q.turn && !p.turn) { role = 'break'; energy = 0.35; layers = { ...layers, drums: 0, perc: 0.5 }; }      // the kit drops out before the count changes, as a DJ would hide it
    else if (p.turn) { role = 'drop'; energy = 0.85; }
    else if (u(s, 'solo', i) < 0.22) { role = 'solo'; solo = 1 + (i % 4); }
    const sec = { name: GENRE[this.stop(main)].name, role, bars: p.bars, bar: 0, index: i, energy, layers, crash: p.turn || p.move, fill: layers.drums > 0 && !q.turn && (q.move || u(s, 'fillin', i) < 0.4), ...(solo ? { solo } : {}) };
    // a lone flute may leave half its phrase empty, which in a song is a breath and on the radio is a fault: then another tune,
    // and if that does not help the whole band
    let song = null;
    for (let t = 0; t < 4 && (!song || hush(song) > 4); t++) song = compose(p.patch, { meter: p.meter, bpm: p.bpm, key: p.key, speed: p.speed, form: { sections: [{ ...sec, ...(t > 1 ? { role: 'main', layers: { drums: 1, perc: 1, bass: 1, comp: 1, pad: 1, lead: 1 } } : {}), theme: 'ABCDEFGHIJKLMNOP'[(tune + 2 * t) % 16] }], bars: p.bars, phrase: p.bars, arch: 'radio' } });
    song.leg = p;
    return song;
  }
  next() { return this.leg(this.i++); }
  phiAt(song, bar) { return song.leg.phi0 + (song.leg.phi1 - song.leg.phi0) * clamp(bar / song.bars); }

  // send the music somewhere: the style becomes the first stop that nothing written so far depends on. Returns that stop.
  steer(id) {
    const to = this.plans.length ? this.plans[this.plans.length - 1].phi1 : this.from, k = Math.max(1, Math.floor(to + 0.02) + 1);
    this.put(k, id);
    return k;
  }
  // a style sent for by hand at stop k. The route from there on is drawn again, and `sent` remembers it for the link.
  put(k, id) {
    if (!breed(id) || !(k >= 0 && k < 5000)) return;
    if (k) this.stop(k - 1); this.stops.length = k; this.stops.push(id);
    this.sent = this.sent.filter((x) => x[0] < k); this.sent.push([k, id]);
  }
}
