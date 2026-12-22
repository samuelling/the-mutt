// The Studio band's recordings. The styles name who plays (js/bands.js: a fiddle, a Rhodes, a choir); where a recording of
// that instrument can be had, or of a near relative, this table gives the part to it, played by instruments/sampler.js,
// and the synthesis model it replaced is left for the parts that are synthesizers on the record too. The sets are built
// by tools/build_band.py (and tools/build_samples.py for the older ones); sources and licences are in CREDITS.md.
//
// Each rule: a pattern over 'engine:preset', the set, how it is played, and what a pad does differently.
// near: the recording is of a relative, not of the instrument itself (docs/studio.md lists them).

const WIND = { mono: 1, legato: 1 }, BOW = { mono: 1, legato: 1, slide: 0.05 }, VOX = { mono: 1, legato: 1, slide: 0.06, dyn: 1 };
const PLUCK = { dyn: 1 }, STRUM = { dyn: 1, strum: 9 };
const RULES = [
  // bowed strings
  [/^(ensemble:(strings|lush|dry)|silk:strings)$/, 'strings'], [/^tapestry:strings$/, 'strings', { tone: 3600 }],
  [/^(ensemble|silk):violins$/, 'violins'], [/^ensemble:cellos$|^silk:celli$/, 'celli'], [/^silk:basses$/, 'contrabass', { mono: 1 }],
  [/^silk:(violin|fiddle)$/, 'violin', BOW],
  [/^silk:erhu$/, 'erhu', { ...BOW, slide: 0.07 }], [/^silk:jinghu$/, 'erhu', { ...BOW, near: 1 }], [/^silk:haegeum$/, 'erhu', { ...BOW, slide: 0.08, tone: 7000, near: 1 }],
  [/^silk:kamancheh$/, 'erhu', { ...BOW, tone: 5000, near: 1 }], [/^silk:(sarangi|rebab|morin)$/, 'cello', { ...BOW, slide: 0.08, tone: 5500, near: 1 }],
  // brass
  [/^horns:(trumpet|trumpetlead)$/, 'trumpet', WIND], [/^horns:cornet$/, 'trumpet', { ...WIND, tone: 5000, near: 1 }], [/^horns:flugelhorn$/, 'flugel', WIND], [/^horns:harmon$/, 'harmon', WIND],
  [/^horns:section$/, 'hornsection'], [/^horns:bonesection$/, 'bones'], [/^horns:trombone$/, 'trombone', WIND], [/^horns:frenchhorn$/, 'horn'],
  [/^horns:tuba$/, 'tuba', { mono: 1 }], [/^silk:dungchen$/, 'tuba', { mono: 1, tone: 1400, release: 2, near: 1 }],
  // flutes and reeds
  [/^blown:flute$/, 'flute', WIND], [/^tapestry:flute$/, 'flute', { ...WIND, tone: 4200 }], [/^blown:breathy$/, 'fluteplain', { ...WIND, tone: 5000 }],
  [/^silk:(dizi|shinobue|ryuteki)$/, 'fluteplain', { ...WIND, slide: 0.05, near: 1 }], [/^silk:daegeum$/, 'fluteplain', { ...WIND, slide: 0.08, vib: 22, near: 1 }],
  [/^silk:bansuri$/, 'tenorrecorder', { ...WIND, slide: 0.08, near: 1 }], [/^silk:tinwhistle$/, 'recorder', { ...WIND, near: 1 }],
  [/^silk:shakuhachi$/, 'shakuhachi', { ...WIND, slide: 0.08, dyn: 1 }], [/^silk:ney$/, 'shakuhachi', { ...WIND, slide: 0.08, tone: 5000, dyn: 1, near: 1 }],
  [/^blown:clarinet$/, 'clarinet', WIND], [/^silk:oboe$/, 'oboe', WIND], [/^silk:bassoon$/, 'bassoon', WIND],
  [/^silk:shehnai$/, 'shehnai', { ...WIND, slide: 0.06, tone: 6500 }], [/^silk:(suona|pinai)$/, 'shehnai', { ...WIND, slide: 0.05, near: 1 }], [/^silk:(piri|hichiriki)$/, 'shehnai', { ...WIND, slide: 0.08, tone: 3300, near: 1 }],
  [/^silk:bagpipe$/, 'bagpipe', { mono: 1, legato: 1 }], [/^silk:uilleann$/, 'bagpipe', { mono: 1, legato: 1, tone: 4000, near: 1 }], [/^silk:pipedrones$/, 'drones'],
  [/^silk:(accordion|concertina)$/, 'accordion'], [/^silk:bandoneon$/, 'accordion', { tone: 5000, near: 1 }], [/^silk:harmonium$/, 'accordion', { tone: 3200, release: 2, near: 1 }],
  [/^silk:(sho|khaen)$/, 'harmonica', { release: 2, near: 1 }],
  // voices: one singer for a tune, a choir for chords
  [/^voice:soul$/, 'soulvox', { ...VOX, tone: 7000 }], [/^voice:breathy$/, 'breathyvox', VOX], [/^voice:alto$/, 'altovox', VOX], [/^voice:soprano$/, 'sopranovox', VOX],
  [/^voice:tenor$/, 'tenorvox', VOX], [/^voice:baritone$/, 'baritonevox', VOX], [/^voice:croon$/, 'croonvox', VOX],
  [/^voice:(aahs|choir)$/, 'aahs'], [/^voice:oohs$/, 'oohs'], [/^tapestry:choir$/, 'aahs', { tone: 3600 }], [/^voice:chant$/, 'menoh'], [/^voice:gang$/, 'crowd'],
  // keys
  [/^hammerwork:(grand|bright)$/, 'piano'], [/^hammerwork:mellow$/, 'piano', { tone: 3500 }], [/^hammerwork:upright$/, 'uprightpiano'], [/^hammerwork:felt$/, 'uprightpiano', { tone: 1300 }], [/^hammerwork:honky$/, 'honky'],
  [/^tapestry:worn$/, 'uprightpiano', { tone: 3800 }], [/^tapestry:lounge$/, 'rhodes', { tone: 6000 }],
  [/^tine:(keys|pad)$/, 'rhodes'], [/^tine:wurly$/, 'wurli'], [/^pluck:clav$/, 'clavinet', PLUCK], [/^pluck:harpsi$/, 'harpsichord'],
  // struck
  [/^tapestry:vibes$/, 'vibes'], [/^bigmacro:marimba$/, 'marimba', { tone: 5000 }], [/^bronze:(pan|basspan)$/, 'steelpan'], [/^bronze:ranat$/, 'ggambang', { mallet: 1, release: 2, near: 1 }],
  [/^bronze:(saron|gangsa)$/, 'gsaron', { mallet: 1, release: 2.5 }], [/^bronze:gender$/, 'ggender', { mallet: 1, release: 3 }], [/^bronze:(bonang|kulintang)$/, 'gbonang', { mallet: 1, release: 2.5 }],
  [/^bronze:(kempul|gong|khong)$/, 'ggong', { release: 2.5 }], [/^bronze:bowl$/, 'bowl', { release: 3 }],
  // plucked
  [/^pluck:nylon$|^acoustic:classical$/, 'nylon', PLUCK, { strum: 7 }], [/^pluck:ukulele$/, 'ukulele', STRUM], [/^pluck:mandolin$/, 'mandolin', PLUCK],
  [/^acoustic:/, 'steelguitar', PLUCK, { strum: 9 }], [/^pluck:(clean|twelve)$/, 'steelguitar', STRUM], [/^pluck:tres$/, 'steelguitar', { ...PLUCK, tone: 7000, near: 1 }], [/^pluck:dobro$/, 'steelguitar', { ...PLUCK, vib: 10, scoop: 60, near: 1 }],
  [/^pluck:(pedalsteel|lapsteel)$/, 'eguitar', { tone: 9000, vib: 14, scoop: 90, speak: 0.02, release: 3, near: 1 }], [/^pluck:slap$/, 'slapbass', { mono: 1, ...PLUCK }],
  [/^banjo:|^pluck:banjo$/, 'banjo', PLUCK], [/^pluck:harp$/, 'harp', { tone: 7000 }], [/^pluck:kora$/, 'harp', { tone: 6000, release: 0.6, near: 1 }],
  [/^pluck:(koto|gayageum)$/, 'dantranh', { vib: 12, release: 2, near: 1 }], [/^silk:danbau$/, 'dantranh', { vib: 26, slide: 0.12, legato: 1, mono: 1, scoop: 60, release: 2, near: 1 }], [/^pluck:guqin$/, 'guzheng', { ...PLUCK, tone: 2600, vib: 8, near: 1 }],
  [/^pluck:pipa$/, 'nylon', { ...PLUCK, release: 0.6, near: 1 }], [/^pluck:oud$/, 'nylon', { ...PLUCK, tone: 3000, release: 0.6, near: 1 }], [/^pluck:dombra$/, 'nylon', { ...PLUCK, tone: 4500, release: 0.5, near: 1 }],
  [/^pluck:shamisen$/, 'shamisen', PLUCK], [/^pluck:rawap$/, 'shamisen', { ...PLUCK, tone: 5000, near: 1 }],
  [/^pluck:tanpura$/, 'tanpura'], [/^pluck:sitar$/, 'sitar', PLUCK], [/^pluck:veena$/, 'sitar', { ...PLUCK, tone: 3800, near: 1 }], [/^pluck:(santur|yangqin)$/, 'dulcimer', PLUCK],
];

