import SwiftUI
import WebKit
import Network

@main
struct TeshisApp: App {
    var body: some Scene {
        WindowGroup {
            WebEkran().ignoresSafeArea().preferredColorScheme(.dark)
        }
    }
}

struct WebEkran: UIViewRepresentable {
    func makeCoordinator() -> Kopru { Kopru() }

    func makeUIView(context: Context) -> WKWebView {
        let ayar = WKWebViewConfiguration()
        ayar.userContentController.add(context.coordinator, name: "obd")
        let web = WKWebView(frame: .zero, configuration: ayar)
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.063, green: 0.086, blue: 0.098, alpha: 1)
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.isScrollEnabled = false
        context.coordinator.web = web
        if let url = Bundle.main.url(forResource: "index", withExtension: "html") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

/// Web arayuzu ile ELM327 arasindaki TCP koprusu. Her sey ana kuyrukta calisir.
final class Kopru: NSObject, WKScriptMessageHandler {
    weak var web: WKWebView?
    private var hat: NWConnection?

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let op = m["op"] as? String else { return }
        switch op {
        case "baglan":
            guard let host = m["host"] as? String,
                  let sayi = (m["port"] as? NSNumber)?.intValue,
                  let ham = UInt16(exactly: sayi),
                  let port = NWEndpoint.Port(rawValue: ham) else { js("durum", "hata"); return }
            baglan(host, port)
        case "gonder":
            guard let s = m["veri"] as? String, let d = s.data(using: .isoLatin1), let h = hat else { return }
            h.send(content: d, completion: .contentProcessed { [weak self] hata in
                if hata != nil { self?.bitti(h) }
            })
        case "kapat":
            kapat()
        case "uyanik":
            UIApplication.shared.isIdleTimerDisabled = (m["acik"] as? Bool) ?? false
        case "paylas":
            if let ad = m["ad"] as? String, let metin = m["metin"] as? String { paylas(ad, metin) }
        default:
            break
        }
    }

    private func baglan(_ host: String, _ port: NWEndpoint.Port) {
        kapat()
        let tcp = NWProtocolTCP.Options()
        tcp.noDelay = true
        tcp.enableKeepalive = true
        let p = NWParameters(tls: nil, tcp: tcp)
        // Adaptorun aginda internet yoktur; iPhone mobil veriye kaymasin.
        p.requiredInterfaceType = .wifi
        let h = NWConnection(host: NWEndpoint.Host(host), port: port, using: p)
        hat = h
        h.stateUpdateHandler = { [weak self] d in
            guard let self = self, self.hat === h else { return }
            switch d {
            case .ready:
                self.js("durum", "hazir")
                self.dinle(h)
            case .waiting:
                self.js("durum", "bekliyor")
            case .failed:
                self.bitti(h)
            default:
                break
            }
        }
        h.start(queue: .main)
    }

    private func dinle(_ h: NWConnection) {
        h.receive(minimumIncompleteLength: 1, maximumLength: 4096) { [weak self] veri, _, son, hata in
            guard let self = self, self.hat === h else { return }
            if let v = veri, !v.isEmpty, let s = String(data: v, encoding: .isoLatin1) { self.js("veri", s) }
            if son || hata != nil { self.bitti(h) } else { self.dinle(h) }
        }
    }

    private func bitti(_ h: NWConnection) {
        guard hat === h else { return }
        kapat()
        js("durum", "koptu")
    }

    private func kapat() {
        let h = hat
        hat = nil
        h?.stateUpdateHandler = nil
        h?.cancel()
    }

    private func js(_ ad: String, _ deger: String) {
        guard let d = try? JSONSerialization.data(withJSONObject: [deger]),
              let s = String(data: d, encoding: .utf8) else { return }
        web?.evaluateJavaScript("window.__obd && window.__obd.\(ad)(\(s)[0]); null", completionHandler: nil)
    }

    private func paylas(_ ad: String, _ metin: String) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent((ad as NSString).lastPathComponent)
        guard (try? metin.write(to: url, atomically: true, encoding: .utf8)) != nil,
              let kok = web?.window?.rootViewController else { return }
        let vc = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        vc.popoverPresentationController?.sourceView = web
        vc.popoverPresentationController?.sourceRect = CGRect(x: web?.bounds.midX ?? 0, y: web?.bounds.midY ?? 0, width: 1, height: 1)
        kok.present(vc, animated: true)
    }
}
