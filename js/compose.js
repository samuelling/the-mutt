// The composer: patch (seed + matrix + modulation) -> a whole song as timed notes.
// Pure and deterministic: the same patch always gives the same song, and nudging a pin changes only the
// notes whose odds it actually tips.
//
// With a second argument it writes one leg of the radio (js/radio.js) instead of a whole song: the caller gives the meter,
// key, tempo and form, the speed at every bar line, and gets no ending, so that the next leg can follow without a seam.
import { u, n, clamp, pickMap } from './rng.js';
import { METERS, stepTime, skeleton, chordName, roman, PERC, KIT, noteName, TIMELINES, TUNINGS } from './theory.js';
import { SCALES } from './genes.js';
import { GENRE } from './genres.js';
import { genomeAt, GROUP_IDS } from './blend.js';
import { buildForm } from './form.js';
import { progression } from './harmony.js';
import { kickMap, timelineFor, drumCell, coloOn } from './rhythm.js';
import { bassSection, compSection, padSection, leadSection } from './lines.js';
import { nameSong } from './names.js';

function scaleLabel(sk) {
  const set = sk.scale.join(',');
  for (const [name, pc] of Object.entries(SCALES)) { const s = pc.map((w, i) => (w >= 0.5 ? i : -1)).filter((i) => i >= 0).join(','); if (s === set) return name; }
  return sk.scale.length + '-note blend';
}

