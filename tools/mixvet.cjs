// How loud is each part of the band, in every style? Renders each part alone from the song's busiest section
// (harness.html, H.stems) and writes one line per style to /tmp/mix/<out>. Read the result with tools/mixvet.py.
// usage: node tools/mixvet.cjs <out.jsonl> <style id> [...]     (the local server must be running on 8787)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const out = process.argv[2], ids = process.argv.slice(3);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage(); await p.goto('http://localhost:8787/harness.html'); await p.waitForFunction(() => document.title === 'ready');
  for (const id of ids) {
    try { const r = await p.evaluate(([i]) => window.H.stems([i], 0x1a2b3c4d, 12), [id]); fs.appendFileSync(out, JSON.stringify({ id, ...r }) + '\n'); }
    catch (e) { fs.appendFileSync(out, JSON.stringify({ id, err: String(e).slice(0, 160) }) + '\n'); }
  }
  await b.close();
})();
