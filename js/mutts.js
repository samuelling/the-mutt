// Mutts: crosses of styles that stand beside the 185 purebreds and can do whatever they can (be a row of the matrix, a stop
// of the radio, a parent). A mutt keeps its matrix for good: every column says which purebreds it has its rules from.
//
// Its id is the whole animal, so a link can carry it: where it is at home (a style's id, or nothing), its rows as in a shared
// link (pins in ninths), its name, and any genes set by hand:   chicago~psytrance:90090999,persian:09909000~Psytrersian~tempo:128
import { GENRE } from './genres.js';
import { GENE } from './genes.js';
import { GROUP_IDS, blendGenomes, normalize, splice } from './blend.js';
import { SOUND } from './sound.js';
import { PLACES } from './atlas.js';
import { pick, u } from './rng.js';

const rad = Math.PI / 180;
export const isMutt = (id) => id.includes('~');

// makes sure an id stands for a style: true for a purebred or a mutt that can be read, which is entered among the styles
export function breed(id) {
  if (Object.hasOwn(GENRE, id)) return true;
  if (typeof id !== 'string' || !isMutt(id) || id.length > 900) return false;
  const [host, text, name, set] = id.split('~');
  if (host && !Object.hasOwn(PLACES, host)) return false;
  const rows = (text || '').split(',').map((r) => r.split(':')).filter(([g, p]) => Object.hasOwn(GENRE, g) && !isMutt(g) && /^\d{8}$/.test(p || ''));
  if (!rows.length || !name) return false;
  const W = normalize(rows.map(([, p]) => Object.fromEntries(GROUP_IDS.map((g, i) => [g, +p[i]])))), by = {};
  const parts = rows.map(([g], i) => ({ id: g, w: W[i], share: GROUP_IDS.reduce((s, c) => s + W[i][c], 0) / GROUP_IDS.length })).filter((p) => p.share > 0).sort((a, b) => b.share - a.share);
  for (const c of GROUP_IDS) by[c] = parts.reduce((a, p) => (p.w[c] > a.w[c] ? p : a)).id;
  const hand = Object.fromEntries((set || '').split(',').map((kv) => kv.split(':')).filter(([k, v]) => GENE[k] && v && isFinite(+v)).map(([k, v]) => [k, +v]));
  const top = GENRE[parts[0].id]; let made = null, sound = null;
  GENRE[id] = {
    id, name: name.slice(0, 48), family: top.family, hue: top.hue, mutt: true, host: host || null, parts, by,
    // the mix trims inside a genome belong to the band that plays, so it is made again when the band changes
    get genome() { if (sound !== SOUND) { made = { ...blendGenomes(parts.map((p) => GENRE[p.id].genome), parts.map((p) => p.w)), ...hand }; sound = SOUND; } return made; },
    place: host ? PLACES[host] : middle(name, parts),
  };
  return true;
}

// a mutt with no home stands between its parents, on the ground: an average of directions, not of longitudes
function middle(name, parts) {
  const v = [0, 0, 0];
  for (const p of parts) { const [, la, lo] = PLACES[p.id], c = Math.cos(la * rad); v[0] += p.share * c * Math.cos(lo * rad); v[1] += p.share * c * Math.sin(lo * rad); v[2] += p.share * Math.sin(la * rad); }
  return [name, Math.max(-55, Math.min(74, Math.atan2(v[2], Math.hypot(v[0], v[1])) / rad)), Math.atan2(v[1], v[0]) / rad];
}
export const placeOf = (id) => PLACES[id] || GENRE[id].place;

const plain = (name) => name.replace(/\s*\(.*?\)/g, '');
export const lineage = (id) => (GENRE[id].mutt ? GENRE[id].parts.map((p) => plain(GENRE[p.id].name)).join(' × ') : '');

// which purebreds feed a column of a style, and how much
const feeds = (id, c) => (GENRE[id].mutt ? GENRE[id].parts.filter((p) => p.w[c] > 0).map((p) => [p.id, p.w[c]]) : [[id, 1]]);

