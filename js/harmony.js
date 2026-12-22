// Harmony: chord progressions grown from the scale by root-motion preferences, not picked from a list.
// The same theme always asks for the same named random numbers, so a progression only changes where the
// genome's preferences actually tip a choice.
import { u, pick, clamp } from './rng.js';
import { chordOn } from './theory.js';

const snap = (x, opts) => opts.reduce((a, b) => (Math.abs(Math.log(b / x)) < Math.abs(Math.log(a / x)) ? b : a));

function colour(c, G, seed, k) {
  const use = {};
  const r = (name) => u(seed, 'col', name, ...k);
  if (G.hPower > r('pow')) use.power = true;
  else if (!c.third || G.hSus > r('sus') * 1.3 + 0.05) { use.sus = true; if (!c.sus) c.sus = 5; }
  if (!use.power) {
    if (G.hDom7 > r('dom') && c.third === 4) { c.sev = 10; use.sev = true; }
    if (G.h7 > r('sev') && (c.sevIn !== false || use.sev)) use.sev = true;          // only sevenths the scale holds (a forced dominant seventh already set use.sev)
    if (c.root === 7 && c.third === 4 && G.hV7 > r('v7')) { c.sev = 10; use.sev = true; }      // V7 in a piece of plain triads
    if (c.third === 4 && c.root !== 7 && !use.sev && !use.sus && G.h6 > r('six')) use.six = true;
    if (c.ninthIn !== false && (use.sev ? G.h9 > r('nine') : !use.sus && !use.six && G.hAdd > r('add'))) use.nine = true;
  }
  c.use = use;
  return c;
}

export function tonesOf(c) {
  const t = c.use || {};
  if (t.power) return [0, c.bare || 7];
  const a = [0, t.sus ? c.sus : c.third || 7, c.fifth];
  if (t.sev) a.push(c.sev);
  if (t.six) a.push(9);
  if (t.nine) a.push(c.ninth + 12);
  return [...new Set(a)];
}

// the chords of the descending cadence, major above the tonic whatever the scale says
const andal = (r, sk) => { const c = chordOn(r, sk, r === 5 ? { minorq: true } : { major: true }); c.fifth = 7; return c; };

