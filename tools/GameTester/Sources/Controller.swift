import AppKit
import WebKit

/// The main window: a URL bar that sends to every player, and the row of panes.
@MainActor
final class Controller: NSObject, NSWindowDelegate {
    let window: NSWindow
    private(set) var panes: [Pane] = []

    private let sourcePopup = NSPopUpButton()
    private let gamePopup = NSPopUpButton()
    private let urlField = NSTextField()
    private let countPopup = NSPopUpButton()
    private let devicePopup = NSPopUpButton()
    private let scalePopup = NSPopUpButton()
    private let scrollView = NSScrollView()
    private let paneStack = NSStackView()
    /// Panes waiting on a dev server to start, by port.
    private var waiting: [Int: [(pane: Pane, url: URL)]] = [:]

    // MARK: Settings (remembered between launches)

    private let defaults = UserDefaults.standard
    private var savedURL: String {
        get { defaults.string(forKey: "url") ?? localBase }
        set { defaults.set(newValue, forKey: "url") }
    }
    private var count: Int {
        get { defaults.object(forKey: "count") as? Int ?? 4 }
        set { defaults.set(newValue, forKey: "count") }
    }
    /// What the Game menu lists: the local platform or the live site.
    private var source: Source {
        get { Source(rawValue: defaults.integer(forKey: "source")) ?? .local }
        set { defaults.set(newValue.rawValue, forKey: "source") }
    }
    private var device: Device {
        devices.first { $0.name == defaults.string(forKey: "device") } ?? devices[0]
    }
    private var scale: Double { defaults.double(forKey: "scale") } // 0 = fit

    override init() {
        let frame = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1600, height: 1000)
        window = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        super.init()
        migrateToPlatform()
        window.title = "Game Tester"
        window.setFrame(frame, display: false)
        window.minSize = NSSize(width: 640, height: 400)
        window.delegate = self
        window.isReleasedWhenClosed = false

        // Top bar
        sourcePopup.addItems(withTitles: ["Local", "Cloudflare"])
        sourcePopup.selectItem(at: source.rawValue)
        sourcePopup.toolTip = "Pick games from the local platform or the live Cloudflare site"
        sourcePopup.target = self
        sourcePopup.action = #selector(sourceChanged)

        fillGamePopup()
        gamePopup.target = self
        gamePopup.action = #selector(pickGame)

        urlField.stringValue = savedURL
        urlField.placeholderString = "http://localhost:3430/wordbirds   (Return sends to every player)"
        urlField.cell?.isScrollable = true
        urlField.cell?.wraps = false
        urlField.target = self
        urlField.action = #selector(sendFromField)
        urlField.setContentHuggingPriority(.defaultLow, for: .horizontal)
        urlField.widthAnchor.constraint(greaterThanOrEqualToConstant: 260).isActive = true

