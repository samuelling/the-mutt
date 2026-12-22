// Renders every instrument the styles ask for, through the 16-bit band, at the pitches and lengths they really play it,
// into /tmp/voicevet/. Read the result with tools/voicevet.py.
// SOUND=studio renders the Studio band instead, and 'SOUND=studio&models' the synthesis models it had before its recordings
// (tools/tunevet.py then measures how well each plays in tune). DIR changes the folder.
// usage: node tools/serve.mjs &   NODE_PATH=$(npm root -g) node tools/voicevet.cjs
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = process.env.DIR || '/tmp/voicevet';
(async () => {
  const [{ GENRES }, { newPatch, addRow }, { compose }, { sixteen }] = await Promise.all(['genres', 'blend', 'compose', 'sixteen'].map((f) => import(`../js/${f}.js`)));
  const V = {}, q = (a, f) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(f * (b.length - 1))]; };
  for (const g of GENRES) for (let s = 1; s <= 14; s++) {
    const p = newPatch(s * 7919); addRow(p, g.id); const x = compose(p);
    for (const e of x.events) {
      const t = x.tracks[e.tr]; if (!t || t.role === 'drums' || t.role === 'perc') continue;
      const role = t.role === 'bass' ? 'bass' : 'lead', v = (V[role + t.inst] ||= { role, inst: t.inst, styles: new Set(), n: [], d: [] });
      v.styles.add(g.id); if (v.n.length < 9000) { v.n.push(e.n); v.d.push((e.d * 60) / x.bpm); }
    }
  }
  const list = Object.values(V).map((v) => ({ role: v.role, inst: v.inst, spc: sixteen(v.role, v.inst).preset, styles: [...v.styles], notes: [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].map((f) => q(v.n, f)), len: Math.min(1.5, Math.max(0.12, q(v.d, 0.5))) }));
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT); fs.writeFileSync(OUT + '/voices.json', JSON.stringify(list));
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  let p = null;
  for (let i = 0; i < list.length; i++) {
    if (i % 20 === 0) { if (p) await p.close(); p = await b.newPage(); await p.goto('http://localhost:8787/harness.html' + (process.env.SOUND ? '?sound=' + process.env.SOUND : '')); await p.waitForFunction(() => document.title === 'ready'); }
    const v = list[i], gap = v.len + 0.25, ev = v.notes.map((n, k) => [n, 100, 0.1 + k * gap, v.len]);
    const r = await p.evaluate(([k, ro, e, s]) => window.H.phrase(k, ro, e, s), [v.inst, v.role, ev, 0.4 + 7 * gap]).catch(() => null);
    if (!r || r.failed) console.log('FAILED', v.inst); else fs.writeFileSync(`${OUT}/${i}.f32`, Buffer.from(r.f32, 'base64'));
  }
  await b.close(); console.log(list.length, 'voices rendered');
})();
