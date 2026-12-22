// The pitched parts: bass, comping (chords), pad and lead. Same principle as the drums: a probability per
// step from the genes, fixed random numbers per theme, stable choices for pitch.
import { u, pick, clamp, lerp } from './rng.js';
import { rec, swung, gongLen } from './rhythm.js';
import { tonesOf } from './harmony.js';

const mod12 = (x) => ((x % 12) + 12) % 12;

// chord lookup over a section
function chordIndex(chords) {
  return {
    at(step) { let k = 0; for (let i = 0; i < chords.length; i++) if (chords[i].step <= step) k = i; return k; },
    isChange(step) { return chords.some((c) => c.step === step); },
    nextChange(step) { for (const c of chords) if (c.step > step) return c.step; return Infinity; },
  };
}

// ============================================================================================ bass
export function bassSection(S) {
  const { seed, m, sec, key, chords, sk } = S, N = m.steps, L2 = 2 * N, T = sec.theme, total = sec.bars * N;
  const CI = chordIndex(chords), hits = [];
  const G0 = S.G(0);
  const floor = 28 + Math.round(G0.bReg * 10);
  const rootMidi = (pc) => { let nn = floor + mod12(key + pc - floor); if (nn > floor + 9 && nn - 12 >= 26) nn -= 12; return nn; };
  if (G0.bColo > 0.15 + 0.7 * u(seed, 'bcolo', T)) return coloBass(S, rootMidi, floor);
  if (G0.bHet > 0.05 + 0.9 * u(seed, 'bhet', T)) return coreBass(S, floor);
  const pedal = G0.bPedal > 0.15 + 0.7 * u(seed, 'ped', T);
  const E = sec.energy;
  const alt = G0.bAlt > 0.05 + 0.9 * u(seed, 'balt', T);
  // a riff in unison: the bass strikes exactly where the guitar does
  const riff = G0.bRiff > 0.05 + 0.9 * u(seed, 'briff', T) ? new Set(compOnsets(S).map((h) => h.a)) : null;
  // a sequencer line: every draw is keyed to the place in an 8 or 16 step row, so the row comes round again
  const row = G0.bSeq > 0.05 + 0.9 * u(seed, 'bseq', T) ? (N % 16 === 0 && u(seed, 'bseqL', T) < 0.6 ? 8 : N) : 0;
  let prev = rootMidi(chords[0].c.root);
  for (let a = 0; a < total; a++) {
    const jj = a % L2, j = row ? a % row : jj, sb = a % N, s = row ? sb % row : sb, lvl = m.lvl[sb], cell = Math.floor(a / L2), G = S.G(cell * 2);
    const kick = S.kick(cell), sw = swung(G);
    const change = CI.isChange(a), nextCh = CI.nextChange(a), toChange = nextCh - a;
    const dens = 0.6 + 0.5 * E;
    // structural: one number per position in the bar; variable: one per position in the two-bar cell
    let pS = 0, pV = 0, ant = false;
    if (change) pS = Math.max(pS, G.bDown);
    if (lvl <= 1 && u(seed, 'bfour', T) < G.bFour) pS = 1;           // in two or in four, for the whole theme
    if (lvl <= 2) pS = Math.max(pS, 0.95 * rec(G.b8 * dens, lvl <= 1 ? 0.25 * u(seed, 'b8', T, s) : 0.05 + 0.5 * u(seed, 'b8', T, s)));
    if (lvl === 2 && (m.len[s] !== 4 || m.pos[s] === 2)) pS = Math.max(pS, G.bOff8);
    if (G.bEuc > 0) { const tum = N === 16 ? (s === 6 || s === 12) : m.pos[s] === 0 && m.grp[s] > 0; if (tum) pS = Math.max(pS, G.bEuc); }
    pV = Math.max(pV, 0.9 * rec(G.b16 * dens, (lvl === 3 ? 0.1 : 0.3) + 0.6 * u(seed, 'b16', T, j)) * (lvl === 3 ? 1 - 0.9 * sw : 1));
    if (kick.hit[jj]) pV = Math.max(pV, G.bKick);
    if (m.fine && nextCh < Infinity && (toChange === 2 || (toChange === 1 && sw < 0.5))) {
      const pa = 0.9 * rec(G.bAnt * dens, (toChange === 2 ? 0.22 : 0.5) + 0.3 * u(seed, 'ba', T, j));
      if (pa > pV) { pV = pa; ant = true; }
    }
    const k1 = s === 0 ? 1 - G.bRest1 * (change && a === 0 ? 0.5 : 1) : 1;
    const hitS = u(seed, 'bss', T, s) < pS * k1, hitV = u(seed, 'bs', T, j) < pV * k1;
    if (riff ? !riff.has(a) : !hitS && !hitV) continue;
    if (hitS || riff) ant = false;

    const ci = CI.at(a), ch = chords[ci].c, nx = chords[Math.min(chords.length - 1, ci + 1)].c;
    // a tumbao note on the last beat already belongs to the next bar's chord
    const lean = (ant && u(seed, 'bal', T, j) < 0.8) || (G.bEuc > 0.5 && N === 16 && s === 12 && toChange <= 4);
    const cur = lean ? nx : ch;
    const R = rootMidi(pedal ? 0 : cur.root);
    let note = R, role = 'root';
    if (!change && !lean) {
      const beatish = lvl <= 1, backOrMid = s === m.mid || m.back[s];
      const approach = toChange <= m.groups[0] && nextCh < Infinity;
      const roles = ['root', 'fifth', 'oct', 'chord', 'walk', 'chrom'];
      const w = [G.bRoot * (beatish ? 1.2 : 0.7), G.bFifth * (backOrMid ? 1.7 : beatish ? 0.9 : 0.6), G.bOct * (beatish ? 0.5 : 1.3), G.bChord * 0.8,
        G.bWalk * (beatish ? 1.6 : 0.8), approach ? G.bChrom * 2.2 : 0];
      role = pick(seed, ['br', T, j], roles, w);
      const tgt = rootMidi(pedal ? 0 : nx.root);
      // oom-pah: the root on the strong beat, the fifth on the one that answers it (in three, on every other bar)
      if (alt && beatish && !(approach && u(seed, 'bar', T, j) < G.bWalk)) { const g = m.grp[s]; role = (m.ng === 3 ? g === 0 && Math.floor(a / N) % 2 === 1 : G.bFour > 0.5 || m.ng === 2 ? g % 2 === 1 : s === m.mid) ? 'fifth' : 'root'; }
      if (role === 'fifth') note = R + cur.fifth - (R + cur.fifth > floor + 14 ? 12 : 0);
      else if (role === 'oct') note = R + 12;
      else if (role === 'chord') note = R + (u(seed, 'bc', T, j) < 0.5 && cur.use && cur.use.sev ? cur.sev - 12 : cur.third || cur.fifth);
      else if (role === 'chrom') note = tgt + (prev <= tgt ? -1 : 1);
      else if (role === 'walk') {
        // step through the scale from the last note toward the next root
        const dir = tgt > prev ? 1 : tgt < prev ? -1 : (u(seed, 'bw', T, j) < 0.5 ? 1 : -1);
        note = prev + dir;
        for (let k = 0; k < 4 && !sk.scale.includes(mod12(note - key)); k++) note += dir;
        if (note === tgt && toChange > m.groups[0]) note += dir * 2;
      }
    }
    while (note < 26) note += 12; while (note > floor + 22) note -= 12;
    hits.push({ a, note, vel: (change || lvl <= 1 ? 0.86 : lvl === 2 ? 0.74 : 0.66), G, role });
    prev = note;
  }
  // lengths: up to the next note, shortened by the staccato gene
  const out = [];
  hits.forEach((h, i) => {
    const next = i + 1 < hits.length ? hits[i + 1].a : total;
    const gap = Math.min(next - h.a, h.G.bLen > 0.92 ? total : 2 * N);      // a held bass lasts as long as its chord does
    const len = h.G.bLen > 0.92 ? gap : Math.max(0.6, gap * (0.22 + 0.75 * h.G.bLen));
    out.push({ a: h.a, len, note: h.note, vel: h.vel });
  });
  return out;
}

