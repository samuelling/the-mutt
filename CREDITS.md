# Credits

## Instruments

- **MEGAjam instrument library** (`instruments/*.js`, `bigmacro.wasm`, `pads/`, `studio/`), copied unchanged from samuelling/JamJam at commit e1361ed: Juniper, Monolith, Machina, Studio, Pads, Poly, Tine, Tonewheel, Chip, Hammerwork, Blown, Complex Osc, Analog, Big Macro, Wobbler, Tapestry, Acid, Ensemble. The SynthLand "lite" instruments among them are new code written for MEGAjam after Matt Crump's SynthLand, as agreed with him; none of SynthLand's own code is here.
- **Big Macro** uses DSP from Plaits by Émilie Gillet / Mutable Instruments (MIT), compiled to WebAssembly.
- **Acoustic** (`instruments/acoustic/`), copied unchanged from samuelling/Acoustic at commit a400863.
- **Pluck**, **Bronze**, **Silk & Bamboo** and **Skins** (`instruments/pluck.js`, `bronze.js`, `silk.js`, `skins.js`) were written for this project: synthesis only, no samples.

## Samples (all CC0 / public domain)

- Studio kit: Virtuosity Drums by Versilian Studios, CC0 1.0.
- Percussion kits (hand drums, shakers and bells, tabla, orchestral, junkyard, kalimba, mallets): VCSL by Versilian Studios and contributors (CC0), Sample Pi (CC0 sounds from freesound.org), Meadowlark factory library (CC0). See `instruments/pads/CREDITS.md`.

## Data used for measurement only

- Groove MIDI Dataset, Gillick et al. 2019, Google Magenta, CC BY 4.0. Used by `tools/` to check the drum rules against human playing. `tools/data/gmd.js` holds per-style summary statistics derived from it (hit odds, velocity, timing); no performance from it is stored or played by the app.
