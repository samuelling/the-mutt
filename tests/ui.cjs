// Drive the page in headless Chrome: load, play, switch views, export; report console errors; save screenshots.
//   NODE_PATH=$(npm root -g) node tests/ui.cjs      (needs: node tools/serve.mjs running)
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const open = async (w, hgt, hash = '') => { const page = await browser.newPage({ viewport: { width: w, height: hgt } }); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message)); page.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); }); await page.goto('http://localhost:8787/index.html' + hash); await page.waitForSelector('.pin', { state: 'attached' }); return page; };
  const page = await open(1280, 1500);
  await page.screenshot({ path: '/tmp/ui-guided.png', fullPage: true });
  const info = await page.evaluate(() => ({ title: __mutt.song.title, breed: __mutt.song.breed, bpm: __mutt.song.bpm, secs: __mutt.song.sections.length, events: __mutt.song.events.length }));
  console.log('song', JSON.stringify(info));
  await page.click('#dockPlay');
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
  await page.click('#dockPlay');
  await page.click('[data-view="workshop"]'); await page.waitForTimeout(300); await page.screenshot({ path: '/tmp/ui-workshop.png', fullPage: true });
  await page.click('[data-view="audition"]'); await page.waitForTimeout(200);
  await page.click('#auditionList .a button'); await page.waitForFunction(() => __mutt.player.playing, null, { timeout: 60000 }); await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/ui-audition.png', fullPage: false });
  await page.click('#auditionList .a.playing button');
  // surprise a few times: every result must compose and start
  await page.click('[data-view="guided"]');
  for (let i = 0; i < 6; i++) { await page.click('#surprise'); await page.waitForTimeout(150); const s = await page.evaluate(() => (__mutt.song ? __mutt.song.breed + ' / ' + __mutt.song.events.length : 'NO SONG')); console.log('surprise', s); }
  await page.click('#dockPlay'); await page.waitForFunction(() => __mutt.player.playing && __mutt.player.beat > 2, null, { timeout: 60000 }); await page.click('#dockPlay');
  // reload from the link: same song?
  const hash = await page.evaluate(() => location.hash), t1 = await page.evaluate(() => __mutt.song.title + __mutt.song.events.length);
  const p2 = await open(390, 844, hash); const t2 = await p2.evaluate(() => __mutt.song.title + __mutt.song.events.length);
  console.log('link round-trip', t1 === t2 ? 'same song' : 'DIFFERENT ' + t1 + ' vs ' + t2);
  await p2.screenshot({ path: '/tmp/ui-phone.png', fullPage: true });
  // the radio: it plays on from leg to leg, goes where it is sent, and keeps playing through a change of pace and of band; its link is the
  // same station; its blend becomes a song; leaving the view stops it
  {
    const p = await open(1280, 900, '#radio=00000007&pace=quick'), on = () => p.evaluate(() => ({ playing: __mutt.player.playing, chain: !!__mutt.player.chain, leg: __mutt.player.song.leg && __mutt.player.song.leg.i, title: document.querySelector('#airTitle').textContent }));
    const live = () => p.waitForFunction(() => __mutt.player.playing && __mutt.player.chain, null, { timeout: 90000 });
    await p.click('#dockPlay'); await live(); const a = await on();
    await p.waitForFunction(() => __mutt.player.song.leg.i >= 1, null, { timeout: 60000 }); const c = await on();
    await p.selectOption('#airTo', 'kora'); const sent = await p.evaluate(() => __mutt.station.stops.includes('kora')), said = await p.textContent('#dockSub');
    await p.click('#pace button:nth-child(3)'); await live(); const d = await on(), kept = await p.evaluate(() => __mutt.station.stops.includes('kora') && __mutt.station.pace === 'slow');
    await p.click('#radio [data-s="studio"]'); await p.waitForFunction(() => __mutt.player.rig.sound === 'studio', null, { timeout: 90000 }); await live(); const e = await on();
    await p.click('#radio [data-s="16"]'); await p.waitForFunction(() => __mutt.player.rig.sound === '16', null, { timeout: 90000 }); await live();
    const link = await p.evaluate(() => location.hash); await p.click('#airKeep'); await p.waitForTimeout(300);
    const after = await p.evaluate(() => ({ playing: __mutt.player.playing, rows: __mutt.patch.rows.map((r) => r.genre), song: !!__mutt.song, hash: location.hash.slice(0, 12) }));
    await p.click('#dockPlay'); await p.waitForFunction(() => __mutt.player.playing && !__mutt.player.chain && __mutt.player.beat > 1, null, { timeout: 60000 });
    const ok = a.chain && c.leg >= 1 && sent && kept && d.playing && e.playing && !after.playing && after.rows.length && after.song && !after.hash.startsWith('#radio');
    console.log('radio', ok ? 'ok' : 'WRONG', JSON.stringify({ a, c, sent, said, kept, d, e, link, after })); if (!ok) errs.push('radio'); await p.close();
  }
  // mutts on the radio: the hand-patched one opens a station and is in its link; the switch to purebreds keeps the music going and ends the strays
  {
    const p = await open(393, 852), live = () => p.waitForFunction(() => __mutt.player.playing && __mutt.player.chain, null, { timeout: 90000 });
    const name = await p.evaluate(() => __mutt.song.title); await p.click('#toRadio'); await live();
    const a = await p.evaluate(() => ({ title: document.querySelector('#airTitle').textContent, first: __mutt.station.stop(0), hash: location.hash, mode: document.querySelector('#breeds .on').dataset.b, stops: Array.from({ length: 25 }, (_, k) => __mutt.station.stop(k)), own: [...document.querySelectorAll('#airTo optgroup')][0].label, wide: document.documentElement.scrollWidth > innerWidth }));
    await p.screenshot({ path: '/tmp/ui-mutt-phone.png', fullPage: true });
    const q = await open(1280, 900, a.hash), again = await q.evaluate(() => Array.from({ length: 25 }, (_, k) => __mutt.station.stop(k))); await q.close();
    await p.click('#breeds [data-b="pure"]'); await live(); const c = await p.evaluate(() => ({ here: __mutt.station.stop(0), strays: Array.from({ length: 25 }, (_, k) => __mutt.station.stop(k + 1)).filter((x) => x.includes('~')).length, hash: location.hash }));
    await p.click('#airKeep'); await p.waitForTimeout(300); const rows = await p.evaluate(() => __mutt.patch.rows.map((r) => r.genre));
    const ok = a.title.startsWith(name) && a.first.includes('~') && a.mode === 'mutt' && a.own === 'Your mutts' && !a.wide && a.stops.some((x, i) => i && x.includes('~')) && again.join() === a.stops.join() && c.here === a.first && !c.strays && c.hash.includes('breeds=pure') && rows.join() === 'bossa,dnb';
    console.log('mutts', ok ? 'ok' : 'WRONG', JSON.stringify({ name, title: a.title, first: a.first, hash: a.hash.slice(0, 90), same: again.join() === a.stops.join(), c, rows })); if (!ok) errs.push('mutts'); await p.close();
  }
  // on a phone: the whole matrix shows without sideways scrolling, a tap steps a pin, the slider tunes it, and a swipe that starts on a pin scrolls;
  // no view is wider than the screen, nothing in the header overlaps, and the player bar plays
  for (const [w, hgt] of [[320, 500], [375, 560], [393, 660], [430, 745], [844, 340], [744, 1000]]) {
    const cx = await browser.newContext({ viewport: { width: w, height: hgt }, isMobile: true, hasTouch: true }), p = await cx.newPage(); p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    await p.goto('http://localhost:8787/index.html'); await p.waitForSelector('.pin');
    const fits = await p.evaluate(() => { const b = document.querySelector('#board').getBoundingClientRect(), r = [...document.querySelectorAll('.pin')].map((e) => e.getBoundingClientRect()); return document.documentElement.scrollWidth <= innerWidth && b.right <= innerWidth && r.every((q) => q.left >= b.left && q.right <= b.right); });
    const val = () => p.evaluate(() => __mutt.patch.rows[1].w.form);
    const v0 = await val(); await p.tap('.pin[data-r="1"][data-g="form"]'); const v1 = await val();
    await p.evaluate(() => { const i = document.querySelector('#tune input'); i.value = 5; i.dispatchEvent(new Event('input')); }); const v2 = await val();
    await p.evaluate(() => scrollTo(0, 0)); await p.locator('.pin[data-r="0"][data-g="feel"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(150);
    const q = await p.locator('.pin[data-r="0"][data-g="feel"]').boundingBox(), y = q.y + q.height / 2, x = q.x + q.width / 2, y0 = await p.evaluate(() => scrollY), cdp = await cx.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 10 }] }); await p.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(300);
    const moved = (await p.evaluate(() => scrollY)) - y0;
    const wide = []; await p.evaluate(() => scrollTo(0, 0));
    for (const v of ['workshop', 'audition', 'radio', 'guided']) { await p.tap(`[data-view="${v}"]`); await p.waitForTimeout(100); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(v); }
    const clash = await p.evaluate(() => { const r = [...document.querySelectorAll('.spine, .views button')].map((e) => e.getBoundingClientRect()); return r.some((a, i) => r.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); });
    if (w === 393) { await p.tap('#dockPlay'); await p.waitForFunction(() => __mutt.player.playing && __mutt.player.beat > 2, null, { timeout: 60000 }); console.log('player bar:', await p.textContent('#dockPlay'), '|', await p.textContent('#dockSub')); await p.tap('#dockPlay'); }
    if (wide.length || clash) errs.push(`touch ${w}: too wide ${wide.join(',') || 'none'}, header overlaps ${clash}`);
    const ok = !wide.length && !clash && fits && v0 === 0 && Math.abs(v1 - 1 / 3) < 0.01 && Math.abs(v2 - 5 / 9) < 0.01 && moved > 50;
    console.log(`touch ${w}x${hgt}: ${ok ? 'ok' : 'WRONG'} (fits ${fits}, tap ${v1.toFixed(2)}, slider ${v2.toFixed(2)}, swipe scrolled ${Math.round(moved)})`); if (!ok) errs.push('touch layout ' + w);
    await cx.close();
  }
  console.log(errs.length ? 'CONSOLE:\n  ' + [...new Set(errs)].slice(0, 15).join('\n  ') : 'no console errors');
  await browser.close();
})();
