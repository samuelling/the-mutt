// Offline-render songs in headless Chrome and check they make sound.
//   NODE_PATH=$(npm root -g) node tests/audio.cjs [genre[+genre] ...]      (needs: node tools/serve.mjs running)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  page.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  await page.goto('http://localhost:8787/harness.html'); await page.waitForFunction(() => document.title === 'ready', null, { timeout: 20000 });
  const list = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const save = process.argv.includes('--wav'), secs = +(process.env.SECS || 24), from = +(process.env.FROM || 1);
  let bad = 0;
  for (const item of list) {
    const ids = item.split('+');
    try {
      const r = await page.evaluate(([ids, secs, save, from]) => window.H.song(ids, 0x1A2B3C4D, secs, save, from), [ids, secs, save, from]);
      const ok = r.nan === 0 && r.rms > 0.01 && r.peak < 1.2;
      if (!ok) bad++;
      console.log((ok ? 'ok  ' : 'BAD ') + item.padEnd(26), 'rms', r.rms.toFixed(3), 'peak', r.peak.toFixed(2), 'nan', r.nan, r.ms + 'ms', r.tracks.map((t) => t.split('|')[1]).join(','));
      if (save && r.wav) fs.writeFileSync('/tmp/' + item.replace(/\+/g, '_') + '.wav', Buffer.from(r.wav, 'base64'));
    } catch (e) { bad++; console.log('ERR ' + item, String(e).slice(0, 300)); }
  }
  if (errs.length) console.log('console:', [...new Set(errs)].slice(0, 12).join('\n  '));
  await browser.close(); process.exit(bad ? 1 : 0);
})();
