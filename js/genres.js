// The genre genomes. Nothing here is a stored pattern, chord chart or melody: each genre is a short list of
// rule settings ("kick on every beat: 1", "roots fall by fifths: 0.9"), written as the differences from its
// family, which is itself written as differences from one neutral default. The composer turns settings + seed
// into notes.
//
// Where the numbers come from: the genre's own teachable conventions (clave, one-drop, twelve-bar, la pompe),
// plus general knowledge of each style. Drum settings for styles in the Groove MIDI Dataset can be re-fitted
// to the measured grooves with tools/fit_drums.mjs.

import { defaults, SCALES, catOf, GENE } from './genes.js';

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
fam('hiphop', 'Hip-hop / R&B', 285, {
  tempo: 90, sw16: 0.58, human: 0.35, lag: 0.3,
  kThree: 0.3, kAnt: 0.5, kOff8: 0.2, sGhost: 0.15, hOpen: 0.12, dFill: 0.2, dCrash: 0.2, dTom: 0.1,
  bDown: 0.9, b8: 0.1, bAnt: 0.4, bKick: 0.8, bFifth: 0.2, bOct: 0.2, bLen: 0.7, bReg: 0.25,
  scale: 'minor', hPerBar: 0.5, hLoop: 2, hChords: 2.5, mStep: 0.5, mFifth: 0.2, mPlagal: 0.2, h7: 0.6, h9: 0.3, hDom: 0.2, hTonic: 0.8,
  cDown: 0.9, c8: 0.1, cAnt: 0.3, cLen: 0.6, cPad: 0.3, cVoice: 0.4,
  mPres: 0.5, mDens: 0.3, mPenta: 0.7, mRest: 0.6, mMotif: 0.85, mSync: 0.5,
  iDrums: 'machina:lofi*2|analog:dusty', iBass: 'tine:bass|pluck:ebass', iComp: 'tine:keys|hammerwork:felt|tapestry:worn',
  iLead: 'tapestry:flute|tine:bell|blown:breathy', iPad: 'tapestry:strings', xLofi: 0.5, xRev: 0.2, xDrive: 0.3,
  fArch: 'song|track', fThemes: 2, fBreak: 0.4, fLayer: 0.5, fContrast: 0.3,
});
g('boombap', 'Boom-bap', 'hiphop');
g('trap', 'Trap', 'hiphop', { tempo: 140, sw16: 0.5, lag: 0, sHalf: 1, kThree: 0, kAnt: 0.6, kOff8: 0.3, hDens: 1, hRoll: 0.7, sClap: 0.7,
  bLen: 0.95, bKick: 0.9, bReg: 0.1, hChords: 2, mPenta: 0.5, mDens: 0.35, iDrums: 'machina:808', iBass: 'poly:bass|monolith:bass',
  iLead: 'tine:bell|chip:lead', iPad: 'juniper:pad', xLofi: 0.1 });
g('drill', 'Drill', 'hiphop', { tempo: 142, sw16: 0.5, lag: 0, sHalf: 1, sAnt: 0.5, kThree: 0, kAnt: 0.7, hDens: 0.9, hRoll: 0.5, sClap: 0.4,
  bLen: 1, bOct: 0.4, bAnt: 0.6, bReg: 0.1, scale: 'harmonic', hChords: 2.5, iDrums: 'machina:808|machina:hybrid', iBass: 'monolith:bass',
  iComp: 'hammerwork:mellow', iLead: 'hammerwork:mellow|tapestry:choir', iPad: 'tapestry:choir', xLofi: 0.15, mLong: 0.4 });
g('lofi', 'Lo-fi hip-hop', 'hiphop', { tempo: 78, sw16: 0.62, human: 0.6, lag: 0.5, xLofi: 0.9, h7: 0.9, h9: 0.6, scale: 'dorian',
  iComp: 'tine:keys|hammerwork:felt', iDrums: 'analog:dusty|machina:lofi', mDens: 0.25, hChords: 3, hLoop: 4, mFifth: 0.5, xBright: 0.3 });
g('gfunk', 'G-funk', 'hiphop', { tempo: 94, sw16: 0.56, b16: 0.3, bOct: 0.4, sClap: 0.5, h7: 0.7, iBass: 'monolith:bass',
  iLead: 'monolith:lead', mLong: 0.7, mReg: 0.85, mDens: 0.3, mOrn: 0.3, iComp: 'tine:keys|juniper:keys', iDrums: 'machina:808|analog:classic', xLofi: 0.15, pTamb: 0.3 });
g('crunk', 'Crunk', 'hiphop', { tempo: 78, sw16: 0.5, lag: 0, sClap: 1, hDens: 1, hRoll: 0.3, hChords: 2, mRep: 0.5, mPres: 0.5, mDens: 0.45,
  iDrums: 'machina:808', iBass: 'poly:bass|monolith:bass', iLead: 'juniper:brass|chip:lead', iComp: 'juniper:brass|juniper:keys', cAnt: 0.5, cLen: 0.3, xLofi: 0.1, xDrive: 0.4 });
g('newjack', 'New jack swing', 'hiphop', { tempo: 108, sw16: 0.64, lag: 0, kAnt: 0.6, sGhost: 0.2, hDens: 1, scale: 'dorian', h7: 0.7, hChords: 4, hLoop: 4,
  iDrums: 'machina:909|analog:classic', iBass: 'tine:bass|juniper:bass', iComp: 'tine:keys|juniper:brass', cAnt: 0.6, cLen: 0.3, mPres: 0.7, iLead: 'juniper:brass|juniper:lead', xLofi: 0.05, b16: 0.25, sClap: 0.3 });
g('neosoul', 'Neo-soul', 'hiphop', { tempo: 84, sw16: 0.6, lag: 0.6, human: 0.6, h7: 1, h9: 0.8, hPerBar: 1, hLoop: 4, hChords: 4, mFifth: 0.6, hSecDom: 0.3, scale: 'dorian',
  iComp: 'tine:keys*2|tine:wurly', iBass: 'pluck:ebass', iDrums: 'studio:dark|machina:acoustic', sRim: 0.4, sGhost: 0.4, mDens: 0.4, mOrn: 0.3, xLofi: 0.15, fArch: 'song', iLead: 'blown:breathy|tine:bell|pluck:jazz' });
g('rnb', 'Contemporary R&B', 'hiphop', { tempo: 92, sw16: 0.52, sHalf: 0.3, sClap: 0.6, hRoll: 0.3, hDens: 0.9, h7: 0.9, h9: 0.5, hChords: 4, hLoop: 4,
  iComp: 'juniper:keys|tine:pad', iPad: 'juniper:pad', cPad: 0.6, iBass: 'poly:bass|tine:bass', iDrums: 'machina:808|machina:hybrid', xRev: 0.4, xLofi: 0.05, mDens: 0.45, mOrn: 0.4, mPres: 0.7, fArch: 'song', iLead: 'tine:bell|juniper:lead|bigmacro:voice' });
g('grime', 'Grime', 'hiphop', { tempo: 140, sw16: 0.5, lag: 0, kAnt: 0.6, sAnt: 0.3, hDens: 0.5, sClap: 0.6, scale: 'phrygian', hChords: 2, mRep: 0.5, mDens: 0.4,
  iBass: 'acid:square|chip:bass', iLead: 'chip:lead|juniper:brass', iComp: 'chip:pwm|juniper:brass', iDrums: 'machina:efm|machina:hybrid', xLofi: 0.2, cLen: 0.25, cAnt: 0.5, bLen: 0.5 });

// =====================================================================================================
fam('house', 'House / disco', 320, {
  tempo: 122, human: 0.1,
  kFour: 1, kThree: 0, kAnt: 0.05, kOff8: 0, sBack: 0.6, sClap: 0.9, hOff: 0.8, hOpen: 0.7, sGhost: 0.05, pShaker: 0.4, dFill: 0.25, dCrash: 0.5, dTom: 0.2,
  bDown: 0.7, bOff8: 0.5, b8: 0.3, bOct: 0.5, bAnt: 0.3, bKick: 0.1, bLen: 0.4, bReg: 0.35,
  scale: 'dorian', hPerBar: 0.5, hLoop: 4, hChords: 3, h7: 0.8, h9: 0.4, mStep: 0.4, mFifth: 0.3, hDom: 0.2,
  cDown: 0.5, cAnt: 0.7, cOff8: 0.3, c8: 0.1, cLen: 0.3, cPad: 0.4, cVoice: 0.5,
  mPres: 0.5, mDens: 0.3, mMotif: 0.9, mRest: 0.5, mSync: 0.6,
  iDrums: 'machina:909', iBass: 'juniper:bass|monolith:bass', iComp: 'hammerwork:bright|juniper:keys|tine:keys', iLead: 'juniper:lead|tine:bell',
  iPad: 'juniper:pad|ensemble:strings', xPump: 0.5, xRev: 0.3, xDelay: 0.2,
  fArch: 'track', fBreak: 0.7, fLayer: 0.9, fContrast: 0.6, fMinutes: 2.6, fThemes: 2,
});
g('disco', 'Disco', 'house', { tempo: 118, human: 0.25, sClap: 0.2, sBack: 1, hOff: 0.6, hDens: 1, bOct: 0.9, b8: 0.7, bOff8: 0.6, scale: 'minor', h7: 0.7, hChords: 4,
  iDrums: 'studio:tight', iBass: 'pluck:ebass', iComp: 'pluck:funk|hammerwork:bright', c16: 0.5, cPad: 0.7, iPad: 'ensemble:strings', pTamb: 0.5,
  mPres: 0.8, iLead: 'ensemble:violins|juniper:brass', fArch: 'song', xPump: 0.1, fThemes: 3 });
g('italo', 'Italo disco', 'house', { tempo: 120, scale: 'minor', b8: 0.9, bOct: 0.7, bOff8: 0.2, h7: 0.2, hChords: 4, mStep: 0.6, mThird: 0.4, sClap: 0.7,
  iDrums: 'analog:classic|machina:hybrid', iBass: 'juniper:bass|monolith:bass', iLead: 'juniper:lead|monolith:lead', mPres: 0.8, mArp: 0.4, mDens: 0.5,
  iComp: 'juniper:pluck', cArp: 0.7, c16: 0.5, fArch: 'song', xPump: 0.15, dTom: 0.7 });
g('chicago', 'Chicago house', 'house', { iDrums: 'machina:909|analog:classic', iComp: 'hammerwork:bright', cAnt: 0.8, iBass: 'juniper:bass', xLofi: 0.15 });
g('deephouse', 'Deep house', 'house', { tempo: 120, h7: 1, h9: 0.7, iComp: 'tine:keys|juniper:pad', cLen: 0.6, iBass: 'tine:bass|juniper:bass', xRev: 0.45,
  sClap: 0.7, hOpen: 0.5, pShaker: 0.6, mPres: 0.35, hChords: 4 });
g('acidhouse', 'Acid house', 'house', { tempo: 124, iBass: 'acid:acid|acid:squelch', b16: 0.7, bOct: 0.4, bLen: 0.5, bChrom: 0.3, bOff8: 0.2, cPres: 0.3, mPres: 0.2,
  hChords: 1.5, hDrone: 0.6, iDrums: 'machina:808|analog:classic', sClap: 1, scale: 'minor', vBass: 0.9 });
g('techhouse', 'Tech house', 'house', { tempo: 126, hDens: 1, pShaker: 0.7, pHand: 0.3, b16: 0.5, bOff8: 0.6, hChords: 1.5, hDrone: 0.5, cPres: 0.4, cAnt: 0.6, cLen: 0.15, mPres: 0.25,
  iBass: 'monolith:bass|poly:bass', iDrums: 'machina:909|machina:rolling' });
g('frenchfilter', 'French filter house', 'house', { tempo: 123, xPump: 0.9, h7: 0.9, hLoop: 2, hPerBar: 1, iComp: 'juniper:brass|tine:keys|ensemble:strings', c16: 0.4, cAnt: 0.6,
  xLofi: 0.25, iBass: 'pluck:ebass|juniper:bass', bOct: 0.6, mPres: 0.3, scale: 'minor' });
g('ukgarage', 'UK garage / 2-step', 'house', { tempo: 132, sw16: 0.62, kFour: 0.15, kAnt: 0.6, kOff8: 0.3, sBack: 1, sGhost: 0.3, sClap: 0.3, sRim: 0.3, hDens: 0.8, hOff: 0.3, hOpen: 0.4,
  iDrums: 'machina:hybrid|analog:tight', iBass: 'tine:bass|monolith:bass', bAnt: 0.7, bLen: 0.5, b16: 0.2, bOff8: 0.1, bKick: 0.6,
  iComp: 'tine:bell|tonewheel:soul|juniper:keys', cAnt: 0.8, mPres: 0.5, xPump: 0.2 });
g('amapiano', 'Amapiano', 'house', { tempo: 113, kFour: 0.6, kAnt: 0.3, pShaker: 0.9, hDens: 0.8, hOff: 0.3, iBass: 'complexosc:bass|tine:bass', bAnt: 0.8, b16: 0.4, bOct: 0.5, bOff8: 0.1,
  iComp: 'tine:keys|hammerwork:mellow', h7: 0.9, h9: 0.6, cLen: 0.7, pHand: 0.4, iPerc: 'afro', sClap: 0.3, sBack: 0.3, sRim: 0.6, timeline: 'tresillo', sEuc: 0.5,
  mPres: 0.5, iLead: 'tine:bell|blown:flute', xRev: 0.35, fLayer: 1, xPump: 0.15, hChords: 4 });
g('gqom', 'Gqom', 'house', { tempo: 126, kFour: 0.2, kEuc: 0.9, timeline: 'tresillo', kAnt: 0.3, sBack: 0.2, sClap: 0.4, hDens: 0.4, hOff: 0.2, scale: 'phrygian',
  hDrone: 0.9, hChords: 1, cPres: 0.2, cPad: 0.6, iPad: 'bigmacro:swarm|ensemble:cellos', iBass: 'monolith:bass', bKick: 1, bDown: 0.5, bOff8: 0, mPres: 0.15,
  pHand: 0.5, iPerc: 'afro', iDrums: 'machina:industrial|machina:hybrid', xRev: 0.4, xPump: 0.2 });

// =====================================================================================================
fam('techno', 'Techno / trance', 200, {
  tempo: 130, human: 0.05, dyn: 0.4,
  kFour: 1, kThree: 0, kAnt: 0, kOff8: 0, sBack: 0.3, sClap: 0.6, hDens: 1, hOff: 0.6, hOpen: 0.5, hAcc: 0.7, sGhost: 0, pShaker: 0.3, dFill: 0.15, dTom: 0.2, dCrash: 0.3, dVar: 0.15,
  bDown: 0.5, bOff8: 0.6, b8: 0.1, b16: 0.3, bKick: 0.1, bOct: 0.2, bLen: 0.3, bReg: 0.3, bFifth: 0.1, bAnt: 0.1,
  scale: 'minor', hPerBar: 0.25, hLoop: 4, hChords: 2, hDrone: 0.4, h7: 0.5, mStep: 0.5, mFifth: 0.1, mPlagal: 0.1, hDom: 0, hTonic: 0.9,
  cDown: 0.3, cAnt: 0.7, c8: 0.1, c16: 0.2, cLen: 0.2, cPad: 0.5, cArp: 0.3,
  mPres: 0.3, mDens: 0.3, mMotif: 0.95, mRest: 0.3, mArp: 0.3, mRep: 0.4,
  iDrums: 'machina:909', iBass: 'monolith:bass|juniper:bass', iComp: 'juniper:keys|tine:pluck|complexosc:bell', iLead: 'juniper:lead|complexosc:bell',
  iPad: 'juniper:strings|juniper:pad', xPump: 0.3, xRev: 0.35, xDelay: 0.35, xDrive: 0.2,
  fArch: 'track', fBreak: 0.6, fLayer: 1, fContrast: 0.5, fMinutes: 2.8, fThemes: 1.5,
});
g('detroit', 'Detroit techno', 'techno', { cPad: 0.7, h7: 0.7, iPad: 'juniper:strings|ensemble:strings', hChords: 3 });
g('minimal', 'Minimal techno', 'techno', { tempo: 126, hDens: 0.8, sClap: 0.3, cPres: 0.4, mPres: 0.15, bDown: 0.4, b16: 0.2, bOff8: 0.3, hDrone: 0.8, pHand: 0.3,
  iDrums: 'machina:rolling|machina:efm', fThemes: 1, dVar: 0.3, cLen: 0.1, iPerc: 'junk' });
g('dubtechno', 'Dub techno', 'techno', { tempo: 122, cAnt: 0.5, cLen: 0.35, xDelay: 0.9, xRev: 0.7, iComp: 'juniper:keys|tine:pad', h7: 0.9, hDrone: 0.7,
  iBass: 'tine:bass', bLen: 0.8, bOff8: 0.2, bDown: 0.8, b16: 0, hOpen: 0.3, xLofi: 0.3, mPres: 0.05, sClap: 0.2, sRim: 0.4, xBright: 0.35 });
g('hardtechno', 'Hard techno', 'techno', { tempo: 150, xDrive: 0.7, iDrums: 'machina:industrial|machina:909', hOpen: 0.8, bOff8: 0.9, b16: 0.5, bKick: 0, hDrone: 0.9,
  cPres: 0.25, mPres: 0.2, iLead: 'acid:dirty|monolith:lead', scale: 'phrygian', sClap: 0.8 });
g('trance', 'Trance', 'techno', { tempo: 138, bOff8: 1, b16: 0, bDown: 0, bLen: 0.35, iBass: 'juniper:bass', hPerBar: 1, hChords: 4, hDrone: 0, mThird: 0.3, mPlagal: 0.3,
  iComp: 'juniper:pluck', cArp: 0.9, c16: 0.8, cLen: 0.3, cDown: 0.6, iPad: 'juniper:pad|ensemble:lush', cPad: 0.9, iLead: 'juniper:lead', mPres: 0.7, mArp: 0.5, mDens: 0.6, mLong: 0.3,
  fBreak: 1, fContrast: 0.9, xPump: 0.7, xRev: 0.5, xDelay: 0.5, hOff: 0.9, sClap: 0.9, dFill: 0.4, fThemes: 2 });
g('psytrance', 'Psytrance', 'techno', { tempo: 145, b16: 0.95, bDown: 0.15, bOff8: 0.6, bLen: 0.15, hDrone: 0.9, scale: 'hijaz', iBass: 'monolith:bass|acid:bass',
  iLead: 'acid:squelch|complexosc:bubble', mDens: 0.7, mArp: 0.4, mRep: 0.4, mPres: 0.6, cPres: 0.15, xDelay: 0.5, sClap: 0.4, hOff: 0.5 });
g('electro', 'Electro', 'techno', { tempo: 128, kFour: 0, kAnt: 0.6, kOff8: 0.3, kThree: 0.2, sBack: 1, sClap: 0.3, iDrums: 'machina:808|analog:classic',
  iBass: 'monolith:bass|chip:bass', b16: 0.4, bOct: 0.3, bOff8: 0.2, bKick: 0.7, iLead: 'chip:lead|bigmacro:voice', cPres: 0.5, iComp: 'juniper:keys|chip:arp', cArp: 0.5,
  mPres: 0.5, xPump: 0.1, hDrone: 0.2, hChords: 2.5, hOff: 0.1 });
g('ebm', 'EBM / industrial', 'techno', { tempo: 120, sBack: 1, b16: 0.9, bOct: 0.5, bLen: 0.2, bOff8: 0.3, iBass: 'monolith:bass|acid:bass', xDrive: 0.6,
  iDrums: 'machina:industrial|analog:tight', hDrone: 0.6, scale: 'phrygian', cPres: 0.3, hDens: 0.66, hOff: 0.2, sClap: 0.2, iPerc: 'junk', pHand: 0.25 });
g('gabber', 'Gabber / hardcore', 'techno', { tempo: 180, xDrive: 1, iDrums: 'machina:industrial', hOff: 0.8, hOpen: 0.8, sBack: 0.4, bKick: 1, bDown: 1, bOff8: 0, b16: 0, bLen: 0.3,
  iLead: 'juniper:lead|chip:lead', mPres: 0.6, mDens: 0.7, mRep: 0.5, scale: 'phrygian', hChords: 2.5, hPerBar: 0.5, hDrone: 0.1, cPres: 0.2, dFill: 0.3 });

// =====================================================================================================
fam('breaks', 'Breaks / bass', 165, {
  tempo: 165, sw16: 0.54, human: 0.2,
  kThree: 0.1, kAnt: 0.6, kOff8: 0.35, sAnt: 0.5, sGhost: 0.5, hDens: 0.85, hOpen: 0.2, hRide: 0.2, hAcc: 0.7, dFill: 0.5, dVar: 0.5, dCrash: 0.5,
  bDown: 0.9, bAnt: 0.5, b8: 0.1, bKick: 0.4, bLen: 0.85, bReg: 0.15, bOct: 0.2, bFifth: 0.15,
  scale: 'minor', hPerBar: 0.25, hLoop: 4, hChords: 2.5, h7: 0.6, h9: 0.3, mStep: 0.5, mThird: 0.3, mFifth: 0.1, hDom: 0.1,
  cDown: 0.6, cAnt: 0.3, c8: 0, cLen: 0.8, cPad: 0.7, cVoice: 0.6,
  mPres: 0.4, mDens: 0.3, mRest: 0.6, mMotif: 0.85, mLong: 0.4,
  iDrums: 'studio:tight|machina:rolling|machina:acoustic', iBass: 'monolith:bass|wobbler:reese', iComp: 'tine:keys|juniper:pad',
  iLead: 'tine:bell|blown:flute|tapestry:choir', iPad: 'juniper:pad|ensemble:lush', xRev: 0.4, xDelay: 0.3, xDrive: 0.25,
  fArch: 'track', fBreak: 0.7, fLayer: 0.7, fContrast: 0.8, fThemes: 2, fMinutes: 2.6,
});
g('jungle', 'Jungle', 'breaks', { sAnt: 0.7, sGhost: 0.6, dVar: 0.7, iBass: 'monolith:bass|tine:bass', bLen: 0.9, bAnt: 0.6, bRest1: 0.2,
  iComp: 'tine:keys|tonewheel:soul', cOff8: 0.3, iDrums: 'studio:tight|machina:rolling', xLofi: 0.25 });
g('dnb', 'Drum & bass', 'breaks', { tempo: 174, sAnt: 0.25, kAnt: 0.3, kOff8: 0.3, hDens: 1, iBass: 'wobbler:reese|monolith:bass', iDrums: 'machina:rolling|studio:tight', xDrive: 0.4, sGhost: 0.3 });
g('liquid', 'Liquid drum & bass', 'breaks', { tempo: 172, sAnt: 0.25, kAnt: 0.3, h7: 1, h9: 0.7, iComp: 'tine:keys|hammerwork:mellow', cPad: 0.8, iPad: 'ensemble:lush|juniper:pad',
  mPres: 0.6, iLead: 'tine:bell|tapestry:flute|bigmacro:voice', scale: 'dorian', hPerBar: 0.5, hChords: 4, xRev: 0.55, iBass: 'tine:bass|monolith:bass', xDrive: 0.1 });
g('dubstep', 'Dubstep', 'breaks', { tempo: 140, sw16: 0.5, sHalf: 1, kThree: 0, kAnt: 0.3, kOff8: 0.2, sAnt: 0.15, sGhost: 0.1, hDens: 0.6, hRoll: 0.2, hRide: 0,
  iBass: 'wobbler:classic*2|wobbler:yoi|wobbler:drop', bLen: 1, bDown: 1, b8: 0, bAnt: 0.2, bReg: 0.1, hChords: 2, hDrone: 0.5, scale: 'phrygian',
  cPres: 0.2, cPad: 0.5, mPres: 0.2, iDrums: 'machina:hybrid|machina:808', xRev: 0.45, fContrast: 1, fBreak: 0.9, sClap: 0.5, vBass: 0.95 });
