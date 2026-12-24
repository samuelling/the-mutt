# The Mutt for iPhone and iPad

The app is the site, whole, inside a small SwiftUI shell. A build step copies `index.html`, `css`, `js` and `instruments` from the
repository into the app, so there is nothing to keep in step by hand and it runs with no network.

- `Mutt/App/MuttView.swift`: the web view, the `mutt://app/` scheme that serves the bundled files, the share sheet, haptics, and what to do after a phone call or when headphones come out. `js/native.js` is the page's side.
- `Mutt/App/MuttApp.swift`: the audio session (plays with the silent switch on, and in the background).
- `Mutt/App/SelfTest.swift`: debug builds only. `-selftest` plays both bands and the radio and prints what it hears.

Workflows: **iOS app** compiles it and runs the self-test in the simulator, with another app in front for a minute; **TestFlight** archives, signs and uploads (needs the secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`).

`tools/mini.sh` does the same on the Mac mini, through the build runner Gold Infinity uses: `mu-build-sim`, `mu-sim`, `mu-build-phone`, `mu-phone`, `mu-archive`, `mu-upload`.

Bundle id `com.samuelling.themutt`. The store listing is in `AppStore/Listing.md`.
