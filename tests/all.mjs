// Compose every genre alone and many random blends; check the songs are sane.
// usage: node tests/all.mjs [-v]
import { GENRES } from '../js/genres.js';
import { newPatch, addRow, GROUP_IDS } from '../js/blend.js';
import { compose } from '../js/compose.js';
import { mulberry } from '../js/rng.js';

const verbose = process.argv.includes('-v');
let bad = 0, n = 0;
const problems = [];
function check(song, label) {
  n++;
  const errs = [];
  if (!song) errs.push('no song');
  else {
    if (!(song.seconds > 40 && song.seconds < 330)) errs.push('length ' + song.seconds.toFixed(0) + 's');
    if (song.events.length < 20) errs.push('only ' + song.events.length + ' events');
    for (const e of song.events) {
      if (!Number.isFinite(e.t) || !Number.isFinite(e.d) || !Number.isFinite(e.v) || !Number.isInteger(e.n)) { errs.push('bad event ' + JSON.stringify(e)); break; }
      if (e.n < 20 || e.n > 110) { errs.push('note out of range ' + e.n + ' on ' + e.tr); break; }
      if (e.t < 0 || e.t > song.beats + 4) { errs.push('time out of range'); break; }
    }
    const perSec = song.events.length / song.seconds;
    if (perSec > 80) errs.push('too dense ' + perSec.toFixed(1) + '/s');
  }
  if (errs.length) { bad++; problems.push(label + ': ' + errs.join('; ')); }
  return errs.length === 0;
}

const t0 = Date.now();
for (const g of GENRES) {
  for (const seed of [0x1A2B3C4D, 0xC0FFEE, 7]) {
    const p = newPatch(seed); addRow(p, g.id);
    let song;
    try { song = compose(p); } catch (e) { bad++; n++; problems.push(g.id + ' threw: ' + e.stack.split('\n').slice(0, 3).join(' | ')); continue; }
    check(song, g.id + '#' + seed.toString(16));
    if (verbose && seed === 0x1A2B3C4D) {
      const by = {}; for (const e of song.events) { const r = e.tr.split('|')[0]; by[r] = (by[r] || 0) + 1; }
      console.log(g.id.padEnd(14), String(song.bpm).padStart(3), song.meter.padEnd(7), String(song.bars).padStart(3) + 'b', (song.seconds | 0) + 's', song.arch.padEnd(8),
        Object.entries(by).map(([k, v]) => k[0] + v).join(' ').padEnd(44), Object.keys(song.tracks).map((t) => t.split('|')[1]).join(','));
    }
  }
}
// random blends, both modes, with modulation
const R = mulberry(99);
for (let i = 0; i < 300; i++) {
  const p = newPatch((R() * 2 ** 32) >>> 0);
  const k = 2 + Math.floor(R() * 4);
  for (let j = 0; j < k; j++) { addRow(p, GENRES[Math.floor(R() * GENRES.length)].id); for (const g of GROUP_IDS) p.rows[j].w[g] = R() < 0.3 ? 0 : R(); }
  p.mode = R() < 0.4 ? 'splice' : 'morph'; p.sharp = 0.5 + R() * 3;
  if (R() < 0.6) p.mods.push({ id: 0, src: ['lfo', 'ramp', 'steps', 'macro'][Math.floor(R() * 4)], shape: 'sine', period: [4, 8, 16][Math.floor(R() * 3)], phase: 0, targets: [{ row: 0, col: '*', amt: 0.8 }, { row: 1, col: GROUP_IDS[Math.floor(R() * 8)], amt: -0.8 }] });
  try { check(compose(p), 'blend' + i + ' ' + p.rows.map((r) => r.genre).join('+')); } catch (e) { bad++; n++; problems.push('blend' + i + ' ' + p.rows.map((r) => r.genre).join('+') + ' threw: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
}
// determinism
{
  const p = newPatch(123); addRow(p, 'bossa'); addRow(p, 'dnb');
  const a = JSON.stringify(compose(p).events), b = JSON.stringify(compose(JSON.parse(JSON.stringify(p))).events);
  if (a !== b) { bad++; problems.push('not deterministic'); }
}
console.log(`${n} songs in ${Date.now() - t0} ms, ${bad} with problems`);
for (const p of problems.slice(0, 40)) console.log('  ' + p);
process.exit(bad ? 1 : 0);
