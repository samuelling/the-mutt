// The genre genomes. Nothing here is a stored pattern, chord chart or melody: each genre is a short list of
// rule settings ("kick on every beat: 1", "roots fall by fifths: 0.9"), written as the differences from its
// family, which is itself written as differences from one neutral default. The composer turns settings + seed
// into notes.
//
// Where the numbers come from: the genre's own teachable conventions (clave, one-drop, twelve-bar, la pompe),
// plus general knowledge of each style. Drum settings for styles in the Groove MIDI Dataset can be re-fitted
// to the measured grooves with tools/fit_drums.mjs.
// The Jamaican family has been checked style by style against written sources: docs/genome/jamaican.md.

import { defaults, SCALES, catOf, GENE } from './genes.js';
import { BANDS } from './bands.js';
import { MIXES } from './mixes.js';
import { MIXES_STUDIO } from './mixes_studio.js';
import { SOUND, onSound } from './sound.js';

export const FAMILIES = [];
export const GENRES = [];
const FAM = {};

function resolve(base, over) {
  const o = { ...base };
  for (const k in over) {
    const spec = GENE[k];
    if (!spec) throw new Error('unknown gene ' + k);
    const v = over[k];
    o[k] = spec.kind === 'cat' ? catOf(v) : spec.kind === 'pc' ? (typeof v === 'string' ? SCALES[v].slice() : v.slice()) : v;
    if (spec.kind === 'pc' && !o[k]) throw new Error('unknown scale ' + v);
  }
  return o;
}
function fam(id, name, hue, genes) {
  const f = { id, name, hue, genome: resolve(defaults(), genes) };
  FAM[id] = f; FAMILIES.push(f);
}
function g(id, name, family, genes = {}) {
  GENRES.push({ id, name, family, hue: FAM[family].hue, genome: resolve(FAM[family].genome, genes), own: Object.keys(genes) });
}

// =====================================================================================================
// Counted the slow way wherever the style allows it, with the snare or clap on beats 2 and 4 of the bar, so the family
// lines up with others in a blend. Trap is therefore written at 70 (140 in a producer's session): its hats are the
// sixteenths here and its rolls fall between them. Drill is the exception and stays at 142 with its one snare on beat 3,
// because its 3+3+2 click is made of the fast bar's sixteenths and would fall between the steps at 71. A two-bar loop
// holds two chords, one a bar; drill, crunk and grime change every two bars instead.
// Checked style by style against written sources: docs/genome/hiphop.md.
fam('hiphop', 'Hip-hop / R&B', 285, {
  tempo: 90, sw16: 0.58, human: 0.35, lag: 0.3,
  kThree: 0.3, kAnt: 0.35, kOff8: 0.2, sGhost: 0.15, hOpen: 0.12, dFill: 0.2, dCrash: 0.2, dTom: 0.1,
  bDown: 0.9, b8: 0.1, bAnt: 0.4, bKick: 0.8, bFifth: 0.2, bOct: 0.2, bLen: 0.7, bReg: 0.25,
  scale: 'minor', hPerBar: 1, hLoop: 2, hChords: 2.5, mStep: 0.5, mFifth: 0.2, mPlagal: 0.2, h7: 0.6, h9: 0.3, hDom: 0.2, hTonic: 0.8,
  cDown: 0.9, c8: 0.1, cAnt: 0.3, cLen: 0.6, cPad: 0.3, cVoice: 0.4,
  mPres: 0.5, mDens: 0.3, mPenta: 0.7, mRest: 0.6, mMotif: 0.85, mSync: 0.5, xLofi: 0.5, xRev: 0.2, xDrive: 0.3,
  fArch: 'song', fThemes: 2, fBreak: 0.4, fLayer: 0.5, fContrast: 0.3
});
g('boombap', 'Boom-bap', 'hiphop', { kThree: 0.65, sGhost: 0.3, hOpen: 0.2, pShaker: 0.18, pTamb: 0.18, hDrone: 0.35, cPad: 0.2, fThemes: 1.4, fRiddim: 0.6, fMinutes: 3 });
g('trap', 'Trap', 'hiphop', { tempo: 70, sw16: 0.5, human: 0.15, lag: 0, kThree: 0, kAnt: 0.45, kOff8: 0.3, hDens: 1, hRoll: 0.7, sClap: 0.7,
  bLen: 0.95, bKick: 0.9, bReg: 0.1, hChords: 2, mThird: 0.45, h7: 0.25, h9: 0.1, mPres: 0.65, mPenta: 0.5, mDens: 0.5, xLofi: 0.1, fArch: 'song|track' });
g('drill', 'Drill', 'hiphop', { tempo: 142, sw16: 0.5, lag: 0, sHalf: 1, sAnt: 0.35, kThree: 0, hDens: 0.62, hRoll: 0.5, sClap: 0.4, pEuc: 0.45,
  bLen: 1, bOct: 0.4, bAnt: 0.6, bReg: 0.1, hPerBar: 0.5, hLoop: 4, hChords: 2.5, h7: 0.25, h9: 0.05, hSus: 0.15, xLofi: 0.15, xRev: 0.3, mLong: 0.4, mPenta: 0.45, fThemes: 1.5 });
g('lofi', 'Lo-fi hip-hop', 'hiphop', { vBass: 0.95, tempo: 78, sw8: 0.56, sw16: 0.62, human: 0.6, lag: 0.5, kThree: 0.15, kAnt: 0.27, sRim: 0.3, sGhost: 0.3, dCrash: 0.05, pShaker: 0.3,
  xLofi: 0.9, xPump: 0.5, h7: 0.9, h9: 0.6, scale: 'dorian', mArp: 0.3, hChords: 3, hLoop: 4, mFifth: 0.5, xBright: 0.3, fArch: 'song|track', fThemes: 1.4, fLayer: 0.7 });
g('gfunk', 'G-funk', 'hiphop', { tempo: 94, sw16: 0.52, kThree: 0.8, kAnt: 0.3, hOpen: 0.25, b16: 0.3, bOct: 0.4, sClap: 0.5, h7: 0.7, hLift: 0, hContrast: 0.2, mLong: 0.7, mReg: 0.85, mDens: 0.3, mOrn: 0.5, xLofi: 0.05, xDrive: 0.2, pTamb: 0.3,
  fThemes: 1.2, fLayer: 0.3, fFade: 0.6, fMinutes: 4 });
g('crunk', 'Crunk', 'hiphop', { tempo: 78, sw16: 0.5, human: 0.15, lag: 0, sClap: 1, hDens: 1, hRoll: 0.3, hPerBar: 0.5, hLoop: 4, hChords: 2, hDrone: 0.7, h7: 0.1, h9: 0,
  mRep: 0.5, mPres: 0.9, mDens: 0.45, mMotif: 0.95, mRange: 0.25, mReg: 0.65, mPenta: 0.3, cAnt: 0.5, cLen: 0.3, xLofi: 0.1, xDrive: 0.4, fArch: 'song|track', fThemes: 1, fMinutes: 3.5 });
g('newjack', 'New jack swing', 'hiphop', { tempo: 108, sw16: 0.67, lag: 0, kAnt: 0.6, sGhost: 0.4, hDens: 1, dFill: 0.4, pShaker: 0.25, pConga: 0.2, scale: 'dorian', h7: 0.7, h9: 0.45, hChords: 4, hLoop: 4, cAnt: 0.6, cLen: 0.3, mPres: 0.7, xLofi: 0.05,
  b16: 0.25, bLen: 0.5, sClap: 0.3, fRiddim: 0.6, fMinutes: 4 });
g('neosoul', 'Neo-soul', 'hiphop', { tempo: 84, sw16: 0.6, lag: 0.8, human: 0.6, kThree: 0.5, kAnt: 0.3, pShaker: 0.2, b16: 0.2, bChord: 0.3, h7: 1, h9: 0.8, hLoop: 4, hChords: 4, mFifth: 0.6, mThird: 0.35, hSecDom: 0.3, hBorrow: 0.25, scale: 'dorian',
  sRim: 0.4, sGhost: 0.4, cAnt: 0.45, mPres: 0.7, mDens: 0.4, mRange: 0.4, mOrn: 0.3, xLofi: 0.15, fMinutes: 3.5 });
g('rnb', 'Contemporary R&B', 'hiphop', { tempo: 80, sw16: 0.56, sRim: 0.2, sClap: 0.6, hRoll: 0.3, hDens: 0.9, pShaker: 0.2, h7: 0.9, h9: 0.5, hChords: 4, hLoop: 4, cPad: 0.6, xRev: 0.4, xLofi: 0.05, xPump: 0.12,
  mDens: 0.45, mOrn: 0.4, mPres: 0.7, fThemes: 2.5, fMinutes: 3.5 });
g('grime', 'Grime', 'hiphop', { tempo: 140, sw16: 0.5, human: 0.1, lag: 0, sAnt: 0.3, hDens: 0.5, sClap: 0.6, scale: 'phrygian', hPerBar: 0.5, hLoop: 4, hChords: 2, hDrone: 0.5, h7: 0.15, h9: 0,
  mRep: 0.5, mDens: 0.4, xLofi: 0.2, xRev: 0.12, cPres: 0.45, cPad: 0.2, cLen: 0.25, cAnt: 0.5, bLen: 0.5, fArch: 'song|track', fRiddim: 0.5 });

// =====================================================================================================
// Four on the floor with the clap or snare on beats 2 and 4 of every bar (the two backbeats used to be drawn separately,
// so most songs had one of them missing). A four-bar loop holds four chords, one a bar; disco and deep house change every
// two bars over eight, acid and tech house mostly sit on one chord. The bass plays between the kicks unless a style says
// otherwise. Lengths are those of radio edits (club mixes run past the four minutes the length gene allows), and the
// styles whose sources describe long blocks use 16-bar sections, which leaves one or two breakdowns in a track.
// Checked style by style against written sources: docs/genome/house.md.
fam('house', 'House / disco', 320, {
  tempo: 122, human: 0.1,
  kFour: 1, kThree: 0, kAnt: 0.05, kOff8: 0, sBack: 1, sClap: 0.9, hOff: 0.8, hOpen: 0.7, sGhost: 0.05, pShaker: 0.4, dFill: 0.25, dCrash: 0.5, dTom: 0.2,
  bDown: 0.7, bOff8: 0.5, b8: 0.15, bOct: 0.5, bAnt: 0.3, bKick: 0.1, bLen: 0.4, bReg: 0.35,
  scale: 'dorian', hPerBar: 1, hLoop: 4, hChords: 3, h7: 0.8, h9: 0.4, mStep: 0.4, mFifth: 0.3, hDom: 0.2,
  cDown: 0.5, cAnt: 0.7, cOff8: 0.3, c8: 0.1, cLen: 0.3, cPad: 0.4, cVoice: 0.5,
  mPres: 0.5, mDens: 0.3, mMotif: 0.9, mRest: 0.5, mSync: 0.6, xPump: 0.5, xRev: 0.3, xDelay: 0.2,
  fArch: 'track', fBreak: 0.7, fLayer: 0.9, fContrast: 0.6, fMinutes: 3.5, fThemes: 2
});
g('disco', 'Disco', 'house', { tempo: 118, human: 0.25, sClap: 0.4, hOff: 0, hOpen: 0.85, hDens: 1, pConga: 0.4, bOct: 0.9, b8: 0.7, b16: 0.25, bOff8: 0.6, scale: 'minor', hPerBar: 0.5, hLoop: 8, h7: 0.7, hSus: 0.15, hChords: 4, c16: 0.5, cPad: 0.7, pTamb: 0.5,
  mPres: 0.8, mDens: 0.45, fArch: 'song', xPump: 0.1, fThemes: 2, fRiddim: 0.9 });
g('italo', 'Italo disco', 'house', { tempo: 120, scale: 'minor', b8: 0.9, bOct: 1, bFifth: 0.15, bOff8: 0.2, h7: 0.2, hChords: 4, mStep: 0.6, mThird: 0.4, sClap: 0.7, mPres: 0.8, mArp: 0.4, mDens: 0.5, cArp: 0.7, c16: 0.5, fArch: 'song', xPump: 0.15, xRev: 0.4, xDelay: 0.3,
  dFill: 0.45, dTom: 0.7, fMinutes: 3.8 });
g('chicago', 'Chicago house', 'house', { sw16: 0.53, kAnt: 0.15, sClap: 0.8, sAnt: 0.25, hDens: 0.9, hOff: 0.3, hOpen: 0.85, pConga: 0.25, b8: 0.3, b16: 0.3, hTonic: 0.85, h7: 0.55, cPres: 0.5, cDown: 0.8, cFour: 0.35, cOff8: 0.1, c16: 0.3, cAnt: 0.8,
  xLofi: 0.15, xPump: 0.15, fRiddim: 0.8 });
g('deephouse', 'Deep house', 'house', { tempo: 120, sw16: 0.57, lag: -0.2, hPerBar: 0.5, hLoop: 8, hChords: 2.6, h7: 1, h9: 0.7, cLen: 0.6, xRev: 0.45, xDelay: 0.3,
  hOpen: 0.85, pShaker: 0.6, mPres: 0.35, fPhrase: 16, fThemes: 1.4 });
g('acidhouse', 'Acid house', 'house', { tempo: 124, sAnt: 0.3, sRim: 0.5, hDens: 0.9, hOff: 0.2, hOpen: 0.85, pConga: 0.25, pHand: 0.35, b8: 0.3, b16: 0.7, bOct: 0.4, bLen: 0.5, bChrom: 0.3, bOff8: 0.2, cPres: 0.2, cPad: 0.15, mPres: 0.2,
  hPerBar: 0.5, hChords: 1, hDrone: 0.9, sClap: 1, scale: 'minor', xDrive: 0.3, xLofi: 0.15, xPump: 0.2, fThemes: 1.4, fRiddim: 0.9, vBass: 0.9 });
g('techhouse', 'Tech house', 'house', { tempo: 126, sw16: 0.57, sGhost: 0.25, hDens: 0.75, pShaker: 0.7, pHand: 0.3, b16: 0.5, bOff8: 0.6, bOct: 0.25, scale: 'minor', hPerBar: 0.5, hChords: 1.5, hDrone: 0.65, cPres: 0.4, cAnt: 0.6, cLen: 0.15,
  mPres: 0.32, mRep: 0.5, mRange: 0.15, xDrive: 0.2, fPhrase: 16, fThemes: 1.4 });
g('frenchfilter', 'French filter house', 'house', { tempo: 124, sw16: 0.57, lag: -0.25, sClap: 0.8, pShaker: 0.6, xPump: 0.9, h7: 0.9, c16: 0.4, cAnt: 0.6,
  xLofi: 0.25, xDrive: 0.25, b8: 0.3, bOct: 0.6, mPres: 0.3, scale: 'minor', fPhrase: 16, fThemes: 1 });
g('ukgarage', 'UK garage / 2-step', 'house', { tempo: 132, sw16: 0.62, kFour: 0, kAnt: 0.1, kOff8: 0.45, sGhost: 0.45, sClap: 0.5, sRim: 0.3, hDens: 0.8, hOff: 0.5, hOpen: 0.6, pShaker: 0.6,
  bAnt: 0.7, bLen: 0.5, b16: 0.35, bOff8: 0.3, bKick: 0.3, bRest1: 0.3, cAnt: 0.8, mPres: 0.65, mDens: 0.4, mSync: 0.75, mRep: 0.35, mLong: 0.15, xPump: 0.2, fPhrase: 16 });
g('amapiano', 'Amapiano', 'house', { tempo: 113, kFour: 0.9, kAnt: 0.15, pShaker: 0.9, hDens: 0.5, hOff: 0.7, bAnt: 0.8, b8: 0.1, b16: 0.4, bOct: 0.5, bOff8: 0.1, scale: 'minor', h7: 0.9, h9: 0.6, cLen: 0.7, pHand: 0.4, sClap: 0.3, sBack: 0.3, sRim: 0.6, sGhost: 0.3, timeline: 'tresillo', sEuc: 0.5,
  mPres: 0.5, xRev: 0.35, fLayer: 1, fPhrase: 16, xPump: 0.15, hChords: 4 });
g('gqom', 'Gqom', 'house', { xDrive: 0.35, tempo: 126, kFour: 0.2, kEuc: 0.9, timeline: 'tresillo', kAnt: 0.3, sBack: 0.2, sAnt: 0.3, sClap: 0.4, hDens: 0.4, hOff: 0.2, dFill: 0.45, dTom: 0.8, scale: 'phrygian',
  hDrone: 0.9, hChords: 1, h7: 0.1, h9: 0, hPower: 0.8, cPres: 0.2, cPad: 0.6, bKick: 1, bDown: 0.5, b8: 0, bOff8: 0, bOct: 0.1, bFifth: 0.1, bAnt: 0.1, bChord: 0, bWalk: 0, bChrom: 0, mPres: 0.35, mRep: 0.5, mRange: 0.25,
  pHand: 0.5, xRev: 0.4, xPump: 0.2, fBreak: 0.3, fRiddim: 0.5 });

// =====================================================================================================
// Straight four-on-the-floor, counted with the clap or snare on beats 2 and 4 at the kick's tempo, so no style needed
// converting. The backbeat is on in every theme unless a style says otherwise (minimal, dub techno and hard techno
// leave it out of some). A four-bar loop at a quarter of a chord per bar holds one chord, which minimal, electro, EBM,
// hard techno and psytrance want; Detroit changes once a bar, dub techno and gabber every two bars, and trance holds
// four chords over eight bars. The family's length is the top of the gene; Detroit, electro, EBM and gabber are set
// a little shorter, and trance and hard techno keep the old length.
// Checked style by style against written sources: docs/genome/techno.md.
fam('techno', 'Techno / trance', 200, {
  tempo: 130, human: 0.05, dyn: 0.4,
  kFour: 1, kThree: 0, kAnt: 0, kOff8: 0, sBack: 1, sClap: 0.6, hDens: 1, hOff: 0.6, hOpen: 0.5, hAcc: 0.7, sGhost: 0, pShaker: 0.3, dFill: 0.15, dTom: 0.2, dCrash: 0.3, dVar: 0.15,
  bDown: 0.5, bOff8: 0.6, b8: 0.1, b16: 0.3, bKick: 0.1, bOct: 0.2, bLen: 0.3, bReg: 0.3, bFifth: 0.1, bAnt: 0.1,
  scale: 'minor', hPerBar: 0.25, hLoop: 4, hChords: 2, hDrone: 0.4, h7: 0.5, mStep: 0.5, mFifth: 0.1, mPlagal: 0.1, hDom: 0, hTonic: 0.9,
  cDown: 0.3, cAnt: 0.7, c8: 0.1, c16: 0.2, cLen: 0.2, cPad: 0.5, cArp: 0.3,
  mPres: 0.3, mDens: 0.3, mMotif: 0.95, mRest: 0.3, mArp: 0.3, mRep: 0.4, xPump: 0.3, xRev: 0.35, xDelay: 0.35, xDrive: 0.2,
  fArch: 'track', fBreak: 0.6, fLayer: 1, fContrast: 0.5, fMinutes: 4, fThemes: 1.5
});
g('detroit', 'Detroit techno', 'techno', { tempo: 126, sw16: 0.55, hOpen: 0.7, pHand: 0.35, b16: 0.45, cPad: 0.7, h7: 0.7, h9: 0.2, hChords: 3, hPerBar: 1,
  mPres: 0.45, xDrive: 0.4, xLofi: 0.15, fRiddim: 0.5, fFade: 0.7, fMinutes: 3.5 });
g('minimal', 'Minimal techno', 'techno', { tempo: 126, sw16: 0.55, human: 0.1, hDens: 0.8, sBack: 0.3, sClap: 0.3, sRim: 0.35, sGhost: 0.2, cPres: 0.55, cPad: 0.15, mPres: 0.15, bDown: 0.4, b16: 0.2, bOff8: 0.3, hDrone: 0.8, pHand: 0.3,
  fThemes: 1, dVar: 0.3, cLen: 0.1, fPhrase: 16, fBreak: 0.45, fRiddim: 0.8 });
g('dubtechno', 'Dub techno', 'techno', { tempo: 122, cAnt: 0.5, cLen: 0.35, cArp: 0.05, xDelay: 0.9, xRev: 0.7, h7: 0.9, hPerBar: 0.5, hDrone: 0.5, mFifth: 0.8, mStep: 0.15, mThird: 0.1,
  bLen: 0.8, bOff8: 0.2, bDown: 0.8, b16: 0, bWalk: 0, bChrom: 0, bOct: 0.1, hDens: 0.6, hOpen: 0.5, sBack: 0.5, pHand: 0.3, xLofi: 0.3, mPres: 0.05, sClap: 0.2, sRim: 0.4, xBright: 0.35,
  fPhrase: 16, fBreak: 0.3, fRiddim: 0.5, fThemes: 1.2, fContrast: 0.3 });
g('hardtechno', 'Hard techno', 'techno', { tempo: 150, xDrive: 0.85, xPump: 0.5, hOpen: 0.8, bOff8: 0.9, b16: 0.5, bKick: 0, hDrone: 0.9,
  cPres: 0.25, mPres: 0.35, mRange: 0.3, scale: 'phrygian', sBack: 0.65, sClap: 0.9, fMinutes: 2.8 });
