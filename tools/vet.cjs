// Vetting, step 1: render every instrument setting the styles use, alone, on a fixed test phrase, into /tmp/vet/.
// tools/vet.py then measures each one. Usage: node tools/vet.cjs [filter]   (needs node tools/serve.mjs running)
const { chromium } = require('playwright'); const fs = require('fs');
const ROLE = { iDrums: 'drums', iPerc: 'perc', iBass: 'bass', iComp: 'comp', iLead: 'lead', iPad: 'pad' };
const SINGLES = { bass: [28, 33, 40, 45, 52], comp: [48, 55, 60, 67, 72], lead: [55, 60, 67, 72, 79, 84], pad: [48, 55, 60, 67, 72] };
const CHORD = { bass: [36], comp: [52, 55, 60, 64], lead: [64, 67, 72], pad: [48, 55, 60, 64] };
function phrase(role, key) {
  if (role === 'drums' || role === 'perc') {
    const notes = role === 'drums' ? [36, 38, 42, 46, 49, 51, 45, 37, 39] : key.startsWith('skins:') ? [60, 61, 62, 63, 64, 65, 67, 70] : [36, 37, 38, 40, 41, 44, 46, 48];
    return { ev: notes.map((n, i) => [n, 105, 0.2 + i * 0.7, 0.3]), seconds: 0.2 + notes.length * 0.7 + 0.5, marks: notes.map((n, i) => ({ kind: 'hit', note: n, t: 0.2 + i * 0.7, d: 0.7 })) };
  }
  const S = SINGLES[role], ev = [], marks = []; let t = 0.2;
  for (const n of S) { ev.push([n, 100, t, 0.55]); marks.push({ kind: 'single', note: n, t, d: 0.55 }); t += 0.8; }
  const mid = S[Math.floor(S.length / 2)];
  ev.push([mid, 40, t, 0.55]); marks.push({ kind: 'soft', note: mid, t, d: 0.55 }); t += 0.8;
  ev.push([mid, 120, t, 0.55]); marks.push({ kind: 'loud', note: mid, t, d: 0.55 }); t += 0.8;
  for (const n of CHORD[role]) ev.push([n, 95, t, 1.5]);
  marks.push({ kind: 'chord', notes: CHORD[role], t, d: 1.5 }); t += 1.5;
  marks.push({ kind: 'tail', t, d: 2.5 });
  return { ev, seconds: t + 2.5, marks };
}
(async () => {
  const filter = process.argv[2] || '';
  fs.mkdirSync('/tmp/vet', { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage(); await page.goto('http://localhost:8787/harness.html?sound=studio'); await page.waitForFunction(() => document.title === 'ready');
  const use = await page.evaluate(async () => {
    const { GENRES } = await import('./js/genres.js'); const out = {};
    for (const g of GENRES) { const G = g.genome || g; for (const k of ['iDrums', 'iPerc', 'iBass', 'iComp', 'iLead', 'iPad']) { const v = G[k]; if (!v) continue; for (const o of (typeof v === 'string' ? v.split('|') : Object.keys(v))) { if (o === 'none') continue; (out[o] = out[o] || {})[k] = (out[o][k] || 0) + 1; } } }
    return out;
  });
  const extra = (process.argv[3] || '').split(',').filter(Boolean);            // settings not yet used by any style: key=role
  for (const e of extra) { const [k, r] = e.split('='); use[k] = { ['i' + r[0].toUpperCase() + r.slice(1)]: 1 }; }
  const index = [];
  for (const key of Object.keys(use).sort()) {
    if (filter && !key.includes(filter)) continue;
    const roles = Object.entries(use[key]).sort((a, b) => b[1] - a[1]), role = ROLE[roles[0][0]], n = roles.reduce((a, b) => a + b[1], 0);
    const id = role === 'perc' && !key.includes(':') ? 'pads:' + key : key;
    const ph = phrase(role, id), file = '/tmp/vet/' + key.replace(/[:/]/g, '_') + '.f32';
    try {
      const r = await page.evaluate(([k, ro, ev, s]) => window.H.phrase(k, ro, ev, s), [id, role, ph.ev, ph.seconds]);
      if (r.failed) { index.push({ key, role, n, failed: true }); console.log('FAILED to load', key); continue; }
      fs.writeFileSync(file, Buffer.from(r.f32, 'base64'));
      index.push({ key, role, n, file, marks: ph.marks, drums: r.drums });
    } catch (e) { index.push({ key, role, n, failed: String(e).slice(0, 200) }); console.log('ERR', key, String(e).slice(0, 200)); }
  }
  fs.writeFileSync('/tmp/vet/index' + (filter ? '_' + filter.replace(/[:/]/g, '_') : '') + '.json', JSON.stringify(index));
  console.log('rendered', index.filter((x) => x.file).length, 'of', index.length);
  await browser.close();
})();
