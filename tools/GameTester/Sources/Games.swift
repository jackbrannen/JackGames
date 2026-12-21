import Foundation

/// A local dev server Game Tester can start: a folder under Games/ and its port.
struct Game { let name: String; let port: Int }

/// The Cloudflare platform (Games/platform). Each game is at <base>/<id>.
let liveBase = "https://jackgames.jackbrannen.workers.dev"
let localBase = "http://localhost:3430"
/// `npm run dev` in Games/platform: the app on 3430, the rooms on 3433.
let platformServer = Game(name: "platform", port: 3430)

// Every game on the platform, local and live, from platform/games/index.js.
// tests/crossgame.test.js fails if one is missing here.
struct LiveGame { let name: String; let id: String }

let platformGames: [LiveGame] = [
    LiveGame(name: "Hub (all games)", id: ""),
    LiveGame(name: "Codenames", id: "codenames"), LiveGame(name: "Copycats", id: "copycats"),
    LiveGame(name: "Drawful", id: "drawful"), LiveGame(name: "Exquisite Corpse", id: "exquisitecorpse"),
    LiveGame(name: "First to Worst", id: "firsttoworst"),
    LiveGame(name: "Game of What", id: "gameofwhat"), LiveGame(name: "Mr. White", id: "mrwhite"),
    LiveGame(name: "Faker", id: "faker"), LiveGame(name: "Overboard", id: "overboard"),
    LiveGame(name: "Same Page", id: "samepage"), LiveGame(name: "Secret Phrase", id: "secretphrase"),
    LiveGame(name: "So Clover", id: "soclover"), LiveGame(name: "Telestrations", id: "telestrations"),
    LiveGame(name: "Things in Rings", id: "thingsinrings"),
    LiveGame(name: "Typecast", id: "typecast"), LiveGame(name: "What On Earth", id: "whatonearth"),
    LiveGame(name: "Word Birds", id: "wordbirds"),
    LiveGame(name: "Avalon", id: "avalon"), LiveGame(name: "Decrypto", id: "decrypto"),
    LiveGame(name: "Fishbowl", id: "fishbowl"), LiveGame(name: "Hearing Voices", id: "hearingvoices"),
    LiveGame(name: "Banana Wars", id: "bananawars"), LiveGame(name: "Mind Reader", id: "mindreader"),
    LiveGame(name: "Reverse Charades", id: "reversecharades"), LiveGame(name: "Sound Board", id: "soundboard"),
]

/// Order matches the source menu.
enum Source: Int { case local, cloudflare }

struct Device {
    let name: String; let width: CGFloat; let height: CGFloat
    var isTablet = false
    /// What the page sees: Safari on iPadOS identifies as a Mac by default.
    var userAgent: String { isTablet ? tabletUserAgent : mobileUserAgent }
    /// How much bigger the games draw on this device (see TABLET_SCALE).
    var pageScale: CGFloat { isTablet ? tabletScale : 1 }
}

/// On a tablet the games ask the browser (through the viewport tag in the
/// platform's index.html) to lay the page out 1.25× narrower and scale it up.
/// The Mac's WebKit ignores that tag, so iPad panes zoom by the same amount
/// themselves. Keep in step with index.html.
let tabletScale: CGFloat = 1.25

let devices: [Device] = [
    Device(name: "iPhone 15", width: 393, height: 852),
    Device(name: "iPhone 15 Pro Max", width: 430, height: 932),
    Device(name: "iPhone SE", width: 375, height: 667),
    Device(name: "Android (Pixel 8)", width: 412, height: 915),
    Device(name: "Small Android", width: 360, height: 780),
    // iPads held upright, in the points Safari reports (window.innerWidth).
    Device(name: "iPad mini", width: 744, height: 1133, isTablet: true),
    Device(name: "iPad / iPad Air 11\"", width: 820, height: 1180, isTablet: true),
    Device(name: "iPad Pro 11\"", width: 834, height: 1210, isTablet: true),
    Device(name: "iPad Air 13\"", width: 1024, height: 1366, isTablet: true),
    Device(name: "iPad Pro 13\"", width: 1032, height: 1376, isTablet: true),
]

/// 0 means "fit everything in the window".
let scales: [Double] = [0, 1, 0.9, 0.8, 0.75, 0.67, 0.5]

// The panes run WebKit, the same engine as Safari on a real iPhone.
let tabletUserAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15"
let mobileUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"

/// "3401/ABCD" → http://localhost:3401/ABCD, "localhost:3401" → http://..., "foo.com" → https://foo.com
func normalizeURL(_ raw: String) -> URL? {
    let s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    if s.isEmpty { return nil }
    if s.range(of: #"^\d+(/|$)"#, options: .regularExpression) != nil { return URL(string: "http://localhost:\(s)") }
    if s.range(of: #"^[a-z]+://"#, options: [.regularExpression, .caseInsensitive]) != nil { return URL(string: s) }
    return URL(string: (s.hasPrefix("localhost") || s.hasPrefix("127.0.0.1") ? "http://" : "https://") + s)
}

/// The game whose local dev server this URL points at, if any.
func localGame(_ url: URL) -> Game? {
    guard ["localhost", "127.0.0.1"].contains(url.host ?? ""), let port = url.port else { return nil }
    return port == platformServer.port ? platformServer : nil
}

func shortLabel(_ url: URL) -> String {
    let host = url.host.map { h in url.port.map { "\(h):\($0)" } ?? h } ?? url.absoluteString
    let path = url.path == "/" ? "" : url.path
    return host + path + (url.query.map { "?\($0)" } ?? "")
}
