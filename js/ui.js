// The interface: a guided four-step flow (pick styles, patch the matrix, add motion, listen), with the
// workshop view adding the full controls and the audition view playing every style on its own.
import { GROUPS, BY_GROUP, GENE } from './genes.js';
import { GENRES, GENRE, FAMILIES } from './genres.js';
import { newPatch, addRow, GROUP_IDS, pinsAt, normalize, genomeAt, encodePatch, decodePatch } from './blend.js';
import { compose, barAt } from './compose.js';
import { Player, renderSong, wavBlob } from './audio.js';
import { SOUND, setSound } from './sound.js';
import { sixteen } from './sixteen.js';
import { VOICES } from './voices.js';
import { midiFile } from './midi.js';
import { hex8, clamp, u } from './rng.js';
import { Station, PACES } from './radio.js';
import { breed, fromPatch, flatten, lineage, placeOf } from './mutts.js';
import { Planet } from './planet.js';
import { native, giveLink, giveFile, tick } from './native.js';

const APP = 'The Mutt';
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k === 'style') e.style.cssText = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]); } for (const c of kids.flat()) if (c != null) e.append(c); return e; };
const MAX_ROWS = 8, AUDITION_SEED = 0x1A2B3C4D;

let patch = newPatch((Math.random() * 2 ** 32) >>> 0);
let motion = { type: 'still', from: 0, to: 1, period: 8, layers: GROUP_IDS.slice() };
let song = null, view = 'guided', family = FAMILIES[0].id, geneTab = 'drums', audPlaying = null;
const player = new Player();
const store = { get() { try { return JSON.parse(localStorage.getItem('mutt.flags') || '[]'); } catch (e) { return []; } }, set(v) { try { localStorage.setItem('mutt.flags', JSON.stringify(v)); } catch (e) { /* private mode */ } } };
const flags = new Set(store.get());

// ---------------------------------------------------------------- colours
function rowColor(i) {
  const g = GENRE[patch.rows[i].genre]; let dup = 0;
  for (let j = 0; j < i; j++) if (GENRE[patch.rows[j].genre].family === g.family) dup++;
  return `hsl(${(g.hue + dup * 24) % 360} ${68 - dup * 6}% ${62 + (dup % 2) * 10}%)`;
}
const famColor = (f) => `hsl(${f.hue} 68% 60%)`;

// ---------------------------------------------------------------- motion -> modulation routes
function buildMods() {
  const n = patch.rows.length, m = motion, mods = [];
  if (n < 2 || m.type === 'still') { patch.mods = []; return; }
  const from = Math.min(m.from, n - 1), to = Math.min(m.to === from ? (from + 1) % n : m.to, n - 1);
  const pair = (amt) => m.layers.flatMap((col) => [{ row: from, col, amt: -amt }, { row: to, col, amt }]);
  if (m.type === 'drift') mods.push({ id: 0, src: 'ramp', targets: pair(1) });
  if (m.type === 'trade') mods.push({ id: 0, src: 'lfo', shape: 'square', period: m.period * 2, phase: 0.5, targets: pair(1) });
  if (m.type === 'wave') mods.push({ id: 0, src: 'lfo', shape: 'sine', period: m.period * 2, phase: 0.75, targets: pair(1) });
  if (m.type === 'knob') mods.push({ id: 0, src: 'macro', targets: pair(1) });
  if (m.type === 'wander') patch.rows.forEach((_, row) => mods.push({ id: row, src: 'steps', period: m.period, targets: m.layers.map((col) => ({ row, col, amt: 0.9 })) }));
  patch.mods = mods;
}

// ---------------------------------------------------------------- state <-> URL
function save() {
  if (view === 'radio') { try { history.replaceState(null, '', '#radio=' + station.code + (station.breeds === 'pure' ? '&breeds=pure' : '') + (station.pace === 'steady' ? '' : '&pace=' + station.pace) + (station.sent.length ? '&to=' + encodeURIComponent(station.sent.map(([k, id]) => k + '*' + id).join('|')) : '')); } catch (e) { /* as below */ } return; }
  const x = [motion.type, motion.from, motion.to, motion.period, GROUP_IDS.map((g) => (motion.layers.includes(g) ? 1 : 0)).join('')].join('.');
  const ov = Object.entries(patch.overrides).filter(([, v]) => typeof v === 'number').map(([k, v]) => k + ':' + (+v.toFixed(3))).join(',');
  try { history.replaceState(null, '', '#' + encodePatch({ ...patch, mods: [] }) + '&x=' + x + (ov ? '&v=' + ov : '')); } catch (e) { /* a sandboxed frame may refuse; the song still plays */ }
}
function load() {
  const p = decodePatch(location.hash);
  if (!p) return false;
  patch = p; patch.mods = [];
  const q = new URLSearchParams(location.hash.slice(1)), x = (q.get('x') || '').split('.');
  if (x.length === 5) motion = { type: x[0], from: +x[1] || 0, to: +x[2] || 0, period: +x[3] || 8, layers: GROUP_IDS.filter((_, i) => x[4][i] === '1') };
  for (const kv of (q.get('v') || '').split(',')) { const [k, v] = kv.split(':'); if (GENE[k] && isFinite(+v)) patch.overrides[k] = +v; }
  return true;
}

// ---------------------------------------------------------------- compose and refresh
let timer = 0;
function changed(now) { clearTimeout(timer); timer = setTimeout(refresh, now ? 0 : 90); }
function refresh() {
  buildMods(); save();
  song = patch.rows.length ? compose(patch) : null;
  renderDeck(); renderTimeline(); renderShares(); renderGenes(); renderModTable();
  if (song && player.playing && !onAir) { status(''); player.load(song).catch(fail); }
}
let note = '';
function status(msg, err) { const s = $('#status'); s.textContent = msg; s.classList.toggle('err', !!err); note = msg; renderDock(); }
const fail = (e) => { console.error(e); status('That didn’t work: ' + (e && e.message ? e.message : e), true); };