// the bass as hanging gongs: the deepest at the cycle's end, the next ones on its quarters and between them
function coloBass(S, rootMidi, floor) {
  const { m, sec, chords } = S, N = m.steps, total = sec.bars * N, CI = chordIndex(chords), G0 = S.G(0);
  const Lc = gongLen(S, G0);
  const out = [], marks = new Map();
  if (S.percSet === 'bali') { marks.set(Lc / 4, 'kempul'); marks.set((3 * Lc) / 4, 'kempul'); marks.set(Lc / 2, 'kenong'); }      // the Balinese division
  else {
    for (let k = 1; k < 4; k++) marks.set(Math.round(((2 * k + 1) * Lc) / 8), 'kempul');
    for (let k = 1; k < 4; k++) marks.set(Math.round((k * Lc) / 4), 'kenong');
  }
  marks.set(0, 'gong');
  for (let a = 0; a < total; a++) {
    const kind = marks.get(a % Lc); if (!kind) continue;
    const ch = chords[CI.at(a)].c, R = rootMidi(ch.root);
    const note = kind === 'gong' ? R : kind === 'kenong' ? R + 12 + (Math.floor((a % Lc) / (Lc / 4)) === 2 ? ch.fifth - 12 : 0) : R + (ch.fifth || 7);
    const len = Math.min(total - a, kind === 'gong' ? Lc / 2 : Lc / 8);
    out.push({ a, len: Math.max(1, len), note: Math.max(26, note), vel: kind === 'gong' ? 0.9 : kind === 'kenong' ? 0.72 : 0.62 });
  }
  return out;
}

