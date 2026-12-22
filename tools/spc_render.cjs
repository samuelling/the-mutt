// The 16-bit bank, step 1: play every source sound of tools/spc_palette.json through the instrument that makes it
// now, alone, into /tmp/spc/src/ (mono, 48 kHz, float). tools/build_spc.py turns those into the bank.
// Usage: node tools/serve.mjs &   NODE_PATH=$(npm root -g) node tools/spc_render.cjs [name filter]
// The harness is asked for the studio instruments (?sound=studio&models): the synthesis models, before js/recorded.js
const { chromium } = require('playwright'); const fs = require('fs');
const P = JSON.parse(fs.readFileSync(__dirname + '/spc_palette.json', 'utf8'));
(async () => {
  const filter = process.argv[2] || '', dir = '/tmp/spc/src/'; fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  let page = null, n = 0;
  const fresh = async () => { if (page) await page.close(); page = await browser.newPage(); await page.goto('http://localhost:8787/harness.html?sound=studio&models'); await page.waitForFunction(() => document.title === 'ready'); };
  const render = async (key, role, ev, secs, file) => {
    if (n++ % 20 === 0) await fresh();
    let r = await page.evaluate(([k, ro, e, s]) => window.H.phrase(k, ro, e, s), [key, role, ev, secs]).catch(() => null);
    if (!r || r.failed) { await fresh(); r = await page.evaluate(([k, ro, e, s]) => window.H.phrase(k, ro, e, s), [key, role, ev, secs]).catch(() => null); }
    if (!r || r.failed) { console.log('FAILED', key); return false; }
    fs.writeFileSync(dir + file, Buffer.from(r.f32, 'base64')); return true;
  };
  const index = fs.existsSync(dir + 'index.json') && filter ? JSON.parse(fs.readFileSync(dir + 'index.json', 'utf8')) : { instruments: {}, shots: {} };
  for (const [name, i] of Object.entries(P.instruments)) {
    if (filter && !name.includes(filter)) continue;
    const hold = i.kind === 'dec' ? 3.0 : 2.4, file = 'i_' + name + '.f32';
    if (await render(i.src, i.role, [[i.note, i.vel || 100, 0.1, hold]], hold + 0.7, file)) index.instruments[name] = { file, t0: 0.1, hold };
  }
  // one-shots: every note asked of each source, 2.4 s apart
  const want = {};
  const need = (src, note, role) => { (want[src] ||= { role, notes: new Set() }).notes.add(note); };
  for (const k of Object.values(P.kits)) for (const note of Object.keys(P.gm)) need((k.over && k.over[note]) || k.src, +note, 'drums');
  for (const s of Object.values(P.perc)) for (const note of s.notes) need(s.src, note, 'perc');
  const gap = 2.4;
  for (const [src, w] of Object.entries(want)) {
    if (filter && !src.includes(filter)) continue;
    const notes = [...w.notes].sort((a, b) => a - b), file = 's_' + src.replace(':', '_') + '.f32';
    // a kit's voices can choke one another (a closed hat cuts the open one), which the 2.4 s spacing leaves room for
    if (await render(src, w.role, notes.map((nn, k) => [nn, 110, 0.1 + k * gap, 0.3]), 0.1 + notes.length * gap, file))
      index.shots[src] = { file, gap, notes: Object.fromEntries(notes.map((nn, k) => [nn, 0.1 + k * gap])) };
  }
  fs.writeFileSync(dir + 'index.json', JSON.stringify(index));
  console.log('rendered', Object.keys(index.instruments).length, 'instruments and', Object.keys(index.shots).length, 'one-shot sources');
  await browser.close();
})();
