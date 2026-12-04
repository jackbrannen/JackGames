// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "GameTester",
    platforms: [.macOS(.v14)],
    targets: [.executableTarget(name: "GameTester", path: "Sources")]
)
