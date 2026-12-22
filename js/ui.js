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
  if (song && player.playing) { status(''); player.load(song).catch(fail); }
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
  const w = patch.rows[i].w; w[g] = Math.round(clamp(v) * 9) / 9;   // ninths: the resolution of a shared link, so a link replays exactly this song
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
  for (const id of ['play', 'midi', 'wav', 'link', 'reroll']) $('#' + id).disabled = !song;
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
  try { status('Loading instruments…'); audPlaying = null; await player.load(song); status(''); warnFailed(song); await player.play(beat); } catch (e) { fail(e); }
}
function warnFailed(s) { const bad = Object.values(s.tracks).filter((t) => { const x = player.rig.tracks.get(t.id); return x && x.failed; }).map((t) => t.inst.replace(':', ' ')); if (bad.length) status(`Could not load: ${bad.join(', ')}. Those parts are silent.`, true); }
function stop() { player.stop(); audPlaying = null; renderAudition(); renderShares(); renderDock(); }
function download(blob, name) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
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

// ---------------------------------------------------------------- wiring
function setView(v) {
  view = v;
  for (const b of $$('.views [data-view]')) b.classList.toggle('on', b.dataset.view === v);
  for (const el of $$('[data-views]')) el.hidden = !el.dataset.views.split(' ').includes(v);
  if (v === 'audition') renderAudition(); else if (audPlaying) stop();
  renderDock();
  renderGenes();
}
function all() { renderPick(); renderBoard(); renderMotion(); changed(true); }

// ---------------------------------------------------------------- the band: 16-bit or studio
function renderSound() { for (const b of $$('#sound button')) { const on = b.dataset.s === SOUND; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
async function switchSound(mode) {
  if (mode === SOUND) return;
  if (audPlaying) stop();
  setSound(mode); renderSound();
  try { const q = new URLSearchParams(location.search); if (mode === '16') q.delete('sound'); else q.set('sound', mode); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (e) { /* the choice is kept in storage anyway */ }
  // the trims each band needs are part of the genome (js/genres.js), so the song is written again before it plays on
  clearTimeout(timer); buildMods(); save();
  song = patch.rows.length ? compose(patch) : null;
  renderDeck(); renderTimeline(); renderShares(); renderGenes(); renderModTable();
  status(mode === '16' ? 'Switching to the 16-bit band…' : 'Switching to the studio instruments…');
  try { await player.resound(song); status(''); if (song && player.rig) warnFailed(song); } catch (e) { fail(e); }
}

for (const b of $$('.views [data-view]')) b.onclick = () => setView(b.dataset.view);
$('#howBtn').onclick = () => $('#how').showModal();
$('#surprise').onclick = surprise;
for (const b of $$('#quick button')) b.onclick = () => quick(b.dataset.q);
for (const b of $$('#motionType button')) b.onclick = () => { motion.type = b.dataset.m; renderMotion(); changed(true); };
$('#mode').onchange = (e) => { patch.mode = e.target.value; changed(true); };
$('#sharp').oninput = (e) => { patch.sharp = +e.target.value; $('#sharpOut').textContent = '×' + patch.sharp.toFixed(1); renderShares(); changed(); };
for (const b of [$('#play'), $('#dockPlay')]) b.onclick = () => (player.playing ? stop() : start(0));
$('#seed').onchange = (e) => { const v = parseInt(e.target.value, 16); if (isFinite(v)) patch.seed = v >>> 0; changed(true); };
for (const b of [$('#reroll'), $('#dockNew')]) b.onclick = () => { patch.seed = (Math.random() * 2 ** 32) >>> 0; changed(true); };
$('#midi').onclick = () => download(new Blob([midiFile(song)], { type: 'audio/midi' }), fileBase() + '.mid');
$('#wav').onclick = async () => {
  try {
    const guitar = SOUND !== '16' && Object.values(song.tracks).some((t) => t.inst.startsWith('acoustic'));
    status('Rendering the whole song…'); $('#wav').disabled = true;
    const buf = await renderSong(song, { onProgress: (d, t) => status(`Rendering: instruments ${d} of ${t}`) });
    download(wavBlob(buf), fileBase() + '.wav');
    status(guitar ? 'Saved. The Acoustic guitar only plays live, so the file uses the plucked-string model in its place.' : 'Saved.');
  } catch (e) { fail(e); } finally { $('#wav').disabled = false; }
};
for (const b of $$('#sound button')) b.onclick = () => switchSound(b.dataset.s);
$('#link').onclick = async () => { save(); try { await navigator.clipboard.writeText(location.href); status('Link copied.'); } catch (e) { status('Copy the address bar: it holds the whole song.'); } };
$('#copyFlags').onclick = async () => { const t = [...flags].join(', ') || '(nothing flagged)'; try { await navigator.clipboard.writeText(t); status('Copied.'); } catch (e) { prompt('Flagged styles', t); } };
window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|SELECT|BUTTON|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); player.playing ? stop() : start(0); } });

document.title = `${APP}: a pin matrix for breeding genres`; $('#appName').textContent = APP;
if (!load()) { addRow(patch, 'bossa'); addRow(patch, 'dnb'); quick('split', true); family = 'latin'; }
else family = GENRE[patch.rows[0].genre].family;
$('#mode').value = patch.mode; $('#sharp').value = patch.sharp; $('#sharpOut').textContent = '×' + patch.sharp.toFixed(1);
setView('guided'); renderSound(); all();
window.__mutt = { get song() { return song; }, get patch() { return patch; }, player };