// ---------------------------------------------------------------- step 1
let shownFamily = null;
function renderPick() {
  // on a phone both lists swipe sideways: a redraw keeps their place, and a new family starts its styles from the left
  const fams = $('#families'), gens = $('#genres'), at = [fams.scrollLeft, shownFamily === family ? gens.scrollLeft : 0];
  fams.replaceChildren(...FAMILIES.map((f) => h('button', { class: f.id === family ? 'on' : '', onclick: () => { family = f.id; renderPick(); } }, f.name)));
  const has = new Set(patch.rows.map((r) => r.genre));
  gens.replaceChildren(...GENRES.filter((g) => g.family === family).map((g) => h('button', { 'aria-pressed': has.has(g.id), style: `--c:${famColor(g)}`, onclick: () => toggleGenre(g.id) }, h('span', { class: 'dot' }), g.name)));
  [fams.scrollLeft, gens.scrollLeft] = at;
  if (shownFamily !== family) { const on = $('.on', fams); if (on && fams.scrollWidth > fams.clientWidth) fams.scrollLeft = on.offsetLeft - (fams.clientWidth - on.offsetWidth) / 2; shownFamily = family; }
  const ch = $('#chosen');
  if (!patch.rows.length) ch.replaceChildren(h('span', { class: 'empty' }, 'No styles yet. Pick a family above, then a style.'));
  else ch.replaceChildren(...patch.rows.map((r, i) => h('span', { class: 'chip', style: `--c:${rowColor(i)}` }, h('span', { class: 'dot' }), GENRE[r.genre].name, h('button', { 'aria-label': 'Remove ' + GENRE[r.genre].name, onclick: () => { patch.rows.splice(i, 1); motion.from = 0; motion.to = 1; all(); } }, '×'))));
}
function toggleGenre(id) {
  const i = patch.rows.findIndex((r) => r.genre === id);
  if (i >= 0) patch.rows.splice(i, 1);
  else if (patch.rows.length < MAX_ROWS) addRow(patch, id, 1);
  else return status(`The matrix holds ${MAX_ROWS} styles. Remove one first.`, true);
  all();
}
function surprise() {
  const R = () => Math.random(), n = R() < 0.6 ? 2 : 3, fams = FAMILIES.slice().sort(() => R() - 0.5).slice(0, n);
  patch.rows = []; patch.overrides = {};
  for (const f of fams) { const gs = GENRES.filter((g) => g.family === f.id); addRow(patch, gs[Math.floor(R() * gs.length)].id, 1); }
  patch.seed = (R() * 2 ** 32) >>> 0;
  quick(R() < 0.5 ? 'split' : R() < 0.5 ? 'one' : 'equal', true);
  family = fams[0].id; all();
}

// ---------------------------------------------------------------- step 2: the board
let picked = null;      // the pin last touched, which the slider under the board fine-tunes on a touch screen
function renderBoard() {
  const b = $('#board'); b.style.setProperty('--cols', GROUP_IDS.length); b.classList.toggle('many', patch.rows.length > 6);
  const kids = [h('div')];
  for (const [, name, what] of GROUPS) kids.push(h('div', { class: 'colHead', onclick: () => { picked = null; renderTune(`${name}: ${what}.`); } }, h('span', {}, name), h('small', {}, what)));
  patch.rows.forEach((r, i) => {
    kids.push(h('div', { class: 'rowHead', style: `--c:${rowColor(i)}` }, h('span', { class: 'dot' }), h('span', {}, GENRE[r.genre].name)));
    for (const g of GROUP_IDS) kids.push(h('div', { class: 'cell' }, pin(i, g)));
  });
  if (!patch.rows.length) kids.push(h('div', { class: 'rowHead empty', style: 'grid-column:1/-1;padding:1.2rem 0;color:#9db0a9' }, 'Rows appear here as you pick styles.'));
  else { kids.push(h('div', { class: 'shareLabel' }, 'Who drives it')); for (const g of GROUP_IDS) kids.push(h('div', { class: 'share', 'data-g': g })); kids.push(h('div', { class: 'tune', id: 'tune' })); }
  b.replaceChildren(...kids);
  if (picked && picked.genre !== (patch.rows[picked.i] || {}).genre) picked = null;
  renderTune(); renderShares();
}
function setPin(i, g, v) {
  const w = patch.rows[i].w, was = w[g]; w[g] = Math.round(clamp(v) * 9) / 9; if (w[g] !== was) tick();   // ninths: the resolution of a shared link, so a link replays exactly this song
  const el = $(`.pin[data-r="${i}"][data-g="${g}"]`); el.style.setProperty('--a', w[g]); el.setAttribute('aria-valuenow', w[g].toFixed(2));
  renderShares(); changed();
}
const nextStep = (v) => (v < 0.17 ? 3 / 9 : v < 0.5 ? 6 / 9 : v < 0.84 ? 1 : 0);
function pick(i, g) { picked = { i, g, genre: patch.rows[i].genre }; renderTune(); }
// touch only (css): what the last tapped pin is and a slider for it, since a finger covers the pin and a drag has to scroll the page
function renderTune(note) {
  const t = $('#tune'); if (!t) return;
  for (const el of $$('.pin')) el.classList.toggle('picked', !!picked && +el.dataset.r === picked.i && el.dataset.g === picked.g);
  if (note || !picked) return t.replaceChildren(h('span', { class: 'say' }, note || 'Tap to push a pin in, again for more.'));
  const { i, g } = picked, name = GENRE[patch.rows[i].genre].name, layer = GROUPS.find((x) => x[0] === g)[1], pct = (v) => Math.round(v * 100) + '%';
  const out = h('output', {}, pct(patch.rows[i].w[g]));
  t.replaceChildren(h('span', { class: 'say', style: `--c:${rowColor(i)}` }, h('span', { class: 'dot' }), h('span', {}, `${name} in ${layer}`), out),
    h('input', { type: 'range', min: 0, max: 9, step: 1, value: Math.round(patch.rows[i].w[g] * 9), style: `--c:${rowColor(i)}`, 'aria-label': `${name} into ${layer}`, oninput: (e) => { setPin(i, g, +e.target.value / 9); out.textContent = pct(patch.rows[i].w[g]); } }));
}
function pin(i, g) {
  const el = h('button', { class: 'pin', style: `--c:${rowColor(i)};--a:${patch.rows[i].w[g]}`, 'data-r': i, 'data-g': g, role: 'slider', 'aria-valuemin': 0, 'aria-valuemax': 1, 'aria-valuenow': patch.rows[i].w[g].toFixed(2), 'aria-label': `${GENRE[patch.rows[i].genre].name} into ${g}` });
  const set = (v) => { setPin(i, g, v); if (picked) pick(i, g); };
  // a mouse drags a pin up and down; on a touch screen that movement scrolls the page, so a finger taps through the steps and the slider does the rest
  let y0 = 0, v0 = 0, moved = false;
  const mouse = (e) => e.pointerType === 'mouse';
  el.addEventListener('pointerdown', (e) => { if (!mouse(e)) return; y0 = e.clientY; v0 = patch.rows[i].w[g]; moved = false; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!mouse(e) || !el.hasPointerCapture(e.pointerId)) return; const d = y0 - e.clientY; if (Math.abs(d) > 5) moved = true; if (moved) set(v0 + d / 90); });
  el.addEventListener('click', (e) => { if (moved) { moved = false; return; } if (e.pointerType && !mouse(e)) picked = { i, g, genre: patch.rows[i].genre }; set(nextStep(patch.rows[i].w[g])); });
  el.addEventListener('keydown', (e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { set(patch.rows[i].w[g] + d / 9); e.preventDefault(); } });
  return el;
}
// pins and share bars as they stand at a bar (or at rest)
function renderShares(bar = null) {
  if (!patch.rows.length) return;
  const pins = pinsAt(patch, bar, song ? song.bars : 1), W = normalize(pins, patch.sharp);
  for (const el of $$('.share')) { const g = el.dataset.g; el.replaceChildren(...patch.rows.map((_, i) => h('i', { style: `--c:${rowColor(i)};width:${(W[i][g] * 100).toFixed(1)}%` }))); }
  for (const el of $$('.pin')) { const r = +el.dataset.r, g = el.dataset.g; if (!pins[r]) continue; const live = bar !== null && Math.abs(pins[r][g] - patch.rows[r].w[g]) > 0.01; el.style.setProperty('--a', bar !== null ? pins[r][g] : patch.rows[r].w[g]); el.classList.toggle('live', live); }
}
function quick(kind, silent) {
  const n = patch.rows.length; if (!n) return;
  const rhythm = ['feel', 'drums', 'bass', 'form'];
  patch.rows.forEach((r, i) => { for (const g of GROUP_IDS) {
    if (kind === 'equal') r.w[g] = 1;
    else if (kind === 'split') r.w[g] = n === 1 ? 1 : i === 0 ? (rhythm.includes(g) ? 1 : 0) : i === 1 ? (rhythm.includes(g) ? 0 : 1) : 3 / 9;
    else r.w[g] = (GROUP_IDS.indexOf(g) + Math.floor(u(patch.seed, 'q') * n)) % n === i ? 1 : 0;
  } });
  if (!silent) { renderBoard(); changed(true); }
}

