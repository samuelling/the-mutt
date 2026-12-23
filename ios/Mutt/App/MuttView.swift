import SwiftUI
import WebKit
import AVFoundation
import UniformTypeIdentifiers

struct MuttView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> MuttController { MuttController() }
    func updateUIViewController(_ vc: MuttController, context: Context) {}
}

/// Hosts the bundled site and bridges it to the device (js/native.js is the other side).
final class MuttController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    static let scheme = "mutt"
    private(set) var web: WKWebView!
    private let selection = UISelectionFeedbackGenerator()
    private var file: (name: String, handle: FileHandle, url: URL)?

    override func loadView() {
        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: Self.scheme)
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.allowsInlineMediaPlayback = true
        cfg.userContentController.add(WeakMessageHandler(self), name: "mutt")
        web = WKWebView(frame: .zero, configuration: cfg)
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "Panel")
        web.scrollView.backgroundColor = UIColor(named: "Panel")
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        web.uiDelegate = self
        #if DEBUG
        web.isInspectable = true
        #endif
        view = web
        web.load(URLRequest(url: URL(string: "\(Self.scheme)://app/index.html\(SelfTest.hash)")!))

        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(interrupted), name: AVAudioSession.interruptionNotification, object: nil)
        nc.addObserver(self, selector: #selector(routeChanged), name: AVAudioSession.routeChangeNotification, object: nil)
    }

    func js(_ source: String) {
        DispatchQueue.main.async { self.web.evaluateJavaScript(source, completionHandler: nil) }
    }

    /// After a phone call or an alarm, carry on if the system says we may.
    @objc private func interrupted(_ n: Notification) {
        guard let t = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, AVAudioSession.InterruptionType(rawValue: t) == .ended,
              let o = n.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt, AVAudioSession.InterruptionOptions(rawValue: o).contains(.shouldResume) else { return }
        try? AVAudioSession.sharedInstance().setActive(true)
        js("window.MuttNative && MuttNative.resume()")
    }

    /// Headphones pulled out: stop, rather than play to the whole train.
    @objc private func routeChanged(_ n: Notification) {
        guard let r = n.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt, AVAudioSession.RouteChangeReason(rawValue: r) == .oldDeviceUnavailable else { return }
        js("window.MuttNative && MuttNative.stop()")
    }

    // Messages from the page: window.webkit.messageHandlers.mutt.postMessage({cmd: ...})
    func handle(_ body: Any) {
        guard let b = body as? [String: Any], let cmd = b["cmd"] as? String else { return }
        switch cmd {
        case "tick": selection.selectionChanged(); selection.prepare()
        case "link": if let s = b["url"] as? String, let u = URL(string: s) { share([u]) }
        // a file comes in pieces, since a whole song as WAV is tens of megabytes
        case "file": openFile(named: b["name"] as? String ?? "The Mutt")
        case "part": if let s = b["data"] as? String, let d = Data(base64Encoded: s) { try? file?.handle.write(contentsOf: d) }
        case "done": if let f = file { try? f.handle.close(); file = nil; share([f.url]) }
        case "log": print(b["text"] as? String ?? ""); fflush(stdout)
        default: break
        }
    }

    private func openFile(named name: String) {
        let safe = name.replacingOccurrences(of: "/", with: "-")
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("songs", isDirectory: true)
        try? FileManager.default.removeItem(at: dir)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent(safe)
        FileManager.default.createFile(atPath: url.path, contents: nil)
        if let h = try? FileHandle(forWritingTo: url) { file = (safe, h, url) }
    }

    private func share(_ items: [Any]) {
        let vc = UIActivityViewController(activityItems: items, applicationActivities: nil)
        vc.popoverPresentationController?.sourceView = view      // iPad shows it as a popover, which needs an anchor
        vc.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 90, width: 1, height: 1)
        present(vc, animated: true)
    }

    // The app's own pages stay in the app; anything on the web opens in Safari.
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let u = a.request.url, let s = u.scheme, ["http", "https", "mailto"].contains(s) {
            UIApplication.shared.open(u); decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url, let s = u.scheme, s.hasPrefix("http") { UIApplication.shared.open(u) }
        return nil
    }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { SelfTest.run(in: w) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { print("SELFTEST web process ended"); w.reload() }
}

/// Avoids the retain cycle WKUserContentController would otherwise create.
final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: MuttController?
    init(_ t: MuttController) { target = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.handle(m.body) }
}

/// Serves the bundled site at mutt://app/<path>, so it has a proper origin (the audio worklets need one) and works offline.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true).standardizedFileURL
    private let queue = DispatchQueue(label: "bundle", qos: .userInitiated, attributes: .concurrent)
    private var live = Set<ObjectIdentifier>()       // main thread only: tasks WebKit still wants an answer to

    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let id = ObjectIdentifier(task); live.insert(id)
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let file = root.appendingPathComponent(path).standardizedFileURL
        queue.async {
            let data = file.path.hasPrefix(self.root.path + "/") ? try? Data(contentsOf: file, options: .mappedIfSafe) : nil
            DispatchQueue.main.async {
                guard self.live.remove(id) != nil else { return }
                let head = ["Content-Type": Self.type(of: file.pathExtension), "Content-Length": "\(data?.count ?? 0)", "Cache-Control": "no-cache"]
                task.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: head)!)
                task.didReceive(data ?? Data())
                task.didFinish()
            }
        }
    }
    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) { live.remove(ObjectIdentifier(task)) }

    static func type(of ext: String) -> String {
        switch ext {
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "html": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "wasm": return "application/wasm"
        default: return UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
