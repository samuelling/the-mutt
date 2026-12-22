// Drums and percussion. Every voice gets a probability for every step, computed from the drum genes
// and the meter; a hit sounds where the step's fixed random number falls under its probability.
// Syncopations are *recruited*: each off-position has a threshold, and raising a gene crosses thresholds
// one at a time, in the same order every time for a given theme.
import { u, n, clamp, pickMap } from './rng.js';
import { timelineMask, KIT, PERC, CYCLES, TIMELINES, strokesOn } from './theory.js';

export const rec = (g, tier, slope = 0.2) => clamp((g - tier) / slope);

// how much the eighths are swung, 0..1: swung feels leave the in-between sixteenths alone
export const swung = (G) => clamp((G.sw8 - 0.5) / 0.12);
const TIER_MIN = 0.1;      // a gene at or below this never recruits a syncopation

// the named hand-drum cycle a song plays, drawn once among those that fit its meter
export function cycleFor(S, G) { const c = cycleOf(S, G); return c ? c.s : null; }
export function cycleOf(S, G) {
  const fit = {};
  for (const [k, w] of Object.entries(G.hand || {})) if (k === 'none' || (CYCLES[k] && CYCLES[k].in.includes(S.m.id))) fit[k] = w;
  let name = pickMap(S.seed, ['hand'], fit);
  // a piece that speeds up a lot goes through two or three cycles and never back, as a sanjo does; styles list their
  // cycles slowest first, and that order is kept. Otherwise one cycle is the song's.
  if (G.accel > 0.4 && name && name !== 'none') {
    const list = Object.keys(fit).filter((k) => k !== 'none' && fit[k] > 0), got = [name], want = Math.min(list.length, u(S.seed, 'cycles') < 0.5 ? 2 : 3);
    while (got.length < want) got.push(pickMap(S.seed, ['hand', got.length], Object.fromEntries(list.filter((k) => !got.includes(k)).map((k) => [k, fit[k]]))));
    got.sort((a, b) => list.indexOf(a) - list.indexOf(b));
    name = got[Math.min(got.length - 1, Math.floor(got.length * (S.at || 0)))];
  }
  return CYCLES[name] || null;
}

// whether the hanging gongs mark the cycle, and how many steps it has: a drum cycle that belongs to a gong form brings its own length
export const coloOn = (S, G) => !(S.percSet === 'gagaku' && G.pHand > 0.05 && cycleOf(S, G)) && G.pColo > 0.12 + 0.55 * u(S.seed, 'pon', S.sec.theme, 'colo');
export function gongLen(S, G) {
  const c = G.pHand > 0.05 ? cycleOf(S, G) : null;
  if (c && c.gong) return c.s.length;
  return S.m.steps * [1, 2, 4, 8].reduce((a, b) => (Math.abs(Math.log(b / G.cycle)) < Math.abs(Math.log(a / G.cycle)) ? b : a));
}

