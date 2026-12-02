// The matrix. Rows are genres, columns are gene groups, each pin says how much of that genre's settings
// feed that group. Pins in a column compete for a fixed total (divisive normalization), so a third genre
// takes weight from the other two rather than piling on.
//
// Modulation moves the pins over the course of the song: every bar has its own matrix, so its own genome.

import { GENES, GROUPS, BY_GROUP } from './genes.js';
import { GENRE } from './genres.js';
import { u, clamp, pick } from './rng.js';

export const GROUP_IDS = GROUPS.map((g) => g[0]);

export function newPatch(seed = 0x1A2B3C4D) {
  return { v: 1, seed, rows: [], mode: 'morph', sharp: 1, mods: [], macro: 0.5, overrides: {} };
}
export function addRow(patch, genreId, w = 1) {
  patch.rows.push({ genre: genreId, w: Object.fromEntries(GROUP_IDS.map((g) => [g, w])) });
}

// ---- modulation sources. Each returns -1..1 (or 0..1 for ramp) at a bar.
export const SOURCES = {
  lfo: 'Wave (cycles every N bars)',
  ramp: 'Ramp (start of song → end)',
  steps: 'Steps (new random value every N bars)',
  macro: 'Morph knob',
};
export function modValue(mod, bar, totalBars, patch) {
  const per = Math.max(1, mod.period || 8);
  switch (mod.src) {
    case 'lfo': {
      const ph = ((bar / per + (mod.phase || 0)) % 1 + 1) % 1;
      if (mod.shape === 'square') return ph < 0.5 ? 1 : -1;
      if (mod.shape === 'saw') return 2 * ph - 1;
      if (mod.shape === 'tri') return 1 - 4 * Math.abs(ph - 0.5);
      return Math.sin(2 * Math.PI * ph);
    }
    case 'ramp': return 2 * clamp(totalBars > 1 ? bar / (totalBars - 1) : 0) - 1;
    case 'steps': return 2 * u(patch.seed, 'modsteps', mod.id || 0, Math.floor(bar / per)) - 1;
    case 'macro': return 2 * (patch.macro ?? 0.5) - 1;
  }
  return 0;
}

// pins at a bar: base + every modulation routed to that pin. bar === null gives the resting matrix.
export function pinsAt(patch, bar, totalBars) {
  const pins = patch.rows.map((r) => ({ ...r.w }));
  if (bar !== null) {
    for (const mod of patch.mods || []) {
      const v = modValue(mod, bar, totalBars, patch);
      for (const t of mod.targets || []) {
        if (!pins[t.row]) continue;
        const cols = t.col === '*' ? GROUP_IDS : [t.col];
        for (const c of cols) pins[t.row][c] = clamp(pins[t.row][c] + t.amt * v);
      }
    }
  }
  return pins;
}

// normalized weights per column. sharp > 1 pushes toward winner-take-all.
export function normalize(pins, sharp = 1) {
  const W = pins.map(() => ({}));
  for (const g of GROUP_IDS) {
    let sum = 0;
    const raw = pins.map((p) => Math.pow(Math.max(0, p[g] || 0), sharp));
    for (const x of raw) sum += x;
    pins.forEach((_, i) => { W[i][g] = sum > 1e-9 ? raw[i] / sum : 1 / pins.length; });
  }
  return W;
}

// Splice mode: instead of averaging, each column hands a whole section to one genre, chosen by weight.
export function splice(W, seed, sectionKey) {
  const out = W.map(() => ({}));
  const idx = W.map((_, i) => i);
  for (const g of GROUP_IDS) {
    const win = pick(seed, ['splice', g, sectionKey], idx, W.map((w) => w[g]));
    W.forEach((_, i) => { out[i][g] = i === win ? 1 : 0; });
  }
  return out;
}