// ---------------------------------------------------------------- step 3
function renderMotion() {
  for (const b of $$('#motionType button')) b.classList.toggle('on', b.dataset.m === motion.type);
  const o = $('#motionOpts'), n = patch.rows.length;
  if (motion.type === 'still') return o.replaceChildren(h('span', { class: 'empty' }, 'The matrix stays as you patched it for the whole song.'));
  if (n < 2) return o.replaceChildren(h('span', { class: 'empty' }, 'Motion needs at least two styles.'));
  const sel = (key) => h('select', { onchange: (e) => { motion[key] = +e.target.value; changed(true); renderMotion(); } }, patch.rows.map((r, i) => h('option', { value: i, selected: motion[key] === i ? '' : null }, GENRE[r.genre].name)));
  const kids = [];
  if (motion.type !== 'wander') kids.push(h('label', {}, h('span', {}, motion.type === 'drift' ? 'From' : 'Between'), sel('from')), h('label', {}, h('span', {}, motion.type === 'drift' ? 'to' : 'and'), sel('to')));
  if (motion.type === 'trade' || motion.type === 'wave' || motion.type === 'wander') kids.push(h('label', {}, h('span', {}, 'every'), h('select', { onchange: (e) => { motion.period = +e.target.value; changed(true); } }, [2, 4, 8, 16].map((p) => h('option', { value: p, selected: motion.period === p ? '' : null }, p + ' bars')))));
  kids.push(h('span', { class: 'layers' }, h('span', { class: 'in' }, 'in '), GROUPS.map(([g, name]) => h('button', { class: motion.layers.includes(g) ? 'on' : '', onclick: () => { motion.layers = motion.layers.includes(g) ? motion.layers.filter((x) => x !== g) : [...motion.layers, g]; renderMotion(); changed(true); } }, name))));
  if (motion.type === 'knob') kids.push(h('label', {}, GENRE[patch.rows[Math.min(motion.from, n - 1)].genre].name, h('input', { type: 'range', class: 'knob', min: 0, max: 1, step: 0.01, value: patch.macro, oninput: (e) => { patch.macro = +e.target.value; renderShares(player.playing ? curBar : 0); changed(); } }), GENRE[patch.rows[Math.min(motion.to, n - 1)].genre].name));
  o.replaceChildren(...kids);
}
function renderModTable() {
  const el = $('#modTable'); if (!el) return;
  if (!patch.mods.length) return el.replaceChildren('No modulation routed.');
  const src = { lfo: 'wave', ramp: 'ramp over the song', steps: 'random steps', macro: 'the knob' };
  el.replaceChildren(...patch.mods.map((m) => h('div', {}, `${src[m.src]}${m.period ? ' / ' + m.period + ' bars' : ''}${m.shape ? ' (' + m.shape + ')' : ''} → ` + m.targets.map((t) => `${GENRE[patch.rows[t.row].genre].name}·${t.col} ${t.amt > 0 ? '+' : ''}${t.amt}`).join(', '))));
}

