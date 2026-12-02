// print a song's skeleton as text: node tests/show.mjs genre[+genre] [seedhex] [sectionIndex]
import { newPatch, addRow } from '../js/blend.js';
import { compose } from '../js/compose.js';
const ids = (process.argv[2] || 'heavymetal').split('+'), seed = parseInt(process.argv[3] || '1a2b3c4d', 16), want = process.argv[4];
const p = newPatch(seed); ids.forEach((g) => addRow(p, g));
const s = compose(p);
console.log(`${s.title} — ${s.act} | ${s.breed} | ${s.bpm} bpm ${s.meter} key ${s.keyName} | ${s.arch} | ${s.bars} bars ${s.seconds | 0}s`);
console.log(s.sections.map((x) => `${x.name}(${x.theme},${x.bars})`).join(' '));
const N = s.stepsPerBar, names = { 36: 'K', 38: 'S', 37: 'R', 39: 'C', 42: 'h', 46: 'O', 51: 'r', 49: 'X', 45: 't', 47: 't', 50: 'T', 44: 'p' };
const NN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
for (const sec of s.sections) {
  if (want !== undefined ? sec.index !== +want : !['verse', 'main', 'head', 'drop'].includes(sec.role) || sec.index > 4) continue;
  console.log(`\n== ${sec.name} [${sec.theme}] energy ${sec.energy.toFixed(2)} scale ${sec.scale} timeline ${sec.timeline} | ${Object.entries(sec.on).filter((x) => x[1]).map((x) => x[0]).join(',')}`);
  console.log('chords: ' + sec.chords.map((c) => `${c.name}(${c.rn})x${c.len}`).join(' '));
  const b0 = sec.beat0, b1 = b0 + Math.min(sec.bars, 4) * s.beatsPerBar, sb = s.beatsPerBar / N;
  const ev = s.events.filter((e) => e.t >= b0 - 0.05 && e.t < b1 - 0.05);
  const rows = {};
  for (const e of ev) { const [role, inst] = e.tr.split('|'); const i = Math.round((e.t - b0) / sb); if (role === 'drums' || role === 'perc') { const k = role === 'drums' ? (names[e.n] || '?') : inst.slice(0, 2) + e.n; (rows[k] = rows[k] || new Array(Math.min(sec.bars, 4) * N).fill('.'))[i] = e.v > 0.5 ? 'x' : 'o'; } }
  for (const k of Object.keys(rows)) console.log(k.padEnd(5) + rows[k].join('').replace(new RegExp(`(.{${N}})`, 'g'), '$1|'));
  for (const role of ['bass', 'comp', 'lead', 'pad']) {
    const r = ev.filter((e) => e.tr.startsWith(role));
    if (!r.length) continue;
    const by = {}; for (const e of r) { const i = Math.round((e.t - b0) / sb); (by[i] = by[i] || []).push(NN[e.n % 12] + (Math.floor(e.n / 12) - 1)); }
    console.log(role.padEnd(5) + Object.keys(by).map(Number).sort((a, b) => a - b).slice(0, 40).map((i) => `${i}:${by[i].join('+')}`).join(' '));
  }
}