// the lowest instrument plays the bones of the tune, one note to a beat, as the large Thai gong circle does
function coreBass(S, floor) {
  const { m, sec } = S, N = m.steps, total = sec.bars * N, out = [];
  const lead = leadSection(S).filter((o) => !o.grace).sort((x, y) => x.a - y.a);
  let j = 0, cur = null;
  for (let a = 0; a < total; a++) {
    while (j < lead.length && lead[j].a <= a) cur = lead[j++];
    if (m.pos[a % N] !== 0 || !cur) continue;
    let note = cur.note; while (note > floor + 21) note -= 12;
    const L = m.len[a % N] * 0.95, p = out[out.length - 1];
    if (p && p.src === cur && p.a + p.len > a - 1.5) { p.len = a + L - p.a; continue; }
    out.push({ a, len: L, note, vel: a % N === 0 ? 0.82 : 0.7, src: cur });
  }
  return out;
}

// the comping instrument plays the tune too, its own way: the plain core (one note per beat, an octave down, as the
// saron plays the balungan) or a busy elaboration that circles each note and leans into the next (bonang, gangsa, pipa)
function hetSection(S, G0) {
  const { seed, m, sec, key, sk } = S, N = m.steps, total = sec.bars * N, T = sec.theme;
  const lead = leadSection(S).filter((o) => !o.grace).sort((x, y) => x.a - y.a);
  if (!lead.length) return [];
  const ladder = []; for (let nn = 28; nn <= 100; nn++) if (sk.scale.includes(mod12(nn - key))) ladder.push(nn);
  const idx = (nn) => { let b = 0; for (let i = 0; i < ladder.length; i++) if (Math.abs(ladder[i] - nn) < Math.abs(ladder[b] - nn)) b = i; return b; };
  const center = 48 + Math.round(G0.cReg * 22), mid = lead.reduce((x, o) => x + o.note, 0) / lead.length;
  const shift = 12 * Math.round((center - mid) / 12), dens = G0.cHetDens, out = [];
  if (dens < 0.5) {
    let j = 0, cur = null;
    for (let a = 0; a < total; a++) {
      while (j < lead.length && lead[j].a <= a) cur = lead[j++];
      const s = a % N;
      if (m.pos[s] !== 0 || !cur || cur.a + cur.len < a - m.len[s]) continue;
      if (dens < 0.22 && m.grp[s] % 2 === 1) continue;                      // the sparsest core: every other beat
      const L = Math.max(1, m.len[s] * (dens < 0.22 ? 2 : 1) * 0.95), p = out[out.length - 1];
      if (p && p.src === cur && p.a + p.len > a - 1.5) { p.len = a + L - p.a; continue; }        // the tune is holding its note, so its shadow does too
      out.push({ a, len: L, note: cur.note + shift, vel: s === 0 ? 0.8 : 0.7, src: cur });
    }
  } else {
    const busy = (dens - 0.5) * 2;
    lead.forEach((o, k) => {
      const next = k + 1 < lead.length ? lead[k + 1] : null, end = next ? next.a : Math.min(total, o.a + Math.ceil(o.len));
      const base = o.note + shift, bi = idx(base), tgt = next ? idx(next.note + shift) : bi;
      out.push({ a: o.a, len: 1, note: base, vel: 0.74, frac: o.frac || 0 });
      for (let d = 1; d < end - o.a && d < 2 * N; d++) {
        const s = (o.a + d) % N;
        if (u(seed, 'hete', T, o.a, d) > busy * (m.lvl[s] <= 2 ? 1.15 : 0.7)) continue;
        const last = o.a + d >= end - 1;
        const step = last ? tgt + (tgt > bi ? -1 : tgt < bi ? 1 : 1) : bi + (d % 2 === 1 ? (u(seed, 'hetd', T, o.a) < 0.7 ? 1 : -1) : 0);
        out.push({ a: o.a + d, len: 1, note: ladder[clamp(step, 0, ladder.length - 1)], vel: m.lvl[s] <= 1 ? 0.66 : 0.54 });
      }
    });
  }
  return out;
}

