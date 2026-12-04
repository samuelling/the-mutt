# The Mutt

A pin matrix for breeding genres. Rows are musical styles, columns are the layers of a song, and each pin feeds one style's rules into one layer. One 32-bit seed then writes the whole song in the browser. Same idea as Demoseed and Orders of Magnitude: nothing is stored, everything is computed.

Live at https://linglab.org/the-mutt/. To run it locally, serve the folder (`node tools/serve.mjs`, then http://localhost:8787/).

## What is procedural here

- **A style is a genome**, not a pattern library: about 150 rule settings ("kick on every beat", "roots fall by fifths", "lead stays pentatonic") in eight groups: feel, drums, bass, harmony, comp, melody, timbre, form. `js/genes.js` lists every gene; `js/genres.js` holds the 185 styles, each written as its differences from one of 19 families.
- **One composer reads any genome** (`js/compose.js` and the modules beside it): form grammar, chord progressions grown from the scale by root-motion preferences, per-step hit odds for drums, bass and comping, motif-based lead lines.
- **The matrix blends genomes column by column** (`js/blend.js`). Pins in a column share a fixed total. Numbers are averaged (tempo on a log scale that treats 87 and 174 as neighbours), choices such as instrument or meter are drawn by weight, and the scale is blended as a 12-number pitch-class profile.
- **Named random numbers.** No decision draws from a running generator; each asks for a number by name (seed + theme + position). A hit sounds when its fixed number is under the odds its genome gives it, so moving a pin switches hits on and off one at a time and the song is a continuous function of the matrix.
- **Modulation** moves pins over the song (ramp, wave, random steps, a knob), so every bar has its own matrix. Splice mode hands each layer of each section to a single parent instead of averaging.

The only stored musical facts are some timelines (son and rumba clave, tresillo, the 6/8 bell, Korean jangdan, teentaal and so on, a few to a dozen numbers each), the meters, and four tunings that are not twelve equal steps (slendro, pelog, Thai seven-equal, Persian shur, as cents per pitch class).

### Instruments by style

Staying in key: chords grow from the scale, and their sevenths and ninths are added only when the scale holds them. A borrowed chord (a flat VII in a major key, say) or a secondary dominant brings tones the scale lacks; the lead then takes the chord's tone where its scale note would rub a semitone against it, and a held note that would rub against the next chord stops where that chord begins. What stays outside the scale on purpose is the blues and jazz vocabulary: dominant sevenths, blue notes and chromatic approach notes.

