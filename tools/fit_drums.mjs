// How well do the drum rules reproduce measured grooves?
// Compares each style's rule-generated kick / snare / hat odds with the same odds measured from the
// Groove MIDI Dataset (tools/data/gmd.js, built by tools/gmd_extract.py), and reports the correlation.
// With --fit it also searches each style's drum genes for a better match and prints the suggested values.
//   node tools/fit_drums.mjs [--fit] [genre ...]
import { GMD } from './data/gmd.js';
import { GENRE } from '../js/genres.js';
import { METERS } from '../js/theory.js';
import { kickMap, timelineFor, drumCell } from '../js/rhythm.js';

// which measured label each of our styles should resemble
export const MAP = {
  boombap: 'hiphop', disco: 'dance/disco', bigbeat: 'dance/breakbeat', roots: 'reggae/slow', rocksteady: 'reggae', reggaeton: 'latin/reggaeton', bossa: 'latin/brazilian-bossa', samba: 'latin/brazilian-samba',
  baiao: 'latin/brazilian-baiao', merengue: 'latin/dominican-merengue', afrobeat: 'afrobeat', highlife: 'highlife', swing: 'jazz/swing', bebop: 'jazz/fast', fusion: 'jazz/fusion', chicagoblues: 'blues/shuffle',
  motown: 'soul/motown', stax: 'soul', gospel: 'gospel', jbfunk: 'funk', secondline: 'neworleans/secondline', hardrock: 'rock', indie: 'rock/indie', prog: 'rock/prog', punk: 'punk', rockabilly: 'rock/rockabilly',
  honkytonk: 'country', synthpop: 'pop', yachtrock: 'pop/soft', maqsum: 'middleeastern', doom: 'rock/halftime',
};
const VO = { kick: ['kick'], snare: ['snare', 'rim'], hat: ['chh', 'ohh', 'ride'] };
const dig = (s) => (s ? [...s].map((c) => (c === '.' ? 0 : +c / 9)) : new Array(32).fill(0));

export function modelMaps(G, n = 160) {
  const m = METERS['4/4'], acc = { kick: new Array(32).fill(0), snare: new Array(32).fill(0), hat: new Array(32).fill(0) };
  for (let k = 0; k < n; k++) {
    const sec = { theme: 'A', energy: 0.65, layers: { drums: 1, perc: 0 }, bars: 4, role: 'verse', index: 1, fill: false, crash: false };
    const S = { seed: 1000 + k * 7919, m, sec, si: 1, percSet: null };
    const TL = timelineFor(S, G), kick = kickMap(S, G, TL.mask);
    for (const h of drumCell(S, 0, G, TL.mask, kick)) { if (h.vel < 0.45 && (h.voice === 'snare' || h.voice === 'rim')) continue; for (const v in VO) if (VO[v].includes(h.voice) && h.frac === 0) acc[v][h.i] += 1 / n; }
  }
  return acc;
}
function target(label) {
  const rows = GMD.filter((g) => g.style === label); if (!rows.length) return null;
  const tot = rows.reduce((a, r) => a + r.n, 0), t = { kick: new Array(32).fill(0), snare: new Array(32).fill(0), hat: new Array(32).fill(0), n: tot, s8: rows[0].s8, s16: rows[0].s16, bpm: rows[0].bpm };
  for (const r of rows) for (const v in VO) { const parts = VO[v].map((x) => dig(r.v[x])); for (let i = 0; i < 32; i++) t[v][i] += (r.n / tot) * Math.min(1, parts.reduce((a, p) => a + p[i], 0)); }
  return t;
}
const corr = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n; let sab = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return sa > 1e-9 && sb > 1e-9 ? sab / Math.sqrt(sa * sb) : 0; };
export function score(G, t, n) { const mm = modelMaps(G, n); const r = { kick: corr(mm.kick, t.kick), snare: corr(mm.snare, t.snare), hat: corr(mm.hat, t.hat) }; r.mean = (r.kick + r.snare + r.hat) / 3; return r; }

const FIT = ['kDown', 'kFour', 'kThree', 'kAnt', 'kOff8', 'sBack', 'sHalf', 'sGhost', 'sAnt', 'sFour', 'hDens', 'hOff', 'hOpen', 'hRide'];
const args = process.argv.slice(2), fit = args.includes('--fit'), only = args.filter((a) => !a.startsWith('-'));
let sum = 0, cnt = 0;
console.log('style          measured as              n     kick  snare   hat   mean   swing 8th/16th (ours → measured)   bpm (ours → measured)');
for (const [id, label] of Object.entries(MAP)) {
  if (only.length && !only.includes(id)) continue;
  const t = target(label), g = GENRE[id]; if (!t || !g) { console.log(id, 'no data for', label); continue; }
  const r = score(g.genome, t);
  sum += r.mean; cnt++;
  console.log(id.padEnd(14), label.padEnd(24), String(t.n).padStart(4), r.kick.toFixed(2).padStart(6), r.snare.toFixed(2).padStart(6), r.hat.toFixed(2).padStart(6), r.mean.toFixed(2).padStart(6),
    `   ${g.genome.sw8.toFixed(2)}/${g.genome.sw16.toFixed(2)} → ${t.s8.toFixed(2)}/${t.s16.toFixed(2)}`.padEnd(38), `${g.genome.tempo} → ${t.bpm}`);
  if (fit) {
    // coordinate search over the structural drum genes
    let G = { ...g.genome }, best = score(G, t, 60).mean; const changed = {};
    for (let pass = 0; pass < 2; pass++) for (const k of FIT) for (const v of [0, 0.15, 0.3, 0.5, 0.66, 0.8, 1]) { const H = { ...G, [k]: v }, s = score(H, t, 60).mean; if (s > best + 0.01) { best = s; G = H; changed[k] = v; } }
    console.log('    fit →', best.toFixed(2), JSON.stringify(changed));
  }
}
console.log(`mean correlation over ${cnt} styles: ${(sum / cnt).toFixed(2)}`);