// Realized kick pattern for one two-bar cell (the bass reads it too).
// Structural hits (downbeat, every beat, mid-bar, timeline) use one random number per position in the bar,
// so a pattern is the same in both bars; syncopations use one per position in the two-bar cell.
export function kickMap(S, G, TL, cell = 0) {
  const { seed, m, sec } = S, N = m.steps, T = sec.theme, E = sec.energy, sw = swung(G);
  const hit = new Array(2 * N).fill(false), strong = new Array(2 * N).fill(false);
  const cyc = G.kCyc > 0.05 + 0.9 * u(seed, 'kcyc', T) ? cycleFor(S, G) : null;
  for (let i = 0; i < 2 * N; i++) {
    const s = i % N, bar2 = i >= N, lvl = m.lvl[s];
    let pS = 0, pV = 0;
    if (cyc) { strong[i] = hit[i] = 'DdB'.includes(cyc[(cell * 2 * N + i) % cyc.length]); continue; }
    if (s === 0) pS = Math.max(pS, G.kDown);
    if (lvl <= 1) pS = Math.max(pS, G.kFour, G.kFloor > u(seed, 'kfloor', T) ? 1 : 0);
    if (s === m.mid) pS = Math.max(pS, G.kThree);
    if (m.back[s]) pS = Math.max(pS, G.kBack);          // the one drop: bass drum with the cross-stick
    if (lvl <= 2) pS = Math.max(pS, G.k8);              // steppers counted slow: a kick on every eighth
    const tl = TL[i] ? G.kEuc : 0;
    // anticipations: the step or two before a beat, strong beats first
    const gi = m.grp[s], nextStart = gi + 1 < m.ng ? m.start[gi + 1] : N, dist = nextStart - s;
    const strongNext = nextStart === N || nextStart === m.mid;
    let tier = -1;
    if (m.fine) { if (dist === 2 && m.pos[s] > 0) tier = strongNext ? 0.12 : 0.3; else if (dist === 1) tier = strongNext ? 0.42 : 0.58; }
    else if (dist === 1 && m.pos[s] > 0) tier = strongNext ? 0.2 : 0.45;
    if (tier >= 0) pV = Math.max(pV, 0.92 * rec(G.kAnt, Math.max(TIER_MIN, tier + (u(seed, 'kt', T, s) - 0.5) * 0.3 - (bar2 ? 0.08 : 0))));
    if (lvl === 2) pV = Math.max(pV, 0.9 * rec(G.kOff8, 0.1 + 0.5 * u(seed, 'ko', T, s)));
    if (G.kDbl > 0.05) pV = Math.max(pV, lvl <= 2 ? rec(G.kDbl, 0, 0.3) : rec(G.kDbl, 0.1 + 0.4 * u(seed, 'kd', T, s)));
    // funk's kicks sit on the sixteenths either side of a beat: the pickup just before it, more rarely the one just after
    if (G.k16 > 0 && m.fine && lvl === 3) pV = Math.max(pV, 0.9 * rec(G.k16, (dist === 1 ? 0.05 : 0.4) + 0.45 * u(seed, 'k16', T, i)));
    if (lvl >= 2 && G.kDbl <= 0.8) pV *= 0.55 + 0.45 * E;      // a double-kick stream does not thin out in the quiet parts
    if (lvl === 3) pV *= 1 - 0.9 * sw;
    strong[i] = u(seed, 'drs', T, 'k', s) < pS || u(seed, 'drt', T, 'k', i) < tl;
    hit[i] = strong[i] || u(seed, 'dr', T, 'k', i) < pV;
  }
  return { hit, strong };
}

export function timelineFor(S, G) {
  // a figure is drawn among those that come round with the bar (a twelve-step pattern has no place in a bar of sixteen)
  const fit = {};
  for (const [k, w] of Object.entries(G.timeline)) { const len = TIMELINES[k] && TIMELINES[k].n; if (!len || ((2 * S.m.steps) % len === 0 && (len !== 4 || S.m.groups.includes(4)))) fit[k] = w; }
  const name = pickMap(S.seed, ['tl', S.sec.theme], Object.keys(fit).length ? fit : { groups: 1 }) || 'tresillo';
  return { name, mask: timelineMask(name, G, S.m, 2 * S.m.steps) };
}