g('bigbeat', 'Big beat', 'breaks', { tempo: 125, sAnt: 0.4, sGhost: 0.4, kAnt: 0.5, iDrums: 'studio:fat|machina:acoustic', xDrive: 0.7, iBass: 'acid:dirty|monolith:bass|pluck:pick', b8: 0.5, bLen: 0.5,
  iComp: 'pluck:overdrive|tonewheel:rock', c8: 0.4, cAnt: 0.5, cLen: 0.4, cPad: 0.1, hPower: 0.5, iLead: 'acid:squelch|monolith:lead', scale: 'blues', hChords: 2, fArch: 'track|song' });
g('footwork', 'Footwork / juke', 'breaks', { tempo: 160, sw16: 0.5, kAnt: 0.8, kOff8: 0.7, kEuc: 0.6, timeline: 'tresillo', kThree: 0.3, sBack: 0.3, sClap: 0.6, hDens: 0.5, hRoll: 0.5, hRide: 0,
  iDrums: 'machina:808', iBass: 'monolith:bass|tine:bass', bKick: 0.9, bLen: 0.6, cPres: 0.4, iComp: 'tine:keys|tapestry:choir', cAnt: 0.7, cLen: 0.2, cPad: 0.2, h7: 0.7,
  mPres: 0.3, mRep: 0.7, mDens: 0.5, dVar: 0.8, hDrone: 0.4 });
g('ukfunky', 'UK funky', 'breaks', { tempo: 130, sw16: 0.5, kFour: 0.7, kEuc: 0.6, timeline: 'tresillo', kAnt: 0.2, sEuc: 0.5, sBack: 0.4, sRim: 0.5, sClap: 0.4, sAnt: 0.2, pHand: 0.7, pConga: 0.5, iPerc: 'afro',
  pShaker: 0.5, hDens: 0.7, hRide: 0, iBass: 'tine:bass|monolith:bass', bEuc: 0.7, bAnt: 0.5, bLen: 0.5, iComp: 'tine:bell|hammerwork:bright', cAnt: 0.7, cLen: 0.3, cPad: 0.3,
  mPres: 0.4, iDrums: 'machina:hybrid|analog:tight', xDrive: 0.1 });
g('triphop', 'Trip-hop', 'breaks', { tempo: 82, sw16: 0.58, lag: 0.5, human: 0.4, kAnt: 0.5, sAnt: 0.15, sGhost: 0.3, hDens: 0.66, hRide: 0, iDrums: 'machina:lofi|studio:dark',
  iBass: 'pluck:upright|tine:bass|monolith:bass', bLen: 0.8, bReg: 0.25, scale: 'harmonic', h7: 0.7, iComp: 'tine:keys|tapestry:worn|hammerwork:felt', iPad: 'tapestry:strings|ensemble:cellos',
  iLead: 'tapestry:choir|blown:breathy|bigmacro:voice', mPres: 0.5, mLong: 0.6, xLofi: 0.5, xRev: 0.5, fArch: 'song', dVar: 0.25, dFill: 0.2 });
g('idm', 'IDM', 'breaks', { tempo: 135, dVar: 1, sAnt: 0.7, kAnt: 0.7, sGhost: 0.6, hRoll: 0.7, hDens: 0.9, kOff8: 0.5, meter: '4/4*3|7/8',
  iDrums: 'machina:wonky|machina:efm|machina:breathing', iBass: 'complexosc:bass|acid:rubber|monolith:bass', iComp: 'complexosc:bell|bigmacro:chords|tine:bell', cArp: 0.7, cLen: 0.4, c16: 0.4,
  iLead: 'complexosc:bubble|bigmacro:dx|chip:lead', mDens: 0.5, mStepw: 0.3, iPad: 'bigmacro:pad|juniper:pad', scale: 'lydian', h7: 0.7, h9: 0.6, mThird: 0.6, hChords: 4,
  xDelay: 0.4, xRev: 0.5, fThemes: 3, fArch: 'through|track', human: 0.05 });

// =====================================================================================================
fam('jamaican', 'Jamaican', 130, {
  tempo: 76, sw16: 0.6, lag: 0.2, human: 0.4,
  kDown: 0, kThree: 1, kAnt: 0.05, kOff8: 0, sHalf: 1, sRim: 0.7, sGhost: 0.2, hOpen: 0.15, hAcc: 0.7, dFill: 0.6, dTom: 0.6, dCrash: 0.3, pShaker: 0.3, pTamb: 0.2,
  bDown: 0.7, bRest1: 0.35, b8: 0.35, bAnt: 0.4, bKick: 0.2, bFifth: 0.5, bChord: 0.5, bOct: 0.2, bWalk: 0.2, bLen: 0.7, bReg: 0.15, b16: 0.1,
  scale: 'minor', hPerBar: 0.5, hLoop: 2, hChords: 2, mStep: 0.7, mPlagal: 0.4, mFifth: 0.2, h7: 0.15, hDom: 0.2,
  cDown: 0, cBack: 1, c8: 0, cAnt: 0.05, cLen: 0.15, cStrum: 0.3, cPad: 0.25, cVoice: 0.2, cReg: 0.6,
  mPres: 0.6, mDens: 0.35, mPenta: 0.6, mRest: 0.6, mSync: 0.5, mMotif: 0.7,
  iDrums: 'studio:dark|machina:acoustic', iPerc: 'latin', iBass: 'pluck:ebass*2|tine:bass', iComp: 'pluck:clean|tonewheel:soul|hammerwork:upright',
  iLead: 'juniper:brass|blown:reed|tonewheel:soul', iPad: 'tonewheel:ballad|tonewheel:soul', xRev: 0.35, xDelay: 0.3, vBass: 0.95,
  fArch: 'song', fThemes: 2, fBreak: 0.3, fContrast: 0.25,
});
g('ska', 'Ska', 'jamaican', { tempo: 130, sw16: 0.5, sw8: 0.56, kDown: 1, kThree: 0.8, kFour: 0.3, sHalf: 0, sRim: 0.2, cBack: 0, cOff8: 1, bFour: 0.9, bWalk: 0.8, bRest1: 0, b8: 0.1,
  scale: 'major', hLoop: 4, hChords: 3, mFifth: 0.5, mPlagal: 0.6, hDom: 0.6, iLead: 'juniper:brass|blown:reed', mPres: 0.85, mDens: 0.5, hOff: 0.4, h7: 0.2, iBass: 'pluck:upright|pluck:ebass', lag: 0 });
g('rocksteady', 'Rocksteady', 'jamaican', { tempo: 92, b8: 0.5, bChord: 0.6, bRest1: 0.15, scale: 'major', hChords: 3, hLoop: 4, iComp: 'pluck:clean|hammerwork:upright|tonewheel:soul' });
g('roots', 'Roots reggae (one-drop)', 'jamaican');
g('steppers', 'Steppers', 'jamaican', { tempo: 136, sw16: 0.52, kDown: 1, kFour: 1, b8: 0.4, hDens: 0.66, pShaker: 0.5, lag: 0 });
g('dub', 'Dub', 'jamaican', { tempo: 74, xDelay: 1, xRev: 0.8, mPres: 0.15, cPres: 0.6, fBreak: 1, fLayer: 0.6, fArch: 'track|through', vBass: 1, bLen: 0.85,
  iLead: 'tapestry:flute|juniper:brass', xLofi: 0.3, sRim: 0.9, pHand: 0.2, dVar: 0.3 });
g('dancehall', 'Dancehall', 'jamaican', { tempo: 96, sw16: 0.5, lag: 0, kDown: 1, sHalf: 0, sBack: 0, sEuc: 1, timeline: 'dembow', sClap: 0.5, sRim: 0.3, hDens: 0.5,
  iDrums: 'machina:hybrid|analog:tight|machina:808', cBack: 0, cOff8: 0.5, cAnt: 0.5, iComp: 'juniper:keys|chip:pwm|tine:keys', iBass: 'tine:bass|monolith:bass', bKick: 0.8, bRest1: 0, bLen: 0.5,
  mPres: 0.6, mRep: 0.5, iLead: 'juniper:brass|chip:lead', xDelay: 0.2, xRev: 0.2, dFill: 0.25, dTom: 0.2 });

// =====================================================================================================
fam('latin', 'Latin / Caribbean', 20, {
  tempo: 96, human: 0.35,
  kDown: 0.1, kThree: 0, kAnt: 0.1, kEuc: 0.3, sBack: 0, sEuc: 0.2, sRim: 0.8, hDens: 0, hRide: 0.3, pEuc: 1, timeline: 'son32', pConga: 1, pBell: 0.7, pShaker: 0.5, pHand: 0.4,
  dFill: 0.5, dTom: 0.7, dCrash: 0.3, dPres: 0.6,
  bDown: 0.25, bEuc: 0.9, bAnt: 0.8, bRest1: 0.6, bFifth: 0.7, bOct: 0.2, bLen: 0.7, bKick: 0, b8: 0.1, bReg: 0.3,
  scale: 'minor', hPerBar: 2, hLoop: 2, hChords: 3, mFifth: 0.6, mPlagal: 0.6, mStep: 0.3, h7: 0.5, hDom: 0.8,
  cDown: 0.3, cEuc: 0.9, cAnt: 0.8, c8: 0.6, cArp: 0.6, cLen: 0.3, cVoice: 0.5, cReg: 0.65, cPad: 0.1,
  mPres: 0.7, mDens: 0.5, mSync: 0.8, mRest: 0.5, mMotif: 0.7,
  iDrums: 'studio:tight', iPerc: 'latin', iBass: 'pluck:upright|pluck:ebass', iComp: 'hammerwork:bright', iLead: 'juniper:brass|blown:reed|blown:flute',
  iPad: 'ensemble:strings', xRev: 0.25, vPerc: 0.85, vDrums: 0.5,
  fArch: 'song|jam', fThemes: 2, fBreak: 0.3,
});
g('salsa', 'Salsa', 'latin');
g('mambo', 'Mambo', 'latin', { tempo: 100, mMotif: 0.9, mRep: 0.3, iLead: 'juniper:brass', hDom: 0.9, h7: 0.7, scale: 'major', timeline: 'son23' });
g('chacha', 'Cha-cha-chá', 'latin', { tempo: 120, pBell: 1, pEuc: 0.3, pShaker: 0.7, pConga: 0.8, bDown: 0.9, bEuc: 0.3, bAnt: 0.3, bRest1: 0, hPerBar: 1, cEuc: 0.4, c8: 0.5,
  timeline: 'son23', scale: 'major', iLead: 'blown:flute|ensemble:violins', kEuc: 0 });
g('bolero', 'Bolero', 'latin', { tempo: 88, pEuc: 0.2, pShaker: 0.6, pConga: 0.5, pBell: 0, sRim: 0.5, sBack: 0.6, sEuc: 0, kEuc: 0, kDown: 0.5, bDown: 1, bRest1: 0, bEuc: 0.2, b8: 0.3, bAnt: 0.3, bLen: 0.8,
  iComp: 'acoustic:classical|pluck:nylon', cArp: 0.9, c8: 0.9, cEuc: 0, cAnt: 0.2, cLen: 0.7, hPerBar: 1, hLoop: 4, hChords: 4, h7: 0.4,
  mPres: 0.9, mLong: 0.5, mDens: 0.4, mSync: 0.4, iLead: 'pluck:nylon|blown:flute|ensemble:violins', fArch: 'song', xRev: 0.4 });
g('cumbia', 'Cumbia', 'latin', { tempo: 92, kDown: 1, kFour: 0.8, kEuc: 0, pShaker: 1, sRim: 0.3, sEuc: 0, pConga: 0.6, pHand: 0.3, timeline: 'tresillo', pEuc: 0.3, pBell: 0.3,
  bDown: 1, bFour: 0.5, bFifth: 1, bRest1: 0, bEuc: 0.3, bAnt: 0.2, cOff8: 0.9, cDown: 0, cEuc: 0, cAnt: 0.1, c8: 0, cArp: 0, cLen: 0.2, hLoop: 2, hChords: 2, hPerBar: 0.5,
  iComp: 'pluck:clean|tine:keys|chip:pwm', iLead: 'tonewheel:flutes|blown:clarinet|juniper:brass', iBass: 'pluck:ebass', dPres: 0.8 });
g('merengue', 'Merengue', 'latin', { tempo: 150, kDown: 1, kFour: 1, kEuc: 0, sBack: 0.2, sEuc: 0, pShaker: 1, pConga: 0.7, pHand: 0.6, pEuc: 0, pBell: 0.2,
  bDown: 1, bFour: 0.4, bFifth: 0.9, bEuc: 0, bRest1: 0, bAnt: 0.1, iComp: 'hammerwork:bright', c16: 0.8, cArp: 0.8, cLen: 0.2, cEuc: 0.2,
  iLead: 'blown:reed|juniper:brass', mDens: 0.8, mArp: 0.5, scale: 'major', hPerBar: 0.5, hLoop: 4, hChords: 2, hDom: 1, mFifth: 0.8, dPres: 0.8 });
g('bachata', 'Bachata', 'latin', { tempo: 128, pHand: 0.9, pShaker: 0.8, pEuc: 0, pConga: 0.2, pBell: 0, kDown: 0.6, kThree: 0.6, kEuc: 0, sRim: 0.2, sEuc: 0, bDown: 1, bEuc: 0.5, bAnt: 0.3, bRest1: 0, bFifth: 0.7,
  iComp: 'pluck:clean|acoustic:classical', cArp: 1, c8: 1, cEuc: 0, cAnt: 0.2, cLen: 0.5, iLead: 'pluck:clean|pluck:nylon', mDens: 0.6, mOrn: 0.3, mReg: 0.7,
  hPerBar: 1, hLoop: 4, hChords: 4, mFifth: 0.6, mPlagal: 0.5, fArch: 'song', iBass: 'pluck:ebass' });
g('reggaeton', 'Reggaeton', 'latin', { tempo: 94, human: 0.05, kDown: 1, kFour: 1, kEuc: 0, sEuc: 1, timeline: 'dembow', sClap: 0.2, sRim: 0.2, hDens: 0.5, hRide: 0, iDrums: 'machina:hybrid|machina:808',
  iBass: 'monolith:bass|tine:bass', bKick: 0.7, bDown: 1, bEuc: 0.3, bRest1: 0, bAnt: 0.3, bLen: 0.7, hLoop: 4, hChords: 4, hPerBar: 1,
  iComp: 'juniper:pluck|hammerwork:bright|juniper:keys', cAnt: 0.5, cArp: 0.4, cEuc: 0.3, c8: 0.2, iLead: 'juniper:lead|chip:flute', mRep: 0.4, mPres: 0.6,
  pEuc: 0, pConga: 0.1, pShaker: 0.3, pBell: 0, pHand: 0, xRev: 0.3, fArch: 'song|track', dPres: 1, vDrums: 0.8, dTom: 0.2, dFill: 0.3 });
g('bossa', 'Bossa nova', 'latin', { tempo: 127, human: 0.4, kDown: 1, kThree: 1, kAnt: 0.28, kEuc: 0, sRim: 1, sEuc: 1, timeline: 'bossa', hDens: 0.66, hRide: 0, hAcc: 0.3, pShaker: 0.5, pConga: 0, pBell: 0, pEuc: 0, pHand: 0,
  bDown: 1, bKick: 1, bFifth: 1, bEuc: 0, bRest1: 0, bAnt: 0.2, bLen: 0.7, iComp: 'acoustic:classical|pluck:nylon', cEuc: 0.6, cAnt: 0.7, cDown: 0.6, c8: 0, cArp: 0.1, cLen: 0.45, cVoice: 0.6,
  h7: 1, h9: 0.8, mFifth: 0.9, hSecDom: 0.4, scale: 'major', hPerBar: 1, hLoop: 8, hChords: 6, iLead: 'blown:flute|blown:breathy|pluck:nylon', mDens: 0.35, mLong: 0.5, mSync: 0.7,
  iDrums: 'machina:brushes|studio:dark', xRev: 0.3, dFill: 0.15, vDrums: 0.5, dPres: 0.9, fArch: 'song|aaba' });
g('samba', 'Samba', 'latin', { tempo: 100, sw16: 0.56, kDown: 1, kThree: 1, kAnt: 0.3, kEuc: 0, pEuc: 1, timeline: 'samba', pShaker: 1, pHand: 0.6, pBell: 0.5, pConga: 0.3, sGhost: 0.7, sRim: 0, sEuc: 0, hRide: 0,
  bKick: 1, bDown: 1, bFifth: 1, bAnt: 0.4, bEuc: 0, bRest1: 0, iComp: 'pluck:nylon|acoustic:classical', c16: 0.8, cAnt: 0.7, cEuc: 0.3, cArp: 0.2, cLen: 0.25,
  scale: 'major', h7: 0.7, mFifth: 0.8, hSecDom: 0.4, hPerBar: 1, hChords: 5, hLoop: 4, iLead: 'blown:flute|juniper:brass|pluck:nylon', mDens: 0.6, vPerc: 1, dPres: 0.8 });
g('baiao', 'Baião / forró', 'latin', { tempo: 100, kDown: 1, kEuc: 1, timeline: 'tresillo', pShaker: 0.9, pEuc: 0, pConga: 0, pBell: 0, pHand: 0.3, sRim: 0.5, sAnt: 0.4, sEuc: 0, hRide: 0,
  bEuc: 1, bDown: 1, bFifth: 0.8, bRest1: 0, scale: 'mixo', hDrone: 0.3, hChords: 2, hLoop: 2, hPerBar: 0.5, iComp: 'tonewheel:flutes|acoustic:classical', c8: 0.6, cAnt: 0.6, cEuc: 0.5, cArp: 0.2,
  iLead: 'tonewheel:flutes|blown:flute', mDens: 0.7, mOrn: 0.3, dPres: 0.8 });
g('tango', 'Tango', 'latin', { tempo: 120, dPres: 0, pEuc: 0, pConga: 0, pBell: 0, pShaker: 0, pHand: 0, cFour: 1, cLen: 0.2, cAnt: 0.3, cEuc: 0, c8: 0, cArp: 0, cDown: 1,
  bFour: 1, bDown: 1, bEuc: 0, bRest1: 0, bLen: 0.3, bWalk: 0.3, bChrom: 0.4, bAnt: 0.2, scale: 'harmonic', mFifth: 0.8, hDom: 1, hSecDom: 0.3, h7: 0.5, hPerBar: 1, hLoop: 8, hChords: 5,
  iComp: 'hammerwork:grand|tonewheel:flutes', iLead: 'tonewheel:flutes|ensemble:violins', mPres: 1, mDens: 0.5, mOrn: 0.4, mLong: 0.4, mStepw: 0.6, mRange: 0.7, mSync: 0.5,
  iBass: 'pluck:upright', iPad: 'ensemble:strings', cPad: 0.3, fArch: 'song', dyn: 0.9, human: 0.4, fContrast: 0.8, fThemes: 3 });
g('soca', 'Soca / calypso', 'latin', { tempo: 125, kDown: 1, kFour: 1, kEuc: 0, sBack: 0.2, sEuc: 1, timeline: 'dembow', sRim: 0.1, hDens: 1, hRide: 0, pBell: 0.7, pShaker: 0.6, pConga: 0.4, pEuc: 0,
  iDrums: 'machina:hybrid|studio:tight', bDown: 1, bEuc: 0.6, bAnt: 0.5, bOct: 0.3, bRest1: 0, iBass: 'pluck:ebass|juniper:bass', scale: 'major', hLoop: 2, hChords: 3, hPerBar: 1, mPlagal: 0.7,
  iComp: 'juniper:brass|hammerwork:bright', cAnt: 0.7, cOff8: 0.4, cEuc: 0.3, iLead: 'tine:bell|juniper:brass', mDens: 0.6, mRep: 0.3, vPerc: 0.7, dPres: 1, vDrums: 0.75 });
g('zouk', 'Zouk / kompa', 'latin', { tempo: 118, kDown: 1, kFour: 1, kEuc: 0, sRim: 0.8, sEuc: 0.8, timeline: 'cinquillo', hDens: 0.66, hOpen: 0.3, hRide: 0, pBell: 0.6, pShaker: 0.5, pConga: 0.3, pEuc: 0,
  bDown: 1, bEuc: 0.5, bAnt: 0.4, bRest1: 0, iBass: 'pluck:ebass', iComp: 'pluck:clean|juniper:keys', cArp: 0.6, c16: 0.5, cLen: 0.3, cAnt: 0.5, cEuc: 0.3, scale: 'major', h7: 0.5,
  hLoop: 4, hChords: 4, hPerBar: 1, iLead: 'juniper:lead|juniper:brass', mDens: 0.5, xRev: 0.35, dPres: 1, vDrums: 0.7 });

// =====================================================================================================
fam('african', 'African', 45, {
  tempo: 112, sw16: 0.53, human: 0.35,
  kThree: 0.3, kAnt: 0.6, kOff8: 0.3, sBack: 0.5, sAnt: 0.6, sGhost: 0.6, sRim: 0.3, hDens: 1, hOpen: 0.3, hAcc: 0.7, pShaker: 1, pEuc: 1, timeline: 'gahu', pConga: 0.7, pHand: 0.4, dFill: 0.4, dVar: 0.4,
  bDown: 0.8, b16: 0.3, b8: 0.3, bAnt: 0.6, bKick: 0.5, bFifth: 0.4, bOct: 0.4, bChord: 0.4, bLen: 0.4,
  scale: 'dorian', hPerBar: 0.25, hLoop: 4, hChords: 2, hDrone: 0.4, h7: 0.7, h9: 0.3, mStep: 0.6, hDom: 0.1,
  cDown: 0.3, c16: 0.5, c8: 0.3, cAnt: 0.7, cArp: 0.5, cLen: 0.2, cVoice: 0.3, cReg: 0.6, cPad: 0.2,
  mPres: 0.8, mDens: 0.45, mMotif: 0.9, mRest: 0.6, mPenta: 0.7, mSync: 0.7, mRep: 0.3,
  iDrums: 'studio:tight', iPerc: 'afro', iBass: 'pluck:ebass', iComp: 'pluck:funk|pluck:clean|tonewheel:soul', iLead: 'juniper:brass|blown:reed', iPad: 'tonewheel:soul|tine:keys',
  xRev: 0.25, vPerc: 0.8,
  fArch: 'jam|track', fLayer: 0.9, fThemes: 2, fBreak: 0.3, fMinutes: 3,
});
g('afrobeat', 'Afrobeat', 'african');
g('highlife', 'Highlife', 'african', { tempo: 118, scale: 'major', hChords: 3, hPerBar: 1, mFifth: 0.5, mPlagal: 0.7, hDom: 0.7, hDrone: 0, h7: 0.2, iComp: 'pluck:clean', cArp: 0.9, c16: 0.6, c8: 0.8,
  timeline: 'son32', kFour: 0.5, sAnt: 0.3, sGhost: 0.3, iLead: 'pluck:clean|juniper:brass', mDens: 0.6, mStepw: 0.8, mPenta: 0.5, bDown: 1, bEuc: 0.4, bAnt: 0.5, bFifth: 0.7, b16: 0.1, fArch: 'song|jam' });