g('trance', 'Trance', 'techno', { tempo: 138, bOff8: 1, b16: 0, b8: 0, bKick: 0, bWalk: 0, bChord: 0.05, bDown: 0, bLen: 0.35, hPerBar: 0.5, hLoop: 8, hChords: 4, hDrone: 0, h7: 0.2, mThird: 0.45, mPlagal: 0.45, hContrast: 0.2,
  cArp: 0.9, c16: 0.8, cLen: 0.3, cDown: 0.6, cPad: 0.9, mPres: 0.7, mArp: 0.5, mDens: 0.6, mLong: 0.3,
  fBreak: 1, fContrast: 0.9, xPump: 0.7, xRev: 0.65, xDelay: 0.5, hOff: 0.9, hOpen: 0.9, sClap: 0.9, dFill: 0.4, dCrash: 0.7, fPhrase: 16, fFade: 0.05, fMinutes: 2.8 });
g('psytrance', 'Psytrance', 'techno', { tempo: 145, b16: 0.95, b8: 0, bDown: 0, bOff8: 1, bLen: 0.15, bOct: 0.05, bChord: 0.03, bFifth: 0.05, hDrone: 0.9, scale: 'hijaz', mPenta: 0,
  mDens: 0.7, mArp: 0.4, mRep: 0.55, mRange: 0.3, mPres: 0.6, cPres: 0.15, cArp: 0.9, c16: 0.7, xDelay: 0.5, xPump: 0.1, sBack: 0.9, sClap: 0.4, hOff: 0.5, hOpen: 0.9, dCrash: 0.6,
  fPhrase: 16, fBreak: 0.85, fThemes: 2 });
g('electro', 'Electro', 'techno', { tempo: 128, kFour: 0, kAnt: 0.35, kOff8: 0.2, kThree: 0.2, sClap: 0.65, hDens: 0.9, hOpen: 0.3, pEuc: 0.3, dTom: 0.5, b16: 0.4, bOct: 0.3, bOff8: 0.2, bKick: 0.7, cPres: 0.5, cArp: 0.5, c16: 0.45,
  mPres: 0.5, xPump: 0.1, xDrive: 0.3, hDrone: 0.2, hChords: 2.5, hOff: 0.1, fRiddim: 0.6, fMinutes: 3.6 });
g('ebm', 'EBM / industrial', 'techno', { tempo: 125, kAnt: 0.15, b16: 0.8, bOct: 0.5, bLen: 0.2, bOff8: 0.3, bWalk: 0.3, bChord: 0.25, xDrive: 0.6, hDrone: 0.6, scale: 'phrygian', cPres: 0.3, cPad: 0.2, hDens: 0.66, hOff: 0.2, sClap: 0.2, pHand: 0.25,
  mPres: 0.6, mRep: 0.7, mRange: 0.2, mReg: 0.3, mRest: 0.5, mArp: 0, fArch: 'track|song', fBreak: 0.4, fMinutes: 3.8 });
g('gabber', 'Gabber / hardcore', 'techno', { tempo: 175, xDrive: 1, xLofi: 0.15, hDens: 0.62, hOff: 0.8, hOpen: 0.8, sBack: 0.7, pShaker: 0, bKick: 1, bDown: 1, bOff8: 0, b16: 0, bLen: 0.8, bPedal: 0.4,
  mPres: 0.6, mDens: 0.7, mRep: 0.5, mLong: 0.1, scale: 'phrygian', hChords: 2.5, hPerBar: 0.5, hDrone: 0.5, hPower: 0.4, cPres: 0.2, dFill: 0.3, fPhrase: 16, fBreak: 0.35, fMinutes: 3.2 });

// =====================================================================================================
// Counted with the snare on beats 2 and 4 at the drum tempo (174 for drum and bass, not the 87 its bass and chords move
// at). Dubstep is the exception and stays at 140 with its one snare on beat 3, because its shuffled hats and shakers
// are the sixteenths of that bar and would fall between the steps at 70. A four-bar loop holds two chords, one every
// two bars; jungle and big beat sit on one, drum and bass changes every four bars over eight, liquid holds four over
// eight, and trip-hop and IDM change once a bar. The family's length is the top of the gene (most records run five to
// seven minutes); drum and bass, big beat and footwork are set a little shorter, and UK funky keeps its old length.
// Checked style by style against written sources: docs/genome/breaks.md.
fam('breaks', 'Breaks / bass', 165, {
  tempo: 165, sw16: 0.54, human: 0.2,
  kThree: 0.1, kAnt: 0.6, kOff8: 0.35, sAnt: 0.5, sGhost: 0.5, hDens: 0.85, hOpen: 0.2, hRide: 0.2, hAcc: 0.7, dFill: 0.5, dVar: 0.5, dCrash: 0.5,
  bDown: 0.9, bAnt: 0.5, b8: 0.1, bKick: 0.4, bLen: 0.85, bReg: 0.15, bOct: 0.2, bFifth: 0.15,
  scale: 'minor', hPerBar: 0.5, hLoop: 4, hChords: 2.5, h7: 0.6, h9: 0.3, mStep: 0.5, mThird: 0.3, mFifth: 0.1, hDom: 0.1,
  cDown: 0.6, cAnt: 0.3, c8: 0, cLen: 0.8, cPad: 0.7, cVoice: 0.6,
  mPres: 0.4, mDens: 0.3, mRest: 0.6, mMotif: 0.85, mLong: 0.4, xRev: 0.4, xDelay: 0.3, xDrive: 0.25,
  fArch: 'track', fBreak: 0.7, fLayer: 0.7, fContrast: 0.8, fThemes: 2, fMinutes: 4
});
g('jungle', 'Jungle', 'breaks', { sAnt: 0.35, kAnt: 0.2, kOff8: 0.5, pShaker: 0.3, dVar: 0.7, bLen: 0.9, bAnt: 0.6, bRest1: 0.2, hPerBar: 0.25, cLen: 0.35, xLofi: 0.25,
  fPhrase: 16 });
g('dnb', 'Drum & bass', 'breaks', { tempo: 174, sAnt: 0.1, kAnt: 0.1, kOff8: 0.5, hDens: 1, xDrive: 0.4, sGhost: 0.4, hPerBar: 0.25, hLoop: 8, hDrone: 0.4,
  fPhrase: 16, fMinutes: 3.6 });
g('liquid', 'Liquid drum & bass', 'breaks', { tempo: 172, sAnt: 0.1, kAnt: 0.1, kOff8: 0.45, hDens: 0.7, hRide: 0.35, pShaker: 0.6, h7: 1, h9: 0.7, cDown: 0.9, cPad: 0.8,
  mPres: 0.6, hLoop: 8, hChords: 4, xRev: 0.55, xDrive: 0.1, fPhrase: 16 });
g('dubstep', 'Dubstep', 'breaks', { tempo: 140, sw16: 0.55, sHalf: 0.85, kThree: 0, kAnt: 0.25, kOff8: 0.2, sAnt: 0.15, sGhost: 0.25, hDens: 0.72, hRoll: 0.2, hRide: 0, pShaker: 0.3, pHand: 0.35,
  bLen: 1, bDown: 1, b8: 0, bAnt: 0.2, bReg: 0.1, hChords: 2, hDrone: 0.5, scale: 'phrygian',
  cPres: 0.2, cOff8: 0.2, cPad: 0.5, mPres: 0.3, mArp: 0.2, xRev: 0.45, xPump: 0.15, fContrast: 1, fBreak: 0.9, fPhrase: 16, sClap: 0.7, vBass: 0.95 });
g('bigbeat', 'Big beat', 'breaks', { tempo: 125, sAnt: 0.3, sGhost: 0.4, kAnt: 0.5, hDens: 0.75, dCrash: 0.8, xDrive: 0.7, xLofi: 0.2, b8: 0.5, b16: 0.3, bLen: 0.5, c8: 0.4, cAnt: 0.5, cLen: 0.4, cPad: 0.1,
  hPower: 0.5, h7: 0.3, h9: 0.1, scale: 'blues', hPerBar: 0.25, hChords: 2, fArch: 'track|song', fMinutes: 3.8 });
g('footwork', 'Footwork / juke', 'breaks', { tempo: 160, sw16: 0.5, kAnt: 0.35, kOff8: 0.25, kEuc: 0.85, timeline: 'tresillo', kThree: 0.3, sBack: 0.3, sClap: 0.6, hDens: 0.7, hRoll: 0.5, hRide: 0, bKick: 0.9, bLen: 0.6, cPres: 0.4, cAnt: 0.7, cLen: 0.2, cPad: 0.2, h7: 0.7,
  mPres: 0.55, mSync: 0.5, mRep: 0.7, mDens: 0.5, dVar: 0.8, hDrone: 0.4, xLofi: 0.3, xRev: 0.25, fRiddim: 0.4, fMinutes: 3.3 });
g('ukfunky', 'UK funky', 'breaks', { tempo: 130, sw16: 0.5, kFour: 0.9, kEuc: 0.2, timeline: 'dembow*2|euclid', eucK: 5, eucN: 16, eucRot: 4, kAnt: 0.2, sEuc: 0.9, sBack: 0.2, sRim: 0.5, sClap: 0.4, sAnt: 0.2,
  pHand: 0.7, pConga: 0.5, pShaker: 0.5, hDens: 0.7, hRide: 0, bEuc: 0.7, bAnt: 0.5, bLen: 0.5, hDrone: 0.35, cAnt: 0.7, cLen: 0.3, cPad: 0.3,
  mPres: 0.55, xDrive: 0.1, fMinutes: 2.6 });
g('triphop', 'Trip-hop', 'breaks', { tempo: 82, sw16: 0.55, lag: 0.5, human: 0.4, kThree: 0.6, kAnt: 0.4, sAnt: 0.15, sGhost: 0.3, sRim: 0.3, hDens: 0.66, pShaker: 0.3, bLen: 0.8, bReg: 0.25, bPedal: 0.3,
  hPerBar: 1, hChords: 3.5, mStep: 0.65, hBorrow: 0.3, hDrone: 0.3, h7: 0.7, cPres: 0.5, mPres: 0.65, mDens: 0.4, mLong: 0.6, xDrive: 0.35, xLofi: 0.5, xRev: 0.5,
  fArch: 'song', fThemes: 1.5, dVar: 0.25, dFill: 0.2 });
g('idm', 'IDM', 'breaks', { tempo: 135, dVar: 1, sAnt: 0.4, kAnt: 0.5, sGhost: 0.75, sClap: 0.25, hRoll: 0.7, hDens: 0.9, hOpen: 0.4, kOff8: 0.5, pHand: 0.4, dFill: 0.7, meter: '4/4*5|7/8',
  cArp: 0.7, cLen: 0.4, c16: 0.4, mPres: 0.65, mDens: 0.5, mStepw: 0.3, scale: 'mixo', hPerBar: 1, h7: 0.7, h9: 0.6, hPower: 0.25, hSus: 0.25, hBorrow: 0.3, hDrone: 0.3,
  mThird: 0.6, hChords: 4, xDelay: 0.4, xRev: 0.5, xLofi: 0.3, fThemes: 3, fArch: 'through|track', fBreak: 0.35, fRiddim: 0.5, human: 0.05 });

// =====================================================================================================
// The whole family is counted the slow way, the way a dancer feels it: the chop falls on the "and" of every beat and
// the one drop (bass drum and cross-stick together) on beats 2 and 4. Reggae charts are often written at twice that
// count, chop on 2 and 4 and the drop on 3; writing one style each way would put half of them at half speed, and a
// blend with any other family would not line up. Tempos are therefore the slow figures (74 here is 148 in a chart).
fam('jamaican', 'Jamaican', 130, {
  tempo: 74, sw16: 0.6, lag: 0.2, human: 0.4,
  kDown: 0, kThree: 0, kBack: 1, kAnt: 0.05, kOff8: 0, sBack: 1, sRim: 0.7, sGhost: 0.2, hDens: 0.9, hOpen: 0.15, hAcc: 0.7, dFill: 0.6, dTom: 0.6, dCrash: 0.3, pShaker: 0.3, pTamb: 0.2,
  bDown: 0.7, bRest1: 0.35, b8: 0.5, b16: 0.2, bAnt: 0.4, bKick: 0.2, bFifth: 0.5, bChord: 0.5, bOct: 0.2, bWalk: 0.2, bLen: 0.7, bReg: 0.15,
  scale: 'minor', hPerBar: 1, hLoop: 2, hChords: 2, mStep: 0.7, mPlagal: 0.4, mFifth: 0.2, h7: 0.15, hDom: 0.2, hContrast: 0.25,
  cDown: 0, cBack: 0, cOff8: 1, c8: 0, cAnt: 0.05, cLen: 0.15, cStrum: 0.3, cPad: 0.25, cVoice: 0.2, cReg: 0.6,
  mPres: 0.6, mDens: 0.5, mPenta: 0.6, mRest: 0.6, mSync: 0.5, mMotif: 0.7, xRev: 0.35, xDelay: 0.3, vBass: 0.95,
  fArch: 'song', fThemes: 2, fBreak: 0.3, fContrast: 0.25, fRiddim: 1, fMinutes: 3
});
g('ska', 'Ska', 'jamaican', { tempo: 123, sw16: 0.5, sw8: 0.56, lag: 0, kDown: 0.1, sRim: 0.8, hDens: 0.66, hOpen: 0.35, hOff: 0.4, bFour: 0.9, bWalk: 0.8, bRest1: 0, b8: 0.1, b16: 0,
  scale: 'major', hLoop: 4, hChords: 3, mFifth: 0.5, mPlagal: 0.6, hDom: 0.6, hBlues: 0.3, h7: 0.2, hTonic: 1, mStep: 0.3, mThird: 0.05, hContrast: 0.5, mPres: 0.85, mBlue: 0.2, xDelay: 0.1,
  fArch: 'jam|song', fMinutes: 2.7, fRiddim: 0, fBreak: 0.15 });
g('rocksteady', 'Rocksteady', 'jamaican', { tempo: 92, hDens: 0.66, sRim: 0.85, b16: 0.15, bChord: 0.6, bRest1: 0.15,
  scale: 'major', hChords: 3, hLoop: 4, mStep: 0.3, mPlagal: 0.6, mFifth: 0.5, hDom: 0.6, hTonic: 1, mThird: 0.05, hContrast: 0.5, mPres: 0.85, xDelay: 0.1, fBreak: 0.1, fMinutes: 2.5, fRiddim: 0 });
g('roots', 'Roots reggae (one-drop)', 'jamaican', { pHand: 0.35, dCrash: 0.1, fMinutes: 3.2 });
g('steppers', 'Steppers', 'jamaican', { tempo: 68, sw16: 0.52, lag: 0, kDown: 1, k8: 1, sRim: 0.5, sAnt: 0.15, hDens: 1, pShaker: 0.5, pHand: 0.2, bKick: 0.35,
  fArch: 'song*2|track', fBreak: 0.5, fMinutes: 3.4 });
g('dub', 'Dub', 'jamaican', { tempo: 70, kDown: 0.35, sRim: 0.6, xDelay: 1, xRev: 0.8, xDrive: 0.3, xLofi: 0.3, mPres: 0.5, cPres: 0.5, fBreak: 1, fLayer: 0.6, fArch: 'track', fFade: 0.6,
  vBass: 1, bLen: 0.85, pHand: 0.2, dVar: 0.3 });
g('dancehall', 'Dancehall', 'jamaican', { tempo: 96, sw16: 0.56, lag: 0, human: 0.2, kDown: 1, kBack: 0, kThree: 1, kFour: 0.85, sBack: 0, sEuc: 1, timeline: 'dembow', sClap: 0.5, sRim: 0.3, hDens: 0.66,
  cOff8: 0.5, cAnt: 0.5, cPres: 0.5, bKick: 0.8, bRest1: 0, bLen: 0.5, bWalk: 0.05, bChord: 0.3, b16: 0.1,
  mRep: 0.7, mRange: 0.3, xDelay: 0.2, xRev: 0.15, hContrast: 0.2, dFill: 0.25, dTom: 0.2, fThemes: 1, fBreak: 0.5, fMinutes: 3.5 });

// =====================================================================================================
// Counted with the dancer's step as the quarter note, so the conga slap and the bass's last tumbao note fall on beats 2
// and 4, where the engine writes them. Salsa and mambo tempos are therefore the dancer's count (salsa 190), not the
// half-note count of cut time (95). In this count the son, rumba and bossa claves span two bars, as js/theory.js now
// holds them (32 steps). Checked style by style against written sources: docs/genome/latin.md.
fam('latin', 'Latin / Caribbean', 20, {
  tempo: 96, human: 0.35,
  kDown: 0.1, kThree: 0, kAnt: 0.1, kEuc: 0.3, sBack: 0, sEuc: 0.2, sRim: 0.8, hDens: 0, hRide: 0.3, pEuc: 1, timeline: 'son32', pConga: 1, pBell: 0.7, pShaker: 0.5, pHand: 0.4,
  dFill: 0.5, dTom: 0.7, dCrash: 0.3, dPres: 0.6,
  bDown: 0.25, bEuc: 0.9, bAnt: 0.3, bRest1: 0.6, bFifth: 0.7, bOct: 0.2, bLen: 0.7, bKick: 0, b8: 0.1, bReg: 0.3,
  scale: 'minor', hPerBar: 1, hLoop: 4, hChords: 3, mFifth: 0.6, mPlagal: 0.6, mStep: 0.3, h7: 0.5, hDom: 0.8,
  cDown: 0.3, cEuc: 0.9, cAnt: 0.8, c8: 0.6, cArp: 0.6, cLen: 0.3, cVoice: 0.5, cReg: 0.65, cPad: 0.1,
  mPres: 0.7, mDens: 0.5, mSync: 0.8, mRest: 0.5, mMotif: 0.7, xRev: 0.25, vPerc: 0.85, vDrums: 0.5,
  fArch: 'song|jam', fThemes: 2, fBreak: 0.3
});
g('salsa', 'Salsa', 'latin', { tempo: 190, timeline: 'son23', kEuc: 0.1, h9: 0.25, mDens: 0.41, xRev: 0.12, fPhrase: 16 });
g('mambo', 'Mambo', 'latin', { tempo: 196, bRest1: 0.9, c8: 0.3, mMotif: 0.9, mRep: 0.3, mLong: 0.15, mDens: 0.38, hDom: 0.9, h7: 0.7, h9: 0.3, scale: 'major', timeline: 'son23',
  fPhrase: 16, fMinutes: 2.9 });
g('chacha', 'Cha-cha-chá', 'latin', { tempo: 120, pBell: 1, pEuc: 0.1, sEuc: 0, pShaker: 0.55, pConga: 0.8, bDown: 0.9, bEuc: 0.3, bRest1: 0, hLoop: 2, h7: 0.3, cDown: 0.9, cOff8: 0.75, cAnt: 0.4,
  cArp: 0.3, cEuc: 0.4, c8: 0.25, mSync: 0.5, timeline: 'son23', scale: 'major', kEuc: 0, fThemes: 3, fFade: 0.1 });
g('bolero', 'Bolero', 'latin', { tempo: 100, dPres: 0.3, pEuc: 0.2, pShaker: 0.6, pConga: 0.5, pBell: 0, sRim: 0.5, sBack: 0.6, sEuc: 0, kEuc: 0, kDown: 0.5, kThree: 0.5, bDown: 1, bRest1: 0, bEuc: 0.2, b8: 0.3, bLen: 0.8,
  cArp: 0.9, c8: 0.9, cEuc: 0, cAnt: 0.2, cLen: 0.7, cPad: 0.22, hChords: 4, h7: 0.4, h9: 0.25, hSecDom: 0.4, mPres: 0.9, mLong: 0.5, mDens: 0.4, mSync: 0.4, mOrn: 0.25, fArch: 'song*2|aaba', fMinutes: 3, xRev: 0.4 });
g('cumbia', 'Cumbia', 'latin', { tempo: 92, kDown: 1, kFour: 1, kEuc: 0, pShaker: 1, sRim: 0.3, sEuc: 0, pConga: 0.6, pHand: 0.3, timeline: 'tresillo', pEuc: 0.3, pBell: 0.3,
  bDown: 1, bFour: 0.8, bFifth: 1, bRest1: 0, bEuc: 0.5, bAnt: 0.5, cOff8: 0.9, cDown: 0, cEuc: 0, cAnt: 0.1, c8: 0, cArp: 0, cLen: 0.2, scale: 'major', h7: 0.2, hChords: 2, hPerBar: 0.5, dPres: 0.8, fMinutes: 3.4 });
g('merengue', 'Merengue', 'latin', { tempo: 150, kDown: 1, kFour: 1, kEuc: 0, sBack: 0.2, sEuc: 0, pShaker: 1, pConga: 0.7, pHand: 0.6, pEuc: 0, pBell: 0.2,
  bDown: 1, bFour: 0.85, bFifth: 0.9, bEuc: 0, bRest1: 0, bAnt: 0.1, c16: 0.8, cArp: 0.8, cLen: 0.2, cEuc: 0.2, mDens: 0.8, mArp: 0.7, mMotif: 0.85, scale: 'major', hPerBar: 0.5, hChords: 2, hDom: 1, hBorrow: 0, mFifth: 0.8, dPres: 0.8,
  fArch: 'song' });
g('bachata', 'Bachata', 'latin', { tempo: 128, dPres: 0.05, pHand: 0.9, pShaker: 0.8, pEuc: 0, pConga: 0.2, pBell: 0, kDown: 0.95, kThree: 0.95, kEuc: 0, sRim: 0.2, sEuc: 0, bDown: 1, bKick: 0.9, bEuc: 0.5, bRest1: 0, bFifth: 0.7,
  cArp: 0.5, c8: 1, cEuc: 0, cAnt: 0.2, cLen: 0.3, mDens: 0.6, mOrn: 0.5, mReg: 0.7, mSync: 0.5, mArp: 0.4, hChords: 4, mFifth: 0.6, mPlagal: 0.5, fArch: 'song', fMinutes: 3.8 });
