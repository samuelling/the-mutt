# Credits

## Instruments

- **MEGAjam instrument library** (`instruments/*.js`, `bigmacro.wasm`, `pads/`, `studio/`), copied from samuelling/JamJam at commit e1361ed, unchanged except these: the mix of the drum instruments (hi-hat and cymbal levels in Studio and Analog, voice levels in Machina's kits; each marked "The Mutt" in the file), a softer release click in Tonewheel, a narrower detune in Wobbler's reese preset, the tuning and attack of Blown, a tighter Big Macro swarm preset, the vibes overtone in Tapestry, and one fix in Tapestry (a vibes or flute note started between control ticks could turn to NaN; to report upstream): Juniper, Monolith, Machina, Studio, Pads, Poly, Tine, Tonewheel, Chip, Hammerwork, Blown, Complex Osc, Analog, Big Macro, Wobbler, Tapestry, Acid, Ensemble. The SynthLand "lite" instruments among them are new code written for MEGAjam after Matt Crump's SynthLand, as agreed with him; none of SynthLand's own code is here.
- **Big Macro** uses DSP from Plaits by Émilie Gillet / Mutable Instruments (MIT), compiled to WebAssembly.
- **Acoustic** (`instruments/acoustic/`), copied unchanged from samuelling/Acoustic at commit a400863.
- **BanJo** (`instruments/banjo/`), its MEGAjam adapter and engine copied unchanged from samuelling/BanJo at commit 6ad11f7.
- **Pluck**, **Bronze**, **Silk & Bamboo** and **Skins** (`instruments/pluck.js`, `bronze.js`, `silk.js`, `skins.js`) were written for this project: synthesis only, no samples.
- **Boxes** (`instruments/boxes.js`, analog drum machines) and **VA Poly** (`instruments/vapoly.js`, analog and virtual-analog polysynth) were written for this project after the designs of SynthLand's Drums (Analog mode) and VA Poly engines by Matt Crump, as lite versions in new code, with his agreement. No SynthLand code is copied.
- **808 Bass** (`instruments/bass808.js`) was written for this project. Silk & Bamboo also gained string sections, a fiddle, squeezeboxes and pipes; Pluck gained clavinet, mandolin, ukulele, 12-string, tres, cuatro, kora and slide steel; Bronze gained the steel pan; Skins gained West African and timbales kits.
- **Horns** (`instruments/horns.js`, additive brass after Risset's trumpet analysis) was written for this project.
- **Sampler** (`instruments/sampler.js`) plays the recorded sets below. **Electric guitar** (`instruments/guitar.js`, the amplifier) and **Voice** (`instruments/voice.js`, a formant singer) were written for this project.

## Samples (all CC0 / public domain)

- Sampler sets (`instruments/samples/`, built by `tools/build_samples.py`): electric bass from Growlybass, upright bass from Meatbass, and the rock, brushes, funk, gated, linn and sp kits from Big Rusty Drums and Unruly Drums, all by Karoryfer Lecolds (CC0, github.com/sfzinstruments); timpani, tubular bells, glockenspiel, mbira, kalimba and balafon from VCSL (CC0); alto sax from Weresax and baritone sax from Bear Sax, both by Karoryfer Lecolds (CC0); grand piano (Steinway B), tenor sax, harmonica (Hohner Special 20) and hand claps from VCSL, Versilian Studios and contributors (CC0). Electric guitars (`eguitar`, `eguitarmute`) from Black And Green Guitars and the hollow-body (`jazzguitar`) from Emilyguitar, both by Karoryfer Lecolds (CC0, github.com/sfzinstruments), recorded direct; the amplifier they play through is written here. Hand percussion (`handperc`), the rope-tension field snare and clash cymbals (`marching`, `drumline`) and the dan tranh (`dantranh`) from VCSL (CC0); the djembe and the marching bass drum from Swirly Drums and the swap-in snares (`snare_*`) and the corps snare from Frankensnare, both by Karoryfer Lecolds (CC0, github.com/sfzinstruments). The gated, linn and sp kits are those recordings treated here (gated room; 8-bit companded 28 kHz; 12-bit 26 kHz). The kalimba and mbira recordings are tuned the traditional way; they are pulled to equal temperament at playback so they fit the songs.

- Studio kit: Virtuosity Drums by Versilian Studios, CC0 1.0.
- Percussion kits (hand drums, shakers and bells, tabla, orchestral, junkyard, kalimba, mallets): VCSL by Versilian Studios and contributors (CC0), Sample Pi (CC0 sounds from freesound.org), Meadowlark factory library (CC0). See `instruments/pads/CREDITS.md`.

## Data used for measurement only

- Groove MIDI Dataset, Gillick et al. 2019, Google Magenta, CC BY 4.0. Used by `tools/` to check the drum rules against human playing. `tools/data/gmd.js` holds per-style summary statistics derived from it (hit odds, velocity, timing); no performance from it is stored or played by the app.