g('afrobeats', 'Afrobeats', 'african', { tempo: 104, sw16: 0.5, human: 0.1, kEuc: 1, timeline: 'tresillo', kAnt: 0.2, kThree: 0, kOff8: 0, sBack: 0, sEuc: 0.7, sRim: 0.7, sClap: 0.4, sAnt: 0.1, sGhost: 0.1, hDens: 0.66, hOff: 0.3,
  pShaker: 0.8, pHand: 0.4, pConga: 0.3, pEuc: 0, iDrums: 'machina:hybrid|analog:tight', iBass: 'tine:bass|monolith:bass', bKick: 0.9, bLen: 0.6, bAnt: 0.4, b16: 0, b8: 0.1,
  scale: 'minor', hChords: 4, hPerBar: 1, hDrone: 0, h7: 0.6, iComp: 'tine:keys|pluck:clean|juniper:pluck', cArp: 0.4, cAnt: 0.6, c16: 0.2, cLen: 0.4,
  iLead: 'blown:flute|tine:bell|juniper:lead', mDens: 0.4, mOrn: 0.2, iPad: 'juniper:pad', cPad: 0.4, xRev: 0.35, fArch: 'song', fLayer: 0.4 });
g('soukous', 'Soukous', 'african', { tempo: 126, sw16: 0.5, kFour: 1, kAnt: 0.1, kOff8: 0, sBack: 0.2, sEuc: 0.9, timeline: 'cinquillo', sRim: 0.2, sAnt: 0.1, sGhost: 0.2, hDens: 0.66, hOpen: 0.2, pShaker: 0.5, pEuc: 0.3,
  iComp: 'pluck:clean', cArp: 1, c16: 0.9, cLen: 0.25, cReg: 0.75, iLead: 'pluck:clean', mDens: 0.85, mArp: 0.5, mStepw: 0.6, mReg: 0.8, mRep: 0.2, mRest: 0.2, mPenta: 0.5,
  scale: 'major', hLoop: 2, hChords: 3, hPerBar: 1, mPlagal: 0.8, mFifth: 0.6, hDom: 0.8, hDrone: 0, h7: 0.1, bDown: 1, bEuc: 0.5, bAnt: 0.5, bFifth: 0.7, bChord: 0.5, b16: 0.2 });
g('ethiojazz', 'Ethio-jazz', 'african', { tempo: 96, sw8: 0.56, scale: 'tizita', kAnt: 0.4, kOff8: 0.1, sBack: 0.8, sGhost: 0.4, sAnt: 0.2, hRide: 0.6, hDens: 0.66, pConga: 0.6, pEuc: 0.3, pShaker: 0.3,
  bDown: 1, bAnt: 0.5, bChord: 0.5, bLen: 0.5, b16: 0.1, iBass: 'pluck:upright|pluck:ebass', iComp: 'tine:wurly|tine:keys|tapestry:vibes', cAnt: 0.6, cLen: 0.5, c16: 0.1, cArp: 0.2, h7: 0.6,
  hDrone: 0.5, iLead: 'blown:reed|tapestry:vibes|juniper:brass', mPenta: 1, mOrn: 0.5, mLong: 0.4, xRev: 0.4, fArch: 'jam' });
g('gnawa', 'Gnawa', 'african', { tempo: 100, meter: '12/8', dPres: 0, pShaker: 1, pHand: 0.3, pEuc: 0, pConga: 0, iPerc: 'frame', iBass: 'pluck:upright', b8: 0.9, b16: 0, bChord: 0.7, bLen: 0.5, bAnt: 0.5, bReg: 0.35, bOct: 0.4, vBass: 1,
  scale: 'minpent', hDrone: 1, hChords: 1, cPres: 0.1, mPres: 0.7, iLead: 'bigmacro:voice|tapestry:choir', mRest: 0.8, mRep: 0.5, mPenta: 1, mDens: 0.4, fArch: 'through|jam', fLayer: 0.5, xRev: 0.3 });
g('desertblues', 'Desert blues', 'african', { tempo: 96, sw8: 0.6, sw16: 0.5, scale: 'minpent', hDrone: 0.9, hChords: 1.5, iComp: 'pluck:clean', c8: 0.8, cArp: 0.8, cAnt: 0.5, cLen: 0.4, c16: 0.2,
  iLead: 'pluck:clean|pluck:overdrive', mPenta: 1, mOrn: 0.6, mBlue: 0.5, mDens: 0.55, mRep: 0.3, mMotif: 0.7, iBass: 'pluck:ebass', bDown: 1, b8: 0.5, b16: 0, bPedal: 0.6, bLen: 0.6,
  kThree: 0.8, kAnt: 0.1, kOff8: 0, sBack: 0.3, sRim: 0.5, sAnt: 0.1, sGhost: 0.1, sClap: 0.6, hDens: 0.3, pHand: 0.7, pShaker: 0.5, pEuc: 0, pConga: 0, iPerc: 'frame', xRev: 0.3, fArch: 'jam|through' });

// =====================================================================================================
fam('jazz', 'Jazz', 240, {
  tempo: 150, sw8: 0.66, human: 0.45, lag: 0.2, dyn: 0.7,
  kDown: 0.25, kThree: 0.1, kFour: 0.15, kAnt: 0.25, kOff8: 0, sBack: 0.1, sAnt: 0.4, sGhost: 0.4, hRide: 1, hOpen: 0, hAcc: 0.6, dFill: 0.4, dCrash: 0.3, dVar: 0.7,
  bFour: 1, bDown: 1, b8: 0.05, bAnt: 0.1, bKick: 0, bWalk: 1, bChrom: 0.6, bChord: 0.6, bRoot: 0.7, bFifth: 0.4, bLen: 0.85, bReg: 0.35,
  scale: 'bebop', hPerBar: 1, hLoop: 8, hChords: 6, mFifth: 1, mPlagal: 0.2, mStep: 0.3, mThird: 0.3, hDom: 1, hSecDom: 0.6, h7: 1, h9: 0.7, hTonic: 0.5, hBorrow: 0.3,
  cDown: 0.3, cAnt: 0.8, c8: 0, cLen: 0.3, cVoice: 0.8, cPad: 0, cReg: 0.55,
  mPres: 1, mDens: 0.7, mSync: 0.6, mStepw: 0.6, mRange: 0.7, mPenta: 0.1, mBlue: 0.4, mOrn: 0.3, mArp: 0.4, mSeq: 0.3, mMotif: 0.3, mLong: 0.15,
  iDrums: 'machina:jazz|machina:brushes|studio:dark', iBass: 'pluck:upright', iComp: 'hammerwork:mellow|hammerwork:grand', iLead: 'blown:reed|blown:clarinet|juniper:brass|tapestry:vibes',
  iPad: 'tapestry:vibes', xRev: 0.3, vDrums: 0.55,
  fArch: 'jam', fThemes: 2, fBreak: 0.1, fContrast: 0.3, fMinutes: 2.6,
});
g('neworleans', 'New Orleans / trad jazz', 'jazz', { tempo: 180, sw8: 0.62, kDown: 1, kThree: 1, kFour: 0.3, sBack: 0.7, sGhost: 0.6, hRide: 0.3, hDens: 0.5, bFour: 0.2, bKick: 1, bWalk: 0.3, bFifth: 0.9, bChrom: 0.2,
  iComp: 'pluck:banjo|hammerwork:honky', cFour: 1, cLen: 0.2, cAnt: 0.1, cDown: 1, cVoice: 0.3, iLead: 'blown:clarinet|juniper:brass', mDens: 0.75, mArp: 0.6, scale: 'major', hSecDom: 0.5, h9: 0.1, h7: 0.6, hChords: 5,
  iBass: 'monolith:brass|pluck:upright', hBlues: 0.3 });
g('swing', 'Swing (big band)', 'jazz', { tempo: 160, kFour: 0.6, kDown: 0.6, hRide: 0.6, hOpen: 0.5, sBack: 0.3, mMotif: 0.9, mRep: 0.3, mDens: 0.5, mRest: 0.5, iLead: 'juniper:brass|blown:reed',
  iComp: 'pluck:jazz|hammerwork:grand', cFour: 0.8, cLen: 0.2, cAnt: 0.3, iPad: 'juniper:brass|tapestry:brass', cPad: 0.3, hBlues: 0.3, h9: 0.4, fArch: 'jam|aaba' });
g('bebop', 'Bebop', 'jazz', { tempo: 210, mDens: 0.9, mArp: 0.5, mBlue: 0.5, kAnt: 0.4, hSecDom: 0.8, iLead: 'blown:reed|juniper:brass', hPerBar: 2 });
g('modal', 'Modal / cool jazz', 'jazz', { tempo: 132, scale: 'dorian', hPerBar: 0.125, hChords: 2, hDrone: 0.5, mFifth: 0.1, mStep: 0.8, hDom: 0, hSecDom: 0, h9: 0.9, cVoice: 1, hSus: 0.6,
  mDens: 0.4, mLong: 0.5, mRest: 0.6, mPenta: 0.4, bWalk: 0.8, bPedal: 0.3, iLead: 'monolith:soft|juniper:brass|blown:reed', xRev: 0.4, iDrums: 'machina:brushes|machina:jazz' });
g('hardbop', 'Hard bop', 'jazz', { tempo: 170, hBlues: 0.4, mBlue: 0.7, mPenta: 0.4, sBack: 0.4, iComp: 'hammerwork:grand|tonewheel:jazz', mMotif: 0.5, mPlagal: 0.5 });
g('jazzwaltz', 'Jazz waltz', 'jazz', { tempo: 150, meter: '3/4' });
g('latinjazz', 'Latin jazz', 'jazz', { tempo: 100, sw8: 0.5, hRide: 0.6, pEuc: 1, timeline: 'son23', pConga: 1, pShaker: 0.4, kEuc: 0.3, kDown: 0.1, sRim: 0.8, sEuc: 0.3, sBack: 0, sAnt: 0.2,
  bEuc: 0.9, bAnt: 0.8, bRest1: 0.5, bFour: 0, bWalk: 0.2, cEuc: 0.8, cAnt: 0.8, c8: 0.4, hPerBar: 2, iPerc: 'latin', mSync: 0.8, h9: 0.8, vPerc: 0.8, iLead: 'blown:flute|juniper:brass|tapestry:vibes' });
g('fusion', 'Jazz fusion', 'jazz', { tempo: 112, sw8: 0.5, sw16: 0.52, lag: 0, kDown: 1, kAnt: 0.7, kOff8: 0.3, kFour: 0, sBack: 0.9, sGhost: 0.7, sAnt: 0.3, hDens: 1, hOpen: 0.3, hRide: 0.3,
  iBass: 'pluck:slap|pluck:ebass|monolith:bass', bFour: 0, b16: 0.6, bAnt: 0.6, bKick: 0.7, bOct: 0.5, bWalk: 0.2, bLen: 0.4, iComp: 'tine:keys|juniper:keys|pluck:funk', cAnt: 0.8, c16: 0.3,
  scale: 'dorian', hPerBar: 0.5, hChords: 4, mThird: 0.6, mStep: 0.5, mFifth: 0.3, hSus: 0.5, h9: 0.9, hSecDom: 0.2, iLead: 'monolith:lead|juniper:lead|blown:reed', mDens: 0.7, mSeq: 0.4, mRange: 0.9,
  meter: '4/4*3|7/8', iDrums: 'studio:tight|machina:acoustic', dFill: 0.8, fArch: 'jam|song', vDrums: 0.75 });
g('manouche', 'Gypsy jazz', 'jazz', { tempo: 190, sw8: 0.62, dPres: 0, iComp: 'acoustic:parlor|pluck:jazz', cFour: 1, cBack: 0.5, cLen: 0.15, cStrum: 0.5, cAnt: 0.1, cDown: 1, cVoice: 0.4,
  bFour: 0.3, bKick: 1, kDown: 1, kThree: 1, bFifth: 0.9, bWalk: 0.4, scale: 'harmonic', h7: 0.8, h9: 0.2, hSecDom: 0.6, hChords: 5,
  iLead: 'pluck:nylon|ensemble:violins|blown:clarinet', mDens: 0.9, mArp: 0.7, mOrn: 0.6 });
g('smoothjazz', 'Smooth jazz', 'jazz', { tempo: 96, sw8: 0.5, sw16: 0.55, lag: 0.1, human: 0.2, kDown: 1, kAnt: 0.4, kFour: 0, sBack: 1, sRim: 0.5, sGhost: 0.2, sAnt: 0.05, hDens: 0.9, hOpen: 0.15, hRide: 0,
  iDrums: 'machina:hybrid|studio:tight', iBass: 'pluck:ebass|tine:bass', bFour: 0, bAnt: 0.5, b16: 0.15, bKick: 0.6, bWalk: 0.1, bChrom: 0.1, iComp: 'tine:keys|juniper:pad', cLen: 0.7, cAnt: 0.5, cPad: 0.6,
  h9: 0.9, mFifth: 0.6, hSecDom: 0.2, hChords: 4, hLoop: 4, scale: 'major', iLead: 'blown:reed|pluck:jazz|juniper:lead', mDens: 0.45, mOrn: 0.5, mLong: 0.4, mMotif: 0.7, mPenta: 0.5,
  xRev: 0.5, fArch: 'song', dVar: 0.2, vDrums: 0.7 });

// =====================================================================================================
fam('blues', 'Blues / soul / funk', 0, {
  tempo: 110, sw8: 0.66, lag: 0.3, human: 0.4, dyn: 0.6,
  kThree: 0.9, kAnt: 0.2, kOff8: 0.2, sGhost: 0.3, hRide: 0.2, hAcc: 0.6, dFill: 0.5,
  bFour: 0.5, b8: 0.6, bWalk: 0.6, bChord: 0.7, bFifth: 0.6, bOct: 0.4, bChrom: 0.2, bLen: 0.6, bKick: 0.2,
  scale: 'bluesmaj', hBlues: 1, hDom7: 1, h7: 1, hPerBar: 1, hLoop: 12, hChords: 3, mPlagal: 0.7, mFifth: 0.5,
  c8: 0.7, cAnt: 0.3, cLen: 0.4, cVoice: 0.3, cStrum: 0.3, cPad: 0.2,
  mPres: 0.9, mDens: 0.5, mPenta: 0.8, mBlue: 1, mRest: 0.7, mMotif: 0.7, mOrn: 0.4, mStepw: 0.5, mRep: 0.3, mSync: 0.5,
  iDrums: 'studio:fat|studio:dark', iBass: 'pluck:ebass|pluck:upright', iComp: 'pluck:overdrive|hammerwork:upright|tonewheel:rock', iLead: 'pluck:lead|blown:reed|pluck:overdrive',
  iPad: 'tonewheel:soul', xRev: 0.25, xDrive: 0.35,
  fArch: 'jam', fPhrase: 12, fThemes: 1, fBreak: 0.2, fContrast: 0.4,
});
g('delta', 'Delta blues', 'blues', { tempo: 84, dPres: 0.3, kFour: 1, sBack: 0, hDens: 0, iComp: 'acoustic:parlor|pluck:nylon', c8: 0.8, cArp: 0.5, bPres: 0.2, iLead: 'pluck:clean', mOrn: 0.6,
  hChords: 2.5, hBlues: 0.8, human: 0.7, xLofi: 0.4, xRev: 0.15, xDrive: 0.1, cPad: 0 });
g('chicagoblues', 'Chicago blues', 'blues');
g('jumpblues', 'Jump blues', 'blues', { tempo: 160, sw8: 0.64, iLead: 'juniper:brass|blown:reed', mMotif: 0.95, mRep: 0.3, bFour: 1, bWalk: 0.7, iComp: 'hammerwork:upright', c8: 0.8, hRide: 0.5, xDrive: 0.2, lag: 0.1 });
g('motown', 'Motown', 'blues', { tempo: 118, sw8: 0.5, kThree: 0.7, kAnt: 0.3, sFour: 0.6, pTamb: 1, iBass: 'pluck:ebass', b8: 0.5, b16: 0.35, bAnt: 0.6, bChrom: 0.5, bWalk: 0.5, bOct: 0.3, bLen: 0.5, bFour: 0, bKick: 0.3,
  scale: 'major', hBlues: 0, hDom7: 0, h7: 0.3, hLoop: 4, hChords: 4, mFifth: 0.6, mPlagal: 0.6, mStep: 0.3, hSecDom: 0.3, iComp: 'pluck:clean|hammerwork:bright|tapestry:vibes', cBack: 1, cDown: 0.5, cLen: 0.2, c8: 0.2,
  iPad: 'ensemble:strings|juniper:brass', cPad: 0.6, iLead: 'ensemble:violins|juniper:brass|blown:reed', mPenta: 0.5, mBlue: 0.2, fArch: 'song', fPhrase: 8, fThemes: 2, iDrums: 'studio:tight',
  xRev: 0.35, xDrive: 0.1, fContrast: 0.5, lag: 0.05 });
g('stax', 'Memphis soul', 'blues', { tempo: 108, sw8: 0.5, sw16: 0.54, lag: 0.5, kThree: 0.5, kAnt: 0.4, sGhost: 0.2, iBass: 'pluck:ebass', b8: 0.3, bAnt: 0.5, bKick: 0.7, bFifth: 0.5, bOct: 0.3, bLen: 0.5, bFour: 0, bWalk: 0.2,
  scale: 'mixo', hBlues: 0.2, hDom7: 0.5, h7: 0.6, hPerBar: 0.5, hLoop: 4, mPlagal: 0.8, iComp: 'pluck:clean|tonewheel:soul|tine:wurly', cBack: 0.6, cAnt: 0.4, cLen: 0.25, c8: 0.2,
  iLead: 'juniper:brass|blown:reed', mMotif: 0.9, mDens: 0.35, fArch: 'song', fPhrase: 8, fThemes: 2, xDrive: 0.15 });
g('gospel', 'Gospel', 'blues', { tempo: 100, meter: '12/8', sw8: 0.5, kThree: 1, sGhost: 0.4, hRide: 0.3, pTamb: 0.8, sClap: 0.7, iComp: 'hammerwork:grand|tonewheel:gospel', cDown: 1, c8: 0.6, cLen: 0.7, cVoice: 0.7, cAnt: 0.4,
  iPad: 'tonewheel:gospel', cPad: 0.8, iBass: 'pluck:ebass', bWalk: 0.6, bChrom: 0.5, bAnt: 0.4, bFour: 0.3, b8: 0.3, scale: 'major', hBlues: 0, hDom7: 0.2, h7: 0.8, h9: 0.5, hSecDom: 0.7, mFifth: 0.8, mPlagal: 0.9,
  hBorrow: 0.4, hPerBar: 2, hLoop: 4, hChords: 6, iLead: 'tapestry:choir|bigmacro:voice|tonewheel:gospel', mOrn: 0.7, mBlue: 0.6, mRest: 0.5, fArch: 'song', fContrast: 0.9, hLift: 0.7, fPhrase: 8, fThemes: 2, xDrive: 0.1, xRev: 0.45 });
g('jbfunk', 'Funk', 'blues', { tempo: 108, sw8: 0.5, sw16: 0.52, lag: 0, kAnt: 0.7, kOff8: 0.3, kThree: 0.2, sGhost: 0.8, sAnt: 0.4, hDens: 1, hOpen: 0.3, hRide: 0, hAcc: 0.7,
  iBass: 'pluck:ebass', b16: 0.6, bAnt: 0.6, bKick: 0.8, bOct: 0.5, bChrom: 0.3, bLen: 0.3, bFour: 0, b8: 0.3, bChord: 0.5, bWalk: 0.1, scale: 'dorian', hDrone: 0.8, hChords: 1.5, hBlues: 0, hDom7: 0.8, h9: 0.8, hPerBar: 0.25, hLoop: 4,
  iComp: 'pluck:funk', c16: 0.9, cAnt: 0.7, cLen: 0.12, cDown: 0.4, c8: 0.2, cReg: 0.7, iLead: 'juniper:brass|blown:reed', mMotif: 1, mDens: 0.35, mRep: 0.5, mBlue: 0.5, iPad: 'tonewheel:soul', cPad: 0.15,
  fArch: 'jam|song', fPhrase: 8, fBreak: 0.6, dFill: 0.3, dVar: 0.2, iDrums: 'studio:tight', xRev: 0.15, xDrive: 0.15, fThemes: 2 });
g('pfunk', 'P-funk', 'blues', { tempo: 100, sw8: 0.5, sw16: 0.54, lag: 0.4, iBass: 'monolith:bass', b16: 0.4, bAnt: 0.6, bOct: 0.5, bLen: 0.6, bFour: 0, b8: 0.2, bWalk: 0.1, kAnt: 0.5, sClap: 0.8, hOpen: 0.3, hRide: 0,
  iComp: 'tine:keys|juniper:keys|pluck:funk', c16: 0.5, cAnt: 0.6, c8: 0.2, iLead: 'monolith:lead', mLong: 0.5, mOrn: 0.5, mReg: 0.8, mDens: 0.4, iPad: 'juniper:strings|ensemble:strings', cPad: 0.5,
  scale: 'dorian', hDrone: 0.6, h9: 0.8, hDom7: 0.5, hBlues: 0, hLoop: 4, hPerBar: 0.5, hChords: 2, fArch: 'jam|song', fPhrase: 8, xRev: 0.3, xDrive: 0.2, fThemes: 2 });
g('secondline', 'New Orleans second line', 'blues', { tempo: 100, sw8: 0.5, sw16: 0.6, kEuc: 0.9, timeline: 'son32', kThree: 0.2, sGhost: 1, sAnt: 0.7, sBack: 0.6, sEuc: 0.5, hDens: 0.2, hRide: 0, pBell: 0.4, pTamb: 0.5,
  iBass: 'monolith:brass', bEuc: 0.6, bAnt: 0.5, bFifth: 0.8, bFour: 0.3, b8: 0.2, bLen: 0.5, bWalk: 0.3, iLead: 'juniper:brass|blown:reed', mDens: 0.6, mMotif: 0.8, mBlue: 0.6,
  iComp: 'juniper:brass|hammerwork:upright', cAnt: 0.7, cLen: 0.25, c8: 0.2, hBlues: 0.5, hDom7: 0.7, dVar: 0.6, xDrive: 0.1 });
g('gogo', 'Go-go', 'blues', { tempo: 88, sw8: 0.5, sw16: 0.62, kAnt: 0.7, kOff8: 0.4, kThree: 0.4, sGhost: 0.6, hDens: 1, hOpen: 0.3, hRide: 0, pConga: 1, pHand: 0.8, pBell: 0.7, pTamb: 0.3, iPerc: 'latin',
  iBass: 'pluck:ebass', b16: 0.4, bAnt: 0.6, bKick: 0.7, bFour: 0, b8: 0.3, bWalk: 0.1, scale: 'dorian', hDrone: 0.7, h9: 0.7, hDom7: 0.5, hBlues: 0, hLoop: 4, hPerBar: 0.5, hChords: 2,
  iComp: 'pluck:funk|tine:keys', c16: 0.6, cAnt: 0.7, c8: 0.2, cLen: 0.2, iLead: 'juniper:brass', mMotif: 1, fPhrase: 8, vPerc: 0.9, xDrive: 0.15 });

