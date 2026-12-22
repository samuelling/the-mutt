// The genome: every rule setting the composer reads. A genre is nothing but values for these genes.
// Eight gene groups = the eight columns of the matrix.
//
// Kinds:
//   n    a number (blended as a weighted mean)
//   log  a number blended on a log scale (tempo, rates, lengths)
//   cat  a categorical gene held as {option: weight}; blending adds the maps, the composer then makes
//        one stable choice (so "60% piano, 40% organ" is a real distribution, not an average instrument)
//   pc   a 12-number pitch-class profile relative to the tonic: the scale as a tuning curve

export const GROUPS = [
  ['feel', 'Feel', 'tempo, swing, meter, push and drag'],
  ['drums', 'Drums', 'where kick, snare, hats and percussion fall'],
  ['bass', 'Bass', 'rhythm and note choice of the bass line'],
  ['harmony', 'Harmony', 'scale, chord motion and chord colour'],
  ['comp', 'Comp', 'how the chords are played: stabs, strums, arpeggios, pads'],
  ['melody', 'Melody', 'the lead line: density, contour, motifs, ornaments'],
  ['timbre', 'Timbre', 'which instruments, and the effects on them'],
  ['form', 'Form', 'how the song is laid out over time'],
];

// [id, group, kind, default, min, max, label]
const G = [
  // ---- feel
  ['tempo', 'feel', 'log', 110, 40, 220, 'Tempo (BPM)'],
  ['sw8', 'feel', 'n', 0.5, 0.5, 0.75, 'Swing of the eighths (0.5 straight, 0.67 triplet)'],
  ['sw16', 'feel', 'n', 0.5, 0.5, 0.68, 'Swing of the sixteenths'],
  ['meter', 'feel', 'cat', { '4/4': 1 }, 0, 0, 'Meter'],
  ['human', 'feel', 'n', 0.3, 0, 1, 'Loose timing'],
  ['lag', 'feel', 'n', 0, -1, 1, 'Backbeat behind (+) or ahead of (−) the beat'],
  ['dyn', 'feel', 'n', 0.5, 0, 1, 'Dynamic range'],
  ['rubato', 'feel', 'n', 0, 0, 1, 'Free time: the beat stretches and breathes'],
  ['accel', 'feel', 'n', 0, 0, 1, 'Speeds up through the song (1: three times as fast at the end)'],

  // ---- drums: kick
  ['kDown', 'drums', 'n', 1, 0, 1, 'Kick on the downbeat'],
  ['kFour', 'drums', 'n', 0, 0, 1, 'Kick on every beat (four on the floor)'],
  ['kFloor', 'drums', 'n', 0, 0, 1, 'Share of themes with a full four-on-the-floor kick'],
  ['kSoft', 'drums', 'n', 0, 0, 1, 'Feathered kick: every beat, felt more than heard'],
  ['kThree', 'drums', 'n', 0.8, 0, 1, 'Kick on the middle of the bar'],
  ['kBack', 'drums', 'n', 0, 0, 1, 'Kick on the backbeats (the one drop)'],
  ['k8', 'drums', 'n', 0, 0, 1, 'Kick on every eighth (steppers)'],
  ['kAnt', 'drums', 'n', 0.2, 0, 1, 'Kicks that anticipate a beat'],
  ['kOff8', 'drums', 'n', 0.1, 0, 1, 'Kicks on the off-eighths'],
  ['k16', 'drums', 'n', 0, 0, 1, 'Kicks on the sixteenths either side of a beat (funk)'],
  ['kEuc', 'drums', 'n', 0, 0, 1, 'Kick follows an evenly spread timeline'],
  ['kCyc', 'drums', 'n', 0, 0, 1, 'Kick takes the low strokes of the hand-drum cycle'],
  ['kDbl', 'drums', 'n', 0, 0, 1, 'Double-kick stream'],
  // snare
  ['sBack', 'drums', 'n', 1, 0, 1, 'Snare on the backbeat'],
  ['sHalf', 'drums', 'n', 0, 0, 1, 'Half-time backbeat (one snare, mid-bar)'],
  ['sGhost', 'drums', 'n', 0.1, 0, 1, 'Ghost notes'],
  ['sAnt', 'drums', 'n', 0.05, 0, 1, 'Displaced, syncopated snares'],
  ['sFour', 'drums', 'n', 0, 0, 1, 'Snare on every beat'],
  ['sEuc', 'drums', 'n', 0, 0, 1, 'Rim or snare follows a timeline (clave)'],
  ['sRim', 'drums', 'n', 0, 0, 1, 'Cross-stick instead of snare'],
  ['sClap', 'drums', 'n', 0, 0, 1, 'Clap on the backbeat'],
  // hats and cymbals
  ['hDens', 'drums', 'n', 0.66, 0, 1, 'Hat subdivision (quarters → eighths → sixteenths)'],
  ['hOff', 'drums', 'n', 0, 0, 1, 'Hats only on the offbeat'],
  ['hOpen', 'drums', 'n', 0.1, 0, 1, 'Open hats'],
  ['hRide', 'drums', 'n', 0, 0, 1, 'Ride cymbal instead of hats'],
  ['hTom', 'drums', 'n', 0, 0, 1, 'Toms keep the time instead of hats'],
  ['hSpang', 'drums', 'n', 0.5, 0, 1, 'Cymbal pattern: even eighths, swing ride, swing on the hats too'],
  ['hAcc', 'drums', 'n', 0.5, 0, 1, 'Hat accent depth'],
  ['hRoll', 'drums', 'n', 0, 0, 1, 'Hat rolls and ratchets'],
  // percussion
  ['pShaker', 'drums', 'n', 0, 0, 1, 'Shaker'],
  ['pTamb', 'drums', 'n', 0, 0, 1, 'Tambourine'],
  ['pEuc', 'drums', 'n', 0, 0, 1, 'Timeline instrument (clave, bell)'],
  ['pConga', 'drums', 'n', 0, 0, 1, 'Conga pattern'],
  ['pBell', 'drums', 'n', 0, 0, 1, 'Bell on the beats'],
  ['pHand', 'drums', 'n', 0, 0, 1, 'Hand-drum chatter'],
  ['hand', 'drums', 'cat', { none: 1 }, 0, 0, 'Hand-drum cycle (maqsum, chaal, keherwa ...)'],
  ['fSolo', 'form', 'n', 0, 0, 1, 'The lead opens alone, before the beat (alap, rao, buka)'],
  ['fTutti', 'form', 'n', 0, 0, 1, 'The whole band opens in one rhythm'],
  ['fGear', 'form', 'n', 0, 0, 1, 'The second theme is slower (1: at two fifths of the speed)'],
  ['fRit', 'form', 'n', 0, 0, 1, 'Slows into the last note'],
  ['mClimb', 'melody', 'n', 0, 0, 1, 'Each new theme lies higher (up a fourth, then an octave)'],
  ['bHet', 'bass', 'n', 0, 0, 1, 'The bass plays the bones of the tune'],
  ['pLink', 'drums', 'n', 0, 0, 1, 'The full drum cycle plays between the passages, a light time beat under them'],
  ['pClap', 'drums', 'n', 0, 0, 1, 'Hand claps: on two and four, on every beat, on every eighth'],
  ['pColo', 'drums', 'n', 0, 0, 1, 'Gongs mark the cycle: the big one at its end, smaller ones dividing it'],
  ['cycle', 'drums', 'log', 4, 1, 8, 'Cycle length in bars'],
  // the timeline every 'follows a timeline' gene refers to
  ['timeline', 'drums', 'cat', { tresillo: 1 }, 0, 0, 'Timeline (clave, bell pattern, or an evenly spread one)'],
  ['eucK', 'drums', 'n', 3, 1, 13, 'Evenly spread timeline: hits'],
  ['eucN', 'drums', 'n', 8, 4, 32, 'Evenly spread timeline: cycle length in steps'],
  ['eucRot', 'drums', 'n', 0, 0, 31, 'Evenly spread timeline: rotation'],
  // whole kit
  ['dFill', 'drums', 'n', 0.5, 0, 1, 'Fills'],
  ['dTom', 'drums', 'n', 0.4, 0, 1, 'Toms in fills'],
  ['dCrash', 'drums', 'n', 0.6, 0, 1, 'Crash at section starts'],
  ['dPres', 'drums', 'n', 1, 0, 1, 'Drums present at all'],
  ['dVar', 'drums', 'n', 0.25, 0, 1, 'Bar-to-bar variation'],

  // ---- bass
  ['bAlt', 'bass', 'n', 0, 0, 1, 'Alternates root and fifth (oom-pah, boom-chuck)'],
  ['bRiff', 'bass', 'n', 0, 0, 1, 'Doubles the chord part\'s rhythm (a riff in unison)'],
  ['bSeq', 'bass', 'n', 0, 0, 1, 'A sequencer line: the bass repeats every 8 or 16 steps'],
  ['bDown', 'bass', 'n', 1, 0, 1, 'Bass on chord changes'],
  ['bFour', 'bass', 'n', 0, 0, 1, 'Bass on every beat'],
  ['b8', 'bass', 'n', 0.3, 0, 1, 'Straight eighths'],
  ['b16', 'bass', 'n', 0, 0, 1, 'Sixteenth activity'],
  ['bOff8', 'bass', 'n', 0, 0, 1, 'Offbeat eighths'],
  ['bAnt', 'bass', 'n', 0.2, 0, 1, 'Anticipates the next chord'],
  ['bKick', 'bass', 'n', 0.5, 0, 1, 'Locks to the kick'],
  ['bEuc', 'bass', 'n', 0, 0, 1, 'Follows a timeline (tumbao)'],
  ['bRest1', 'bass', 'n', 0, 0, 1, 'Leaves the downbeat empty'],
  ['bRoot', 'bass', 'n', 1, 0, 1, 'Plays roots'],
  ['bFifth', 'bass', 'n', 0.3, 0, 1, 'Plays fifths'],
  ['bOct', 'bass', 'n', 0.15, 0, 1, 'Octave jumps'],
  ['bChord', 'bass', 'n', 0.15, 0, 1, 'Other chord tones'],
  ['bWalk', 'bass', 'n', 0.1, 0, 1, 'Walks by step toward the next chord'],
  ['bChrom', 'bass', 'n', 0.05, 0, 1, 'Chromatic approach notes'],
  ['bPedal', 'bass', 'n', 0, 0, 1, 'Stays on the tonic under the chords'],
  ['bLen', 'bass', 'n', 0.6, 0, 1, 'Note length (staccato → legato)'],
  ['bReg', 'bass', 'n', 0.4, 0, 1, 'Register'],
  ['bColo', 'bass', 'n', 0, 0, 1, 'Bass marks the cycle like hanging gongs'],
  ['bPres', 'bass', 'n', 1, 0, 1, 'Bass present at all'],

  // ---- harmony
  ['scale', 'harmony', 'pc', [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1], 0, 1, 'Scale (pitch-class profile)'],
  ['hPerBar', 'harmony', 'log', 1, 0.125, 4, 'Chords per bar'],
  ['hLoop', 'harmony', 'log', 4, 1, 16, 'Progression loop length (bars)'],
  ['hChords', 'harmony', 'n', 4, 1, 7, 'How many different chords'],
  ['mFifth', 'harmony', 'n', 0.5, 0, 1, 'Roots fall by fifths (ii–V–I)'],
  ['mPlagal', 'harmony', 'n', 0.4, 0, 1, 'Roots rise by fifths (IV–I, I–V)'],
  ['mStep', 'harmony', 'n', 0.3, 0, 1, 'Roots move by step'],
  ['mThird', 'harmony', 'n', 0.2, 0, 1, 'Roots move by thirds'],
  ['hTonic', 'harmony', 'n', 0.6, 0, 1, 'Pull back to the tonic'],
  ['hSame', 'harmony', 'n', 0, 0, 1, 'Every section keeps the first one\'s chords'],
  ['hClose', 'harmony', 'n', 0, 0, 1, 'Each strain ends on its tonic'],
  ['hHalf', 'harmony', 'n', 0, 0, 1, 'First strains end open, on the V'],
  ['hHome', 'harmony', 'n', 0, 0, 1, 'The loop keeps coming back to the tonic'],
  ['hAndal', 'harmony', 'n', 0, 0, 1, 'Andalusian cadence (iv, flat III, flat II, I)'],
  ['modes', 'harmony', 'cat', { own: 1 }, 0, 0, 'Whole scales a song may draw instead of the style’s own'],
  ['hAeol', 'harmony', 'n', 0, 0, 1, 'In minor, prefers the flat VI, VII and III to the iv and v'],
  ['hPrim', 'harmony', 'n', 0, 0, 1, 'Prefers the three main chords: I, IV and V'],
  ['hDom', 'harmony', 'n', 0.6, 0, 1, 'Dominant before the loop turns over'],
  ['hBorrow', 'harmony', 'n', 0.1, 0, 1, 'Borrowed chords (♭VII, ♭VI, ♭III)'],
  ['hSecDom', 'harmony', 'n', 0, 0, 1, 'Secondary dominants'],
  ['h7', 'harmony', 'n', 0.1, 0, 1, 'Seventh chords'],
  ['h6', 'harmony', 'n', 0, 0, 1, 'Added sixths on major chords'],
  ['hV7', 'harmony', 'n', 0, 0, 1, 'A seventh on the V'],
  ['h9', 'harmony', 'n', 0, 0, 1, 'Ninths and beyond'],
  ['hAdd', 'harmony', 'n', 0, 0, 1, 'Added seconds on plain triads (no seventh)'],
  ['hDom7', 'harmony', 'n', 0, 0, 1, 'Every major chord a dominant seventh'],
  ['hPower', 'harmony', 'n', 0, 0, 1, 'Power chords (no third)'],
  ['hSus', 'harmony', 'n', 0, 0, 1, 'Suspended chords'],
  ['hBlues', 'harmony', 'n', 0, 0, 1, 'Twelve-bar blues'],
  ['hDrone', 'harmony', 'n', 0, 0, 1, 'One chord throughout'],
  ['hLift', 'harmony', 'n', 0.1, 0, 1, 'Key lift near the end'],
  ['hContrast', 'harmony', 'n', 0.5, 0, 1, 'How different the second theme is'],
  ['tuning', 'harmony', 'cat', { equal: 1 }, 0, 0, 'Tuning (equal, slendro, pelog, Thai seven-equal, Persian)'],

  // ---- comp
  ['cDown', 'comp', 'n', 0.8, 0, 1, 'Chord on each change'],
  ['cFour', 'comp', 'n', 0, 0, 1, 'Chord on every beat'],
  ['cBack', 'comp', 'n', 0, 0, 1, 'Chord on the backbeats'],
  ['cOff8', 'comp', 'n', 0, 0, 1, 'Chord on the offbeat eighths (skank)'],
  ['c8', 'comp', 'n', 0.3, 0, 1, 'Straight eighths'],
  ['c16', 'comp', 'n', 0, 0, 1, 'Sixteenth strumming or scratching'],
  ['cAnt', 'comp', 'n', 0.2, 0, 1, 'Syncopated stabs'],
  ['cEuc', 'comp', 'n', 0, 0, 1, 'Follows a timeline (montuno)'],
  ['cLen', 'comp', 'n', 0.5, 0, 1, 'Note length (stab → held)'],
  ['cArp', 'comp', 'n', 0, 0, 1, 'Arpeggiated instead of block chords'],
  ['cStrum', 'comp', 'n', 0.2, 0, 1, 'Strum spread'],
  ['cVoice', 'comp', 'n', 0.3, 0, 1, 'Voicing (close → open)'],
  ['cReg', 'comp', 'n', 0.5, 0, 1, 'Register'],
  ['cPad', 'comp', 'n', 0.2, 0, 1, 'Sustained pad underneath'],
  ['cPadReg', 'comp', 'n', 0.5, 0, 1, 'Pad register'],
  ['cHet', 'comp', 'n', 0, 0, 1, 'Plays the melody too, its own way (heterophony), instead of chords'],
  ['cHetDens', 'comp', 'n', 0.5, 0, 1, '…as the plain core of the tune (0) or a busy elaboration (1)'],
  ['cCanon', 'comp', 'n', 0, 0, 1, 'The chord part plays the tune in canon'],
  ['cEarly', 'comp', 'n', 0, 0, 1, 'In three, the second beat comes early (Viennese)'],
  ['cCluster', 'comp', 'n', 0, 0, 1, 'Tone clusters instead of stacked thirds (the sho)'],
  ['cPres', 'comp', 'n', 1, 0, 1, 'Comping present at all'],

  // ---- melody
  ['mPres', 'melody', 'n', 0.8, 0, 1, 'A lead line at all'],
  ['mDens', 'melody', 'n', 0.45, 0, 1, 'Notes per bar'],
  ['mSync', 'melody', 'n', 0.3, 0, 1, 'Syncopation'],
  ['mLong', 'melody', 'n', 0.3, 0, 1, 'Long held notes'],
  ['mHold', 'melody', 'n', 0, 0, 1, 'The last note of a phrase is held'],
  ['mEven', 'melody', 'n', 0, 0, 1, 'The tune keeps to beats and eighths'],
  ['mRest', 'melody', 'n', 0.4, 0, 1, 'Gaps between phrases (call and response)'],
  ['mStepw', 'melody', 'n', 0.7, 0, 1, 'Moves by step rather than leap'],
  ['mRep', 'melody', 'n', 0.15, 0, 1, 'Repeated notes'],
  ['mChord', 'melody', 'n', 0.6, 0, 1, 'Lands on chord tones'],
  ['mRange', 'melody', 'n', 0.5, 0, 1, 'Range'],
  ['mReg', 'melody', 'n', 0.5, 0, 1, 'Register'],
  ['mPenta', 'melody', 'n', 0.3, 0, 1, 'Pentatonic'],
  ['mBlue', 'melody', 'n', 0, 0, 1, 'Blue notes and slides'],
  ['mOrn', 'melody', 'n', 0, 0, 1, 'Ornaments'],
  ['mArp', 'melody', 'n', 0, 0, 1, 'Arpeggiated lines'],
  ['mSeq', 'melody', 'n', 0.1, 0, 1, 'Sequences (motif repeated a step away)'],
  ['mMotif', 'melody', 'n', 0.6, 0, 1, 'Motif repetition'],
  ['mEuc', 'melody', 'n', 0, 0, 1, 'The tune’s rhythm is the timeline'],

  // ---- timbre
  ['iDrums', 'timbre', 'cat', { 'studio:tight': 1 }, 0, 0, 'Drum kit'],
  ['iPerc', 'timbre', 'cat', { latin: 1 }, 0, 0, 'Percussion set'],
  ['iBass', 'timbre', 'cat', { 'pluck:ebass': 1 }, 0, 0, 'Bass instrument'],
  ['iComp', 'timbre', 'cat', { 'hammerwork:grand': 1 }, 0, 0, 'Chord instrument'],
  ['iLead', 'timbre', 'cat', { 'monolith:lead': 1 }, 0, 0, 'Lead instrument'],
  ['iPad', 'timbre', 'cat', { 'juniper:pad': 1 }, 0, 0, 'Pad instrument'],
  ['xRev', 'timbre', 'n', 0.25, 0, 1, 'Reverb'],
  ['xDelay', 'timbre', 'n', 0.1, 0, 1, 'Delay'],
  ['xDrive', 'timbre', 'n', 0.1, 0, 1, 'Saturation'],
  ['xLofi', 'timbre', 'n', 0, 0, 1, 'Lo-fi (band-limited, crushed)'],
  ['xPump', 'timbre', 'n', 0, 0, 1, 'Sidechain pump from the kick'],
  ['xBright', 'timbre', 'n', 0.5, 0, 1, 'Brightness'],
  ['vDrums', 'timbre', 'n', 0.8, 0, 1, 'Drum level'],
  ['vBass', 'timbre', 'n', 0.8, 0, 1, 'Bass level'],
  ['vComp', 'timbre', 'n', 0.6, 0, 1, 'Comp level'],
  ['vLead', 'timbre', 'n', 0.7, 0, 1, 'Lead level'],
  ['vPad', 'timbre', 'n', 0.45, 0, 1, 'Pad level'],
  ['vPerc', 'timbre', 'n', 0.55, 0, 1, 'Percussion level'],
  // Calibration, not character (hidden from the workshop): how far this engine's rendering of a style was measured to
  // be from what its brightness and level genes ask for, in dB, written by tools/mixset.py into js/mixes.js. They are
  // genes so that they blend with the timbre pins: a blend is corrected by its own mix of styles.
  ['kTilt', 'timbre', 'n', 0, -8, 8, 'Tilt trim (dB)', 1],
  ['kDrums', 'timbre', 'n', 0, -8, 8, 'Drum trim (dB)', 1],
  ['kPerc', 'timbre', 'n', 0, -8, 8, 'Percussion trim (dB)', 1],
  ['kBass', 'timbre', 'n', 0, -8, 8, 'Bass trim (dB)', 1],
  ['kComp', 'timbre', 'n', 0, -8, 8, 'Comp trim (dB)', 1],
  ['kLead', 'timbre', 'n', 0, -8, 8, 'Lead trim (dB)', 1],
  ['kPad', 'timbre', 'n', 0, -8, 8, 'Pad trim (dB)', 1],

  // ---- form
  ['fArch', 'form', 'cat', { song: 1 }, 0, 0, 'Layout (song, track, jam, 32-bar, dance tune, through-composed, suite)'],
  ['fPhrase', 'form', 'log', 8, 4, 16, 'Section length (bars)'],
  ['fMinutes', 'form', 'n', 2.2, 1, 4, 'Length (minutes)'],
  ['fThemes', 'form', 'n', 2, 1, 3, 'Number of themes'],
  ['fBreak', 'form', 'n', 0.3, 0, 1, 'Breakdowns'],
  ['fChain', 'form', 'n', 1, 0, 1, 'Club layout: a break before every drop, or only the first'],
  ['fRiddim', 'form', 'n', 0, 0, 1, 'Breakdowns strip to drums and bass'],
  ['fContrast', 'form', 'n', 0.5, 0, 1, 'Loud/quiet contrast between sections'],
  ['fLayer', 'form', 'n', 0.3, 0, 1, 'Parts enter one at a time'],
  ['fKick', 'form', 'n', 0, 0, 1, 'Kick-off: the lead instrument opens the song'],
  ['fSet', 'form', 'n', 1, 1, 4, 'Dance tunes in a set, one after another'],
  ['fBare', 'form', 'n', 0, 0, 1, 'A strain form with no intro and no tag'],
  ['fPeak', 'form', 'n', 0, 0, 1, 'The climax comes last'],
  ['fInter', 'form', 'n', 1, 0, 1, 'Refrain layout: interludes between refrain and verse'],
  ['fFade', 'form', 'n', 0.2, 0, 1, 'Fades out rather than ending'],
];

