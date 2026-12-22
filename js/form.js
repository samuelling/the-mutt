// Form: how the song is laid out. A small grammar per layout type, steered by the form genes.
// Output: sections [{name, role, theme, bars, energy 0..1, layers{drums,perc,bass,comp,pad,lead} 0..1, fill, crash, lift, solo}]
import { u, pick, pickMap, clamp } from './rng.js';
import { isBlues } from './harmony.js';

const snap = (x, opts) => opts.reduce((a, b) => (Math.abs(Math.log(b / x)) < Math.abs(Math.log(a / x)) ? b : a));
const ALL = { drums: 1, perc: 1, bass: 1, comp: 1, pad: 1, lead: 1 };
const L = (o) => ({ drums: 0, perc: 0, bass: 0, comp: 0, pad: 0, lead: 0, ...o });

export function buildForm(G, seed, m, bpm) {
  let P = snap(G.fPhrase, [4, 8, 12, 16]);
  const blues = isBlues(G, seed);
  let arch = pickMap(seed, ['arch'], G.fArch) || 'song';
  if (blues) { P = 12; if (arch === 'aaba' || arch === 'tune') arch = 'jam'; }       // a blues has no bridge: it goes round
  if (m.beats >= 5 && P > 8) P = 8;
  const barSec = (m.beats * 60) / bpm;
  if (P * barSec > (G.fArch.tune ? 60 : 40)) P = Math.max(4, P / 2);                    // very slow tempos: shorter sections
  if (P * barSec < 9 && P < 16 && arch !== 'aaba' && arch !== 'tune') P *= 2;        // very fast: longer ones (a 32-bar chorus stays 32 bars)
  const half = Math.max(2, Math.round(P / 2 / 2) * 2);
  const slow = 1 - 0.6 * G.fGear;                                                             // the second theme's speed
  const target = clamp(Math.round((G.fMinutes * 60) / (1 + 0.35 * (1 / slow - 1)) / barSec / half) * half, 3 * P, 400);
  const C = G.fContrast, themes = clamp(Math.round(G.fThemes + (u(seed, 'themes') - 0.5) * 0.6), 1, 3);
  const B = themes >= 2 ? 'B' : 'A', Cth = themes >= 3 ? 'C' : B;
  const chance = (k, p) => u(seed, 'form', k) < p;
  const bare = chance('bare', G.fBare);
  const S = [];
  const add = (name, role, theme, bars, energy, layers, extra = {}) => { S.push({ name, role, theme, bars, energy: clamp(energy), layers: L(layers), ...extra }); };
  const total = () => S.reduce((a, s) => a + s.bars, 0);

  // order in which parts enter when the intro is layered
  const orders = [['drums', 'bass', 'comp', 'pad', 'lead'], ['comp', 'drums', 'bass', 'pad', 'lead'], ['pad', 'comp', 'bass', 'drums', 'lead'], ['bass', 'drums', 'comp', 'pad', 'lead'], ['drums', 'comp', 'bass', 'pad', 'lead']];
  let order = pick(seed, ['order'], orders, G.dPres > 0.1 ? [G.dPres + 0.2, G.cPres * 0.8, G.cPad + 0.1, G.bPres * 0.5, 0.5] : [0, G.cPres * 0.8, G.cPad + 0.1, G.bPres * 0.5, 0]);
  const peak = chance('peak', G.fPeak);                            // the last section is the biggest and nothing comes after it
  const upTo = (k, light) => { const o = {}; order.slice(0, k).forEach((r) => { o[r] = 1; }); if (o.drums) { o.perc = 1; if (light) o.drums = 0.5; } return o; };
  const layered = chance('layered', G.fLayer);
  // a drum with a cycle that is the only accompaniment (a janggu, a temple drum, a dabakan) is there first
  const led = (G.cPres < 0.1 || (G.cPres < 0.5 && G.cPad < 0.05)) && G.pHand > 0.05 && Object.entries(G.hand || {}).some(([k, v]) => k !== 'none' && v > (G.hand.none || 0));
  if (led) order = orders[0];
  const kick = chance('kickoff', G.fKick) ? 1 : 0;                 // a fiddle or steel turnaround before the singer
  // a reggae or dub breakdown is the reverse of a dance one: the chords and the tune drop out and the drums and bass
  // carry on alone (now and then with the chop left in), and there is no build back up, the band just returns
  const riddim = chance('riddim', G.fRiddim);
  const strip = (k) => ({ drums: 1, bass: 1, perc: 0.5, comp: chance('strip' + k, 0.3) ? 1 : 0 });

  // bar offsets, fills into louder or equal sections, crash on arrivals
  const finish = () => {
    if (G.fGear > 0.02 && arch !== 'suite') for (const s of S) if (s.theme === 'B') s.rate = slow;
    const first = (name, bars, energy, layers, x) => { if (/^Intro/.test(S[0].name) && S.length > 3) S.shift(); S.unshift({ name, role: 'intro', theme: 'A', bars, energy, layers: L(layers), free: 1, ...x }); };
    if (G.fTutti > 0.05 + 0.9 * u(seed, 'tutti')) {
      if (S.length > 5) S.splice(S.length - 1, 0, { name: 'Tutti 2', role: 'intro', theme: 'A', bars: 2, energy: 0.95, layers: L(ALL), free: 1, tutti: 1 });
      first('Tutti', 4, 0.95, ALL, { tutti: 1 });
    }
    // the free opening: a few seconds of a gong-row or fiddle call, or the better part of half a minute of alap
    if (G.fSolo > 0.05 + 0.9 * u(seed, 'solo')) first('Opening', clamp(Math.round((0.07 * target) / 2) * 2, 2, 8), 0.35, { lead: 1, pad: 1 });
    // percussion passages before, between and after the parts that carry the tune
    if (G.pLink > 0.05 + 0.9 * u(seed, 'plink')) {
      // about ten seconds at most, so two bars at a slow tempo; most pieces also close on one
      const link = (e, theme) => ({ name: 'Drums', role: 'break', theme, bars: Math.min(barSec > 2.4 ? 2 : 4, half), energy: e, layers: L({ drums: 1, perc: 1 }) });
      const T2 = []; S.forEach((s, i) => { if (i % 2 === 0) T2.push(link(0.7 + 0.2 * (i / S.length), s.theme)); T2.push(s); });
      const last = S[S.length - 1];
      if (last.end && chance('plinkEnd', 0.7)) { last.end = false; T2.push({ ...link(1, last.theme), end: true }); }
      S.length = 0; T2.forEach((s) => S.push(s));
    }
    let bar = 0;
    S.forEach((s, i) => {
      s.bar = bar; bar += s.bars; s.index = i;
      const nx = S[i + 1];
      s.fill = !!nx && s.layers.drums > 0 && nx.layers.drums > 0 && nx.energy >= s.energy - 0.12;
      s.crash = i > 0 && s.layers.drums >= 1 && (s.energy > S[i - 1].energy + 0.05 || s.role === 'drop' || s.role === 'chorus');
      s.fade = !!s.end && u(seed, 'fade') < G.fFade;
    });
    return { sections: S, bars: bar, phrase: P, arch };
  };

  if (arch === 'track') {
    const n = layered ? 3 : 1;
    for (let i = 0; i < n; i++) add(i ? `Intro ${i + 1}` : 'Intro', 'intro', 'A', half, 0.25 + 0.12 * i, layered && kick && i === 0 ? { lead: 1, pad: 1 } : upTo(i + (layered ? 1 : 3), i === 0));
    add('Main', 'main', 'A', P, 0.7, { ...ALL, lead: 0.6 });
    const breaks = chance('brk', G.fBreak + 0.15);
    let k = 0;
    while (total() < target - half * 2) {
      k++;
      const brk = breaks && (k === 1 || chance('chain' + k, G.fChain));
      if (brk && riddim) add(k > 1 ? `Drum and bass ${k}` : 'Drum and bass', 'break', k % 2 ? B : 'A', P, 0.5, strip(k));
      else if (brk) add(k > 1 ? `Break ${k}` : 'Break', 'break', k % 2 ? B : 'A', half, 0.25, { pad: 1, comp: 1, lead: 1, perc: 0.5, bass: k % 2 ? 0 : 1 });
      if (brk && !riddim && total() < target - half) add('Build', 'build', k % 2 ? B : 'A', half, 0.55, { ...ALL, drums: 0.5, lead: 0.5 });
      add(k > 1 ? `Drop ${k}` : 'Drop', 'drop', k % 2 ? B : 'A', P, peak ? 0.72 + 0.28 * clamp((total() + P) / target) : 0.8 + 0.2 * C, ALL);
      if (total() < target - P - half * 2 && !brk) add('Main', 'main', 'A', P, 0.65, { ...ALL, lead: 0.5 });
      if (k > 6) break;
    }
    if (peak) { add('Climax', 'drop', B, P, 1, ALL, { end: true }); return finish(); }
    add('Outro', 'outro', 'A', half, 0.4, upTo(3, false));
    add('Out', 'outro', 'A', half, 0.2, upTo(layered ? 1 : 2, true), { end: true });
  } else if (arch === 'jam') {
    add('Intro', 'intro', 'A', half, 0.4, layered ? upTo(2, false) : { ...ALL, lead: kick });
    add('Head', 'head', 'A', P, 0.6, ALL);
    if (themes >= 2 && (P <= 8 || target >= 8 * P)) add('Head B', 'head', 'B', P, 0.65, ALL);
    const want = clamp(Math.round((target - total() - P - half) / P), 1, 24);
    for (let k = 0; k < want; k++) {
      const brk = k > 0 && k === want - 1 && chance('trade', G.fBreak);
      if (brk) add('Breakdown', 'break', 'A', P, 0.35, riddim ? strip(0) : { drums: 1, perc: 1, bass: chance('bb', 0.5) ? 1 : 0, lead: 0 });
      else add(`Solo ${k + 1}`, 'solo', k % 3 === 2 && themes >= 2 ? 'B' : 'A', P, 0.6 + 0.3 * (k / Math.max(1, want - 1)) * (0.5 + C), ALL, { solo: k + 1 });
    }
    add('Head out', 'head', 'A', P, 0.75, ALL);
    add('Tag', 'outro', 'A', Math.min(4, half), 0.6, ALL, { end: true });
  } else if (arch === 'through') {
    const n = Math.max(3, Math.round(target / P));
    // a sequencer line with no kit beside it is the pulse of the piece, so it comes in right after the pad
    const pulse = G.b8 > 0.9 && G.bPres > 0.9 && G.dPres < 0.2;
    const ent = pulse ? ['pad', 'bass', 'comp', 'lead', 'perc', 'drums'] : led ? ['perc', 'pad', 'lead', 'comp', 'bass', 'drums'] : ['pad', 'comp', 'lead', 'bass', 'perc', 'drums'];
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n, e = peak ? 0.2 + 0.8 * Math.pow((i + 1) / n, 0.8) : 0.2 + 0.7 * Math.pow(Math.sin(Math.PI * Math.pow(x, 0.8)), 1.2) * (0.5 + 0.5 * C);
      const th = themes >= 2 && x > 0.38 && x < 0.72 ? 'B' : themes >= 3 && x >= 0.72 && x < 0.86 ? 'C' : 'A';
      const lay = {};
      ent.forEach((r, j) => { const on = layered ? e > 0.16 + j * 0.1 - 0.15 * u(seed, 'ent', r) : true; lay[r] = on ? 1 : 0; });
      if (G.bPedal > 0.5 && G.hDrone > 0.5) lay.bass = 1;             // a drone's low tone is there from the start
      // parts enter pad first and drums last, which suits a piece that has no kit; a style built on its drums (dub,
      // motorik) has them from the second part on, or a quiet song could pass without a drum in it
      if (G.dPres >= 0.5 && i > 0) lay.drums = 1;
      lay.pad = 1; if (i === n - 1) { lay.drums = lay.drums ? 0.5 : 0; if (!peak && !(G.dPres < 0.2 && G.mPres > 0.9)) lay.lead = 0; }
      add(`Part ${i + 1}`, i === 0 ? 'intro' : i === n - 1 ? 'outro' : 'main', th, P, e, lay, i === n - 1 ? { end: true } : {});
    }
  } else if (arch === 'suite') {
    // a suite with a free middle, as a Persian performance is laid out: a stately measured prelude, a long solo out of time
    // without the drum, a song, and a quick dance to end
    const n = Math.max(5, Math.round(target / P)), k1 = Math.max(1, Math.round(0.2 * n)), k2 = Math.max(1, Math.round(0.3 * n)), k4 = Math.max(1, Math.round(0.2 * n)), k3 = Math.max(1, n - k1 - k2 - k4);
    const own = chance('ownacc', 0.5) ? 1 : 0;                      // the soloist alone, or with a player who follows
    for (let i = 0; i < k1; i++) add(k1 > 1 ? `Prelude ${i + 1}` : 'Prelude', i ? 'main' : 'intro', 'A', P, 0.45 + 0.1 * i, ALL, { rate: 0.8 });
    for (let i = 0; i < k2; i++) add(k2 > 1 ? `Free solo ${i + 1}` : 'Free solo', 'main', 'B', P, 0.3 + (0.3 * i) / k2, { lead: 1, pad: 1, comp: own }, { free: 1, rate: 0.9 });
    for (let i = 0; i < k3; i++) add(k3 > 1 ? `Song ${i + 1}` : 'Song', i % 2 ? 'chorus' : 'verse', themes >= 3 ? 'C' : 'A', P, 0.6 + 0.1 * (i % 2), ALL);
    for (let i = 0; i < k4; i++) add(k4 > 1 ? `Dance ${i + 1}` : 'Dance', 'main', 'A', P, 0.85 + (0.15 * (i + 1)) / k4, ALL, { rate: 1.15, ...(i === k4 - 1 ? { end: true } : {}) });
  } else if (arch === 'tune') {
    // a dance tune: short strains, each played twice, the whole tune round and round, then the next tune of the
    // set, if there is one, without a break. Four-bar strains are built from one-bar phrases (a b a c). No solos and no build: what changes is who plays and, slowly, how hard.
    const parts = themes >= 3 ? 3 : 2, round = 2 * parts * P;
    const rounds = Math.max(1, Math.round((target - Math.min(4, half)) / round)), tunes = clamp(Math.round(G.fSet + (u(seed, 'set') - 0.5) * 0.6), 1, Math.min(5, Math.floor(rounds / 2) || 1)), perTune = Math.ceil(rounds / tunes);
    if (!layered && !bare) add('Intro', 'intro', 'A', Math.min(4, half), 0.4, { ...ALL, lead: kick });
    for (let r = 0; r < rounds; r++) {
      const tune = Math.floor(r / perTune), first = tune * parts, e = 0.5 + 0.3 * (r / Math.max(1, rounds - 1)) * (0.5 + C);
      for (let p = 0; p < parts; p++) for (let k = 0; k < 2; k++) {
        const lay = layered && r === 0 ? (p === 0 ? { lead: 1, pad: k, comp: k } : { ...ALL, drums: p === 1 && k === 0 ? 0.5 : 1 }) : ALL;
        add(`${'ABCDEFGHIJKLMNOP'[(first + p) % 16]}${k + 1}`, 'verse', 'ABCDEFGHIJKLMNOP'[(first + p) % 16], P, e + 0.06 * p, lay, P <= 4 ? { cell: 1 } : {});
      }
    }
    if (bare) S[S.length - 1].end = true; else add('Tag', 'outro', 'A', G.pColo > 0.35 && G.cycle > 5 ? 8 : Math.min(4, half), 0.6, ALL, { end: true });      // a tag never cuts a long gong cycle in half
  } else if (arch === 'rag') {
    // a chain of strains gone through once, as rags and marches are: AA BB, the first strain again in some, then the trio
    // up a fourth, which stays there. A march (fBreak) keeps coming back to its trio between loud break strains, soft at
    // first and loudest at the end; a rag has a fourth strain instead.
    const mar = chance('dogfight', G.fBreak), up = { lift: 5 };
    if (!bare) add('Intro', 'intro', 'A', Math.max(2, P / 4), 0.6, { ...ALL, lead: 1 });
    add('A1', 'verse', 'A', P, 0.62, ALL); add('A2', 'verse', 'A', P, 0.68, ALL);
    add('B1', 'verse', 'B', P, 0.66, ALL); add('B2', 'verse', 'B', P, 0.74, ALL);
    if (!mar && chance('again', 0.7)) add('A3', 'verse', 'A', P, 0.68, ALL);
    if (mar) {
      add('Trio 1', 'verse', 'C', P, 0.5 - 0.15 * C, { ...ALL, drums: 0.5 }, up); add('Trio 2', 'verse', 'C', P, 0.55 - 0.1 * C, { ...ALL, drums: 0.5 }, up);
      add('Break', 'verse', 'D', P, 0.85, ALL, up); add('Trio 3', 'verse', 'C', P, 0.65, ALL, up);
      add('Break 2', 'verse', 'D', P, 0.88, ALL, up); add('Trio 4', 'verse', 'C', P, 1, ALL, { ...up, end: true });
    } else {
      add('C1', 'verse', 'C', P, 0.6, ALL, up); add('C2', 'verse', 'C', P, 0.66, ALL, up);
      add('D1', 'verse', 'D', P, 0.72, ALL, up); add('D2', 'verse', 'D', P, 0.85, ALL, { ...up, end: true });
    }
  } else if (arch === 'refrain') {
    // refrain and verses, as in the Hindi film song: prelude, refrain (mukhda), then each verse (antara) comes out of an
    // interlude of its own music and leads back to the refrain
    if (!bare) add('Prelude', 'intro', 'C', half, 0.4, { ...ALL, lead: kick, ...(layered ? { drums: 0, perc: 0 } : {}) });
    const inter = chance('inter', G.fInter);
    add('Refrain', 'chorus', 'A', P, 0.7, ALL);
    const n = clamp(Math.round((target - total() - half) / ((inter ? half : 0) + 2 * P)), 1, 6);
    for (let k = 1; k <= n; k++) {
      if (inter) add(`Interlude ${k}`, 'solo', 'C', half, 0.6, ALL, { solo: k });
      add(`Verse ${k}`, 'verse', G.mClimb > 0.3 && themes >= 3 && k % 2 === 0 ? 'C' : B, P, 0.56 + 0.05 * k, ALL);
      add(`Refrain ${k + 1}`, 'chorus', 'A', P, peak ? 0.62 + 0.38 * (k / n) : 0.74 + 0.2 * C * (k / n), ALL, (peak || bare) && k === n ? { end: true } : {});
    }
    if (!peak && !bare) add('Outro', 'outro', 'A', Math.min(4, half), 0.55, ALL, { end: true });
  } else if (arch === 'aaba') {
    add('Intro', 'intro', 'A', half, 0.35, { ...ALL, lead: kick, drums: 0.5 });
    // the tune, then choruses of solos over the whole form (bridge included), then the tune again
    const n = clamp(Math.round((target - half) / (4 * P)), 1, 12);
    const round = (tag, e, solo) => {
      const x = solo ? { solo } : {}, role = solo ? 'solo' : 'verse';
      add(`A${tag}`, role, 'A', P, e, ALL, x);
      add(`A${tag}`, role, 'A', P, e + 0.05, ALL, x);
      // with only one round after the tune, the tune comes back halfway through it
      add(`B${tag}`, solo && n > 2 ? 'solo' : 'bridge', B, P, e + 0.2 * C, ALL, n > 2 ? x : {});
      add(`A${tag}`, n > 2 ? role : 'verse', 'A', P, e + 0.1, ALL, n > 2 ? x : {});
    };
    round('', 0.55);
    for (let k = 1; k < n; k++) { const last = k === n - 1 && n > 2; round('′'.repeat(Math.min(k, 3)) + (k > 3 ? k : ''), last ? 0.62 + 0.2 * C : 0.6 + 0.2 * (k / n), last ? 0 : k); }
    add('Tag', 'outro', 'A', Math.min(4, half), 0.5, ALL, { end: true });
  } else {
    // verse / chorus song
    const eV = 0.58 - 0.18 * C, eC = 0.62 + 0.38 * C;
    if (layered) { add('Intro', 'intro', 'A', half, 0.25, kick ? { lead: 1, pad: 1 } : upTo(1, true)); add('Intro 2', 'intro', 'A', half, 0.35, upTo(3, true)); }
    else add('Intro', 'intro', 'A', half, 0.35, { ...ALL, lead: kick });
    const blocks = [];
    const V = (i) => ['Verse ' + i, 'verse', 'A', P, eV + 0.04 * i, { ...ALL, pad: i > 1 ? 1 : 0.5 }];
    const Ch = (i, lift) => ['Chorus' + (i > 1 ? ' ' + i : ''), 'chorus', B, P, eC + 0.03 * i, ALL, lift ? { lift } : {}];
    blocks.push(V(1), Ch(1), V(2), Ch(2));
    const bridge = themes >= 3 || chance('bridge', G.fBreak);
    if (bridge) blocks.push(themes >= 3 ? ['Bridge', 'bridge', Cth, P, 0.5, { ...ALL, drums: chance('bd', 0.5) ? 0.5 : 1 }] : (riddim ? ['Drum and bass', 'break', 'A', P, 0.5, strip(0)] : ['Breakdown', 'break', 'A', half, 0.28, { comp: 1, pad: 1, lead: 1, perc: 0.5 }]));
    const lift = chance('lift', G.hLift) ? (chance('lift2', 0.5) ? 2 : 1) : 0;
    blocks.push(Ch(3, lift));
    let sum = total() + blocks.reduce((a, b) => a + b[3], 0) + half;
    // stretch or trim to the target length
    if (sum < target - P) { blocks.splice(1, 0, ['Verse 1b', 'verse', 'A', P, eV + 0.06, ALL]); sum += P; }
    if (sum < target - P) { blocks.splice(blocks.length - 1, 0, ['Solo', 'solo', 'A', P, eC - 0.05, ALL, { solo: 1 }]); sum += P; }
    if (sum < target - P) { blocks.push(['Chorus 4', 'chorus', B, P, 1, ALL, lift ? { lift } : {}]); sum += P; }
    // a long song (four minutes of G-funk, new jack swing or disco) goes round again: before this the layout stopped
    // at about three minutes whatever fMinutes asked for
    for (let x = 3; sum < target - 2 * P && x < 16; x++) { blocks.splice(blocks.length - 1, 0, ['Verse ' + x, 'verse', 'A', P, eV + 0.1, ALL], ['Chorus', 'chorus', B, P, eC + 0.06, ALL]); sum += 2 * P; }
    { let c = 0; for (const b of blocks) if (b[1] === 'chorus') b[0] = 'Chorus' + (++c > 1 ? ' ' + c : ''); }
    while (sum > target + P && blocks.length > 3) { const i = blocks.findIndex((b) => b[0] === 'Verse 2' || b[1] === 'bridge' || b[1] === 'break'); if (i < 0) break; sum -= blocks[i][3]; blocks.splice(i, 1); }
    for (const b of blocks) add(...b);
    add('Outro', 'outro', chance('outB', 0.4) ? B : 'A', half, 0.4, { ...ALL, lead: chance('outL', 0.5) ? 1 : 0 }, { end: true });
  }

  return finish();
}