g('reggaeton', 'Reggaeton', 'latin', { tempo: 94, human: 0.05, kDown: 1, kFour: 1, kEuc: 0, sEuc: 1, timeline: 'dembow', sClap: 0.2, sRim: 0.2, hDens: 0.4, hRide: 0, bKick: 0.7, bDown: 1, bEuc: 0.3, bRest1: 0, bLen: 0.7, hChords: 4, hDom: 0.3, mThird: 0.4, cAnt: 0.5, cArp: 0.4, cEuc: 0.3, c8: 0.2, mRep: 0.4, mPres: 0.6,
  pEuc: 0.4, pConga: 0.1, pShaker: 0.6, pBell: 0, pHand: 0, xRev: 0.3, fArch: 'song*3|track', fMinutes: 3.3, dPres: 1, vDrums: 0.8, dTom: 0.2, dFill: 0.3 });
g('bossa', 'Bossa nova', 'latin', { tempo: 127, human: 0.4, kDown: 1, kThree: 1, kAnt: 0.28, kEuc: 0, sRim: 1, sEuc: 1, timeline: 'bossa', hDens: 0.72, hRide: 0, hAcc: 0.3, pShaker: 0.6, pConga: 0, pBell: 0, pEuc: 0, pHand: 0,
  bDown: 1, bKick: 1, bFifth: 1, bEuc: 0, bRest1: 0, bAnt: 0.2, bLen: 0.7, cEuc: 0.6, cAnt: 0.7, cDown: 0.6, c8: 0, cArp: 0.1, cLen: 0.45, cVoice: 0.6, cPad: 0.16,
  h7: 1, h9: 0.8, mFifth: 0.9, hSecDom: 0.4, hBorrow: 0.25, scale: 'major', hLoop: 8, hChords: 6, mDens: 0.35, mLong: 0.5, mSync: 0.7, xRev: 0.3, dFill: 0.15, vDrums: 0.5, dPres: 0.9, fArch: 'song|aaba', fMinutes: 2.6 });
g('samba', 'Samba', 'latin', { tempo: 110, kDown: 1, kThree: 1, kFour: 1, kAnt: 0.1, kEuc: 0, pEuc: 1, timeline: 'samba*2|euclid', eucK: 7, eucN: 16, eucRot: 10, pShaker: 1, pHand: 0.6, pBell: 0.5, pConga: 0, sGhost: 0.7, sRim: 0, sEuc: 0, hRide: 0,
  bKick: 1, bDown: 1, bFifth: 1, bAnt: 0.4, bEuc: 0, bRest1: 0, bLen: 0.4, c16: 0.8, cAnt: 0.7, cEuc: 0.3, cArp: 0.2, cLen: 0.25,
  scale: 'major', h7: 0.4, mFifth: 0.8, hSecDom: 0.4, hPerBar: 2, hChords: 5, hLoop: 8, mDens: 0.6, vPerc: 1, dPres: 0.8, fArch: 'song' });
g('baiao', 'Baião / forró', 'latin', { tempo: 96, kDown: 1, kEuc: 1, timeline: 'tresillo', pShaker: 0.9, pEuc: 0, pConga: 0, pBell: 0, pHand: 0.3, sRim: 0.9, sAnt: 0.4, sEuc: 0, hRide: 0, hDens: 1, hOpen: 0.8, hAcc: 0.2,
  bEuc: 0, bKick: 0.9, bDown: 1, bFifth: 0.8, bRest1: 0, scale: 'mixo', hDrone: 0.3, hDom7: 0.4, c8: 0.6, cAnt: 0.6, cEuc: 0.5, cArp: 0.2, mDens: 0.7, mOrn: 0.3, mRep: 0.3, mArp: 0.25, dPres: 0.8, fMinutes: 2.7 });
g('tango', 'Tango', 'latin', { tempo: 124, dPres: 0, pEuc: 0, pConga: 0, pBell: 0, pShaker: 0, pHand: 0, cFour: 1, cLen: 0.2, cAnt: 0.3, cEuc: 0, c8: 0, cArp: 0, cDown: 1,
  bFour: 1, bDown: 1, bEuc: 0.15, bRest1: 0, bLen: 0.3, bWalk: 0.3, bChrom: 0.4, bAnt: 0.2, scale: 'harmonic', mFifth: 0.8, hDom: 1, hSecDom: 0.45, hBorrow: 0.2, hContrast: 0.7, h7: 0.5, hLoop: 8, hChords: 5, mPres: 1, mDens: 0.5, mOrn: 0.4, mLong: 0.4, mStepw: 0.6, mRange: 0.7, mSync: 0.5, cPad: 0.3,
  fArch: 'song', fPhrase: 16, fFade: 0, fMinutes: 2.6, dyn: 0.9, human: 0.4, fContrast: 0.8, fThemes: 2.5 });
g('soca', 'Soca / calypso', 'latin', { tempo: 125, kDown: 1, kFour: 1, kEuc: 0, sBack: 0.2, sEuc: 1, timeline: 'dembow', sRim: 0.1, hDens: 0.66, hOff: 0.6, hRide: 0, pBell: 0.7, pShaker: 0.6, pConga: 0.4, pEuc: 0, bDown: 1, bFour: 0.5, bEuc: 0.6, bAnt: 0.5, bOct: 0.3, bWalk: 0.3, bRest1: 0,
  scale: 'major', h7: 0.25, mPlagal: 0.7, cAnt: 0.7, cOff8: 0.8, c8: 0.3, cArp: 0.15, cEuc: 0.3, mDens: 0.6, mRep: 0.3, vPerc: 0.7, dPres: 1, vDrums: 0.75 });
g('zouk', 'Zouk / kompa', 'latin', { tempo: 108, kDown: 1, kFour: 1, kEuc: 0, sRim: 0.8, sEuc: 0.8, timeline: 'cinquillo', hDens: 0.85, hOpen: 0.3, hRide: 0, pBell: 0.6, pShaker: 0.5, pConga: 0.55, pEuc: 0,
  bDown: 1, bEuc: 0.5, bAnt: 0.4, bWalk: 0.3, bRest1: 0, cArp: 0.6, c16: 0.5, cLen: 0.3, cAnt: 0.5, cEuc: 0.3, scale: 'major', h7: 0.5,
  mDens: 0.5, xRev: 0.35, dPres: 1, vDrums: 0.7, fMinutes: 4 });

// =====================================================================================================
fam('african', 'African', 45, {
  tempo: 112, sw16: 0.53, human: 0.35,
  kThree: 0.3, kAnt: 0.6, kOff8: 0.3, sBack: 0.5, sAnt: 0.6, sGhost: 0.6, sRim: 0.3, hDens: 1, hOpen: 0.3, hAcc: 0.7, pShaker: 1, pEuc: 1, timeline: 'gahu', pConga: 0.7, pHand: 0.4, dFill: 0.4, dVar: 0.4,
  bDown: 0.8, b16: 0.3, b8: 0.3, bAnt: 0.6, bKick: 0.5, bFifth: 0.4, bOct: 0.4, bChord: 0.4, bLen: 0.4,
  scale: 'dorian', hPerBar: 0.5, hLoop: 4, hChords: 2, hDrone: 0.4, h7: 0.7, h9: 0.3, mStep: 0.6, hDom: 0.1,
  cDown: 0.3, c16: 0.5, c8: 0.3, cAnt: 0.7, cArp: 0.5, cLen: 0.2, cVoice: 0.3, cReg: 0.6, cPad: 0.2,
  mPres: 0.8, mDens: 0.45, mMotif: 0.9, mRest: 0.6, mPenta: 0.7, mSync: 0.7, mRep: 0.3,
  xRev: 0.25, vPerc: 0.8,
  fArch: 'jam|track', fLayer: 0.9, fThemes: 2, fBreak: 0.3, fMinutes: 3
});
g('afrobeat', 'Afrobeat', 'african', { sw16: 0.56, sBack: 0.25, timeline: 'euclid', eucK: 4, eucN: 16, eucRot: 2, bPedal: 0.4, hPerBar: 1, hLoop: 2, hDrone: 0.5, mPenta: 0.5,
  fArch: 'jam*3|track', fMinutes: 4 });
g('highlife', 'Highlife', 'african', { tempo: 118, scale: 'major', hChords: 3, hLoop: 2, hPerBar: 2, mFifth: 0.9, mPlagal: 0.8, mStep: 0.2, hBorrow: 0, hDom: 0.9, hTonic: 0.8, hDom7: 0.4, hSecDom: 0.3, hDrone: 0, h7: 0.2, cArp: 0.9, c16: 0.6, c8: 0.8,
  timeline: 'son32h|euclid', eucK: 1, eucN: 4, eucRot: 2, kFour: 0.5, sAnt: 0.3, sGhost: 0.3, mDens: 0.6, mStepw: 0.6, mPenta: 0.3, bDown: 1, bEuc: 0.4, bAnt: 0.5, bFifth: 0.7, b16: 0.1, fArch: 'song|jam', fFade: 0.05 });
g('afrobeats', 'Afrobeats', 'african', { tempo: 104, sw16: 0.5, human: 0.1, kEuc: 0.3, timeline: 'son32h*2|son23h|tresillo', kAnt: 0.2, kThree: 0.6, kOff8: 0, sBack: 0.5, sEuc: 0.7, sRim: 0.7, sClap: 0.6, sAnt: 0.1, sGhost: 0.1, hDens: 0.66, hOff: 0.3,
  pShaker: 0.8, pHand: 0.4, pConga: 0.3, pEuc: 0, bKick: 0.9, bLen: 0.6, bAnt: 0.4, b16: 0, b8: 0.1,
  scale: 'major', hChords: 4, hPerBar: 1, hDrone: 0, h7: 0.6, hSus: 0.25, cArp: 0.4, cAnt: 0.6, c16: 0.2, cLen: 0.4, mDens: 0.4, mOrn: 0.2, cPad: 0.4, xRev: 0.35, fArch: 'song', fLayer: 0.4 });
g('soukous', 'Soukous', 'african', { tempo: 130, sw16: 0.5, kFour: 1, kAnt: 0.1, kOff8: 0, sBack: 0.2, sEuc: 0.9, timeline: 'cinquillo', sRim: 0.2, sAnt: 0.1, sGhost: 0.2, hDens: 0.66, hOpen: 0.2, pShaker: 0.7, pEuc: 0.3, cArp: 1, c16: 0.9, cLen: 0.25, cReg: 0.75, mDens: 0.85, mArp: 0.5, mStepw: 0.6, mReg: 0.8, mRep: 0.2, mRest: 0.2, mPenta: 0.5,
  scale: 'major', hLoop: 2, hChords: 3, hPerBar: 2, mPlagal: 0.8, mFifth: 0.6, mThird: 0.05, mStep: 0.3, hDom: 0.8, hDrone: 0, h7: 0.1, bDown: 1, bEuc: 0.5, bAnt: 0.5, bFifth: 0.7, bChord: 0.5, b16: 0.2, bReg: 0.6, fMinutes: 4 });
g('ethiojazz', 'Ethio-jazz', 'african', { tempo: 108, meter: '4/4*2|12/8', sw8: 0.56, scale: 'tizita', kAnt: 0.4, kOff8: 0.1, sBack: 0.8, sGhost: 0.4, sAnt: 0.2, hRide: 0.6, hDens: 0.66, pConga: 0.6, pEuc: 0.3, pShaker: 0.3,
  bDown: 1, bAnt: 0.5, bChord: 0.5, bLen: 0.5, b16: 0.1, cAnt: 0.6, cLen: 0.5, c16: 0.1, cArp: 0.2, h7: 0.6,
  hDrone: 0.5, mThird: 0.4, mPenta: 1, mOrn: 0.5, mLong: 0.4, xRev: 0.4, fArch: 'jam' });
g('gnawa', 'Gnawa', 'african', { tempo: 100, meter: '12/8*2|4/4', sw16: 0.6, dPres: 0, pShaker: 1, pHand: 0.3, pEuc: 0, pConga: 0, b8: 0.55, b16: 0, bChord: 0.7, bLen: 0.5, bAnt: 0.5, bReg: 0.35, bOct: 0.4, vBass: 1,
  scale: 'minpent', hDrone: 1, hChords: 1, cPres: 0.1, cPad: 0.05, mPres: 0.5, mRest: 0.55, mRep: 0.5, mPenta: 1, mBlue: 0.3, mDens: 0.4, fArch: 'through|jam', fLayer: 0.5, fBreak: 0.7, fMinutes: 3.5, xRev: 0.3 });
g('desertblues', 'Desert blues', 'african', { xDrive: 0.3, tempo: 96, meter: '12/8*2|4/4', sw8: 0.6, sw16: 0.5, scale: 'minpent', hDrone: 0.5, hChords: 2, c8: 0.8, cArp: 0.8, cAnt: 0.5, cLen: 0.4, c16: 0.2, mPenta: 1, mOrn: 0.6, mBlue: 0.5, mDens: 0.55, mRep: 0.3, mMotif: 0.7, bDown: 1, b8: 0.5, b16: 0, bPedal: 0.6, bLen: 0.6,
  kThree: 0.8, kAnt: 0.1, kOff8: 0, sBack: 0.8, sRim: 0.5, sAnt: 0.1, sGhost: 0.1, sClap: 0.8, hDens: 0.3, pHand: 0.7, pShaker: 0.5, pEuc: 0, pConga: 0, dPres: 0.4, xRev: 0.3, fArch: 'song|jam', fMinutes: 3.8 });

// =====================================================================================================
// The quarter note is the walking bass's beat, with the hi-hat foot and any backbeat on 2 and 4. Latin jazz is counted like
// salsa and mambo, by the dancer's step, so a clave takes two bars. A kick that is felt more than heard is kSoft, not kFour.
// Checked style by style against written sources: docs/genome/jazz.md.
fam('jazz', 'Jazz', 240, {
  tempo: 150, sw8: 0.66, human: 0.45, lag: 0.2, dyn: 0.7,
  kDown: 0.25, kThree: 0.1, kFour: 0.15, kAnt: 0.25, kOff8: 0, sBack: 0.1, sAnt: 0.4, sGhost: 0.4, hRide: 1, hOpen: 0, hAcc: 0.6, dFill: 0.4, dCrash: 0.3, dVar: 0.7,
  bFour: 1, bDown: 1, b8: 0.05, bAnt: 0.1, bKick: 0, bWalk: 1, bChrom: 0.6, bChord: 0.6, bRoot: 0.7, bFifth: 0.4, bLen: 0.85, bReg: 0.35,
  scale: 'bebop', hPerBar: 1, hLoop: 8, hChords: 6, mFifth: 1, mPlagal: 0.2, mStep: 0.3, mThird: 0.3, hDom: 1, hSecDom: 0.6, h7: 1, h9: 0.7, hTonic: 0.5, hBorrow: 0.3,
  cDown: 0.3, cAnt: 0.8, c8: 0, cLen: 0.3, cVoice: 0.8, cPad: 0, cReg: 0.55,
  mPres: 1, mDens: 0.7, mSync: 0.6, mStepw: 0.6, mRange: 0.7, mPenta: 0.1, mBlue: 0.4, mOrn: 0.3, mArp: 0.4, mSeq: 0.3, mMotif: 0.3, mLong: 0.15, xRev: 0.3, vDrums: 0.55,
  fArch: 'jam|aaba', fThemes: 2, fBreak: 0.1, fContrast: 0.3, fMinutes: 4
});
g('neworleans', 'New Orleans / trad jazz', 'jazz', { tempo: 180, sw8: 0.6, lag: 0.05, kDown: 1, kThree: 1, kFour: 0.3, kAnt: 0.15, sBack: 0.85, sGhost: 0.6, hRide: 0.1, hDens: 0.25, bFour: 0.2, bKick: 1, bWalk: 0.3, bFifth: 0.9, bChrom: 0.2, bLen: 0.6, cFour: 1, cLen: 0.4, cAnt: 0.1, cDown: 1, cVoice: 0.65,
  scale: 'major', hPerBar: 0.5, hLoop: 16, hChords: 5, mPlagal: 0.35, mStep: 0.12, mThird: 0.12, hTonic: 0.8, hBorrow: 0.05, hSecDom: 0.7, h7: 0.1, h9: 0.1, hDom7: 0.4, hBlues: 0.2, mDens: 0.4, mRange: 0.4, mArp: 0.6,
  xRev: 0.15, xDelay: 0, fArch: 'jam*2|song', fPhrase: 16, fThemes: 3, fLayer: 0.1, fContrast: 0.45, fFade: 0, fMinutes: 3 });
g('swing', 'Swing (big band)', 'jazz', { tempo: 170, kFour: 0, kSoft: 0.95, sBack: 0.45, sAnt: 0.15, hRide: 0.4, hSpang: 1, hOpen: 0.1, hBlues: 0.3, h9: 0.4, hBorrow: 0.1, cFour: 1, cLen: 0.2, cAnt: 0.3, cPad: 0.3, cReg: 0.4, mMotif: 0.9, mRep: 0.3, mDens: 0.5, mRest: 0.5,
  xRev: 0.2, xDelay: 0, fArch: 'aaba*3|jam', fContrast: 0.6, fFade: 0.05, fMinutes: 3.2 });
g('bebop', 'Bebop', 'jazz', { tempo: 210, sw8: 0.62, sAnt: 0.35, hSecDom: 0.8, hBlues: 0.25, cAnt: 0.5, mDens: 0.9, mArp: 0.5, mBlue: 0.5, fArch: 'aaba*2|jam', fBreak: 0.3, fFade: 0, fMinutes: 3 });
g('modal', 'Modal / cool jazz', 'jazz', { tempo: 140, kAnt: 0.2, sAnt: 0.3, sGhost: 0.35, dFill: 0.3, scale: 'dorian', hPerBar: 0.125, hChords: 2, hDrone: 0.2, hContrast: 0.9, mFifth: 0.1, mStep: 0.8, hTonic: 0.7, hDom: 0, hSecDom: 0, hBorrow: 0, h9: 0.9, cVoice: 1, hSus: 0.6,
  mDens: 0.5, mLong: 0.5, mRest: 0.6, mPenta: 0.4, mMotif: 0.5, bWalk: 0.8, bPedal: 0.3, xRev: 0.4, fArch: 'aaba*2|jam' });
g('hardbop', 'Hard bop', 'jazz', { tempo: 160, kSoft: 0.8, sBack: 0.5, dFill: 0.6, bRoot: 0.3, hBlues: 0.3, hDom7: 0.2, mPlagal: 0.3, mThird: 0.15, mBlue: 0.7, mPenta: 0.4, mDens: 0.55, mMotif: 0.5, mStepw: 0.75, mRep: 0.05, mRest: 0.5, mReg: 0.35,
  xDrive: 0.2, fArch: 'jam*2|aaba', fBreak: 0.5 });
g('jazzwaltz', 'Jazz waltz', 'jazz', { tempo: 150, meter: '3/4', kDown: 0.6, bFour: 0.7, bAnt: 0.45, cDown: 0.4, cBack: 0.3, mDens: 0.45 });
g('latinjazz', 'Latin jazz', 'jazz', { tempo: 192, sw8: 0.5, hRide: 0.6, hSpang: 0, pEuc: 1, timeline: 'son23', pConga: 1, pShaker: 0.4, pBell: 0.35, pHand: 0.35, kEuc: 0.3, kDown: 0.1, kAnt: 0.3, sRim: 0.8, sEuc: 0.3, sBack: 0, sAnt: 0.2, sGhost: 0.2,
  bEuc: 0.9, bAnt: 0.3, bRest1: 0.8, bFour: 0, bWalk: 0.2, bFifth: 0.7, cEuc: 0.8, cAnt: 0.65, c8: 0.25, cArp: 0.45, scale: [1, 0.2, 1, 1, 1, 1, 0.25, 1, 0.25, 1, 1, 1], mDens: 0.45, mSync: 0.35, h9: 0.8, vPerc: 0.8, xRev: 0.2,
  fArch: 'jam*2|aaba', fPhrase: 16, fMinutes: 3.8 });
g('fusion', 'Jazz fusion', 'jazz', { xDrive: 0.25, tempo: 112, sw8: 0.5, sw16: 0.52, lag: 0, kDown: 1, kAnt: 0.35, kOff8: 0.15, k16: 0.2, kFour: 0, sBack: 0.9, sGhost: 0.7, sAnt: 0.3, hDens: 1, hOpen: 0.3, hRide: 0.3, hSpang: 0, pConga: 0.25, pShaker: 0.2, bFour: 0, b16: 0.6, bAnt: 0.6, bKick: 0.7, bOct: 0.5, bWalk: 0.2, bLen: 0.4, bPedal: 0.35, cAnt: 0.8, c16: 0.3, cPad: 0.18,
  scale: 'dorian', hPerBar: 0.5, hChords: 3, hDrone: 0.4, mThird: 0.6, mStep: 0.5, mFifth: 0.2, hDom: 0.25, hSus: 0.5, h9: 0.9, hSecDom: 0.05, mDens: 0.5, mPenta: 0.4, mMotif: 0.5, mSeq: 0.4, mRange: 0.9,
  meter: '4/4*8|7/8|5/4|3/4', dFill: 0.8, fArch: 'jam*4|song|through', fLayer: 0.45, fMinutes: 3.6, vDrums: 0.75 });
g('manouche', 'Gypsy jazz', 'jazz', { tempo: 190, sw8: 0.62, dPres: 0, cFour: 1, cBack: 0.5, cLen: 0.3, cStrum: 0.5, cAnt: 0.1, cDown: 1, cVoice: 0.4,
  bFour: 0.3, bKick: 1, kDown: 1, kThree: 1, kAnt: 0.05, bFifth: 0.9, bWalk: 0.4, bLen: 0.5, scale: 'harmonic', hPerBar: 0.5, h7: 0.3, h9: 0.2, hDom7: 0.6, hSecDom: 0.6, hChords: 4, mDens: 0.55, mArp: 0.7, mOrn: 0.6, xDelay: 0, fFade: 0.05, fMinutes: 2.9 });