export const GENES = G.map(([id, group, kind, def, min, max, label, hidden]) => ({ id, group, kind, def, min, max, label, hidden: !!hidden }));
export const GENE = Object.fromEntries(GENES.map((g) => [g.id, g]));
export const BY_GROUP = Object.fromEntries(GROUPS.map(([g]) => [g, GENES.filter((x) => x.group === g)]));

export function defaults() {
  const o = {};
  for (const g of GENES) o[g.id] = g.kind === 'cat' ? { ...g.def } : g.kind === 'pc' ? g.def.slice() : g.def;
  return o;
}

// ---- scales as pitch-class profiles (weights relative to the tonic)
const sc = (pcs, extra = {}) => { const a = new Array(12).fill(0); for (const p of pcs) a[p] = 1; for (const k in extra) a[k] = extra[k]; return a; };
export const SCALES = {
  // ragas and modes named by the South Asian and Balkan research
  lalit: sc([0, 1, 4, 5, 8, 11], { 6: 0.45 }),
  ahirbhairav: sc([0, 1, 4, 5, 7, 9, 10]),
  purvi: sc([0, 1, 4, 6, 7, 8, 11]),
  madhuvanti: sc([0, 2, 3, 6, 7, 9, 11]),
  yukjabaegi: sc([0, 2, 3, 5, 7]),            // the south-western Korean folk mode
  chandrakauns: sc([0, 3, 5, 8, 11]),
  nikriz: sc([0, 2, 3, 6, 7, 9, 10]),          // dorian with a raised fourth
  major: sc([0, 2, 4, 5, 7, 9, 11]),
  minor: sc([0, 2, 3, 5, 7, 8, 10]),
  dorian: sc([0, 2, 3, 5, 7, 9, 10]),
  mixo: sc([0, 2, 4, 5, 7, 9, 10]),
  phrygian: sc([0, 1, 3, 5, 7, 8, 10]),
  lydian: sc([0, 2, 4, 6, 7, 9, 11]),
  harmonic: sc([0, 2, 3, 5, 7, 8, 11]),
  hijaz: sc([0, 1, 4, 5, 7, 8, 10]),           // phrygian dominant
  majpent: sc([0, 2, 4, 7, 9], { 5: 0.3, 11: 0.3 }),
  minpent: sc([0, 3, 5, 7, 10], { 2: 0.3, 8: 0.25 }),
  blues: sc([0, 3, 5, 7, 10], { 6: 0.45, 4: 0.45, 2: 0.3, 9: 0.3 }),
  bluesmaj: sc([0, 2, 4, 5, 7, 9, 10], { 3: 0.45, 6: 0.3 }),
  bebop: sc([0, 2, 4, 5, 7, 9, 11], { 10: 0.45, 3: 0.3, 8: 0.25, 1: 0.2, 6: 0.25 }),
  melodic: sc([0, 2, 3, 5, 7, 9, 11]),
  wholetone: sc([0, 2, 4, 6, 8, 10]),
  pelog: sc([0, 1, 3, 7, 8]),                  // a five-note stand-in for a gamelan pelog subset
  insen: sc([0, 1, 5, 7, 10]),
  tizita: sc([0, 2, 3, 7, 8]),                 // Ethiopian tizita minor
  doubleharm: sc([0, 1, 4, 5, 7, 8, 11]),
  locrian: sc([0, 1, 3, 5, 6, 8, 10]),
  // East Asian pentatonic modes (the Chinese five: gong shang jue zhi yu) and Japanese and Korean scales
  shang: sc([0, 2, 5, 7, 10]),
  jue: sc([0, 3, 5, 8, 10]),
  zhi: sc([0, 2, 5, 7, 9]),
  hirajoshi: sc([0, 2, 3, 7, 8]),
  kumoi: sc([0, 2, 3, 7, 9]),
  miyakobushi: sc([0, 1, 5, 7, 8]),
  ryukyu: sc([0, 4, 5, 7, 11]),
  gyemyeon: sc([0, 3, 5, 7, 10], { 2: 0.2 }),
  // South Asian ragas and melakartas not already above (yaman = lydian, kafi = dorian, bhairavi = phrygian, bhairav = doubleharm)
  todi: sc([0, 1, 3, 6, 7, 8, 11]),
  marwa: sc([0, 1, 4, 6, 7, 9, 11]),
  hindolam: sc([0, 3, 5, 8, 10]),
  charukesi: sc([0, 2, 4, 5, 7, 8, 10]),
  // Southeast and West Asian frames (their tunings are in theory.js)
  slendro: sc([0, 2, 5, 7, 9]),
  pelog7: sc([0, 1, 3, 7, 8], { 5: 0.35, 10: 0.35 }),
  thai: sc([0, 2, 4, 7, 9], { 5: 0.35, 11: 0.35 }),
  oan: sc([0, 4, 5, 7, 9], { 3: 0.3, 6: 0.3 }),
  pelogbarang: sc([0, 2, 5, 7, 11]),          // the barang set from tone 6 and the nem set from tone 2, on the pelog tuning
  pelognem: sc([0, 1, 5, 7, 11]),
  shur: sc([0, 1, 3, 5, 7, 8, 10]),
  chromatic: sc([0, 2, 3, 5, 7, 8, 10], { 1: 0.4, 4: 0.4, 6: 0.4, 9: 0.4, 11: 0.4 }),
};

// 'pluck:ebass' | 'a:x*2|b:y' -> {name: weight}
export function catOf(v) {
  if (v && typeof v === 'object') return v;
  const o = {};
  for (const part of String(v).split('|')) { const [name, w] = part.split('*'); o[name.trim()] = w ? +w : 1; }
  return o;
}
