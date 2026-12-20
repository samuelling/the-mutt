// Measure every instrument the genres ask for on a standard phrase and write its loudness trim, so parts sit at
// comparable loudness whatever instrument a blend lands on. By default the 16-bit band is measured (each asked-for
// instrument through the sample that voices it) into js/levels.js; SOUND=studio measures the studio instruments
// into js/levels_studio.js.
//   node tools/serve.mjs &   NODE_PATH=$(npm root -g) node tools/calibrate.cjs
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('requestfailed', (r) => console.log('FAILED', r.url()));
  page.on('response', (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
  // the 16-bit band by default (js/levels.js); SOUND=studio measures the old instruments (js/levels_studio.js)
  const STUDIO = process.env.SOUND === 'studio';
  await page.goto('http://localhost:8787/harness.html' + (STUDIO ? '?sound=studio' : '')); await page.waitForFunction(() => document.title === 'ready');
  const want = await page.evaluate(async () => {
    const { GENRES } = await import('./js/genres.js'); const { PERC } = await import('./js/theory.js');
    const m = {};
    for (const g of GENRES) for (const [role, gene] of [['drums', 'iDrums'], ['bass', 'iBass'], ['comp', 'iComp'], ['lead', 'iLead'], ['pad', 'iPad']]) for (const k of Object.keys(g.genome[gene])) (m[k] = m[k] || new Set()).add(role);
    const out = Object.entries(m).map(([k, v]) => [k, [...v]]);
    const kits = new Set(); for (const s of Object.values(PERC)) for (const v of Object.values(s)) kits.add(v[0]);
    for (const k of kits) { const x = out.find((o) => o[0] === k); if (x) x[1].push('perc'); else out.push([k, ['perc']]); }
    return out;
  });
  const TARGET = { drums: 0.13, perc: 0.07, bass: 0.16, comp: 0.1, lead: 0.11, pad: 0.1 };
  const levels = {}; const rows = [];
  for (const [key, roles] of want) {
    let g = 0, n = 0, note = ''; const own = {};
    for (const role of roles) {
      const r = await page.evaluate(([k, role]) => window.H.preset(k, role), [key, role]);
      if (!r || r.failed || !(r.rms > 1e-5) || r.nan) { note += ` ${role}:SILENT`; continue; }
      g += Math.log(TARGET[role] / r.rms); n++; own[role] = TARGET[role] / r.rms; note += ` ${role}:${r.rms.toFixed(3)}/${r.peak.toFixed(2)}`;
    }
    const gain = n ? Math.max(0.12, Math.min(6, Math.exp(g / n))) : 1;
    const id = roles[0] === 'perc' && !key.includes(':') ? 'pads:' + key : !STUDIO ? key : (key.startsWith('acoustic:') ? 'pluck:' + (key.endsWith('classical') ? 'nylon' : 'clean') : key.startsWith('banjo:') ? 'pluck:banjo' : key);
    if (!STUDIO || (!key.startsWith('acoustic:') && !key.startsWith('banjo:'))) {
      levels[id] = +gain.toFixed(3);
      // an instrument that plays more than one part can need a different trim in each (strings swell as a pad and
      // barely speak in short chords): where a part's own trim is more than 2 dB from the shared one, it gets its own
      for (const [role, v] of Object.entries(own)) { const t = Math.max(0.12, Math.min(6, v)); if (Math.abs(Math.log(t / gain)) > 0.23) levels[role + '|' + id] = +t.toFixed(3); }
    }
    rows.push(`${key.padEnd(22)} x${gain.toFixed(2)} ${note}`);
  }
  // Acoustic's hand runs on a live clock, so it can't be measured offline: a fixed trim from its nominal level
  if (STUDIO) for (const k of ['dreadnought', 'parlor', 'classical']) levels['acoustic:' + k] = 1.6;
  if (STUDIO) for (const k of ['scruggs', 'foggy', 'pinches', 'clawhammer', 'frailing', 'backup', 'melodic']) levels['banjo:' + k] = 6;
  console.log(rows.join('\n'));
  const file = path.join(__dirname, '..', 'js', STUDIO ? 'levels_studio.js' : 'levels.js');
  const head = fs.readFileSync(file, 'utf8').split('export const')[0];
  fs.writeFileSync(file, head + 'export const LEVELS = ' + JSON.stringify(levels, null, 1).replace(/\n /g, ' ').replace(/\n}/, ' }') + ';\n');
  await browser.close();
})();
