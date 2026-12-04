// Draws the app icon (three phones on an indigo tile) as a 1024px PNG.
// Usage: swift make-icon.swift <out.png>   (build.sh runs this)

import AppKit

let size: CGFloat = 1024
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(size), pixelsHigh: Int(size), bitsPerSample: 8,
                           samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

func hex(_ v: UInt32) -> NSColor {
    NSColor(srgbRed: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255, blue: CGFloat(v & 0xFF) / 255, alpha: 1)
}

// macOS icon grid: an 824px rounded tile centered on a 1024 canvas.
let tile = NSRect(x: 100, y: 100, width: 824, height: 824)
let tilePath = NSBezierPath(roundedRect: tile, xRadius: 185, yRadius: 185)
NSGraphicsContext.saveGraphicsState()
let tileShadow = NSShadow()
tileShadow.shadowColor = NSColor.black.withAlphaComponent(0.35)
tileShadow.shadowOffset = NSSize(width: 0, height: -12)
tileShadow.shadowBlurRadius = 28
tileShadow.set()
hex(0x3B2FB8).setFill()
tilePath.fill()
NSGraphicsContext.restoreGraphicsState()
NSGradient(starting: hex(0x7B6CF6), ending: hex(0x2E2496))!.draw(in: tilePath, angle: -90)

// Three phones, one per player color.
let phoneW: CGFloat = 196, phoneH: CGFloat = 392, gap: CGFloat = 34
let startX = (size - (phoneW * 3 + gap * 2)) / 2
let y = (size - phoneH) / 2 - 8
let screenColors: [UInt32] = [0xFBDF54, 0xFF7A6B, 0x4ED6A8]
for (i, color) in screenColors.enumerated() {
    let frame = NSRect(x: startX + CGFloat(i) * (phoneW + gap), y: y, width: phoneW, height: phoneH)
    NSGraphicsContext.saveGraphicsState()
    let shadow = NSShadow()
    shadow.shadowColor = NSColor.black.withAlphaComponent(0.35)
    shadow.shadowOffset = NSSize(width: 0, height: -10)
    shadow.shadowBlurRadius = 20
    shadow.set()
    hex(0x17142E).setFill()
    NSBezierPath(roundedRect: frame, xRadius: 40, yRadius: 40).fill()
    NSGraphicsContext.restoreGraphicsState()

    let screen = frame.insetBy(dx: 14, dy: 14)
    hex(color).setFill()
    NSBezierPath(roundedRect: screen, xRadius: 28, yRadius: 28).fill()

    // Dynamic-island pill
    hex(0x17142E).setFill()
    NSBezierPath(roundedRect: NSRect(x: frame.midX - 30, y: screen.maxY - 34, width: 60, height: 18), xRadius: 9, yRadius: 9).fill()

    // A "player" avatar and two text lines, so it reads as a game screen
    hex(0x17142E).withAlphaComponent(0.85).setFill()
    NSBezierPath(ovalIn: NSRect(x: screen.midX - 34, y: screen.midY + 10, width: 68, height: 68)).fill()
    NSBezierPath(roundedRect: NSRect(x: screen.minX + 30, y: screen.midY - 36, width: screen.width - 60, height: 18), xRadius: 9, yRadius: 9).fill()
    NSBezierPath(roundedRect: NSRect(x: screen.minX + 50, y: screen.midY - 70, width: screen.width - 100, height: 18), xRadius: 9, yRadius: 9).fill()
}

NSGraphicsContext.current = nil
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