// =====================================================================================================
fam('rock', 'Rock', 355, {
  tempo: 124, human: 0.3,
  kThree: 0.9, kAnt: 0.25, kOff8: 0.15, hOpen: 0.15, dFill: 0.7, dTom: 0.7, dCrash: 0.8,
  b8: 0.85, bAnt: 0.2, bFifth: 0.2, bOct: 0.1, bChord: 0.1, bWalk: 0.15, bLen: 0.7, bReg: 0.3,
  scale: 'major', hBorrow: 0.5, hLoop: 4, hChords: 4, mPlagal: 0.8, mFifth: 0.4, mStep: 0.4, hPower: 0.6, hDom: 0.5,
  cDown: 1, c8: 0.7, cAnt: 0.3, cLen: 0.7, cStrum: 0.3, cVoice: 0.2, cPad: 0.1, cReg: 0.4,
  mPres: 0.8, mPenta: 0.7, mBlue: 0.4, mMotif: 0.7, mOrn: 0.2,
  iDrums: 'studio:fat|studio:sticks', iBass: 'pluck:pick|pluck:ebass', iComp: 'pluck:overdrive', iLead: 'pluck:lead|pluck:overdrive', iPad: 'tonewheel:rock', xDrive: 0.45,
  fArch: 'song', fThemes: 3, fBreak: 0.2, fContrast: 0.6, fMinutes: 2.4,
});
g('rockabilly', 'Rockabilly', 'rock', { tempo: 180, sw8: 0.6, kThree: 1, sGhost: 0.8, sFour: 0.3, hDens: 0.3, iBass: 'pluck:upright|pluck:slap', bFour: 1, bWalk: 0.6, bFifth: 0.8, b8: 0.2,
  iComp: 'pluck:clean|acoustic:dreadnought', c8: 0.6, cBack: 0.5, hPower: 0, h7: 0.4, hDom7: 0.6, hBlues: 0.7, scale: 'bluesmaj', iLead: 'pluck:clean', mBlue: 0.7, mDens: 0.65, mOrn: 0.3,
  xDelay: 0.5, xDrive: 0.2, iDrums: 'studio:sticks|machina:brushes', fPhrase: 12 });
g('surf', 'Surf rock', 'rock', { tempo: 160, kThree: 0.6, kAnt: 0.4, sAnt: 0.3, hRide: 0.5, iComp: 'pluck:clean', c16: 0.5, c8: 0.8, hPower: 0.1, iLead: 'pluck:clean', mDens: 0.8, mRep: 0.6, mOrn: 0.3,
  scale: 'harmonic', mStep: 0.8, xRev: 0.8, xDrive: 0.15, mPenta: 0.2, mBlue: 0.1, hBorrow: 0.2 });
g('britinvasion', 'British invasion', 'rock', { tempo: 132, hPower: 0.1, h7: 0.2, hChords: 5, mFifth: 0.6, mPlagal: 0.7, hBorrow: 0.3, mThird: 0.3, iComp: 'pluck:clean|pluck:overdrive', c8: 0.8, cStrum: 0.5, cBack: 0.3,
  iLead: 'pluck:clean|tonewheel:rock', mPenta: 0.4, mBlue: 0.2, mDens: 0.5, mStepw: 0.8, pTamb: 0.7, sClap: 0.2, xDrive: 0.2, b8: 0.7, bChord: 0.4, bWalk: 0.4 });
g('psychedelic', 'Psychedelic rock', 'rock', { tempo: 104, scale: 'mixo', hDrone: 0.5, hChords: 3, mStep: 0.7, hBorrow: 0.6, iComp: 'pluck:overdrive|tonewheel:rock|tapestry:worn', cLen: 0.9, cPad: 0.6,
  iPad: 'tapestry:strings|tonewheel:rock', iLead: 'pluck:sitar|pluck:lead|tapestry:flute', mOrn: 0.5, mLong: 0.5, mSeq: 0.3, xDelay: 0.7, xRev: 0.7, xDrive: 0.4, hRide: 0.4, dFill: 0.8,
  fArch: 'song|jam', pTamb: 0.4 });
g('hardrock', 'Hard rock', 'rock', { tempo: 128, xDrive: 0.8, hPower: 0.9, c8: 0.8, c16: 0.2, cAnt: 0.5, cLen: 0.5, b8: 0.8, bAnt: 0.4, bKick: 0.7, scale: 'blues', hChords: 3, mStep: 0.5, mPlagal: 0.6, mThird: 0.5,
  iComp: 'pluck:dist|pluck:overdrive', iLead: 'pluck:lead', mBlue: 0.8, mPenta: 0.9, mDens: 0.6, mOrn: 0.5, mRange: 0.8, iDrums: 'studio:fat', kAnt: 0.4, dFill: 0.8, hOpen: 0.4 });
g('prog', 'Progressive rock', 'rock', { tempo: 126, meter: '7/8|4/4|5/4', hChords: 6, hPerBar: 1, mThird: 0.6, mStep: 0.5, hBorrow: 0.6, hSus: 0.4, h7: 0.4, h9: 0.3, hPower: 0.3,
  iComp: 'tonewheel:rock|pluck:overdrive|tapestry:strings', cArp: 0.5, iLead: 'monolith:lead|pluck:lead|tapestry:flute', mDens: 0.7, mSeq: 0.6, mArp: 0.5, mRange: 0.9, mStepw: 0.5,
  iPad: 'tapestry:strings|tapestry:choir', cPad: 0.6, b8: 0.7, b16: 0.3, bChord: 0.5, dFill: 1, dVar: 0.6, sGhost: 0.4, hRide: 0.4, fContrast: 0.9, fMinutes: 3, scale: 'dorian', mPenta: 0.3 });
g('punk', 'Punk', 'rock', { tempo: 180, kThree: 0.8, kOff8: 0.5, kAnt: 0.3, hOpen: 0.5, hRide: 0.3, iComp: 'pluck:dist', c8: 1, cLen: 0.6, hPower: 1, cAnt: 0.1, cStrum: 0.1, iBass: 'pluck:pick', b8: 1, bLen: 0.6, bFifth: 0,
  hChords: 3, hPerBar: 1, mPlagal: 0.9, mFifth: 0.5, mStep: 0.3, hBorrow: 0.3, iLead: 'pluck:dist|pluck:lead', mDens: 0.4, mRep: 0.5, mPenta: 0.5, mStepw: 0.8, mPres: 0.5,
  xDrive: 0.9, dFill: 0.5, dTom: 0.5, human: 0.5, fMinutes: 1.6, fThemes: 2, xRev: 0.15 });
g('postpunk', 'Post-punk', 'rock', { tempo: 140, iBass: 'pluck:pick', b8: 0.9, bReg: 0.7, bChord: 0.6, bWalk: 0.5, bOct: 0.3, vBass: 0.95, kThree: 0.6, kFour: 0.3, kAnt: 0.3, hDens: 1, hOpen: 0.4, dTom: 0.9,
  iComp: 'pluck:clean', c16: 0.5, cAnt: 0.6, cLen: 0.3, cArp: 0.5, hPower: 0, cReg: 0.7, scale: 'minor', hChords: 2.5, mStep: 0.7, hBorrow: 0.2, iLead: 'pluck:clean|juniper:lead', mDens: 0.4, mRep: 0.5, mBlue: 0,
  iPad: 'juniper:strings', cPad: 0.3, xRev: 0.45, xDelay: 0.35, xDrive: 0.25, iDrums: 'studio:tight|analog:tight' });
g('newwave', 'New wave', 'rock', { tempo: 136, iDrums: 'analog:tight|machina:hybrid|studio:tight', kFour: 0.4, sClap: 0.3, hDens: 0.9, iBass: 'juniper:bass|monolith:bass|pluck:pick', b8: 0.95, bOct: 0.4,
  iComp: 'juniper:keys|pluck:clean|juniper:brass', c8: 0.6, cAnt: 0.4, cArp: 0.3, hPower: 0.1, iLead: 'juniper:lead|monolith:lead', mDens: 0.5, mStepw: 0.7, mPenta: 0.4, mBlue: 0,
  iPad: 'juniper:strings', cPad: 0.5, scale: 'minor', mThird: 0.4, mStep: 0.5, xDrive: 0.15, xRev: 0.35, human: 0.15 });
g('shoegaze', 'Shoegaze', 'rock', { tempo: 96, xRev: 1, xDrive: 0.8, xDelay: 0.5, iComp: 'pluck:dist|pluck:overdrive', c8: 0.9, c16: 0.4, cLen: 1, cStrum: 0.6, hPower: 0.2, hSus: 0.6, h9: 0.5, cVoice: 0.7,
  iPad: 'ensemble:lush|juniper:pad|bigmacro:swarm', cPad: 0.9, vPad: 0.7, iLead: 'tapestry:choir|bigmacro:voice|pluck:lead', mLong: 0.8, mDens: 0.25, mPres: 0.6, vLead: 0.5, scale: 'lydian',
  hChords: 3, hPerBar: 0.5, mStep: 0.6, mPlagal: 0.6, hBorrow: 0.2, b8: 0.9, iBass: 'pluck:pick', kThree: 0.7, hRide: 0.5, hOpen: 0.5, vDrums: 0.65, xBright: 0.35, fContrast: 0.7, mBlue: 0, mPenta: 0.4 });
g('grunge', 'Grunge', 'rock', { tempo: 116, xDrive: 0.85, iComp: 'pluck:dist|pluck:clean', cLen: 0.8, hPower: 0.8, scale: 'minor', mStep: 0.6, mThird: 0.6, fContrast: 1, iLead: 'pluck:lead', mBlue: 0.5, mDens: 0.4, mLong: 0.4,
  iBass: 'pluck:pick', b8: 0.8, kAnt: 0.4, sGhost: 0.2, hOpen: 0.5, hRide: 0.3, iDrums: 'studio:fat|studio:dark' });
g('indie', 'Indie rock', 'rock', { tempo: 124, iComp: 'pluck:clean|acoustic:dreadnought', c16: 0.3, cArp: 0.4, cAnt: 0.4, cLen: 0.5, hPower: 0.1, hSus: 0.3, h7: 0.3, h9: 0.2, mThird: 0.5, mPlagal: 0.6, hBorrow: 0.2,
  iLead: 'pluck:clean|tine:bell|juniper:lead', mStepw: 0.8, mPenta: 0.5, mBlue: 0.1, kThree: 0.7, kAnt: 0.35, hDens: 0.8, pTamb: 0.4, pShaker: 0.3, sClap: 0.2, xDrive: 0.2, xRev: 0.35,
  iDrums: 'studio:tight|studio:sticks', b8: 0.7, bChord: 0.3 });
g('mathrock', 'Math rock', 'rock', { tempo: 140, meter: '7/8|5/4|4/4', iComp: 'pluck:clean', cArp: 1, c16: 0.8, cAnt: 0.7, cLen: 0.3, cReg: 0.8, iLead: 'pluck:clean', mArp: 0.7, mDens: 0.8, mSeq: 0.5, mStepw: 0.4, mReg: 0.8,
  kAnt: 0.7, sAnt: 0.5, sGhost: 0.5, dVar: 0.9, dFill: 0.9, hDens: 0.8, iBass: 'pluck:pick', b16: 0.4, b8: 0.4, bAnt: 0.6, bChord: 0.5, bKick: 0.8, scale: 'lydian', h9: 0.6, hSus: 0.5, hPower: 0,
  hChords: 5, mThird: 0.6, xDrive: 0.15, xRev: 0.3, mBlue: 0, mPenta: 0.3, hBorrow: 0.2, human: 0.15 });
g('motorik', 'Krautrock (motorik)', 'rock', { tempo: 148, kFour: 0.9, kOff8: 0.15, kAnt: 0.05, hAcc: 0.2, dFill: 0.1, dVar: 0.05, dCrash: 0.1, iBass: 'pluck:pick|monolith:bass', b8: 1, bPedal: 0.7, bLen: 0.6,
  hDrone: 0.85, hChords: 1.5, scale: 'mixo', iComp: 'pluck:clean|juniper:keys|tonewheel:rock', c8: 0.8, cLen: 0.6, cArp: 0.3, hPower: 0.2, iPad: 'juniper:strings|tapestry:strings', cPad: 0.7,
  iLead: 'monolith:soft|juniper:lead|pluck:lead', mLong: 0.7, mDens: 0.25, mPres: 0.6, xDelay: 0.6, xRev: 0.5, xDrive: 0.25, fArch: 'through|track', fLayer: 0.9, fMinutes: 3.2, fThemes: 1, human: 0.1 });

// =====================================================================================================
fam('metal', 'Metal', 265, {
  tempo: 150, human: 0.15, dyn: 0.3,
  kThree: 0.8, kAnt: 0.4, kOff8: 0.4, kDbl: 0.15, hRide: 0.4, hOpen: 0.4, dFill: 0.8, dTom: 0.8, dCrash: 0.9,
  b8: 0.9, b16: 0.35, bKick: 0.8, bFifth: 0.1, bLen: 0.6, bReg: 0.25,
  scale: 'minor', hPower: 1, hLoop: 4, hChords: 4, mStep: 0.7, mThird: 0.5, mFifth: 0.2, mPlagal: 0.2, hDom: 0.3, hBorrow: 0.3,
  cDown: 1, c8: 0.9, c16: 0.45, cAnt: 0.4, cLen: 0.5, cStrum: 0.05, cReg: 0.3, cPad: 0,
  mPres: 0.85, mDens: 0.6, mStepw: 0.7, mRange: 0.8, mOrn: 0.5, mSeq: 0.5, mArp: 0.4, mPenta: 0.3, mBlue: 0.2, mMotif: 0.7,
  iDrums: 'studio:fat', iBass: 'pluck:pick', iComp: 'pluck:dist', iLead: 'pluck:lead', iPad: 'ensemble:strings', xDrive: 0.9, xRev: 0.25, vComp: 0.75,
  fArch: 'song', fThemes: 3, fContrast: 0.6, fBreak: 0.3, fMinutes: 2.8,
});
g('heavymetal', 'Classic heavy metal', 'metal');
g('thrash', 'Thrash metal', 'metal', { tempo: 190, kDbl: 0.5, kOff8: 0.7, c16: 0.9, cLen: 0.25, scale: 'phrygian', mStep: 0.9, bChrom: 0.4, mDens: 0.8, mSeq: 0.6, mArp: 0.5, hRide: 0.5, xDrive: 1, dFill: 0.9 });
g('doom', 'Doom metal', 'metal', { tempo: 62, kThree: 0.6, kAnt: 0.15, kOff8: 0.1, kDbl: 0, sHalf: 0.5, hDens: 0.33, hRide: 0.6, hOpen: 0.7, c8: 0.2, cLen: 1, c16: 0, b8: 0.2, b16: 0, bLen: 1,
  scale: 'blues', hChords: 3, hPerBar: 0.5, mStep: 0.6, mThird: 0.5, mDens: 0.3, mLong: 0.7, mBlue: 0.7, mPenta: 0.8, xDrive: 1, xRev: 0.5, xBright: 0.25, iPad: 'tonewheel:rock', cPad: 0.3,
  fMinutes: 3, lag: 0.5, human: 0.3 });
g('death', 'Death metal', 'metal', { tempo: 200, kDbl: 0.9, sBack: 0.5, sFour: 0.7, sAnt: 0.3, hRide: 0.7, c16: 1, cLen: 0.2, b16: 0.9, scale: 'chromatic', mStep: 1, mThird: 0.6, mFifth: 0, mPlagal: 0, hDom: 0, hTonic: 0.5,
  hChords: 5, hPerBar: 2, mDens: 0.8, mStepw: 0.5, mArp: 0.5, mPenta: 0, mBlue: 0, mPres: 0.5, meter: '4/4*3|7/8', xDrive: 1, xBright: 0.4, dVar: 0.6, dFill: 0.9 });
g('blackmetal', 'Black metal', 'metal', { tempo: 170, kDbl: 0.7, sFour: 0.9, sBack: 0.5, hRide: 0.6, hDens: 1, hOpen: 0.5, c16: 1, cLen: 0.6, hPower: 0.3, scale: 'harmonic', mThird: 0.7, hPerBar: 0.5,
  iPad: 'ensemble:lush|tapestry:choir', cPad: 0.6, mPres: 0.6, mLong: 0.5, mDens: 0.5, mRep: 0.8, xRev: 0.8, xLofi: 0.4, xBright: 0.65, vBass: 0.5, fArch: 'song|through', fContrast: 0.5 });

// =====================================================================================================
fam('country', 'Country / folk', 95, {
  tempo: 116, sw8: 0.56, human: 0.35,
  kThree: 1, kAnt: 0.05, kOff8: 0, sGhost: 0.3, sRim: 0.3, hDens: 0.5, hAcc: 0.4, dFill: 0.3, dCrash: 0.3, vDrums: 0.6,
  bKick: 1, bFifth: 1, bWalk: 0.35, bAnt: 0.05, b8: 0.05, bLen: 0.6, bChrom: 0.15,
  scale: 'major', hPerBar: 0.5, hLoop: 8, hChords: 3, mFifth: 0.7, mPlagal: 0.8, mStep: 0.1, mThird: 0.05, hDom: 0.9, h7: 0.2, hSecDom: 0.15, hBorrow: 0.05,
  cBack: 1, cDown: 0.6, c8: 0.3, cAnt: 0.05, cLen: 0.3, cStrum: 0.6, cVoice: 0.3, cPad: 0.05,
  mPres: 0.9, mDens: 0.5, mPenta: 0.7, mStepw: 0.75, mOrn: 0.5, mBlue: 0.3, mChord: 0.7,
  iDrums: 'studio:sticks|machina:brushes', iBass: 'pluck:upright|pluck:ebass', iComp: 'acoustic:dreadnought', iLead: 'pluck:clean|ensemble:violins|hammerwork:honky', iPad: 'tonewheel:ballad',
  fArch: 'song', fThemes: 2, fContrast: 0.4, fBreak: 0.1,
});
g('oldtime', 'Old-time', 'country', { tempo: 112, sw8: 0.54, dPres: 0, iLead: 'ensemble:violins', mDens: 0.9, mStepw: 0.8, mOrn: 0.6, mSeq: 0.4, mRep: 0.2, mRest: 0.1, mMotif: 0.8,
  iComp: 'pluck:banjo|acoustic:parlor', c8: 0.7, c16: 0.4, cArp: 0.6, cBack: 0.5, bPres: 0.3, scale: 'mixo', hChords: 2.5, hDrone: 0.3, mStep: 0.5 });
g('bluegrass', 'Bluegrass', 'country', { tempo: 150, sw8: 0.5, human: 0.25, dPres: 0, iComp: 'pluck:banjo|acoustic:dreadnought', cArp: 0.8, c16: 0.9, cLen: 0.2, iBass: 'pluck:upright',
  iLead: 'pluck:banjo|ensemble:violins|pluck:clean', mDens: 1, mArp: 0.5, mBlue: 0.4, mPenta: 0.6, mRest: 0.15, fArch: 'jam' });
g('honkytonk', 'Honky-tonk', 'country');
g('westernswing', 'Western swing', 'country', { tempo: 170, sw8: 0.64, h7: 0.8, h9: 0.3, hSecDom: 0.5, mFifth: 0.9, bFour: 1, bWalk: 0.8, bKick: 0, hRide: 0.4, iLead: 'ensemble:violins|pluck:jazz|pluck:clean',
  mDens: 0.7, mArp: 0.4, mBlue: 0.4, iComp: 'pluck:jazz|hammerwork:honky', cFour: 1, cLen: 0.2, cBack: 0, fArch: 'jam|song', hChords: 5 });
g('outlaw', 'Outlaw country', 'country', { tempo: 104, sw8: 0.5, lag: 0.3, kFour: 0.5, iBass: 'pluck:ebass', b8: 0.5, bFifth: 0.7, bKick: 0.6, iComp: 'acoustic:dreadnought|pluck:clean', c8: 0.6, cBack: 0.5,
  iLead: 'pluck:clean|pluck:overdrive', mBlue: 0.5, mDens: 0.4, scale: 'mixo', hBorrow: 0.3, xDrive: 0.25, vDrums: 0.7 });
g('popcountry', 'Pop country', 'country', { tempo: 124, sw8: 0.5, kThree: 0.8, kAnt: 0.3, hDens: 0.8, pTamb: 0.4, pShaker: 0.4, iDrums: 'studio:tight|studio:fat', iBass: 'pluck:ebass|pluck:pick', b8: 0.8, bFifth: 0.3, bKick: 0.5,
  iComp: 'acoustic:dreadnought|pluck:overdrive|pluck:clean', c8: 0.8, c16: 0.4, cLen: 0.6, cBack: 0.2, iPad: 'tonewheel:ballad|ensemble:strings', cPad: 0.4, hChords: 4, hPerBar: 1, hLoop: 4, mThird: 0.3, hDom: 0.7,
  iLead: 'pluck:clean|ensemble:violins|pluck:banjo', xDrive: 0.3, xRev: 0.35, fContrast: 0.8, fThemes: 3, vDrums: 0.8, sRim: 0 });
g('celtic', 'Celtic (jig)', 'country', { tempo: 116, meter: '6/8', sw8: 0.5, dPres: 0, pHand: 0.8, iPerc: 'frame', vPerc: 0.7, iLead: 'ensemble:violins|blown:flute', mDens: 1, mStepw: 0.8, mOrn: 0.8, mSeq: 0.4, mRest: 0.05, mMotif: 0.8, mBlue: 0,
  iComp: 'acoustic:dreadnought|pluck:harp', c8: 0.8, cArp: 0.4, cStrum: 0.5, cLen: 0.5, cBack: 0.2, cDown: 1, hSus: 0.4, hPower: 0.3, bPres: 0.3, bPedal: 0.5, scale: 'dorian', hChords: 3, mStep: 0.8, mFifth: 0.3, hDom: 0.2, hPerBar: 1,
  iPad: 'tonewheel:flutes', cPad: 0.2 });
g('polka', 'Polka', 'country', { tempo: 120, sw8: 0.5, kFour: 1, sBack: 0, hOff: 1, hDens: 0.66, bFour: 1, bKick: 0, bLen: 0.3, iBass: 'monolith:brass|pluck:upright', cOff8: 1, cDown: 0, cBack: 0, c8: 0, cLen: 0.15,
  iComp: 'tonewheel:flutes|hammerwork:honky', iLead: 'tonewheel:flutes|blown:clarinet|juniper:brass', mDens: 0.75, mStepw: 0.7, mArp: 0.5, mOrn: 0.3, mRest: 0.2, mBlue: 0, mFifth: 0.9, mPlagal: 0.5, hDom: 1, hPerBar: 1,
  iDrums: 'studio:sticks', fThemes: 3, hLift: 0.5 });
g('klezmer', 'Klezmer', 'country', { tempo: 132, sw8: 0.5, scale: 'hijaz', kFour: 0.6, sBack: 0.2, sEuc: 0.5, timeline: 'tresillo', hOff: 0.8, bFour: 0.8, bEuc: 0.3, bKick: 0.3, iBass: 'pluck:upright|monolith:brass',
  cOff8: 1, cBack: 0, cDown: 0, c8: 0, cLen: 0.15, iComp: 'tonewheel:flutes|hammerwork:upright', iLead: 'blown:clarinet|ensemble:violins', mDens: 0.8, mOrn: 1, mStepw: 0.85, mSeq: 0.4, mRange: 0.7, mPenta: 0.1,
  hChords: 3, mStep: 0.6, mFifth: 0.6, fThemes: 3, fContrast: 0.6 });
g('zydeco', 'Zydeco', 'country', { tempo: 150, sw8: 0.58, kFour: 0.6, pShaker: 1, hDens: 0.3, iComp: 'tonewheel:flutes', c8: 0.8, cAnt: 0.5, cLen: 0.3, cOff8: 0.4, cBack: 0.3,
  iLead: 'tonewheel:flutes|pluck:clean|ensemble:violins', mDens: 0.7, mBlue: 0.6, mRep: 0.4, iBass: 'pluck:ebass', b8: 0.6, bFifth: 0.7, bKick: 0.5, scale: 'bluesmaj', hBlues: 0.4, hDom7: 0.6, hChords: 2.5, xDrive: 0.2, vDrums: 0.75, iPerc: 'shaker' });
