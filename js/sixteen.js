// The 16-bit band: which sample of the console sampler (instruments/spc.js) stands for each instrument a style asks
// for. The styles still say who is in the band (js/bands.js: an upright or a Precision bass, a Rhodes or a piano, a
// koto or a sitar); this table says how each is voiced in the one sonic language everything now shares. About 240
// instrument presets fold onto 78 samples, 51 drum kits onto 12.
//
// Each rule: a pattern over 'engine:preset', the sample, and optionally parameters (tune in semitones, decay as a
// multiple of the sample's own ring, or any of the engine's envelope values).

const BASS = [
  [/^sampler:ebass$|^guitar:bass(funk|chorus)$/, 'bass_bright'],                    // the Jazz Bass on both pickups, straight in
  [/^sampler:(pbass|pbassdark|ebassdark)$|^guitar:basstube$/, 'bass_finger'],
  [/^guitar:bassdub$/, 'bass_finger', { decay: 1.4 }],
  [/^sampler:upright$/, 'bass_upright'],
  [/^sampler:pickbass$|^guitar:bass(pick|rock|grind|fuzz)$/, 'bass_pick'],
  [/^sampler:(pbassmute|ebassmute)$/, 'bass_mute'],
  [/^pluck:slap$/, 'bass_slap'],
  [/^tine:bass$/, 'bass_fm'],
  [/^bass808:short$/, 'bass_sub', { decay: 0.6 }], [/^bass808:long$/, 'bass_sub', { decay: 2.5 }], [/^bass808:/, 'bass_sub', { decay: 1.4 }],
  [/^acid:(bass|acid|squelch|dirty)$/, 'bass_acid'],
  [/^wobbler:/, 'bass_reese'],
  [/^(monolith|juniper|vapoly|poly|chip|complexosc):bass$|^acid:|^monolith:brass$/, 'bass_synth'],
  [/^horns:tuba$|^silk:dungchen$/, 'trombone'], [/^silk:bassoon$/, 'bassoon'],
  [/^silk:(basses|morin|celli)$|^ensemble:cellos$/, 'cello'],
  [/^(bronze:(kempul|gong|khong|basspan)|sampler:kempul)$/, 'gong'],
  [/^sampler:timpani$/, 'timpani'],
  [/^complexosc:drone$/, 'drone'],
];
const ANY = [
  // keys
  [/^sampler:(piano|pianosoft)$|^hammerwork:|^tapestry:(worn|lounge)$/, 'piano'],
  [/^tine:(keys|wurly|pad)$/, 'epiano'], [/^juniper:keys$/, 'syn_keys'],
  [/^pluck:clav$/, 'clav'], [/^pluck:harpsi$/, 'harpsi'],
  [/^tonewheel:(rock|gospel)$/, 'organ'], [/^tonewheel:/, 'organ_soft'],
  [/^silk:(accordion|concertina|bandoneon|harmonium|sho|khaen)$/, 'reed'], [/^sampler:harmonica/, 'harmonica'],
  // mallets, bells, metal
  [/^tapestry:vibes$/, 'vibes'], [/^bigmacro:marimba$|^sampler:(balafon|gambang)$|^bronze:ranat$/, 'marimba'],
  [/^tine:bell$|^complexosc:bell$|^sampler:(glock|chimes)$/, 'bell'], [/^sampler:(kalimba|mbira)$/, 'kalimba'],
  [/^(sampler|bronze):(saron|gangsa)$/, 'saron'], [/^(sampler|bronze):bonang$/, 'bonang'], [/^bronze:kulintang$/, 'kulintang'], [/^(sampler|bronze):(gender|kenong|bowl)$/, 'gender'], [/^bronze:pan$/, 'steelpan'],
  [/^(bronze:(kempul|gong|khong|basspan)|sampler:kempul)$/, 'gong'], [/^sampler:timpani$/, 'timpani'],
  // guitars and plucked strings
  [/^pluck:(nylon|ukulele)$|^acoustic:classical$/, 'gtr_nylon'],
  [/^acoustic:|^pluck:(mandolin|dobro|twelve|clean|tres)$/, 'gtr_steel'],
  [/^guitar:(jazz|warm)$/, 'gtr_jazz'],
  [/^guitar:(clean|funk|trem|chorus|twang|surf)$|^pluck:(pedalsteel|lapsteel)$/, 'gtr_clean'],
  [/^guitar:mute$/, 'gtr_mute'], [/^guitar:(crunch|edge|blues)$/, 'gtr_drive'], [/^guitar:(dist|metal|fuzz)$/, 'gtr_dist'], [/^guitar:lead$/, 'gtr_lead'],
  [/^banjo:|^pluck:banjo$/, 'banjo'], [/^pluck:(shamisen|rawap)$/, 'shamisen'], [/^pluck:dombra$/, 'dombra'],
  [/^pluck:(sitar|veena)$/, 'sitar'], [/^pluck:tanpura$/, 'tanpura'],
  [/^pluck:(koto|gayageum|guqin|pipa)$/, 'koto'], [/^pluck:(yangqin|santur)$/, 'dulcimer'], [/^pluck:kora$/, 'kora'], [/^sampler:dantranh$/, 'dantranh'], [/^pluck:oud$/, 'oud'], [/^pluck:harp$/, 'harp'],
  // bowed strings
  [/^(ensemble:(strings|lush|dry)|silk:strings|tapestry:strings|juniper:strings|vapoly:strings)$/, 'strings'], [/^vapoly:solina$/, 'syn_strings'],
  [/^(ensemble|silk):violins$|^silk:(violin|fiddle|erhu|haegeum|jinghu|sarangi|rebab|kamancheh)$/, 'violin'], [/^silk:danbau$/, 'danbau'],
  [/^silk:(basses|morin|celli)$|^ensemble:cellos$/, 'cello'],
  // brass
  [/^horns:(trumpet|trumpetlead|cornet|flugelhorn)$/, 'trumpet'], [/^horns:harmon$/, 'mute'], [/^horns:section$/, 'brass'],
  [/^horns:(trombone|bonesection|frenchhorn|tuba)$|^silk:dungchen$/, 'trombone'], [/^(juniper|vapoly|monolith):brass$/, 'syn_brass'],
  // reeds and flutes
  [/^sampler:(tenorsax|altosax|barisax|saxsection)$/, 'sax'], [/^blown:clarinet$/, 'clarinet'],
  [/^silk:bassoon$/, 'bassoon'], [/^silk:(oboe|shehnai|suona|piri|hichiriki|pinai|bagpipe|uilleann)$/, 'oboe'],
  [/^blown:flute$|^tapestry:flute$|^chip:flute$|^silk:(tinwhistle|bansuri|dizi|shinobue|ryuteki|daegeum|suling)$/, 'flute'],
  [/^blown:breathy$|^silk:(shakuhachi|ney)$/, 'shaku'],
  // voices
  [/^voice:(aahs|choir|gang)$|^tapestry:choir$/, 'voice_aah'], [/^voice:oohs$/, 'voice_ooh'],
  [/^voice:(tenor|baritone|croon|chant)$/, 'voice_m'], [/^voice:/, 'voice_f'],
  // synthesizers
  [/^chip:(lead|pwm|arp)$|^acid:square$/, 'syn_square'], [/^(juniper|monolith|vapoly):lead$|^vapoly:(supersaw|hoover)$/, 'syn_saw'],
  [/^monolith:soft$|^complexosc:bubble$/, 'syn_soft'], [/^(juniper|vapoly|bigmacro):pad$|^bigmacro:swarm$/, 'syn_pad'],
  [/^juniper:pluck$|^vapoly:trancepluck$|^tine:pluck$|^bigmacro:chords$|^monolith:arp$/, 'syn_pluck'], [/^vapoly:stab$/, 'syn_stab'],
  [/^acid:/, 'acid'], [/^complexosc:drone$|^silk:pipedrones$/, 'drone'],
];
const KITS = [
  [/^sampler:(soul)$/, 'kit_dry', { tune: -2 }], [/^sampler:(motown)$/, 'kit_dry', { tune: 2 }], [/^sampler:(reggae)$/, 'kit_dry', { tune: 1 }],
  [/^sampler:(funk|disco|latin|afro|breaks|fusion)$/, 'kit_dry'],
  [/^studio:(dark|fat)$/, 'kit_std', { tune: -1 }], [/^studio:|^sampler:(rock|pop|indie|garage|punk|country)$/, 'kit_std'],
  [/^sampler:(brushes|jazzkit)$/, 'kit_brush'],
  [/^sampler:(linn|dmx|sp|mpc)$/, 'kit_machine'],
  [/^sampler:arena$/, 'kit_power', { tune: -2 }], [/^sampler:(gated|metal)$/, 'kit_power'],
  [/^sampler:pipeband$/, 'kit_march', { tune: 3 }], [/^sampler:(marching|drumline)$/, 'kit_march'],
  [/^boxes:cr78$/, 'kit_e808', { tune: 3 }], [/^boxes:606$/, 'kit_e808', { tune: 2 }], [/^boxes:trap$/, 'kit_e808', { tune: -1 }],
  [/^boxes:(808|electro)$|^machina:(808|breathing|wonky|lofi)$/, 'kit_e808'],
  [/^boxes:707$/, 'kit_e909', { tune: 2 }], [/^boxes:techno$/, 'kit_e909', { tune: -1 }], [/^boxes:|^machina:/, 'kit_e909'],
  [/^skins:(taiko|samul|luogu|carnatic)$/, null],
];
const PERC = { 'sampler:handperc': 'perc_hand', tabla: 'perc_tabla', orchestra: 'perc_orch', junkyard: 'perc_junk' };
const FALLBACK = { bass: 'bass_finger', comp: 'piano', lead: 'syn_saw', pad: 'strings', drums: 'kit_std', perc: 'perc_hand' };

// role and the instrument a style asks for -> { preset, params, exact } of the 16-bit sampler
export function sixteen(role, key) {
  if (role === 'perc') {
    const m = /^skins:(\w+)$/.exec(key), p = PERC[key] || (m ? 'perc_' + m[1] : null);
    return { preset: p || FALLBACK.perc, params: {}, exact: !!p };
  }
  if (role === 'drums') {
    for (const [re, preset, params] of KITS) { const m = re.exec(key); if (m) return { preset: preset || 'kit_' + m[1], params: params || {}, exact: true }; }
    return { preset: FALLBACK.drums, params: {}, exact: false };
  }
  // a tanpura that holds the ground note for a whole section has to hold it: the plucked sample dies away in seconds
  if (key === 'pluck:tanpura' && (role === 'bass' || role === 'pad')) return { preset: 'drone', params: {}, exact: true };
  for (const [re, preset, params] of (role === 'bass' ? [...BASS, ...ANY] : ANY)) if (re.test(key)) return { preset, params: params || {}, exact: true };
  return { preset: FALLBACK[role] || 'piano', params: {}, exact: false };
}