// a cluster from the scale, as the sho voices its aitake: root, the next scale step, then fourths and fifths above
function clusterVoicing(ch, key, center, sk) {
  const sc = sk.scale, r = sc.indexOf(ch.root) >= 0 ? sc.indexOf(ch.root) : 0, L = sc.length, out = [];
  const base = center - 7 + mod12(key + ch.root - (center - 7));
  for (const k of L >= 7 ? [0, 1, 3, 4, 8] : [0, 1, 2, 3, 6]) { const d = r + k, pc = sc[d % L], oct = Math.floor(d / L); out.push(base + mod12(pc - ch.root) + 12 * oct); }
  return [...new Set(out)].sort((a, b) => a - b);
}

// ============================================================================================ comp + pad
function voicing(ch, key, center, G, rootless) {
  const iv = tonesOf(ch).slice();
  if (rootless && iv.length >= 4) iv.shift();
  let notes = iv.map((x) => { const pc = mod12(key + ch.root + x); let nn = center - 6 + mod12(pc - (center - 6)); return nn; });
  notes = [...new Set(notes)].sort((a, b) => a - b);
  if (ch.use && ch.use.power) { const root = center - 12 + mod12(key + ch.root - (center - 12)); notes = [root, root + 7, root + 12]; }
  else if (G.cVoice > 0.6 && notes.length >= 3) { const k = notes.length - 2; notes[k] -= 12; notes.sort((a, b) => a - b); }
  else if (G.cVoice < 0.25 && notes.length === 3) { const root = center - 12 + mod12(key + ch.root - (center - 12)); if (root < notes[0] - 2) notes.unshift(root); }
  return notes;
}

// where the chord part strikes: its own section, and the rhythm of a bass that doubles the riff
function compOnsets(S) {
  const { seed, m, sec, chords } = S, N = m.steps, L2 = 2 * N, T = sec.theme, total = sec.bars * N;
  const CI = chordIndex(chords), E = sec.energy, hits = [];
  let k = 0, lastCi = -1;
  for (let a = 0; a < total; a++) {
    const j = a % L2, s = a % N, lvl = m.lvl[s], cell = Math.floor(a / L2), G = S.G(cell * 2);
    const TL = S.tl(cell).mask;
    const change = CI.isChange(a), dens = 0.6 + 0.5 * E, sw = swung(G);
    const off8 = lvl === 2 && (m.len[s] !== 4 || m.pos[s] === 2);
    let pS = 0, pV = 0;
    if (change) pS = Math.max(pS, G.cDown);
    if (lvl <= 1) pS = Math.max(pS, G.cFour);
    if (m.back[s]) pS = Math.max(pS, G.cBack);
    if (off8) pS = Math.max(pS, G.cOff8);
    if (lvl <= 2) pS = Math.max(pS, 0.95 * rec(G.c8 * dens, lvl <= 1 ? 0.25 * u(seed, 'c8', T, s) : 0.05 + 0.5 * u(seed, 'c8', T, s)));
    // skank styles leave the beat itself empty
    if (lvl <= 1 && !change && G.cOff8 + G.cBack > 0.8 && G.cFour < 0.3 && !m.back[s]) pS *= 0.15;
    pV = Math.max(pV, 0.9 * rec(G.c16 * dens, (lvl === 3 ? 0.08 : 0.3) + 0.6 * u(seed, 'c16', T, j)) * (lvl === 3 ? 1 - 0.9 * sw : 1));
    // syncopated stabs: a few per bar, offbeat eighths first, sixteenths only in straight feels
    if (lvl >= 2) pV = Math.max(pV, 0.9 * rec(G.cAnt * dens, (lvl === 2 ? 0.15 : 0.55) + u(seed, 'ca', T, j)) * (lvl === 3 ? 1 - sw : 1));
    if (TL[j]) pV = Math.max(pV, G.cEuc);
    if (!(u(seed, 'css', T, s) < pS) && !(u(seed, 'cs', T, j) < pV)) continue;
    const ci = CI.at(a);
    if (ci !== lastCi) { k = 0; lastCi = ci; }
    hits.push({ a, ci, G, k: k++, lvl, change, off8 });
  }
  return hits;
}