g('norteno', 'Norteño / Tex-Mex', 'country', { tempo: 112, sw8: 0.5, sBack: 0, hOff: 0.9, hDens: 0.66, sRim: 0.6, iBass: 'pluck:ebass', bFour: 1, bLen: 0.35, bKick: 0, cOff8: 1, cDown: 0, cBack: 0, c8: 0, cLen: 0.15,
  iComp: 'pluck:nylon|acoustic:dreadnought', iLead: 'tonewheel:flutes', mDens: 0.75, mOrn: 0.6, mArp: 0.5, mStepw: 0.7, mChord: 0.8, mBlue: 0, mFifth: 0.9, hDom: 1 });
g('shanty', 'Sea shanty', 'country', { tempo: 96, meter: '6/8', sw8: 0.5, dPres: 0.25, sClap: 0.6, hDens: 0, iPerc: 'frame', pHand: 0.4, iLead: 'bigmacro:voice|tapestry:choir|tonewheel:flutes', mRest: 0.7, mRep: 0.3, mStepw: 0.8, mPenta: 0.5, mMotif: 0.9, mOrn: 0.1, mBlue: 0,
  iComp: 'tonewheel:flutes|acoustic:parlor', cDown: 1, c8: 0.4, cLen: 0.7, cBack: 0.2, bPres: 0.4, iBass: 'pluck:upright', scale: 'dorian', mStep: 0.7, mPlagal: 0.5, hDom: 0.5, iPad: 'tapestry:choir', cPad: 0.3 });

// =====================================================================================================
fam('pop', 'Pop / synth', 305, {
  tempo: 118, human: 0.1,
  kThree: 0.7, kFour: 0.4, kAnt: 0.3, sClap: 0.4, hDens: 0.9, hOpen: 0.25, hAcc: 0.4, dFill: 0.4, dTom: 0.6, dCrash: 0.5,
  b8: 0.9, bOct: 0.5, b16: 0.15, bAnt: 0.2, bKick: 0.3, bLen: 0.45, bReg: 0.3,
  scale: 'minor', hLoop: 4, hChords: 4, mStep: 0.5, mThird: 0.5, mPlagal: 0.4, mFifth: 0.3, hDom: 0.3, h7: 0.2, hSus: 0.2,
  cDown: 0.7, c8: 0.4, cAnt: 0.4, cArp: 0.5, cLen: 0.4, cPad: 0.6, cVoice: 0.4,
  mPres: 0.9, mDens: 0.5, mStepw: 0.75, mPenta: 0.4, mMotif: 0.8, mRest: 0.35, mSync: 0.35,
  iDrums: 'analog:tight|machina:hybrid|analog:classic', iBass: 'juniper:bass|monolith:bass', iComp: 'juniper:keys|juniper:pluck|poly:keys', iLead: 'juniper:lead|monolith:lead|poly:lead',
  iPad: 'juniper:pad|juniper:strings', xRev: 0.4, xDelay: 0.25,
  fArch: 'song', fThemes: 3, fContrast: 0.7, fBreak: 0.3, fMinutes: 2.4,
});
g('girlgroup', '60s girl-group pop', 'pop', { tempo: 126, human: 0.35, kThree: 0.8, kFour: 0, kAnt: 0.35, pTamb: 1, pShaker: 0.5, sClap: 0.6, xRev: 0.9, iDrums: 'studio:fat', iBass: 'pluck:ebass|pluck:upright', b8: 0.5, bAnt: 0.3, bOct: 0.1,
  iComp: 'hammerwork:upright|pluck:clean|acoustic:dreadnought', c8: 0.9, cLen: 0.6, cArp: 0.1, iPad: 'ensemble:strings|tapestry:strings', cPad: 0.7, iLead: 'tapestry:choir|ensemble:violins|blown:reed', mStepw: 0.8, mDens: 0.45,
  scale: 'major', mThird: 0.5, mFifth: 0.6, mPlagal: 0.5, hDom: 0.9, h7: 0.1, fThemes: 2, hDens: 0.66, iPerc: 'shaker' });
g('yachtrock', 'Yacht rock', 'pop', { tempo: 100, sw16: 0.54, human: 0.25, kAnt: 0.5, kThree: 0.4, kFour: 0, sGhost: 0.4, sRim: 0.2, sClap: 0, hDens: 1, iDrums: 'studio:tight', iBass: 'pluck:ebass', b16: 0.3, b8: 0.4, bAnt: 0.6, bKick: 0.7, bChord: 0.3, bLen: 0.5, bOct: 0.2,
  iComp: 'tine:keys|pluck:clean|hammerwork:grand', cAnt: 0.6, c16: 0.2, cLen: 0.5, cArp: 0.1, h7: 1, h9: 0.8, hSus: 0.6, hSecDom: 0.3, mFifth: 0.7, mThird: 0.4, hBorrow: 0.3, hChords: 6, scale: 'major',
  iLead: 'blown:reed|pluck:clean|monolith:soft', mDens: 0.45, mOrn: 0.3, iPad: 'juniper:strings|ensemble:strings', cPad: 0.4, pShaker: 0.5, pConga: 0.3, xRev: 0.35 });
g('synthpop', 'Synth-pop', 'pop');
g('citypop', 'City pop', 'pop', { tempo: 112, sw16: 0.53, human: 0.2, kAnt: 0.5, kFour: 0.3, sGhost: 0.3, sClap: 0.2, hDens: 1, hOpen: 0.3, iDrums: 'studio:tight|analog:tight', iBass: 'pluck:slap|pluck:ebass', b16: 0.4, b8: 0.4, bAnt: 0.6, bKick: 0.6, bLen: 0.4,
  iComp: 'tine:keys|pluck:funk|juniper:brass', c16: 0.4, cAnt: 0.7, cLen: 0.35, cArp: 0.1, h7: 1, h9: 0.9, mFifth: 0.8, hSecDom: 0.5, hChords: 6, scale: 'major', iLead: 'blown:reed|juniper:lead|tine:bell', mOrn: 0.3,
  iPad: 'juniper:strings|ensemble:strings', cPad: 0.5, pShaker: 0.4 });
g('eurodance', 'Eurodance', 'pop', { tempo: 136, kFour: 1, sBack: 0.5, sClap: 1, hOff: 1, hOpen: 0.9, hDens: 0.66, iDrums: 'machina:909', bOff8: 1, b8: 0, bDown: 0, bOct: 0.4, bLen: 0.35, iBass: 'juniper:bass|tine:bass',
  iComp: 'hammerwork:bright|juniper:keys|tonewheel:rock', cAnt: 0.7, cLen: 0.3, cArp: 0.2, iLead: 'juniper:lead|chip:lead', mDens: 0.6, mRep: 0.4, mMotif: 0.95, mStepw: 0.7, mStep: 0.6,
  xPump: 0.5, fArch: 'song|track', fContrast: 0.8, iPad: 'juniper:pad' });
g('kpop', 'K-pop', 'pop', { tempo: 122, kAnt: 0.5, kThree: 0.3, sClap: 0.7, sHalf: 0.2, hDens: 1, hRoll: 0.4, hOpen: 0.3, iDrums: 'machina:hybrid|machina:808', iBass: 'monolith:bass|juniper:bass|pluck:slap', b8: 0.5, b16: 0.3, bAnt: 0.5, bKick: 0.7, bOct: 0.4,
  iComp: 'juniper:pluck|tine:keys|pluck:funk|juniper:brass', cAnt: 0.7, c16: 0.3, cArp: 0.3, h7: 0.6, h9: 0.4, hSecDom: 0.3, hBorrow: 0.4, hChords: 5, iLead: 'juniper:lead|chip:lead|tine:bell', mDens: 0.6, mRep: 0.3, mSync: 0.6,
  cPad: 0.5, xPump: 0.3, fContrast: 1, fBreak: 0.6, hLift: 0.5, fArch: 'song|track' });
g('hyperpop', 'Hyperpop', 'pop', { tempo: 160, xDrive: 0.9, xLofi: 0.4, xBright: 0.9, kAnt: 0.7, kFour: 0.5, kOff8: 0.4, sClap: 0.8, sAnt: 0.4, hDens: 1, hRoll: 0.8, iDrums: 'machina:wonky|machina:industrial|machina:808',
  iBass: 'wobbler:classic|monolith:bass|acid:dirty', b8: 0.5, bLen: 0.8, bAnt: 0.5, iComp: 'juniper:pluck|chip:arp|bigmacro:chords', cArp: 0.7, c16: 0.7, cLen: 0.25, iLead: 'chip:lead|bigmacro:voice|juniper:lead',
  mDens: 0.7, mRep: 0.4, mOrn: 0.5, mReg: 0.85, mRange: 0.8, scale: 'major', mPlagal: 0.6, iPad: 'juniper:pad|bigmacro:swarm', fContrast: 1, fBreak: 0.7, dVar: 0.7, fMinutes: 1.8 });
g('vaporwave', 'Vaporwave', 'pop', { tempo: 78, xLofi: 1, xRev: 0.8, xBright: 0.25, sw16: 0.52, human: 0.2, lag: 0.3, kThree: 0.6, kFour: 0, kAnt: 0.4, sClap: 0.3, iDrums: 'analog:vintage|machina:lofi|analog:dusty',
  iBass: 'pluck:slap|tine:bass|juniper:bass', b16: 0.2, b8: 0.4, bAnt: 0.5, bOct: 0.4, iComp: 'tine:keys|juniper:brass|tapestry:lounge', cAnt: 0.6, cLen: 0.6, cArp: 0.1, h7: 1, h9: 0.9, mFifth: 0.7, hLoop: 2, scale: 'major',
  iLead: 'blown:reed|tine:bell|tapestry:worn', mDens: 0.35, mMotif: 1, mOrn: 0.2, iPad: 'tapestry:strings|juniper:strings', cPad: 0.7, fArch: 'track|through', fThemes: 1, dVar: 0.05, dFill: 0.1 });
g('chiptune', 'Chiptune', 'pop', { tempo: 150, human: 0, dyn: 0.2, iDrums: 'machina:efm', kAnt: 0.4, kFour: 0.3, sClap: 0, hDens: 1, iBass: 'chip:bass', bOct: 0.7, b16: 0.3, iComp: 'chip:arp|chip:pwm', cArp: 1, c16: 1, c8: 0.5, cLen: 0.15, cPad: 0,
  iLead: 'chip:lead|chip:flute', mDens: 0.75, mArp: 0.5, mOrn: 0.4, mSeq: 0.4, mStepw: 0.6, mRange: 0.7, iPad: 'chip:pwm', mStep: 0.6, mPlagal: 0.4, xRev: 0.1, xDelay: 0.2, xLofi: 0.3 });
g('synthwave', 'Synthwave', 'pop', { tempo: 104, human: 0.05, kFour: 0.6, kThree: 0.8, kAnt: 0.1, sClap: 0.2, hDens: 1, hOpen: 0.2, dTom: 0.9, dFill: 0.5, iDrums: 'analog:tight|machina:hybrid', b8: 1, b16: 0, bOct: 0.3, bLen: 0.4,
  iComp: 'juniper:pluck|juniper:keys', cArp: 0.9, c16: 0.8, cLen: 0.3, cPad: 0.9, vPad: 0.6, iLead: 'juniper:lead|monolith:lead|pluck:lead', mLong: 0.5, mDens: 0.4, mStep: 0.7, xRev: 0.6, xDelay: 0.35, xPump: 0.4, fArch: 'song|track' });

// =====================================================================================================
fam('ambient', 'Ambient / classical', 185, {
  tempo: 70, human: 0.5, dyn: 0.6,
  dPres: 0,
  bPres: 0.3, b8: 0, bLen: 1, bPedal: 0.6, bAnt: 0, bKick: 0, bReg: 0.2,
  scale: 'lydian', hPerBar: 0.125, hLoop: 8, hChords: 3, mStep: 0.6, mThird: 0.6, mFifth: 0.1, mPlagal: 0.4, hDom: 0, h7: 0.8, h9: 0.8, hSus: 0.6, hTonic: 0.5,
  cDown: 0.8, c8: 0, cAnt: 0, cLen: 1, cPad: 1, cArp: 0.2, cVoice: 0.9, cStrum: 0.6, cPres: 0.7,
  mPres: 0.6, mDens: 0.18, mLong: 0.9, mRest: 0.7, mStepw: 0.6, mPenta: 0.6, mMotif: 0.5, mSync: 0.2,
  iDrums: 'machina:breathing', iBass: 'juniper:bass|tine:bass', iComp: 'tine:pad|hammerwork:felt|bigmacro:pad', iLead: 'tine:bell|tapestry:flute|hammerwork:felt|bigmacro:bell',
  iPad: 'juniper:pad|ensemble:lush|bigmacro:swarm|tapestry:choir', xRev: 0.9, xDelay: 0.6, xBright: 0.4, vPad: 0.8, vLead: 0.5,
  fArch: 'through', fThemes: 2, fLayer: 0.8, fContrast: 0.3, fBreak: 0.2, fFade: 1, fMinutes: 3,
});
g('ambient', 'Ambient', 'ambient');
g('drone', 'Drone', 'ambient', { tempo: 60, hDrone: 1, hChords: 1, cPres: 0.2, mPres: 0.25, mDens: 0.05, mLong: 1, bPres: 0.8, bPedal: 1, iPad: 'complexosc:drone|bigmacro:swarm|ensemble:cellos|tonewheel:flutes',
  scale: 'minpent', xRev: 1, fThemes: 1, fLayer: 1 });
g('berlin', 'Berlin school', 'ambient', { tempo: 112, human: 0.05, iBass: 'monolith:bass|juniper:bass', bPres: 1, b8: 1, b16: 0.6, bOct: 0.6, bChord: 0.5, bLen: 0.3, bPedal: 0.3, iComp: 'juniper:pluck|monolith:arp', cArp: 1, c16: 0.9, c8: 1, cLen: 0.25, cPres: 1, cPad: 0.9,
  iPad: 'tapestry:strings|tapestry:choir|juniper:strings', iLead: 'monolith:lead|monolith:soft', mLong: 0.6, mDens: 0.25, mPres: 0.6, mOrn: 0.2, scale: 'dorian', hChords: 2, mStep: 0.7,
  dPres: 0.15, hDens: 0.9, kFour: 0.3, sBack: 0, xDelay: 0.8, xRev: 0.7, fArch: 'through|track', fLayer: 1, fMinutes: 3.5 });
g('minimalism', 'Minimalism', 'ambient', { tempo: 132, human: 0.1, meter: '4/4*2|6/8', iComp: 'tapestry:vibes|hammerwork:grand|bigmacro:marimba', cArp: 1, c8: 1, c16: 0.6, cLen: 0.3, cPres: 1, cAnt: 0.5, cEuc: 0.5, timeline: 'euclid', eucK: 5, eucN: 8, cPad: 0.5,
  iLead: 'bigmacro:marimba|blown:clarinet|tapestry:vibes|blown:flute', mPres: 0.9, mDens: 0.9, mRep: 0.5, mMotif: 1, mRest: 0, mSeq: 0.2, mArp: 0.6, mStepw: 0.5, mSync: 0.6, mLong: 0, vLead: 0.6,
  bPres: 0.5, iBass: 'pluck:upright|ensemble:cellos', scale: 'major', mThird: 0.7, mStep: 0.5, h7: 0.7, h9: 0.6, iPad: 'ensemble:strings|tapestry:choir', xRev: 0.4, xDelay: 0.2, fLayer: 1, fFade: 0.5 });
g('baroque', 'Baroque counterpoint', 'ambient', { tempo: 96, human: 0.2, dyn: 0.4, iComp: 'pluck:harpsi|hammerwork:bright', cArp: 0.8, c16: 0.7, c8: 1, cLen: 0.3, cPad: 0, cPres: 1, cVoice: 0.3, iBass: 'ensemble:cellos|pluck:upright', bFour: 0.3, b8: 0.9, bWalk: 0.9, bChord: 0.6, bLen: 0.6, bPres: 1, bPedal: 0,
  iLead: 'ensemble:violins|blown:flute|blown:clarinet', mPres: 1, mDens: 0.9, mSeq: 0.9, mArp: 0.5, mStepw: 0.75, mOrn: 0.7, mRest: 0.1, mMotif: 0.8, mRange: 0.7, mLong: 0.05, mPenta: 0, vLead: 0.7,
  scale: 'harmonic', hPerBar: 2, hLoop: 4, hChords: 6, mFifth: 1, mThird: 0.3, hDom: 1, hSecDom: 0.5, h7: 0.4, h9: 0, hSus: 0.3, xRev: 0.45, xDelay: 0, fArch: 'song', fFade: 0, fLayer: 0.2 });
g('waltz', 'Classical waltz', 'ambient', { tempo: 168, meter: '3/4', human: 0.35, dyn: 0.8, bPres: 1, bLen: 0.4, bFifth: 0.6, bPedal: 0, iBass: 'pluck:upright|ensemble:cellos', cBack: 1, cDown: 0, cLen: 0.2, cPres: 1, cPad: 0.4, cArp: 0, cVoice: 0.4,
  iComp: 'ensemble:strings|hammerwork:grand', iLead: 'ensemble:violins|blown:flute|hammerwork:bright', mPres: 1, mDens: 0.6, mStepw: 0.7, mArp: 0.5, mOrn: 0.4, mLong: 0.4, mSeq: 0.5, mRange: 0.8, mPenta: 0.1, mRest: 0.3, vLead: 0.7,
  scale: 'major', hPerBar: 0.5, hChords: 5, mFifth: 0.9, mThird: 0.2, hDom: 1, hSecDom: 0.4, h7: 0.4, h9: 0.1, hSus: 0.1, iPad: 'ensemble:lush', xRev: 0.5, xDelay: 0, fArch: 'song', fThemes: 3, fContrast: 0.7, fFade: 0, fLayer: 0.2 });
g('ragtime', 'Ragtime', 'ambient', { tempo: 100, human: 0.2, iBass: 'hammerwork:upright|hammerwork:honky', bPres: 1, bFour: 1, bReg: 0.3, bFifth: 0.8, bOct: 0.5, bLen: 0.3, bWalk: 0.3, bPedal: 0, iComp: 'hammerwork:honky|hammerwork:upright', cOff8: 1, cDown: 0, cLen: 0.2, cPres: 1, cPad: 0, cArp: 0, cVoice: 0.2,
  iLead: 'hammerwork:honky|hammerwork:bright', mPres: 1, mDens: 0.9, mSync: 1, mArp: 0.6, mStepw: 0.5, mOrn: 0.2, mRest: 0.15, mSeq: 0.4, mChord: 0.8, mRange: 0.7, mLong: 0, mPenta: 0.2, vLead: 0.75,
  scale: 'major', hPerBar: 1, hChords: 6, mFifth: 1, mThird: 0.2, hDom: 1, hSecDom: 0.8, h7: 0.5, h9: 0, hSus: 0, hBorrow: 0.1, fArch: 'song', fThemes: 3, xRev: 0.2, xDelay: 0, fFade: 0, fLayer: 0, fContrast: 0.4 });
g('march', 'March', 'ambient', { tempo: 116, human: 0.15, dPres: 1, sGhost: 0.9, sAnt: 0.5, sFour: 0.6, sBack: 0.3, kThree: 1, kFour: 0.8, hDens: 0, dCrash: 0.8, iDrums: 'studio:sticks', iPerc: 'orch', iBass: 'monolith:brass', bPres: 1, bFour: 1, bFifth: 1, bLen: 0.35, bPedal: 0,
  cOff8: 0.9, cDown: 0, cLen: 0.2, cPres: 1, cPad: 0.2, cArp: 0, iComp: 'juniper:brass|tapestry:brass', iLead: 'juniper:brass|blown:flute|blown:clarinet', mPres: 1, mDens: 0.7, mStepw: 0.6, mArp: 0.6, mOrn: 0.3, mRep: 0.3, mSeq: 0.4, mChord: 0.8, mLong: 0.1, mRest: 0.3, vLead: 0.75,
  scale: 'major', hPerBar: 1, hChords: 4, mFifth: 1, mThird: 0.1, hDom: 1, hSecDom: 0.4, h7: 0.3, h9: 0, hSus: 0, fArch: 'song', fThemes: 3, hLift: 0.6, xRev: 0.35, xDelay: 0, fFade: 0, fLayer: 0.2, fContrast: 0.6, vDrums: 0.7 });
g('filmscore', 'Film-score ostinato', 'ambient', { tempo: 120, dyn: 1, human: 0.2, dPres: 0.5, kThree: 0.3, kAnt: 0.3, sBack: 0, hDens: 0, dTom: 1, dFill: 0.8, iDrums: 'studio:dark', iPerc: 'orch', pHand: 0.4, iComp: 'ensemble:cellos|ensemble:strings', c16: 0.9, c8: 1, cLen: 0.2, cArp: 0.5, cAnt: 0.3, cPres: 1, cPad: 0.9,
  iBass: 'ensemble:cellos|monolith:bass', bDown: 1, b8: 0.6, bPedal: 0.7, bLen: 0.8, bPres: 1, iLead: 'juniper:brass|tapestry:brass|ensemble:violins|tapestry:choir', mLong: 0.8, mDens: 0.2, mRange: 0.6, mMotif: 0.9, mPres: 0.7, vLead: 0.65,
  iPad: 'ensemble:lush|tapestry:choir', scale: 'minor', hPerBar: 0.25, hLoop: 4, hChords: 4, mThird: 0.9, mStep: 0.6, hBorrow: 0.5, hDom: 0.1, h7: 0.2, h9: 0.2, hSus: 0.3, xRev: 0.7, xDelay: 0.1,
  fArch: 'through|track', fLayer: 1, fContrast: 1, fBreak: 0.5, fFade: 0.2 });
g('newage', 'New age', 'ambient', { tempo: 76, dPres: 0.1, pShaker: 0.3, iComp: 'hammerwork:mellow|pluck:harp|tine:keys', cArp: 1, c8: 0.9, cLen: 0.8, cPres: 1, cPad: 0.8, iPad: 'juniper:pad|tapestry:choir', iLead: 'blown:flute|hammerwork:mellow|tine:bell',
  mDens: 0.3, mLong: 0.6, mPenta: 0.9, mStepw: 0.8, mOrn: 0.3, mPres: 0.8, bPres: 0.5, scale: 'major', hPerBar: 0.5, hLoop: 4, hChords: 4, mPlagal: 0.7, mThird: 0.5, mStep: 0.4, h9: 0.5, hDom: 0.2, xRev: 0.8,
  fArch: 'song|through' });