// ---------------------------------------------------------------- step 4
let curBar = 0, curSec = -1;
function renderDeck() {
  $('#seed').value = hex8(patch.seed);
  renderDock();
  for (const id of ['play', 'midi', 'wav', 'link', 'reroll', 'toRadio']) $('#' + id).disabled = !song;
  if (!song) { $('#title').textContent = 'Pick a style to start'; $('#sub').textContent = ''; $('#now').replaceChildren(); return; }
  $('#title').textContent = song.title;
  const mm = Math.floor(song.seconds / 60), ss = String(Math.round(song.seconds % 60)).padStart(2, '0');
  $('#sub').textContent = `${song.act}. ${song.breed}. ${song.tempoMap && song.tempoMap.from !== song.tempoMap.to ? song.tempoMap.from + ' to ' + song.tempoMap.to : song.bpm} BPM, ${song.meterLabel}, ${song.keyName}, ${mm}:${ss}`;
  renderNow(Math.max(0, curSec));
}
function renderTimeline() {
  const t = $('#timeline');
  if (!song) return t.replaceChildren();
  const secs = song.sections.map((s, i) => {
    const mix = patch.rows.map((_, r) => GROUP_IDS.reduce((a, g) => a + s.W[r][g], 0) / GROUP_IDS.length);
    return h('button', { class: 'sec', style: `--bars:${s.bars};--e:${s.energy.toFixed(2)}`, title: `${s.name}: ${s.bars} bars. Click to play from here.`, onclick: () => start(s.beat0) },
      h('span', { class: 'bar' }, mix.map((w, r) => h('i', { style: `--c:${rowColor(r)};--w:${Math.max(0.0001, w).toFixed(3)}` }))), h('span', { class: 'lab' }, s.name));
  });
  t.replaceChildren(...secs, h('span', { class: 'head', id: 'head', hidden: !player.playing ? '' : null }));
}
// what plays a part: in the 16-bit band, the voice that stands for the instrument the style asked for
const voiceName = (role, key) => (SOUND === '16' ? (VOICES[sixteen(role, key).preset] || key.replace(':', ' ')).toLowerCase() : key.replace(':', ' '));
function renderNow(si) {
  if (!song) return;
  const s = song.sections[Math.min(si, song.sections.length - 1)], who = Object.entries(s.on).filter(([, v]) => v).map(([r]) => (r === 'perc' ? `${s.inst.perc} percussion` : `${r}: ${voiceName(r, s.inst[r])}`));
  const step = Math.max(0, Math.floor((curBar - s.bar) * song.stepsPerBar));
  let ch = s.chords[0]; for (const c of s.chords) if (c.step <= step) ch = c;
  $('#now').replaceChildren(
    h('div', {}, h('b', {}, s.name), h('span', {}, ` bar ${Math.min(s.bars, Math.floor(curBar - s.bar) + 1)} of ${s.bars}`)),
    h('div', {}, h('b', {}, ch ? ch.name : ''), h('span', {}, ch ? ` (${ch.rn}) in ${song.keyName} ${s.scale}` : '')),
    h('div', {}, h('span', {}, who.join(', '))));
}
// the phone's player bar: in the Audition view it is there only while a style plays, and names that style
function renderDock() {
  if (view === 'radio') return radioDock();
  $('#dockNew').textContent = 'New seed';
  const d = $('#dock'), aud = view === 'audition', on = player.playing;
  d.hidden = aud && !audPlaying;
  for (const b of [$('#play'), $('#dockPlay')]) { b.textContent = on ? 'Stop' : 'Play'; b.classList.toggle('on', on); b.disabled = !song && !audPlaying; }
  $('#dockNew').hidden = aud; $('#dockNew').disabled = !song;
  $('#dockTitle').textContent = audPlaying ? GENRE[audPlaying].name : song ? song.title : 'Pick a style to start';
  const s = song && song.sections[Math.max(0, Math.min(curSec, song.sections.length - 1))];
  $('#dockSub').textContent = note || (audPlaying || !song ? '' : on ? `${s.name}, bar ${Math.max(1, Math.min(s.bars, Math.floor(curBar - s.bar) + 1))} of ${s.bars}` : `${song.bpm} BPM, ${song.meterLabel}, ${song.keyName}`);
  $('#dockLine').style.setProperty('--x', on && song && !audPlaying ? clamp(curBar / song.bars).toFixed(4) : 0);
}
player.onTick = (beat, si) => {
  if (onAir) return radioTick(beat);
  if (!song) return;
  curBar = barAt(song, beat);
  const head = $('#head'), tl = $('#timeline');
  if (head && player.playing) { head.hidden = false; head.style.setProperty('--x', (clamp(curBar / song.bars) * tl.clientWidth).toFixed(1) + 'px'); } else if (head) head.hidden = true;
  if (si !== curSec || player.playing) { curSec = si; $$('.sec').forEach((e, i) => e.classList.toggle('cur', player.playing && i === si)); renderNow(si); }
  if (patch.mods.length) renderShares(player.playing ? Math.floor(curBar) : null);
  if (view === 'workshop' && si !== lastGeneSec) renderGenes();
  renderDock();
};
player.onEnd = () => { audPlaying = null; renderAudition(); renderShares(); renderDock(); };
player.onLoad = (done, total, name) => status(done < total ? `Loading instruments: ${done} of ${total} (${name.replace(':', ' ')})` : '');
async function start(beat = 0) {
  if (!song) return;
  try { status('Loading instruments…'); audPlaying = null; await player.load(song); status(''); warnFailed(song); await player.play(beat); stayAwake(true); onCard(song.title, song.breed, APP); } catch (e) { fail(e); }
}
function warnFailed(s) { const bad = Object.values(s.tracks).filter((t) => { const x = player.rig.tracks.get(t.id); return x && x.failed; }).map((t) => t.inst.replace(':', ' ')); if (bad.length) status(`Could not load: ${bad.join(', ')}. Those parts are silent.`, true); }
function stop() { if (onAir) return radioStop(); player.stop(); stayAwake(false); audPlaying = null; renderAudition(); renderShares(); renderDock(); }
const fileBase = () => `${song.title.replace(/[^\w]+/g, '-')}-${hex8(song.seed)}`;