// a second voice on the tune itself. Where the tune is a pattern over a pulse (minimalism) the voice drifts one step further
// ahead at every section; otherwise it follows a bar behind, an octave down, as one voice of an invention follows another
function canonSection(S, G) {
  const { m, sec } = S, N = m.steps, total = sec.bars * N, phase = G.mEuc > 0.5;
  const by = phase ? (total - (sec.index % 12)) % total : N;
  return leadSection(S).filter((o) => !o.grace && (phase || o.a + by < total)).map((o) => ({ a: (o.a + by) % total, len: o.len, note: o.note - (phase ? 0 : 12), vel: o.vel * 0.9, dt: 0 }));
}

// the tanpura: fifth (or fourth), tonic, tonic, low tonic, each string left ringing over the next, at its own unhurried pace
function tanpura(S) {
  const { m, sec, key, chords, bpm } = S, total = sec.bars * m.steps, gap = Math.max(1, Math.round(0.95 / ((60 / bpm) * m.sb))), sa = 48 + mod12(key - 48 + 5) - 5, out = [];
  const seq = [sa - 12 + ((chords[0] && chords[0].c.bare) || 7), sa, sa, sa - 12];
  for (let a = 0, k = 0; a < total; a += gap, k++) out.push({ a, len: Math.min(total - a, gap * 5), note: seq[k % 4], vel: k % 4 === 3 ? 0.7 : 0.6, dt: 0 });
  return out;
}

export function compSection(S) {
  const { seed, m, sec, key, chords } = S, N = m.steps, T = sec.theme, total = sec.bars * N;
  const G0 = S.G(0);
  if (S.inst.comp === 'pluck:tanpura') return tanpura(S);
  if (G0.cHet > 0.12 + 0.76 * u(seed, 'het', T)) return hetSection(S, G0);
  if (G0.cCanon > 0.05 + 0.9 * u(seed, 'canon', T)) return canonSection(S, G0);
  const odd = new Set(m.groups).size > 1;                          // unequal beats: the accents are the meter, so they stand out
  const arp = G0.cArp > 0.12 + 0.76 * u(seed, 'arp', T);
  const pat = pick(seed, ['arpPat', T], ['up', 'updown', 'down', 'alberti', 'skip'], [1, 0.9, 0.5, 0.6, 0.6]);
  const center = 48 + Math.round(G0.cReg * 22);
  const hits = compOnsets(S);
  const out = [];
  const acoustic = S.inst.comp && S.inst.comp.startsWith('acoustic');
  hits.forEach((h, i) => {
    const G = h.G, ch = chords[h.ci].c;
    const next = i + 1 < hits.length ? hits[i + 1].a : total;
    const gap = Math.min(next - h.a, G.cLen > 0.93 ? total : 2 * N);
    const len = G.cLen > 0.93 ? gap : Math.max(0.5, gap * (0.12 + 0.85 * G.cLen));
    const v = G.cCluster > 0.5 ? clusterVoicing(ch, key, center, S.sk) : voicing(ch, key, center, G, G.cVoice > 0.75 && ch.use && ch.use.sev);
    // a strummer on all four beats still leans on two and four (la pompe)
    const four = G.cFour * G.cBack > 0.3 && h.lvl <= 1 ? (m.back[h.a % m.steps] ? 1.08 : 0.84) : odd ? (h.lvl <= 1 ? 1.12 : 1 - 0.3 * (0.4 + 0.6 * G.dyn)) : 1;
    const vel = four * (h.change || h.lvl <= 1 ? 0.8 : h.lvl === 2 ? 0.68 : 0.52) * (0.8 + 0.3 * sec.energy);
    if (arp) {
      const nV = v.length, seq = pat === 'up' ? h.k % nV : pat === 'down' ? nV - 1 - (h.k % nV) : pat === 'updown' ? (nV === 1 ? 0 : (h.k % (2 * nV - 2) < nV ? h.k % (2 * nV - 2) : 2 * nV - 2 - (h.k % (2 * nV - 2)))) : pat === 'alberti' ? [0, nV - 1, Math.min(1, nV - 1), nV - 1][h.k % 4] : [0, Math.min(2, nV - 1), Math.min(1, nV - 1), nV - 1][h.k % 4];
      let note = v[clamp(seq, 0, nV - 1)];
      if (pat !== 'alberti' && h.k >= nV && (Math.floor(h.k / nV) % 2 === 1) && G.cReg > 0.4) note += 12;
      out.push({ a: h.a, len: Math.max(len, G.cLen > 0.5 ? 2 : len), note, vel, dt: 0 });
    } else {
      const up = h.off8 && G.cStrum > 0.4, spread = acoustic ? 0 : G.cStrum * 0.022;
      let vv = v;
      if (ch.use && ch.use.power && !h.change) vv = h.lvl === 3 ? v.slice(0, 1) : h.lvl === 2 ? v.slice(0, 2) : v;
      const order = up ? vv.slice().reverse() : vv;
      order.forEach((note, q) => out.push({ a: h.a, len, note, vel: vel * (1 - 0.04 * q), dt: q * spread }));
    }
  });
  return out;
}