// =====================================================================================================
fam('modal', 'Modal / odd-meter', 60, {
  tempo: 96, human: 0.45, dyn: 0.7,
  dPres: 0, pHand: 0.8,
  bPres: 0.4, bPedal: 1, b8: 0, bLen: 1, bKick: 0, bAnt: 0,
  scale: 'dorian', hDrone: 1, hChords: 1, hPerBar: 0.125, h7: 0, hDom: 0,
  cPres: 0.3, cPad: 0.8, cLen: 1, cDown: 1, c8: 0, cAnt: 0,
  mPres: 1, mDens: 0.6, mStepw: 0.9, mOrn: 0.8, mPenta: 0.2, mSeq: 0.4, mRange: 0.7, mBlue: 0.3,
  iPerc: 'tabla', iBass: 'complexosc:drone|pluck:upright', iComp: 'pluck:harp', iLead: 'pluck:sitar', iPad: 'complexosc:drone|tonewheel:flutes', xRev: 0.5, vPerc: 0.9,
  fArch: 'through|jam', fThemes: 2, fLayer: 0.9, fContrast: 0.6, fMinutes: 3,
});
g('raga', 'Raga with drone', 'modal', { tempo: 84, scale: 'lydian', mOrn: 1, mBlue: 0.6, mSeq: 0.6, fArch: 'through', fContrast: 1, fLayer: 1, pHand: 1 });
g('filmi', 'Bollywood (filmi)', 'modal', { tempo: 110, dPres: 0.6, kThree: 0.6, kAnt: 0.4, sBack: 0.6, sClap: 0.4, pHand: 1, pShaker: 0.5, pTamb: 0.4, iPad: 'ensemble:strings', cPad: 0.6,
  iComp: 'tonewheel:flutes|hammerwork:bright|pluck:sitar', cPres: 0.8, c8: 0.4, cLen: 0.6, iBass: 'pluck:ebass', bPres: 1, bPedal: 0.2, b8: 0.4, bAnt: 0.4, bLen: 0.5, bKick: 0.5,
  hDrone: 0.2, hChords: 4, hPerBar: 0.5, hLoop: 4, mStep: 0.7, mPlagal: 0.5, hBorrow: 0.4, scale: 'harmonic', iLead: 'ensemble:violins|blown:flute|pluck:sitar|bigmacro:voice', mOrn: 0.9, mRest: 0.5, mSeq: 0.5,
  fArch: 'song', fThemes: 3, iDrums: 'studio:tight', vDrums: 0.6 });
g('bhangra', 'Bhangra', 'modal', { tempo: 98, sw16: 0.64, dPres: 0.8, kAnt: 0.6, kOff8: 0.4, kThree: 0.3, sBack: 0.6, sClap: 0.4, pHand: 1, pTamb: 0.4, iDrums: 'machina:hybrid|studio:fat',
  iLead: 'pluck:banjo|pluck:sitar|blown:reed', mReg: 0.8, mRep: 0.5, mMotif: 1, mPenta: 0.6, mOrn: 0.6, iBass: 'monolith:bass|tine:bass', bPres: 1, bPedal: 0.4, bKick: 0.8, bAnt: 0.5, bLen: 0.5,
  hDrone: 0.7, hChords: 2, scale: 'mixo', iComp: 'tonewheel:flutes|juniper:brass', cPres: 0.5, cAnt: 0.5, cLen: 0.4, cPad: 0.3, fArch: 'song|track', xRev: 0.3 });
g('maqsum', 'Arabic pop (maqsum)', 'modal', { tempo: 100, iPerc: 'frame', pHand: 1, pTamb: 0.7, pEuc: 1, timeline: 'maqsum', kThree: 1, dPres: 0.3, sBack: 0, hDens: 0, scale: 'hijaz', hDrone: 0.7, hChords: 2, mStep: 0.9,
  iBass: 'pluck:ebass|pluck:oud', bPres: 0.8, bPedal: 0.5, bKick: 1, bLen: 0.5, iComp: 'pluck:oud|ensemble:strings', cPres: 0.5, cArp: 0.5, c8: 0.5, cLen: 0.5, iPad: 'ensemble:strings', cPad: 0.6,
  iLead: 'pluck:oud|ensemble:violins|blown:breathy', mOrn: 1, mStepw: 0.95, mSeq: 0.6, mRest: 0.5, mDens: 0.65, mBlue: 0.5, fArch: 'song', xRev: 0.45 });
g('aksak9', 'Turkish 9/8', 'modal', { tempo: 132, meter: '9/8', iPerc: 'frame', pHand: 1, pTamb: 0.5, dPres: 0.2, hDens: 0, sBack: 0, scale: 'hijaz', hDrone: 0.6, hChords: 2.5, mStep: 0.8, hPerBar: 0.5,
  iLead: 'blown:clarinet|ensemble:violins|pluck:oud', mDens: 0.8, mOrn: 1, mSeq: 0.5, iComp: 'pluck:oud|pluck:banjo', cPres: 0.7, c8: 0.8, cArp: 0.5, cLen: 0.3, cPad: 0.2,
  iBass: 'pluck:ebass', bPres: 0.8, bKick: 1, bFour: 0.6, bPedal: 0.3, bLen: 0.4, fArch: 'song|jam' });
g('balkan7', 'Balkan brass 7/8', 'modal', { tempo: 140, meter: '7/8', human: 0.3, dPres: 0.7, iDrums: 'studio:sticks', kFour: 0.9, sBack: 0.7, sGhost: 0.6, hDens: 0.3, pHand: 0.2, iBass: 'monolith:brass', bPres: 1, bFour: 1, bFifth: 0.9, bPedal: 0, bLen: 0.3,
  cOff8: 0.9, cDown: 0, cLen: 0.15, iComp: 'juniper:brass|tapestry:brass', cPres: 1, cPad: 0, iLead: 'juniper:brass|blown:clarinet|blown:reed', mDens: 0.9, mOrn: 0.9, mStepw: 0.85, mSeq: 0.6,
  scale: 'hijaz', hDrone: 0.2, hChords: 3, mStep: 0.7, mFifth: 0.5, hDom: 0.8, hPerBar: 0.5, fArch: 'song', fThemes: 3, xRev: 0.25, vDrums: 0.7 });
g('bulerias', 'Flamenco (bulerías)', 'modal', { tempo: 112, meter: 'buleria', dyn: 0.9, pHand: 0.6, iPerc: 'cajon', pEuc: 1, timeline: 'groups', iComp: 'acoustic:classical|pluck:nylon', c8: 0.9, c16: 0.3, cStrum: 0.9, cLen: 0.4, cAnt: 0.4, cPres: 1, cPad: 0,
  scale: 'hijaz', mStep: 1, hChords: 4, hDrone: 0, hPerBar: 1, hLoop: 4, hTonic: 0.7, iLead: 'pluck:nylon|bigmacro:voice', mDens: 0.7, mOrn: 1, mSeq: 0.5, mRest: 0.5, bPres: 0.2, xRev: 0.35, fArch: 'jam|song' });
g('rumba68', 'Afro-Cuban 6/8', 'modal', { tempo: 100, meter: '12/8', pEuc: 1, timeline: 'bell68', pConga: 1, pHand: 0.8, pShaker: 0.7, iPerc: 'latin', vPerc: 1, bPres: 0.3, iBass: 'pluck:upright', bEuc: 0.5, bPedal: 0.6, cPres: 0.1, cPad: 0.2,
  hDrone: 0.8, hChords: 1.5, iLead: 'bigmacro:voice|tapestry:choir|blown:flute', mRest: 0.8, mPenta: 0.8, mRep: 0.4, mDens: 0.45, mMotif: 0.9, mSync: 0.7, mOrn: 0.3, fArch: 'through|jam', fLayer: 1, xRev: 0.3 });
g('gamelan', 'Gamelan-inspired', 'modal', { tempo: 84, human: 0.15, iPerc: 'orch', pHand: 0.3, iBass: 'complexosc:bell|bigmacro:bell', bPres: 0.8, bPedal: 0.2, bReg: 0.3, iComp: 'tapestry:vibes|bigmacro:marimba|complexosc:bell|tine:bell', cPres: 1, cArp: 1, c16: 1, c8: 1, cLen: 0.3, cReg: 0.85, cAnt: 0.5, cEuc: 0.5, cPad: 0.2,
  timeline: 'euclid', eucK: 5, eucN: 16, iLead: 'tine:bell|bigmacro:bell|complexosc:bell', mDens: 0.4, mSync: 0, mStepw: 0.8, mLong: 0.3, mRep: 0.2, mMotif: 0.9, mOrn: 0.1, mPenta: 1, mBlue: 0,
  scale: 'pelog', iPad: 'bigmacro:pad', xRev: 0.6, fArch: 'through', fContrast: 0.8 });

// =====================================================================================================
// Traditional Asian music. What these share, and what the Western-default genome has no word for, is written as
// genes of its own: the comping instrument playing the tune too, each its own way (heterophony), gongs that mark
// a long cycle rather than a backbeat (colotomy), free time, tone clusters for the mouth organs, and tunings that
// are not twelve equal steps. The instruments are the Bronze gamelan, the Silk & Bamboo solo voices, the Skins
// percussion and the Asian Pluck presets, all synthesized.
fam('eastasia', 'East Asian traditional', 220, {
  tempo: 84, human: 0.35, dyn: 0.7, rubato: 0.15,
  dPres: 0, iPerc: 'luogu|taiko|samul', pHand: 0.35, vPerc: 0.8,
  bPres: 0.2, bPedal: 0.5, bLen: 0.9, b8: 0, bKick: 0, bAnt: 0,
  scale: 'majpent', hDrone: 0.8, hChords: 1.5, hPerBar: 0.25, h7: 0, hDom: 0, hTonic: 0.8, mFifth: 0.2, mPlagal: 0.5, mStep: 0.4,
  cPres: 0.7, cHet: 0.8, cHetDens: 0.6, cPad: 0.15, cLen: 0.5, c8: 0, cAnt: 0,
  mPres: 1, mDens: 0.5, mStepw: 0.75, mPenta: 1, mOrn: 0.6, mMotif: 0.7, mSeq: 0.3, mLong: 0.4, mRest: 0.5, mChord: 0.3, mSync: 0.15,
  iBass: 'silk:morin', iComp: 'pluck:pipa|pluck:koto|pluck:gayageum', iLead: 'silk:erhu|silk:dizi|silk:shakuhachi', iPad: 'silk:sho', iDrums: 'skins:taiko',
  xRev: 0.4, fArch: 'through|song', fThemes: 2, fLayer: 0.6, fContrast: 0.5, fMinutes: 2.6,
});
g('gagaku', 'Gagaku (Japanese court)', 'eastasia', { tempo: 46, rubato: 0.35, iPerc: 'gagaku', pColo: 1, cycle: 4, pHand: 0.15, bPres: 0.6, iBass: 'pluck:pipa', bFour: 0.5, bLen: 0.6, bPedal: 0.3,
  iComp: 'silk:ryuteki', cHet: 1, cHetDens: 0.3, iPad: 'silk:sho', cPad: 1, cCluster: 1, vPad: 0.7, iLead: 'silk:hichiriki', scale: 'dorian', hDrone: 0.5, hChords: 2.5,
  mDens: 0.3, mLong: 0.85, mStepw: 0.8, mPenta: 0.6, mOrn: 0.7, mRest: 0.35, xRev: 0.55, fArch: 'through', fLayer: 0.9, fContrast: 0.3, fMinutes: 3.2 });
g('honkyoku', 'Shakuhachi honkyoku', 'eastasia', { tempo: 52, rubato: 1, iPerc: 'none', bPres: 0, cPres: 0, cPad: 0, iComp: 'silk:shakuhachi', iPad: 'bronze:bowl', iLead: 'silk:shakuhachi', scale: 'miyakobushi',
  mDens: 0.22, mLong: 1, mRest: 0.85, mOrn: 0.8, mStepw: 0.85, mMotif: 0.5, xRev: 0.6, fArch: 'through', fLayer: 0, fMinutes: 2.2 });
g('sokyoku', 'Koto (sōkyoku)', 'eastasia', { tempo: 76, rubato: 0.3, iPerc: 'none', bPres: 0.5, iBass: 'pluck:koto', bFour: 0.4, bLen: 0.5, bPedal: 0.4, cPres: 1, iComp: 'pluck:koto', cHet: 1, cHetDens: 0.8,
  iLead: 'pluck:koto|silk:shakuhachi', scale: 'hirajoshi', mDens: 0.55, mOrn: 0.5, cPad: 0, xRev: 0.35 });
g('minyo', "Min'yō (Japanese folk)", 'eastasia', { tempo: 112, rubato: 0, human: 0.3, iDrums: 'skins:taiko', dPres: 0.7, kDown: 1, kThree: 0.6, kAnt: 0.2, sBack: 0.7, sGhost: 0.3, hDens: 0.4, dFill: 0.5, dTom: 1,
  iPerc: 'taiko', pHand: 0.4, pBell: 0.5, bPres: 0, cPres: 1, iComp: 'pluck:shamisen', cHet: 1, cHetDens: 0.75, cPad: 0, iLead: 'silk:shinobue|silk:shakuhachi', scale: 'zhi',
  mDens: 0.6, mOrn: 0.7, fArch: 'song', fThemes: 2 });
g('kumidaiko', 'Taiko drumming (kumi-daiko)', 'eastasia', { tempo: 126, rubato: 0, human: 0.2, iDrums: 'skins:taiko', dPres: 1, kDown: 1, kFour: 0.7, kThree: 1, kAnt: 0.5, kOff8: 0.4,
  sBack: 0.8, sFour: 0.5, sGhost: 0.6, sAnt: 0.5, hDens: 0.66, hAcc: 0.8, dFill: 1, dTom: 1, dCrash: 0.8, dVar: 0.5, iPerc: 'taiko', pHand: 1, pBell: 0.6, vDrums: 1,
  bPres: 0, cPres: 0, cPad: 0, mPres: 0.45, iLead: 'silk:shinobue', scale: 'zhi', mDens: 0.5, fArch: 'track|jam', fContrast: 1, fLayer: 1, fBreak: 0.6, fMinutes: 2.2 });
g('sizhu', 'Jiangnan sizhu (silk and bamboo)', 'eastasia', { tempo: 96, rubato: 0.12, iPerc: 'luogu', pHand: 0.3, bPres: 0, iComp: 'pluck:yangqin|pluck:pipa', cPres: 1, cHet: 1, cHetDens: 0.85,
  iPad: 'silk:sho', cPad: 0.5, cCluster: 1, iLead: 'silk:erhu|silk:dizi', scale: 'zhi', mDens: 0.65, mOrn: 0.7, mStepw: 0.8, mMotif: 0.8, fArch: 'song|through' });
g('guqin', 'Guqin', 'eastasia', { tempo: 54, rubato: 0.8, iPerc: 'none', bPres: 0, cPres: 0.3, iComp: 'pluck:guqin', cHet: 1, cHetDens: 0.1, cPad: 0, iLead: 'pluck:guqin', scale: 'shang',
  mDens: 0.3, mLong: 0.6, mRest: 0.7, mOrn: 0.5, xRev: 0.45, fArch: 'through' });
g('jingju', 'Peking opera (jingju)', 'eastasia', { tempo: 138, rubato: 0.1, iDrums: 'skins:luogu', dPres: 0.9, kDown: 1, kThree: 0.4, kAnt: 0.3, sBack: 0.3, sGhost: 0.8, sAnt: 0.6,
  hDens: 0.66, hAcc: 0.6, hOpen: 0.3, dCrash: 1, dFill: 0.9, dTom: 0.7, iPerc: 'luogu', pColo: 0.7, cycle: 1, pHand: 0.5, bPres: 0, iComp: 'pluck:pipa', cHet: 1, cHetDens: 0.7,
  iLead: 'silk:jinghu', scale: 'zhi', mDens: 0.75, mOrn: 0.8, fArch: 'song', fContrast: 0.9 });
g('chuida', 'Chinese winds and gongs (chuida)', 'eastasia', { tempo: 120, iDrums: 'skins:luogu', dPres: 0.85, kDown: 1, kFour: 0.6, sBack: 0.5, sGhost: 0.5, hDens: 0.66, hOpen: 0.4, dCrash: 0.9, dFill: 0.8,
  iPerc: 'luogu', pColo: 0.6, cycle: 2, bPres: 0, iComp: 'silk:sho', cHet: 0, cCluster: 1, cPres: 0.8, cDown: 1, c8: 0.3, iLead: 'silk:suona', mDens: 0.7, mOrn: 0.8, mRep: 0.3,
  fArch: 'song', fContrast: 0.8 });
g('erhuballad', 'Erhu ballad', 'eastasia', { tempo: 70, rubato: 0.25, iPerc: 'none', bPres: 0.8, iBass: 'ensemble:cellos|pluck:upright', bPedal: 0.2, bLen: 0.9,
  scale: 'minor', hDrone: 0.2, hChords: 4, hPerBar: 0.5, hLoop: 4, h7: 0.3, hDom: 0.4, mFifth: 0.4, mStep: 0.5, iComp: 'pluck:yangqin|hammerwork:mellow', cHet: 0, cArp: 1, c8: 0.8, cLen: 0.7,
  iPad: 'ensemble:strings|tapestry:strings', cPad: 0.8, iLead: 'silk:erhu', mDens: 0.45, mLong: 0.6, mOrn: 0.7, mPenta: 0.9, mChord: 0.6, fArch: 'song', xRev: 0.45 });
g('sanjo', 'Sanjo (Korean solo with janggu)', 'eastasia', { tempo: 92, meter: '12/8', rubato: 0.25, iDrums: 'skins:samul', dPres: 0.6, kDown: 1, kThree: 0.3, sBack: 0, sEuc: 1, timeline: 'jajin',
  hDens: 0, dFill: 0.3, dCrash: 0, iPerc: 'none', bPres: 0, cPres: 0, iLead: 'pluck:gayageum|silk:daegeum|silk:haegeum', scale: 'gyemyeon', mDens: 0.6, mOrn: 1, mBlue: 0.5, mLong: 0.4,
  fArch: 'through', fContrast: 0.7, fLayer: 0.3 });
g('samulnori', 'Samulnori (Korean percussion)', 'eastasia', { tempo: 104, meter: '12/8', rubato: 0, human: 0.3, iDrums: 'skins:samul', dPres: 1, kDown: 1, kThree: 0.8, kAnt: 0.4, kEuc: 0.6,
  sEuc: 1, timeline: 'gutgeori|jajin', sGhost: 0.5, sAnt: 0.4, hDens: 0.9, hAcc: 0.7, hOpen: 0.3, dFill: 1, dTom: 0.8, dCrash: 0.9, dVar: 0.5, iPerc: 'samul', pColo: 0.8, cycle: 2, pHand: 0.6,
  vDrums: 1, bPres: 0, cPres: 0, cPad: 0, mPres: 0.35, iLead: 'silk:suona', scale: 'zhi', fArch: 'track|jam', fContrast: 1, fLayer: 1, fMinutes: 2.4 });
g('minyokr', 'Korean folk song (minyo)', 'eastasia', { tempo: 88, meter: '9/8c', timeline: 'semachi', iDrums: 'skins:samul', dPres: 0.55, kDown: 1, kThree: 0, sBack: 0, sEuc: 1, hDens: 0, dFill: 0.3, dCrash: 0,
  iPerc: 'none', bPres: 0, cPres: 1, iComp: 'pluck:gayageum', cHet: 1, cHetDens: 0.65, iLead: 'silk:haegeum|silk:daegeum|silk:piri', scale: 'zhi', mDens: 0.55, mOrn: 0.9, mBlue: 0.4, fArch: 'song' });
g('jeongak', 'Jeongak (Korean court)', 'eastasia', { tempo: 40, rubato: 0.4, iPerc: 'samul', pColo: 0.6, cycle: 4, pHand: 0.2, bPres: 0.4, iBass: 'silk:morin', bPedal: 0.8, iComp: 'silk:daegeum', cHet: 1, cHetDens: 0.3,
  iLead: 'silk:piri', iPad: 'silk:sho', cPad: 0.4, cCluster: 1, scale: 'zhi', mDens: 0.25, mLong: 0.9, mOrn: 0.8, mStepw: 0.85, fArch: 'through', fMinutes: 3, xRev: 0.5 });
g('mongol', 'Mongolian (morin khuur)', 'eastasia', { tempo: 120, meter: '6/8', rubato: 0.1, iPerc: 'none', bPres: 0.8, iBass: 'complexosc:drone', bPedal: 1, cHet: 0, iComp: 'pluck:dombra', cPres: 1, c8: 1, cAnt: 0.4, cLen: 0.4,
  hDrone: 1, hPower: 1, iLead: 'silk:morin', mDens: 0.55, mOrn: 0.6, mLong: 0.5, iPad: 'complexosc:drone', cPad: 0.3, fArch: 'song|through' });
g('tibetan', 'Tibetan ritual', 'eastasia', { tempo: 52, rubato: 0.5, iPerc: 'tibet', pColo: 0.9, cycle: 2, pHand: 0.4, bPres: 1, iBass: 'silk:dungchen', bPedal: 1, bLen: 1, cPres: 0,
  iPad: 'bronze:bowl|complexosc:drone', cPad: 0.9, mPres: 0.4, iLead: 'silk:suona', scale: 'minpent', mDens: 0.35, mLong: 0.7, fArch: 'through', fLayer: 1, xRev: 0.6 });

fam('southasia', 'South Asian traditional', 110, {
  tempo: 92, human: 0.4, dyn: 0.7, rubato: 0.1,
  dPres: 0, iPerc: 'tabla', pHand: 1, vPerc: 0.9, cycle: 4,
  bPres: 0.2, bPedal: 1, bLen: 1, b8: 0, bKick: 0, bAnt: 0, iBass: 'complexosc:drone',
  scale: 'lydian', hDrone: 1, hChords: 1, hPerBar: 0.125, h7: 0, hDom: 0, hPower: 1,
  iComp: 'pluck:tanpura', cPres: 1, cArp: 1, c8: 0.12, c16: 0, cLen: 1, cAnt: 0, cReg: 0.3, cHet: 0, iPad: 'silk:harmonium', cPad: 0.3,
  mPres: 1, mDens: 0.6, mStepw: 0.85, mOrn: 1, mBlue: 0.4, mSeq: 0.5, mRange: 0.8, mPenta: 0.15, mMotif: 0.6, mChord: 0.3,
  iLead: 'pluck:sitar|silk:bansuri|silk:sarangi', xRev: 0.4, fArch: 'through', fLayer: 1, fContrast: 0.8, fThemes: 2, fMinutes: 3,
});
g('hindustani', 'Hindustani raga (sitar and tabla)', 'southasia', { tempo: 84, scale: 'todi', timeline: 'teentaal', kDown: 1, kEuc: 1, sBack: 0.4, iLead: 'pluck:sitar', mOrn: 1 });
g('carnatic', 'Carnatic (violin, veena, mridangam)', 'southasia', { tempo: 96, iPerc: 'carnatic', kDown: 1, kThree: 1, pEuc: 0.6, timeline: 'groups', scale: 'doubleharm', cycle: 2,
  iLead: 'silk:violin|pluck:veena', iComp: 'pluck:veena', cHet: 1, cHetDens: 0.7, cArp: 0, cReg: 0.5, hPower: 0, cPad: 0.7, mDens: 0.75, mSeq: 0.7, fArch: 'song' });
g('qawwali', 'Qawwali', 'southasia', { tempo: 112, iDrums: 'skins:carnatic', dPres: 0.6, kDown: 0, kThree: 0, kFour: 0, kAnt: 0, sBack: 0, sClap: 1, hDens: 0, dFill: 0, dCrash: 0,
  iComp: 'silk:harmonium', cArp: 0, c8: 0.6, cDown: 1, cLen: 0.6, cReg: 0.5, hDrone: 0.4, hChords: 2.5, hPerBar: 0.5, hPower: 0, scale: 'phrygian', iLead: 'bigmacro:voice|silk:harmonium',
  mDens: 0.6, mRep: 0.4, mMotif: 0.9, fArch: 'song', fContrast: 0.9, fLayer: 0.6 });
g('bhajan', 'Bhajan (devotional)', 'southasia', { tempo: 100, pTamb: 0.8, pHand: 0.8, iComp: 'silk:harmonium', cArp: 0, c8: 0.3, cDown: 1, cLen: 0.8, cReg: 0.5, hDrone: 0.3, hChords: 3, hPerBar: 0.5, hPower: 0,
  scale: 'mixo', iLead: 'bigmacro:voice|silk:bansuri', mDens: 0.5, mRep: 0.3, mMotif: 0.9, mOrn: 0.6, fArch: 'song' });
