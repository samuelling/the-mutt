import WebKit

/// Debug builds only. Launched with `-selftest`, the app plays itself in the simulator and prints what it finds as
/// `SELFTEST {json}` lines; `-open '#radio=…'` opens a link; `-play` presses Play (for the store's screenshots).
enum SelfTest {
    #if DEBUG
    private static let args = ProcessInfo.processInfo.arguments
    static var hash: String { args.firstIndex(of: "-open").flatMap { args.indices.contains($0 + 1) ? args[$0 + 1] : nil } ?? "" }

    static func run(in w: WKWebView) {
        if let i = args.firstIndex(of: "-js"), args.indices.contains(i + 1) { w.callAsyncJavaScript(args[i + 1], arguments: [:], in: nil, in: .page) { r in if case .failure(let e) = r { print("SELFTEST js failed \(e)") } } }
        guard args.contains("-selftest") else { return }
        let script = """
        const say = (o) => webkit.messageHandlers.mutt.postMessage({ cmd: 'log', text: 'SELFTEST ' + JSON.stringify(o) });
        window.addEventListener('error', (e) => say({ error: String(e.message) })); window.addEventListener('unhandledrejection', (e) => say({ error: 'rejected ' + String(e.reason) }));
        const wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, ms) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await wait(100); return f(); };
        await until(() => window.__mutt && __mutt.song && !document.querySelector('#dockPlay').disabled, 60000);
        say({ step: 'page', href: location.href, secure: isSecureContext, worklet: typeof AudioWorkletNode, styles: !!window.__mutt });
        const oops = console.error; console.error = (...a) => { say({ error: 'console: ' + a.map((x) => String(x) + ' ' + String(x && x.stack || '').slice(0, 200)).join(' ') }); oops(...a); };
        const pl = __mutt.player, click = (q) => document.querySelector(q).click();
        const level = () => { const r = pl.rig; if (!r) return null; if (!r.tap) { r.tap = pl.ctx.createAnalyser(); r.tap.fftSize = 8192; r.master.connect(r.tap); } const d = new Float32Array(8192); r.tap.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; return +(10 * Math.log10(s / 8192 + 1e-12)).toFixed(1); };
        const listen = async (step, sec) => { if (!pl.ctx || !pl.rig) return say({ error: step + ': no sound at all; the page says: ' + document.querySelector('#dockSub').textContent }); let top = -120; const c0 = pl.ctx.currentTime, w0 = performance.now(); level(); for (let i = 0; i < sec * 5; i++) { await wait(200); top = Math.max(top, level()); }
          say({ step, playing: pl.playing, state: pl.ctx.state, rate: pl.ctx.sampleRate, loudest: top, clock: +((pl.ctx.currentTime - c0) / ((performance.now() - w0) / 1000)).toFixed(3), failed: [...pl.rig.tracks.entries()].filter(([, t]) => t.failed).map(([k]) => k) }); };
        try {
          click('#dockPlay'); await until(() => pl.playing, 60000); await listen('song in 16-bit', 6); click('#dockPlay'); await wait(500);
          click('.sound [data-s="studio"], [data-sound] [data-s="studio"]'); await wait(1500); if (!pl.playing) click('#dockPlay'); await until(() => pl.playing, 90000); await listen('song in studio', 6); click('#dockPlay'); await wait(500);
          click('[data-sound] [data-s="16"]'); await wait(500);
          click('[data-view="radio"]'); click('#dockPlay'); await until(() => pl.playing && pl.chain, 60000); await listen('radio', 6);
        } catch (e) { say({ error: String(e) + ' ' + String(e && e.stack).slice(0, 200) }); }
        say({ step: 'ready for the background' });
        const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 2000)'], { type: 'text/javascript' })));
        w.onmessage = () => pl.ctx && say({ step: 'beat', hidden: document.hidden, state: pl.ctx.state, t: +pl.ctx.currentTime.toFixed(1), wall: Math.round(performance.now() / 100) / 10, level: level(), leg: pl.song.leg && pl.song.leg.i });
        window.__beats = w; return true;
        """
        w.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { r in
            if case .failure(let e) = r { print("SELFTEST {\"error\":\"\(e)\"}") }
            fflush(stdout)
        }
    }
    #else
    static let hash = ""
    static func run(in w: WKWebView) {}
    #endif
}
