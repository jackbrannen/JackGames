// npm run dev: the app on 3430 with hot reload and the rooms on 3433. Game
// Tester runs this too. Only uses Node's built-ins, because the packages live
// in /tmp/platformbuild (out of Dropbox) and a restart wipes them.
import { execSync, spawn } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"
import { connect } from "node:net"

const BUILD = "/tmp/platformbuild"
const PKG = `${BUILD}/pkg`
const run = cmd => execSync(cmd, { stdio: "inherit" })
const portOpen = port => new Promise(done => {
  const s = connect(port, "127.0.0.1")
  s.on("connect", () => { s.destroy(); done(true) })
  s.on("error", () => done(false))
})

for (const dir of [PKG, `${BUILD}/dist`, `${BUILD}/wrangler`, `${BUILD}/shots`]) mkdirSync(dir, { recursive: true })
const lockChanged = !existsSync(`${PKG}/package-lock.json`) || readFileSync("package-lock.json", "utf8") !== readFileSync(`${PKG}/package-lock.json`, "utf8")
if (lockChanged || !existsSync(`${PKG}/node_modules/.bin/vite`)) {
  for (const f of ["package.json", "package-lock.json"]) copyFileSync(f, `${PKG}/${f}`)
  execSync("npm ci --no-audit --no-fund", { cwd: PKG, stdio: "inherit" })
}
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