g('shehnai', 'Shehnai (wedding raga)', 'southasia', { tempo: 104, iLead: 'silk:shehnai', scale: 'dorian', mDens: 0.65, fArch: 'song|through' });
g('bansuri', 'Bansuri (dawn raga)', 'southasia', { tempo: 60, rubato: 0.6, scale: 'majpent', iLead: 'silk:bansuri', pHand: 0.6, mDens: 0.4, mLong: 0.6 });
g('jhaptaal', 'Jhaptaal (sarangi, ten beats)', 'southasia', { tempo: 112, meter: '10/8', timeline: 'groups', kDown: 1, kEuc: 0.8, iLead: 'silk:sarangi', scale: 'marwa', mDens: 0.6 });

fam('seasia', 'Southeast Asian traditional', 75, {
  tempo: 96, human: 0.25, rubato: 0.05,
  dPres: 0, iPerc: 'gamelan', pHand: 0.6, pColo: 0.8, cycle: 4, vPerc: 0.85,
  bPres: 1, bColo: 1, iBass: 'bronze:kempul|bronze:gong', vBass: 0.9,
  scale: 'slendro', tuning: 'slendro', hDrone: 1, hChords: 1, hPerBar: 0.125, h7: 0, hDom: 0,
  cPres: 1, cHet: 1, cHetDens: 0.2, iComp: 'bronze:saron', cPad: 0,
  mPres: 1, mDens: 0.5, mStepw: 0.75, mPenta: 1, mOrn: 0.2, mMotif: 0.9, mRest: 0.2, mSync: 0.1, mChord: 0.2,
  iLead: 'bronze:bonang|bronze:gender', iPad: 'bronze:gender', xRev: 0.45, fArch: 'through|song', fThemes: 2, fLayer: 0.7, fContrast: 0.6, fMinutes: 2.8,
});
g('slendro', 'Javanese gamelan (slendro)', 'seasia', { tempo: 84, iLead: 'bronze:gender|silk:suling|silk:rebab' });
g('pelog', 'Javanese gamelan (pelog)', 'seasia', { tempo: 76, scale: 'pelog7', tuning: 'pelog', iLead: 'bronze:bonang|silk:rebab' });
g('kebyar', 'Balinese gong kebyar', 'seasia', { tempo: 138, scale: 'pelog', tuning: 'pelog', iComp: 'bronze:gangsa', cHetDens: 1, iLead: 'bronze:gangsa', pHand: 0.9, pColo: 1, cycle: 2, dyn: 1,
  fContrast: 1, fBreak: 0.5, mDens: 0.6, iBass: 'bronze:gong|bronze:kempul' });
g('piphat', 'Thai piphat', 'seasia', { tempo: 120, scale: 'thai', tuning: 'thai', iPerc: 'thai', pColo: 0, pBell: 1, pEuc: 0.8, timeline: 'groups', pHand: 0.8, bColo: 0, iBass: 'bronze:khong', bFour: 0.6, b8: 0.4,
  bLen: 0.5, bPedal: 0, bFifth: 0.6, iComp: 'bronze:ranat', cHetDens: 0.9, iLead: 'silk:pinai', mDens: 0.65, mOrn: 0.7, cycle: 2 });
g('vietnam', 'Vietnamese đàn tranh and đàn bầu', 'seasia', { tempo: 72, rubato: 0.4, scale: 'oan', tuning: 'equal', iPerc: 'none', pColo: 0, bPres: 0, bColo: 0, iComp: 'pluck:dantranh', cHetDens: 0.75,
  iLead: 'silk:danbau|pluck:dantranh|silk:dizi', mDens: 0.45, mOrn: 0.9, mBlue: 0.5, mLong: 0.5, fArch: 'through|song' });
g('kulintang', 'Kulintang (Philippines)', 'seasia', { tempo: 112, scale: 'majpent', iPerc: 'kulintang', pColo: 0, pHand: 0.8, pEuc: 0.8, timeline: 'groups', bColo: 0, iBass: 'bronze:kempul', bOff8: 0.8,
  bDown: 0.6, bLen: 0.5, bFifth: 0.5, cPres: 0, iLead: 'bronze:kulintang', mDens: 0.75, mRep: 0.4, mSync: 0.4 });
g('khaen', 'Lao khaen (lam)', 'seasia', { tempo: 126, scale: 'minpent', tuning: 'equal', iPerc: 'thai', pColo: 0, pBell: 0.8, pHand: 0.5, bPres: 0, bColo: 0, iComp: 'silk:khaen', cHet: 0, c8: 1, cDown: 1,
  cLen: 0.55, cAnt: 0.4, cCluster: 1, hDrone: 0.8, iLead: 'silk:khaen|bigmacro:voice', mDens: 0.6, mRep: 0.4, fArch: 'song|jam' });

fam('centralasia', 'Central and West Asian', 147, {
  tempo: 100, human: 0.35, dyn: 0.7,
  dPres: 0, iPerc: 'frame', pHand: 0.9, pTamb: 0.3, vPerc: 0.85,
  bPres: 0.3, bPedal: 0.6, bLen: 0.8, b8: 0, bKick: 0.3, iBass: 'pluck:oud',
  scale: 'shur', tuning: 'shur', hDrone: 0.8, hChords: 1.5, hPerBar: 0.25, h7: 0, hDom: 0.3,
  cPres: 0.8, cHet: 1, cHetDens: 0.7, iComp: 'pluck:santur', cPad: 0.1,
  mPres: 1, mDens: 0.6, mOrn: 0.9, mStepw: 0.85, mSeq: 0.5, mPenta: 0.1, mBlue: 0.3,
  iLead: 'silk:kamancheh|silk:ney', iPad: 'complexosc:drone', xRev: 0.4, fArch: 'through|song', fThemes: 2, fLayer: 0.6, fContrast: 0.6, fMinutes: 2.8,
});
g('persian', 'Persian classical (dastgah-e shur)', 'centralasia', { tempo: 88, rubato: 0.3, meter: '6/8' });
g('muqam', 'Uyghur muqam', 'centralasia', { tempo: 118, scale: 'hijaz', tuning: 'equal', iComp: 'pluck:rawap', iLead: 'silk:kamancheh|pluck:rawap', pTamb: 0.8, fArch: 'song' });
g('kazakh', 'Kazakh dombra (küy)', 'centralasia', { tempo: 132, meter: '6/8', scale: 'dorian', tuning: 'equal', iPerc: 'none', bPres: 0, cHet: 0, iComp: 'pluck:dombra', c8: 1, c16: 0.4, cAnt: 0.5, cLen: 0.35,
  cStrum: 0.6, hDrone: 0.5, hChords: 2, hPower: 1, iLead: 'pluck:dombra', mDens: 0.85, mRep: 0.4, mOrn: 0.3, mSeq: 0.6, fArch: 'song|jam' });

// a few more styles the newer instruments open up
g('kora', 'Mande kora', 'african', { tempo: 104, meter: '12/8', sw8: 0.5, dPres: 0, iPerc: 'talking', pHand: 0.3, pShaker: 0.4, pEuc: 0.5, timeline: 'bell68', pConga: 0,
  bPres: 0.6, iBass: 'pluck:kora', bDown: 1, bFifth: 0.5, bLen: 0.6, b16: 0, bAnt: 0.2, scale: 'major', hChords: 2, hPerBar: 0.5, hDrone: 0.3, h7: 0, mStep: 0.4, mPlagal: 0.7,
  iComp: 'pluck:kora', cArp: 1, c8: 1, c16: 0, cAnt: 0.4, cLen: 0.6, cPres: 1, cPad: 0, iLead: 'pluck:kora|bigmacro:voice', mDens: 0.6, mOrn: 0.5, mPenta: 0.5, mSeq: 0.5, fArch: 'jam|through', fLayer: 0.6 });
g('mbira', 'Shona mbira', 'african', { tempo: 120, meter: '12/8', sw8: 0.5, dPres: 0, iPerc: 'shaker', pShaker: 1, pEuc: 0, pConga: 0, pHand: 0, vPerc: 0.6,
  bPres: 0.6, iBass: 'sampler:mbira', bDown: 1, bLen: 0.5, b16: 0, bFifth: 0.5, scale: 'mixo', hChords: 3, hPerBar: 0.5, hLoop: 4, hDrone: 0, h7: 0, mStep: 0.5, mPlagal: 0.6,
  iComp: 'sampler:mbira', cArp: 1, c8: 1, c16: 0, cAnt: 0.6, cLen: 0.5, cPres: 1, cPad: 0, iLead: 'sampler:mbira|sampler:kalimba|bigmacro:voice', mDens: 0.55, mMotif: 0.95, mRep: 0.4, mPenta: 0.6,
  fArch: 'jam', fLayer: 0.8, fMinutes: 3 });
g('steelband', 'Steelband (calypso)', 'latin', { tempo: 112, kDown: 1, kFour: 0.6, kEuc: 0, sBack: 0.6, sEuc: 0.4, timeline: 'son32', hDens: 0.66, pBell: 0.8, pShaker: 0.6, pConga: 0.3, pEuc: 0,
  iDrums: 'sampler:funk', iPerc: 'latin', dPres: 0.8, iBass: 'bronze:basspan', bDown: 1, bEuc: 0.5, bAnt: 0.4, bRest1: 0, scale: 'major', hChords: 3, hPerBar: 1, hLoop: 4, mPlagal: 0.7, hDom: 0.8,
  iComp: 'bronze:pan', cArp: 0.6, c8: 0.8, c16: 0.4, cAnt: 0.5, cEuc: 0, cPad: 0, iLead: 'bronze:pan', mDens: 0.7, mRep: 0.3, mOrn: 0.3, mSync: 0.5, fArch: 'song' });
g('son', 'Son cubano', 'latin', { tempo: 96, timeline: 'son23', dPres: 0, iPerc: 'latin', pConga: 0.6, pBell: 0.6, pEuc: 1, pShaker: 0.6, iBass: 'sampler:upright', bEuc: 1, bAnt: 0.7, bRest1: 0.8,
  iComp: 'pluck:tres', cEuc: 0.8, c8: 0.6, cArp: 0.6, cLen: 0.3, iLead: 'horns:trumpetlead|bigmacro:voice|pluck:tres', scale: 'major', hDom: 0.9, hChords: 3, hPerBar: 1, mDens: 0.55, fArch: 'song' });
g('hawaiian', 'Hawaiian steel guitar', 'country', { tempo: 84, sw8: 0.62, dPres: 0.4, iDrums: 'sampler:brushes', kThree: 0.4, sRim: 0.7, hDens: 0.3, iBass: 'sampler:upright', bFour: 0.4,
  iComp: 'pluck:ukulele*2|acoustic:parlor', cArp: 0.4, cBack: 0.6, c8: 0.4, iLead: 'pluck:lapsteel*2|pluck:pedalsteel', mLong: 0.6, mOrn: 0.5, mBlue: 0.2, scale: 'major', h7: 0.5, hSecDom: 0.6, mFifth: 0.9, fArch: 'song' });
g('pipeband', 'Pipe band', 'country', { tempo: 96, meter: '6/8', sw8: 0.5, human: 0.15, dPres: 1, iDrums: 'studio:sticks|sampler:rock', kDown: 1, kThree: 0.6, kFour: 0.5, sBack: 0.4, sFour: 0.6, sGhost: 0.9, sAnt: 0.6, hDens: 0, dFill: 0.7, dTom: 0.6,
  bPres: 0, cPres: 0, iPad: 'silk:pipedrones', cPad: 1, vPad: 0.6, hDrone: 1, hChords: 1, hPower: 1, scale: 'mixo', iLead: 'silk:bagpipe', mDens: 0.85, mOrn: 1, mStepw: 0.7, mRest: 0.05, mMotif: 0.8, mBlue: 0, fArch: 'song', fLayer: 0.4 });
g('musette', 'Bal-musette waltz', 'country', { tempo: 168, meter: '3/4', sw8: 0.5, dPres: 0.3, iDrums: 'sampler:brushes', kThree: 0, sBack: 0.5, hDens: 0.3, iBass: 'sampler:upright', bLen: 0.4, bFifth: 0.6, bKick: 0,
  cBack: 1, cDown: 0, cLen: 0.2, iComp: 'silk:accordion|acoustic:parlor', iLead: 'silk:accordion*2', scale: 'harmonic', h7: 0.5, hSecDom: 0.4, hDom: 0.9, hChords: 4, hPerBar: 1, mDens: 0.7, mOrn: 0.6, mArp: 0.3, fArch: 'song' });

