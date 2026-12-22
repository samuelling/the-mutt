// The radio without sound: many stations, many legs. The matrix always adds up, tempo has no seam but an octave, the notes
// are sane, the same seed is the same station, and a style sent for arrives.
// usage: node tests/radio.mjs
import { Station, PACES, km } from '../js/radio.js';
import { GROUP_IDS } from '../js/blend.js';
import { GENRES } from '../js/genres.js';
import { PLACES } from '../js/atlas.js';

const bad = [], say = (x) => { if (bad.length < 20) bad.push(x); };
for (const g of GENRES) { const p = PLACES[g.id]; if (!p || !p[0] || Math.abs(p[1]) > 75 || Math.abs(p[2]) > 180) say('no place for ' + g.id); }
let legs = 0, secs = 0, turns = 0, breaks = 0, rowsMax = 0, hop = [], stillest = 0; const heard = new Set(), t0 = Date.now();
for (let s = 0; s < 30; s++) {
  const st = new Station(s * 104729 + 11, Object.keys(PACES)[s % 3]); let last = null;
  for (let i = 0; i < 40; i++) {
    const song = st.next(), p = song.leg, tag = `station ${s} leg ${i}`, spb = 60 / song.bpm; legs++; secs += song.beats * spb; turns += p.turn; breaks += song.sections[0].role === 'break';
    const rows = st.matrix(p.phi0); rowsMax = Math.max(rowsMax, rows.length); rows.forEach((r) => heard.add(r.genre));
    for (const c of GROUP_IDS) { const sum = rows.reduce((a, r) => a + r.w[c], 0); if (Math.abs(sum - 1) > 1e-6) say(`${tag}: ${c} adds up to ${sum}`); }
    if (last) { const x = Math.log2(p.bpm / last.end); if (Math.abs(x - Math.round(x)) > 0.005) say(`${tag}: tempo jumps ${last.end} to ${p.bpm}`); if (p.phi0 !== last.phi1) say(`${tag}: hole in the route`); }
    let end = 0, gap = 0;
    for (const e of song.events) {
      if (!Number.isFinite(e.t + e.d + e.v) || e.t < 0 || e.t > song.beats + 0.6 || e.n < 20 || e.n > 110) { say(`${tag}: ${JSON.stringify(e)}`); break; }
      gap = Math.max(gap, (e.t - end) * spb); end = Math.max(end, e.t + e.d);
    }
    gap = Math.max(gap, (song.beats - end) * spb); stillest = Math.max(stillest, gap); if (gap > 6) say(`${tag}: ${gap.toFixed(1)} s of nothing`);
    last = p;
  }
  for (let k = 0; k < 12; k++) hop.push(km(st.stop(k), st.stop(k + 1)));
}
const play = (st) => JSON.stringify(Array.from({ length: 6 }, () => st.next().events));
if (play(new Station(5)) !== play(new Station(5))) say('the same seed is not the same station');
{ const st = new Station(9); for (let i = 0; i < 4; i++) st.next(); const k = st.steer('gamelan'); let n = 0; while (!st.matrix(st.next().leg.phi1).some((r) => r.k === k) && n < 40) n++; if (st.stop(k) !== 'gamelan' || n >= 40) say('a style sent for never arrives'); }
hop.sort((a, b) => a - b);
console.log(`${legs} legs, ${(secs / 3600).toFixed(1)} hours, in ${Date.now() - t0} ms: ${heard.size} styles heard, up to ${rowsMax} at once, ${turns} changes of count, median hop ${Math.round(hop[hop.length >> 1])} km, longest silence ${stillest.toFixed(1)} s`);
console.log(bad.length ? 'WRONG\n  ' + bad.join('\n  ') : 'ok');
process.exit(bad.length ? 1 : 0);
