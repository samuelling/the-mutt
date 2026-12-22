# Are the 16-bit voices as bright as the real instruments?

December 2026. Thirteen of the 23 East and South Asian styles, and seven of the last ten researched, sat more than 2 dB off their brightness target, some by 10 to 15 dB, while the tilt trim is held to 2 or 3 dB. This is what was wrong and what was done. All of it is measured; none of it was judged by ear.

## How it was measured

Brightness here is the level above 3.5 kHz against the level from 150 Hz to 1.5 kHz, in dB. `tools/voicevet.cjs` renders each of the 256 instrument and part pairs the styles ask for, through the 16-bit sampler, at the pitches and lengths the styles play. `tools/voicevet.py` compares 172 of them with recordings of the instrument at the same pitches, from two General MIDI sound sets (FluidR3 and MusyngKite, `tools/brightref.json`), spot-checked against the public-domain VSCO 2 orchestral recordings. Only the measurements are kept; no sound from any of these is in the bank.

Three limits. Real instruments vary by about 10 dB between soft and loud playing (VSCO shows this directly), so an error under about 6 dB means little. The two sets are themselves produced sounds, and where they disagree the correction stops at the near side. Instruments neither set has were compared with a relative: a nylon guitar for the oud, dombra and kora, a shawm for the suona and piri. Those corrections were held back further.

## What was wrong

1. **Plucked strings were much too bright.** Guitars, banjo and koto by 9 to 12 dB; oud, kora, dombra, clavinet and harp by 12 to 26. The string models the bank is recorded from have this fault themselves, so the studio sound has it too (not changed here).
2. **Male voices, organs and steel pan were too dull**, by 11 to 27 dB. Their source models have almost nothing up there, so a treble shelf had nothing to lift.
3. **Different instruments shared a sample.** A dombra was a banjo, a santur and a kora were a koto, an electric jazz guitar was the bright clean one, a bronze gong row was a wooden marimba, a dan bau was a violin.
4. **The target was wrong for some families.** A style was compared with the median of its family. That works for house or metal, which share a band. It does not for a region: a shakuhachi that matched recordings within 2 dB was asked for 15 dB more treble because taiko and gongs are in its family.

## What was done

- **Tone.** Sixteen samples carry a new or changed shelf in `tools/spc_palette.json`, set by rebuilding and re-measuring until the voice lay inside the range the recordings cover.
- **Exciter.** Soft organ, male voice, choir ooh and steel pan get upper harmonics made from the note itself (`excite` in `tools/build_spc.py`). The soft organ is recorded from a livelier preset.
- **Ten new samples**, 46 KB together: jazz guitar, shamisen, dombra, hammered dulcimer, kora, dan tranh, dan bau, bassoon, gong kettles, kulintang.
- **Targets.** In the ambient, modal, East, South and Southeast Asian and Central Asian families there is no tilt trim any more: the instruments set the brightness and the style's class leans it. The other families' medians were retaken on the new bank (`--retilt`).
- Loudness trims and all 185 mixes were measured and solved again.

## Result

| | before | after |
|---|---|---|
| typical error of a voice against recordings | 5.2 dB | 3.3 dB |
| voices more than 6 dB off, of 172 | 75 | 41 |
| styles more than 2 dB off their brightness target | 51 of 185 | 17 of 131 |
| parts more than 3 dB off their level | 0 of 824 | 0 of 824 |

The second and third rows are not alike. The voices moved toward an outside reference. The styles' row also shrank because 54 styles no longer have a target, which is a better rule, not a better sound. The styles whose sound moved most: kazakh -10 dB, pelog -8 dB, kora -7 dB, bulerias -7 dB, kulintang -6 dB, muqam -6 dB, bluegrass -5 dB. Persian and honkyoku hardly moved: they had been called 10 to 15 dB too dull by the old rule.

## Still off

Male voice and steel pan are about 10 dB under the recordings, choir ooh 13, and more exciter would be distortion. The harp is 12 over: its model is bright all the way down. The gang shout is 13 over, which may be right for shouting. Voices far below their sampled pitch (a kalimba, a voice or a kora used as a bass) stay dull or bright with their formants, a limit of one sample per instrument. Drums and percussion were not part of this; `tools/drumvet` covers the Western kits.
