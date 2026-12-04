// npm run dev: the app on 3430 with hot reload and the rooms on 3433. Game
// Tester runs this too. Only uses Node's built-ins, so it can install the
// packages itself when they're missing or the lockfile changed.
import { execSync, spawn } from "node:child_process"
import { existsSync, statSync } from "node:fs"
import { connect } from "node:net"

const run = cmd => execSync(cmd, { stdio: "inherit" })
const portOpen = port => new Promise(done => {
  const s = connect(port, "127.0.0.1")
  s.on("connect", () => { s.destroy(); done(true) })
  s.on("error", () => done(false))
})

// npm ci leaves a copy of the lockfile it installed in node_modules; reinstall
// when package-lock.json is newer than that copy.
const installed = "node_modules/.package-lock.json"
const stale = !existsSync("node_modules/.bin/vite") || !existsSync(installed)
  || statSync("package-lock.json").mtimeMs > statSync(installed).mtimeMs
if (stale) run("npm ci --no-audit --no-fund")
if (!existsSync("dist/index.html")) run("npx vite build")

const servers = []
const start = (cmd, args) => {
  const p = spawn(cmd, args, { stdio: "inherit" })
  p.on("exit", code => { servers.forEach(s => s.kill()); process.exit(code ?? 0) })
  servers.push(p)
}
if (!(await portOpen(3433))) start("npx", ["wrangler", "dev", "--port", "3433"])
if (!(await portOpen(3430))) start("npx", ["vite"])
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => servers.forEach(s => s.kill()))
if (!servers.length) console.log("Both servers are already running.")