Live-band styles use recorded instruments: a Jazz Bass (fingers, muted) and an upright for the bass, a Steinway for piano styles, and kits matched to the style (a big rock room, a tight funk and soul kit, brushes, an 80s gated room, and the same drums through early PCM drum machines for new wave, R&B and boom-bap). Every kit is mixed the way an engineer would set it, by measurement (`tools/drumvet.cjs`, `tools/drumvet.py`): each voice is weighed as the ear hears it against the snare and put in its place, the closed hi-hat 12 dB under, the ride 11, the crash 5, the kick level with the snare. Before this the recorded kits played every microphone at its recorded level, which left the hi-hats 12 to 19 dB too loud and the rock snare 9 dB too quiet; and their bass drums, tuned near 29 Hz, were under what most speakers can play, so they are raised to about 50 Hz. Each style then gets the same drums tuned, damped and equalised for it on a small mixing desk in the sampler: a high, ringing snare and a deep soft kick for reggae, a clicking kick and a bright snare for metal, a dead fat snare for disco and soul, a small singing bass drum for jazz, and so on (rock, metal, punk, arena, garage, indie, funk, soul, motown, reggae, disco, latin, afro, breaks, fusion, country, pop, jazz). Most of those styles also get their own snare drum, swapped in for the kit's (six drums from a 10-inch ash to a 14 x 8 aluminium, a muted maple and one with a tambourine on the head), matched in loudness to the snare it replaces: a piccolo for reggae, afro, breaks and fusion, the muted one for soul and disco, the tambourine one for Motown, the deep one for metal and arena rock. Marches get a drum line (a corps snare, tenors, a marching bass drum and clash cymbals, or the older rope-tension field drums), and the pipe band gets that line cranked high and dry. Hand percussion is recorded too: congas, bongos, darbuka, frame drums, cajon, djembe, clave, cowbell, agogo, guiro, cabasa, shakers, tambourine, claps and triangle, each with soft-to-loud layers and alternating takes, balanced against a kit's snare. Latin, African, flamenco, Celtic and Middle Eastern styles play them (the darbuka for maqsum, aksak, Persian, muqam and Balkan styles; palmas on the bulerias; a scraped board and a triangle for zydeco). Hi-hat strokes lean on the beat and vary from one to the next, as a hand does. Electronic styles use the machines of their scenes. The 808 drives electro, trap, drill, crunk, footwork, dubstep and Miami-descended styles; the 909 house, techno, trance, garage and eurodance, with a 707-style kit beside it in Chicago, deep and acid house and italo; the 606 minimal techno and IDM; the CR-78 early new wave and synth-pop. Sampling machines are real drums through the early converters: Linn for 80s pop, new wave, city pop, italo and zouk; DMX for electro, dancehall, EBM and synth-pop; SP-1200 and MPC for boom-bap, new jack swing, lo-fi, neo-soul and trip-hop. The 303 (Acid) plays the bass and the lead of acid house, and turns up in Chicago house, hard techno, trance, psytrance, tech house and big beat. Those voicings are in Boxes (808, 909, 606 and CR-78 as circuits), and the analog and virtual-analog polys in VA Poly (brass, strings, stabs, string machine, supersaw, trance pluck, hoover). The Acoustic guitar strums in folk, country, bossa, reggae, soul and indie styles. Electric guitars are real ones recorded straight from the pickups (a bright solid-body, its muted notes, and a hollow-body with flatwound strings), played through an amplifier built in `instruments/guitar.js`: a compressor for the clean styles, one or two clipping stages run at four times the sample rate so the distortion does not alias into fizz, a tone stack, and a speaker cabinet, with tremolo, chorus, slap echo and spring reverb where a style calls for them. Each style gets the sound it is played on: clean, chorus, funk, twang, surf, jazz, edge-of-breakup, crunch, high gain, metal, singing lead and fuzz. Rock and metal bass is the recorded Jazz Bass through a driven bass amp. Sung lines use Voice (`instruments/voice.js`): the pulse of the vocal folds through five formants, each note opening from a consonant into a vowel, scooping to pitch and taking on vibrato, with solo singers, a crooner, soul, chant, and oohs, aahs and choir for chords. Horn lines use Horns, additive brass built on Risset's finding that a trumpet's upper partials grow faster than its fundamental as it gets louder (trumpet, cornet, flugelhorn, trombone, French horn, tuba, harmon and cup mutes, sections); sax solos use recorded alto, tenor and baritone saxes, blues and country a recorded harmonica, and baroque and waltz an oboe and bassoon on the reed model. Bowed sections (several players a note, each a little out of tune and time) carry the orchestral styles; a fiddle and your BanJo the bluegrass and old-time; accordion, bandoneon and concertina the tango, zydeco, norteño, polka and musette; an 808 bass that slides the trap and drill; a clavinet the funk; steel pans, pedal and lap steel, mandolin, ukulele, tres, kora, mbira, talking drum and timbales the styles that use them.

### Traditional Asian styles

East Asian, South Asian, Southeast Asian and Central/West Asian families (33 styles) needed rules the Western-default genome had no word for, now genes like any other, so they blend with everything:

- **Heterophony** (`cHet`, `cHetDens`): the comping instrument plays the tune too, as its plain core (one note a beat, as the saron plays the balungan) or as a busy elaboration circling each note (bonang, gangsa, pipa, veena).
- **Colotomy** (`pColo`, `bColo`, `cycle`): gongs mark a long cycle instead of a backbeat; the big gong closes the cycle, smaller ones cut it in halves and quarters (gamelan, gagaku's taiko and shoko, the Korean jing, the Chinese big gong).
- **Free time** (`rubato`): the whole band follows one slowly breathing clock. A drum kit in the blend fades it out, since a kit keeps strict time.
- **Clusters** (`cCluster`): the sho's and khaen's tone clusters instead of stacked thirds.
- **Tuning** (`tuning`): instruments that take fractional notes (Bronze, Silk & Bamboo, Pluck) play slendro, pelog, Thai or Persian intervals; keyboards stay equal-tempered. A blend takes such a tuning only when the styles that use it hold at least 60% of the Harmony column, so a minority share never pulls the band off twelve equal steps.

The Javanese gamelan is recorded: saron, gender and slenthem, bonang, gambang, kenong and the hanging gongs of the gamelan at Casa da Música, Porto, one recording of every bar, pot and gong in both of its tunings. The two tunings are pooled as one supply of bronze: each recording sits at its measured pitch and is retuned to the note the song asks for, so the bars follow the song's tuning (and any blend's). A bar has one recording, so a soft stroke is made from it as a mallet would make it, quieter and without the clang. The gamelan, slendro and pelog styles use them, with the synthesized Bronze still in the draw; the Balinese kebyar keeps Bronze for its paired, beating metallophones, which the Javanese recordings do not have. Other new instruments for these families are synthesized: **Bronze** (modal gamelan metallophones, pot and hanging gongs, ranat, singing bowl, with paired-tuning shimmer), **Silk & Bamboo** (bowed fiddles, double reeds, bamboo flutes and free reeds whose notes scoop, glide and waver as the players' do), **Skins** (taiko, gagaku percussion, samulnori, Peking-opera luogu, kendang and ching, mridangam and ghatam, Tibetan drums and cymbals), and Pluck presets for koto, shamisen, pipa, yangqin, guqin, gayageum, veena, tanpura, santur, rawap and dombra. The đàn tranh is the one recorded instrument among them (three dynamics per string, retuned file by file to within a few cents, with the left hand's vibrato on a ringing note).

