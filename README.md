# MusicMutt

A pin matrix for breeding genres. Rows are musical styles, columns are the layers of a song, and each pin feeds one style's rules into one layer. One 32-bit seed then writes the whole song in the browser. Same idea as Demoseed and Orders of Magnitude: nothing is stored, everything is computed.

Live at https://linglab.org/musicmutt/. To run it locally, serve the folder (`node tools/serve.mjs`, then http://localhost:8787/).

## What is procedural here

- **A style is a genome**, not a pattern library: about 140 rule settings ("kick on every beat", "roots fall by fifths", "lead stays pentatonic") in eight groups: feel, drums, bass, harmony, comp, melody, timbre, form. `js/genes.js` lists every gene; `js/genres.js` holds the 145 styles, each written as its differences from one of 15 families.
- **One composer reads any genome** (`js/compose.js` and the modules beside it): form grammar, chord progressions grown from the scale by root-motion preferences, per-step hit odds for drums, bass and comping, motif-based lead lines.
- **The matrix blends genomes column by column** (`js/blend.js`). Pins in a column share a fixed total. Numbers are averaged (tempo on a log scale that treats 87 and 174 as neighbours), choices such as instrument or meter are drawn by weight, and the scale is blended as a 12-number pitch-class profile.
- **Named random numbers.** No decision draws from a running generator; each asks for a number by name (seed + theme + position). A hit sounds when its fixed number is under the odds its genome gives it, so moving a pin switches hits on and off one at a time and the song is a continuous function of the matrix.
- **Modulation** moves pins over the song (ramp, wave, random steps, a knob), so every bar has its own matrix. Splice mode hands each layer of each section to a single parent instead of averaging.

The only stored musical facts are a dozen timelines (son and rumba clave, tresillo, the 6/8 bell and so on, five to nine numbers each) and the meters.

## Layout

| Path | What |
| --- | --- |
| `js/genes.js`, `js/genres.js` | the genome and the 145 styles |
| `js/blend.js` | matrix, modulation, blending, share links |
| `js/form.js`, `harmony.js`, `rhythm.js`, `lines.js`, `compose.js` | the composer |
| `js/audio.js`, `js/levels.js` | instrument host, mixer, player, offline render, loudness trims |
| `js/midi.js` | MIDI export |
| `js/ui.js`, `css/style.css`, `index.html` | the interface: guided flow, workshop, audition |
| `instruments/` | MEGAjam's instrument library, Acoustic, and Pluck (see CREDITS.md) |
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

## Known limits

- One meter and one tempo per song (the dominant style in the Feel column picks them). No polymeter yet.
- Audio runs at 48 kHz on purpose: Tapestry's flute and vibes voices render silence (NaN) at 44.1 kHz.
- The Acoustic guitar's strumming hand runs on a live clock, so WAV export substitutes the plucked-string model for it.
- Non-Western styles are sketches "inspired by": a parameter card cannot hold a raga or a maqam tradition.