// a matrix that may have mutts in its rows, as one of purebreds only, pins in ninths, the strongest first
export function flatten(rows, most = 8) {
  const out = new Map();
  for (const r of rows) for (const c of GROUP_IDS) if (r.w[c] > 0) for (const [id, w] of feeds(r.genre, c)) {
    if (!out.has(id)) out.set(id, Object.fromEntries(GROUP_IDS.map((g) => [g, 0])));
    out.get(id)[c] += r.w[c] * w;
  }
  const sum = (w) => GROUP_IDS.reduce((s, c) => s + w[c], 0), all = [...out].map(([genre, w]) => ({ genre, w })).sort((a, b) => sum(b.w) - sum(a.w)).slice(0, most);
  for (const c of GROUP_IDS) { const top = Math.max(...all.map((r) => r.w[c])) || 1; for (const r of all) r.w[c] = Math.round((r.w[c] / top) * 9) / 9; }
  return all.filter((r) => sum(r.w) > 0);
}
const write = (host, rows, name, set = '') => { const id = [host, rows.map((r) => r.genre + ':' + GROUP_IDS.map((c) => Math.round(r.w[c] * 9)).join('')).join(','), name.replace(/~/g, ' ').slice(0, 48), set].join('~').replace(/~$/, ''); return breed(id) ? id : null; };

// the matrix as patched by hand, as a mutt. One style with nothing changed is just that style.
export function fromPatch(patch, name) {
  let W = normalize(patch.rows.map((r) => r.w), patch.sharp || 1);
  if (patch.mode === 'splice') W = splice(W, patch.seed, 0);
  const rows = flatten(patch.rows.map((r, i) => ({ genre: r.genre, w: W[i] }))), set = Object.entries(patch.overrides || {}).filter(([, v]) => typeof v === 'number').map(([k, v]) => k + ':' + +v.toPrecision(4)).join(',');
  return rows.length === 1 && !set ? rows[0].genre : write('', rows, name, set);
}

// a stray: what a style that is passing through and the one at home there have together. Columns are inherited whole, from one
// parent or the other, as genes are, so that crossing again and again does not average everything into the same grey. One parent
// gives the rhythm and the other the notes; the sound, the form, the bass and the way the chords are played may cross over.
export function cross(seed, tag, traveller, local) {
  const [r, t] = u(seed, 'dam', tag) < 0.5 ? [traveller, local] : [local, traveller], from = { feel: r, drums: r, harmony: t, melody: t };
  from.bass = u(seed, 'xbass', tag) < 0.25 ? t : r; from.comp = u(seed, 'xcomp', tag) < 0.35 ? r : t;
  from.timbre = u(seed, 'xtimbre', tag) < 0.5 ? r : t; from.form = u(seed, 'xform', tag) < 0.5 ? r : t;
  const w = (id) => Object.fromEntries(GROUP_IDS.map((c) => [c, from[c] === id ? 1 : 0]));
  const [sire, dam] = u(seed, 'named', tag) < 0.5 ? [traveller, local] : [local, traveller];
  return write(local, flatten([{ genre: traveller, w: w(traveller) }, { genre: local, w: w(local) }]), portmanteau(GENRE[sire].name, GENRE[dam].name));
}

// a name for a cross, made as breeders make them: the front of one and the back of the other (klezmer and tango: klezmango)
const DULL = new Set('pop rock music house classical classic contemporary inspired the and of with new big old band solo court early modern style song folk drumming winds gongs silk bamboo progressive british 60s first wave second'.split(' '));
function word(name) {
  const all = plain(name).normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').split(/[^A-Za-z]+/).filter((x) => x.length > 1);
  return (all.find((x) => !DULL.has(x.toLowerCase()) && /[aeiouy]/i.test(x)) || all[0] || 'Mutt').toLowerCase();
}
const RUDE = /fag|nig|cunt|coon|cum|shit|fuck|dick|cock|tit|rape|spic|chink|gook|kike|slut|whore|anal|piss|poo|wank|homo|tard|jap$|paki|dyke|nazi/i;
export function portmanteau(a, b) {
  const ok = (s, x, y) => !RUDE.test(s) && s !== x && s !== y, x = word(a), y = word(b);
  for (const [p, q] of [[x, y], [y, x]]) { const s = splitJoin(p, q); if (ok(s, x, y)) return s[0].toUpperCase() + s.slice(1); }
  return 'Mutt';
}
function splitJoin(x, y) {
  const V = /[aeiouy]+/g, spots = [...y.matchAll(V)].map((m) => m.index), solid = y.replace(/e$/, '').match(V) || [];
  const front = (x.match(/^[^aeiouy]*[aeiouy]+[^aeiouy]*/) || [x])[0], back = y.slice(solid.length > 2 ? spots[1] : spots[0] || 0);
  return front + (back.length > 2 ? back : y);
}
