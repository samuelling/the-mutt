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
  // Asian cycles: jhaptaal's 2+3+2+3, eotmori's 3+2+3+2, rupak's 3+2+2, semachi's three dotted beats
  '10/8': M(20, 0.25, [4, 6, 4, 6]),
  '10/8e': M(20, 0.25, [6, 4, 6, 4]),
  '7/8r': M(14, 0.25, [6, 4, 4]),
  '9/8c': M(18, 0.25, [6, 6, 6]),
};
const LABEL = { buleria: '12 (bulerías)', '10/8': '10/8 (2+3+2+3)', '10/8e': '10/8 (3+2+3+2)', '7/8r': '7/8 (3+2+2)', '9/8c': '9/8 (3+3+3)' };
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
    label: LABEL[id] || id,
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
  // The claves are two-bar figures in the dancer's count, where the beat is the quarter note and the conga slap and
  // the bass's last tumbao note fall on 2 and 4: one stroke per eighth or dotted eighth, over 32 steps. Held in 16
  // steps they ran at twice the speed of everything else (found by the Latin family's research, docs/genome/latin.md).
  son32: { n: 32, on: [0, 6, 12, 20, 24], label: 'son clave 3-2' },
  son23: { n: 32, on: [4, 8, 16, 22, 28], label: 'son clave 2-3' },
  rumba32: { n: 32, on: [0, 6, 14, 20, 24], label: 'rumba clave' },
  bossa: { n: 32, on: [0, 6, 12, 20, 26], label: 'bossa clave' },
  // the same claves held in one bar, for styles counted with the whole clave in a bar: highlife and Afrobeats (their
  // researched counts, docs/genome/african.md), and Latin jazz and the New Orleans second line until their families
  // are checked
  son32h: { n: 16, on: [0, 3, 6, 10, 12], label: 'son clave 3-2 (one bar)' },
  son23h: { n: 16, on: [2, 4, 8, 11, 14], label: 'son clave 2-3 (one bar)' },
  samba: { n: 16, on: [0, 2, 4, 5, 7, 9, 11, 13, 14], label: 'samba tamborim' },
  bulgar: { n: 16, on: [0, 6, 12], label: 'bulgar (3+3+2 across the bar)' },
  offbeat: { label: 'off-beat (the and of every beat)' },
  reich: { n: 12, on: [0, 1, 2, 4, 5, 7, 9, 10], label: 'clapping pattern (3+2+1+2 claps)' },
  gallop: { n: 4, on: [0, 2, 3], label: 'gallop (an eighth and two sixteenths)' },
  blast: { n: 4, on: [1, 3], label: 'blast beat snare (between the kicks)' },
  surf: { n: 16, on: [4, 6, 12], label: 'surf snare (2, the and of 2, and 4)' },
  motorik: { n: 16, on: [0, 2, 6, 8, 10, 14], label: 'motorik kick (every eighth but the backbeats)' },
  gogo: { n: 16, on: [0, 6, 10, 13], label: 'go-go kick' },
  gahu: { n: 16, on: [0, 3, 6, 10, 14], label: 'gahu bell' },
  maqsum: { n: 16, on: [2, 6, 12], label: 'maqsum (teks)' },
  bell68: { n: 12, on: [0, 2, 4, 5, 7, 9, 11], label: '6/8 bell' },
  // Korean jangdan, as the strokes that carry them: semachi (deong deong-deok kung-deok), jajinmori (deong kung kung-deok-kung),
  // gutgeori (deong-gi-deok kung deo-reo-reo kung-gi-deok kung)
  semachi: { n: 18, on: [0, 6, 10, 12, 14], label: 'semachi jangdan' },
  jajin: { n: 12, on: [0, 3, 6, 8, 9, 10], label: 'jajinmori jangdan' },
  gutgeori: { n: 12, on: [0, 2, 3, 4, 6, 8, 9, 10], label: 'gutgeori jangdan' },
  // Hindustani theka of teentaal heard as where the bass stroke falls: dha dhin dhin dha (×2), then the empty khali
  teentaal: { n: 32, on: [0, 2, 4, 6, 8, 10, 12, 14, 16, 26, 28, 30], label: 'teentaal (no bass from the tenth beat to the thirteenth)' },
  sheshohasht: { n: 12, on: [0, 3, 4, 6, 8], label: 'shesh-o-hasht (Persian 6/8)' },
  buleria7: { n: 12, on: [0, 3, 7, 8, 10], label: 'bulerías accents, the modern way (12 3 7 8 10)' },
  euclid: { label: 'evenly spread (Euclidean)' },
  groups: { label: 'the meter\'s own accents' },
};
// ---- hand-drum cycles: the whole stroke pattern of a named rhythm, one character a step. D low and open (dum, dha), B low and ringing together, d a
// lighter low stroke, T the ringing rim stroke (tek, na), t a lighter one, k the soft filler hand (ka), - a rest that stays
// empty, . a rest the player may fill. Each belongs to the meters it is counted in.
export const CYCLES = {
  maqsum: { in: ['4/4'], s: 'D.T...T.D.k.T.k.', label: 'maqsum' },
  baladi: { in: ['4/4'], s: 'D.D...T.D.k.T.k.', label: 'baladi (masmoudi saghir)' },
  chaal: { in: ['4/4'], s: 'DTTtTDDT', label: 'chaal' },
  keherwa: { in: ['4/4'], s: 'D.d.T.t.T.k.D.T.', label: 'keherwa' },
  dadra: { in: ['6/8'], s: 'D.D.T.D.t.T.', label: 'dadra' },
  // sixteen beats of a quarter note each, so four bars: dha and dhin with the bass drum, tin and ta without it (the khali)
  tintal: { in: ['4/4'], s: 'D..kd.k.d.k.D.kkD..kd.k.d.k.D.kkD..kT.k.T.k.t.kkt..kd.k.d.k.D.kk', label: 'tintal' },
  qawwali: { in: ['4/4'], s: 'D.d.DDd.T.t.TTkk', label: 'qawwali theka' },
  bhajani: { in: ['4/4'], s: 'D.TD-DT.D.Tt-tT.', label: 'bhajani theka' },
  dhumali: { in: ['4/4'], s: 'D.D.D.D.D.t.T.kk', label: 'dhumali' },
  tintaldrut: { in: ['4/4'], s: 'D-d-d-D.D-d-d-D.D-T-T-t.t-d-d-D.', label: 'fast tintal' },
  addha: { in: ['4/4'], s: 'D...-.d.-.k.D...D...-.d.-.k.D...D...-.T.-.k.t...t...-.d.-.k.D...', label: 'addha (sitarkhani)' },
  ektal: { in: ['3/4'], s: 'D...D...D.d.kkkkT...t...k...T...D.d.kkkkD...t...', label: 'ektal' },
  ektaldrut: { in: ['3/4'], s: 'D-D-DdkkT-t-k-T-DdkkD-t-', label: 'fast ektal' },
  rupak: { in: ['7/8r'], s: 'T-T-t-d-t-d-t-', label: 'rupak' },
  deepchandi: { in: ['7/8r'], s: 'D.d.-.D.D.d.-.t.T.-.D.D.d.-.', label: 'deepchandi' },
  jhaptal: { in: ['10/8'], s: 'D.T.D.d.T.t.T.D.d.T.', label: 'jhaptal' },
  adi: { in: ['4/4'], s: 'B.B.B.B.BBB.B.B.T.T.T.T.TTT.T.T.', label: 'adi tala (sarvalaghu)' },
  adi2: { in: ['4/4'], s: 'BBB.B.B.BBB.B.B.TTT.T.T.TTT.T.T.', label: 'adi tala, busier' },
  rupaka: { in: ['3/4'], s: 'B.B.BBB.B.B.T.T.TTT.T.T.', label: 'rupaka tala' },
  misrachapu: { in: ['7/8r'], s: 'B.B.B.BBB.B.B.B.B.B.BBB.B.B.T.T.T.TTT.T.T.T.T.T.TTT.T.T.', label: 'misra chapu' },
  khandachapu: { in: ['10/8'], s: 'B.B.B.B.B.B.B.B.B.B.T.T.T.T.T.T.T.T.T.T.', label: 'khanda chapu' },
  jungmori: { in: ['3/4'], s: 'D.......t...D...t..tt.t.D...D...T...D...t..tt.t.', label: 'jungmori' },
  jungjungmori: { in: ['12/8'], s: 'D.tDttDDTD.D', label: 'jungjungmori' },
  jungjungmori2: { in: ['12/8'], s: 'D.tD.tD.TD..', label: 'jungjungmori, plainer' },
  jajinmori: { in: ['12/8'], s: 'D.tDt.D.TDt.', label: 'jajinmori' },
  jajinmori2: { in: ['12/8'], s: 'D..D..D.TDT.', label: 'jajinmori, plainer' },
  hwimori: { in: ['4/4'], s: 'D...t.t.D.T.D...', label: 'hwimori' },
  gutgeori: { in: ['12/8'], s: 'D.tDttD.tDtt', label: 'gutgeori' },
  byeoldalgeori: { in: ['4/4'], s: 'D...D...d.T.d...D.t.d.t.d.T.d...D.T.d...D.T.d...D.t.d.t.d.T.d...', label: 'byeoldalgeori' },
  hwimori2: { in: ['4/4'], s: 'D...D...D.T.D...', label: 'hwimori, opening form' },
  yeongsan: { in: ['12/8'], s: 'DttDttDttDtt', label: 'yeongsan dadeuraegi' },
  dadeuraegi: { in: ['12/8'], s: 'DttdT.DttdT.', label: 'dadeuraegi' },
  bangilgunak: { in: ['12/8'], s: 'DttdttdtD.TT', label: 'ban-gilgunak' },
  ssangjinpuri: { in: ['12/8'], s: 'D..T.td.tdt.dD.dD.D.tDT.', label: 'ssangjinpuri' },
  ssangjinpuri2: { in: ['12/8'], s: 'D..D..D.tDT.dD.D..D.tDT.', label: 'ssangjinpuri, later pattern' },
  chilchae: { in: ['12/8'], s: 'D.DD.D.DD.D.TD.TD.DD.D.DD.D.D.DD.DD.', label: 'chilchae' },
  gilgunak: { in: ['6/8'], s: 'D.dTd.D.dTd.DtdTd.DtdTd.DtdTd.DtdTd.D..tDTd.D...DtdtDTd.D...D...D...D...', label: 'gilgunak' },
  gutgeori6: { in: ['6/8'], s: 'D-.-T-d-kkkkd-.-T-d-kkkk', label: 'gutgeori (in six)' },
  semachi: { in: ['9/8c'], s: 'D.....D...t.D.T...', label: 'semachi' },
  eotmori: { in: ['10/8e'], s: 'D...t.D...D...T.D...', label: 'eotmori' },
  jinyangjo: { in: ['9/8c'], s: 'D.----------------------t.....t.....D.----------------------t.....t...t.D.----------------------T.....------D.----------------------D.....D.....', label: 'jinyangjo' },
  taryeong: { in: ['12/8'], s: 'D--T-tD-T--t', label: 'taryeong' },
  dodeuri: { in: ['3/4'], s: 'D-------T---d---tkkk----', label: 'dodeuri' },
  gagok: { in: ['12/8'], s: 'D-----tkkd-----t--T-----d-----t--D-----tkkd--t--', label: 'gagok' },
  hayayohyoshi: { in: ['4/4'], s: 'T---------------T---t-t-dt-tttttD---------------Tttttttttttttttt', label: 'haya-yohyoshi' },
  horsebeat: { in: ['4/4'], s: 'T-ttT-ttT-ttT-tt', label: 'horse beat' },
  doko: { in: ['4/4'], s: 'T.T.T.T.T.T.T.T.', label: 'straight ji' },
  matsuri: { in: ['4/4'], s: 'T---t-t-t---T---', label: 'matsuri ji' },
  dongo: { in: ['12/8'], s: 'T-tT-tT-tT-t', label: 'swung ji' },
  shanchui: { in: ['4/4'], s: 'D-t-T-t-D-t-T-t-', label: 'shanchui' },
  changchui: { in: ['4/4'], s: 'D-T-t-T-D-T-t-T-', label: 'changchui' },
  jijifeng: { in: ['4/4'], s: 'DTDTDTDTDTDTDTDT', label: 'jijifeng' },
  yanggao: { in: ['4/4'], s: 'D-------D--kD-d-D-d-Dkdd-dd-D--d', label: 'shawm band drum pattern' },
  thengrkang: { in: ['4/4'], s: 'D---d---D---d---', label: 'limping strokes (theng-rkang)' },
  roman9: { in: ['9/8'], s: 'D...D.k.T.k.k.T.--', label: 'Roman 9/8' },
  karsilama: { in: ['9/8'], s: 'D...T...D...T.T.T.', label: 'karşılama' },
  // Southeast Asia and Central Asia. gong: the great gong closes with this cycle; chan: steps between two damped strokes of the
  // small cymbals. Javanese and Thai time puts its weight on the last beat of a unit, which is step 0 here.
  ladrang: { in: ['4/4'], s: 'T---k-t-T---t-T-k-t-T---D---k-t-T---D---t-T-T---T---D---k-t-T---D---k-t-T---D---t-T-T---T---D---T---D-T-k-t-T---D---k-t-T---D---', label: 'ladrang, two drums', gong: 1 },
  lancaran: { in: ['4/4'], s: 'T---T---T---T---T---T---D---T---T---T---D---T---T---T---D---T---', label: 'lancaran', gong: 1 },
  monggang: { in: ['4/4'], s: 'D-------T-------T-------T-------', label: 'monggang', gong: 1 },
  propkai3: { in: ['4/4'], s: 'D--Dd-t-T-t-T-t-T-----t-T-t-T-t-T-d-d-DdDdD-d-t-T-d-D-d-d-D-d-d-', label: 'propkai, slow level (sam chan)', chan: 16 },
  propkai2: { in: ['4/4'], s: 'D--Dd-t-T-t-T-t-T-d-D-d-d-D-d-d-', label: 'propkai, middle level (song chan)', chan: 8 },
  propkai1: { in: ['4/4'], s: 'D--dD-d--dD-d-Dd', label: 'propkai, fast level (chan dio)', chan: 4 },
  songmai3: { in: ['4/4'], s: 'D-D-d--tT--tT--tT-d-d-DdD-d-d-Dd', label: 'songmai, slow level', chan: 16 },
  songmai2: { in: ['4/4'], s: 'D--tTdd-d--tTdd-', label: 'songmai, middle level', chan: 8 },
  songmai1: { in: ['4/4'], s: 'D--tTdd-', label: 'songmai, fast level', chan: 4 },
  binalig: { in: ['4/4'], s: 'D...d.d.D...d...', label: 'binalig' },
  sinulogbagu: { in: ['4/4'], s: 'D...d.D...d.D...d.D...d.D...D.D.', label: 'sinulog, new style' },
  duyug: { in: ['4/4'], s: 'D.d.D.d.', label: 'duyug' },
  songlang8: { in: ['4/4'], s: '----------------------------------------T---------------T-------', label: 'song lang, eight-bar phrase' },
  songlang4: { in: ['4/4'], s: '----------------T-------T-------', label: 'song lang, four-bar phrase' },
  songlang2: { in: ['4/4'], s: 'T-------T-------', label: 'song lang, short pieces' },
  jula: { in: ['4/4'], s: 'D.TT..T.D.D.T...', label: 'jula' },
  sanam: { in: ['4/4'], s: 'D..TD.T.', label: 'sanam' },
  chongsaliqa: { in: ['10/8e'], s: 'D.T.T.D.T.D.T.T.D.T.', label: 'chong saliqa (5/8)' },
  aqsaq: { in: ['7/8r'], s: 'D.....D...T.T.D.....D...T.T.D.....D...T.T.D.....D.......', label: 'aqsaq (7/8)' },
  tombak68: { in: ['6/8'], s: 'D.T.T.D.D.-.', label: 'tombak 6/8' },
  tombak68b: { in: ['6/8'], s: 'D.ttttD.D.-.', label: 'tombak 6/8, second' },
  tombak68c: { in: ['6/8'], s: 'D.ttttD.ttD.', label: 'tombak 6/8, third' },
  tombak68old: { in: ['6/8'], s: 'D.T.T.D.T.-.', label: 'tombak 6/8 of 1912' },
  zurkhaneh: { in: ['6/8'], s: 'D...t.T.t...T...t.D.t...', label: 'zurkhaneh' },
  tombak64: { in: ['3/4'], s: 'D...kkkkT.T.t...T.T.t...', label: 'tombak 6/4' },
  tombak34: { in: ['3/4'], s: 'D...T...T.T.D...T...----', label: 'tombak 3/4' },
  tombak24: { in: ['4/4'], s: 'D...D.t.T...T.t.', label: 'tombak 2/4' },
  tombak78: { in: ['7/8r'], s: 'D.....D...t...kkkkkkT...t...', label: 'tombak 7/8' },
};
export function timelineMask(name, G, m, len) {
  const out = new Array(len).fill(false);
  if (name === 'offbeat') { for (let i = 0; i < len; i++) { const s = i % m.steps, L = m.len[s]; out[i] = m.pos[s] === (L === 4 ? 2 : L === 6 ? 4 : L - 1); } return out; }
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

// ---- tunings that are not twelve equal steps, as cents away from the nearest equal-tempered pitch class (relative to
// the tonic). Only instruments that take fractional notes play them (the gamelan bronzes, the steered solo voices,
// the plucked strings); keyboards stay equal-tempered, as a keyboard would.
//   slendro: five near-equal steps of about 240 cents. pelog: the Javanese seven-tone set (0 120 270 540 670 785 950).
//   thai: seven equal steps of 171 cents. shur: the Persian mode with the koron (quarter-flat) second and sixth.
export const TUNINGS = {
  equal: new Array(12).fill(0),
  slendro: [0, 0, 40, 0, 0, -20, 0, 20, 0, 60, 0, 0],
  pelog: [0, 20, 0, -30, 0, 40, 0, -30, -15, 0, -50, 0],
  thai: [0, 0, -29, 43, -57, 14, 0, -14, 0, -43, 29, -71],
  shur: [0, 40, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};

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
  if (penta.length < 4 || scale.length <= 5) penta = scale.slice();      // a five-note mode is its own core, half-tones and all
  return { scale, color, penta, minor: third === 3, third, fifth };
}

// chord on a root (pitch class relative to the tonic) built from the scale by stacking thirds
export function chordOn(root, sk, opt = {}) {
  const has = (iv) => sk.scale.includes((root + iv) % 12);
  let third = has(4) && has(3) ? (opt.preferMinor ? 3 : 4) : has(4) ? 4 : has(3) ? 3 : 0;
  if (opt.major) third = 4;
  if (opt.minorq) third = 3;
  // a major chord whose fifth the scale has only raised (flat VI in hijaz, flat III in harmonic minor) is played with a plain fifth
  const fifth = has(7) ? 7 : has(6) ? 6 : has(8) && third !== 4 ? 8 : 7;
  let sev = has(10) ? 10 : has(11) ? 11 : third === 3 ? 10 : 11;
  if (opt.dom) sev = 10;
  const bare = has(7) || !has(5) ? 7 : 5;                       // the drone of a scale with no fifth is its fourth (Lalit, Malkauns)
  const ninth = has(2) ? 2 : has(1) && fifth !== 7 ? 1 : 2;
  const sus = !third ? (has(5) ? 5 : has(2) ? 2 : 0) : 0;
  // which extensions the scale actually holds: a seventh or ninth from outside it would put the chord out of key
  return { root: ((root % 12) + 12) % 12, third, fifth, bare, sev, ninth, sus, dim: fifth === 6, sevIn: has(sev), ninthIn: has(ninth) };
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
  else if (t.six) s += '6';
  return s;
}
const RN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
export function roman(c) { const r = RN[c.root]; return c.third === 3 ? r.toLowerCase() : r; }

// ---- percussion sets. voice -> [pads kit or instrument:preset, note, General MIDI note for export]
// HP is the recorded hand percussion (instruments/samples/handperc): tumba 60, conga 62, quinto 64, bongos 66 and
// 68 (each with its muted stroke one note above), darbuka dum 70 to tek 74, cajon 75-77, frame drums 78-81, djembe
// 82, clave 83, cowbell 84, agogo 86-87, guiro 88-89, cabasa 90, shaker 91-92, tambourine 93-94, claps 95-96,
// triangle 97-98.
const HP = 'sampler:handperc';
export const PERC = {
  latin: { clap: [HP, 96, 39], low: [HP, 60, 64], mid: [HP, 62, 63], high: [HP, 63, 60], slap: [HP, 68, 62], time: [HP, 83, 75], shake: [HP, 91, 70], shake2: [HP, 92, 70], tamb: [HP, 93, 54], bell: [HP, 84, 56], scrape: [HP, 89, 73] },
  afro: { clap: [HP, 96, 39], low: [HP, 82, 64], mid: [HP, 62, 63], high: [HP, 64, 61], slap: [HP, 68, 62], time: [HP, 87, 68], time2: [HP, 86, 67], shake: [HP, 90, 69], shake2: [HP, 92, 70], tamb: [HP, 93, 54], bell: [HP, 84, 56] },
  tabla: { clap: [HP, 96, 39], low: ['tabla', 36, 64], mid: ['tabla', 37, 63], high: ['tabla', 39, 60], slap: ['tabla', 41, 62], time: ['tabla', 45, 61], shake: [HP, 91, 70], shake2: [HP, 92, 70], tamb: [HP, 93, 54], bell: [HP, 97, 81] },
  frame: { clap: [HP, 96, 39], low: [HP, 78, 64], mid: [HP, 79, 63], high: [HP, 80, 60], slap: [HP, 81, 62], time: [HP, 81, 75], shake: [HP, 94, 54], shake2: [HP, 92, 70], tamb: [HP, 93, 54], bell: [HP, 97, 81] },
  cajon: { clap: [HP, 96, 39], low: [HP, 75, 64], mid: [HP, 76, 63], high: [HP, 77, 60], slap: [HP, 77, 62], time: [HP, 96, 39], shake: [HP, 91, 70], shake2: [HP, 92, 70], tamb: [HP, 93, 54], bell: [HP, 95, 39] },
  orch: { low: ['orchestra', 36, 35], mid: ['orchestra', 43, 47], high: ['orchestra', 37, 38], slap: ['orchestra', 38, 40], time: ['orchestra', 49, 76], shake: ['orchestra', 48, 54], tamb: ['orchestra', 48, 54], bell: ['orchestra', 47, 81], gong: ['orchestra', 46, 52], cym: ['orchestra', 44, 49] },
  junk: { low: ['junkyard', 36, 64], mid: ['junkyard', 38, 63], high: ['junkyard', 42, 60], slap: ['junkyard', 49, 62], time: ['junkyard', 44, 56], shake: ['junkyard', 50, 70], tamb: ['junkyard', 45, 54], bell: ['junkyard', 40, 56] },
  // the synthesized Asian kits (instruments/skins.js): pad notes 60-81
  taiko: { clap: [HP, 96, 39], low: ['skins:taiko', 60, 64], mid: ['skins:taiko', 61, 63], high: ['skins:taiko', 62, 60], slap: ['skins:taiko', 63, 75], time: ['skins:taiko', 64, 80], bell: ['skins:taiko', 65, 81], gong: ['skins:taiko', 66, 35], tick: ['skins:taiko', 67, 76], cym: ['skins:taiko', 68, 49], shake: ['skins:taiko', 69, 70], tamb: ['skins:taiko', 70, 54] },
  gagaku: { low: ['skins:gagaku', 60, 64], mid: ['skins:gagaku', 61, 63], high: ['skins:gagaku', 62, 60], slap: ['skins:gagaku', 63, 62], time: ['skins:gagaku', 64, 60], bell: ['skins:gagaku', 65, 80], gong: ['skins:gagaku', 66, 35], gong2: ['skins:gagaku', 72, 41], tick: ['skins:gagaku', 67, 81], cym: ['skins:gagaku', 68, 80] },
  samul: { clap: [HP, 96, 39], low: ['skins:samul', 60, 64], mid: ['skins:samul', 61, 63], high: ['skins:samul', 62, 60], slap: ['skins:samul', 63, 37], time: ['skins:samul', 64, 80], time2: ['skins:samul', 73, 60], bell: ['skins:samul', 65, 81], gong: ['skins:samul', 66, 52], tick: ['skins:samul', 67, 37], cym: ['skins:samul', 68, 52] },
  luogu: { low: ['skins:luogu', 60, 64], mid: ['skins:luogu', 61, 76], high: ['skins:luogu', 62, 77], slap: ['skins:luogu', 63, 75], time: ['skins:luogu', 64, 80], bell: ['skins:luogu', 65, 55], gong: ['skins:luogu', 66, 52], tick: ['skins:luogu', 67, 75], cym: ['skins:luogu', 68, 49], tamb: ['skins:luogu', 70, 55] },
  gamelan: { low: ['skins:sea', 60, 64], mid: ['skins:sea', 61, 63], high: ['skins:sea', 62, 60], slap: ['skins:sea', 63, 62], time: ['skins:sea', 64, 55], bell: ['skins:sea', 65, 80], gong: ['skins:sea', 66, 52], gong2: ['skins:sea', 71, 81], tick: ['skins:sea', 67, 76], cym: ['skins:sea', 68, 49] },
  bali: { low: ['skins:sea', 60, 64], mid: ['skins:sea', 61, 63], high: ['skins:sea', 62, 60], slap: ['skins:sea', 63, 62], time: ['skins:sea', 64, 55], bell: ['skins:sea', 65, 80], gong: ['skins:sea', 66, 52], gong2: ['skins:sea', 71, 81], tick: ['skins:sea', 67, 76], cym: ['skins:sea', 68, 49] },
  songlang: { mid: [HP, 83, 75], time: [HP, 83, 75] },
  thai: { low: ['skins:sea', 77, 64], mid: ['skins:sea', 78, 63], high: ['skins:sea', 81, 60], slap: ['skins:sea', 63, 62], time: ['skins:sea', 75, 80], bell: ['skins:sea', 74, 81], gong: ['skins:sea', 66, 52], tick: ['skins:sea', 75, 80], cym: ['skins:sea', 68, 49] },
  kulintang: { low: ['skins:sea', 79, 64], mid: ['skins:sea', 80, 63], high: ['skins:sea', 62, 60], slap: ['skins:sea', 63, 62], time: ['skins:sea', 76, 56], bell: ['skins:sea', 76, 56], gong: ['skins:sea', 66, 52], gong2: ['skins:sea', 71, 81], tick: ['skins:sea', 76, 56] },
  carnatic: { clap: [HP, 96, 39], low: ['skins:carnatic', 60, 64], mid: ['skins:carnatic', 61, 63], high: ['skins:carnatic', 62, 60], slap: ['skins:carnatic', 63, 62], time: ['skins:carnatic', 64, 76], time2: ['skins:carnatic', 73, 77], bell: ['skins:carnatic', 65, 81], tick: ['skins:carnatic', 67, 80], tamb: ['skins:carnatic', 70, 54], shake: ['skins:carnatic', 69, 54] },
  tibet: { low: ['skins:tibet', 60, 64], mid: ['skins:tibet', 61, 63], high: ['skins:tibet', 62, 60], slap: ['skins:tibet', 63, 62], time: ['skins:tibet', 64, 81], bell: ['skins:tibet', 65, 81], gong: ['skins:tibet', 66, 35], tick: ['skins:tibet', 67, 80], cym: ['skins:tibet', 68, 55] },
  // West African: talking drum, dundun, shekere and bell (synthesized), with the recorded hand drums for chatter
  talking: { low: ['skins:afro', 60, 64], mid: ['skins:afro', 61, 63], high: ['skins:afro', 62, 60], slap: ['skins:afro', 63, 62], time: ['skins:afro', 64, 67], time2: ['skins:afro', 73, 68], bell: ['skins:afro', 65, 67], shake: ['skins:afro', 69, 69], shake2: ['skins:afro', 70, 69], tamb: ['skins:afro', 70, 69] },
  // the darbuka (doumbek): dum in the middle of the head, tek and ka at the rim, with a riq-like tambourine
  darbuka: { clap: [HP, 96, 39], low: [HP, 70, 64], mid: [HP, 72, 63], high: [HP, 73, 60], slap: [HP, 74, 62], time: [HP, 73, 75], shake: [HP, 94, 54], shake2: [HP, 92, 70], tamb: [HP, 93, 54], bell: [HP, 97, 81] },
  // zydeco: the rubboard is scraped (a guiro stands in), and the triangle rings the beat as it does in Cajun bands
  rubboard: { time: [HP, 88, 74], shake: [HP, 89, 73], shake2: [HP, 89, 73], tamb: [HP, 93, 54], bell: [HP, 97, 81], scrape: [HP, 89, 73] },
  // the salsa band: recorded congas, synthesized timbales on the backbeats and paila on the clave, cowbell
  timbales: { low: [HP, 60, 64], mid: [HP, 62, 63], high: [HP, 63, 60], slap: ['skins:salsa', 63, 65], time: ['skins:salsa', 64, 75], bell: ['skins:salsa', 65, 56], shake: [HP, 91, 70], shake2: [HP, 92, 70], tamb: ['skins:salsa', 61, 66], scrape: [HP, 89, 73], cym: ['skins:salsa', 68, 49] },
  shaker: { time: [HP, 83, 75], shake: [HP, 91, 70], shake2: [HP, 92, 70], tamb: [HP, 93, 54], bell: [HP, 84, 56], scrape: [HP, 89, 73] },
};

// what the letters of a hand-drum cycle play on each set: [voice, loudness] pairs. Most hand drums have a low and a ringing
// stroke; the janggu is struck on both heads at once, the opera's gongs and cymbals share its patterns out between them, the
// Tibetan drum goes with the cymbals, and the court's great drum is a different one from its small drum's strokes
const STROKES = { D: [['low', 0.94]], B: [['low', 0.9], ['mid', 0.8]], d: [['low', 0.66]], T: [['mid', 0.84]], t: [['mid', 0.56]], k: [['high', 0.46]] };
const ON_SET = {
  thai: { D: [['low', 0.9]], B: [['low', 0.86], ['high', 0.7]], d: [['high', 0.7]], T: [['mid', 0.8]], t: [['mid', 0.52]], k: [['high', 0.36]] },
  samul: { D: [['mid', 0.92], ['high', 0.8]], B: [['mid', 0.92], ['high', 0.8]], d: [['mid', 0.74]], T: [['high', 0.86]], t: [['high', 0.56]], k: [['slap', 0.36]] },
  carnatic: { D: [['low', 0.9]], B: [['low', 0.86], ['high', 0.8]], d: [['low', 0.6]], T: [['high', 0.8]], t: [['slap', 0.54]], k: [['slap', 0.34]] },
  luogu: { D: [['gong', 0.8]], B: [['gong', 0.8], ['bell', 0.6]], d: [['low', 0.7]], T: [['bell', 0.72]], t: [['time', 0.62]], k: [['high', 0.5]] },
  tibet: { D: [['low', 0.9], ['cym', 0.72]], B: [['low', 0.9], ['cym', 0.72]], d: [['low', 0.6], ['cym', 0.42]], T: [['mid', 0.8]], t: [['mid', 0.5]], k: [['high', 0.4]] },
  gagaku: { D: [['gong', 0.92]], B: [['gong', 0.92], ['mid', 0.6]], d: [['low', 0.66]], T: [['mid', 0.76]], t: [['high', 0.5]], k: [['high', 0.36]] },
};
export const strokesOn = (set, x) => ((ON_SET[set] || STROKES)[x] || []);

// General MIDI drum notes for the kit voices
export const KIT = { kick: 36, rim: 37, snare: 38, clap: 39, chh: 42, ohh: 46, tomL: 45, tomM: 47, tomH: 50, crash: 49, ride: 51, phh: 44 };