g('smoothjazz', 'Smooth jazz', 'jazz', { tempo: 96, sw8: 0.5, sw16: 0.55, lag: 0.1, human: 0.2, kDown: 1, kAnt: 0.4, kFour: 0, sBack: 1, sRim: 0.5, sGhost: 0.2, sAnt: 0.05, hDens: 0.9, hOpen: 0.15, hRide: 0, pShaker: 0.4, pConga: 0.4, bFour: 0, bAnt: 0.5, b16: 0.15, bKick: 0.6, bWalk: 0.1, bChrom: 0.1, cLen: 0.7, cAnt: 0.5, cPad: 0.6,
  h7: 0.85, h9: 0.7, hSus: 0.15, mFifth: 0.6, hSecDom: 0.2, hBorrow: 0.1, hChords: 3.5, hLoop: 4, scale: 'major', mDens: 0.45, mOrn: 0.6, mLong: 0.4, mMotif: 0.7, mPenta: 0.5, mSeq: 0.4, mRest: 0.5, mStepw: 0.7,
  xRev: 0.5, xDelay: 0.2, fArch: 'song', dVar: 0.2, vDrums: 0.7 });

// =====================================================================================================
fam('blues', 'Blues / soul / funk', 0, {
  tempo: 110, sw8: 0.66, lag: 0.3, human: 0.4, dyn: 0.6,
  kThree: 0.9, kAnt: 0.2, kOff8: 0.2, sGhost: 0.3, hRide: 0.2, hAcc: 0.6, dFill: 0.5,
  bFour: 0.5, b8: 0.6, bWalk: 0.6, bChord: 0.7, bFifth: 0.6, bOct: 0.4, bChrom: 0.2, bLen: 0.6, bKick: 0.2,
  scale: 'bluesmaj', hBlues: 1, hDom7: 1, h7: 1, hPerBar: 1, hLoop: 12, hChords: 3, mPlagal: 0.7, mFifth: 0.5,
  c8: 0.7, cAnt: 0.3, cLen: 0.4, cVoice: 0.3, cStrum: 0.3, cPad: 0.2,
  mPres: 0.9, mDens: 0.5, mPenta: 0.8, mBlue: 1, mRest: 0.7, mMotif: 0.7, mOrn: 0.4, mStepw: 0.5, mRep: 0.3, mSync: 0.5, xRev: 0.25, xDrive: 0.35,
  fArch: 'jam', fPhrase: 12, fMinutes: 2.8, fThemes: 1, fBreak: 0.2, fContrast: 0.4
});
g('delta', 'Delta blues', 'blues', { tempo: 96, dPres: 0.12, kFour: 1, kAnt: 0, kOff8: 0, sBack: 0, sGhost: 0, hDens: 0, hOpen: 0, hRide: 0, dFill: 0, dCrash: 0, c8: 0.5, cBack: 0.5, cArp: 0.5,
  bPres: 0.8, bFour: 1, b8: 0.1, bWalk: 0.1, bChord: 0.1, bFifth: 0.15, bOct: 0.1, bChrom: 0.05, bLen: 0.4, bReg: 0.9, mOrn: 0.6,
  hChords: 2.5, hDrone: 0.15, human: 0.7, xLofi: 0.4, xRev: 0.15, xDrive: 0.1, cPad: 0, fLayer: 0, fBreak: 0 });
g('chicagoblues', 'Chicago blues', 'blues', { tempo: 118, kOff8: 0.4, sGhost: 0.7, hRide: 0.5, hSpang: 0.25, bFifth: 0.8, hDrone: 0.2, cPad: 0, xDelay: 0.2 });
g('jumpblues', 'Jump blues', 'blues', { tempo: 165, sw8: 0.64, sGhost: 0.55, sClap: 0.3, mMotif: 0.95, mRep: 0.3, bFour: 1, b8: 0.3, bWalk: 0.7, h9: 0.2, c8: 0.8, cPad: 0.28, hRide: 0.5, hSpang: 0.75, xDrive: 0.2, lag: 0.1, fMinutes: 2.5 });
g('motown', 'Motown', 'blues', { tempo: 126, sw8: 0.5, kThree: 0.5, kAnt: 0.3, sFour: 0.45, sClap: 0.3, hSpang: 0, pTamb: 1, pConga: 0.25, b8: 0.5, b16: 0.35, bAnt: 0.6, bChrom: 0.5, bWalk: 0.5, bOct: 0.3, bLen: 0.5, bFour: 0, bKick: 0.3,
  scale: 'major', hBlues: 0, hDom7: 0, h7: 0.3, hLoop: 4, hChords: 4, mFifth: 0.6, mPlagal: 0.6, mStep: 0.3, hSecDom: 0.2, cBack: 1, cDown: 0.5, cLen: 0.2, c8: 0.2, cAnt: 0.5, cVoice: 0.5, cPad: 0.6, mPenta: 0.65, mStepw: 0.65, mMotif: 0.85, mBlue: 0.2, fArch: 'song', fPhrase: 8, fThemes: 2,
  xRev: 0.35, xDrive: 0.2, fContrast: 0.5, fMinutes: 2.7, fFade: 0.8, lag: 0.05 });
g('stax', 'Memphis soul', 'blues', { tempo: 108, sw8: 0.5, sw16: 0.54, lag: 0.5, kThree: 0.5, kAnt: 0.27, sGhost: 0.2, hSpang: 0, dFill: 0.2, dCrash: 0.2, dVar: 0.1, b8: 0.3, bAnt: 0.5, bKick: 0.7, bFifth: 0.5, bOct: 0.3, bChrom: 0.08, bLen: 0.5, bFour: 0, bWalk: 0.2,
  scale: 'bebop', hBlues: 0.2, hDom7: 0.35, h7: 0, hBorrow: 0.45, hDom: 0.25, hTonic: 0.8, hPerBar: 1, hLoop: 4, hChords: 2.5, mPlagal: 0.8, cBack: 0.9, cAnt: 0.4, cLen: 0.25, c8: 0.2, cPad: 0.5, mMotif: 0.9, mDens: 0.35, fArch: 'song', fPhrase: 8, fMinutes: 2.6, fThemes: 2.5, fBreak: 0.05, fLayer: 0.1, fFade: 0.85, xDrive: 0.15 });
g('gospel', 'Gospel', 'blues', { tempo: 100, meter: '12/8|4/4', sw8: 0.62, kThree: 1, sGhost: 0.4, sRim: 0.2, hRide: 0.6, dFill: 0.65, pTamb: 0.68, sClap: 0.7, cDown: 1, c8: 0.6, cLen: 0.7, cVoice: 0.7, cAnt: 0.4, cPad: 0.8, bWalk: 0.6, bChrom: 0.5, bAnt: 0.4, bFour: 0.3, b8: 0.3, scale: 'major', hBlues: 0, hDom7: 0.2, h7: 0.8, h9: 0.5, hSecDom: 0.7, mFifth: 0.8, mPlagal: 0.9,
  hBorrow: 0.4, hPerBar: 2, hLoop: 4, hChords: 4.5, mOrn: 0.85, mRange: 0.75, mBlue: 0.6, mRest: 0.5, fArch: 'song*3|jam', fContrast: 0.9, hLift: 0.5, fPhrase: 8, fMinutes: 3.3, fThemes: 2.5, xDrive: 0.1, xRev: 0.45 });
g('jbfunk', 'Funk', 'blues', { tempo: 108, sw8: 0.5, sw16: 0.52, lag: 0, kAnt: 0.15, kOff8: 0.45, k16: 0.45, kThree: 0.35, sGhost: 0.8, sAnt: 0.4, hDens: 0.85, hOpen: 0.3, hRide: 0, hAcc: 0.7, pConga: 0.3, b16: 0.25, bAnt: 0.6, bKick: 0.8, bOct: 0.5, bChrom: 0.3, bLen: 0.3, bFour: 0, b8: 0.15, bChord: 0.5, bWalk: 0.1, scale: 'dorian', hDrone: 0.3, hChords: 1.5, hBlues: 0, hDom7: 0.8, h9: 0.8, hPerBar: 0.25, hLoop: 4, c16: 0.9, cAnt: 0.7, cLen: 0.12, cDown: 0.4, c8: 0.2, cReg: 0.7, mMotif: 1, mDens: 0.35, mRep: 0.5, mBlue: 0.5, cPad: 0.15,
  fArch: 'jam|song', fPhrase: 8, fBreak: 0.6, fRiddim: 0.7, fFade: 0.5, dFill: 0.3, dCrash: 0.2, dVar: 0.2, xRev: 0.15, xDrive: 0.15, fThemes: 2 });
g('pfunk', 'P-funk', 'blues', { tempo: 106, sw8: 0.5, sw16: 0.58, lag: 0.4, b16: 0.4, bAnt: 0.6, bOct: 0.5, bLen: 0.4, bFour: 0, b8: 0.2, bWalk: 0.25, bChrom: 0.5, kThree: 1, kAnt: 0.25, kOff8: 0.1, k16: 0.3, sGhost: 0.45, sClap: 0.8, hOpen: 0.3, hRide: 0, c16: 0.5, cAnt: 0.6, c8: 0.2, mLong: 0.5, mOrn: 0.5, mReg: 0.8, mDens: 0.4, cPad: 0.5,
  scale: 'dorian', hDrone: 0.6, h9: 0.8, hDom7: 0.5, hDom: 0.2, hBlues: 0, hLoop: 2, hPerBar: 1, hChords: 2, fArch: 'jam|song', fPhrase: 8, fMinutes: 4, fLayer: 0.5, xRev: 0.3, xDrive: 0.2, fThemes: 2 });
// the second line is counted with the bass drum on 1 and 3 and its cymbal on 2 and 4, so the clave takes two bars
g('secondline', 'New Orleans second line', 'blues', { tempo: 196, sw8: 0.57, sw16: 0.5, kEuc: 0.5, timeline: 'son32|son23', kThree: 0.9, kOff8: 0.1, sGhost: 0.6, sAnt: 0.45, sBack: 0.95, sFour: 0.6, sEuc: 0.5, hDens: 0, hRide: 1, pBell: 0.4, pTamb: 0.5, bKick: 0.5, bEuc: 0.6, bAnt: 0.5, bFifth: 0.8, bFour: 0.1, b8: 0.2, bLen: 0.5, bWalk: 0.3, mDens: 0.4, mMotif: 0.8, mBlue: 0.6, cAnt: 0.5, cEuc: 0.4, cLen: 0.25, c8: 0.1,
  scale: [1, 0, 1, 0.45, 1, 1, 0.3, 1, 0, 1, 0.45, 0.6], hBlues: 0.3, hDom7: 0.7, hPerBar: 0.5, hLoop: 16, mThird: 0.05, mStep: 0.15, fPhrase: 16, fMinutes: 4, fLayer: 0.7, fFade: 0.05, dTom: 0.1, dVar: 0.6, xDrive: 0.1 });
g('gogo', 'Go-go', 'blues', { tempo: 100, sw8: 0.5, sw16: 0.64, kEuc: 0.95, timeline: 'gogo', kAnt: 0.1, kOff8: 0.1, kThree: 0, sGhost: 0.4, hDens: 0.9, hOpen: 0.3, hRide: 0, pConga: 1, pHand: 0.8, pBell: 0.4, pEuc: 0.4, pTamb: 0.3, dTom: 0.7, b16: 0.4, bAnt: 0.6, bKick: 0.7, bFour: 0, b8: 0.3, bWalk: 0.1, scale: 'dorian', hDrone: 0.7, h9: 0.7, hDom7: 0.5, hBlues: 0, hLoop: 4, hPerBar: 0.5, hChords: 2, c16: 0.6, cAnt: 0.7, c8: 0.2, cLen: 0.2, mMotif: 1, fPhrase: 8, fMinutes: 4, fBreak: 0.9, vPerc: 0.9, xDrive: 0.15 });

// =====================================================================================================
// Counted with the snare on beats 2 and 4 throughout. The cymbals play even eighths (hSpang 0); rockabilly, which
// swings, keeps the default. Surf's snare and motorik's kick follow the timelines named after them, and the kick genes
// that would play against the pattern are off. Checked style by style against written sources: docs/genome/rock.md.
fam('rock', 'Rock', 355, {
  tempo: 124, human: 0.3,
  kThree: 0.9, kAnt: 0.25, kOff8: 0.15, hOpen: 0.15, hSpang: 0, dFill: 0.7, dTom: 0.7, dCrash: 0.8,
  b8: 0.85, bAnt: 0.2, bFifth: 0.2, bOct: 0.1, bChord: 0.1, bWalk: 0.15, bLen: 0.7, bReg: 0.3,
  scale: 'major', hBorrow: 0.5, hLoop: 4, hChords: 4, mPlagal: 0.8, mFifth: 0.4, mStep: 0.4, hPower: 0.6, hDom: 0.5,
  cDown: 1, c8: 0.7, cAnt: 0.3, cLen: 0.7, cStrum: 0.3, cVoice: 0.2, cPad: 0.1, cReg: 0.4,
  mPres: 0.8, mPenta: 0.7, mBlue: 0.4, mMotif: 0.7, mOrn: 0.2, xDrive: 0.45,
  fArch: 'song', fThemes: 3, fBreak: 0.2, fContrast: 0.6, fMinutes: 4
});
g('rockabilly', 'Rockabilly', 'rock', { tempo: 180, sw8: 0.6, kThree: 1, kAnt: 0.17, sGhost: 0.9, sFour: 0.4, hDens: 0.3, hSpang: 0.5, dTom: 0.35, dCrash: 0.4, bFour: 1, bWalk: 0.6, bFifth: 0.8, b8: 0.2, c8: 0.6, cBack: 0.5,
  hPower: 0, h7: 0.4, h9: 0.2, hDom7: 0.6, hBlues: 0.7, hChords: 3, hPrim: 0.8, mStep: 0.1, mThird: 0.05, hBorrow: 0.1, mBlue: 0.7, mDens: 0.65, mOrn: 0.3,
  xDelay: 0.5, xDrive: 0.2, fPhrase: 12, fThemes: 2, fMinutes: 2.4 });
g('surf', 'Surf rock', 'rock', { tempo: 160, hBlues: 0.2, kFour: 0.9, kAnt: 0.1, kOff8: 0.1, sEuc: 0.95, timeline: 'surf', sAnt: 0.1, hRide: 0.5, c16: 0.5, c8: 0.8, cArp: 0.25, cPad: 0.17, hPower: 0.1, mDens: 0.65, mRep: 1, mOrn: 0.3,
  scale: 'minor', hDom: 0.8, mStep: 1, mPlagal: 0.5, xRev: 0.8, xDrive: 0.15, mPenta: 0.2, mBlue: 0.1, hBorrow: 0.2, fMinutes: 2.4 });
g('britinvasion', 'British invasion', 'rock', { tempo: 132, hBlues: 0.08, lag: 0.1, hOpen: 0.35, hRide: 0.25, hTom: 0.15, hPower: 0.1, h7: 0.2, hDom7: 0.15, hSecDom: 0.2, hLoop: 8, hChords: 5, mFifth: 0.6, mPlagal: 0.7, hBorrow: 0.3, mThird: 0.3, c8: 0.65, cArp: 0.3, cStrum: 0.5, cBack: 0.3,
  mPenta: 0.4, mBlue: 0.2, mDens: 0.5, mStepw: 0.8, pTamb: 0.7, sClap: 0.2, xDrive: 0.2, bFour: 0.4, b8: 0.55, bChord: 0.4, bWalk: 0.4, fArch: 'song|aaba', fLayer: 0.15, fFade: 0.45, fMinutes: 2.4 });
g('psychedelic', 'Psychedelic rock', 'rock', { tempo: 118, meter: '4/4*12|3/4', scale: [1, 0, 1, 0.4, 1, 1, 0, 1, 0, 1, 1, 0], hDrone: 0.4, hChords: 3, mStep: 0.7, hBorrow: 0.6, hDom: 0.25, hPower: 0.2, h7: 0.25, hContrast: 0.7, cLen: 0.9, cArp: 0.25, cPad: 0.6,
  mPenta: 0.5, mRep: 0.3, mOrn: 0.5, mLong: 0.5, mSeq: 0.3, b8: 0.6, bPedal: 0.3, bWalk: 0.4, bChord: 0.3, bFifth: 0.3, sGhost: 0.35, sAnt: 0.25, dVar: 0.45, xDelay: 0.7, xRev: 0.7, xDrive: 0.4, hRide: 0.4, hTom: 0.15, dFill: 0.8,
  fArch: 'song*2|jam', fMinutes: 3.5, fFade: 0.45, pTamb: 0.4, pShaker: 0.25, pConga: 0.2 });
g('hardrock', 'Hard rock', 'rock', { tempo: 128, hBlues: 0.1, xDrive: 0.8, hPower: 0.9, c8: 0.4, c16: 0.2, cAnt: 0.5, cLen: 0.5, b8: 0.8, bAnt: 0.4, bKick: 0.7, bRiff: 0.4, bPedal: 0.25, scale: 'blues', hChords: 3, mStep: 0.6, mPlagal: 0.6, mThird: 0.2, hBorrow: 0, hDom: 0.1, mBlue: 0.8, mPenta: 0.9, mDens: 0.6, mRest: 0.55, mOrn: 0.5, mRange: 0.8,
  kOff8: 0.3, sGhost: 0.4, dFill: 0.8, hOpen: 0.4, hRide: 0.25, pBell: 0.15, fThemes: 2.5, fBreak: 0.35, fLayer: 0.5, fFade: 0.35 });
g('prog', 'Progressive rock', 'rock', { tempo: 126, meter: '4/4*4|7/8*2|5/4*2|6/8|9/8', hChords: 6, hPerBar: 1, hLoop: 8, hContrast: 0.7, mThird: 0.6, mStep: 0.5, hBorrow: 0.6, hSus: 0.4, h7: 0.5, h9: 0.5, hPower: 0.3, cArp: 0.5, mDens: 0.7, mSeq: 0.6, mArp: 0.5, mRange: 0.9, mStepw: 0.5, cPad: 0.6,
  b8: 0.7, b16: 0.3, bChord: 0.5, bRoot: 0.75, bWalk: 0.3, bPedal: 0.35, bReg: 0.5, kOff8: 0.22, sBack: 0.85, sAnt: 0.32, dFill: 1, dTom: 0.85, dVar: 0.6, sGhost: 0.4, hRide: 0.4, hTom: 0.3, fContrast: 0.9, scale: 'dorian', mPenta: 0.3, fArch: 'song|through', fLayer: 0.5, fFade: 0.35, xDelay: 0.2 });
g('punk', 'Punk', 'rock', { tempo: 180, kThree: 0.8, kOff8: 0.35, kAnt: 0.2, hOpen: 0.35, hRide: 0.3, hTom: 0.2, c8: 1, cLen: 0.8, hPower: 0.7, cAnt: 0.1, cStrum: 0.1, b8: 1, bLen: 0.6, bFifth: 0, bOct: 0.03, bChord: 0.03, bWalk: 0.05,
  hChords: 3, hPerBar: 1, hPrim: 0.6, hDom: 0.8, mPlagal: 0.9, mFifth: 0.8, mThird: 0.1, mStep: 0.3, hBorrow: 0.3, mDens: 0.4, mRep: 0.5, mPenta: 0.5, mStepw: 0.8, mRange: 0.1, mReg: 0.3, mPres: 0.5,
  xDrive: 0.9, dFill: 0.5, dTom: 0.5, human: 0.5, fMinutes: 2.4, fThemes: 2, xRev: 0.15 });
g('postpunk', 'Post-punk', 'rock', { tempo: 140, human: 0.2, b8: 0.9, bReg: 0.95, bRoot: 0.7, bChord: 0.6, bWalk: 0.5, bOct: 0.3, vBass: 0.95, kThree: 0.6, kFour: 0.3, kAnt: 0.3, hDens: 0.75, hOpen: 0.4, hTom: 0.45, dFill: 0.5, dTom: 0.9, dCrash: 0.4, dVar: 0.12, c8: 0.5, c16: 0.5, cAnt: 0.6, cLen: 0.3, cArp: 0.5, hPower: 0, cReg: 0.7,
  scale: 'minor', hChords: 2.5, mStep: 0.7, mThird: 0.35, hDom: 0.25, hBorrow: 0.2, mDens: 0.4, mRep: 0.6, mRange: 0.2, mReg: 0.35, mPenta: 0.3, mOrn: 0.05, mBlue: 0, cPad: 0.3, xRev: 0.45, xDelay: 0.35, xDrive: 0.25, fThemes: 2, fBreak: 0.35, fRiddim: 0.6, fLayer: 0.55, fMinutes: 3.6 });