// ---------------------------------------------------------------- workshop: the genome in force
let lastGeneSec = -2;
function renderGenes() {
  if (view !== 'workshop') return;
  const tabs = $('#geneTabs'); tabs.replaceChildren(...GROUPS.map(([g, name]) => h('button', { class: g === geneTab ? 'on' : '', onclick: () => { geneTab = g; renderGenes(); } }, name)));
  const tb = $('#geneTable');
  if (!patch.rows.length) return tb.replaceChildren(h('span', { class: 'empty' }, 'Pick a style first.'));
  lastGeneSec = player.playing ? curSec : -1;
  const sec = song && player.playing ? song.sections[Math.max(0, curSec)] : null;
  const G = sec ? sec.G : genomeAt(patch, null).G;
  const pos = (spec, v) => clamp(spec.kind === 'log' ? Math.log(v / spec.min) / Math.log(spec.max / spec.min) : (v - spec.min) / (spec.max - spec.min));
  const unpos = (spec, x) => (spec.kind === 'log' ? spec.min * Math.pow(spec.max / spec.min, x) : spec.min + x * (spec.max - spec.min));
  tb.replaceChildren(...BY_GROUP[geneTab].filter((spec) => !spec.hidden).map((spec) => {
    const v = G[spec.id];
    if (spec.kind === 'cat') { const tot = Object.values(v).reduce((a, b) => a + b, 0) || 1; return h('div', { class: 'gene' }, h('span', {}, spec.label), h('span', { class: 'cat' }, Object.entries(v).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, w]) => `${k.replace(':', ' ')} ${Math.round((100 * w) / tot)}%`).join(', '))); }
    if (spec.kind === 'pc') { const D = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7']; return h('div', { class: 'gene' }, h('span', {}, spec.label), h('span', { class: 'cat' }, D.map((d, i) => (v[i] >= 0.5 ? d : v[i] >= 0.12 ? `(${d})` : null)).filter(Boolean).join(' ') + (sec ? `, reads as ${sec.scale}` : ''))); }
    const over = typeof patch.overrides[spec.id] === 'number';
    const track = h('div', { class: 'track', title: 'Drag to override. Click the number to release.' }, h('div', { class: 'fill', style: `width:${(pos(spec, v) * 100).toFixed(1)}%` }), patch.rows.map((r, i) => h('div', { class: 'tick', style: `--c:${rowColor(i)};left:${(pos(spec, GENRE[r.genre].genome[spec.id]) * 100).toFixed(1)}%` })));
    const drag = (e) => { const b = track.getBoundingClientRect(); patch.overrides[spec.id] = +unpos(spec, clamp((e.clientX - b.left) / b.width)).toPrecision(3); changed(); renderGenesSoon(); };
    // a finger on a bar may only be scrolling the page (css lets it), so it has to go sideways first; a tap counts too
    let x0 = null;
    track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { track.setPointerCapture(e.pointerId); drag(e); } else x0 = e.clientX; });
    track.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' && x0 !== null && Math.abs(e.clientX - x0) > 6) { track.setPointerCapture(e.pointerId); x0 = null; } if (track.hasPointerCapture(e.pointerId)) drag(e); });
    track.addEventListener('pointerup', (e) => { if (x0 !== null) drag(e); x0 = null; });
    track.addEventListener('pointercancel', () => { x0 = null; });
    track.addEventListener('dblclick', () => { delete patch.overrides[spec.id]; changed(true); });
    return h('div', { class: 'gene' + (over ? ' over' : '') }, h('span', {}, spec.label), track, over ? h('button', { class: 'val free', title: 'Give it back to the matrix', onclick: () => { delete patch.overrides[spec.id]; changed(true); } }, (+v).toFixed(v >= 20 ? 0 : 2) + ' ×') : h('span', { class: 'val' }, (+v).toFixed(v >= 20 ? 0 : 2)));
  }));
}
let gt = 0; const renderGenesSoon = () => { clearTimeout(gt); gt = setTimeout(renderGenes, 140); };

// ---------------------------------------------------------------- audition
function renderAudition() {
  if (view !== 'audition') return;
  $('#flagCount').textContent = flags.size ? `${flags.size} flagged` : '';
  $('#auditionList').replaceChildren(...FAMILIES.flatMap((f) => [h('div', { class: 'fam' }, f.name), h('div', { class: 'aud' }, GENRES.filter((g) => g.family === f.id).map((g) =>
    h('span', { class: 'a' + (audPlaying === g.id ? ' playing' : '') + (flags.has(g.id) ? ' flag' : ''), style: `--c:${famColor(g)}` },
      h('button', { onclick: () => audition(g.id) }, h('span', { class: 'dot' }), g.name),
      h('button', { class: 'f', title: flags.has(g.id) ? 'Remove flag' : 'Flag as sounding wrong', 'aria-pressed': flags.has(g.id), onclick: () => { flags.has(g.id) ? flags.delete(g.id) : flags.add(g.id); store.set([...flags]); renderAudition(); } }, flags.has(g.id) ? '⚑' : '⚐'))))]));
}
async function audition(id) {
  if (audPlaying === id) return stop();
  const p = newPatch(AUDITION_SEED); addRow(p, id);
  try { const s = compose(p); audPlaying = id; renderAudition(); await player.load(s); warnFailed(s); const first = s.sections.find((x) => x.role !== 'intro') || s.sections[0]; await player.play(first.beat0); } catch (e) { fail(e); }
}

