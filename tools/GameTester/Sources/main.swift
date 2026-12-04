// Game Tester: one window, N phone-sized players side by side, each with its
// own storage, so one person can play every seat of a multiplayer game.
// Build with ./build.sh, which makes "Game Tester.app" next to it.

import AppKit

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    var controller: Controller?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = makeMenu()
        AppUpdates.start { false }   // players keep their state in storage, so reopening picks up where they were
        controller = Controller()
        // A self-test runs in the background without taking focus.
        if CommandLine.arguments.contains("--selftest") { Task { await selfTest() } } else { NSApp.activate(ignoringOtherApps: true) }
    }

    /// Closing the window keeps the app running; clicking the Dock icon brings it back.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag { controller?.window.makeKeyAndOrderFront(nil) }
        return true
    }

    private func makeMenu() -> NSMenu {
        let main = NSMenu()

        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "About Game Tester", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(AppUpdates.menuItem())
        appMenu.addItem(.separator())
        // The settings live in the window's top bar; this opens its Device menu.
        appMenu.addItem(withTitle: "Settings…", action: #selector(Controller.showSettings), keyEquivalent: ",")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Hide Game Tester", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = appMenu.addItem(withTitle: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.option, .command]
        appMenu.addItem(withTitle: "Show All", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit Game Tester", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        main.addItem(withTitle: "Game Tester", action: nil, keyEquivalent: "").submenu = appMenu

        let file = NSMenu(title: "File")
        file.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        main.addItem(withTitle: "File", action: nil, keyEquivalent: "").submenu = file

        // Without an Edit menu, ⌘C/⌘V don't work in text fields.
        let edit = NSMenu(title: "Edit")
        edit.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        edit.addItem(.separator())
        edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        main.addItem(withTitle: "Edit", action: nil, keyEquivalent: "").submenu = edit

        let view = NSMenu(title: "View")
        view.addItem(withTitle: "Reload All Players", action: #selector(Controller.reloadAll), keyEquivalent: "r")
        main.addItem(withTitle: "View", action: nil, keyEquivalent: "").submenu = view

        let window = NSMenu(title: "Window")
        window.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        window.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        window.addItem(.separator())
        window.addItem(withTitle: "Bring All to Front", action: #selector(NSApplication.arrangeInFront(_:)), keyEquivalent: "")
        main.addItem(withTitle: "Window", action: nil, keyEquivalent: "").submenu = window
        NSApp.windowsMenu = window
        return main
    }

    /// `GameTester --selftest`: once the players load, checks each one has its
    /// own storage and the chosen device's viewport, and prints the results.
    private func selfTest() async {
        guard let controller else { return }
        try? await Task.sleep(nanoseconds: 12_000_000_000)
        let panes = controller.panes
        for pane in panes {
            _ = try? await pane.webView.evaluateJavaScript(
                "localStorage.setItem('gt_probe', 'P\(pane.n)'); document.cookie = 'gtc=P\(pane.n); path=/'; 1")
        }
        for pane in panes {
            let result = try? await pane.webView.evaluateJavaScript("""
                [location.href, localStorage.getItem('gt_probe'), (document.cookie.match(/gtc=[^;]*/) || [''])[0],
                 innerWidth + 'x' + innerHeight, /iPhone/.test(navigator.userAgent) ? 'iPhone' : /Macintosh/.test(navigator.userAgent) ? 'iPad' : navigator.userAgent].join(' | ')
                """)
            print("P\(pane.n): \(result ?? "error")")
            _ = try? await pane.webView.evaluateJavaScript(
                "localStorage.removeItem('gt_probe'); document.cookie = 'gtc=; max-age=0; path=/'; 1")
        }
        print("window \(controller.window.windowNumber)")
        fflush(stdout)
    }
}

MainActor.assumeIsolated {
    let delegate = AppDelegate()
    NSApplication.shared.delegate = delegate
    NSApplication.shared.setActivationPolicy(.regular)
    NSApplication.shared.run()
}