export function padSection(S) {
  const { m, sec, key, chords } = S, N = m.steps, total = sec.bars * N, out = [];
  const G = S.G(0), up = Math.round(G.cPadReg > 0.5 ? (G.cPadReg - 0.5) * 20 : (G.cPadReg - 0.5) * 48);      // a sho sits a fourth or fifth higher, a monks' chant two octaves lower
  if (S.inst.pad === 'pluck:tanpura') return tanpura(S);
  chords.forEach((c, i) => {
    const prev = chords[i - 1];
    if (prev && prev.c.root === c.c.root && prev.c.third === c.c.third && c.step % (4 * N) !== 0) { out.filter((o) => o.grp === i - 1).forEach((o) => { o.len += c.len; o.grp = i; }); return; }
    const v = G.cCluster > 0.5 ? clusterVoicing(c.c, key, 68 + up, S.sk) : voicing(c.c, key, 60 + up, { ...G, cVoice: 0.8 }, false);
    v.forEach((note) => out.push({ a: c.step, len: Math.min(c.len, total - c.step), note, vel: 0.5 + 0.25 * sec.energy, dt: 0, grp: i }));
  });
  return out;
}

// ============================================================================================ lead
const PLANS = [['a', 'a', 'a', 'b'], ['a', 'b', 'a', 'b'], ['a', 'a', 'b', 'a'], ['a', 'b', 'a', 'c'], ['a', 'b', 'c', 'd'], ['a', 'a', 'a', 'a']];
const TIER = [0, 0.1, 0.36, 0.62];