// ---------------------------------------------------------------- radio (js/radio.js): an endless mix, with the map and the matrix as they are now
let station = new Station((Math.random() * 2 ** 32) >>> 0), onAir = false, planet = null, airKey = '', airAt = 0, airMap = -1;
const airColor = (k) => { const g = GENRE[station.stop(k)]; let d = 0; for (let j = Math.max(0, k - 3); j < k; j++) if (GENRE[station.stop(j)].family === g.family) d++; return `hsl(${(g.hue + d * 28) % 360} ${68 - (d % 3) * 6}% ${62 + (d % 2) * 10}%)`; };
// the colours of a style's columns: one all over, or a mutt's parents', so that its coat shows
const coats = new Map();
function coat(k) {
  const id = station.stop(k), g = GENRE[id]; if (!g.mutt) { const c = airColor(k); return { col: () => c, parts: [{ color: c, share: 1 }] }; }
  if (!coats.has(id)) {
    const c = {}; g.parts.forEach((p, i) => { const x = GENRE[p.id], d = g.parts.slice(0, i).filter((q) => GENRE[q.id].family === x.family).length; c[p.id] = `hsl(${(x.hue + d * 28) % 360} ${68 - (d % 3) * 6}% ${62 + (d % 2) * 10}%)`; });
    coats.set(id, { col: (col) => c[g.by[col]], parts: g.parts.map((p) => ({ color: c[p.id], share: p.share })) });
  }
  return coats.get(id);
}
const pie = (k) => { const p = coat(k).parts; let a = 0; return p.length < 2 ? p[0].color : `conic-gradient(${p.map((x) => { const s = `${x.color} ${(a * 100).toFixed(1)}% ${((a + x.share) * 100).toFixed(1)}%`; a += x.share; return s; }).join(', ')})`; };
const known = (id) => (GENRE[id].mutt ? `${GENRE[id].name} (${lineage(id)})` : GENRE[id].name);
const kennel = { get() { try { return JSON.parse(localStorage.getItem('mutt.kennel') || '[]').filter((id) => breed(id) && GENRE[id].mutt); } catch (e) { return []; } }, add(id) { try { localStorage.setItem('mutt.kennel', JSON.stringify([id, ...kennel.get().filter((x) => x !== id)].slice(0, 12))); } catch (e) { /* private mode: it lives only on this station */ } } };
const place = (k) => placeOf(station.stop(k))[0], airLeg = () => (onAir && player.chain && player.song && player.song.leg ? player.song : null);
const airPhi = () => { const s = airLeg(); return s ? station.phiAt(s, barAt(s, player.beat)) : airAt || station.plan(0).phi0; };
function renderRadio() {
  if (!planet) {
    planet = new Planet($('#planet'));
    $('#planet').onclick = (e) => { const id = planet.near(e.clientX, e.clientY); if (id) sendTo(id); };
    $('#airTo').onchange = (e) => { if (e.target.value) sendTo(e.target.value); };
  }
  $('#pace').replaceChildren(...Object.entries(PACES).map(([id, [name, sec]]) => h('button', { class: station.pace === id ? 'on' : '', 'aria-pressed': station.pace === id, title: `A new style about every ${sec} seconds`, onclick: () => setPace(id) }, name)));
  const pure = station.breeds === 'pure', own = pure ? [] : kennel.get();
  for (const b of $$('#breeds button')) { const on = b.dataset.b === station.breeds; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  $('#airHint').textContent = pure ? 'An endless mix that wanders the planet. Each style takes over the matrix one layer at a time, then hands it on to the next place.'
    : 'An endless mix that wanders the planet and breeds on the way. About half the stops are strays: the local style crossed with one that came through earlier. Pins wear their parents’ colours.';
  $('#airTo').replaceChildren(h('option', { value: '' }, 'wherever it likes'), own.length ? h('optgroup', { label: 'Your mutts' }, own.map((id) => h('option', { value: id }, GENRE[id].name))) : '', ...FAMILIES.map((f) => h('optgroup', { label: f.name }, GENRES.filter((g) => g.family === f.id).map((g) => h('option', { value: g.id }, g.name)))));
  airKey = ''; airMap = -1; renderAir();
}
// everything that moves: called on every tick, but the map only a few times a second and the rows only when they change
function renderAir() {
  const phi = airPhi(), rows = station.matrix(phi), key = rows.map((r) => r.k).join();
  if (key !== airKey) {
    airKey = key;
    const b = $('#airBoard'); b.style.setProperty('--cols', GROUP_IDS.length);
    b.replaceChildren(h('div'), ...GROUPS.map(([, name]) => h('div', { class: 'colHead' }, h('span', {}, name))),
      ...rows.flatMap((r) => [h('div', { class: 'rowHead', style: `--c:${airColor(r.k)}` }, h('span', { class: 'dot', style: `background:${pie(r.k)}` }), h('span', { title: known(r.genre) }, GENRE[r.genre].name, GENRE[r.genre].mutt ? h('small', {}, lineage(r.genre)) : '')), ...GROUP_IDS.map((g) => h('div', { class: 'cell' }, h('span', { class: 'pin', style: `--c:${coat(r.k).col(g)}`, 'data-k': r.k, 'data-g': g })))]));
    const been = []; for (let k = rows[0].k - 1; k >= 0 && been.length < 12; k--) been.push(k);
    $('#airBeen').replaceChildren(...(been.length ? ['Came through ', ...been.flatMap((k, i) => [i ? ', ' : '', h('span', { style: `--c:${airColor(k)}` }, h('span', { class: 'dot', style: `background:${pie(k)}` }), ` ${place(k)}`)])] : []));
  }
  for (const r of rows) for (const g of GROUP_IDS) { const el = $(`#airBoard .pin[data-k="${r.k}"][data-g="${g}"]`); if (el) { el.style.setProperty('--a', r.w[g].toFixed(3)); el.classList.toggle('live', onAir && r.w[g] > 0.02 && r.w[g] < 0.98); } }
  const top = rows.reduce((a, r) => (r.share >= a.share ? r : a)), young = rows[rows.length - 1], nx = young.k + 1;
  const title = young.k > top.k ? `${place(top.k)}, on the way to ${place(young.k)}` : rows.length > 1 && top.share < 0.7 ? `${place(top.k)}, just in from ${place(top.k - 1)}` : place(top.k);
  if ($('#airTitle').textContent !== title) $('#airTitle').textContent = title;
  const s = airLeg(), sub = rows.filter((r) => r.share >= 0.005).sort((a, b) => b.share - a.share).map((r) => `${known(r.genre)} ${Math.round(r.share * 100)}%`).join(', ') + '. ' + (s ? `${Math.round(s.bpm * barSpeed(s))} BPM, ${s.meterLabel}, ${s.keyName}. ` : '') + `Next stop: ${place(nx) === GENRE[station.stop(nx)].name ? '' : place(nx) + ', '}${GENRE[station.stop(nx)].name}.`;
  if ($('#airSub').textContent !== sub) $('#airSub').textContent = sub;
  const tick = Math.round(phi * 400);
  if (tick !== airMap) {
    airMap = tick;
    const trail = []; for (let k = Math.max(0, young.k - 12); k <= young.k; k++) trail.push({ id: station.stop(k), color: airColor(k) });
    planet.draw({ homes: HOMES, trail, next: { id: station.stop(nx), color: airColor(nx) }, rows: rows.map((r) => ({ id: r.genre, share: r.share, parts: coat(r.k).parts })) });
  }
  onCard(title, sub.split('.')[0]);
}
const HOMES = GENRES.map((g) => ({ id: g.id, color: famColor(g) }));
const barSpeed = (s) => { const b = clamp(barAt(s, player.beat), 0, s.bars), i = Math.min(s.bars - 1, Math.floor(b)); return s.leg.speed[i] + (s.leg.speed[i + 1] - s.leg.speed[i]) * (b - i); };
function radioDock() {
  $('#dock').hidden = false;
  for (const b of [$('#play'), $('#dockPlay')]) { b.textContent = onAir ? 'Stop' : 'Play'; b.classList.toggle('on', onAir); b.disabled = false; }
  $('#dockNew').hidden = false; $('#dockNew').disabled = false; $('#dockNew').textContent = 'New route';
  const rows = station.matrix(airPhi()), nx = rows[rows.length - 1].k + 1;
  $('#dockTitle').textContent = rows.length > 1 ? `${place(nx - 2)} to ${place(nx - 1)}` : place(nx - 1);
  $('#dockSub').textContent = note || (onAir ? `Next stop: ${place(nx)}` : `${station.breeds === 'pure' ? 'Purebred' : 'Mutt'} radio, an endless mix`);
  $('#dockLine').style.setProperty('--x', onAir ? (airPhi() % 1).toFixed(4) : 0);
}
let airDraw = 0;
function radioTick() { if (view !== 'radio' || document.hidden) return; const t = performance.now(); if (t - airDraw < 90) return; airDraw = t; renderAir(); radioDock(); }
async function radioStart() {
  if (player.playing) stop();
  // carry on from the leg that was playing when it stopped
  station.i = Math.max(0, station.plans.findIndex((p) => p.phi1 > (airAt || 0) + 1e-9)); if (!airAt) station.i = 0;
  const mine = station; onAir = true;
  try { status('Loading instruments…'); await player.tune(() => mine.next()); if (!onAir || mine !== station) return; status(''); stayAwake(true); radioDock(); } catch (e) { onAir = false; fail(e); }
}
function radioStop() { airAt = airPhi(); onAir = false; player.stop(true); stayAwake(false); status(''); if (view === 'radio') { airKey = ''; renderAir(); radioDock(); } }
async function retune(s, at) { const go = onAir; if (go) radioStop(); station = s; airAt = at; save(); renderRadio(); radioDock(); if (go) await radioStart(); }
const newStation = () => retune(new Station((Math.random() * 2 ** 32) >>> 0, station.pace, { breeds: station.breeds }), 0);
// the same music goes on under other rules: what is in the matrix stays, and the route after it is drawn again
function setBreeds(breeds) {
  if (breeds === station.breeds) return;
  const at = airPhi(), leg = airLeg(), k = Math.floor(at) + 1, fresh = !onAir && !airAt, s = new Station(station.seed, station.pace, fresh ? { breeds } : { breeds, from: at, key: leg ? leg.key : (station.plans[0] || {}).key });
  if (!fresh) { s.stops = station.stops.slice(0, k); s.entries = station.entries; s.sent = station.sent.filter((x) => x[0] < k); }
  retune(s, fresh ? 0 : at).catch(fail);
}
// the matrix as patched, on the air: a new station opens on it, and it may have young along the way
function putOnAir() {
  if (!song) return;
  const id = fromPatch(patch, song.title); if (!id) return status('That blend could not be put on the radio.', true);
  if (GENRE[id].mutt) kennel.add(id);
  if (player.playing) stop();
  station = new Station((Math.random() * 2 ** 32) >>> 0, station.pace, { first: id }); airAt = 0;
  setView('radio'); scrollTo(0, 0); radioStart();
}
// a new pace keeps the route and the place on it: the legs from here on are laid out again
function setPace(id) { if (id === station.pace) return; const at = airPhi(), leg = airLeg(), s = new Station(station.seed, id, { breeds: station.breeds, from: at, key: leg ? leg.key : (station.plans[0] || {}).key }); s.sent = station.sent; s.stops = station.stops; s.entries = station.entries; retune(s, at).catch(fail); }
function sendTo(id) {
  const k = station.stops.indexOf(id, Math.max(0, Math.floor(airPhi()) - 1));
  if (k >= 0 && k <= airPhi()) status(`${GENRE[id].name} is in the mix already.`);
  else { const at = station.steer(id); const when = at - Math.floor(airPhi()) > 1 ? 'the stop after next' : 'the next stop', p = placeOf(id)[0], g = GENRE[id].name; status(p === g ? `${g} is ${when}.` : `${p} is ${when}: ${g}.`); save(); }
  setTimeout(() => status(''), 6000);
  $('#airTo').value = ''; airKey = ''; airMap = -1; renderAir(); radioDock();
}
// what the lock screen and the media keys show, and a phone that does not go to sleep in the middle of a song
let wake = null;
function stayAwake(on) {
  try { if (navigator.audioSession) navigator.audioSession.type = on || native ? 'playback' : 'auto'; } catch (e) { /* not on this browser */ }
  if (on && onAir && !native && navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then((w) => { if (onAir) { wake = w; w.addEventListener('release', () => { wake = null; }); } else w.release(); }).catch(() => {});
  if (!on && wake) { wake.release().catch(() => {}); wake = null; }
  if (navigator.mediaSession) { navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; for (const a of ['play', 'pause', 'stop']) { try { navigator.mediaSession.setActionHandler(a, () => { const on = onAir || player.playing; if ((a === 'play') !== on) toggle(); }); } catch (e) { /* an action it does not know */ } } }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && onAir) { stayAwake(true); airKey = ''; } });
