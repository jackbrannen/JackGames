import Foundation

// When a pane gets "can't connect" on a known game port, start that game's dev
// server (`npm run dev -- -p <port>`) and wait for it to listen. The server is
// left running after Game Tester quits, like any dev server started by hand.

/// The Games/ folder. The app itself lives in /Applications.
let gamesRoot = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Code/Games")

let logDir = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Logs/Game Tester")

func portOpen(_ port: Int) -> Bool {
    let fd = socket(AF_INET, SOCK_STREAM, 0)
    guard fd >= 0 else { return false }
    defer { close(fd) }
    var addr = sockaddr_in()
    addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
    addr.sin_family = sa_family_t(AF_INET)
    addr.sin_port = in_port_t(UInt16(port).bigEndian)
    addr.sin_addr.s_addr = inet_addr("127.0.0.1")
    return withUnsafePointer(to: &addr) {
        $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
            connect(fd, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) == 0
        }
    }
}

@MainActor
enum DevServers {
    private static var launching: [Int: Task<String?, Never>] = [:]

    /// Starts the game's dev server if it isn't already up. Returns an error message, or nil once it's listening.
    static func start(_ game: Game) async -> String? {
        if let task = launching[game.port] { return await task.value }
        let task = Task { await launch(game) }
        launching[game.port] = task
        let result = await task.value
        launching[game.port] = nil
        return result
    }

    private static func launch(_ game: Game) async -> String? {
        if portOpen(game.port) { return nil }
        let fm = FileManager.default
        let dir = gamesRoot.appendingPathComponent(game.name)
        guard fm.fileExists(atPath: dir.appendingPathComponent("package.json").path) else {
            return "Couldn't find the \(game.name) folder at \(dir.path)"
        }

        try? fm.createDirectory(at: logDir, withIntermediateDirectories: true)
        let logURL = logDir.appendingPathComponent("\(game.name).log")
        if !fm.fileExists(atPath: logURL.path) { fm.createFile(atPath: logURL.path, contents: nil) }
        guard let log = try? FileHandle(forWritingTo: logURL) else { return "Couldn't open \(logURL.path)" }
        log.seekToEndOfFile()

        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/env")
        // The platform's dev script pins its own ports.
        process.arguments = ["npm", "run", "dev"]
        process.currentDirectoryURL = dir
        var env = ProcessInfo.processInfo.environment
        // Launched from Finder, PATH doesn't include Homebrew's node/npm.
        env["PATH"] = "/opt/homebrew/bin:/usr/local/bin:" + (env["PATH"] ?? "/usr/bin:/bin")
        process.environment = env
        process.standardInput = FileHandle.nullDevice
        process.standardOutput = log
        process.standardError = log
        do { try process.run() } catch { return "Couldn't run npm: \(error.localizedDescription)" }

        for _ in 0..<120 {
            try? await Task.sleep(nanoseconds: 1_000_000_000)
            if portOpen(game.port) { return nil }
            if !process.isRunning { return "The \(game.name) dev server quit. Log: \(logURL.path)" }
        }
        return "The \(game.name) dev server didn't start within 2 minutes. Log: \(logURL.path)"
    }
}