export function leadSection(S) {
  const { seed, m, sec, key, chords } = S, N = m.steps, cellBars = sec.cell || 2, L2 = cellBars * N, T = sec.theme, total = sec.bars * N;
  let sk = S.sk;
  const CI = chordIndex(chords), E = sec.energy, G0 = S.G(0);
  const solo = sec.role === 'solo' ? 'solo' + sec.solo : '';
  const rep = clamp(G0.mMotif - (solo ? 0.35 : 0));
  const plan = pick(seed, ['plan', T, solo], PLANS, [rep, rep * 0.8, 0.5, (1.2 - rep) * (sec.cell ? 6 : 1), (1 - rep) * 1.6, rep > 0.97 && !sec.cell ? 12 : rep > 0.9 && !sec.cell ? 1.5 : 0.08]);
  const tuneTl = G0.mEuc > 0.05 + 0.9 * u(seed, 'meuc', T);
  // over a blues the singer's notes are not the chords' notes: the flat third and flat seventh lie on top of major
  // chords. mBlue says how often a theme leans on the minor pentatonic, otherwise it is the sweeter major one.
  if (chords.blues && !sk.minor && G0.mBlue > 0.1) sk = { ...sk, scale: [0, 2, 3, 4, 5, 7, 9, 10], color: { 3: 1, 6: 1, 10: 1 }, penta: u(seed, 'bluelad', T, solo) < G0.mBlue ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9] };
  // the ladder: every scale note across the playable range
  const ladder = [], isPenta = [];
  for (let nn = 36; nn <= 98; nn++) { const pc = mod12(nn - key); if (sk.scale.includes(pc)) { ladder.push(nn); isPenta.push(sk.penta.includes(pc)); } }
  const climb = G0.mClimb > 0.05 ? Math.round(G0.mClimb * ({ B: 5, C: 12 }[T] || 0)) : 0;      // a new theme, a higher place on the neck
  const centerNote = 69 + Math.round((G0.mReg - 0.5) * 22) + climb;
  const span = 3 + Math.round(G0.mRange * 7);
  const nearest = (nn) => { let b = 0; ladder.forEach((x, i) => { if (Math.abs(x - nn) < Math.abs(ladder[b] - nn)) b = i; }); return b; };
  const cIdx = nearest(centerNote), lo = Math.max(0, cIdx - span), hi = Math.min(ladder.length - 1, cIdx + span);
  const chordPcs = (ch) => tonesOf(ch).map((x) => mod12(key + ch.root + x));
  const anchor = {}, occ = {};
  const cells = Math.ceil(sec.bars / cellBars), notes = [];
  let di = cIdx;
  for (let c = 0; c < cells; c++) {
    const label = plan[c % 4], G = S.G(c * cellBars);
    const o = (occ[label] = (occ[label] || 0) + 1) - 1;
    const cellLen = Math.min(L2, total - c * L2);
    // density; long-note styles thin out, solos fill in
    const dens = clamp(G.mDens * (solo ? 1.25 : 1) * (1 - 0.45 * G.mLong) * (0.75 + 0.5 * E));
    const restFrom = c === cells - 1 && sec.end ? cellLen - m.groups[m.ng - 1] : Math.round(cellLen * (1 - 0.55 * G.mRest * (0.5 + 0.9 * u(seed, 'mr', T, label, solo))));
    // repeats start where the motif started, possibly a step or two away (a sequence)
    let shift = 0;
    if (o > 0 && u(seed, 'seq', T, label, o) < G.mSeq) shift = (u(seed, 'seqd', T, label) < 0.5 ? 1 : -1) * (1 + ((o - 1) % 2));
    if (anchor[label] !== undefined) di = clamp(anchor[label] + shift, lo, hi);
    else {
      // first statement: begin on a chord tone near the centre
      const pcs = chordPcs(chords[CI.at(c * L2)].c);
      let best = di, bd = 99;
      for (let x = Math.max(lo, di - 3); x <= Math.min(hi, di + 3); x++) if (pcs.includes(mod12(ladder[x])) && Math.abs(x - cIdx) < bd) { bd = Math.abs(x - cIdx); best = x; }
      di = best; anchor[label] = di;
    }
    const onsets = [];
    for (let j = 0; j < Math.min(cellLen, restFrom); j++) {
      const s = j % N, lvl = m.lvl[s];
      const tier = lerp(TIER[lvl], 1 - TIER[lvl], G.mSync * 0.55) + (u(seed, 'mt', T, label, solo, j) - 0.5) * 0.45 * (1 - 0.6 * G.mEven) + (lvl === 3 ? 0.7 * G.mEven : 0) + (lvl === 3 ? 1.2 * swung(G) : 0);
      if (tuneTl) { if (S.tl(Math.floor((c * cellBars) / 2)).mask[j % (2 * N)] ? u(seed, 'mo', T, label, solo, j) < 0.98 : false) onsets.push(j); continue; }
      if (u(seed, 'mo', T, label, solo, j) < rec(dens * 1.1, tier, 0.1) || (j === 0 && c === 0 && dens > 0.15)) onsets.push(j);
    }
    onsets.forEach((j, k) => {
      const a = c * L2 + j, s = j % N, lvl = m.lvl[s], ch = chords[CI.at(a)].c, pcs = chordPcs(ch);
      if (k > 0 || o === 0) {
        const x = k / Math.max(1, onsets.length - 1), bias = x < 0.5 ? 0.12 : -0.18;      // a gentle arch
        const cand = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
        const w = cand.map((d) => {
          const t = di + d;
          if (t < lo || t > hi) return 0.002;
          const ad = Math.abs(d);
          let v = ad === 0 ? G.mRep * 1.4 + 0.02 : ad === 1 ? 0.25 + G.mStepw : ad === 2 ? 0.2 + (1 - G.mStepw) * 0.8 : (1 - G.mStepw) * 0.45 + 0.03;
          const isCT = pcs.includes(mod12(ladder[t]));
          if (lvl <= 1) v *= isCT ? 1 + 4 * G.mChord : 1 - 0.75 * G.mChord;
          if (G.mArp > 0) v *= isCT ? 1 + 5 * G.mArp : 1 - 0.6 * G.mArp;
          if (!isPenta[t]) v *= 1 - 0.9 * G.mPenta;
          v *= Math.exp(bias * d) * (1 - 0.06 * Math.abs(t - cIdx));
          return Math.max(v, 0.0005);
        });
        di = clamp(di + pick(seed, ['mp', T, label, solo, k], cand, w), lo, hi);
        if (k === 0) anchor[label] = di;                 // the note the motif really began on is the one it comes back to
      } else if (k === 0) {
        // a repeat's first note bends to the current chord if it clashes on a strong beat
        if (!pcs.includes(mod12(ladder[di])) && G.mChord > 0.5 && G.mMotif < 0.97) { const up = di + 1 <= hi && pcs.includes(mod12(ladder[di + 1])); di = clamp(di + (up ? 1 : -1), lo, hi); }
      }
      const hold = k === onsets.length - 1 && u(seed, 'mh', T, label, solo) < G.mHold;
      const next = k + 1 < onsets.length ? onsets[k + 1] : hold ? cellLen : Math.min(cellLen, Math.max(restFrom, j + 1));
      const gap = hold ? next - j : Math.min(next - j, G.mLong > 0.7 ? N * (1 + 5 * (G.mLong - 0.7)) : N);      // very long notes may cross the bar line
      const long = hold || u(seed, 'ml', T, label, solo, k) < 0.25 + 0.75 * G.mLong;
      const len = Math.max(0.55, gap * (long ? 0.98 : 0.6));
      const vel = clamp((lvl <= 1 ? 0.82 : lvl === 2 ? 0.74 : 0.66) * (0.85 + 0.25 * E));
      const note = ladder[di];
      // ornaments: a grace note from the neighbouring scale step; a blue-note slide from a colour tone
      if (gap >= 2 && u(seed, 'orn', T, label, solo, k, o) < G.mOrn * 0.45) {
        const nb = ladder[clamp(di + (u(seed, 'ornd', T, label, k) < 0.6 ? 1 : -1), 0, ladder.length - 1)];
        notes.push({ a, len: 0.5, note: nb, vel: vel * 0.75, dt: 0, grace: true }); notes.push({ a, len: len - 0.5, note, vel, frac: 0.5 });
        if (G.mOrn > 0.7 && gap >= 4) { notes.push({ a, len: 0.45, note: nb, vel: vel * 0.6, frac: 1 }); notes.push({ a, len: len - 1.5, note, vel: vel * 0.9, frac: 1.5 }); notes[notes.length - 3].len = 0.5; }
      } else if (gap === 1 && G.mOrn > 0.75 && u(seed, 'orn', T, label, solo, k, o) < G.mOrn * 0.3) {
        // a cut on a running note: gone before you can name its pitch
        const nb = ladder[clamp(di + 1, 0, ladder.length - 1)];
        notes.push({ a, len: 0.28, note: nb, vel: vel * 0.7, dt: 0, grace: true }); notes.push({ a, len: Math.max(0.4, len - 0.3), note, vel, frac: 0.3 });
      } else if (u(seed, 'blue', T, label, solo, k, o) < G.mBlue * 0.3 && (sk.color[mod12(note - 1 - key)] || 0) > 0.2 && gap >= 2) {
        notes.push({ a, len: 0.5, note: note - 1, vel: vel * 0.8, grace: true }); notes.push({ a, len: len - 0.5, note, vel, frac: 0.5 });
      } else notes.push({ a, len, note, vel });
    });
  }
  return fitChords(notes, chords, CI, key, sk, chordPcs);
}