// one loop of chords for a theme: [{root,...}] with one entry per slot
function loopFor(G, sk, seed, theme, nSlots) {
  const k = ['harm', theme];
  if (G.hDrone > 0.2 + 0.6 * u(seed, ...k, 'drone')) return new Array(nSlots).fill(0).map((_, i) => colour(chordOn(0, sk), G, seed, [theme, 0]));
  // candidate roots: scale degrees, plus borrowed ones
  const cands = sk.scale.map((r) => ({ c: chordOn(r, sk), w: 1 }));
  // a riff in power chords can sit on any degree, the diminished ones and the tritone included: the hand shape is the same
  if (G.hPower > 0.5) {
    for (const x of cands) if (x.c.dim) { x.c = { ...x.c, dim: false, fifth: 7 }; x.w = 0.35; }
    if (!sk.scale.includes(6) && (sk.color[6] || 0) > 0.2) cands.push({ c: { ...chordOn(6, sk, { major: true }), fifth: 7 }, w: 0.3 });
  }
  for (const x of cands) { if (x.c.dim) x.w = 0.03; if (!x.c.third) x.w *= 0.7; }
  const have = (r) => cands.some((x) => x.c.root === r);
  if (G.hBorrow > 0.02) {
    const b = sk.minor ? [[5, { major: true }], [1, { major: true }]] : [[10, { major: true }], [8, { major: true }], [3, { major: true }]];
    for (const [r, o] of b) if (!have(r)) { const c = chordOn(r, sk, o); c.fifth = 7; c.borrowed = true; cands.push({ c, w: G.hBorrow * 0.9 }); }
  }
  if (!have(7)) { const c = chordOn(7, sk, { major: true }); c.fifth = 7; cands.push({ c, w: 0.5 * G.hDom }); }
  // a real dominant in minor keys when the genome wants cadences
  const dom = cands.find((x) => x.c.root === 7);
  if (dom && sk.minor && G.hDom > 0.45 + 0.3 * u(seed, ...k, 'V')) { dom.c.third = 4; dom.c.sev = 10; dom.c.fifth = 7; }

  // the minor loops of pop since the eighties: i with the major chords below and above it, seldom iv or v
  if (G.hAeol > 0 && sk.minor) for (const x of cands) if (x.c.root) x.w *= [8, 10, 3].includes(x.c.root) ? 1 + G.hAeol : 1 - 0.85 * G.hAeol;

  if (G.hHome > 0) for (const x of cands) if (!x.c.root) x.w *= 1 + 3 * G.hHome;

  // three-chord music: the IV and V come forward and the other degrees step back
  if (G.hPrim > 0) for (const x of cands) if (x.c.root) x.w *= x.c.root === 5 || x.c.root === 7 ? 1 + 1.5 * G.hPrim : 1 - 0.9 * G.hPrim;

  // and its V is a major chord, even where the tune's scale has a flat seventh
  if (dom && !sk.minor && dom.c.third !== 4 && G.hPrim > 0.05 + 0.4 * u(seed, ...k, 'V')) { dom.c = { ...dom.c, third: 4, fifth: 7, sev: 10, sus: 0, dim: false }; }

  const move = (a, b) => {
    const d = (b - a + 12) % 12;
    const w = d === 5 ? G.mFifth * 1.2 : d === 7 ? G.mPlagal : d === 1 || d === 2 || d === 10 || d === 11 ? G.mStep : d === 3 || d === 4 || d === 8 || d === 9 ? G.mThird : d === 0 ? 0.04 : 0.1 * G.mStep;
    return w + 0.03;
  };
  // the Andalusian cadence: the loop goes back and forth between I and the flat II and comes down iv, flat III, flat II, I
  if (nSlots >= 4 && G.hAndal > 0.05 + 0.9 * u(seed, ...k, 'andal')) {
    const seq = Array.from({ length: nSlots }, (_, i) => (i >= nSlots - 4 ? [5, 3, 1, 0][i - nSlots + 4] : [0, 1][i % 2]));
    return seq.map((r) => colour(andal(r, sk), G, seed, [theme, r]));
  }
  const open = nSlots > 2 && 'ACEGIKMO'.includes(theme) && G.hHalf > u(seed, ...k, 'half');   // the first of a pair of strains ends on the V
  const close = !open && nSlots > 2 && G.hClose > u(seed, ...k, 'close');       // a dance tune's strain comes home at its end
  const limit = clamp(Math.round(G.hChords + (u(seed, ...k, 'lim') - 0.5) * 0.8), 1, 7);
  const contrast = theme === 'A' ? 0 : G.hContrast;
  const out = [], used = new Set();
  for (let i = 0; i < nSlots; i++) {
    const prev = out[i - 1], last = i === nSlots - 1 && nSlots > 1;
    const w = cands.map((x) => {
      const r = x.c.root;
      let v = x.w;
      if (i === 0) v *= r === 0 ? (0.3 + 3 * G.hTonic) * (1 - 0.85 * contrast) : r === 5 || r === 9 || r === 8 || r === 3 ? 0.5 + contrast : 0.25;
      else {
        v *= move(prev.root, r);
        if (r === 0) v *= 0.5 + G.hTonic * (i % 2 === 0 ? 1.2 : 0.5);
      }
      if (last) v *= move(r, out[0].root) * (r === 7 ? 1 + 3 * G.hDom : 1) * (r === out[0].root ? 0.05 : 1);
      if (!used.has(r) && used.size >= limit) v *= 0.015;
      return v;
    });
    // A loop has to say what key it is in. Left to the weights alone, the first theme opened on its tonic in about
    // half of all songs whatever hTonic said, a one-chord song sat on some other degree as often as not, and four in
    // ten two-chord songs (three in ten with four chords) never played their tonic at all. So the tonic's chance is
    // set outright in three places, each scaled by hTonic: the first chord of the first theme, the only chord of a
    // one-chord loop, and the last chord of a loop that has not had its tonic yet (surest in a two-chord vamp).
    // A contrasting second theme is left freer.
    const t = cands.findIndex((x) => x.c.root === 0), free = theme === 'A' ? 1 : 1 - 0.6 * contrast;
    const atLeast = (pT) => { const rest = w.reduce((a, v, j) => a + (j === t ? 0 : v), 0); pT = clamp(pT, 0, 0.98); if (t >= 0 && rest > 0) w[t] = Math.max(w[t], (rest * pT) / (1 - pT)); };
    if (i === 0 && theme === 'A') atLeast(nSlots === 1 ? 0.5 + 0.8 * G.hTonic : G.hTonic < 0.3 ? 1.7 * G.hTonic : 0.3 + 0.7 * G.hTonic);
    if (open && last) { const v = cands.findIndex((x) => x.c.root === 7); if (v >= 0) w[v] = 60 * w.reduce((a, b) => a + b, 0); }
    else if (close && last) atLeast(0.98);
    else if (close && i === nSlots - 2) { const v = cands.findIndex((x) => x.c.root === 7); if (v >= 0) w[v] *= 1 + 3 * G.hDom; }
    else if (last && !used.has(0)) atLeast((nSlots === 2 ? 0.2 + G.hTonic : G.hTonic - 0.1) * free);
    const ch = pick(seed, [...k, i], cands.map((x) => x.c.root), w);
    used.add(ch);
    const src = cands.find((x) => x.c.root === ch).c;
    out.push(colour({ ...src }, G, seed, [theme, ch]));
  }
  return out;
}