// blend genomes with per-column weights
export function blendGenomes(genomes, W) {
  const out = {};
  if (!genomes.length) return out;
  for (const spec of GENES) {
    const id = spec.id, w = W.map((x) => x[spec.group]);
    if (spec.kind === 'n') { let s = 0; genomes.forEach((G, i) => { s += w[i] * G[id]; }); out[id] = s; }
    else if (spec.kind === 'log') {
      if (id === 'tempo') {
        // tempo has octaves: 87 and 174 are neighbours. Fold everyone to the octave nearest the loudest voice.
        let lead = 0; w.forEach((x, i) => { if (x > w[lead]) lead = i; });
        const ref = Math.log2(genomes[lead].tempo);
        let s = 0;
        genomes.forEach((G, i) => { let l = Math.log2(G.tempo); while (l - ref > 0.5) l -= 1; while (ref - l > 0.5) l += 1; s += w[i] * l; });
        out[id] = Math.pow(2, s);
      } else { let s = 0; genomes.forEach((G, i) => { s += w[i] * Math.log(G[id]); }); out[id] = Math.exp(s); }
    } else if (spec.kind === 'cat') {
      const m = {};
      genomes.forEach((G, i) => {
        if (w[i] <= 0) return;
        let tot = 0; for (const k in G[id]) tot += G[id][k];
        for (const k in G[id]) m[k] = (m[k] || 0) + (w[i] * G[id][k]) / (tot || 1);
      });
      out[id] = m;
    } else if (spec.kind === 'pc') {
      const a = new Array(12).fill(0);
      genomes.forEach((G, i) => { for (let p = 0; p < 12; p++) a[p] += w[i] * G[id][p]; });
      out[id] = a;
    }
  }
  return out;
}

// the genome in force at a bar (or the resting genome for bar === null)
export function genomeAt(patch, bar, totalBars, sectionKey) {
  const genomes = patch.rows.map((r) => GENRE[r.genre].genome);
  let W = normalize(pinsAt(patch, bar, totalBars), patch.sharp || 1);
  if (patch.mode === 'splice' && sectionKey !== undefined) W = splice(W, patch.seed, sectionKey);
  const G = blendGenomes(genomes, W);
  for (const k in patch.overrides || {}) if (patch.overrides[k] !== null && patch.overrides[k] !== undefined) G[k] = patch.overrides[k];
  return { G, W };
}

// compact share-link form
export function encodePatch(p) {
  const rows = p.rows.map((r) => r.genre + ':' + GROUP_IDS.map((g) => Math.round((r.w[g] || 0) * 9)).join('')).join(',');
  const mods = (p.mods || []).map((m) => [m.src, m.shape || 'sine', m.period || 8, Math.round((m.phase || 0) * 100), m.targets.map((t) => `${t.row}.${t.col === '*' ? 'x' : GROUP_IDS.indexOf(t.col)}.${Math.round(t.amt * 100)}`).join('+')].join('~')).join(';');
  return `s=${(p.seed >>> 0).toString(16)}&r=${rows}&m=${p.mode === 'splice' ? 's' : 'm'}&g=${Math.round((p.sharp || 1) * 10)}&k=${Math.round((p.macro ?? 0.5) * 100)}${mods ? '&o=' + mods : ''}`;
}
export function decodePatch(str) {
  const q = new URLSearchParams(str.replace(/^#/, ''));
  if (!q.get('r')) return null;
  const p = newPatch(parseInt(q.get('s') || '1a2b3c4d', 16) >>> 0);
  for (const part of q.get('r').split(',')) {
    const [genre, pins] = part.split(':');
    if (!GENRE[genre]) continue;
    p.rows.push({ genre, w: Object.fromEntries(GROUP_IDS.map((g, i) => [g, clamp((+(pins || '')[i] || 0) / 9)])) });
  }
  p.mode = q.get('m') === 's' ? 'splice' : 'morph';
  p.sharp = clamp((+q.get('g') || 10) / 10, 0.5, 6);
  p.macro = clamp((+(q.get('k') ?? 50)) / 100);
  if (q.get('o')) {
    q.get('o').split(';').forEach((ms, id) => {
      const [src, shape, period, phase, tg] = ms.split('~');
      if (!SOURCES[src]) return;
      const targets = (tg || '').split('+').filter(Boolean).map((t) => { const [row, col, amt] = t.split('.'); return { row: +row, col: col === 'x' ? '*' : GROUP_IDS[+col], amt: +amt / 100 }; });
      p.mods.push({ id, src, shape, period: +period, phase: +phase / 100, targets });
    });
  }
  return p.rows.length ? p : null;
}
