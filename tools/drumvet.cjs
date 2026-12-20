// Drum balance, step 1: play each voice of every kit the styles use on its own (two seconds apart, so a long kick
// cannot spill into the hat that follows) into /tmp/drumvet/. tools/drumvet.py measures them.
// Usage: node tools/drumvet.cjs [filter]   (needs node tools/serve.mjs running)
// The kits are played as the 16-bit band voices them (51 names, 12 kits); SOUND=studio plays the studio kits.
const { chromium } = require('playwright'); const fs = require('fs');
const VOICES = [['kick', 36], ['snare', 38], ['rim', 37], ['clap', 39], ['chh', 42], ['phh', 44], ['ohh', 46], ['ride', 51], ['crash', 49], ['tomL', 45], ['tomH', 50]];
(async () => {
  const filter = process.argv[2] || '', gap = 2.0, vel = +(process.argv[3] || 105);
  fs.mkdirSync('/tmp/drumvet', { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage(); await page.goto('http://localhost:8787/harness.html' + (process.env.SOUND === 'studio' ? '?sound=studio' : '')); await page.waitForFunction(() => document.title === 'ready');
  const kits = await page.evaluate(async () => { const { BANDS } = await import('./js/bands.js'); const n = {}; for (const b of Object.values(BANDS)) for (const o of b.drums.split('|')) { const k = o.split('*')[0]; n[k] = (n[k] || 0) + 1; } return n; });
  const index = [];
  for (const key of Object.keys(kits).sort()) {
    if (filter && !key.includes(filter)) continue;
    const ev = VOICES.map(([, n], i) => [n, vel, 0.1 + i * gap, 0.3]), file = '/tmp/drumvet/' + key.replace(':', '_') + '.f32';
    const r = await page.evaluate(([k, e, s]) => window.H.phrase(k, 'drums', e, s), [key, ev, 0.1 + VOICES.length * gap]);
    if (r.failed) { console.log('FAILED', key); continue; }
    fs.writeFileSync(file, Buffer.from(r.f32, 'base64'));
    index.push({ key, n: kits[key], file, gap, voices: VOICES.map(([v, n], i) => ({ voice: v, note: n, t: 0.1 + i * gap })) });
  }
  fs.writeFileSync('/tmp/drumvet/index.json', JSON.stringify(index));
  console.log('rendered', index.length, 'kits');
  await browser.close();
})();