        let send = NSButton(title: "Send to all", target: self, action: #selector(sendFromField))
        send.bezelColor = .controlAccentColor
        let reload = NSButton(title: "Reload all", target: self, action: #selector(reloadAll))

        countPopup.addItems(withTitles: (1...12).map(String.init))
        countPopup.selectItem(at: min(max(count, 1), 12) - 1)
        countPopup.target = self
        countPopup.action = #selector(countChanged)

        devicePopup.addItems(withTitles: devices.map { "\($0.name) (\(Int($0.width))×\(Int($0.height)))" })
        devicePopup.selectItem(at: devices.firstIndex { $0.name == device.name } ?? 0)
        devicePopup.target = self
        devicePopup.action = #selector(deviceChanged)

        scalePopup.addItems(withTitles: scales.map { $0 == 0 ? "Fit" : "\(Int(($0 * 100).rounded()))%" })
        scalePopup.selectItem(at: scales.firstIndex(of: scale) ?? 0)
        scalePopup.target = self
        scalePopup.action = #selector(scaleChanged)

        let bar = NSStackView(views: [
            sourcePopup, gamePopup, urlField, send, reload,
            label("Players"), countPopup, label("Device"), devicePopup, label("Scale"), scalePopup,
        ])
        bar.orientation = .horizontal
        bar.spacing = 8
        bar.edgeInsets = NSEdgeInsets(top: 8, left: 12, bottom: 8, right: 12)
        for view in [countPopup, devicePopup] { bar.setCustomSpacing(16, after: view) }

        // Row of phones, scrollable when they don't fit
        paneStack.orientation = .horizontal
        paneStack.alignment = .top
        paneStack.spacing = 12
        paneStack.edgeInsets = NSEdgeInsets(top: 12, left: 12, bottom: 12, right: 12)
        paneStack.translatesAutoresizingMaskIntoConstraints = false
        let doc = FlippedView()
        doc.translatesAutoresizingMaskIntoConstraints = false
        doc.addSubview(paneStack)
        scrollView.documentView = doc
        scrollView.hasHorizontalScroller = true
        scrollView.hasVerticalScroller = true
        scrollView.autohidesScrollers = true
        scrollView.drawsBackground = false

        let divider = NSBox()
        divider.boxType = .separator
        let content = NSStackView(views: [bar, divider, scrollView])
        content.orientation = .vertical
        content.alignment = .leading
        content.spacing = 0
        window.contentView = content
        NSLayoutConstraint.activate([
            bar.widthAnchor.constraint(equalTo: content.widthAnchor),
            divider.widthAnchor.constraint(equalTo: content.widthAnchor),
            scrollView.widthAnchor.constraint(equalTo: content.widthAnchor),
            paneStack.leadingAnchor.constraint(equalTo: doc.leadingAnchor),
            paneStack.topAnchor.constraint(equalTo: doc.topAnchor),
            paneStack.trailingAnchor.constraint(equalTo: doc.trailingAnchor),
            paneStack.bottomAnchor.constraint(equalTo: doc.bottomAnchor),
            doc.leadingAnchor.constraint(equalTo: scrollView.contentView.leadingAnchor),
            doc.topAnchor.constraint(equalTo: scrollView.contentView.topAnchor),
        ])

        window.makeKeyAndOrderFront(nil)
        content.layoutSubtreeIfNeeded()
        setCount(count)
    }

    /// Once: the hub moved from the old JackGames site (3416) to the platform.
    private func migrateToPlatform() {
        guard defaults.object(forKey: "source") == nil else { return }
        source = defaults.bool(forKey: "live") ? .cloudflare : .local
        if savedURL.contains(":3416") { savedURL = localBase }
    }

    private func fillGamePopup() {
        gamePopup.removeAllItems()
        gamePopup.addItem(withTitle: "Game…")
        gamePopup.addItems(withTitles: platformGames.map(\.name))
        gamePopup.toolTip = ["Load a local platform game in every player", "Load a live Cloudflare game in every player"][source.rawValue]
    }

    private func label(_ text: String) -> NSTextField {
        let l = NSTextField(labelWithString: text)
        l.textColor = .secondaryLabelColor
        return l
    }

    // MARK: Layout

    private func currentScale() -> CGFloat {
        if scale > 0 { return scale }
        let d = device, n = CGFloat(max(panes.count, 1))
        let pad: CGFloat = 12, header: CGFloat = 28, border: CGFloat = 2
        let size = scrollView.contentSize
        let fitH = (size.height - pad * 2 - header - border) / d.height
        let fitW = (size.width - pad * 2 - pad * (n - 1) - border * n) / (d.width * n)
        return max(0.4, min(1, fitH, fitW))
    }

    private func relayout() {
        let d = device, s = currentScale()
        for pane in panes { pane.setSize(width: d.width, height: d.height, scale: s, pageScale: d.pageScale, userAgent: d.userAgent) }
    }

    func windowDidResize(_ notification: Notification) { relayout() }


    // MARK: Players

    private func setCount(_ newCount: Int) {
        count = newCount
        var added: [Pane] = []
        while panes.count < newCount {
            let pane = Pane(n: panes.count + 1, controller: self)
            panes.append(pane)
            added.append(pane)
            paneStack.addArrangedSubview(pane.column)
        }
        while panes.count > newCount {
            let pane = panes.removeLast()
            pane.webView.stopLoading()
            pane.column.removeFromSuperview()
        }
        relayout()
        if let url = normalizeURL(savedURL) { staggered(added) { $0.load(url) } }
    }

    /// Runs `load` on the first pane alone, then on the rest once it finishes.
    /// `next dev` compiles a route on first request, and several simultaneous
    /// first requests race and crash with "Cannot find module './vendor-chunks/...'".
    private func staggered(_ list: [Pane], _ load: @escaping (Pane) -> Void) {
        guard let first = list.first else { return }
        let rest = list.dropFirst()
        var done = false
        let next = {
            if done { return }
            done = true
            rest.forEach(load)
        }
        first.onLoadDone = next
        Task { // a cold first compile can take a while
            try? await Task.sleep(nanoseconds: 60_000_000_000)
            next()
        }
        load(first)
    }

    func sendToAll(_ url: URL, except: Pane? = nil) {
        savedURL = url.absoluteString
        urlField.stringValue = url.absoluteString
        if let except {
            // The sending pane already compiled this route.
            for pane in panes where pane !== except { pane.load(url) }
        } else {
            staggered(panes) { $0.load(url) }
        }
    }

    /// Called by a pane that got "can't connect" on a game's local port: start
    /// that game's dev server, then reload every pane that was waiting on it.
    func waitForDevServer(_ pane: Pane, game: Game, url: URL) {
        pane.setStatus("Starting the \(game.name) dev server…")
        if waiting[game.port] != nil {
            waiting[game.port]!.append((pane, url))
            return
        }
        waiting[game.port] = [(pane, url)]
        Task {
            let error = await DevServers.start(game)
            let group = waiting.removeValue(forKey: game.port) ?? []
            if let error {
                for entry in group { entry.pane.setStatus(error) }
                return
            }
            staggered(group.map(\.pane)) { pane in
                if let entry = group.first(where: { $0.pane === pane }) { pane.load(entry.url) }
            }
        }
    }

    // MARK: Top bar actions

    @objc private func sendFromField() {
        guard let url = normalizeURL(urlField.stringValue) else { return }
        sendToAll(url)
    }

    @objc private func pickGame() {
        let i = gamePopup.indexOfSelectedItem
        gamePopup.selectItem(at: 0)
        guard i > 0 else { return }
        let address: String
        switch source {
        case .local: address = "\(localBase)/\(platformGames[i - 1].id)"
        case .cloudflare: address = "\(liveBase)/\(platformGames[i - 1].id)"
        }
        guard let url = URL(string: address) else { return }
        sendToAll(url)
    }

    @objc private func sourceChanged() {
        source = Source(rawValue: sourcePopup.indexOfSelectedItem) ?? .local
        fillGamePopup()
    }

    @objc func reloadAll() {
        staggered(panes) { $0.webView.reload() }
    }

    @objc private func countChanged() { setCount(countPopup.indexOfSelectedItem + 1) }

    @objc private func deviceChanged() {
        let before = device.userAgent
        defaults.set(devices[devicePopup.indexOfSelectedItem].name, forKey: "device")
        relayout()
        // Switching between a phone and an iPad changes what the page is told
        // it's running on, which only takes effect on a fresh load.
        if device.userAgent != before { reloadAll() }
    }

    /// Settings… (⌘,): the settings are the top bar's menus; open Device.
    @objc func showSettings() {
        window.makeKeyAndOrderFront(nil)
        devicePopup.performClick(nil)
    }

    @objc private func scaleChanged() {
        defaults.set(scales[scalePopup.indexOfSelectedItem], forKey: "scale")
        relayout()
    }
}

/// Keeps the phones pinned to the top-left of the scroll view.
final class FlippedView: NSView {
    override var isFlipped: Bool { true }
}
