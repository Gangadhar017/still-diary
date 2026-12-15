import SwiftUI
import WebKit
import UIKit

@main
struct StillApp: App {
    var body: some Scene {
        WindowGroup { DiaryView().ignoresSafeArea(edges: .bottom) }
    }
}

struct DiaryView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        let controller = config.userContentController
        controller.add(context.coordinator, name: "stillExport")
        controller.add(context.coordinator, name: "stillStorage")
        // Keep a stable storage namespace even if WebKit changes file-origin behavior.
        let store = UserDefaults.standard.dictionary(forKey: "still.native.storage") as? [String: String] ?? [:]
        let json = (try? JSONSerialization.data(withJSONObject: store)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        let script = """
        (() => {
          const data = \(json);
          window.stillNativeStorage = {
            getItem(k) { return Object.hasOwn(data,k) ? data[k] : null; },
            setItem(k,v) { data[k] = String(v); window.webkit.messageHandlers.stillStorage.postMessage({key:k,value:String(v)}); }
          };
        })();
        """
        controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.scrollView.bounces = false
        web.allowsBackForwardNavigationGestures = false
        if let file = Bundle.main.url(forResource: "Still", withExtension: "html") {
            web.loadFileURL(file, allowingReadAccessTo: file.deletingLastPathComponent())
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            // The journal is entirely bundled; block unexpected external navigation.
            let url = navigationAction.request.url
            decisionHandler(url?.isFileURL == true || url?.scheme == "about" ? .allow : .cancel)
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any] else { return }
            if message.name == "stillStorage" {
                guard let key = body["key"] as? String, let value = body["value"] as? String,
                      ["still.diary.v1", "still.theme"].contains(key) else { return }
                var data = UserDefaults.standard.dictionary(forKey: "still.native.storage") as? [String: String] ?? [:]
                data[key] = value
                UserDefaults.standard.set(data, forKey: "still.native.storage")
            } else if message.name == "stillExport" {
                guard let name = body["name"] as? String, let content = body["content"] as? String,
                      !name.contains("/"), !name.contains("..") else { return }
                let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
                do {
                    try Data(content.utf8).write(to: url, options: .atomic)
                    guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first,
                          let root = scene.windows.first(where: { $0.isKeyWindow })?.rootViewController else { return }
                    var presenter = root
                    while let next = presenter.presentedViewController { presenter = next }
                    let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                    share.popoverPresentationController?.sourceView = presenter.view
                    share.popoverPresentationController?.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
                    share.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: url) }
                    presenter.present(share, animated: true)
                } catch {
                    // Export can be retried from the app.
                }
            }
        }
    }
}