## Layout

| Path | What |
| --- | --- |
| `js/genes.js`, `js/genres.js` | the genome and the 185 styles |
| `js/bands.js` | the band for every style: which instruments play each of its six parts, one row per style |
| `js/blend.js` | matrix, modulation, blending, share links |
| `js/form.js`, `harmony.js`, `rhythm.js`, `lines.js`, `compose.js` | the composer |
| `js/audio.js`, `js/levels.js` | instrument host, mixer, player, offline render, loudness trims |
| `js/midi.js` | MIDI export |
| `js/ui.js`, `css/style.css`, `index.html` | the interface: guided flow, workshop, audition |
| `instruments/` | MEGAjam's instrument library, Acoustic, and the instruments written here: Pluck, Bronze, Silk & Bamboo, Skins, Horns (additive brass), Boxes (analog drum machines), VA Poly (analog and virtual-analog polysynth), Voice (formant singer), Sampler (recorded basses, piano, saxes, harmonica, guitars and kits, CC0) and Electric guitar (those guitars through a modelled amp) (see CREDITS.md) |
| `instruments/samples/`, `tools/build_samples.py` | the recorded sets and the script that builds them from CC0 libraries; it also measures how far each bass, bari sax, kalimba, mbira and balafon file sits off its note and stores the cents, which the sampler takes out at playback (`python3 tools/build_samples.py retune`) |
| `tools/vet.cjs`, `tools/vet.py` | vetting: render every instrument setting the styles use on a test phrase and measure it (broken samples, late attacks, tuning, uneven loudness, touch response, fizz, clicks, notes that never stop) |
| `tools/drumvet.cjs`, `tools/drumvet.py` | the drum mix check: every voice of every kit played alone and measured against a mix target |
| `tools/`, `tests/` | measurement and tests |

## Tests

```
node tests/all.mjs                 # composes every style and 300 random blends, checks the songs
node tests/show.mjs bossa+dnb      # prints a song as text: form, chords, drum grid, notes
node tools/serve.mjs &             # then, with Playwright available:
NODE_PATH=$(npm root -g) node tests/audio.cjs roots salsa bossa+dnb   # offline-renders and checks the audio
NODE_PATH=$(npm root -g) node tests/ui.cjs                           # drives the page
NODE_PATH=$(npm root -g) node tools/calibrate.cjs                    # re-measures instrument loudness -> js/levels.js
```

## How good are the rules?

`tools/fit_drums.mjs` compares rule-generated kick, snare and hat odds with the same odds measured from human drummers (Groove MIDI Dataset, reduced by `tools/gmd_extract.py`; only per-style summary statistics are kept, in `tools/data/gmd.js`, and the app plays none of it). First pass: mean correlation 0.54 over 31 styles. Backbeat styles match well (rock 0.87, Motown 0.94, reggaeton 0.93, boom-bap 0.86). Styles whose rhythm lives in the percussion section, or that the dataset notates at double or half our tempo, score poorly, and part of that is the measurement, not the rules. Nothing has been refitted yet; `--fit` searches for better settings.

Everything else in the genomes comes from each genre's own teachable conventions and general knowledge, and has not been checked against recordings. The Audition view exists for flagging the ones that sound wrong.

## Vetting the instruments

`node tools/vet.cjs && python3 -I tools/vet.py` renders all 280 instrument settings the styles use and measures each. The first run found, and this version fixes: every Pluck preset going sharp with pitch (20 cents at the top of a lead line: the string's delay line was half a sample short); the clarinet and reed up to 90 cents sharp and slow to speak; the flute sounding its second, fifth or eighth harmonic in place of the note; the breathy flute giving noise with no pitch; the gruff reed falling silent on loud notes; Balinese and Javanese metallophones sharp by half their shimmer; pad and reese-bass detunes wide enough to sound out of tune; the speech-synthesis voice entering an eighth of a second late; and standing offsets on the electric pianos and pulse waves. What a measurement cannot say is whether an instrument sounds good; the Audition view is for that.

## Known limits
- The electric guitars are single notes from a sample set, so there are no slides, bends, hammer-ons or string noise between notes, and the muted set has one dynamic.

- One meter and one tempo per song (the dominant style in the Feel column picks them). No polymeter yet.
- Audio runs at 48 kHz on purpose: Tapestry's flute and vibes voices render silence (NaN) at 44.1 kHz.
- The Acoustic guitar's strumming hand runs on a live clock, so WAV export substitutes the plucked-string model for it.
- Non-Western styles are sketches "inspired by": a parameter card cannot hold a raga, a jangdan or a gamelan tradition. Sung leads are a synthesized voice singing vowels, not words.