// is this song a twelve-bar blues? drawn once per song, so a style can say 'about a third of our tunes are'
export const isBlues = (G, seed) => G.hBlues > u(seed, 'hblues');
// a seventh on a major chord in a blues is a flat seventh, on the I and the IV as much as on the V
const bluesChord = (c, G) => { if (c.third === 4) { if (G.hDom7 > 0.5) c.use.sev = true; if (c.use.sev) c.sev = 10; } return c; };

// chords for a whole section: [{step, len, c}] in steps from the section start
export function progression(G, sk, seed, sec, m) {
  const N = m.steps, theme = sec.theme, bars = sec.bars;
  const ev = [];
  const push = (step, len, c) => { if (len > 0) ev.push({ step, len, c }); };

  if (isBlues(G, seed)) {
    // twelve-bar blues: the form is the rule, and an intro or a tag shorter than a chorus plays its last bars. Now and then the whole tune sits on one chord (Smokestack Lightning,
    // Mannish Boy), as often as hDrone says.
    ev.blues = true;
    if (G.hDrone > 0.1 + 0.75 * u(seed, 'onechord')) { push(0, bars * N, bluesChord(colour(chordOn(0, sk), G, seed, [theme, 'bl', 0]), G)); return ev; }
    const I = () => chordOn(0, sk), IV = () => chordOn(5, sk, { major: !sk.minor }), V = () => { const c = chordOn(7, sk, { major: true }); c.fifth = 7; return c; };
    const quick = u(seed, 'blues', theme, 'quick') < 0.45, jazz = G.mFifth > 0.75;
    for (let b = 0; b < bars; b++) {
      const i = (b + 11 * bars) % 12;
      let c = [I, quick ? IV : I, I, I, IV, IV, I, I, jazz ? () => chordOn(2, sk) : V, jazz ? V : IV, I, b === bars - 1 && sec.end ? I : V][i]();
      c = colour(c, G, seed, [theme, 'bl', c.root]);
      push(b * N, N, bluesChord(c, G));
    }
    return ev;
  }

  // the twelve counts of bulerías have their own places to change: away from the tonic on 3, home on 10, and now and then
  // the whole cadence on 3, 6, 8 and 10
  if (m.id === 'buleria' && G.hAndal > 0.05 + 0.9 * u(seed, 'harm', theme, 'andal') && !(G.hDrone > 0.2 + 0.6 * u(seed, 'harm', theme, 'drone'))) {
    const c = (r) => colour(andal(r, sk), G, seed, [theme, r]);
    for (let b = 0; b < bars; b++) {
      const full = b % 4 === 3 || u(seed, 'compas', theme, b % 4) < 0.3;
      for (const [st, len, r] of full ? [[0, 3, 0], [3, 3, 5], [6, 2, 3], [8, 2, 1], [10, 2, 0]] : [[0, 3, 0], [3, 7, 1], [10, 2, 0]]) push(b * N + st, len, c(r));
    }
    return ev;
  }

  let perBar = snap(G.hPerBar, [0.125, 0.25, 0.5, 1, 2]);
  if (m.ng < 2 && perBar > 1) perBar = 1;
  const span = 1 / perBar;                                      // bars per chord
  let loop = snap(G.hLoop, [1, 2, 4, 8, 16]);
  loop = Math.max(loop, span); while (loop > bars && loop > span) loop /= 2;
  loop = Math.max(loop, Math.min(bars, span));
  const nSlots = Math.max(1, Math.round(loop * perBar));
  // some music changes the tune over one set of chords
  const same = theme !== 'A' && G.hSame > u(seed, 'hsame', theme);
  const L = loopFor(G, sk, seed, same ? 'A' : theme, nSlots);
  const slotSteps = (i) => {                                    // [start, len] of slot i within the loop, in steps
    if (perBar <= 1) return [i * span * N, span * N];
    const b = Math.floor(i / 2), h = m.mid > 0 ? m.mid : m.start[Math.ceil(m.ng / 2)];
    return i % 2 === 0 ? [b * N, h] : [b * N + h, N - h];
  };
  const total = bars * N;
  for (let base = 0, rep = 0; base < total; base += loop * N, rep++) {
    for (let i = 0; i < nSlots; i++) {
      const [st, len] = slotSteps(i);
      if (base + st >= total) break;
      let c = L[i];
      const lastOfSection = base + st + len >= total;
      // final chord of a closing section comes home
      if (lastOfSection && sec.end && nSlots > 1) c = colour(chordOn(0, sk), G, seed, [theme, 0]);
      // secondary dominant: the back half of this slot leans into the next chord
      const next = L[(i + 1) % nSlots];
      const sd = G.hSecDom > 0 && !lastOfSection && next.root !== c.root && next.root !== (c.root + 5) % 12 && u(seed, 'secdom', theme, i) < G.hSecDom * 0.6 && len >= m.groups[0] * 2;
      const l2 = Math.min(len, total - base - st);
      if (sd) {
        const h = Math.floor(l2 / 2 / m.groups[0]) * m.groups[0] || Math.floor(l2 / 2);
        const d = chordOn((next.root + 7) % 12, sk, { major: true }); d.fifth = 7; d.sev = 10; d.use = { sev: true, nine: G.h9 > 0.6 }; d.secdom = true;
        push(base + st, l2 - h, c); push(base + st + l2 - h, h, d);
      } else push(base + st, l2, c);
    }
  }
  // merge repeats of the same chord object so a held chord is one event
  const merged = [];
  for (const e of ev) { const p = merged[merged.length - 1]; if (p && p.c.root === e.c.root && p.c.third === e.c.third && JSON.stringify(p.c.use) === JSON.stringify(e.c.use) && (p.step + p.len) % N !== 0) p.len += e.len; else merged.push(e); }
  return merged;
}