let card = ''; const ART = new URL('css/icon-512.png', location.href).href;
function onCard(title, sub, artist = station.breeds === 'pure' ? 'Purebred radio' : 'Mutt radio') { if (!(onAir || player.playing) || !navigator.mediaSession || card === title || typeof MediaMetadata === 'undefined') return; card = title; navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album: sub, artwork: [{ src: ART, sizes: '512x512', type: 'image/png' }] }); }
// what is in the matrix now, as a patch of its own
function keepBlend() {
  const rows = station.matrix(airPhi());
  patch = newPatch(station.seed); patch.rows = flatten(rows, MAX_ROWS);      // a mutt comes apart into the purebreds it is made of
  motion.type = 'still'; family = GENRE[patch.rows[0].genre].family; $('#mode').value = patch.mode; $('#sharp').value = patch.sharp;
  setView('guided'); all(); status('This is the blend that was on the radio. Press Play for a whole song of it.');
}

// ---------------------------------------------------------------- wiring
function setView(v) {
  if (view === 'radio' && v !== 'radio' && onAir) radioStop();
  const was = view; view = v;
  for (const b of $$('.views [data-view]')) b.classList.toggle('on', b.dataset.view === v);
  for (const el of $$('[data-views]')) el.hidden = !el.dataset.views.split(' ').includes(v);
  if (v === 'audition') renderAudition(); else if (audPlaying) stop();
  if (v === 'radio') { if (player.playing) stop(); renderRadio(); }
  if (v === 'radio' || was === 'radio') save();
  renderDock();
  renderGenes();
}
function all() { renderPick(); renderBoard(); renderMotion(); changed(true); }

