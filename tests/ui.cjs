// Drive the page in headless Chrome: load, play, switch views, export; report console errors; save screenshots.
//   NODE_PATH=$(npm root -g) node tests/ui.cjs      (needs: node tools/serve.mjs running)
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const open = async (w, hgt, hash = '') => { const page = await browser.newPage({ viewport: { width: w, height: hgt } }); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message)); page.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); }); await page.goto('http://localhost:8787/index.html' + hash); await page.waitForSelector('.pin'); return page; };
  const page = await open(1280, 1500);
  await page.screenshot({ path: '/tmp/ui-guided.png', fullPage: true });
  const info = await page.evaluate(() => ({ title: __mutt.song.title, breed: __mutt.song.breed, bpm: __mutt.song.bpm, secs: __mutt.song.sections.length, events: __mutt.song.events.length }));
  console.log('song', JSON.stringify(info));
  await page.click('#play');
  await page.waitForFunction(() => __mutt.player.playing && __mutt.player.beat > 6, null, { timeout: 60000 });
  console.log('playing, beat', await page.evaluate(() => __mutt.player.beat.toFixed(1)), 'status:', await page.textContent('#status'), '| now:', (await page.textContent('#now')).slice(0, 120));
  // change a pin while playing (hot swap), then motion
  await page.click('.pin[data-r="0"][data-g="harmony"]'); await page.waitForTimeout(400);
  await page.click('#motionType [data-m="trade"]'); await page.waitForTimeout(1500);
  console.log('after edits: playing', await page.evaluate(() => __mutt.player.playing), 'mods', await page.evaluate(() => __mutt.patch.mods.length), 'hash', (await page.evaluate(() => location.hash)).slice(0, 110));
  await page.screenshot({ path: '/tmp/ui-playing.png', fullPage: true });
  // the Sound switch while playing: the band changes, the trims change with it, and the song plays on from where it was
  const band = () => page.evaluate(() => ({ sound: __mutt.player.rig.sound, playing: __mutt.player.playing, beat: +__mutt.player.beat.toFixed(1), url: location.search, on: document.querySelector('#sound .on').dataset.s, ids: [...__mutt.player.rig.tracks.values()].map((t) => t.id).join(',') }));
  const b0 = await band();
  await page.click('#sound [data-s="studio"]'); await page.waitForFunction(() => __mutt.player.rig.sound === 'studio' && __mutt.player.playing, null, { timeout: 60000 }); await page.waitForTimeout(1500);
  const b1 = await band(), now1 = (await page.textContent('#now')).slice(0, 100);
  await page.click('#sound [data-s="16"]'); await page.waitForFunction(() => __mutt.player.rig.sound === '16' && __mutt.player.playing, null, { timeout: 60000 }); await page.waitForTimeout(1500);
  const b2 = await band();
  console.log('sound switch', `${b0.sound}@${b0.beat} -> ${b1.sound}@${b1.beat} (url ${b1.url}, button ${b1.on}, playing ${b1.playing}, engines ${b1.ids.split(',')[0]}) -> ${b2.sound}@${b2.beat} (url '${b2.url}', playing ${b2.playing}, engines ${b2.ids.split(',')[0]}) | studio now: ${now1}`);
  await page.click('#play');
  await page.click('[data-view="workshop"]'); await page.waitForTimeout(300); await page.screenshot({ path: '/tmp/ui-workshop.png', fullPage: true });
  await page.click('[data-view="audition"]'); await page.waitForTimeout(200);
  await page.click('#auditionList .a button'); await page.waitForFunction(() => __mutt.player.playing, null, { timeout: 60000 }); await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/ui-audition.png', fullPage: false });
  await page.click('#auditionList .a.playing button');
  // surprise a few times: every result must compose and start
  await page.click('[data-view="guided"]');
  for (let i = 0; i < 6; i++) { await page.click('#surprise'); await page.waitForTimeout(150); const s = await page.evaluate(() => (__mutt.song ? __mutt.song.breed + ' / ' + __mutt.song.events.length : 'NO SONG')); console.log('surprise', s); }
  await page.click('#play'); await page.waitForFunction(() => __mutt.player.playing && __mutt.player.beat > 2, null, { timeout: 60000 }); await page.click('#play');
  // reload from the link: same song?
  const hash = await page.evaluate(() => location.hash), t1 = await page.evaluate(() => __mutt.song.title + __mutt.song.events.length);
  const p2 = await open(390, 844, hash); const t2 = await p2.evaluate(() => __mutt.song.title + __mutt.song.events.length);
  console.log('link round-trip', t1 === t2 ? 'same song' : 'DIFFERENT ' + t1 + ' vs ' + t2);
  await p2.screenshot({ path: '/tmp/ui-phone.png', fullPage: true });
  console.log(errs.length ? 'CONSOLE:\n  ' + [...new Set(errs)].slice(0, 15).join('\n  ') : 'no console errors');
  await browser.close();
})();