g('newwave', 'New wave', 'rock', { tempo: 136, kFour: 0.4, sClap: 0.3, hTom: 0.2, b8: 0.95, bOct: 0.4, c8: 0.75, cAnt: 0.4, cLen: 0.4, cArp: 0.3, hPower: 0.1, hSus: 0.15, h7: 0.2, mDens: 0.5, mStepw: 0.7, mRep: 0.3, mReg: 0.6, mPenta: 0.4, mBlue: 0, cPad: 0.5, mThird: 0.4, mStep: 0.5, xDrive: 0.15, xRev: 0.35, xDelay: 0.2, human: 0.15, fMinutes: 3.5, fFade: 0.5 });
g('shoegaze', 'Shoegaze', 'rock', { tempo: 96, xRev: 1, xDrive: 0.8, xDelay: 0.5, c8: 0.9, c16: 0.4, cLen: 1, cStrum: 0.6, hPower: 0.2, hSus: 0.6, h9: 0.5, cVoice: 0.7, cPad: 0.9, vPad: 0.7, mLong: 0.8, mDens: 0.25, mReg: 0.6, mPres: 0.6, vLead: 0.5,
  hChords: 3.6, mStep: 0.6, mPlagal: 0.6, hBorrow: 0.2, b8: 0.9, kThree: 0.7, sAnt: 0.25, hRide: 0.5, hOpen: 0.5, pTamb: 0.25, vDrums: 0.65, xBright: 0.35, fContrast: 0.7, fThemes: 2, mBlue: 0, mPenta: 0.4 });
g('grunge', 'Grunge', 'rock', { tempo: 116, meter: '4/4*8|7/8', xDrive: 0.85, xRev: 0.35, c16: 0.25, cLen: 0.8, cReg: 0.3, hPower: 0.8, hSus: 0.4, hDrone: 0.25, scale: 'minor', hDom: 0, hBorrow: 0.3, mFifth: 0.1, mPlagal: 0.5, mStep: 0.8, mThird: 0.8, fContrast: 1, mBlue: 0.5, mDens: 0.4, mLong: 0.4, mReg: 0.4,
  b8: 0.8, bReg: 0.2, bRiff: 0.35, kAnt: 0.4, sGhost: 0.2, hOpen: 0.5, hRide: 0.3, dFill: 0.55, dCrash: 0.95 });
g('indie', 'Indie rock', 'rock', { tempo: 134, c16: 0.3, cArp: 0.5, cAnt: 0.4, cLen: 0.5, hPower: 0.1, hSus: 0.3, h7: 0.3, h9: 0.2, mThird: 0.5, mPlagal: 0.6, hBorrow: 0.3, mStepw: 0.8, mPenta: 0.5, mBlue: 0.1, kThree: 0.7, kAnt: 0.35, sGhost: 0.35, hDens: 0.8, hRide: 0.4, pTamb: 0.25, sClap: 0.2, xDrive: 0.35, xRev: 0.35, xDelay: 0.2, xLofi: 0.15, b8: 0.7, bChord: 0.3, fLayer: 0.45, fMinutes: 3.7 });
g('mathrock', 'Math rock', 'rock', { tempo: 140, meter: '7/8|5/4|4/4', dyn: 0.65, cArp: 1, c16: 0.5, cAnt: 0.7, cLen: 0.55, cVoice: 0.65, cReg: 0.8, mArp: 0.7, mDens: 0.8, mSeq: 0.5, mStepw: 0.4, mReg: 0.8,
  kAnt: 0.7, sAnt: 0.5, sGhost: 0.5, dVar: 0.9, dFill: 0.9, hDens: 0.8, b16: 0.4, b8: 0.4, bAnt: 0.6, bChord: 0.5, bWalk: 0.35, bKick: 0.8, scale: 'lydian', h7: 0.7, h9: 0.6, hSus: 0.5, hPower: 0,
  hChords: 5, mThird: 0.6, xDrive: 0.15, xRev: 0.3, xDelay: 0.2, mBlue: 0, mPenta: 0.3, hBorrow: 0.2, human: 0.15, fArch: 'song|through', fContrast: 0.8, fLayer: 0.45 });
g('motorik', 'Krautrock (motorik)', 'rock', { tempo: 148, kEuc: 1, timeline: 'motorik', kThree: 0, kOff8: 0, kAnt: 0.05, hAcc: 0.2, dFill: 0.1, dVar: 0.05, dCrash: 0.6, b8: 1, bOct: 0.3, bPedal: 0.7, bLen: 0.6,
  hDrone: 0.85, hChords: 1.5, scale: 'mixo', c8: 0.8, cLen: 0.6, cArp: 0.3, hPower: 0.2, cPad: 0.7, mLong: 0.7, mDens: 0.25, mPres: 0.6, xDelay: 0.6, xRev: 0.5, xDrive: 0.25, fArch: 'through|jam', fBreak: 0, fLayer: 0.9, fThemes: 1, human: 0.1 });

// =====================================================================================================
fam('metal', 'Metal', 265, {
  tempo: 150, human: 0.15, dyn: 0.3,
  kThree: 0.8, kAnt: 0.4, kOff8: 0.4, kDbl: 0, hRide: 0.4, hSpang: 0, hOpen: 0.4, dFill: 0.8, dTom: 0.8, dCrash: 0.9,
  bRiff: 0.9, b8: 0.9, b16: 0.35, bKick: 0.8, bFifth: 0.1, bLen: 0.6, bReg: 0.25,
  scale: 'minor', hPower: 1, hLoop: 4, hChords: 4, mStep: 0.7, mThird: 0.5, mFifth: 0.2, mPlagal: 0.2, hDom: 0.3, hBorrow: 0.3,
  cDown: 1, c8: 0.9, c16: 0.45, cAnt: 0.4, cLen: 0.5, cStrum: 0.05, cReg: 0.3, cPad: 0,
  mPres: 0.85, mDens: 0.6, mStepw: 0.7, mRange: 0.8, mOrn: 0.5, mSeq: 0.5, mArp: 0.4, mPenta: 0.3, mBlue: 0.2, mMotif: 0.7, xDrive: 0.9, xRev: 0.25, vComp: 0.75,
  fArch: 'song', fThemes: 3, fContrast: 0.6, fBreak: 0.3, fMinutes: 4
});
// A timeline is drawn once per theme, and every part that follows it does so whole. So a figure that only some themes have
// (a gallop, a blast) is weighed against 'euclid' set to a single stroke. One in sixteen falls on the downbeat, where it
// changes nothing. In a blast theme the generator leaves the backbeat out by itself.
g('heavymetal', 'Classic heavy metal', 'metal', { timeline: 'gallop|euclid*2', eucK: 1, eucN: 16, cEuc: 1, kEuc: 1, c16: 0.1, cLen: 0.4, b16: 0.15, bRiff: 0.7, bPedal: 0.3 });
g('thrash', 'Thrash metal', 'metal', { tempo: 205, kOff8: 0.45, kAnt: 0.15, hDens: 0.42, hOpen: 0.15, timeline: 'gallop|euclid*2', eucK: 1, eucN: 16, cEuc: 1, kEuc: 1, c16: 0.25, cLen: 0.25, scale: [1, 1, 0, 1, 0, 1, 0.45, 1, 1, 0, 1, 0], hChords: 3, hTonic: 0.8, mStep: 0.9, bChrom: 0.4,
  mPres: 0.5, mDens: 0.8, mSeq: 0.6, mArp: 0.5, mBlue: 0.05, hRide: 0.5, xDrive: 1, xRev: 0.1, dFill: 0.9, fPhrase: 16 });
g('doom', 'Doom metal', 'metal', { tempo: 62, kThree: 0.6, kAnt: 0.15, kOff8: 0.1, sHalf: 0.15, hDens: 0.33, hRide: 0.6, hOpen: 0.15, c8: 0.2, cLen: 1, c16: 0, b8: 0.2, b16: 0, bChord: 0.05, bLen: 1,
  scale: [1, 0, 0.3, 1, 0.45, 1, 1, 1, 0, 0.3, 1, 0], hChords: 3, hPerBar: 1, mStep: 0.6, mThird: 0.5, mDens: 0.3, mLong: 0.7, mBlue: 0.7, mPenta: 0.8, xDrive: 1, xRev: 0.5, xBright: 0.25, cPad: 0.18,
  fArch: 'song*3|jam', lag: 0.5, human: 0.3 });
g('death', 'Death metal', 'metal', { tempo: 200, kDbl: 0.9, timeline: 'blast|euclid', eucK: 1, eucN: 16, sEuc: 1, sHalf: 0.2, sAnt: 0.05, hRide: 0.7, c16: 1, cLen: 0.2, cReg: 0, b16: 0.9, bReg: 0, scale: [1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0], mStep: 1, mThird: 0.6, mFifth: 0, mPlagal: 0, hDom: 0, hTonic: 0.7,
  hChords: 5, hPerBar: 2, mDens: 0.8, mStepw: 0.5, mArp: 0.5, mChord: 0.3, mPenta: 0, mBlue: 0, mPres: 0.35, meter: '4/4*7|7/8', xDrive: 1, xBright: 0.4, dVar: 0.2, dFill: 0.9 });
g('blackmetal', 'Black metal', 'metal', { tempo: 180, k8: 1, kAnt: 0.1, timeline: 'blast*3|euclid', eucK: 1, eucN: 16, sEuc: 1, hRide: 0.6, hDens: 0.72, hOpen: 0.5, dFill: 0.4, c16: 1, cLen: 0.6, cReg: 0.5, hPower: 0.1, scale: 'minor', mThird: 0.9, mFifth: 0.1, hDom: 0.05, hPerBar: 0.5, hLoop: 8, cPad: 0.22,
  mPres: 0.45, mLong: 0.1, mDens: 0.9, mRep: 0.9, mPenta: 0.05, mBlue: 0, xRev: 0.8, xLofi: 0.4, xBright: 0.65, vBass: 0.5, fArch: 'song|through*3', fContrast: 0.5 });

// =====================================================================================================
// Counted so that one beat holds a bass note and the chord that answers it: honky-tonk, western swing, zydeco and the
// country-rock styles have their backbeat on 2 and 4, while the dance tunes (old-time, bluegrass, polka, klezmer,
// norteño) have it on the off-eighths, because writing it on 2 and 4 would need 240 to 280 bpm and the tempo gene ends
// at 220. In 6/8 the tempo is still the plain quarter note, so a jig's 116 dotted beats are written as 175.
// Checked style by style against written sources: docs/genome/country.md.
fam('country', 'Country / folk', 95, {
  tempo: 116, sw8: 0.56, human: 0.35,
  kThree: 1, kAnt: 0.05, kOff8: 0, sGhost: 0.3, sRim: 0.3, hDens: 0.5, hAcc: 0.4, dFill: 0.3, dCrash: 0.3, vDrums: 0.6,
  bKick: 1, bAlt: 0.8, bFifth: 1, bWalk: 0.35, bAnt: 0.05, b8: 0.05, bLen: 0.6, bChrom: 0.15,
  scale: 'major', hPerBar: 0.5, hLoop: 8, hChords: 3, mFifth: 0.7, mPlagal: 0.8, mStep: 0.1, mThird: 0.05, hPrim: 0.8, hDom: 0.9, h7: 0.05, hV7: 0.3, hSecDom: 0.15, hBorrow: 0.05,
  cBack: 1, cDown: 0.6, c8: 0.3, cAnt: 0.05, cLen: 0.3, cStrum: 0.6, cVoice: 0.3, cPad: 0.05,
  mPres: 0.9, mDens: 0.5, mPenta: 0.7, mStepw: 0.75, mOrn: 0.5, mBlue: 0.3, mChord: 0.7,
  fArch: 'song', fThemes: 2, fContrast: 0.4, fBreak: 0.1, fMinutes: 2.7
});
g('oldtime', 'Old-time', 'country', { tempo: 128, sw8: 0.54, meter: '4/4*15|3/4', dPres: 0, timeline: 'gallop', bFour: 1, bPres: 0.6, cBack: 0, cOff8: 1, cEuc: 0.95, c8: 0.2, c16: 0.2, cArp: 0.6, cHet: 0.4, cHetDens: 0.55, cPad: 0,
  mDens: 1, mLong: 0.1, mStepw: 0.8, mOrn: 0.6, mSeq: 0.1, mRep: 0.2, mRest: 0.1, mMotif: 0.8, scale: 'major', hPerBar: 1, hLoop: 4, hChords: 2.5, hDrone: 0.3, mStep: 0.5, hClose: 0.9, hLift: 0,
  fArch: 'tune', fPhrase: 4, fThemes: 2.3, fMinutes: 2.9, fContrast: 0.2, fLayer: 0, fBreak: 0, fFade: 0 });
g('bluegrass', 'Bluegrass', 'country', { tempo: 140, sw8: 0.5, human: 0.25, lag: -0.2, dPres: 0, bFour: 1, bWalk: 0.15, bChord: 0.05, bChrom: 0.05, cBack: 0, cOff8: 1, cArp: 0.95, c16: 0.9, cLen: 0.2, mDens: 0.75, mArp: 0.5, mBlue: 0.4, mPenta: 0.6, mRest: 0.15,
  scale: [1, 0, 1, 0.3, 1, 1, 0, 1, 0, 1, 0.3, 1], hPerBar: 1, hLoop: 4, hTonic: 1, hClose: 0.9, hV7: 0.1, hContrast: 0.2, fArch: 'jam*2|song', fMinutes: 2.5, fKick: 0.8, fFade: 0.05 });
g('honkytonk', 'Honky-tonk', 'country', { tempo: 126, sw8: 0.62, meter: '4/4*6|3/4', sGhost: 0.6, sRim: 0.4, hDens: 0.6, hV7: 0.6, fArch: 'song*3|aaba', fLayer: 0.05, fKick: 0.8 });
g('westernswing', 'Western swing', 'country', { tempo: 200, sw8: 0.64, h7: 0.15, h6: 0.8, hV7: 0.9, hDom7: 0.3, h9: 0.3, hBlues: 0.15, hSecDom: 0.5, hPrim: 0, mFifth: 0.9, bFour: 1, bAlt: 0, bWalk: 0.8, bKick: 0, sRim: 0, hDens: 0.66, hRide: 0.4, hSpang: 1,
  mDens: 0.7, mArp: 0.4, mBlue: 0.4, mPenta: 0.45, mChord: 0.8, cFour: 1, c8: 0.1, cLen: 0.2, cBack: 0, fArch: 'jam*2|aaba*2|song', hChords: 5 });
g('outlaw', 'Outlaw country', 'country', { tempo: 110, sw8: 0.5, lag: 0.3, kFloor: 0.8, b8: 0.5, bAlt: 0.5, bFifth: 0.7, bKick: 0.6, c8: 0.6, cBack: 0.5, mBlue: 0.5, mDens: 0.4, mRest: 0.5, scale: 'mixo', hPrim: 0.45, xDrive: 0.25, vDrums: 0.7, fMinutes: 3.2 });
g('popcountry', 'Pop country', 'country', { tempo: 124, sw8: 0.5, kThree: 0.8, kAnt: 0.3, hDens: 0.8, pTamb: 0.4, pShaker: 0.4, b8: 0.55, bAlt: 0, bFifth: 0.3, bWalk: 0.15, bKick: 0.7, c8: 0.8, c16: 0.4, cLen: 0.6, cBack: 0.2, cPad: 0.4, hChords: 4, hPerBar: 1, hLoop: 4, hPrim: 0.4, mThird: 0.1, hDom: 0.7, hLift: 0.2, mRange: 0.4,
  xDrive: 0.3, xRev: 0.35, xDelay: 0.2, fContrast: 0.8, fThemes: 3, fPhrase: 16, fMinutes: 3.7, vDrums: 0.8, sRim: 0.25, sClap: 0.2 });
g('celtic', 'Celtic (jig)', 'country', { tempo: 175, meter: '6/8', sw8: 0.55, dPres: 0, pHand: 0.8, vPerc: 0.7, mDens: 0.55, mSync: 0.05, mStepw: 0.7, mPenta: 0.4, mRange: 0.35, mOrn: 0.8, mSeq: 0.1, mRest: 0.05, mMotif: 0.8, mBlue: 0, c8: 0.8, cArp: 0.4, cStrum: 0.5, cLen: 0.5, cBack: 0.2, cDown: 1, cHet: 0.3, hSus: 0.25, hPower: 0.45,
  bPres: 0.2, bFour: 0.5, bAlt: 0, bPedal: 0.5, scale: 'major', hChords: 4, hTonic: 0.95, hPrim: 0.25, mStep: 0.5, mFifth: 0.5, mThird: 0.3, hDom: 0.4, hClose: 0.7, hPerBar: 1, cPad: 0.15, fArch: 'tune', fSet: 2.5, fMinutes: 3.5, fContrast: 0.2 });
g('polka', 'Polka', 'country', { tempo: 126, sw8: 0.5, kFour: 1, kFloor: 1, sBack: 0, sEuc: 1, timeline: 'offbeat', hDens: 0.66, bFour: 1, bKick: 0, bLen: 0.3, cOff8: 1, cDown: 0, cBack: 0, c8: 0, cLen: 0.15, mDens: 0.75, mStepw: 0.7, mArp: 0.5, mOrn: 0.3, mRest: 0.2, mPenta: 0.2, mBlue: 0, mFifth: 0.9, mPlagal: 0.5, hDom: 1, hPerBar: 1,
  fArch: 'tune*2|song', fThemes: 3, fMinutes: 2.2, hLift: 0.5, fLayer: 0.1, fFade: 0 });
g('klezmer', 'Klezmer', 'country', { tempo: 138, sw8: 0.5, scale: 'hijaz', kFloor: 0.9, sBack: 0.2, sEuc: 0.95, timeline: 'bulgar*2|offbeat', hOff: 0.8, hRide: 0.3, pEuc: 0.3, bFour: 0.95, bEuc: 0.1, bKick: 0.3,
  cOff8: 1, cBack: 0, cDown: 0, c8: 0, cLen: 0.15, mDens: 0.4, mSync: 0.1, mRest: 0.25, mOrn: 1, mStepw: 0.85, mSeq: 0.4, mRange: 0.35, mPenta: 0.1,
  hPerBar: 1, hChords: 3, hTonic: 1, hPrim: 0.3, hClose: 0.6, mStep: 0.6, mFifth: 0.6, fArch: 'tune', fThemes: 3, fMinutes: 3.2, fContrast: 0.3, fLayer: 0.05, fFade: 0 });
g('zydeco', 'Zydeco', 'country', { tempo: 160, sw8: 0.58, kFloor: 0.6, kOff8: 0.45, sRim: 0.1, pShaker: 1, hDens: 0.3, c8: 0.35, cAnt: 0.5, cLen: 0.3, cOff8: 0.75, cBack: 0.3, mDens: 0.7, mBlue: 0.6, mRep: 0.4, mMotif: 0.8, b8: 0.6, bAlt: 0, bFifth: 0.7, bWalk: 0.5, bKick: 0.5, scale: 'bluesmaj', hBlues: 0.4, hDrone: 0.35, hDom7: 0.6, hSecDom: 0.05, hChords: 2.5, hLift: 0, hContrast: 0.2,
  xDrive: 0.2, vDrums: 0.75, fArch: 'song*2|jam', fThemes: 1.4, fMinutes: 3.5 });
g('norteno', 'Norteño / Tex-Mex', 'country', { tempo: 112, sw8: 0.5, kFour: 1, kFloor: 1, sBack: 0, sEuc: 1, timeline: 'offbeat', sRim: 0.2, hOff: 0.9, hDens: 0.66, bFour: 1, bLen: 0.35, bKick: 0, cOff8: 1, cDown: 0, cBack: 0, c8: 0, cLen: 0.15, cReg: 0.25,
  mDens: 0.75, mOrn: 0.6, mArp: 0.5, mStepw: 0.7, mChord: 0.8, mPenta: 0.1, mBlue: 0, mFifth: 0.9, hV7: 0.8, hDom: 1, fMinutes: 2.9, fKick: 0.9, fLayer: 0.05, fFade: 0.05 });
g('shanty', 'Sea shanty', 'country', { tempo: 108, meter: '4/4*3|6/8*2', sw8: 0.5, human: 0.5, dPres: 0, kFloor: 0.8, sClap: 0.6, hDens: 0, pHand: 0.4, mDens: 0.4, mSync: 0.1, mRange: 0.2, mRest: 0.7, mRep: 0.3, mStepw: 0.8, mPenta: 0.5, mMotif: 0.9, mOrn: 0.1, mBlue: 0, cDown: 1, c8: 0.4, cLen: 0.7, cBack: 0.2, cPres: 0.4, bPres: 0.4, bAlt: 0,
  hPerBar: 1, mStep: 0.2, hDom: 0.8, hClose: 0.8, hSecDom: 0, cPad: 0.3, fThemes: 1.5, fMinutes: 2.2 });

// =====================================================================================================
// Five of the ten styles are sung in minor keys and five in major; the family is minor, and a major style says so itself.
// hBorrow is 0 for the minor ones, where it could only add a major flat II. The kick on all four beats is a share of
// themes (kFloor), never a middling kFour, which leaves random beats out. Checked style by style against written
// sources: docs/genome/pop.md.
fam('pop', 'Pop / synth', 305, {
  tempo: 118, human: 0.1,
  kThree: 0.7, kAnt: 0.3, sClap: 0.4, hDens: 0.9, hOpen: 0.25, hAcc: 0.4, dFill: 0.4, dTom: 0.6, dCrash: 0.5,
  b8: 0.9, bOct: 0.5, b16: 0.15, bAnt: 0.2, bKick: 0.3, bLen: 0.45, bReg: 0.3,
  scale: 'minor', hLoop: 4, hChords: 4, mStep: 0.5, mThird: 0.5, mPlagal: 0.4, mFifth: 0.3, hDom: 0.3, hBorrow: 0, h7: 0.2, hSus: 0.2,
  cDown: 0.7, c8: 0.4, cAnt: 0.4, cArp: 0.5, cLen: 0.4, cPad: 0.6, cVoice: 0.4,
  mPres: 0.9, mDens: 0.5, mStepw: 0.75, mPenta: 0.4, mMotif: 0.8, mRest: 0.35, mSync: 0.35, xRev: 0.4, xDelay: 0.25,
  fArch: 'song', fThemes: 3, fContrast: 0.7, fBreak: 0.3, fMinutes: 4
});
g('girlgroup', '60s girl-group pop', 'pop', { tempo: 128, human: 0.35, kThree: 0.8, kAnt: 0.3, pTamb: 0.7, pShaker: 0.55, sClap: 0.6, xRev: 0.9, xDelay: 0.1, b8: 0.25, bKick: 0.7, bAnt: 0.3, bOct: 0.1, c8: 0.9, cLen: 0.75, cArp: 0.1, cPad: 0.7, mStepw: 0.8, mDens: 0.45, mRange: 0.4, mPenta: 0.25,
  scale: 'major', mThird: 0.5, mFifth: 0.8, mPlagal: 0.5, hTonic: 0.8, hDom: 0.9, hLoop: 8, hSecDom: 0.15, hBorrow: 0.05, hLift: 0.3, h7: 0.1, hDens: 0.4, hOpen: 0.1, dCrash: 0.15, dTom: 0.8,
  fArch: 'song*3|aaba*2', fThemes: 2, fMinutes: 2.4, fFade: 0.7 });