// ---------------------------------------------------------------- the band: 16-bit or studio
function renderSound() { for (const b of $$('[data-sound] button')) { const on = b.dataset.s === SOUND; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
async function switchSound(mode) {
  if (mode === SOUND) return;
  if (audPlaying) stop();
  const air = onAir; if (air) radioStop();
  setSound(mode); renderSound();
  try { const q = new URLSearchParams(location.search); if (mode === '16') q.delete('sound'); else q.set('sound', mode); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (e) { /* the choice is kept in storage anyway */ }
  // the trims each band needs are part of the genome (js/genres.js), so the song is written again before it plays on
  clearTimeout(timer); buildMods(); save();
  song = patch.rows.length ? compose(patch) : null;
  renderDeck(); renderTimeline(); renderShares(); renderGenes(); renderModTable();
  status(mode === '16' ? 'Switching to the 16-bit band…' : 'Switching to the studio instruments…');
  if (air) { try { await player.resound(null); await radioStart(); } catch (e) { fail(e); } return; }
  try { await player.resound(song); status(''); if (song && player.rig) warnFailed(song); } catch (e) { fail(e); }
}

for (const b of $$('.views [data-view]')) b.onclick = () => setView(b.dataset.view);
$('#howBtn').onclick = () => $('#how').showModal();
$('#surprise').onclick = surprise;
for (const b of $$('#quick button')) b.onclick = () => quick(b.dataset.q);
for (const b of $$('#motionType button')) b.onclick = () => { motion.type = b.dataset.m; renderMotion(); changed(true); };
$('#mode').onchange = (e) => { patch.mode = e.target.value; changed(true); };
$('#sharp').oninput = (e) => { patch.sharp = +e.target.value; $('#sharpOut').textContent = '×' + patch.sharp.toFixed(1); renderShares(); changed(); };
const toggle = () => (player.playing || onAir ? stop() : view === 'radio' ? radioStart() : start(0));
for (const b of [$('#play'), $('#dockPlay')]) b.onclick = toggle;
$('#seed').onchange = (e) => { const v = parseInt(e.target.value, 16); if (isFinite(v)) patch.seed = v >>> 0; changed(true); };
for (const b of [$('#reroll'), $('#dockNew')]) b.onclick = () => {
  if (view === 'radio') return newStation();
  patch.seed = (Math.random() * 2 ** 32) >>> 0; changed(true); };
$('#midi').onclick = () => giveFile(new Blob([midiFile(song)], { type: 'audio/midi' }), fileBase() + '.mid');
$('#wav').onclick = async () => {
  try {
    const guitar = SOUND !== '16' && Object.values(song.tracks).some((t) => t.inst.startsWith('acoustic'));
    status('Rendering the whole song…'); $('#wav').disabled = true;
    const buf = await renderSong(song, { onProgress: (d, t) => status(`Rendering: instruments ${d} of ${t}`) });
    await giveFile(wavBlob(buf), fileBase() + '.wav');
    status(guitar ? 'Saved. The Acoustic guitar only plays live, so in the file a recorded guitar stands in for it.' : 'Saved.');
  } catch (e) { fail(e); } finally { $('#wav').disabled = false; }
};
for (const b of $$('[data-sound] button')) b.onclick = () => switchSound(b.dataset.s);
$('#link').onclick = async () => { save(); const r = await giveLink(); if (r !== 'shared') status(r === 'copied' ? 'Link copied.' : 'Copy the address bar: it holds the whole song.'); };
$('#airKeep').onclick = keepBlend; $('#toRadio').onclick = putOnAir;
for (const b of $$('#breeds button')) b.onclick = () => setBreeds(b.dataset.b);
$('#airLink').onclick = async () => { save(); const r = await giveLink(); if (r !== 'shared') status(r === 'copied' ? 'Link copied.' : 'Copy the address bar: it holds the station.'); };
$('#copyFlags').onclick = async () => { const t = [...flags].join(', ') || '(nothing flagged)'; try { await navigator.clipboard.writeText(t); status('Copied.'); } catch (e) { prompt('Flagged styles', t); } };
window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|SELECT|BUTTON|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); toggle(); } });

document.title = `${APP}: a pin matrix for breeding genres`; $('#appName').textContent = APP;
if (!load()) { addRow(patch, 'bossa'); addRow(patch, 'dnb'); quick('split', true); family = 'latin'; }
else family = GENRE[patch.rows[0].genre].family;
$('#mode').value = patch.mode; $('#sharp').value = patch.sharp; $('#sharpOut').textContent = '×' + patch.sharp.toFixed(1);
{
  const q = new URLSearchParams(location.hash.slice(1)), r = parseInt(q.get('radio'), 16);
  if (isFinite(r)) { station = new Station(r, q.get('pace') || 'steady', { breeds: q.get('breeds') }); for (const x of (q.get('to') || '').split('|').slice(0, 60)) { const i = x.indexOf('*'); if (i > 0) station.put(parseInt(x, 10), x.slice(i + 1)); } view = 'radio'; }
  renderSound(); all(); setView(isFinite(r) ? 'radio' : 'guided');
}
if (native) {
  document.documentElement.classList.add('app');
  $('#link').textContent = 'Share this song'; $('#airLink').textContent = 'Share this station'; $('#midi').textContent = 'Save MIDI'; $('#wav').textContent = 'Save WAV';
  window.MuttNative = { stop() { if (player.playing || onAir) stop(); }, resume() { if (player.ctx && player.playing) player.ctx.resume(); } };
}
window.__mutt = { get song() { return song; }, get patch() { return patch; }, get station() { return station; }, player,
  // stand the radio at a point on its route (for screenshots)
  stand(phi) { while (!station.plans.length || station.plans[station.plans.length - 1].phi1 < phi) station.plan(station.plans.length); airAt = phi; airKey = ''; airMap = -1; renderAir(); radioDock(); } };
