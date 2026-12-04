#!/usr/bin/env node
// Opens N real, controllable Chromium windows for manual multiplayer testing —
// each with its own isolated storage (a separate "player"), sized like a phone,
// and tiled on screen. Replaces manually opening Firefox containers.
//
// Usage:
//   node open-players.js <game> [count] [--url <baseUrl>] [--code <gameCode>]
//                         [--viewport WxH] [--fresh]
//
// <game> is either a name from the port table below (uses its fixed dev port)
// or a full base URL (e.g. https://wordbirds-worker.jackbrannen.workers.dev
// or http://localhost:3491 for a pilot copy not in the table).
// If --code is given, each window opens directly at <baseUrl>/<code>.

const { chromium } = require("playwright")
const { execSync } = require("child_process")
const path = require("path")
const fs = require("fs")

// From DOCS.md → "Local Dev Server Ports". Add a row here when a new game gets one.
const PORTS = {
  codenames: 3401, copycats: 3402, decrypto: 3403, gameofwhat: 3404, samepage: 3405,
  whatonearth: 3406, fishbowl: 3407, reversecharades: 3408, hearingvoices: 3409,
  secretphrase: 3410, alphajam: 3411, avalon: 3412, drawful: 3413, exquisitecorpse: 3414,
  firsttoworst: 3415, jackgames: 3416, mrwhite: 3417, soclover: 3418, soundboard: 3419,
  telestrations: 3420, thingsinrings: 3421, wordbirds: 3422, nominations: 3423,
  overboard: 3424, typecast: 3320, styleguide: 3099,
}

function parseArgs(argv) {
  const args = { count: 4, viewport: "390x844", fresh: false }
  const positional = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--url") args.url = argv[++i]
    else if (a === "--code") args.code = argv[++i]
    else if (a === "--viewport") args.viewport = argv[++i]
    else if (a === "--fresh") args.fresh = true
    else positional.push(a)
  }
  args.game = positional[0]
  if (positional[1]) args.count = parseInt(positional[1], 10)
  return args
}

function resolveBaseUrl(args) {
  if (args.url) return args.url.replace(/\/$/, "")
  if (/^https?:\/\//.test(args.game)) return args.game.replace(/\/$/, "")
  const port = PORTS[args.game?.toLowerCase()]
  if (!port) {
    console.error(`Unknown game "${args.game}". Pass --url <baseUrl> explicitly, or use one of: ${Object.keys(PORTS).join(", ")}`)
    process.exit(1)
  }
  return `http://localhost:${port}`
}

function screenSize() {
  try {
    const out = execSync(`osascript -e 'tell application "Finder" to get bounds of window of desktop'`).toString().trim()
    const [, , w, h] = out.split(", ").map(Number)
    if (w && h) return { width: w, height: h }
  } catch {}
  return { width: 1440, height: 900 } // fallback for non-macOS / headless
}

function tileLayout(count, viewport, screen) {
  const CHROME_W = 16   // window frame padding beyond the viewport
  const CHROME_H = 88   // Chromium's own toolbar/tab-strip height
  const winW = viewport.width + CHROME_W
  const winH = viewport.height + CHROME_H
  const cols = Math.max(1, Math.min(count, Math.floor(screen.width / winW)))
  const positions = []
  for (let i = 0; i < count; i++) {
    const col = i % cols
    const row = Math.floor(i / cols)
    positions.push({ x: col * winW, y: row * winH, winW, winH })
  }
  return positions
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.game) {
    console.error("Usage: node open-players.js <game|url> [count] [--code CODE] [--viewport 390x844] [--fresh]")
    process.exit(1)
  }
  const baseUrl = resolveBaseUrl(args)
  const [vw, vh] = args.viewport.split("x").map(Number)
  const viewport = { width: vw, height: vh }
  const screen = screenSize()
  const layout = tileLayout(args.count, viewport, screen)

  const profilesRoot = path.join(__dirname, ".profiles", args.game.replace(/[^a-z0-9]/gi, "_"))
  if (args.fresh && fs.existsSync(profilesRoot)) fs.rmSync(profilesRoot, { recursive: true, force: true })
  fs.mkdirSync(profilesRoot, { recursive: true })

  const targetUrl = args.code ? `${baseUrl}/${args.code}` : baseUrl
  console.log(`Opening ${args.count} player window(s) at ${targetUrl}`)
  console.log(`Viewport ${vw}x${vh}, tiled ${layout[0] ? Math.ceil(screen.width / layout[0].winW) : 1} cols on a ${screen.width}x${screen.height} screen`)

  const contexts = []
  for (let i = 0; i < args.count; i++) {
    const userDataDir = path.join(profilesRoot, `player-${i + 1}`)
    const pos = layout[i]
    // launchPersistentContext = separate storage AND separate real window,
    // positioned/sized via Chromium's own --window-position/--window-size args.
    const context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
      viewport,
      args: [`--window-position=${pos.x},${pos.y}`, `--window-size=${pos.winW},${pos.winH}`],
    })
    const page = context.pages()[0] || (await context.newPage())
    await page.goto(targetUrl)
    contexts.push(context)
  }

  console.log(`${contexts.length} windows open. Storage persists in tools/open-players/.profiles/${args.game}/ across runs (pass --fresh to wipe). Close the windows or Ctrl+C here when done.`)
  // Keep the process alive as long as any window remains open.
  await Promise.race(contexts.map(c => new Promise(resolve => c.on("close", resolve))))
}

main().catch(e => { console.error(e); process.exit(1) })