g('yachtrock', 'Yacht rock', 'pop', { tempo: 100, sw16: 0.54, human: 0.25, kAnt: 0.5, kThree: 0.4, sGhost: 0.4, sRim: 0.2, sClap: 0, hDens: 1, b16: 0.3, b8: 0.4, bAnt: 0.6, bKick: 0.7, bChord: 0.3, bLen: 0.5, bOct: 0.2, cAnt: 0.6, c16: 0.2, cLen: 0.5, cArp: 0.1, h7: 0.85, h9: 0.8, hSus: 0.6, hSecDom: 0.3, mFifth: 0.7, mThird: 0.4, hBorrow: 0.3, hPerBar: 2, hChords: 6, scale: 'major', mDens: 0.45, mOrn: 0.3, cPad: 0.4, pShaker: 0.5, pConga: 0.5, xRev: 0.35, fFade: 0.5 });
g('synthpop', 'Synth-pop', 'pop', { hAeol: 0.4, tempo: 124, kFloor: 0.6, kThree: 0.9, bOct: 0.75, mFifth: 0.55, mPlagal: 0.25, mThird: 0.4, hDom: 0.1 });
g('citypop', 'City pop', 'pop', { tempo: 108, sw16: 0.53, human: 0.2, kAnt: 0.38, kFloor: 0.3, sGhost: 0.3, sClap: 0.2, hDens: 1, hOpen: 0.3, b16: 0.4, b8: 0.4, bAnt: 0.6, bKick: 0.6, bLen: 0.4, c16: 0.55, cAnt: 0.7, cLen: 0.25, cArp: 0.1, h7: 1, h9: 0.9, mFifth: 0.8, hTonic: 0.2, hSecDom: 0.5, hBorrow: 0.1, hChords: 6, scale: 'major', mOrn: 0.3, cPad: 0.5, pShaker: 0.4 });
g('eurodance', 'Eurodance', 'pop', { fChain: 0, hAeol: 0.5, tempo: 132, kFour: 1, kAnt: 0.1, kOff8: 0, sClap: 1, hOff: 1, hOpen: 0.9, hDens: 0.66, pTamb: 0.3, pShaker: 0.35, pConga: 0.3, dTom: 0.3, bOff8: 1, b8: 0, bDown: 0, bKick: 0.1, bOct: 0.65, bFifth: 0.15, bLen: 0.35, cAnt: 0.7, c16: 0.3, cLen: 0.3, cArp: 0.45, mDens: 0.6, mRep: 0.4, mMotif: 0.95, mStepw: 0.7, mRange: 0.35,
  mStep: 0.9, mPlagal: 0.25, hDom: 0.1, hChords: 3.5, hSame: 0.5, xPump: 0.2, fArch: 'song*3|track', fContrast: 0.8, fMinutes: 3.7 });
g('kpop', 'K-pop', 'pop', { tempo: 122, kAnt: 0.5, kFloor: 0.6, kThree: 0.3, sClap: 0.7, sHalf: 0.2, hDens: 1, hRoll: 0.4, hOpen: 0.3, b8: 0.5, b16: 0.3, bAnt: 0.5, bKick: 0.7, bOct: 0.4, cAnt: 0.7, c16: 0.3, cArp: 0.3, h7: 0.6, h9: 0.4, hSecDom: 0.3, hChords: 5, mDens: 0.6, mRep: 0.3, mSync: 0.6, mLong: 0.15, mRest: 0.2,
  cPad: 0.5, xPump: 0.45, xDrive: 0.25, fContrast: 1, fBreak: 0.6, hLift: 0.5, fMinutes: 3.3 });
g('hyperpop', 'Hyperpop', 'pop', { tempo: 128, dyn: 0.2, xDrive: 0.9, xLofi: 0.4, xBright: 0.9, xRev: 0.25, xPump: 0.35, kAnt: 0.45, kFloor: 0.5, kThree: 0.2, kOff8: 0.2, sClap: 0.8, sAnt: 0.2, hDens: 1, hRoll: 0.8, pHand: 0.35, b8: 0.3, bKick: 0.5, bLen: 0.8, bAnt: 0.5, cArp: 0.7, c16: 0.7, cLen: 0.25,
  mDens: 0.5, mRep: 0.4, mOrn: 0.5, mReg: 0.65, mRange: 0.3, scale: 'major', mStep: 0.65, mThird: 0.3, mFifth: 0.5, hTonic: 0.25, hDom: 0.6, hBorrow: 0.1, fContrast: 1, fBreak: 0.7, dVar: 0.7, fMinutes: 2.6 });
g('vaporwave', 'Vaporwave', 'pop', { vBass: 1, tempo: 82, xLofi: 1, xRev: 0.8, xDelay: 0.45, xDrive: 0.25, xBright: 0.25, sw16: 0.52, human: 0.2, lag: 0.3, kThree: 0.6, kAnt: 0.4, sClap: 0.3, b16: 0.2, b8: 0.4, bAnt: 0.5, bOct: 0.4, cAnt: 0.6, cLen: 0.6, cArp: 0.1, h7: 1, h9: 0.9, mFifth: 0.7, hBorrow: 0.1, scale: 'major', mDens: 0.35, mMotif: 1, mOrn: 0.2, cPad: 0.7,
  fArch: 'through*3|track', fThemes: 1, fBreak: 0.05, fContrast: 0.3, fLayer: 0.6, fMinutes: 3.2, dVar: 0.05, dFill: 0.1 });
g('chiptune', 'Chiptune', 'pop', { tempo: 150, human: 0, dyn: 0.2, kAnt: 0.2, sClap: 0, hDens: 0.85, b8: 0.7, bOct: 0.3, b16: 0.3, bReg: 0.9, cArp: 1, c16: 0.5, c8: 0.5, cLen: 0.15, cPad: 0, mDens: 0.45, mArp: 0.2, mRep: 0.35, mOrn: 0.4, mSeq: 0.4, mStepw: 0.7, mRange: 0.7, mStep: 0.6, mPlagal: 0.4, xRev: 0.1, xDelay: 0.2, xLofi: 0.3, fMinutes: 2.4 });
g('synthwave', 'Synthwave', 'pop', { fChain: 0.3, hAeol: 0.8, tempo: 110, human: 0.05, dyn: 0.25, kFloor: 0.7, kThree: 1, kAnt: 0.1, sClap: 0.5, hDens: 1, hOpen: 0.2, dTom: 0.9, dFill: 0.5, b8: 1, b16: 0, bOct: 0.3, bFifth: 0.1, bChord: 0.05, bWalk: 0, bChrom: 0, bLen: 0.4, cArp: 0.9, c16: 1, c8: 1, cLen: 0.3, cPad: 0.9, vPad: 0.6, mLong: 0.5, mDens: 0.4,
  mStep: 0.8, mThird: 0.9, mFifth: 0.05, mPlagal: 0.2, hDom: 0, hLift: 0, hSame: 0.5, xRev: 0.6, xDelay: 0.35, xDrive: 0.25, xPump: 0.4, fArch: 'song|track', fThemes: 2, fContrast: 0.5, fLayer: 0.7, fFade: 0.5 });

// =====================================================================================================
// Ten kinds of music that share little but a quiet or absent drum kit, so the family holds only what most of them can
// inherit: slow harmony (a chord every two bars, four to a loop), long songs, plain major. What defines a style is on its
// own line. Rags and marches are counted with two bars of 2/4 (or cut time) in one of ours, so their 16-bar strain is 8
// bars here; a waltz is counted in quarter notes, and minimalism's fast pulse is the sixteenths.
// Checked style by style against written sources: docs/genome/ambient.md.
fam('ambient', 'Ambient / classical', 185, {
  tempo: 70, human: 0.5, dyn: 0.6,
  dPres: 0,
  bPres: 0.3, b8: 0, bLen: 1, bPedal: 0.6, bAnt: 0, bKick: 0, bReg: 0.2,
  scale: 'major', hPerBar: 0.5, hLoop: 8, hChords: 3, mStep: 0.6, mThird: 0.6, mFifth: 0.1, mPlagal: 0.4, hDom: 0, hBorrow: 0, h7: 0.5, h9: 0.5, hSus: 0.6, hTonic: 0.5,
  cDown: 0.8, c8: 0, cAnt: 0, cLen: 1, cPad: 1, cArp: 0.2, cVoice: 0.9, cStrum: 0.6, cPres: 0.7,
  mPres: 0.6, mDens: 0.18, mLong: 0.9, mRest: 0.7, mStepw: 0.6, mPenta: 0.6, mMotif: 0.5, mSync: 0.2, xRev: 0.9, xDelay: 0.6, xBright: 0.4, vPad: 0.8, vLead: 0.5,
  fArch: 'through', fThemes: 2, fLayer: 0.8, fContrast: 0.3, fBreak: 0.2, fFade: 1, fMinutes: 4
});
g('ambient', 'Ambient', 'ambient', { rubato: 0.5, bPres: 0.45, modes: 'major*6|minor*3|mixo*2|phrygian', hDrone: 0.55, mPlagal: 0.8, mStep: 0.35, h7: 0.55, h9: 0.6,
  mStepw: 0.75, mChord: 0.75, mRange: 0.2, mReg: 0.65, mMotif: 0.85, fThemes: 1, fContrast: 0.1 });
g('drone', 'Drone', 'ambient', { tempo: 60, rubato: 0.7, hDrone: 1, hPerBar: 0.125, hChords: 1, hPower: 0.35, h7: 0.4, cPres: 0.2, mPres: 0.25, mDens: 0.05, mLong: 1, mRange: 0.25, bPres: 0.8, bPedal: 1,
  scale: 'shang', xRev: 1, fThemes: 1, fLayer: 1 });
g('berlin', 'Berlin school', 'ambient', { tempo: 112, human: 0.05, bPres: 1, bSeq: 1, b8: 1, b16: 0.6, bOct: 0.6, bChord: 0.5, bLen: 0.3, bPedal: 0.1, cArp: 1, c16: 0.9, c8: 1, cLen: 0.25, cPres: 1, cPad: 0.9, mLong: 0.6, mDens: 0.25, mPres: 0.6, mOrn: 0.2, scale: 'dorian', hPerBar: 0.125, hChords: 2, mStep: 0.7, h7: 0.4, h9: 0.3, hSus: 0.2,
  dPres: 0.1, hDens: 0.9, kFour: 0.3, sBack: 0, xDelay: 0.8, xRev: 0.7, fLayer: 1 });
g('minimalism', 'Minimalism', 'ambient', { tempo: 104, human: 0.1, dyn: 0.3, meter: '4/4*2|6/8*2|3/4', pShaker: 0.2, cArp: 1, c8: 1, c16: 1, cLen: 0.3, cPres: 1, cCanon: 0.4, cEuc: 0.5, timeline: 'reich*3|euclid*2|bell68', eucK: 5, eucN: 8, cPad: 0.5, mPres: 0.9, mDens: 0.6, mEuc: 0.7, mRep: 0.2, mMotif: 1, mRest: 0, mSeq: 0, mArp: 0.6, mStepw: 0.5, mSync: 0.6, mLong: 0, mRange: 0.1, vLead: 0.6,
  bPres: 0.5, hPerBar: 0.25, hLoop: 16, hDrone: 0.35, mThird: 0.7, mStep: 0.5, h7: 0.7, h9: 0.6, xRev: 0.4, xDelay: 0.2, fPhrase: 16, fLayer: 1, fFade: 0.25 });
g('baroque', 'Baroque counterpoint', 'ambient', { tempo: 96, meter: '4/4*3|3/4*2|12/8', human: 0.2, dyn: 0.4, cArp: 0.25, cFour: 0.7, c8: 0.2, cDown: 1, cLen: 0.6, cPad: 0, cPres: 1, cCanon: 0.25, cVoice: 0.3, bFour: 0.3, b8: 0.9, bWalk: 0.9, bChord: 0.6, bLen: 0.6, bPres: 1, bPedal: 0, bReg: 0.9, mPres: 1, mDens: 0.65, mSeq: 0.9, mArp: 0.5, mStepw: 0.75, mOrn: 0.7, mRest: 0.1, mMotif: 0.8, mRange: 0.7, mLong: 0.05, mPenta: 0, vLead: 0.7,
  modes: 'major*3|minor*2', hPerBar: 2, hLoop: 16, hChords: 6, mFifth: 1, mThird: 0.3, hHome: 0.2, hHalf: 0.8, hClose: 1, hDom: 1, hSecDom: 0.5, h7: 0.4, h9: 0, hSus: 0.3, xRev: 0.45, xDelay: 0, fArch: 'tune*3|through', fPhrase: 16, fBare: 1, fPeak: 1, fFade: 0, fLayer: 0.2, fMinutes: 3 });
g('waltz', 'Classical waltz', 'ambient', { tempo: 180, meter: '3/4', human: 0.35, dyn: 0.8, rubato: 0.2, kAnt: 0, kOff8: 0, bPres: 1, bKick: 1, bLen: 0.2, bFifth: 0.6, bWalk: 0, bPedal: 0, cBack: 1, cDown: 0, cEarly: 0.8, cLen: 0.2, cPres: 1, cPad: 0.4, cArp: 0, cStrum: 0.1, cVoice: 0.4, mPres: 1, mDens: 0.4, mSync: 0.05, mStepw: 0.7, mArp: 0.5, mOrn: 0.4, mLong: 0.5, mSeq: 0.5, mRange: 0.8, mPenta: 0.1, mRest: 0.15, mMotif: 0.7, vLead: 0.7,
  hLoop: 16, hChords: 4, mFifth: 0.9, mPlagal: 0.8, mStep: 0.3, mThird: 0.2, hTonic: 0.8, hPrim: 0.4, hClose: 1, hDom: 1, hSecDom: 0.4, h7: 0.1, h6: 0.25, hV7: 0.9, h9: 0.2, hSus: 0, xRev: 0.5, xDelay: 0, fArch: 'tune', fPhrase: 16, fThemes: 3, fKick: 0.7, fContrast: 0.7, fFade: 0, fLayer: 0 });
g('ragtime', 'Ragtime', 'ambient', { tempo: 94, human: 0.2, bPres: 1, bFour: 1, bReg: 0.9, bFifth: 0.8, bOct: 0.5, bLen: 0.3, bWalk: 0.3, bPedal: 0, cOff8: 1, cDown: 0, cLen: 0.2, cPres: 1, cPad: 0, cArp: 0, cStrum: 0.1, cVoice: 0.2, mPres: 1, mDens: 0.53, mSync: 0.9, mArp: 0.2, mStepw: 0.6, mRep: 0.07, mOrn: 0.05, mRest: 0.15, mSeq: 0.4, mChord: 0.8, mRange: 0.7, mReg: 0.75, mLong: 0, mPenta: 0.2, vLead: 0.75,
  hPerBar: 2, hChords: 6, mFifth: 1, mPlagal: 1, mThird: 0.2, hTonic: 0.8, hHome: 0.8, hClose: 1, hDom: 1, hSecDom: 0.5, h7: 0.05, hV7: 0.8, h9: 0, hSus: 0, fArch: 'rag', fBreak: 0, fThemes: 3, xRev: 0.2, xDelay: 0, fKick: 1, fFade: 0, fLayer: 0, fContrast: 0.4, fMinutes: 3 });
g('march', 'March', 'ambient', { tempo: 120, meter: '4/4*3|12/8', human: 0.15, dPres: 1, sGhost: 0.7, sAnt: 0.1, sFour: 0.6, sBack: 0.3, sEuc: 1, timeline: 'offbeat', kThree: 1, kFour: 1, kAnt: 0, hDens: 0.35, dTom: 0, dCrash: 0.8, bPres: 1, bFour: 1, bAlt: 0.8, bFifth: 1, bLen: 0.35, bPedal: 0,
  cEuc: 1, cDown: 0, cLen: 0.2, cPres: 1, cPad: 0.2, cArp: 0, cStrum: 0, mPres: 1, mDens: 0.7, mStepw: 0.6, mArp: 0.6, mOrn: 0.3, mRep: 0.3, mSeq: 0.4, mChord: 0.8, mLong: 0.3, mRest: 0.3, mPenta: 0.1, vLead: 0.75,
  hPerBar: 1, hChords: 4, mFifth: 1, mThird: 0.1, hPrim: 0.4, hClose: 1, hDom: 1, hSecDom: 0.4, h7: 0, hV7: 0.8, h9: 0, hSus: 0, fArch: 'rag', fBreak: 1, fThemes: 3, hLift: 0, xRev: 0.35, xDelay: 0, fKick: 1, fFade: 0, fLayer: 0, fContrast: 0.8, fMinutes: 3, vDrums: 0.7 });
g('filmscore', 'Film-score ostinato', 'ambient', { tempo: 128, meter: '4/4*4|3/4', dyn: 1, human: 0.2, dPres: 0.5, kThree: 0.3, kAnt: 0.4, sBack: 0, hDens: 0.85, hTom: 1, hAcc: 0.8, dTom: 1, dFill: 0.8, pShaker: 0.3, pHand: 0.65, c16: 0.9, c8: 1, cLen: 0.2, cArp: 0.5, cAnt: 0.3, cPres: 1, cPad: 0.9, cVoice: 0.4, cStrum: 0.05, bDown: 1, b8: 0.6, bPedal: 0.4, bLen: 0.8, bPres: 1, mLong: 0.8, mDens: 0.2, mRange: 0.6, mMotif: 0.9, mPres: 0.5, vLead: 0.65, scale: 'minor', hChords: 4, hDrone: 0.35, mThird: 0.9, mStep: 0.6, hAeol: 0.7, hBorrow: 0.5, hDom: 0.1, h7: 0.2, h9: 0.2, hAdd: 0.25, hPower: 0.15, hSus: 0.3, xRev: 0.7, xDelay: 0.1, xDrive: 0.2,
  fArch: 'through|track', fLayer: 1, fContrast: 1, fPeak: 0.9, fBreak: 0.5, fFade: 0.05, fMinutes: 3 });
g('newage', 'New age', 'ambient', { tempo: 76, meter: '4/4*4|3/4', rubato: 0.35, dPres: 0.1, pHand: 0.2, cArp: 1, c8: 0.9, cLen: 0.8, cPres: 1, cPad: 0.8,
  mDens: 0.3, mLong: 0.6, mPenta: 0.65, mStepw: 0.8, mOrn: 0.3, mPres: 0.8, bPres: 0.5, modes: 'major*4|minor*2|majpent|mixo', hDrone: 0.32, hChords: 4, mPlagal: 0.7, mThird: 0.5, mStep: 0.4, hBorrow: 0.2, hAdd: 0.3, hDom: 0.2, xRev: 0.8,
  fArch: 'song|through', fFade: 0.6 });

// =====================================================================================================
// The family block is a drone (one chord, a pedal bass, no kit) and only some of the styles are: the others set their own
// chords, bass and kit. Styles with a named drum cycle play it through hand (kCyc: how often the kick and bass take its low
// strokes); their kThree, kAnt and kOff8 say the nearest thing the kick genes can, for blends. Where a style has several
// modes, modes draws one per song and scale stays at the commonest. Checked against written sources:
// docs/genome/modal.md.
fam('modal', 'Modal / odd-meter', 60, {
  tempo: 96, human: 0.45, dyn: 0.7,
  dPres: 0, pHand: 0.8,
  bPres: 0.4, bPedal: 1, b8: 0, bLen: 1, bKick: 0, bAnt: 0,
  scale: 'dorian', hDrone: 1, hChords: 1, hPerBar: 0.125, h7: 0, hDom: 0,
  cPres: 0.3, cPad: 0.8, cLen: 1, cDown: 1, c8: 0, cAnt: 0,
  mPres: 1, mDens: 0.6, mStepw: 0.9, mOrn: 0.8, mPenta: 0.2, mSeq: 0.4, mRange: 0.7, mBlue: 0.3, xRev: 0.5, vPerc: 0.9,
  fArch: 'through|jam', fThemes: 2, fLayer: 0.9, fContrast: 0.6, fMinutes: 3
});
g('raga', 'Raga with drone', 'modal', { tempo: 84, scale: 'lydian', mOrn: 1, mBlue: 0.6, mSeq: 0.6, fArch: 'through', fContrast: 1, fLayer: 1, pHand: 1, hPower: 1, hand: 'tintal', modes: 'lydian*3|mixo*2|dorian*2|phrygian*2|doubleharm|todi|marwa', fPeak: 1, fMinutes: 4 });
g('filmi', 'Bollywood (filmi)', 'modal', { tempo: 110, meter: '4/4*5|6/8*2', dPres: 0.4, kThree: 0.35, kFloor: 0.15, kCyc: 0.5, kAnt: 0.4, sBack: 0.6, sClap: 0.4, pHand: 1, hand: 'keherwa|dadra', pShaker: 0.5, pTamb: 0.4,
  cPad: 0.6, cPres: 0.8, c8: 0.4, cLen: 0.6, bPres: 1, bPedal: 0.2, b8: 0.4, bAnt: 0.4, bLen: 0.5, bKick: 0.5,
  hDrone: 0.2, hChords: 4, hPerBar: 1, hLoop: 4, mStep: 0.7, mPlagal: 0.5, hDom: 0.75, hV7: 0.6, hBorrow: 0.2, scale: 'minor', modes: 'minor*5|major*4|mixo', mOrn: 0.9, mRest: 0.5, mSeq: 0.5,
  fArch: 'refrain', fThemes: 3, fMinutes: 4, fKick: 0.6, vDrums: 0.6 });
