import AppKit
import WebKit

/// One player: a phone-sized web view with its own persistent storage
/// (localStorage, cookies, IndexedDB), so it keeps its saved username.
@MainActor
final class Pane: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    let n: Int
    let column = NSStackView()
    let webView: WKWebView
    weak var controller: Controller?
    /// Called once when the current load finishes or fails (used to stagger loads).
    var onLoadDone: (() -> Void)?

    private let screen = NSView()
    private let pathLabel = NSTextField(labelWithString: "")
    private let statusBox = NSView()
    private let statusLabel = NSTextField(wrappingLabelWithString: "")
    private var widthConstraint: NSLayoutConstraint!
    private var heightConstraint: NSLayoutConstraint!
    private var urlObservation: NSKeyValueObservation?
    /// The page that failed to load, so ↻ retries it rather than the previous page.
    private var failedURL: URL?

    /// A fixed ID per player number, so each player's storage survives relaunches.
    static func storeID(_ n: Int) -> UUID {
        UUID(uuidString: String(format: "6A3E7E57-0000-4000-8000-%012d", n))!
    }

    init(n: Int, controller: Controller) {
        self.n = n
        self.controller = controller
        let config = WKWebViewConfiguration()
        config.websiteDataStore = WKWebsiteDataStore(forIdentifier: Pane.storeID(n))
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.setValue(true, forKey: "developerExtrasEnabled") // right-click → Inspect Element
        webView = WKWebView(frame: .zero, configuration: config)
        super.init()

        webView.customUserAgent = mobileUserAgent
        webView.isInspectable = true
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.translatesAutoresizingMaskIntoConstraints = false
        urlObservation = webView.observe(\.url) { [weak self] webView, _ in
            MainActor.assumeIsolated {
                if let url = webView.url { self?.showPath(url) }
            }
        }

        // Header: P1  localhost:3412/ABCD  ‹ ↻ ↗ 🗑
        let name = NSTextField(labelWithString: "P\(n)")
        name.font = .boldSystemFont(ofSize: 13)
        pathLabel.font = .systemFont(ofSize: 13)
        pathLabel.textColor = .secondaryLabelColor
        pathLabel.lineBreakMode = .byTruncatingMiddle
        pathLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        pathLabel.setContentHuggingPriority(.defaultLow, for: .horizontal)
        let header = NSStackView(views: [
            name, pathLabel,
            iconButton("chevron.left", "Back", #selector(goBack)),
            iconButton("arrow.clockwise", "Reload", #selector(reload)),
            iconButton("arrowshape.turn.up.right", "Send this player's page to every player", #selector(sendToAll)),
            iconButton("trash", "Reset this player: wipe their saved name, cookies and storage", #selector(resetPlayer)),
        ])
        header.orientation = .horizontal
        header.spacing = 4

        screen.wantsLayer = true
        screen.layer?.backgroundColor = NSColor.black.cgColor
        screen.layer?.borderColor = NSColor.separatorColor.cgColor
        screen.layer?.borderWidth = 1
        screen.translatesAutoresizingMaskIntoConstraints = false
        screen.addSubview(webView)

        // Shown over the web view while a dev server starts, or when a page fails.
        statusBox.wantsLayer = true
        statusBox.layer?.backgroundColor = NSColor.windowBackgroundColor.cgColor
        statusBox.translatesAutoresizingMaskIntoConstraints = false
        statusBox.isHidden = true
        statusLabel.alignment = .center
        statusLabel.font = .systemFont(ofSize: 14)
        statusLabel.textColor = .secondaryLabelColor
        statusLabel.translatesAutoresizingMaskIntoConstraints = false
        statusBox.addSubview(statusLabel)
        screen.addSubview(statusBox)

        column.orientation = .vertical
        column.alignment = .leading
        column.spacing = 4
        column.addArrangedSubview(header)
        column.addArrangedSubview(screen)

        widthConstraint = screen.widthAnchor.constraint(equalToConstant: 393)
        heightConstraint = screen.heightAnchor.constraint(equalToConstant: 852)
        NSLayoutConstraint.activate([
            widthConstraint, heightConstraint,
            header.widthAnchor.constraint(equalTo: screen.widthAnchor),
            header.heightAnchor.constraint(equalToConstant: 24),
            webView.leadingAnchor.constraint(equalTo: screen.leadingAnchor, constant: 1),
            webView.trailingAnchor.constraint(equalTo: screen.trailingAnchor, constant: -1),
            webView.topAnchor.constraint(equalTo: screen.topAnchor, constant: 1),
            webView.bottomAnchor.constraint(equalTo: screen.bottomAnchor, constant: -1),
            statusBox.leadingAnchor.constraint(equalTo: webView.leadingAnchor),
            statusBox.trailingAnchor.constraint(equalTo: webView.trailingAnchor),
            statusBox.topAnchor.constraint(equalTo: webView.topAnchor),
            statusBox.bottomAnchor.constraint(equalTo: webView.bottomAnchor),
            statusLabel.centerYAnchor.constraint(equalTo: statusBox.centerYAnchor),
            statusLabel.leadingAnchor.constraint(equalTo: statusBox.leadingAnchor, constant: 24),
            statusLabel.trailingAnchor.constraint(equalTo: statusBox.trailingAnchor, constant: -24),
        ])
    }

    private func iconButton(_ symbol: String, _ tip: String, _ action: Selector) -> NSButton {
        let b = NSButton(image: NSImage(systemSymbolName: symbol, accessibilityDescription: tip)!, target: self, action: action)
        b.isBordered = false
        b.toolTip = tip
        b.contentTintColor = .secondaryLabelColor
        b.widthAnchor.constraint(equalToConstant: 22).isActive = true
        return b
    }

    /// Lays the phone out at `scale`. pageZoom shrinks the page by the same
    /// factor, so the page still sees the full device width × height
    /// (divided by `pageScale`, which an iPad's games draw at).
    func setSize(width: CGFloat, height: CGFloat, scale: CGFloat, pageScale: CGFloat, userAgent: String) {
        if webView.customUserAgent != userAgent { webView.customUserAgent = userAgent }
        // Not rounded: a whole-point frame at a fractional scale left the page
        // a point short (819 wide on an 820 iPad).
        widthConstraint.constant = width * scale + 2
        heightConstraint.constant = height * scale + 2
        webView.pageZoom = scale * pageScale
    }

    func load(_ url: URL) {
        failedURL = nil
        webView.load(URLRequest(url: url))
    }

    func setStatus(_ text: String?) {
        statusLabel.stringValue = text ?? ""
        statusBox.isHidden = text == nil
    }

    private func showPath(_ url: URL) {
        pathLabel.stringValue = shortLabel(url)
        pathLabel.toolTip = url.absoluteString
    }

    private func loadDone() {
        let done = onLoadDone
        onLoadDone = nil
        done?()
    }

    // MARK: Header buttons

    @objc private func goBack() { webView.goBack() }

    @objc private func reload() {
        if let failedURL { load(failedURL) } else { webView.reload() }
    }

    @objc private func sendToAll() {
        guard let url = webView.url else { return }
        controller?.sendToAll(url, except: self)
    }

    @objc private func resetPlayer() {
        let store = webView.configuration.websiteDataStore
        store.removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) { [weak self] in
            self?.reload()
        }
    }

    // MARK: WKNavigationDelegate

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        setStatus(nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loadDone()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        loadDone()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        defer { loadDone() }
        let e = error as NSError
        // Superseded by a newer navigation, or turned into a download.
        if e.code == NSURLErrorCancelled || (e.domain == "WebKitErrorDomain" && e.code == 102) { return }
        guard let url = e.userInfo[NSURLErrorFailingURLErrorKey] as? URL else {
            return setStatus("Couldn't load this page: \(e.localizedDescription)")
        }
        failedURL = url
        showPath(url)
        if e.code == NSURLErrorCannotConnectToHost, let game = localGame(url) {
            controller?.waitForDevServer(self, game: game, url: url)
        } else {
            setStatus("Couldn't load \(shortLabel(url)): \(e.localizedDescription)")
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, preferences: WKWebpagePreferences) async -> (WKNavigationActionPolicy, WKWebpagePreferences) {
        (navigationAction.shouldPerformDownload ? .download : .allow, preferences)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        navigationResponse.canShowMIMEType ? .allow : .download
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    // MARK: WKDownloadDelegate: saves go to ~/Downloads

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        let downloads = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        let base = (suggestedFilename as NSString).deletingPathExtension
        let ext = (suggestedFilename as NSString).pathExtension
        var url = downloads.appendingPathComponent(suggestedFilename)
        var i = 2
        while FileManager.default.fileExists(atPath: url.path) {
            url = downloads.appendingPathComponent(ext.isEmpty ? "\(base) \(i)" : "\(base) \(i).\(ext)")
            i += 1
        }
        return url
    }

    // MARK: WKUIDelegate

    /// target=_blank links and window.open go to the default browser.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, ["http", "https"].contains(url.scheme) {
            NSWorkspace.shared.open(url)
        }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
        let alert = NSAlert()
        alert.messageText = "P\(n)"
        alert.informativeText = message
        _ = await present(alert)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
        let alert = NSAlert()
        alert.messageText = "P\(n)"
        alert.informativeText = message
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        return await present(alert) == .alertFirstButtonReturn
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo) async -> String? {
        let alert = NSAlert()
        alert.messageText = "P\(n)"
        alert.informativeText = prompt
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        let field = NSTextField(string: defaultText ?? "")
        field.frame = NSRect(x: 0, y: 0, width: 260, height: 24)
        alert.accessoryView = field
        return await present(alert) == .alertFirstButtonReturn ? field.stringValue : nil
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        return await panel.begin() == .OK ? panel.urls : nil
    }

    func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin, initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        .grant
    }

    private func present(_ alert: NSAlert) async -> NSApplication.ModalResponse {
        guard let window = column.window else { return alert.runModal() }
        return await alert.beginSheetModal(for: window)
    }
}
