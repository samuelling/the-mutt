// How loud is each part of the band, in every style? Renders each part alone from the song's busiest section
// (harness.html, H.stems) and writes one line per style to /tmp/mix/<out>. Read the result with tools/mixvet.py.
// usage: node tools/mixvet.cjs <out.jsonl> <style id> [...]     (the local server must be running on 8787)
// SOUND=studio measures the Studio band (then: SOUND=studio python3 -I tools/mixset.py ..., which writes js/mixes_studio.js).
// SEEDS=n in the environment measures each style on n different songs (the band is drawn afresh for each).
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const out = process.argv[2], ids = process.argv.slice(3);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  // a fresh page every dozen styles: decoded samples pile up in a page and it runs out of memory after about forty
  const open = async () => { const p = await b.newPage(); await p.goto('http://localhost:8787/harness.html' + (process.env.SOUND ? '?sound=' + process.env.SOUND : '')); await p.waitForFunction(() => document.title === 'ready'); return p; };
  const seeds = [0x1a2b3c4d, 0x5e6f7081, 0x92a3b4c5, 0x0d1e2f30].slice(0, +(process.env.SEEDS || 1));
  let p = await open(), done = 0;
  for (const id of ids) {
    if (done++ % 12 === 11) { await p.close().catch(() => {}); p = await open(); }
    for (const seed of seeds) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try { const r = await p.evaluate(([i, sd]) => window.H.stems([i], sd, 10), [id, seed]); fs.appendFileSync(out, JSON.stringify({ id, seed, ...r }) + '\n'); break; }
        catch (e) {
          if (attempt) fs.appendFileSync(out, JSON.stringify({ id, seed, err: String(e).slice(0, 160) }) + '\n');
          await p.close().catch(() => {}); p = await open();
        }
      }
    }
  }
  await b.close();
})();