g('bhangra', 'Bhangra', 'modal', { tempo: 88, sw16: 0.64, dPres: 0.8, kAnt: 0.32, kOff8: 0, kThree: 1, kCyc: 0.7, sBack: 0.6, sClap: 0.4, pHand: 1, hand: 'chaal', pTamb: 0.4, mReg: 0.8, mRange: 0.25, mRep: 0.5, mMotif: 1, mPenta: 0.6, mOrn: 0.6, bPres: 1, bPedal: 0.4, bKick: 0.8, bAnt: 0.5, bLen: 0.5,
  hDrone: 0.45, hChords: 2, hPerBar: 0.5, scale: 'mixo', cPres: 0.5, cAnt: 0.5, cLen: 0.4, cPad: 0.3, fArch: 'song*3|track', fThemes: 3, fKick: 0.6, xRev: 0.3, xDelay: 0.2 });
g('maqsum', 'Arabic pop (maqsum)', 'modal', { tempo: 110, pHand: 1, hand: 'maqsum*4|baladi', pTamb: 0.8, timeline: 'maqsum', kThree: 1, kAnt: 0.1, kCyc: 1, dPres: 0.75, sBack: 0.4, hDens: 0.45,
  scale: 'minor', modes: 'minor*7|hijaz|phrygian|major', hDrone: 0.1, hChords: 4, hPerBar: 0.5, hLoop: 8, hDom: 0.6, mStep: 0.9, bPres: 0.8, bPedal: 0.1, bKick: 1, bLen: 0.5, cPres: 0.9, cArp: 0.5, c8: 0.5, cLen: 0.5, cPad: 0.6,
  mOrn: 1, mStepw: 0.95, mSeq: 0.6, mRest: 0.5, mDens: 0.65, mRange: 0.35, mBlue: 0.5, fArch: 'song', fLayer: 0.4, fKick: 0.6, fMinutes: 4, fFade: 0.05, xRev: 0.45 });
g('aksak9', 'Turkish 9/8', 'modal', { tempo: 142, meter: '9/8', pHand: 1, hand: 'roman9*3|karsilama', pTamb: 0.5, kThree: 0.4, kCyc: 1, dPres: 0.2, hDens: 0, sBack: 0, scale: 'hijaz', modes: 'hijaz*3|minor*2|dorian|major', hDrone: 0.6, hChords: 2.5, mStep: 0.8, hPerBar: 0.5,
  mDens: 0.65, mOrn: 1, mSeq: 0.5, cPres: 0.7, c8: 0.8, cArp: 0.5, cLen: 0.3, cPad: 0.2, bPres: 0.45, bKick: 1, bFour: 0.6, bPedal: 0.3, bLen: 0.4, fArch: 'song|jam', fMinutes: 3.7 });
g('balkan7', 'Balkan brass 7/8', 'modal', { tempo: 140, meter: '7/8r*3|7/8', human: 0.3, dPres: 0.7, kFour: 0.9, sBack: 0.7, sGhost: 0.6, hDens: 0.3, dTom: 0.1, pHand: 0.2, bPres: 1, bFour: 1, bFifth: 0.9, bPedal: 0, bLen: 0.3,
  cOff8: 0.9, cDown: 0, cLen: 0.15, cPres: 1, cPad: 0, mDens: 0.7, mOrn: 0.9, mStepw: 0.85, mSeq: 0.6,
  scale: 'hijaz', modes: 'hijaz*4|harmonic|phrygian', hDrone: 0.2, hChords: 4, mStep: 0.7, mFifth: 0.5, hDom: 0.8, hPerBar: 1, fArch: 'song', fThemes: 3, xRev: 0.25, vDrums: 0.7 });
g('bulerias', 'Flamenco (bulerías)', 'modal', { tempo: 120, meter: 'buleria', dyn: 0.9, pHand: 0.6, pEuc: 1, timeline: 'groups*2|buleria7', c8: 0.9, c16: 0.3, cStrum: 0.9, cLen: 0.4, cAnt: 0.4, cPres: 1, cPad: 0,
  scale: 'hijaz', mStep: 1, mPlagal: 0.1, hAndal: 0.85, hBorrow: 0.8, hChords: 4, hDrone: 0, hPerBar: 2, hLoop: 4, hTonic: 0.7, mDens: 0.7, mOrn: 1, mSeq: 0.5, mSync: 0.45, mRep: 0.35, mRange: 0.5, mRest: 0.5, bPres: 0.2, bPedal: 0, xRev: 0.35, fArch: 'jam|song', fMinutes: 3.3 });
g('rumba68', 'Afro-Cuban 6/8', 'modal', { tempo: 120, meter: '12/8', pEuc: 1, timeline: 'bell68', pConga: 1, pHand: 0.8, pShaker: 0.7, vPerc: 1, bPres: 0.1, bEuc: 0.5, bPedal: 0.6, cPres: 0.1, cPad: 0,
  hDrone: 0.8, hChords: 1.5, mRest: 0.8, mPenta: 0.8, mRep: 0.4, mDens: 0.45, mMotif: 0.9, mSync: 0.7, mOrn: 0.3, fArch: 'through|jam', fLayer: 1, xRev: 0.3 });
g('gamelan', 'Gamelan-inspired', 'modal', { tempo: 84, human: 0.15, rubato: 0.12, pHand: 0.05, pColo: 0.4, bPres: 0.8, bPedal: 0.6, bColo: 0.4, bReg: 0.3, cPres: 1, cArp: 1, c16: 1, c8: 1, cLen: 0.3, cReg: 0.85, cAnt: 0.5, cEuc: 0.5, cPad: 0.2, cHet: 0.45, cHetDens: 0.8,
  timeline: 'euclid', eucK: 5, eucN: 16, mDens: 0.4, mSync: 0.35, mStepw: 0.8, mLong: 0.3, mRep: 0.2, mMotif: 0.9, mOrn: 0.25, mPenta: 1, mBlue: 0,
  scale: 'majpent', modes: 'majpent*4|minpent|pelog', hDrone: 0.6, hChords: 3, hPerBar: 0.5, hLoop: 8, hTonic: 0.9, h6: 0.6, xRev: 0.6, fArch: 'through', fContrast: 0.8, fFade: 0.05 });

// =====================================================================================================
// Traditional Asian music. What these share, and what the Western-default genome has no word for, is written as
// genes of its own: the comping instrument playing the tune too, each its own way (heterophony), gongs that mark
// a long cycle rather than a backbeat (colotomy), free time, tone clusters for the mouth organs, and tunings that
// are not twelve equal steps. The instruments are the Bronze gamelan, the Silk & Bamboo solo voices, the Skins
// percussion and the Asian Pluck presets, all synthesized.
// The East Asian block says only what nearly all sixteen share: one line or several versions of it over no chords (a blend
// gets a bare fifth), no bass, no pad, no kit, and a hand drum only where a style names its cycle (hand). Styles that
// quicken as they go say so in accel, and tempo is then the middle of the range. Hand cycles are listed slowest first.
// Checked against written sources: docs/genome/eastasia.md.
fam('eastasia', 'East Asian traditional', 220, {
  tempo: 84, human: 0.35, dyn: 0.7, rubato: 0.15,
  dPres: 0, pHand: 0, vPerc: 0.8,
  bPres: 0, bPedal: 0.5, bLen: 0.9, b8: 0, bKick: 0, bAnt: 0,
  scale: 'majpent', hDrone: 0.8, hChords: 1.5, hPerBar: 0.25, h7: 0, hDom: 0, hTonic: 0.8, mFifth: 0.2, mPlagal: 0.5, mStep: 0.4, hPower: 1, hLift: 0,
  cPres: 0.7, cHet: 0.8, cHetDens: 0.6, cPad: 0, cLen: 0.5, c8: 0, cAnt: 0,
  mPres: 1, mDens: 0.5, mStepw: 0.75, mPenta: 1, mOrn: 0.6, mMotif: 0.7, mSeq: 0.3, mLong: 0.4, mRest: 0.5, mChord: 0.3, mSync: 0.15,
  xRev: 0.4, fArch: 'through|song', fThemes: 2, fLayer: 0.6, fContrast: 0.5, fMinutes: 4, fFade: 0
});
g('gagaku', 'Gagaku (Japanese court)', 'eastasia', { tempo: 40, human: 0.8, rubato: 0.35, accel: 0.35, dyn: 0.3, hand: 'hayayohyoshi', pHand: 0.15, cycle: 4, bPres: 0.8, bLen: 0.2, bPedal: 0.6, cHet: 1, cHetDens: 0.2, cReg: 1, cPad: 1, cPadReg: 0.8, cCluster: 1, vPad: 0.7,
  scale: 'dorian', modes: 'dorian*2|mixo', hDrone: 0, hPower: 0, hPerBar: 1, hChords: 3, hBorrow: 0, mDens: 0.3, mLong: 0.85, mHold: 0.8, mStepw: 0.8, mPenta: 0.6, mOrn: 0.7, mRest: 0.35, mReg: 1, mRange: 0.15, xRev: 0.55, fArch: 'tune', fThemes: 3, fBare: 1, fLayer: 0, fContrast: 0.1, fPeak: 0.5 });
g('honkyoku', 'Shakuhachi honkyoku', 'eastasia', { tempo: 52, rubato: 1, cPres: 0, scale: 'miyakobushi', modes: 'own*4|minpent|shang',
  mDens: 0.22, mLong: 1, mHold: 0.6, mRest: 0.85, mOrn: 0.8, mStepw: 0.85, mMotif: 0.5, xRev: 0.6, fArch: 'through', fLayer: 0, fPeak: 0.4 });
g('sokyoku', 'Koto (sōkyoku)', 'eastasia', { tempo: 88, rubato: 0.3, accel: 0.5, bFour: 0.4, bLen: 0.5, bPedal: 0.4, cPres: 0.45, cHet: 1, cHetDens: 0.8, scale: 'miyakobushi', mDens: 0.48, mEven: 0.8, mStepw: 0.65, mOrn: 0.3, xRev: 0.35, fArch: 'through', fPhrase: 12, fLayer: 0 });
g('minyo', "Min'yō (Japanese folk)", 'eastasia', { tempo: 106, sw8: 0.62, rubato: 0, human: 0.3, dPres: 0.7, kDown: 1, kThree: 0.95, kAnt: 0.2, sBack: 0.7, sGhost: 0.3, hDens: 0.4, dFill: 0.5, dTom: 1, dCrash: 0, pHand: 0.4, pBell: 0.5, cPres: 1, cHet: 0.75, cHetDens: 0.75, scale: 'minpent', modes: 'minpent*4|shang*2|zhi*2|majpent|miyakobushi',
  mDens: 0.6, mOrn: 0.7, fArch: 'refrain*2|song', fThemes: 1, fBreak: 0.05, fMinutes: 3.3 });
g('kumidaiko', 'Taiko drumming (kumi-daiko)', 'eastasia', { tempo: 126, meter: '4/4*4|12/8', rubato: 0, human: 0.2, dPres: 1, kDown: 1, kFour: 0, kFloor: 0.7, kThree: 1, kAnt: 0.3, kOff8: 0.2,
  sBack: 0.15, sFour: 0.5, sGhost: 0.3, sAnt: 0.1, hDens: 0.66, hAcc: 0.8, hTom: 0.5, dFill: 1, dTom: 1, dCrash: 0.8, dVar: 0.5, pHand: 0.5, hand: 'horsebeat*2|doko*2|matsuri|dongo', pBell: 0.6, vDrums: 1,
  cPres: 0, mPres: 0.3, scale: 'zhi', mDens: 0.5, fArch: 'track*3|jam', fContrast: 1, fLayer: 1, fBreak: 0.6, fRiddim: 0.7, fChain: 0, fPeak: 0.7 });
g('sizhu', 'Jiangnan sizhu (silk and bamboo)', 'eastasia', { tempo: 56, rubato: 0.12, accel: 0.5, pEuc: 0.5, timeline: 'euclid', eucK: 1, eucN: 16, cPres: 1, cHet: 1, cHetDens: 0.85, scale: 'majpent', mDens: 0.65, mOrn: 0.7, mStepw: 0.8, mMotif: 0.8, mRest: 0.25, fArch: 'through*2|tune', fPeak: 0.7 });
g('guqin', 'Guqin', 'eastasia', { tempo: 72, rubato: 0.6, accel: 0.15, dyn: 0.5, cPres: 0.15, cHet: 1, cHetDens: 0.1, cReg: 0.1, scale: 'majpent', modes: 'majpent*5|shang|zhi',
  mDens: 0.45, mLong: 0.6, mRest: 0.7, mOrn: 0.7, mRep: 0.25, mReg: 0.15, mRange: 0.8, xRev: 0.45, fArch: 'through*3|refrain', fThemes: 3, fLayer: 0 });
g('jingju', 'Peking opera (jingju)', 'eastasia', { tempo: 80, rubato: 0.2, accel: 0.5, dPres: 0, pHand: 0.5, hand: 'changchui*2|shanchui*2|jijifeng', pLink: 1, kDown: 1, kThree: 1, kAnt: 0, sBack: 1, sGhost: 0.8, sAnt: 0.1,
  hDens: 0.4, hAcc: 0.6, hOpen: 0.3, dCrash: 1, dFill: 0.9, dTom: 0.2, cHet: 1, cHetDens: 0.85, scale: 'majpent', modes: 'majpent*3|shang*2|zhi*2', mPenta: 0.85, mDens: 0.65, mRest: 0.15, mReg: 0.7, mOrn: 0.8, fArch: 'through*2|song', fKick: 0.8, fLayer: 0.2, fPeak: 0.4, fContrast: 0.9 });
g('chuida', 'Chinese winds and gongs (chuida)', 'eastasia', { tempo: 120, sw16: 0.54, accel: 0.5, dyn: 0.35, dPres: 0.85, kDown: 1, kFour: 0.6, kCyc: 1, hand: 'yanggao', pLink: 1, sBack: 0.1, sGhost: 0.5, hDens: 0.35, hOpen: 0.4, dCrash: 0.9, dFill: 0.8, pColo: 0.6, cycle: 2, cPres: 0.8, cHet: 1, cHetDens: 0.4, cReg: 0.35, cLen: 0.85, cDown: 1, c8: 0.3,
  modes: 'own*2|minpent*2|zhi|shang', mDens: 0.7, mOrn: 0.8, mRep: 0.3, mSync: 0.45, mRest: 0.15, mHold: 0.8, mRange: 0.7, xRev: 0.2, fArch: 'song|through', fRiddim: 1, fPeak: 0.8 });
g('erhuballad', 'Erhu ballad', 'eastasia', { tempo: 58, rubato: 0.4, bPres: 0.8, bPedal: 0.2,
  scale: 'minor', modes: 'zhi*3|major*3|minor*3', hDrone: 0.2, hPower: 0, hChords: 4, hPerBar: 0.5, hLoop: 8, h7: 0.3, hDom: 0.4, mFifth: 0.4, mStep: 0.5, hLift: 0.1, cHet: 0, cArp: 1, c8: 0.8, cLen: 0.7, cPad: 0.8, mDens: 0.45, mLong: 0.6, mOrn: 0.85, mPenta: 0.9, mChord: 0.6, mRange: 0.7, fArch: 'through*2|song', fPeak: 0.4, fKick: 0.5, fFade: 0.2, xRev: 0.45 });
g('sanjo', 'Sanjo (Korean solo with janggu)', 'eastasia', { tempo: 90, meter: '12/8*2|3/4', rubato: 0.25, accel: 0.5, hand: 'jungmori*3|jungjungmori2|jungjungmori*2|jajinmori2|jajinmori*2', pHand: 0.6, kDown: 1, kThree: 0.9, sBack: 0, sEuc: 1, timeline: 'jajin',
  hDens: 0, dFill: 0.3, dCrash: 0, cPres: 0, scale: [1, 0, 0.45, 1, 0, 1, 0, 1, 0, 0, 1, 0], modes: 'own*5|zhi*2|shang|majpent', mDens: 0.6, mSync: 0.3, mOrn: 1, mBlue: 0.5, xRev: 0.2,
  fArch: 'through', fThemes: 3, fPeak: 1, fContrast: 0.7, fLayer: 0.3 });
g('samulnori', 'Samulnori (Korean percussion)', 'eastasia', { tempo: 120, meter: '12/8*3|4/4', rubato: 0, human: 0.3, accel: 0.45, dyn: 0.9, dPres: 1, kDown: 1, kThree: 0.8, kAnt: 0.4, kFloor: 0.4, kCyc: 0.9, kEuc: 0.6,
  hand: 'bangilgunak|dadeuraegi|yeongsan|hwimori2|byeoldalgeori*2|ssangjinpuri*2|ssangjinpuri2*2', sBack: 0, sEuc: 1, timeline: 'jajin*2|groups', sGhost: 0.5, sAnt: 0.4, hDens: 0.9, hAcc: 0.7, hOpen: 0.3, dFill: 1, dTom: 0.8, dCrash: 0.9, dVar: 0.5, pColo: 0.8, cycle: 1, pHand: 0.6,
  vDrums: 1, cPres: 0, mPres: 0.1, scale: 'zhi', fArch: 'through', fThemes: 3, fPeak: 0.9, fBreak: 0, fContrast: 1, fLayer: 0 });
g('minyokr', 'Korean folk song (minyo)', 'eastasia', { tempo: 132, meter: '9/8c*3|6/8*2', timeline: 'semachi', hand: 'semachi|gutgeori6', dPres: 0.1, pHand: 0.7, kDown: 1, kThree: 0, sBack: 0, sEuc: 1, hDens: 0, dFill: 0.3, dCrash: 0, cPres: 1, cHet: 1, cHetDens: 0.5, scale: 'zhi', modes: 'own*3|majpent*2|gyemyeon*2|yukjabaegi*2|shang', mDens: 0.35, mRest: 0.3, mOrn: 0.9, mBlue: 0.4,
  fArch: 'refrain*2|song', fInter: 0, fPeak: 0.25, fMinutes: 3.5 });
g('jeongak', 'Jeongak (Korean court)', 'eastasia', { tempo: 40, meter: '12/8*3|3/4', rubato: 0.4, accel: 0.25, hand: 'taryeong*2|gagok*2|dodeuri', pHand: 0.2, bPres: 0.4, bPedal: 0.8, cHet: 1, cHetDens: 0.3, cReg: 0.3, scale: 'shang', modes: 'own*3|minpent*2|zhi*2', mDens: 0.25, mLong: 0.9, mHold: 0.8, mRest: 0.2, mOrn: 0.8, mStepw: 0.85, fArch: 'through', fPeak: 0.7, fLayer: 0.2, xRev: 0.5 });
g('mongol', 'Mongolian (morin khuur)', 'eastasia', { tempo: 120, meter: '4/4*5|3/4', rubato: 0.1, accel: 0.15, pHand: 0.1, timeline: 'gallop', bPres: 0.8, bPedal: 1, cHet: 0.3, cHetDens: 0.35, cPres: 1, c8: 1, cEuc: 0.95, cAnt: 0.1, cLen: 0.4,
  scale: 'minpent', modes: 'own*3|zhi*2|majpent*2', hDrone: 1, mDens: 0.55, mOrn: 0.6, mLong: 0.5, mStepw: 0.62, mRange: 0.65, mMotif: 0.85, cPad: 0.3, fArch: 'song|through', fThemes: 1.4, fPeak: 0.4, fMinutes: 2.6 });
g('tibetan', 'Tibetan ritual', 'eastasia', { tempo: 52, rubato: 0.5, pColo: 0.1, cycle: 2, hand: 'thengrkang', pHand: 0.1, bPres: 1, bPedal: 1, bLen: 1, bKick: 0.4, bOct: 0.5, bFifth: 0.4, bChord: 0, bWalk: 0, bChrom: 0, cPres: 0, cPad: 0.9, cPadReg: 0, mPres: 0.4, scale: 'minpent', mDens: 0.35, mLong: 0.7, mHold: 0.8, mRest: 0.15, mOrn: 0.85, mRange: 0, fArch: 'through', fLayer: 0.2, fContrast: 0.8, xRev: 0.6 });