// all drum-kit and percussion events of one two-bar cell
export function drumCell(S, c, G, TL, kick) {
  const { seed, m, sec, si } = S, N = m.steps, T = sec.theme, L2 = 2 * N;
  const E = sec.energy, lay = sec.layers.drums, layP = sec.layers.perc, sw = swung(G);
  const US = (voice, s) => u(seed, 'drs', T, voice, s);       // structural: one number per position in the bar
  const barsLeft = sec.bars - c * 2, len = Math.min(L2, barsLeft * N);
  const lastCell = barsLeft <= 2;
  const out = [];
  const U = (voice, i) => {
    // a little bar-to-bar variation: now and then a step re-rolls for this cell only
    if (u(seed, 'var', T, voice, c, i) < G.dVar * 0.12) return u(seed, 'dr2', T, voice, c, i);
    return u(seed, 'dr', T, voice, i);
  };
  const hit = (voice, i, vel, track = 'drums', frac = 0) => out.push({ voice, i, vel, track, frac });
  const present = G.dPres > 0.1 && lay > 0;
  const light = lay < 0.75;

  // ---- fill region at the end of the section
  let fillFrom = len;
  if (present && sec.fill && lastCell && m.ng >= 2) {
    const want = G.dFill * (0.55 + 0.6 * E);
    if (u(seed, 'fill', si) < want) {
      const groups = u(seed, 'fillLen', si) < 0.35 + 0.4 * G.dFill ? Math.ceil(m.ng / 2) : 1;
      fillFrom = (len - N) + m.start[m.ng - groups];
    }
  }
  const build = sec.role === 'build';

  if (present) {
    const useRim = G.sRim > u(seed, 'rim', T), clap = G.sClap > u(seed, 'clap', T), clapOnly = G.sClap > 0.85;
    const half = G.sHalf > u(seed, 'half', T);
    const blast = G.sEuc > 0.5 && S.tl(c).name === 'blast';               // a blast beat has no backbeat of its own
    const snCyc = G.sEuc > 0.3 && G.kCyc > 0.05 + 0.9 * u(seed, 'kcyc', T) ? cycleFor(S, G) : null;      // the stick strokes go with the kick's
    const four = G.sFour > 0.08 + 0.8 * u(seed, 'sfour', T);      // a snare on all four is a groove of its own, not a sprinkle
    const tomTime = G.hTom > 0.05 + 0.9 * u(seed, 'tomtime', T), ride = !tomTime && G.hRide > u(seed, 'ride', T);
    const hE = clamp(G.hDens * (0.72 + 0.4 * E) * (light ? 0.9 : 1));
    for (let i = 0; i < len; i++) {
      const s = i % N, lvl = m.lvl[s], inFill = i >= fillFrom;
      if (inFill) continue;
      // kick
      let kOn = kick.hit[i];
      if (kOn && !kick.strong[i] && u(seed, 'var', T, 'k', c, i) < G.dVar * 0.2) kOn = false;
      if (kOn && light && sec.role !== 'intro' && sec.role !== 'outro' && s !== 0 && u(seed, 'lightk', T, s) < 0.6) kOn = false;
      if (build && lvl > 1) kOn = false;
      if (kOn) hit('kick', i, lvl <= 1 ? 0.95 : 0.78);
      // the feathered four of swing and bebop: under the bass, never against it (the bass does not read these)
      else if (lvl <= 1 && !light && !build && US('ks', s) < G.kSoft) hit('kick', i, 0.32);

      // snare family
      if (!light && !build) {
        const isBack = half ? (m.mid >= 0 ? s === m.mid : s === m.lastStart) : m.back[s];
        let pS = 0, pV = 0;
        if (isBack && !blast) pS = u(seed, 'back', T) < G.sBack ? 1 : 0;      // a theme has its backbeat or it has not: two and four together
        if (lvl <= 1 && four) pS = Math.max(pS, 0.95);
        const x = snCyc && snCyc[(c * L2 + i) % snCyc.length];
        const tl = snCyc ? (x === 'T' ? 1 : x === 't' ? 0.5 : 0) : TL[i] && !(s === 0 && kick.strong[i]) ? G.sEuc : 0;
        if (lvl >= 2) {
          const near = m.back[(s + 1) % N] || m.back[(s + N - 1) % N] || m.back[(s + 2) % N];
          pV = 0.9 * rec(G.sAnt * (0.6 + 0.4 * E), Math.max(TIER_MIN, (near ? 0.2 : 0.42) + (u(seed, 'st', T, s) - 0.5) * 0.3 + (lvl === 2 ? 0 : 0.08)));
          if (lvl === 3) pV *= 1 - 0.9 * sw;
        }
        const onTl = u(seed, 'drt', T, 's', i) < tl;
        if (US('s', s) < pS || onTl || U('s', i) < pV) {
          const strong = isBack || lvl <= 1;
          // the clap doubles the backbeat, or the timeline's snares in a style that has no backbeat (dembow)
          const clapHere = clap && (isBack || (onTl && G.sBack < 0.3));
          if (!(clapOnly && clapHere)) hit(useRim ? 'rim' : 'snare', i, strong ? 0.95 : 0.7);
          if (clapHere) hit('clap', i, 0.9);
        } else if (!kOn && lvl >= 2) {
          const gp = rec(G.sGhost * (0.5 + 0.6 * E), 0.12 + 0.75 * u(seed, 'gh', T, s)) * (lvl === 3 ? 1 - 0.9 * sw : 1);
          if (U('g', i) < gp * 0.9) hit(useRim ? 'rim' : 'snare', i, 0.22 + 0.14 * u(seed, 'ghv', T, i));
        }
      }

      // hats or ride
      let hp = lvl <= 1 ? clamp(3 * hE) : lvl === 2 ? clamp(3 * hE - 1) : clamp(3 * hE - 2);
      const off8 = lvl === 2 && (m.len[s] !== 4 || m.pos[s] === 2);
      // the swing pattern keeps only the skip notes that lead out of the backbeats (in three, out of beat two). How far
      // the cymbal follows it is hSpang: even eighths at 0, the ride alone at a half, the hats as well at 1.
      const spang = clamp(ride ? 2 * G.hSpang : 2 * G.hSpang - 1);
      if (lvl === 2 && spang > 0) hp *= 1 + spang * ((m.backG[m.grp[s]] && off8 ? (m.ng === 3 && m.grp[s] === 2 ? 0.3 : 0.85) : 0.2) - 1);
      if (lvl === 3) hp *= ride ? 0.15 : 1 - 0.85 * spang;
      if (G.hOff > 0) { if (lvl <= 1) hp *= 1 - G.hOff; if (off8) hp = Math.max(hp, G.hOff); }
      const open = off8 && U('o', i) < 0.92 * rec(G.hOpen, 0.05 + 0.6 * u(seed, 'oh', T, s)) * (m.backG[m.grp[s]] ? 1 : 1 - spang) && !ride && !tomTime;
      if (open) hit('ohh', i, 0.66);
      else if (US('h', s) < hp) {
        // a hand on a hi-hat is never even: the beat is leaned on, the notes between are lighter (more so the finer
        // they are), and no two strokes land alike
        const acc = (1 - G.hAcc * (lvl === 2 ? 0.36 : lvl === 3 ? 0.58 : 0)) * (0.93 + 0.14 * u(seed, 'hv', T, i));
        hit(tomTime ? (lvl <= 1 ? 'tomL' : 'tomM') : ride ? 'ride' : 'chh', i, (ride ? 0.62 : 0.66) * acc);
        if (!ride && !tomTime && G.hRoll > 0.05 && u(seed, 'roll', T, c % 2, i) < G.hRoll * 0.28) { hit('chh', i, 0.5 * acc, 'drums', 1 / 3); hit('chh', i, 0.42 * acc, 'drums', 2 / 3); }
      }
      // the hi-hat foot closes on two and four; in three it is two, and only some drummers add the third beat
      if ((ride || G.hSpang > 0.75) && m.back[s] && (m.ng !== 3 || m.grp[s] === 1 || u(seed, 'phh3', T) < 0.3) && U('p', i) < Math.max(G.hRide, G.hSpang > 0.75 ? 0.7 : 0)) hit('phh', i, 0.5);
    }
    // build-up: a snare roll that tightens and swells
    const roll = tomTime ? 'tomL' : 'snare';
    if (build) for (let i = 0; i < len; i++) {
      const x = (c * L2 + i) / (sec.bars * N), every = x < 0.5 ? (m.fine ? 2 : 1) : 1;
      if (i % every === 0 && (x > 0.25 || m.lvl[i % N] <= 1)) hit(roll, i, 0.35 + 0.6 * x);
      if (x > 0.75 && m.fine) hit(roll, i, 0.3 + 0.6 * x, 'drums', 0.5);
    }
    // the fill itself
    if (fillFrom < len) {
      const span = len - fillFrom, toms = ['tomH', 'tomM', 'tomL'];
      for (let i = fillFrom; i < len; i++) {
        const x = (i - fillFrom) / span, s = i % N;
        if (m.pos[s] === 0 && x > 0) hit('kick', i, 0.85);
        const dens = 0.42 + 0.5 * x + 0.3 * G.dFill * E;
        if (u(seed, 'fl', si, i) < dens || i === len - 1 || i === fillFrom) {
          const tom = u(seed, 'ft', si, Math.floor(x * 3)) < G.dTom;
          hit(tom ? toms[Math.min(2, Math.floor(x * 3))] : 'snare', i, 0.55 + 0.42 * x);
        }
      }
    }
    if (c === 0 && sec.crash && G.dCrash > u(seed, 'crash', si) * 0.9) {
      // a crash lands with a kick, except in the one drop, whose bar is built on an empty downbeat
      hit('crash', 0, 0.85); if (!(G.kBack > 0.5 && G.kDown < 0.5) && !out.some((h) => h.voice === 'kick' && h.i === 0)) hit('kick', 0, 0.95);
    }
  }

  // ---- percussion set
  const set = S.percSet;
  if (set && layP > 0) {
    const P = PERC[set], q = layP < 0.75 ? 0.75 : 1;
    const ph = (voice, i, vel, frac = 0) => { if (P[voice]) out.push({ voice, i, vel: vel * q, track: 'perc', frac }); };
    const on = (gene, name) => gene > 0.12 + 0.55 * u(seed, 'pon', T, name);
    const shaker = on(G.pShaker, 'shk'), tamb = on(G.pTamb, 'tmb'), bell = on(G.pBell, 'bell'), conga = on(G.pConga, 'cng');
    const cycO = G.pHand > 0.05 ? cycleOf(S, G) : null, cyc = cycO ? cycO.s : null, ching = set === 'thai' && cycO && cycO.chan;
    // opera gongs and village shawm bands play out between the sung passages and only mark the time under them
    const under = cyc && G.pLink > 0.05 + 0.9 * u(seed, 'plink') && sec.layers.lead > 0;
    const clapOn = P.clap && G.pClap > 0.05 + 0.5 * u(seed, 'pclap'), clapD = G.pClap * (0.6 + 0.6 * E);
    const handLead = !present || G.dPres < 0.45;           // no kit: the hand drums carry kick and backbeat
    for (let i = 0; i < len; i++) {
      const s = i % N, lvl = m.lvl[s];
      if (shaker) { if (G.pShaker > 0.55 || lvl <= 2) ph(lvl % 2 === 0 || !P.shake2 ? 'shake' : 'shake2', i, lvl === 2 ? 0.75 : lvl === 3 ? 0.42 : 0.6); }
      if (clapOn && (clapD > 0.85 ? lvl <= 2 : clapD > 0.45 ? lvl <= 1 : m.back[s])) ph('clap', i, lvl <= 1 ? 0.72 : 0.5);
      if (set === 'gagaku' && cyc && s === 0) ph('bell', i, 0.6);          // the small gong is on every downbeat
      // the small Thai cymbals: ringing and damped strokes in turn, the damped one where the unit ends, and closer together at each quicker level
      if (ching && i % ching === 0) ph('time', i, 0.8); else if (ching && i % ching === ching / 2) ph('bell', i, 0.66);
      if (set === 'kulintang' && 'DB'.includes(cyc ? cyc[(c * L2 + i) % cyc.length] : '-')) ph('time', i, 0.74);      // the babandil marks the mode's accents
      if (under) { if (s === 0) ph(P.tick ? 'tick' : 'mid', i, 0.62); else if (lvl <= 1) ph('high', i, 0.4); }
      else if (cyc) {
        // the drum plays its cycle whole; the empty places are filled lightly, more as the section rises
        const x = cyc[(c * L2 + i) % cyc.length];
        if ('DBdTt'.includes(x)) for (const [v, l] of strokesOn(set, x)) ph(v, i, l);
        else if (x === 'k' ? U('hc', i) < 0.35 + 0.6 * G.pHand * E : x === '.' && U('hc', i) < rec(G.pHand * (0.4 + 0.6 * E), 0.35 + 0.65 * u(seed, 'hand', T, s), 0.3) * 0.6) ph(strokesOn(set, 'k')[0][0], i, x === 'k' ? strokesOn(set, 'k')[0][1] : 0.3);
        // the jingles go with the drum's strokes, not with a backbeat it does not have
        if (tamb && cyc.length <= 8) { if (i % cyc.length === 0) ph('tamb', i, 0.7); }        // in a cycle this short they mark its first stroke
        else if (tamb && (x === 'T' || x === 'D' || x === 'B' || (G.pTamb > 0.7 && lvl <= 2))) ph('tamb', i, x === 'T' ? 0.78 : x === 'D' || x === 'B' ? 0.6 : 0.4);
      }
      if (tamb && !cyc && (m.back[s] || (G.pTamb > 0.7 && lvl === 2))) ph('tamb', i, m.back[s] ? 0.8 : 0.45);
      if (!ching && !(set === 'kulintang' && cyc) && G.pEuc > u(seed, 'ptl', T) * 0.8) { if (TL[i]) ph('time', i, 0.8); else if (m.id === 'buleria') ph('time', i, 0.3); }      // palmas mark all twelve counts, the accents louder
      if (bell && !ching && lvl <= 1) ph('bell', i, s === 0 ? 0.8 : 0.62);
      if (conga && m.fine) {
        // tumbao: slap on the backbeat, open tones on the last beat and its offbeat, soft touches between
        const g = m.grp[s], lastG = g === m.ng - 1;
        if (m.pos[s] === 0 && m.backG[g] && !lastG) ph('slap', i, 0.7);
        else if (lastG && (m.pos[s] === 0 || m.pos[s] === 2)) ph(m.pos[s] === 0 ? 'mid' : 'low', i, 0.82);
        else if (lvl === 2 && G.pConga > 0.6) ph('high', i, 0.3);
      }
      if (G.pHand > 0.05 && !cyc) {
        if (handLead && kick.hit[i] && U('hk', i) < G.pHand * 1.2) ph('low', i, 0.9);
        else if (handLead && (m.back[s] || (TL[i] && G.sEuc + G.pEuc > 0.4)) && U('hs', i) < G.pHand) ph('mid', i, 0.82);
        else {
          const hp2 = rec(G.pHand * (0.6 + 0.5 * E), 0.2 + 0.8 * u(seed, 'hand', T, s));
          if (U('hd', i) < hp2 * (lvl <= 1 ? 0.5 : 0.85)) ph(u(seed, 'hv', T, s) < 0.5 ? 'high' : u(seed, 'hv', T, s) < 0.8 ? 'mid' : 'slap', i, lvl >= 3 ? 0.4 : 0.58);
        }
      }
    }
    // colotomic punctuation (gamelan, gagaku, the Korean jing, the Chinese big gong): the cycle is cut in halves and
    // quarters, and each cut has its own gong; the biggest gong closes the cycle, which is also where the next begins
    const colo = coloOn(S, G);
    if (colo) {
      const Lc = gongLen(S, G);
      const at = new Map();
      // a low share of this gene is the big gong alone, closing the cycle
      const fine = G.pColo > 0.35 && set !== 'samul';
      if (fine && set === 'bali') {
        // Bali: a kettle keeps every beat, the middle gong falls at the quarters and the small one halfway
        for (let q = 0; q < Lc; q++) if (m.lvl[q % N] <= 1) at.set(q, ['tick', 0.5]);
        at.set(Lc / 4, ['gong2', 0.74]); at.set((3 * Lc) / 4, ['gong2', 0.74]); at.set(Lc / 2, ['bell', 0.7]);
      }
      if (fine && set !== 'luogu' && set !== 'bali') for (let k = 0; k < 8; k++) { const q = Math.round(((2 * k + 1) * Lc) / 16); at.set(q, ['tick', 0.5]); }
      if (fine && set !== 'bali') for (let k = 1; k < 4; k++) at.set(Math.round(((2 * k + 1) * Lc) / 8), ['gong2', 0.68]);
      if (fine && set !== 'bali') for (let k = 1; k < 4; k++) at.set(Math.round((k * Lc) / 4), ['bell', 0.74]);
      at.set(0, ['gong', 0.92]);
      for (let i = 0; i < len; i++) { const x = at.get((c * 2 * N + i) % Lc); if (x) ph(x[0], i, x[1]); }
    } else if (P.gong && !(set === 'gagaku' && cyc) && G.pColo > 0.05 && c === 0 && (sec.index === 0 || sec.crash)) ph('gong', 0, 0.8);
    if (P.cym && c === 0 && sec.crash && !present && G.dCrash > 0.1 && (!cyc || set === 'orch')) ph('cym', 0, 0.7);
  }
  return out;
}

export const kitNote = (voice) => KIT[voice];
