# The Studio band

The Sound switch has two bands. The 16-bit one plays everything through a small sampler. The Studio one began as synthesis
models of real instruments, and that is what made it sound cheesy, and at times out of tune. Now it plays recordings wherever
a free one exists, and keeps synthesizers for the parts that are synthesizers in the style itself.

`js/recorded.js` is the table: which recording stands for which instrument a style asks for, and how it is played.
`instruments/sampler.js` plays them. `?sound=studio&models` still gives the old models.

Of the 237 settings the styles ask for in the bass, comp, lead and pad, 93 now have a recording of that instrument, 39 a
recording of a relative (below), and 105 stay as they were: synthesizers, organs and electric basses and guitars, saxophones
and gamelan that were recordings already.

## What was wrong, as measured

None of this was judged by ear. Every figure comes from rendering the parts and measuring them.

- **Tuning.** Each part was played on the notes it plays in its styles, and the pitch tracked against the note asked for. The
  modelled fiddles, reeds and flutes were up to about 50 cents off on held notes, the tape choir about 18. The recorded piano was
  10 to 18 cents sharp in its middle octaves; its map now says so and the sampler corrects for it. With the recordings, nearly
  every melodic part sits within about 10 cents (median over its notes), the solo voices within 4.
- **A drone that was never in tune.** The drone under twelve styles, in both bands, was an FM sound whose partials stood at
  0.75 and 5.75 times the note. It is harmonic now, and the traditional styles have the drone they really use: a tanpura, bagpipe
  drones, or low strings.
- **Brightness.** Level above 3.5 kHz against the level from 150 Hz to 1.5 kHz, compared with recordings of the instrument. The
  typical error fell from 7.3 to 4.2 dB, and the parts more than 10 dB off from 71 to 22 of about 172.

## How the recordings are played

- **Cut and tuned** by `tools/build_band.py` and `tools/bandlib.py`. Every note's pitch is measured and its error stored in cents.
  Notes that drift (the shakuhachi, the singers) are straightened with a resampling that follows the drift. Sustained notes get a loop
  whose joint is cross-faded and checked by `tools/loopvet.py`.
- **On the beat.** A bow or a breath takes time to speak. The time from the start of the file to where the note is heard is stored, and
  the note is started that much early.
- **Tied notes.** On bowed and blown solo parts, a note that touches the last one has no attack of its own, and slides in where the player would.
- **Short notes** use short bow strokes where there are some.
- **Soft notes** go through a low-pass where there is only one dynamic, since a soft note is a darker one.

## The mix

Every style's mix was measured and solved again on these instruments (`js/mixes_studio.js`). Checked on 24 styles in a fresh
measurement: parts sit within 0.4 dB of where they should for nine in ten, and brightness is a median 1 dB off its target. Two of
the 24 stay clearly duller than aimed for, New Orleans jazz (8 dB) and lo-fi (6 dB), since a style's brightness trim is capped at 3 dB.

## Relatives

No recording under a licence we can use turned up for these, so a neighbour plays them, shaped a little towards the original.

| asked for | played by |
| --- | --- |
| dizi, shinobue, ryuteki, daegeum | concert flute without vibrato |
| bansuri; tin whistle | tenor recorder; soprano recorder |
| ney | shakuhachi |
| suona, pinai, piri, hichiriki | shehnai |
| jinghu, haegeum, kamancheh | erhu |
| sarangi, rebab, morin khuur | cello |
| koto, gayageum, dan bau | dan tranh |
| guqin | guzheng |
| pipa, oud, dombra | nylon-string guitar |
| rawap; veena; kora | shamisen; sitar; harp |
| tres, dobro | steel-string guitar |
| pedal steel, lap steel | electric guitar, sliding into the note |
| sho, khaen | harmonica |
| harmonium, bandoneon | accordion |
| uilleann pipes; cornet; dungchen | highland pipes; trumpet; tuba |
| ranat | gambang |
| taiko and festival drums | an orchestral bass drum and toms |

## Still off

- Crowd shouts have no clear pitch, and the lowest notes of the flute standing in for the daegeum are off. Gongs and metal
  bars cannot be judged by a measure that assumes harmonic partials.
- The Acoustic guitar and BanJo, the project owner's own instruments, still play live as they were. Only a WAV export uses the recordings.
- Most sets have one or two dynamics and few articulations.

Sources and licences are in `CREDITS.md`.