export function compose(patch, leg = null) {
  if (!patch.rows.length) return null;
  const seed = patch.seed >>> 0;
  const rest = genomeAt(patch, null);
  const base = rest.G;
  const m = METERS[leg ? leg.meter : pickMap(seed, ['meter'], base.meter)] || METERS['4/4'];
  const bpm = leg ? leg.bpm : clamp(Math.round(base.tempo), 40, 220);
  const key = leg ? leg.key : Math.floor(u(seed, 'key') * 12);
  const form = leg ? leg.form : buildForm(base, seed, m, bpm);
  const totalBars = form.bars, N = m.steps, spb = 60 / bpm;
  const events = [], tracks = {}, sections = [];
  const cache = new Map();
  const gAt = (bar, secKey) => { const k = bar + '|' + secKey; let v = cache.get(k); if (!v) { v = genomeAt(patch, bar, totalBars, secKey); cache.set(k, v); } return v; };
  const track = (role, inst, extra = {}) => { const id = role + '|' + inst; if (!tracks[id]) tracks[id] = { id, role, inst, ...extra }; return id; };

  let endGong = null;
  for (const sec of form.sections) {
    const si = sec.index, here = gAt(sec.bar, si), Gs = here.G;
    // a style that has whole scales to choose from (a suite in minor, a song in another maqam) draws one for the song
    const mode = pickMap(seed, ['mode'], Gs.modes);
    const sk = skeleton(SCALES[mode] || Gs.scale, seed);
    const keyS = (key + (sec.lift || 0)) % 12;
    const inst = {};
    for (const [role, gene] of [['drums', 'iDrums'], ['bass', 'iBass'], ['comp', 'iComp'], ['lead', 'iLead'], ['pad', 'iPad']]) inst[role] = pickMap(seed, ['inst', role], Gs[gene]);
    if (sec.role === 'solo' && sec.solo % 2 === 0) inst.lead = pickMap(seed, ['inst', 'lead2'], Gs.iLead) || inst.lead;   // solos trade instruments
    // a singer rests in the interludes of a refrain song: a player takes them
    if (sec.role === 'solo' && form.arch === 'refrain' && /^voice:/.test(inst.lead || '')) { const play = Object.fromEntries(Object.entries(Gs.iLead).filter(([k]) => !/^voice:/.test(k))); if (Object.keys(play).length) inst.lead = pickMap(seed, ['inst', 'lead3', sec.solo], play); }
    let percSet = pickMap(seed, ['inst', 'perc'], Gs.iPerc);
    if (!PERC[percSet]) percSet = null;
    const S = { seed, m, bpm, key: keyS, sec, si, sk, inst, percSet, at: (sec.bar + sec.bars / 2) / totalBars, G: (b) => gAt(sec.bar + Math.max(0, Math.min(b, sec.bars - 1)), si).G };
    S.chords = progression(Gs, sk, seed, sec, m);
    const tlC = new Map(), kC = new Map();
    S.tl = (cell) => { let v = tlC.get(cell); if (!v) { v = timelineFor(S, S.G(cell * 2)); tlC.set(cell, v); } return v; };
    S.kick = (cell) => { let v = kC.get(cell); if (!v) { v = kickMap(S, S.G(cell * 2), S.tl(cell).mask, cell); kC.set(cell, v); } return v; };

    const lay = sec.layers, th = sec.theme;
    const on = {
      drums: lay.drums > 0 && Gs.dPres > 0.1,
      perc: lay.perc > 0 && !!percSet,
      bass: lay.bass > 0 && Gs.bPres > 0.1 + 0.5 * u(seed, 'pres', 'bass', th),
      comp: lay.comp > 0 && Gs.cPres > 0.1 + 0.5 * u(seed, 'pres', 'comp', th),
      pad: lay.pad > 0 && Gs.cPad > 0.12 + 0.2 * u(seed, 'pres', 'pad', th),
      lead: lay.lead > 0 && Gs.mPres > (sec.role === 'solo' || sec.role === 'head' ? 0.15 : 0.12 + 0.6 * u(seed, 'pres', 'lead', si)),
    };
    // nothing at all would be silence: something always plays
    if (!on.drums && !on.perc && !on.bass && !on.comp && !on.pad && !on.lead) { if (Gs.mPres > 0.9 && Gs.cPad < 0.15) on.lead = true; else if (Gs.dPres > 0.5 && Gs.cPad < 0.15 && Gs.cPres < 0.1) { on.drums = true; lay.drums = lay.drums || 0.5; } else on.pad = true; on.comp = lay.comp > 0 && Gs.cPres > 0.1; }

    const beat0 = sec.bar * m.beats;
    const tOf = (a, frac = 0) => { const bar = Math.floor(a / N), s = a % N, G = S.G(Math.floor(bar / 2) * 2); return beat0 + bar * m.beats + stepTime(m, s, G.sw8, G.sw16) + frac * m.sb; };
    const fadeAt = (a) => (sec.fade ? 1 - 0.5 * (a / (sec.bars * N)) : 1);      // the rest of the fade is the mixer's (js/audio.js), so held notes fade too
    const put = (role, tr, a, o, tight = 1) => {
      const G = S.G(Math.floor(a / N));
      const jit = (n(seed, 'j', role, si, a, o.note || o.voice, o.frac || 0) * G.human * 0.009 * tight) / spb;
      const lagS = role === 'lead' ? G.lag * 0.012 : (o.voice === 'snare' || o.voice === 'rim' || o.voice === 'clap') ? G.lag * 0.018 : 0;
      const dyn = 1 + (u(seed, 'dyn', role, si, a, o.note || o.voice) - 0.5) * 0.35 * G.dyn;
      const early = Gs.cEarly > 0 && m.ng === 3 && (role === 'comp' || role === 'perc') && a % N === m.start[1] ? 0.2 * Gs.cEarly * m.groups[0] * m.sb : 0;
      const t = Math.max(0, tOf(a, o.frac || 0) - early + jit + (lagS + (o.dt || 0)) / spb);
      const e = { t, d: Math.max(0.03, (o.len || 0.5) * m.sb), n: o.note, v: clamp(o.vel * dyn * fadeAt(a) * (lay[role] < 0.75 && role !== 'drums' ? 0.85 : 1), 0.04, 1), tr };
      if (o.gm) e.gm = o.gm;
      events.push(e);
    };

    if (sec.tutti) {
      // everyone in one rhythm: the tune's own, with the drums and cymbals on every stroke
      const L = leadSection(S).filter((o) => !o.grace), P = percSet && PERC[percSet];
      const lead = track('lead', inst.lead), others = [['comp', on.comp, 0], ['pad', on.pad, -12], ['bass', on.bass, -24]].filter((x) => x[1]);
      for (const o of L) {
        const v = Math.min(1, o.vel + 0.12);
        put('lead', lead, o.a, { ...o, vel: v });
        for (const [role, , up] of others) { let nn = o.note + up; while (role === 'bass' && nn > 55) nn -= 12; put(role, track(role, inst[role]), o.a, { ...o, note: nn, vel: v }); }
        if (on.perc) for (const x of ['low', 'cym']) if (P[x]) { const [kit, pad, gm] = P[x]; put('perc', track('perc', kit, { set: percSet }), o.a, { voice: x, note: pad, gm, vel: x === 'low' ? 0.8 : 0.6, frac: o.frac, len: 1 }); }
        if (on.drums) put('drums', track('drums', inst.drums), o.a, { voice: 'kick', note: KIT.kick, vel: 0.85, frac: o.frac, len: 1 });
      }
    } else {
    if (on.drums || on.perc) {
      const dTr = on.drums ? track('drums', inst.drums) : null;
      for (let c = 0; c * 2 < sec.bars; c++) {
        const G = S.G(c * 2), hits = drumCell({ ...S, sec: { ...sec, layers: { ...lay, drums: on.drums ? lay.drums : 0, perc: on.perc ? lay.perc : 0 } } }, c, G, S.tl(c).mask, S.kick(c));
        for (const h of hits) {
          const a = c * 2 * N + h.i;
          if (h.track === 'drums') put('drums', dTr, a, { voice: h.voice, note: KIT[h.voice], vel: h.vel * (0.55 + 0.45 * Math.sqrt(G.dPres)), frac: h.frac, len: 1 }, 0.6);
          else { const [kit, pad, gm] = PERC[percSet][h.voice]; put('perc', track('perc', kit, { set: percSet }), a, { voice: h.voice, note: pad, gm, vel: h.vel, frac: h.frac, len: 1 }, 0.8); }
        }
      }
    }
    if (on.bass) { const tr = track('bass', inst.bass); for (const o of bassSection(S)) put('bass', tr, o.a, o, 0.7); }
    if (on.comp) { const tr = track('comp', inst.comp); for (const o of compSection(S)) put('comp', tr, o.a, o); }
    if (on.pad) { const tr = track('pad', inst.pad); for (const o of padSection(S)) put('pad', tr, o.a, o, 0.3); }
    if (on.lead) { const tr = track('lead', inst.lead); for (const o of leadSection(S)) put('lead', tr, o.a, o); }
    }
    if (sec === form.sections[form.sections.length - 1] && on.perc && PERC[percSet].gong) endGong = coloOn(S, Gs) ? PERC[percSet].gong : null;

    sections.push({
      index: si, name: sec.name, role: sec.role, theme: th, bar: sec.bar, bars: sec.bars, beat0, energy: sec.energy, on, lift: sec.lift || 0, fade: !!sec.fade, free: !!sec.free, tutti: !!sec.tutti, rate: sec.rate || 1,
      chords: S.chords.map((c) => ({ step: c.step, len: c.len, name: chordName(c.c, keyS), rn: roman(c.c) })),
      W: here.W, inst: { ...inst, perc: percSet }, scale: scaleLabel(sk), timeline: S.tl(0).name,
      fx: { rev: Gs.xRev, delay: Gs.xDelay, drive: Gs.xDrive, lofi: Gs.xLofi, pump: Gs.xPump, bright: Gs.xBright, tilt: Gs.kTilt },
      trim: { drums: Gs.kDrums, perc: Gs.kPerc, bass: Gs.kBass, comp: Gs.kComp, lead: Gs.kLead, pad: Gs.kPad },
      lvl: { drums: Gs.vDrums, bass: Gs.vBass, comp: Gs.vComp, lead: Gs.vLead, pad: Gs.vPad * (0.5 + 0.5 * clamp(Gs.cPad * 1.4)), perc: Gs.vPerc },
      G: Gs,
    });
  }

  // a last chord to land on, unless the song fades
  const endBeat = totalBars * m.beats, last = sections[sections.length - 1];
  // music counted by gongs ends on the great gong
  if (endGong && last && !last.fade && !leg) events.push({ t: endBeat, d: 3, n: endGong[1], v: 0.92, tr: track('perc', endGong[0], { set: last.inst.perc }), gm: endGong[2] });
  if (last && !last.fade && !leg) {
    const tr = Object.values(tracks);
    const kTr = tr.find((x) => x.role === 'drums' && x.id === 'drums|' + last.inst.drums), bTr = tr.find((x) => x.id === 'bass|' + last.inst.bass), cTr = tr.find((x) => x.id === 'comp|' + last.inst.comp) || tr.find((x) => x.id === 'pad|' + last.inst.pad);
    const k = (key + last.lift) % 12, sk = skeleton(SCALES[pickMap(seed, ['mode'], last.G.modes)] || last.G.scale, seed), third = sk.third > 0 ? sk.third : 7;
    if (kTr && last.on.drums) { events.push({ t: endBeat, d: 1, n: KIT.kick, v: 0.9, tr: kTr.id }); if (last.G.dCrash >= 0.1) events.push({ t: endBeat, d: 1, n: KIT.crash, v: 0.7, tr: kTr.id }); }
    if (bTr && last.on.bass) events.push({ t: endBeat, d: 3, n: 28 + ((k - 28) % 12 + 12) % 12, v: 0.85, tr: bTr.id });
    if (cTr && (last.on.comp || last.on.pad)) for (const iv of last.G.cHet > 0.5 ? [0, 12] : last.G.hPower > 0.6 ? [0, last.chords.length && sk.scale.includes(7) ? 7 : 12, 12] : [0, third, 7, 12]) events.push({ t: endBeat, d: 3, n: 48 + ((k - 48) % 12 + 12) % 12 + iv, v: 0.72, tr: cTr.id });
  }
  // in music that sits on one chord without a beat, a pad is held across the joins between sections instead of being
  // struck again at each
  if (base.hDrone > 0.5 && (base.dPres || 0) < 0.15) {
    const joins = sections.slice(1).map((s) => s.beat0), open = new Map(), gone = new Set();
    for (const e of events.filter((x) => tracks[x.tr] && tracks[x.tr].role === 'pad').sort((a, b) => a.t - b.t)) {
      const k = e.tr + '|' + e.n, p = open.get(k);
      if (p && Math.abs(p.t + p.d - e.t) < 0.1 && joins.some((b) => Math.abs(b - e.t) < 0.1)) { p.d = e.t + e.d - p.t; gone.add(e); } else open.set(k, e);
    }
    if (gone.size) { const keep = events.filter((e) => !gone.has(e)); events.length = 0; for (const e of keep) events.push(e); }
  }
  events.sort((a, b) => a.t - b.t);
  // free time: the whole band leans on one slowly breathing clock, so parts stay together while the beat stretches.
  // The warp's slope stays well above -1, so notes never change order. Only where nothing keeps strict time: a drum
  // kit in the blend holds the beat steady, so its share fades the warp out.
  const freeTime = base.rubato * Math.max(0, 1 - 1.6 * (base.dPres || 0));
  if (freeTime > 0.02) {
    const A = freeTime * 0.6, p1 = u(seed, 'rub', 1) * 6.28, p2 = u(seed, 'rub', 2) * 6.28;
    const w = (t) => A * (0.6 * Math.sin((6.2832 * t) / 9 + p1) + 0.4 * Math.sin((6.2832 * t) / 14 + p2)) - A * (0.6 * Math.sin(p1) + 0.4 * Math.sin(p2));
    // a tabla or janggu cycle has a pulse to keep: the stretching belongs to the part before it comes in
    const cyc = Object.entries(base.hand || {}).some(([k, v]) => k !== 'none' && v > (base.hand.none || 0)) && base.pHand > 0.05;
    const mids = sections.map((s) => [s.beat0, cyc && s.on.perc && !s.free ? 0.2 : 1]), slope = 2 * m.beats;
    const env = (t) => { let k = 0; while (k + 1 < mids.length && mids[k + 1][0] <= t) k++; const a = mids[Math.max(0, k - 1)][1], b = mids[k][1]; return a + (b - a) * clamp((t - mids[k][0]) / slope); };
    const shut = (t) => (leg ? clamp((endBeat - t) / slope) * clamp(t / slope) : 1);      // a leg starts and ends on the beat
    for (const e of events) { const t1 = e.t + w(e.t) * env(e.t) * shut(e.t), t2 = e.t + e.d + w(e.t + e.d) * env(e.t + e.d) * shut(e.t + e.d); e.t = Math.max(0, t1); e.d = Math.max(0.03, t2 - t1); }
  }
  // speeding up. Many traditions start slow and end fast (a sanjo, a raga, a qawwali), so the beats themselves are laid out
  // on a curve: the first at about half the tempo and the last at one and a half when the gene is 1. Everything downstream
  // still counts in even beats of the song's tempo; tempoMap says which bar fell where, for the bar counter and the MIDI file.
  // A section may have a speed of its own (rate), and fRit slows the last bars into the final note.
  let tempoMap = null, endAt = endBeat;
  const rit = last && !last.fade && !leg ? base.fRit : 0;
  if (leg || base.accel > 0.02 || rit > 0.05 || sections.some((x) => x.rate !== 1)) {
    const R = 1 + 2 * (!leg && base.accel > 0.02 ? base.accel : 0), s0 = 2 / (1 + R), s1 = (2 * R) / (1 + R), pts = [0], SLOW = [0.55, 0.36, 0.2, 0.08];
    let lo = 9, hi = 0, k = 0;
    for (let b = 0; b < totalBars; b++) {
      while (k + 1 < sections.length && sections[k + 1].bar <= b) k++;
      const v = leg ? (leg.speed[b] + leg.speed[b + 1]) / 2 : (s0 + ((s1 - s0) * (b + 0.5)) / totalBars) * sections[k].rate;
      const e0 = leg ? leg.speed[b] : (s0 + ((s1 - s0) * b) / totalBars) * sections[k].rate, e1 = leg ? leg.speed[b + 1] : (s0 + ((s1 - s0) * (b + 1)) / totalBars) * sections[k].rate;
      lo = Math.min(lo, e0); hi = Math.max(hi, e1);
      pts.push(pts[b] + m.beats / (v * (1 - rit * (SLOW[totalBars - 1 - b] || 0))));
    }
    const W = (t) => { const x = t / m.beats, b = Math.min(totalBars - 1, Math.max(0, Math.floor(x))); return pts[b] + (x - b) * (pts[b + 1] - pts[b]); };
    for (const e of events) { const t1 = W(e.t), t2 = W(e.t + e.d); e.t = t1; e.d = Math.max(0.03, t2 - t1); }
    for (const s of sections) { s.len = W(s.beat0 + s.bars * m.beats) - W(s.beat0); s.beat0 = W(s.beat0); }
    endAt = W(endBeat); tempoMap = { bars: pts, from: Math.round(bpm * lo), to: Math.round(bpm * hi) };
  }

  // a note ends before the same instrument strikes the same pitch again, so the old note's release can never land
  // on the new note
  { const lastOf = new Map(); for (const e of events) { const k = e.tr + '|' + e.n, p = lastOf.get(k); if (p && p.t + p.d > e.t - 0.01) p.d = Math.max(0.02, e.t - 0.01 - p.t); lastOf.set(k, e); } }

  // a tuning that is not twelve equal steps, as cents per absolute pitch class. It retunes every instrument that takes
  // it, so a blend only switches it on when the styles that use it hold most of the Harmony column; a minority share
  // keeps equal temperament.
  const tw = base.tuning || {}, tTot = Object.values(tw).reduce((a, b) => a + b, 0) || 1;
  let tuneName = 'equal';
  for (const [k, w] of Object.entries(tw)) if (k !== 'equal' && w / tTot >= 0.6) tuneName = k;
  const rel = TUNINGS[tuneName] || TUNINGS.equal;
  const tuning = tuneName === 'equal' ? null : { name: tuneName, cents: Array.from({ length: 12 }, (_, pc) => rel[((pc - key) % 12 + 12) % 12]) };
  const names = nameSong(seed);
  const share = patch.rows.map((r, i) => ({ genre: r.genre, name: GENRE[r.genre].name, w: GROUP_IDS.reduce((s, g) => s + rest.W[i][g], 0) / GROUP_IDS.length })).sort((a, b) => b.w - a.w);
  return {
    seed, title: names.title, act: names.act, breed: share.filter((x) => x.w > 0.04).map((x) => x.name).join(' × '),
    bpm, meter: m.id, meterLabel: m.label, beatsPerBar: m.beats, stepsPerBar: N, key, keyName: noteName(key), bars: totalBars, beats: endAt, tempoMap, seconds: endAt * spb + 3,
    arch: form.arch, phrase: form.phrase, sections, events, tracks, share, tuning,
    timelineLabel: (name) => (TIMELINES[name] ? TIMELINES[name].label : name),
  };
}

// the bar (with its fraction) that a moment of the song falls in, whether or not the song changes speed
export function barAt(song, beat) {
  const P = song.tempoMap && song.tempoMap.bars;
  if (!P) return beat / song.beatsPerBar;
  let b = 0; while (b + 2 < P.length && P[b + 1] <= beat) b++;
  return b + (beat - P[b]) / (P[b + 1] - P[b]);
}
