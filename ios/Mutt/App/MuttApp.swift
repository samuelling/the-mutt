import SwiftUI
import AVFoundation

/// The Mutt: a pin matrix that breeds 185 musical styles, and a radio that never ends.
/// The composer, the instruments and the interface are the site itself, copied into the app when it is built and run
/// entirely on the device. This shell adds what a browser can't: the radio plays on with the screen locked, sound with
/// the silent switch on, songs handed to other apps as WAV or MIDI, haptics, and everything offline.
@main
struct MuttApp: App {
    init() {
        // Playback, so it sounds with the silent switch on and in the background. Not made active here: opening the app
        // should not stop someone's podcast; pressing Play does.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
    }
    var body: some Scene {
        WindowGroup {
            ZStack {
                Color("Panel").ignoresSafeArea()
                MuttView().ignoresSafeArea(.container, edges: [.bottom, .horizontal])
            }
        }
    }
}
