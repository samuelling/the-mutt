// Shared musical facts the rules need: meters, timelines, scale skeletons, chords, percussion sets.
import { u, clamp } from './rng.js';

// ---- meters. A bar is a row of steps, grouped into beats (groups). sb = quarter-note beats per step.
const M = (steps, sb, groups) => ({ steps, sb, groups });
const RAW = {
  '4/4': M(16, 0.25, [4, 4, 4, 4]),
  '3/4': M(12, 0.25, [4, 4, 4]),
  '6/8': M(12, 0.25, [6, 6]),
  '12/8': M(12, 1 / 3, [3, 3, 3, 3]),
  '7/8': M(14, 0.25, [4, 4, 6]),
  '9/8': M(18, 0.25, [4, 4, 4, 6]),
  '5/4': M(20, 0.25, [6, 6, 4, 4]),
  buleria: M(12, 0.5, [3, 3, 2, 2, 2]),
};
export const METERS = {};
for (const [id, m] of Object.entries(RAW)) {
  const N = m.steps, ng = m.groups.length, fine = m.sb === 0.25;
  const grp = [], pos = [], len = [], lvl = [], start = [];
  let s = 0;
  m.groups.forEach((L, gi) => { start.push(s); for (let p = 0; p < L; p++, s++) { grp.push(gi); pos.push(p); len.push(L); lvl.push(s === 0 ? 0 : p === 0 ? 1 : fine ? (p % 2 === 0 ? 2 : 3) : 2); } });
  // backbeats: odd groups; with an odd number of groups, every group but the first (oom-pah-pah)
  const backG = m.groups.map((_, gi) => (ng % 2 === 1 && ng >= 3 ? gi > 0 : gi % 2 === 1));
  const midG = ng >= 4 && ng % 2 === 0 ? ng / 2 : -1;
  METERS[id] = {
    id, steps: N, sb: m.sb, groups: m.groups, ng, grp, pos, len, lvl, start, fine,
    back: grp.map((gi, i) => pos[i] === 0 && backG[gi]),
    backG, mid: midG >= 0 ? start[midG] : -1, lastStart: start[ng - 1],
    beats: N * m.sb,
    label: id === 'buleria' ? '12 (bulerías)' : id,
  };
}

// beat position of a step inside its bar, with swing. sw8/sw16: 0.5 = straight.
export function stepTime(m, s, sw8, sw16) {
  const g0 = m.start[m.grp[s]] * m.sb, p = m.pos[s], L = m.len[s];
  if (!m.fine) return s * m.sb;
  if (L === 4) {
    const t8 = sw8;
    const r = p === 0 ? 0 : p === 2 ? t8 : p === 1 ? t8 * sw16 : t8 + (1 - t8) * sw16;
    return g0 + r;
  }
  return g0 + p * m.sb + (p % 2 === 1 ? (sw16 - 0.5) * 2 * m.sb : 0);
}

// ---- timelines: the asymmetric guide patterns many traditions hang their rhythm on.
// n = cycle length in steps, on = onsets. 'euclid' and 'groups' are computed.
export const TIMELINES = {
  tresillo: { n: 8, on: [0, 3, 6], label: 'tresillo (3+3+2)' },
  cinquillo: { n: 8, on: [0, 2, 3, 5, 6], label: 'cinquillo' },
  dembow: { n: 8, on: [3, 6], label: 'dembow' },
  son32: { n: 16, on: [0, 3, 6, 10, 12], label: 'son clave 3-2' },
  son23: { n: 16, on: [2, 4, 8, 11, 14], label: 'son clave 2-3' },
  rumba32: { n: 16, on: [0, 3, 7, 10, 12], label: 'rumba clave' },
  bossa: { n: 16, on: [0, 3, 6, 10, 13], label: 'bossa clave' },
  samba: { n: 16, on: [0, 2, 4, 5, 7, 9, 11, 13, 14], label: 'samba tamborim' },
  gahu: { n: 16, on: [0, 3, 6, 10, 14], label: 'gahu bell' },
  maqsum: { n: 16, on: [2, 6, 12], label: 'maqsum (teks)' },
  bell68: { n: 12, on: [0, 2, 4, 5, 7, 9, 11], label: '6/8 bell' },
  euclid: { label: 'evenly spread (Euclidean)' },
  groups: { label: 'the meter\'s own accents' },
};
export function timelineMask(name, G, m, len) {
  const out = new Array(len).fill(false);
  if (name === 'groups') { for (let i = 0; i < len; i++) out[i] = m.pos[i % m.steps] === 0; return out; }
  if (name === 'euclid' || !TIMELINES[name]) {
    const n = Math.max(2, Math.round(G.eucN)), k = clamp(Math.round(G.eucK), 1, n), r = Math.round(G.eucRot);
    for (let i = 0; i < len; i++) { const j = (((i + r) % n) + n) % n; out[i] = (j * k) % n < k; }
    return out;
  }
  const t = TIMELINES[name];
  for (let i = 0; i < len; i++) out[i] = t.on.includes(i % t.n);
  return out;
}