// the original synthesis models, for comparing (and for tools/spc_render.cjs, which made the 16-bit bank from them)
const MODELS = typeof location !== 'undefined' && new URLSearchParams(location.search).has('models');

// role and the instrument a style asks for -> { set, params, near } or null when a model plays it.
// ownHands: Acoustic and BanJo, Sam's own instruments, strum and roll on a live clock and are left to do so.
export function recorded(role, key, ownHands = false) {
  if (MODELS || ownHands) return null;
  if (role === 'drums' || role === 'perc') return key === 'skins:taiko' ? { set: 'taiko', params: { set: 'taiko', tone: 18000 }, near: true } : null;
  for (const [re, set, how = {}, comp = {}] of RULES) if (re.test(key)) {
    const { near = 0, ...params } = how;
    // a pad's bows may take their time; anything rhythmic must be heard on the beat. A part that plays chords is not one voice.
    const p = { set, speak: role === 'pad' ? 0.16 : 0.03, tone: 18000, ...params, ...(role === 'comp' ? comp : {}) };
    if (role === 'pad' || role === 'comp') Object.assign(p, { mono: 0, legato: 0, slide: 0, scoop: role === 'comp' ? p.scoop || 0 : 0 });
    return { set, params: p, near: !!near };
  }
  return null;
}