// The lead walks the scale, but a borrowed chord or a secondary dominant brings tones the scale lacks (a flat VII in
// a major key, the raised leading tone of V in minor). A scale note one semitone from such a tone grinds against the
// chord, so the melody takes the chord's tone instead, as a player would. A held note that would grind against the
// next chord ends where that chord begins.
function fitChords(notes, chords, CI, key, sk, chordPcs) {
  const grind = (pc, pcs) => pcs.some((t) => t !== pc && (mod12(t - pc) === 1 || mod12(pc - t) === 1));
  for (const o of notes) {
    if (o.grace) continue;
    const ch = chords[CI.at(o.a)].c, pcs = chordPcs(ch), pc = mod12(o.note);
    if (pcs.includes(pc)) continue;
    const odd = pcs.filter((t) => !sk.scale.includes(mod12(t - key)));
    const hit = odd.find((t) => mod12(t - pc) === 1 || mod12(pc - t) === 1);
    if (hit !== undefined) o.note += mod12(hit - pc) === 1 ? 1 : -1;
  }
  for (const o of notes) {
    const nx = CI.nextChange(o.a);
    if (nx < o.a + o.len && nx - o.a >= 0.5) {
      const ch = chords[CI.at(nx)].c, pcs = chordPcs(ch), pc = mod12(o.note);
      if (!pcs.includes(pc) && grind(pc, pcs)) o.len = nx - o.a;
    }
  }
  return notes;
}