// ---- scale skeleton from a pitch-class profile. Neighbouring alterations of one degree compete, the
// stronger one joins the scale, the weaker one stays as a colour tone (a blue note).
const SLOTS = [[0], [1, 2], [3, 4], [5], [6], [7], [8, 9], [10, 11]];
export function skeleton(pc, seed) {
  const scale = [0], color = {};
  for (const slot of SLOTS.slice(1)) {
    let best = -1, bw = 0;
    for (const p of slot) { const w = pc[p] + 0.001 * u(seed, 'slot', p); if (w > bw) { bw = w; best = p; } }
    for (const p of slot) {
      if (p === best && bw >= 0.5) scale.push(p);
      else if (pc[p] > 0.12) color[p] = pc[p];
    }
  }
  scale.sort((a, b) => a - b);
  // pentatonic core: drop the non-triad member of each semitone pair
  const has = (p) => scale.includes(((p % 12) + 12) % 12);
  const third = has(4) ? 4 : has(3) ? 3 : -1, fifth = has(7) ? 7 : has(6) ? 6 : -1;
  const keep = new Set([0, third, fifth]);
  const drop = new Set();
  for (const p of scale) {
    const q = (p + 1) % 12;
    if (has(q)) { if (keep.has(q) && !keep.has(p)) drop.add(p); else if (!keep.has(q)) drop.add(q); }
  }
  let penta = scale.filter((p) => !drop.has(p));
  if (penta.length < 4) penta = scale.slice();
  return { scale, color, penta, minor: third === 3, third, fifth };
}

// chord on a root (pitch class relative to the tonic) built from the scale by stacking thirds
export function chordOn(root, sk, opt = {}) {
  const has = (iv) => sk.scale.includes((root + iv) % 12);
  let third = has(4) && has(3) ? (opt.preferMinor ? 3 : 4) : has(4) ? 4 : has(3) ? 3 : 0;
  if (opt.major) third = 4;
  if (opt.minorq) third = 3;
  const fifth = has(7) ? 7 : has(6) ? 6 : has(8) ? 8 : 7;
  let sev = has(10) ? 10 : has(11) ? 11 : third === 3 ? 10 : 11;
  if (opt.dom) sev = 10;
  const ninth = has(2) ? 2 : has(1) && fifth !== 7 ? 1 : 2;
  const sus = !third ? (has(5) ? 5 : has(2) ? 2 : 0) : 0;
  return { root: ((root % 12) + 12) % 12, third, fifth, sev, ninth, sus, dim: fifth === 6 };
}

const NOTE = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const noteName = (pc) => NOTE[((pc % 12) + 12) % 12];
export function chordName(c, key) {
  let s = noteName(key + c.root);
  const t = c.use || {};
  if (t.power) return s + '5';
  if (t.sus) s += c.sus === 2 ? 'sus2' : 'sus4';
  else if (c.third === 3) s += c.dim ? '°' : 'm';
  else if (c.fifth === 8) s += '+';
  if (t.nine) s += (c.sev === 11 && c.third === 4 ? 'maj9' : '9');
  else if (t.sev) s += (c.sev === 11 ? 'maj7' : '7');
  return s;
}
const RN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
export function roman(c) { const r = RN[c.root]; return c.third === 3 ? r.toLowerCase() : r; }

// ---- percussion sets. voice -> [pads kit, pad note, General MIDI note for export]
export const PERC = {
  latin: { low: ['hands', 36, 64], mid: ['hands', 37, 63], high: ['hands', 41, 60], slap: ['hands', 39, 62], time: ['shakers', 44, 75], shake: ['shakers', 36, 70], shake2: ['shakers', 37, 70], tamb: ['shakers', 40, 54], bell: ['shakers', 48, 56], scrape: ['shakers', 42, 73] },
  afro: { low: ['hands', 36, 64], mid: ['hands', 37, 63], high: ['hands', 40, 61], slap: ['hands', 39, 62], time: ['shakers', 46, 68], time2: ['shakers', 47, 67], shake: ['shakers', 39, 69], shake2: ['shakers', 37, 70], tamb: ['shakers', 40, 54], bell: ['shakers', 49, 56] },
  tabla: { low: ['tabla', 36, 64], mid: ['tabla', 37, 63], high: ['tabla', 39, 60], slap: ['tabla', 41, 62], time: ['tabla', 45, 61], shake: ['shakers', 36, 70], shake2: ['shakers', 37, 70], tamb: ['shakers', 40, 54], bell: ['shakers', 50, 81] },
  frame: { low: ['hands', 46, 64], mid: ['hands', 47, 63], high: ['hands', 48, 60], slap: ['hands', 51, 62], time: ['hands', 47, 75], shake: ['shakers', 41, 54], shake2: ['shakers', 37, 70], tamb: ['shakers', 40, 54], bell: ['shakers', 50, 81] },
  cajon: { low: ['hands', 43, 64], mid: ['hands', 44, 63], high: ['hands', 45, 60], slap: ['hands', 44, 62], time: ['shakers', 45, 76], shake: ['shakers', 36, 70], shake2: ['shakers', 37, 70], tamb: ['shakers', 40, 54], bell: ['shakers', 48, 56] },
  orch: { low: ['orchestra', 36, 35], mid: ['orchestra', 43, 47], high: ['orchestra', 37, 38], slap: ['orchestra', 38, 40], time: ['orchestra', 49, 76], shake: ['orchestra', 48, 54], tamb: ['orchestra', 48, 54], bell: ['orchestra', 47, 81], gong: ['orchestra', 46, 52], cym: ['orchestra', 44, 49] },
  junk: { low: ['junkyard', 36, 64], mid: ['junkyard', 38, 63], high: ['junkyard', 42, 60], slap: ['junkyard', 49, 62], time: ['junkyard', 44, 56], shake: ['junkyard', 50, 70], tamb: ['junkyard', 45, 54], bell: ['junkyard', 40, 56] },
  shaker: { time: ['shakers', 45, 76], shake: ['shakers', 43, 74], shake2: ['shakers', 42, 73], tamb: ['shakers', 40, 54], bell: ['shakers', 48, 56], scrape: ['shakers', 42, 73] },
};

// General MIDI drum notes for the kit voices
export const KIT = { kick: 36, rim: 37, snare: 38, clap: 39, chh: 42, ohh: 46, tomL: 45, tomM: 47, tomH: 50, crash: 49, ride: 51, phh: 44 };