// =====================================================================================================
// Instruments, second pass: the recorded basses, piano and kits (Sampler), the analog drum machines (Boxes) and the
// analog and virtual-analog polys (VA Poly), and the Acoustic guitar wherever the style strums one. Applied over the
// genomes above, so the rule settings stay where they were written.
const RETIMBRE = {
  boombap: { iDrums: 'sampler:sp*3|machina:lofi|analog:dusty', iBass: 'sampler:ebassdark*2|tine:bass|sampler:upright', iComp: 'sampler:pianosoft*2|tine:keys|hammerwork:felt|tapestry:worn' },
  trap: { iDrums: 'boxes:trap*3|machina:808', iComp: 'sampler:pianosoft|tine:keys|tapestry:worn|vapoly:pad', iLead: 'tine:bell|chip:lead|vapoly:lead' },
  drill: { iDrums: 'boxes:trap*2|machina:808|machina:hybrid', iComp: 'sampler:pianosoft*2|hammerwork:mellow', iPad: 'tapestry:choir|vapoly:strings' },
  lofi: { iDrums: 'sampler:sp*2|analog:dusty|machina:lofi', iBass: 'sampler:ebassdark|sampler:upright|tine:bass', iComp: 'sampler:pianosoft*2|tine:keys|hammerwork:felt' },
  gfunk: { iDrums: 'boxes:808*2|machina:808|analog:classic', iBass: 'monolith:bass|vapoly:bass', iLead: 'monolith:lead|vapoly:lead' },
  crunk: { iDrums: 'boxes:trap|boxes:808|machina:808', iComp: 'vapoly:brass|juniper:brass|juniper:keys', iLead: 'vapoly:brass|chip:lead' },
  newjack: { iDrums: 'sampler:linn*2|boxes:909|analog:classic', iBass: 'vapoly:bass|tine:bass|juniper:bass', iComp: 'tine:keys|vapoly:brass|vapoly:stab' },
  neosoul: { iDrums: 'sampler:funk*2|studio:dark|sampler:sp', iBass: 'sampler:ebass*2|sampler:ebassdark', iComp: 'tine:keys*2|tine:wurly|sampler:pianosoft' },
  rnb: { iDrums: 'boxes:808|boxes:trap|machina:hybrid', iBass: 'vapoly:bass|poly:bass|tine:bass', iComp: 'juniper:keys|sampler:pianosoft|tine:pad' },
  grime: { iDrums: 'boxes:808|machina:efm|machina:hybrid' },
  disco: { iDrums: 'sampler:funk*3|studio:tight', iBass: 'sampler:ebass*3|sampler:ebassmute', iComp: 'pluck:funk|sampler:piano|acoustic:dreadnought', iPad: 'ensemble:strings|vapoly:strings|vapoly:solina', iLead: 'ensemble:violins|vapoly:brass|juniper:brass' },
  italo: { iDrums: 'boxes:808|sampler:linn|analog:classic', iBass: 'vapoly:bass|juniper:bass|monolith:bass', iComp: 'juniper:pluck|vapoly:stab', iPad: 'vapoly:solina|juniper:pad|vapoly:strings', iLead: 'vapoly:lead|juniper:lead|monolith:lead' },
  chicago: { iDrums: 'boxes:909*2|boxes:house|boxes:808', iBass: 'vapoly:bass|juniper:bass|acid:acid', iComp: 'sampler:piano*2|hammerwork:bright|vapoly:stab', iPad: 'juniper:pad|vapoly:strings' },
  deephouse: { iDrums: 'boxes:house*2|boxes:909', iBass: 'vapoly:bass|tine:bass|juniper:bass', iComp: 'tine:keys|vapoly:stab|juniper:pad', iPad: 'vapoly:pad|juniper:pad|vapoly:strings' },
  acidhouse: { iDrums: 'boxes:808|boxes:909|boxes:house' },
  techhouse: { iDrums: 'boxes:909|boxes:house|machina:rolling', iBass: 'vapoly:bass|monolith:bass|poly:bass', iComp: 'vapoly:stab|juniper:keys|tine:keys' },
  frenchfilter: { iDrums: 'boxes:909|boxes:house|sampler:funk', iBass: 'sampler:ebass|juniper:bass', iComp: 'vapoly:brass|juniper:brass|tine:keys|sampler:piano' },
  ukgarage: { iDrums: 'boxes:house|machina:hybrid|analog:tight', iBass: 'vapoly:bass|tine:bass|monolith:bass', iComp: 'tine:bell|tonewheel:soul|vapoly:stab' },
  amapiano: { iDrums: 'boxes:909|boxes:house', iComp: 'sampler:piano*2|tine:keys|hammerwork:mellow' },
  gqom: { iDrums: 'boxes:techno|machina:industrial' },
  detroit: { iDrums: 'boxes:909*2|boxes:808', iBass: 'vapoly:bass|monolith:bass|juniper:bass', iComp: 'vapoly:stab|juniper:keys|complexosc:bell', iPad: 'vapoly:strings|juniper:strings|ensemble:strings', iLead: 'vapoly:lead|juniper:lead' },
  minimal: { iDrums: 'boxes:909|machina:rolling|machina:efm' },
  dubtechno: { iDrums: 'boxes:909|boxes:house', iComp: 'vapoly:stab*2|juniper:keys', iPad: 'vapoly:pad|juniper:strings' },
  hardtechno: { iDrums: 'boxes:techno*2|machina:industrial' },
  trance: { iDrums: 'boxes:909*2|boxes:techno', iBass: 'vapoly:bass|juniper:bass', iComp: 'vapoly:trancepluck*2|juniper:pluck', iPad: 'vapoly:supersaw|vapoly:pad|ensemble:lush', iLead: 'vapoly:supersaw*2|juniper:lead' },
  psytrance: { iDrums: 'boxes:techno|boxes:909' },
  electro: { iDrums: 'boxes:electro*3|boxes:808', iBass: 'vapoly:bass|monolith:bass|chip:bass', iComp: 'vapoly:stab|juniper:keys|chip:arp', iLead: 'vapoly:lead|chip:lead|bigmacro:voice' },
  ebm: { iDrums: 'boxes:techno|machina:industrial|analog:tight' },
  gabber: { iDrums: 'boxes:techno|machina:industrial', iLead: 'vapoly:hoover|juniper:lead' },
  jungle: { iDrums: 'sampler:funk|sampler:sp|studio:tight|machina:rolling', iLead: 'vapoly:hoover|tine:bell|tapestry:choir' },
  dnb: { iDrums: 'sampler:funk*2|machina:rolling|studio:tight', iComp: 'tine:keys|vapoly:pad', iPad: 'vapoly:pad|juniper:pad|ensemble:lush' },
  liquid: { iDrums: 'sampler:funk*2|studio:tight|machina:rolling', iComp: 'sampler:pianosoft|tine:keys|hammerwork:mellow', iPad: 'vapoly:strings|ensemble:lush|juniper:pad' },
  dubstep: { iDrums: 'boxes:808|machina:hybrid|machina:808' },
  bigbeat: { iDrums: 'sampler:sp*2|sampler:rock|studio:fat', iComp: 'pluck:overdrive|tonewheel:rock|vapoly:hoover' },
  footwork: { iDrums: 'boxes:808*2|machina:808' },
  ukfunky: { iDrums: 'boxes:house|machina:hybrid' },
  triphop: { iDrums: 'sampler:sp*2|machina:lofi|studio:dark', iBass: 'sampler:upright|sampler:ebassdark|monolith:bass', iComp: 'sampler:pianosoft|tine:keys|tapestry:worn', iPad: 'tapestry:strings|ensemble:cellos|vapoly:strings' },
  idm: { iDrums: 'machina:wonky|machina:efm|machina:breathing|boxes:606|boxes:cr78' },
  ska: { iDrums: 'sampler:funk|studio:dark', iBass: 'sampler:upright|sampler:ebass', iComp: 'acoustic:dreadnought|pluck:clean|sampler:piano|tonewheel:soul' },
  rocksteady: { iDrums: 'sampler:funk*2|studio:dark', iBass: 'sampler:ebassdark*3|sampler:ebass|tine:bass', iComp: 'pluck:clean|acoustic:dreadnought|tonewheel:soul|sampler:piano' },
  roots: { iDrums: 'sampler:funk*2|studio:dark', iBass: 'sampler:ebassdark*3|sampler:ebass|tine:bass', iComp: 'pluck:clean|acoustic:dreadnought|tonewheel:soul|sampler:piano' },
  steppers: { iDrums: 'sampler:funk*2|studio:dark', iBass: 'sampler:ebassdark*3|sampler:ebass|tine:bass', iComp: 'pluck:clean|acoustic:dreadnought|tonewheel:soul|sampler:piano' },
  dub: { iDrums: 'sampler:funk*2|studio:dark', iBass: 'sampler:ebassdark*3|sampler:ebass|tine:bass' },
  dancehall: { iDrums: 'boxes:808|sampler:linn|machina:hybrid' },
  salsa: { iDrums: 'sampler:funk|studio:tight', iBass: 'sampler:upright*2|sampler:ebass', iComp: 'sampler:piano*3|hammerwork:bright' },
  mambo: { iDrums: 'sampler:funk|studio:tight', iBass: 'sampler:upright*2|sampler:ebass', iComp: 'sampler:piano*3|hammerwork:bright' },
  chacha: { iDrums: 'sampler:funk|studio:tight', iBass: 'sampler:upright*2|sampler:ebass', iComp: 'sampler:piano*3|hammerwork:bright' },
  merengue: { iDrums: 'sampler:funk|studio:tight', iBass: 'sampler:upright|sampler:ebass*2', iComp: 'sampler:piano*2|hammerwork:bright' },
  bolero: { iBass: 'sampler:upright*2|sampler:ebass', iComp: 'acoustic:classical*2|pluck:nylon' },
  cumbia: { iBass: 'sampler:ebass', iComp: 'acoustic:dreadnought|pluck:clean|tine:keys' },
  bachata: { iBass: 'sampler:ebass', iComp: 'acoustic:classical|pluck:clean' },
  reggaeton: { iDrums: 'boxes:808*2|machina:hybrid' },
  bossa: { iDrums: 'sampler:brushes*2|machina:brushes|studio:dark', iBass: 'sampler:upright*2|sampler:ebass', iComp: 'acoustic:classical*2|pluck:nylon|sampler:pianosoft' },
  samba: { iBass: 'sampler:upright|sampler:ebass', iComp: 'acoustic:classical*2|pluck:nylon' },
  baiao: { iComp: 'tonewheel:flutes|acoustic:classical*2' },
  tango: { iBass: 'sampler:upright', iComp: 'sampler:piano*2|tonewheel:flutes' },
  soca: { iDrums: 'boxes:808|sampler:funk', iBass: 'sampler:ebass|vapoly:bass' },
  zouk: { iDrums: 'sampler:linn|studio:tight', iBass: 'sampler:ebass|vapoly:bass', iComp: 'pluck:clean|juniper:keys|vapoly:stab' },
  afrobeat: { iDrums: 'sampler:funk*2|studio:tight', iBass: 'sampler:ebass*2|sampler:ebassmute' },
  highlife: { iDrums: 'sampler:funk*2|studio:tight', iBass: 'sampler:ebass*2|sampler:ebassmute', iComp: 'pluck:clean|acoustic:dreadnought' },
  afrobeats: { iDrums: 'boxes:808|boxes:house|machina:hybrid', iBass: 'vapoly:bass|tine:bass' },
  soukous: { iDrums: 'sampler:funk*2|studio:tight', iBass: 'sampler:ebass*2|sampler:ebassmute' },
  ethiojazz: { iDrums: 'sampler:funk|studio:tight', iBass: 'sampler:upright|sampler:ebass' },
  gnawa: { iDrums: 'sampler:funk|studio:tight', iBass: 'sampler:upright' },
  desertblues: { iDrums: 'sampler:funk*2|studio:tight', iBass: 'sampler:ebass*2', iComp: 'pluck:clean|acoustic:dreadnought' },
  neworleans: { iDrums: 'studio:sticks*2|sampler:brushes|machina:jazz', iBass: 'sampler:upright*2|monolith:brass', iComp: 'pluck:banjo|sampler:piano*2|hammerwork:honky' },
  swing: { iDrums: 'studio:sticks*2|sampler:brushes*2|machina:jazz', iBass: 'sampler:upright*3|pluck:upright', iComp: 'pluck:jazz|sampler:piano*2|hammerwork:grand' },
  bebop: { iDrums: 'studio:sticks*2|sampler:brushes*2|machina:jazz', iBass: 'sampler:upright*3|pluck:upright', iComp: 'sampler:piano*3|hammerwork:grand' },
  modal: { iDrums: 'sampler:brushes*2|studio:sticks|machina:brushes', iBass: 'sampler:upright*3|pluck:upright', iComp: 'sampler:piano*3|hammerwork:mellow' },
  hardbop: { iDrums: 'studio:sticks*2|sampler:brushes|machina:jazz', iBass: 'sampler:upright*3|pluck:upright', iComp: 'sampler:piano*3|tonewheel:jazz' },
  jazzwaltz: { iDrums: 'sampler:brushes*2|studio:sticks|machina:jazz', iBass: 'sampler:upright*3|pluck:upright', iComp: 'sampler:piano*3|hammerwork:mellow' },
  latinjazz: { iDrums: 'studio:sticks*2|sampler:funk|machina:jazz', iBass: 'sampler:upright*3|pluck:upright', iComp: 'sampler:piano*3|hammerwork:grand' },
  fusion: { iDrums: 'sampler:funk*2|studio:tight', iBass: 'sampler:ebass|pluck:slap|vapoly:bass', iComp: 'tine:keys|vapoly:brass|pluck:funk' },
  manouche: { iBass: 'sampler:upright*2|pluck:upright', iComp: 'acoustic:parlor*2|pluck:jazz' },
  smoothjazz: { iDrums: 'sampler:linn|sampler:funk', iBass: 'sampler:ebass*2|tine:bass', iComp: 'tine:keys|sampler:pianosoft' },
  delta: { iDrums: 'sampler:brushes|studio:dark', iBass: 'sampler:upright|sampler:ebass', iComp: 'acoustic:parlor*3|pluck:nylon' },
  chicagoblues: { iDrums: 'sampler:funk|studio:fat|studio:dark', iBass: 'sampler:ebass*2|sampler:upright', iComp: 'pluck:overdrive|sampler:piano|tonewheel:rock' },
  jumpblues: { iDrums: 'sampler:funk|studio:fat|studio:sticks', iBass: 'sampler:upright*2|sampler:ebass', iComp: 'sampler:piano*2|hammerwork:upright' },
  motown: { iDrums: 'sampler:funk*2|studio:tight', iBass: 'sampler:ebassdark*2|sampler:ebass', iComp: 'pluck:clean|sampler:piano|tapestry:vibes|acoustic:dreadnought' },
  stax: { iDrums: 'sampler:funk*2|studio:fat', iBass: 'sampler:ebass*2|sampler:ebassdark', iComp: 'pluck:clean|tonewheel:soul|tine:wurly|sampler:piano' },
  gospel: { iDrums: 'sampler:funk|studio:fat', iBass: 'sampler:ebass', iComp: 'sampler:piano*2|tonewheel:gospel' },
  jbfunk: { iDrums: 'sampler:funk*3', iBass: 'sampler:ebass*2|sampler:ebassmute' },
  pfunk: { iDrums: 'sampler:funk|studio:fat', iBass: 'monolith:bass|vapoly:bass|sampler:ebass', iComp: 'tine:keys|vapoly:brass|pluck:funk', iLead: 'monolith:lead|vapoly:lead' },
  secondline: { iDrums: 'sampler:funk|studio:sticks' },
  gogo: { iDrums: 'sampler:funk*2', iBass: 'sampler:ebass' },
  rockabilly: { iDrums: 'sampler:brushes|studio:sticks', iBass: 'sampler:upright*2|pluck:slap', iComp: 'pluck:clean|acoustic:dreadnought' },
  surf: { iDrums: 'sampler:rock*2|studio:fat', iBass: 'pluck:pick|sampler:ebass' },
  britinvasion: { iDrums: 'sampler:rock*2|studio:sticks', iBass: 'sampler:ebass|pluck:pick', iComp: 'pluck:clean|pluck:overdrive|acoustic:dreadnought' },
  psychedelic: { iDrums: 'sampler:rock*2|studio:fat', iBass: 'sampler:ebass|pluck:pick', iComp: 'pluck:overdrive|tonewheel:rock|tapestry:worn|acoustic:dreadnought' },
  hardrock: { iDrums: 'sampler:rock*3|studio:fat', iBass: 'pluck:pick|sampler:ebass' },
  prog: { iDrums: 'sampler:rock*2|studio:fat', iBass: 'pluck:pick|sampler:ebass', iComp: 'tonewheel:rock|pluck:overdrive|vapoly:strings|sampler:piano' },
  punk: { iDrums: 'sampler:rock*3|studio:fat', iBass: 'pluck:pick*2|sampler:ebass' },
  postpunk: { iDrums: 'sampler:rock|sampler:linn|analog:tight', iBass: 'pluck:pick|sampler:ebass' },
  newwave: { iDrums: 'sampler:linn*2|boxes:cr78|sampler:gated', iBass: 'vapoly:bass|juniper:bass|pluck:pick', iComp: 'vapoly:stab|juniper:keys|pluck:clean', iPad: 'vapoly:strings|juniper:strings', iLead: 'vapoly:lead|juniper:lead' },
  shoegaze: { iDrums: 'sampler:rock*2|studio:fat', iPad: 'ensemble:lush|vapoly:pad|bigmacro:swarm' },
  grunge: { iDrums: 'sampler:rock*3|studio:dark', iBass: 'pluck:pick|sampler:ebass', iComp: 'pluck:dist|pluck:clean|acoustic:dreadnought' },
  indie: { iDrums: 'sampler:rock*2|studio:tight', iBass: 'sampler:ebass|pluck:pick', iComp: 'pluck:clean|acoustic:dreadnought*2' },
  mathrock: { iDrums: 'sampler:rock*2|studio:fat', iBass: 'pluck:pick|sampler:ebass' },
  motorik: { iDrums: 'sampler:rock*2|studio:fat', iBass: 'pluck:pick|monolith:bass|sampler:ebass' },
  heavymetal: { iDrums: 'sampler:rock*3|studio:fat', iBass: 'pluck:pick*2|sampler:ebass' },
  thrash: { iDrums: 'sampler:rock*3|studio:fat', iBass: 'pluck:pick*2|sampler:ebass' },
  doom: { iDrums: 'sampler:rock*3|studio:fat', iBass: 'pluck:pick*2|sampler:ebassdark' },
  death: { iDrums: 'sampler:rock*3|studio:fat', iBass: 'pluck:pick*2|sampler:ebass' },
  blackmetal: { iDrums: 'sampler:rock*3|studio:fat', iBass: 'pluck:pick*2|sampler:ebass' },
  oldtime: { iDrums: 'sampler:brushes|studio:sticks', iBass: 'sampler:upright*3', iComp: 'pluck:banjo|acoustic:parlor*2' },
  bluegrass: { iDrums: 'sampler:brushes|studio:sticks', iBass: 'sampler:upright*3', iComp: 'pluck:banjo|acoustic:dreadnought*2' },
  honkytonk: { iDrums: 'sampler:brushes|sampler:funk', iBass: 'sampler:upright|sampler:ebass', iComp: 'acoustic:dreadnought*2|sampler:piano' },
  westernswing: { iDrums: 'sampler:brushes|studio:sticks', iBass: 'sampler:upright*2', iComp: 'pluck:jazz|hammerwork:honky|acoustic:dreadnought' },
  outlaw: { iDrums: 'sampler:rock|studio:sticks', iBass: 'sampler:ebass', iComp: 'acoustic:dreadnought*2|pluck:clean' },
  popcountry: { iDrums: 'sampler:rock*2|studio:tight', iBass: 'sampler:ebass', iComp: 'acoustic:dreadnought*2|pluck:overdrive|pluck:clean' },
  celtic: { iBass: 'sampler:upright|sampler:ebass', iComp: 'acoustic:dreadnought*2|pluck:harp' },
  klezmer: { iBass: 'sampler:upright|monolith:brass' },
  zydeco: { iDrums: 'sampler:funk|studio:sticks', iBass: 'sampler:ebass' },
  norteno: { iBass: 'sampler:ebass', iComp: 'acoustic:classical|acoustic:dreadnought|pluck:nylon' },
  shanty: { iComp: 'tonewheel:flutes|acoustic:parlor*2' },
  girlgroup: { iDrums: 'sampler:funk|studio:fat', iBass: 'sampler:ebass|sampler:upright', iComp: 'sampler:piano|pluck:clean|acoustic:dreadnought' },
  yachtrock: { iDrums: 'sampler:funk*2', iBass: 'sampler:ebass', iComp: 'tine:keys|pluck:clean|sampler:piano|acoustic:dreadnought', iPad: 'vapoly:strings|juniper:strings' },
  synthpop: { iDrums: 'sampler:linn*2|boxes:cr78|boxes:808|sampler:gated', iBass: 'vapoly:bass|juniper:bass|monolith:bass', iComp: 'vapoly:stab|juniper:keys|juniper:pluck', iPad: 'vapoly:solina|vapoly:strings|juniper:pad', iLead: 'vapoly:lead|juniper:lead' },
  citypop: { iDrums: 'sampler:linn|sampler:funk', iBass: 'pluck:slap|sampler:ebass', iComp: 'tine:keys|pluck:funk|vapoly:brass' },
  eurodance: { iDrums: 'boxes:909*2|boxes:house', iBass: 'vapoly:bass|juniper:bass', iComp: 'sampler:piano|vapoly:stab|juniper:keys', iLead: 'vapoly:supersaw|vapoly:lead|juniper:lead' },
  kpop: { iDrums: 'boxes:808|boxes:trap|machina:hybrid', iBass: 'vapoly:bass|monolith:bass|pluck:slap', iComp: 'juniper:pluck|tine:keys|pluck:funk|vapoly:stab' },
  hyperpop: { iDrums: 'boxes:trap|machina:wonky|machina:808', iLead: 'chip:lead|vapoly:supersaw|bigmacro:voice' },
  vaporwave: { iDrums: 'sampler:linn|analog:vintage|machina:lofi', iComp: 'tine:keys|vapoly:brass|tapestry:lounge' },
  synthwave: { iDrums: 'sampler:gated*2|sampler:linn|boxes:808', iBass: 'vapoly:bass|juniper:bass|monolith:bass', iComp: 'vapoly:stab|juniper:pluck', iPad: 'vapoly:pad|vapoly:strings|juniper:pad', iLead: 'vapoly:lead|juniper:lead|monolith:lead' },
  ambient: { iComp: 'sampler:pianosoft|tine:pad|hammerwork:felt|bigmacro:pad', iPad: 'juniper:pad|ensemble:lush|vapoly:pad|vapoly:strings|tapestry:choir' },
  berlin: { iPad: 'tapestry:strings|vapoly:solina|juniper:strings' },
  minimalism: { iComp: 'sampler:piano|tapestry:vibes|bigmacro:marimba' },
  waltz: { iBass: 'sampler:upright|ensemble:cellos', iComp: 'ensemble:strings|sampler:piano' },
  ragtime: { iBass: 'sampler:piano*2|hammerwork:honky', iComp: 'sampler:piano*2|hammerwork:honky', iLead: 'sampler:piano*2|hammerwork:honky' },
  newage: { iComp: 'sampler:pianosoft*2|pluck:harp|tine:keys', iLead: 'blown:flute|sampler:pianosoft|tine:bell' },
  filmscore: { iPad: 'ensemble:lush|vapoly:strings|tapestry:choir' },
  filmi: { iDrums: 'sampler:funk|studio:tight', iBass: 'sampler:ebass' },
  maqsum: { iDrums: 'sampler:funk|studio:tight', iBass: 'sampler:ebass|pluck:oud' },
  aksak9: { iBass: 'sampler:ebass' },
  bulerias: { iBass: 'sampler:upright|complexosc:drone' },
  rumba68: { iBass: 'sampler:upright' },
  bhangra: { iDrums: 'boxes:808|machina:hybrid|studio:fat' },
};
// brass and reeds: the additive Horns, the recorded saxes and harmonica, the oboe and bassoon (merged over the above)
const WINDS = {
  swing: { iLead: 'horns:trumpetlead|sampler:tenorsax*2|sampler:altosax', iPad: 'horns:section|sampler:saxsection' },
  bebop: { iLead: 'sampler:altosax*2|sampler:tenorsax|horns:trumpetlead' },
  hardbop: { iLead: 'sampler:tenorsax*2|horns:trumpetlead|sampler:altosax' },
  modal: { iLead: 'sampler:tenorsax*2|horns:harmon|monolith:soft' },
  jazzwaltz: { iLead: 'sampler:tenorsax|horns:flugelhorn|sampler:altosax' },
  latinjazz: { iLead: 'horns:trumpetlead|sampler:altosax|blown:flute' },
  neworleans: { iBass: 'horns:tuba|sampler:upright', iLead: 'horns:cornet|blown:clarinet|horns:trombone' },
  secondline: { iBass: 'horns:tuba*2|monolith:brass', iComp: 'horns:section|horns:bonesection', iLead: 'horns:trumpetlead|sampler:tenorsax' },
  jumpblues: { iLead: 'sampler:tenorsax*2|horns:trumpetlead|sampler:altosax' },
  stax: { iLead: 'horns:section|sampler:tenorsax', iPad: 'horns:section|tonewheel:soul' },
  motown: { iLead: 'ensemble:violins|sampler:tenorsax|horns:section' },
  jbfunk: { iLead: 'horns:section*2|sampler:tenorsax' },
  pfunk: { iLead: 'monolith:lead|vapoly:lead|horns:section' },
  gogo: { iLead: 'horns:section|sampler:tenorsax' },
  afrobeat: { iLead: 'horns:section|sampler:barisax|sampler:tenorsax' },
  highlife: { iLead: 'pluck:clean|horns:section' },
  ethiojazz: { iLead: 'sampler:tenorsax|horns:trumpetlead|tapestry:vibes' },
  ska: { iLead: 'horns:section|horns:trombone|sampler:tenorsax' },
  rocksteady: { iLead: 'horns:section|horns:trombone|sampler:tenorsax|tonewheel:soul' },
  roots: { iLead: 'horns:section|sampler:tenorsax|tonewheel:soul' },
  dub: { iLead: 'horns:harmon|tapestry:flute|horns:section' },
  salsa: { iLead: 'horns:section*2|horns:bonesection|blown:flute' },
  mambo: { iLead: 'horns:section|sampler:saxsection' },
  merengue: { iLead: 'sampler:altosax|horns:section' },
  cumbia: { iLead: 'tonewheel:flutes|blown:clarinet|sampler:altosax' },
  soca: { iLead: 'horns:section|tine:bell' },
  balkan7: { iBass: 'horns:tuba', iComp: 'horns:section|horns:bonesection', iLead: 'horns:trumpetlead|blown:clarinet' },
  march: { iBass: 'horns:tuba', iComp: 'horns:section|horns:frenchhorn', iLead: 'horns:trumpetlead|blown:flute|blown:clarinet' },
  polka: { iBass: 'horns:tuba*2|sampler:upright', iLead: 'tonewheel:flutes|blown:clarinet|horns:trumpetlead' },
  klezmer: { iBass: 'horns:tuba|sampler:upright' },
  filmscore: { iLead: 'horns:frenchhorn*2|ensemble:violins|horns:trumpet' },
  baroque: { iBass: 'ensemble:cellos|silk:bassoon|sampler:upright', iLead: 'ensemble:violins|silk:oboe|blown:flute' },
  waltz: { iLead: 'ensemble:violins|silk:oboe|blown:flute' },
  smoothjazz: { iLead: 'sampler:altosax*2|sampler:tenorsax' },
  yachtrock: { iLead: 'sampler:altosax|sampler:tenorsax|pluck:clean' },
  citypop: { iLead: 'sampler:altosax|juniper:lead|tine:bell' },
  vaporwave: { iLead: 'sampler:altosax|tine:bell|tapestry:worn' },
  girlgroup: { iLead: 'sampler:tenorsax|tapestry:choir|ensemble:violins' },
  fusion: { iLead: 'monolith:lead|sampler:tenorsax|juniper:lead' },
  delta: { iLead: 'sampler:harmonica|pluck:clean' },
  chicagoblues: { iLead: 'sampler:harmonica*2|pluck:lead|sampler:tenorsax' },
  outlaw: { iLead: 'pluck:clean|sampler:harmonica|pluck:overdrive' },
  honkytonk: { iLead: 'pluck:clean|ensemble:violins|sampler:harmonica' },
};
for (const id in WINDS) RETIMBRE[id] = { ...(RETIMBRE[id] || {}), ...WINDS[id] };
// squeezeboxes, fiddles and banjos, string sections, the 808 bass, clavinet, steel pan, steel guitars, timbales and talking drums
const MORE = {
  tango: { iBass: 'sampler:upright', iComp: 'sampler:piano*2|silk:bandoneon', iLead: 'silk:bandoneon*2|silk:violins', iPad: 'silk:strings' },
  zydeco: { iComp: 'silk:accordion|acoustic:dreadnought', iLead: 'silk:accordion*2|silk:fiddle' },
  norteno: { iComp: 'pluck:twelve|acoustic:dreadnought', iLead: 'silk:accordion*2' },
  polka: { iComp: 'silk:accordion|hammerwork:honky', iLead: 'silk:accordion|blown:clarinet|horns:trumpetlead' },
  cumbia: { iLead: 'silk:accordion|blown:clarinet|sampler:altosax' },
  celtic: { iComp: 'acoustic:dreadnought*2|pluck:harp|pluck:mandolin', iLead: 'silk:fiddle*2|silk:tinwhistle|silk:uilleann|silk:accordion' },
  klezmer: { iComp: 'silk:accordion|hammerwork:upright', iLead: 'blown:clarinet*2|silk:fiddle' },
  shanty: { iComp: 'silk:concertina|acoustic:parlor' },
  oldtime: { iComp: 'banjo:clawhammer*2|banjo:frailing|acoustic:parlor', iLead: 'silk:fiddle*2' },
  bluegrass: { iComp: 'banjo:scruggs*2|banjo:foggy|acoustic:dreadnought|pluck:mandolin', iLead: 'silk:fiddle*2|pluck:mandolin|pluck:dobro|banjo:melodic' },
  westernswing: { iLead: 'silk:fiddle*2|pluck:lapsteel|pluck:jazz' },
  honkytonk: { iComp: 'acoustic:dreadnought*2|sampler:piano', iLead: 'pluck:pedalsteel*2|silk:fiddle|pluck:clean|sampler:harmonica' },
  popcountry: { iLead: 'pluck:pedalsteel|pluck:clean|silk:fiddle' },
  outlaw: { iLead: 'pluck:clean|pluck:pedalsteel|sampler:harmonica' },
  delta: { iLead: 'pluck:dobro|sampler:harmonica' },
  filmscore: { iBass: 'silk:basses*2|sampler:timpani', iComp: 'silk:celli*2|silk:strings', iPad: 'silk:strings*2|ensemble:lush' },
  baroque: { iBass: 'silk:celli|silk:bassoon', iLead: 'silk:violins|silk:oboe|blown:flute' },
  waltz: { iBass: 'silk:basses|sampler:upright', iComp: 'silk:strings|sampler:piano', iLead: 'silk:violins*2|silk:oboe' },
  bolero: { iPad: 'silk:strings', iLead: 'pluck:nylon|silk:violins' },
  filmi: { iPad: 'silk:strings|silk:violins', iLead: 'silk:violins|blown:flute|pluck:sitar' },
  motown: { iPad: 'silk:strings|ensemble:strings', iLead: 'silk:violins|sampler:tenorsax|horns:section' },
  disco: { iPad: 'silk:strings|vapoly:solina', iLead: 'silk:violins|vapoly:brass' },
  girlgroup: { iPad: 'silk:strings|tapestry:strings' },
  march: { iLead: 'horns:trumpetlead|blown:flute|sampler:glock' },
  ambient: { iLead: 'tine:bell|tapestry:flute|sampler:chimes|bigmacro:bell' },
  trap: { iBass: 'bass808:808*2|bass808:long' },
  drill: { iBass: 'bass808:dist|bass808:long' },
  rnb: { iBass: 'bass808:808|vapoly:bass' },
  crunk: { iBass: 'bass808:808|poly:bass' },
  footwork: { iBass: 'bass808:short' },
  kpop: { iBass: 'bass808:808|vapoly:bass|pluck:slap' },
  hyperpop: { iBass: 'bass808:dist|wobbler:classic' },
  dancehall: { iBass: 'bass808:short|tine:bass' },
  reggaeton: { iBass: 'bass808:808|monolith:bass' },
  afrobeats: { iBass: 'bass808:808|vapoly:bass', iPerc: 'talking|afro' },
  jbfunk: { iComp: 'pluck:funk|pluck:clav' },
  pfunk: { iComp: 'pluck:clav*2|tine:keys|vapoly:brass' },
  neosoul: { iComp: 'tine:keys*2|pluck:clav|sampler:pianosoft' },
  gogo: { iComp: 'pluck:clav|tine:keys' },
  fusion: { iComp: 'tine:keys|pluck:clav|vapoly:brass' },
  citypop: { iComp: 'tine:keys|pluck:funk|pluck:clav' },
  soca: { iComp: 'bronze:pan|vapoly:stab', iLead: 'bronze:pan*2|horns:section' },
  salsa: { iPerc: 'timbales*2|latin' },
  mambo: { iPerc: 'timbales*2|latin' },
  chacha: { iPerc: 'timbales|latin' },
  merengue: { iPerc: 'timbales|latin' },
  latinjazz: { iPerc: 'timbales|latin' },
  afrobeat: { iPerc: 'talking|afro' },
  highlife: { iPerc: 'talking|afro' },
  soukous: { iPerc: 'talking|afro' },
};
for (const id in MORE) RETIMBRE[id] = { ...(RETIMBRE[id] || {}), ...MORE[id] };
for (const x of GENRES) {
  const r = RETIMBRE[x.id]; if (!r) continue;
  for (const k in r) { x.genome[k] = catOf(r[k]); if (!x.own.includes(k)) x.own.push(k); }
}

export const GENRE = Object.fromEntries(GENRES.map((x) => [x.id, x]));
export const FAMILY = FAM;