// South Asian traditional music has no chords: one tune over a tonic and fifth that a tanpura plucks (the tanpura preset
// plays its own figure, whatever the comp genes say), a drum that keeps a named cycle (hand), no bass player and no
// harmonium except where a style sets one (cPad). Songs do not fade or change key, and most build to their end. Where a
// performance speeds up, tempo is the middle of the whole range and accel its width; it stays at 0.4 or less where a
// song may draw between cycles, because above that a song moves through two or three and the drummer would change theka mid-song.
// raga (in modal) is the slow gat; hindustani is the medium and fast one. Checked against written sources:
// docs/genome/southasia.md.
fam('southasia', 'South Asian traditional', 110, {
  tempo: 92, human: 0.4, dyn: 0.7, rubato: 0.1,
  dPres: 0, pHand: 1, vPerc: 0.9, cycle: 4,
  bPres: 0, bPedal: 1, bLen: 1, b8: 0, bKick: 0, bAnt: 0,
  scale: 'lydian', hDrone: 1, hChords: 1, hPerBar: 0.125, h7: 0, hDom: 0, hPower: 1, hLift: 0, cPres: 1, cArp: 1, c8: 0.12, c16: 0, cLen: 1, cAnt: 0, cReg: 0.3, cHet: 0, cPad: 0,
  mPres: 1, mDens: 0.6, mStepw: 0.85, mOrn: 1, mBlue: 0.4, mSeq: 0.5, mRange: 0.8, mPenta: 0.15, mMotif: 0.6, mChord: 0.3, xRev: 0.4, fArch: 'through', fLayer: 1, fContrast: 0.8, fThemes: 2, fMinutes: 4, fPeak: 1, fFade: 0
});
g('hindustani', 'Hindustani raga (sitar and tabla)', 'southasia', { tempo: 120, accel: 0.4, meter: '4/4*6|3/4', hand: 'tintaldrut*3|tintal*2|addha*2|ektaldrut', scale: 'dorian', modes: 'dorian*3|mixo*3|phrygian*2|lydian*2|todi', timeline: 'teentaal', kDown: 1, kEuc: 1, sBack: 0.4, mOrn: 1, fArch: 'jam*2|through' });
g('carnatic', 'Carnatic (violin, veena, mridangam)', 'southasia', { tempo: 88, meter: '4/4*12|3/4*4|7/8r*3|10/8', hand: 'adi*3|adi2*2|rupaka|misrachapu|khandachapu', kDown: 1, kThree: 1, pEuc: 0, timeline: 'groups', scale: 'doubleharm', modes: 'major|lydian|phrygian|dorian|mixo|minor|doubleharm|charukesi|hindolam', cycle: 2, bPres: 1, cHet: 1, cHetDens: 0.7, cArp: 0, cReg: 0.5, cPad: 0.7, mDens: 0.75, mSeq: 0.7,
  fArch: 'refrain', fInter: 0.3, fPeak: 0 });
g('qawwali', 'Qawwali', 'southasia', { tempo: 112, accel: 0.4, hand: 'qawwali*2|keherwa', pClap: 0.8, dPres: 0.6, kDown: 0, kThree: 0, kFour: 0, kAnt: 0, kCyc: 1, sBack: 0, sClap: 1, hDens: 0, hOpen: 0, dFill: 0, dCrash: 0, cArp: 0, c8: 0.6, cDown: 1, cLen: 0.6, cReg: 0.5, cHet: 0.8, hDrone: 0.9, hChords: 2.5, hPerBar: 0.5, hPower: 0, scale: 'phrygian',
  mDens: 0.6, mRep: 0.4, mMotif: 0.9, fArch: 'refrain', fContrast: 0.9, fKick: 1, fPeak: 0.9 });
g('bhajan', 'Bhajan (devotional)', 'southasia', { tempo: 100, accel: 0.35, rubato: 0.5, meter: '4/4*3|6/8', hand: 'bhajani*3|dhumali*2|keherwa|dadra', pTamb: 0.8, pHand: 0.8, bPres: 0.2, cArp: 0, c8: 0.3, cDown: 1, cLen: 0.8, cReg: 0.5, cHet: 0.3, cPad: 0.3, hDrone: 0.45, hChords: 3, hPerBar: 0.5, hLoop: 8, hPower: 0,
  scale: 'major', modes: 'major*3|mixo*2|phrygian*2|doubleharm', mDens: 0.5, mRep: 0.3, mRest: 0.55, mMotif: 0.9, mOrn: 0.6, fArch: 'refrain*3|song', fKick: 0.6, fPeak: 0.5 });
g('shehnai', 'Shehnai (wedding raga)', 'southasia', { tempo: 130, accel: 0.4, rubato: 0.6, meter: '4/4*8|6/8', hand: 'tintal*3|keherwa*2|dadra', scale: 'dorian', modes: 'dorian*5|lydian*4|mixo*4|phrygian*3|major*2|minor*2|todi*2|purvi*2|madhuvanti|doubleharm|hindolam|kumoi',
  cArp: 0, cReg: 0.5, cHet: 0.6, cHetDens: 0.3, cPad: 1, mDens: 0.48, mLong: 0.72, mHold: 0.5, mRange: 0.55, fArch: 'through*2|refrain' });
g('bansuri', 'Bansuri (dawn raga)', 'southasia', { tempo: 70, accel: 0.6, rubato: 0.6, meter: '4/4*4|7/8r|10/8', hand: 'tintal|rupak|jhaptal', scale: 'ahirbhairav', modes: 'ahirbhairav*4|doubleharm*3|lalit*2|phrygian|pelog|majpent', pHand: 0.6, mDens: 0.4, mLong: 0.85, mRep: 0.08, mRange: 0.6 });
g('jhaptaal', 'Jhaptaal (sarangi, ten beats)', 'southasia', { tempo: 44, accel: 0.25, rubato: 0.6, meter: '10/8', hand: 'jhaptal', timeline: 'groups', kDown: 1, kThree: 0, kAnt: 0, scale: 'dorian', modes: 'dorian*3|shang*2|purvi|ahirbhairav|hindolam|major', mDens: 0.75 });

// Southeast Asian traditional music has no chords and no kit: several players keep their own versions of one tune over a
// marked cycle. In the gamelans hanging gongs mark it (pColo, bColo, with a drum cycle that brings its own gong length);
// in Thailand small cymbals and a drum, in Mindanao a rim-struck gong, in Vietnam a wooden clapper. Tempo is the quarter
// note at one core note a beat. Time has its stress at the end of the unit in Java and Thailand, which is step 0 here. The two
// gamelans differ on purpose: slendro is the soft style (rebab and gender, strains AABB), pelog the loud one (bonang,
// quicker, one long build), though both tunings are played both ways. Checked against written sources: docs/genome/seasia.md.
fam('seasia', 'Southeast Asian traditional', 75, {
  tempo: 96, human: 0.25, rubato: 0.05,
  dPres: 0, pHand: 0.6, pColo: 0.8, cycle: 4, vPerc: 0.85,
  bPres: 1, bColo: 1, vBass: 0.9,
  scale: 'slendro', tuning: 'slendro', hDrone: 1, hChords: 1, hPerBar: 0.125, h7: 0, hDom: 0, hLift: 0,
  cPres: 1, cHet: 1, cHetDens: 0.2, cPad: 0,
  mPres: 1, mDens: 0.5, mStepw: 0.75, mPenta: 1, mOrn: 0.2, mMotif: 0.9, mRest: 0.2, mSync: 0.1, mChord: 0.2, xRev: 0.45, fArch: 'through|song', fThemes: 2, fLayer: 0.1, fContrast: 0.6, fMinutes: 4, fFade: 0
});
g('slendro', 'Javanese gamelan (slendro)', 'seasia', { tempo: 84, hand: 'ladrang*3|lancaran', cycle: 8, dCrash: 0, vPerc: 0.45, hClose: 0.7, cHetDens: 0.35, mDens: 0.7, mRest: 0.05, mRange: 0.7, mClimb: 1,
  fArch: 'tune', fMinutes: 3.2, fSolo: 0.9, fRit: 0.8 });     // vPerc: the drum and gongs sat 10 dB over where percussion sits in other bands (tools/mixvet.py)
g('pelog', 'Javanese gamelan (pelog)', 'seasia', { tempo: 95, hand: 'ladrang*3|lancaran', cycle: 8, dCrash: 0, scale: 'pelog7', modes: 'own*3|miyakobushi*3|ryukyu*2|pelognem*2|pelogbarang', tuning: 'pelog', vPerc: 0.45, cHetDens: 0.3, mEven: 0.7, mClimb: 1,
  fArch: 'through', fSolo: 0.9, fPeak: 0.4, fRit: 0.8, fLayer: 0 });
g('kebyar', 'Balinese gong kebyar', 'seasia', { tempo: 160, scale: 'pelog', tuning: 'pelog', vPerc: 0.45, cHetDens: 1, pHand: 0.9, pEuc: 0.5, timeline: 'euclid', eucK: 8, pColo: 1, cycle: 4, dyn: 1,
  mDens: 0.5, mEven: 0.9, mOrn: 0.35, fArch: 'through', fThemes: 3, fTutti: 0.7, fSolo: 0.5, fGear: 0.9, fPeak: 0.6, fRit: 0.4, fContrast: 1, fBreak: 0.5 });
g('piphat', 'Thai piphat', 'seasia', { tempo: 90, accel: 0.5, scale: 'thai', modes: 'own*5|shang*2|minpent*2', tuning: 'thai', hand: 'propkai3|propkai2|propkai1', pColo: 0, pBell: 1, pEuc: 0.8, timeline: 'euclid', eucK: 1, pHand: 0.8, bColo: 0, bHet: 1, bFour: 0.6, b8: 0.4,
  bLen: 0.5, bPedal: 0, bFifth: 0.6, cHetDens: 1, cReg: 0.7, mDens: 0.65, mOrn: 0.7, cycle: 2, fArch: 'through', fPeak: 0.6 });
g('vietnam', 'Vietnamese đàn tranh and đàn bầu', 'seasia', { tempo: 72, rubato: 0.4, accel: 0.15, hand: 'songlang8*2|songlang4', scale: 'oan', modes: 'own*3|zhi*3|shang*2', tuning: 'equal', pColo: 0, bPres: 0, bColo: 0, cPres: 0.5, cHetDens: 0.75, mDens: 0.45, mOrn: 0.9, mBlue: 0.5, mLong: 0.5, mHold: 0.4,
  fArch: 'through|song', fSolo: 1, fMinutes: 3.6 });
g('kulintang', 'Kulintang (Philippines)', 'seasia', { tempo: 112, accel: 0.2, hand: 'duyug*2|binalig*3|sinulogbagu', scale: 'kumoi', modes: 'own*3|hirajoshi*3|majpent*2|pelog', tuning: 'equal', pColo: 0, pHand: 0.8, pEuc: 0.8, timeline: 'groups*2|bulgar', bColo: 0, bOff8: 0.8,
  bDown: 0.6, bLen: 0.5, bFifth: 0.5, cPres: 0.4, cReg: 0.2, mDens: 0.65, mEven: 0.25, mLong: 0.1, mRest: 0.1, mRep: 0.4, mSync: 0.4, mRange: 0, mReg: 0.3, mClimb: 0.6, fArch: 'through', fLayer: 0.7, fPeak: 0.8, fMinutes: 1.8 });
g('khaen', 'Lao khaen (lam)', 'seasia', { tempo: 112, dyn: 0.3, scale: 'minpent', modes: 'own|zhi', tuning: 'equal', hPower: 1, pColo: 0, pBell: 0.8, pHand: 0.5, bPres: 0, bColo: 0, cHet: 0.5, cHetDens: 0.5, c8: 1, cDown: 1,
  cLen: 0.95, cAnt: 0.1, cCluster: 0.3, cPad: 0.9, cPadReg: 0.8, mDens: 0.6, mRep: 0.4, mOrn: 0.35, mRange: 0.2, fArch: 'song|jam', fSolo: 0.5, fLayer: 0.3, fBreak: 0, fContrast: 0.25, fMinutes: 3.6 });

// Central and West Asian: three traditions with little in common but one line of melody and no chords, so the family holds
// only that. persian is a suite with a free middle (fArch suite), its tombak playing a cycle for each meter; muqam opens with
// a free solo (fSolo) and quickens over the dap's cycles; kazakh is one player on a two-string lute, a low refrain between
// verses that climb the neck (refrain with mClimb), with no drum at all. Checked against written sources:
// docs/genome/centralasia.md.
fam('centralasia', 'Central and West Asian', 147, {
  tempo: 100, human: 0.35, dyn: 0.7,
  dPres: 0, pHand: 0.9, vPerc: 0.85,
  bPres: 0.3, bPedal: 0.6, bLen: 0.8, b8: 0, bKick: 0.3,
  scale: 'dorian', hDrone: 0.8, hChords: 1, hPerBar: 0.25, h7: 0, hDom: 0.3, hPower: 1, hLift: 0,
  cPres: 0.8, cHet: 1, cHetDens: 0.7, cPad: 0.1,
  mPres: 1, mDens: 0.6, mOrn: 0.9, mStepw: 0.85, mSeq: 0.5, mPenta: 0.1, mBlue: 0.3, xRev: 0.4, fArch: 'through|song', fThemes: 3, fLayer: 0.6, fContrast: 0.6, fBreak: 0, fFade: 0, fMinutes: 4
});
g('persian', 'Persian classical (dastgah-e shur)', 'centralasia', { tempo: 132, rubato: 0.7, meter: '6/8*6|3/4*2|4/4*2|7/8r', hand: 'tombak68*3|tombak68b*2|tombak68c*2|tombak68old|zurkhaneh|tombak64*2|tombak34*2|tombak24*3|tombak78*2', pTamb: 0.15, timeline: 'sheshohasht',
  bPedal: 1, bWalk: 0, bChrom: 0, scale: 'shur', tuning: 'shur', fArch: 'suite', fPeak: 0.8 });
g('muqam', 'Uyghur muqam', 'centralasia', { tempo: 80, rubato: 0.5, accel: 0.5, meter: '4/4*6|7/8r*3|10/8e', kCyc: 1, sBack: 0, hand: 'jula|sanam|chongsaliqa|aqsaq', pTamb: 0.6,
  modes: 'dorian*3|mixo*3|majpent', hContrast: 0.3, mSync: 0.5, mRep: 0.3, mRange: 0.65, mHold: 0.5, fArch: 'through*2|song', fSolo: 1, fPeak: 0.7, fRit: 0.5 });
g('kazakh', 'Kazakh dombra (küy)', 'centralasia', { tempo: 98, rubato: 0.12, meter: '4/4*6|6/8*2|3/4', pHand: 0, bPres: 0, cPres: 1, cPad: 0, cHet: 0, c8: 1, c16: 0.85, cAnt: 0.5, cLen: 0.35,
  cStrum: 0.6, modes: 'mixo*3|minor*2|major*2|own*2', hChords: 2, hClose: 0.7, mDens: 0.75, mRest: 0.12, mRep: 0.4, mRange: 0.35, mClimb: 1, mOrn: 0.3, mSeq: 0.6, fArch: 'refrain', fInter: 0, fBare: 1, fKick: 1, fLayer: 0, fMinutes: 2.1 });

// a few more styles the newer instruments open up
g('kora', 'Mande kora', 'african', { tempo: 104, meter: '12/8*3|4/4', sw8: 0.5, dPres: 0, pHand: 0.3, pShaker: 0, pEuc: 0.5, timeline: 'bell68', pConga: 0,
  bPres: 0.6, bDown: 1, bFifth: 0.5, bLen: 0.6, b16: 0, bAnt: 0.2, scale: 'major', hChords: 2, hPerBar: 0.5, hDrone: 0.3, h7: 0, mStep: 0.4, mPlagal: 0.7, cArp: 1, c8: 1, c16: 0, cAnt: 0.4, cLen: 0.6, cPres: 1, cPad: 0, mDens: 0.6, mOrn: 0.5, mPenta: 0.5, mSeq: 0.5, fArch: 'jam|through', fLayer: 0.6, fMinutes: 4 });
g('mbira', 'Shona mbira', 'african', { tempo: 120, meter: '12/8', sw8: 0.5, dPres: 0, pShaker: 1, pEuc: 0, pConga: 0, pHand: 0, vPerc: 0.6,
  bPres: 0.6, bDown: 1, bLen: 0.5, b16: 0, bFifth: 0.5, bOct: 0.6, scale: 'mixo', hChords: 6, hPerBar: 2, hLoop: 4, hDrone: 0, h7: 0, hPower: 0.5, mThird: 0.8, mStep: 0.1, mPlagal: 0.2, cArp: 1, c8: 1, c16: 0, cAnt: 0.6, cLen: 0.5, cPres: 1, cPad: 0, mDens: 0.55, mMotif: 0.95, mRep: 0.4, mPenta: 0.3,
  fArch: 'jam', fLayer: 0.8, fMinutes: 3 });
g('steelband', 'Steelband (calypso)', 'latin', { tempo: 112, kDown: 1, kFour: 0.9, kEuc: 0, sBack: 0.6, sEuc: 0.4, timeline: 'son32', hDens: 0.66, pBell: 0.8, pShaker: 0.6, pConga: 0.3, pEuc: 0, dPres: 0.8, bDown: 1, bEuc: 0.8, bAnt: 0.4, bRest1: 0, scale: 'major', h7: 0.25, hLift: 0.6, mPlagal: 0.7, hDom: 0.8, cArp: 0.6, c8: 0.3, c16: 0.7, cOff8: 0.85, cAnt: 0.5, cEuc: 0, cPad: 0, mDens: 0.7, mRep: 0.3, mOrn: 0.3, mSync: 0.5, fArch: 'song', fMinutes: 3.5, fFade: 0.05 });
g('son', 'Son cubano', 'latin', { tempo: 96, timeline: 'son23', dPres: 0, pConga: 0.4, pBell: 0.4, pEuc: 1, pShaker: 0.55, bEuc: 1, bRest1: 0.8, cEuc: 0.8, c8: 0.6, cArp: 0.6, cLen: 0.3, scale: 'major', hDom: 0.9, hTonic: 0.8, mThird: 0.05, h7: 0.3, mDens: 0.55, mRange: 0.35, fArch: 'song', fMinutes: 3.2 });
g('hawaiian', 'Hawaiian steel guitar', 'country', { tempo: 108, sw8: 0.62, dPres: 0.1, sRim: 0.7, hDens: 0.3, bFour: 0.4, cFour: 0.8, cDown: 0.9, cArp: 0.1, c8: 0.55, mLong: 0.6, mOrn: 0.5, mBlue: 0.2, scale: 'major', hPrim: 0.5, h7: 0.1, h6: 0.7, hV7: 0.9, h9: 0.2, hSecDom: 1, mFifth: 0.9, fArch: 'aaba*2|song', fKick: 0.8, fLayer: 0.05, fFade: 0.05 });
g('pipeband', 'Pipe band', 'country', { tempo: 84, meter: '4/4', sw8: 0.5, sw16: 0.66, human: 0.15, dPres: 1, kDown: 1, kFour: 0.5, kFloor: 0.7, sBack: 0, sFour: 0.9, sGhost: 0.9, sAnt: 0.6, sRim: 0, hTom: 1, hDens: 0.4, hOpen: 0, dFill: 0.7, dTom: 0.6, dCrash: 0,
  bPres: 0, bAlt: 0, bPedal: 1, bFifth: 0, bWalk: 0, cPres: 0, cPad: 1, vPad: 0.6, hDrone: 1, hChords: 1, hPower: 1, hLift: 0, scale: 'mixo', mDens: 0.8, mLong: 0.6, mSync: 0.1, mOrn: 1, mStepw: 0.7, mRange: 0.14, mReg: 0.77, mRest: 0, mSeq: 0.35, mMotif: 0.8, mBlue: 0, fArch: 'tune', fPhrase: 4, fSet: 3, fMinutes: 4, fLayer: 0, fFade: 0 });
g('musette', 'Bal-musette waltz', 'country', { tempo: 200, meter: '3/4', sw8: 0.5, dPres: 0.6, kThree: 0, sBack: 0.5, hDens: 0.3, bLen: 0.4, bFifth: 0.6, bKick: 0,
  cBack: 1, cDown: 0, c8: 0, cStrum: 0.1, cLen: 0.2, scale: 'harmonic', hPrim: 0, h7: 0.1, hV7: 0.8, hSecDom: 0.4, mFifth: 0.8, hDom: 0.9, hClose: 0.7, hContrast: 0.75, hChords: 4, hPerBar: 1, mDens: 0.5, mSync: 0.05, mPenta: 0.1, mBlue: 0.1, mOrn: 0.75, mArp: 0.55, fArch: 'tune', fPhrase: 16, fThemes: 3, fFade: 0.05 });

// =====================================================================================================
// The band: every style's instruments come from js/bands.js, one row per style, all six parts.
for (const x of GENRES) {
  const b = BANDS[x.id]; if (!b) throw new Error('no band for style ' + x.id);
  for (const [gene, role] of [['iDrums', 'drums'], ['iPerc', 'perc'], ['iBass', 'bass'], ['iComp', 'comp'], ['iLead', 'lead'], ['iPad', 'pad']]) {
    x.genome[gene] = catOf(b[role]); if (!x.own.includes(gene)) x.own.push(gene);
  }
}
// Brightness and the level of each part, with their measured corrections, come from js/mixes.js (tools/mixset.py),
// which replaces any value given for those genes above.
for (const x of GENRES) {
  for (const [gene, v] of Object.entries(MIXES[x.id] || {})) { x.genome[gene] = v; if (!x.own.includes(gene)) x.own.push(gene); }
}
// The trims are what one band needs to deliver those genes, so each band has its own set: js/mixes.js for the 16-bit
// band, js/mixes_studio.js for the studio instruments. The Sound switch swaps them (js/sound.js).
const TRIMS = ['kTilt', 'kDrums', 'kPerc', 'kBass', 'kComp', 'kLead', 'kPad'];
function useTrims(sound) {
  const table = sound === 'studio' ? MIXES_STUDIO : MIXES;
  for (const x of GENRES) for (const k of TRIMS) { const v = (table[x.id] || {})[k]; x.genome[k] = v === undefined ? GENE[k].def : v; }
}
useTrims(SOUND); onSound(useTrims);

export const GENRE = Object.fromEntries(GENRES.map((x) => [x.id, x]));
export const FAMILY = FAM;
