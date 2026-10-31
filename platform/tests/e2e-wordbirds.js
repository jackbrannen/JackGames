// Browser tests (SPEC 11.3): four separate phone-sized browsers against
// `wrangler dev`. Run: node tests/e2e.js  (BASE and SHOTS env vars optional)
//   1. A full game played through from 4 browsers.
//   2. Sleep/wake: a phone's socket dies silently, the room moves on, the
//      phone wakes and must show the right state within 2 s, no refresh.
//   3. A socket dies mid-phase: "stepped away" and the Options bar show,
//      the vote works, and coming back clears it.
//   4. Play Again and Play something else move all 4 browsers.
//   5. Screenshots of every phase at phone width.
import { chromium } from "playwright"
import { mkdirSync, existsSync } from "node:fs"

const BASE = process.env.BASE ?? "http://127.0.0.1:3433"
const SHOTS = process.env.SHOTS ?? "/tmp/platformbuild/shots"
mkdirSync(SHOTS, { recursive: true })

const PEOPLE = [
  { username: "Alex", firstName: "Alex", lastName: "Test", team: "Boys" },
  { username: "Ben", firstName: "Ben", lastName: "Test", team: "Boys" },
  { username: "Cara", firstName: "Cara", lastName: "Test", team: "Girls" },
  { username: "Dina", firstName: "Dina", lastName: "Test", team: "Girls" },
]

const results = []
function check(name, ok, detail = "") {
  results.push({ name, ok, detail })
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`)
}

// Uses the browser already in Playwright's cache when the bundled one is missing.
const CACHED = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell`
const browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : { executablePath: CACHED })
const phones = []
for (const person of PEOPLE) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await context.addInitScript(p => {
    if (!localStorage.getItem("jackgames:profile")) localStorage.setItem("jackgames:profile", JSON.stringify(p))
  }, { username: person.username, firstName: person.firstName, lastName: person.lastName })
  const page = await context.newPage()
  page.on("pageerror", e => check(`no page errors on ${person.username}'s phone`, false, e.message))
  phones.push({ ...person, context, page })
}
const [alex, ben, cara, dina] = phones
const view = p => p.page.evaluate(() => window.__jgRoom?.view ?? null)
const idOf = async p => (await view(p))?.me
const byId = async id => {
  for (const p of phones) if ((await idOf(p)) === id) return p
  return null
}
const shot = (p, name) => p.page.screenshot({ path: `${SHOTS}/${name}.png` })
const button = (p, name) => p.page.getByRole("button", { name, exact: true })
async function startGame(p) {
  await button(p, "Start game").click()
  await p.page.getByTestId("proposal").getByRole("button", { name: "Start game", exact: true }).click()
}
const tile = (p, label) => p.page.getByTestId("menu").getByRole("button", { name: new RegExp(`${label}$`) })
const waitAll = (fn, arg) => Promise.all(phones.map(p => waitFor(p, fn, arg)))
const waitFor = (p, fn, arg, timeout = 10_000) => p.page.waitForFunction(fn, arg, { timeout })
const gamePhase = (p, phase) => waitFor(p, ph => window.__jgRoom?.view?.game?.phase === ph, phase)

async function playRound(winnerSide = "boy", shots = false) {
  const v = await view(alex)
  const m = v.game.matchups[v.game.round - 1]
  const boy = await byId(m.boy)
  const girl = await byId(m.girl)
  const judge = phones.find(p => p !== boy && p !== girl)
  if (shots) await shot(boy, "02-ready-competitor")
  if (shots) await shot(judge, "03-ready-judge")
  await button(boy, "I'm ready").click()
  await button(girl, "I'm ready").click()
  if (shots) {
    await gamePhase(judge, "countdown")
    await shot(judge, "04-countdown")
  }
  await gamePhase(judge, "cards")
  if (shots) await shot(boy, "05-cards-competitor")
  if (shots) await shot(judge, "06-cards-judge")
  await button(judge, "Round done").click()
  if (shots) await shot(judge, "07-round-done-picker")
  const winner = winnerSide === "boy" ? boy : girl
  await button(judge, winner.username).click()
  await gamePhase(alex, "confirm")
  const agreer = phones.find(p => p !== judge)
  if (shots) await shot(agreer, "08-confirm")
  await button(agreer, "Agree").click()
  await waitFor(alex, r => window.__jgRoom.view.phase !== "playing" || window.__jgRoom.view.game.round !== r, v.game.round)
}

try {
  // ── Setup: create, join from 4 phones ─────────────────────────
  const code = (await (await fetch(`${BASE}/api/create`, { method: "POST", body: JSON.stringify({ gameId: "wordbirds" }) })).json()).code
  for (const p of phones) await p.page.goto(`${BASE}/wordbirds/${code}`)
  await shot(alex, "00-lobby-before-join")
  for (const p of phones) {
    await button(p, `Join ${p.team}`).click()
    await waitFor(p, () => !!window.__jgRoom?.view?.me)
  }
  await waitFor(alex, () => window.__jgRoom.view.players.length === 4)
  await shot(alex, "01-lobby")
  check("all 4 joined, two per side", (await view(alex)).players.map(p => p.team).join() === "boys,boys,girls,girls")

  // ── 1. Full game ──────────────────────────────────────────────
  await startGame(alex)
  await waitAll(() => window.__jgRoom.view.game?.phase === "ready")
  check("start moves every phone into the game", true)
  await playRound("boy", true)
  await waitAll(() => window.__jgRoom.view.game?.scores.boys === 1)
  check("round 1 scored for Boys on every phone", true)

  // Pause, from the Menu.
  await button(cara, "Menu").click()
  await shot(cara, "09-menu")
  await tile(cara, "Pause").click()
  await waitFor(dina, () => !!window.__jgRoom.view.pause)
  await dina.page.getByTestId("paused").waitFor()
  await shot(dina, "10-paused")
  await button(dina, "Resume").click()
  await waitFor(alex, () => !window.__jgRoom.view.pause)
  check("pause shows on every phone and anyone can resume", true)

  // ── 2. Sleep/wake ─────────────────────────────────────────────
  {
    const v = await view(alex)
    const m = v.game.matchups[v.game.round - 1]
    const boy = await byId(m.boy)
    const girl = await byId(m.girl)
    const sleeper = phones.find(p => p !== boy && p !== girl)
    const judge = phones.find(p => p !== boy && p !== girl && p !== sleeper)
    await sleeper.context.setOffline(true)
    await sleeper.page.evaluate(() => window.__jgRoom.simulateDeadSocket())
    await button(boy, "I'm ready").click()
    await button(girl, "I'm ready").click()
    await gamePhase(judge, "cards")
    await button(judge, "Round done").click()
    await button(judge, girl.username).click()
    await gamePhase(judge, "confirm")
    const stale = await view(sleeper)
    check("the sleeping phone really did miss the updates", stale.game.phase === "ready")
    await sleeper.context.setOffline(false)
    const t0 = Date.now()
    await sleeper.page.evaluate(() => window.dispatchEvent(new Event("focus")))
    await sleeper.page.getByTestId("proposal").waitFor({ timeout: 5000 })
    const ms = Date.now() - t0
    check("woken phone shows the current state within 2 s, no refresh", ms <= 2000, `${ms} ms`)
    await button(sleeper, "Agree").click()
    await waitFor(alex, r => window.__jgRoom.view.game?.round !== r, v.game.round)
  }

  // ── 3. Socket dies mid-phase ──────────────────────────────────
  {
    const v = await view(alex)
    const m = v.game.matchups[v.game.round - 1]
    const boy = await byId(m.boy)
    const others = phones.filter(p => p !== boy)
    await boy.page.evaluate(() => window.__jgRoom.simulateDeadSocket())
    const t0 = Date.now()
    await others[0].page.getByTestId("options-bar").waitFor({ timeout: 60_000 })
    check("a dead socket shows as stepped away and raises the Options bar", true, `${Math.round((Date.now() - t0) / 1000)} s after the socket died`)
    check("the bar names who it's waiting for", (await others[0].page.getByTestId("options-bar").innerText()).includes(`Waiting for ${boy.username}`))
    await shot(others[0], "11-options-bar")
    await button(others[0], "Options").click()
    for (const p of others) await p.page.getByTestId("vote").waitFor()
    await shot(others[1], "12-vote")
    check("the vote shows on every phone that's here", true)
    await others[0].page.getByRole("button", { name: new RegExp(`^Wait for ${boy.username}`) }).click()
    await others[1].page.getByRole("button", { name: new RegExp(`^Wait for ${boy.username}`) }).click()
    await waitFor(others[2], () => !window.__jgRoom.view.vote)
    check("'Wait' passes at 50%+ and the bar stays", (await view(others[2])).stuck.includes(m.boy))
    const t1 = Date.now()
    await boy.page.evaluate(() => window.dispatchEvent(new Event("focus")))
    await waitFor(others[0], () => window.__jgRoom.view.stuck.length === 0)
    check("coming back clears the bar", true, `${Date.now() - t1} ms`)
  }

  // ── Late arrival watches the public view (SPEC 13) ───────────
  const eveContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await eveContext.addInitScript(() => localStorage.setItem("jackgames:profile", JSON.stringify({ username: "Eve", firstName: "Eve", lastName: "Test" })))
  const eve = { username: "Eve", context: eveContext, page: await eveContext.newPage() }
  await eve.page.goto(`${BASE}/wordbirds/${code}`)
  await eve.page.getByTestId("watching").waitFor()
  await shot(eve, "16-watching")
  const ev = await view(eve)
  check("a late arrival watches with no seat and no action buttons", ev.me === null && ev.phase === "playing" && (await eve.page.getByRole("button", { name: "Round done" }).count()) === 0)

  // Finish the game.
  for (let i = 0; i < 10 && (await view(alex)).phase === "playing"; i++) await playRound(i % 2 ? "girl" : "boy")
  await alex.page.getByTestId("headline").waitFor()
  await alex.page.waitForTimeout(400)
  await shot(alex, "13-game-over")
  const end = await view(alex)
  check("the game ends after the last matchup", end.phase === "ended" && end.result.teams.boys + end.result.teams.girls === 4)

  // ── 4. Play Again moves all 4 ─────────────────────────────────
  await button(ben, "Play again").click()
  for (const p of phones) await waitFor(p, c => window.__jgRoom?.view?.code && window.__jgRoom.view.code !== c && !!window.__jgRoom.view.me, code)
  const again = await Promise.all(phones.map(view))
  check("Play Again moves all 4 to one new two-word room", new Set(again.map(v => v.code)).size === 1 && /^[A-Z]+$/.test(again[0].code) && again[0].code !== code)
  check("everyone arrives joined, on the same sides", again[0].players.slice(0, 4).map(p => `${p.name}:${p.team}`).join() === "Alex:boys,Ben:boys,Cara:girls,Dina:girls")
  check("the URL follows", alex.page.url().endsWith(`/wordbirds/${again[0].code}`))
  await waitFor(eve, c => window.__jgRoom?.view?.code === c && !!window.__jgRoom.view.me, again[0].code)
  check("the watcher is seated in the new room", (await view(eve)).players.some(p => p.name === "Eve" && p.team === null))
  await eveContext.close()
  await shot(cara, "14-lobby-after-play-again")

  // ── Play something else, from the Menu's Back to lobby vote ───
  check("Start waits until Eve picks a side", (await alex.page.getByTestId("start-status").innerText()) === "Eve needs to pick a side.")
  await button(alex, "Remove Eve").click()
  await button(alex, "Remove player").click()
  await waitFor(alex, () => window.__jgRoom.view.players.length === 4)
  await startGame(alex)
  await gamePhase(alex, "ready")
  await button(alex, "Menu").click()
  await tile(alex, "Lobby").click()
  await button(alex, "Ask everyone").click()
  await dina.page.getByTestId("vote").waitFor()
  await alex.page.getByTestId("vote").getByRole("button", { name: /^Play something else/ }).click()
  await dina.page.getByTestId("vote").getByRole("button", { name: /^Play something else/ }).click()
  await cara.page.getByTestId("picker").waitFor()
  await shot(cara, "15-picker")
  await cara.page.getByTestId("picker").getByRole("button", { name: /Word Birds/ }).click()
  const second = again[0].code
  for (const p of phones) await waitFor(p, c => window.__jgRoom?.view?.code !== c && !!window.__jgRoom?.view?.me, second)
  const elsewhere = await Promise.all(phones.map(view))
  check("Play something else moves all 4, already joined", new Set(elsewhere.map(v => v.code)).size === 1 && elsewhere.every(v => v.phase === "lobby" && v.me))

  // ── Dummy Game (SPEC 10) ──────────────────────────────────────
  await ben.page.goto(`${BASE}/wordbirds`)
  await button(ben, "Dummy game").click()
  await waitFor(ben, () => !!window.__jgRoom?.view?.me)
  const dummy = await view(ben)
  check("Dummy Game auto-joins from the saved profile", dummy.isDummy && dummy.phase === "lobby" && dummy.players.length === 1)
  await shot(ben, "17-dummy-lobby")

  // ── Room not found only when it really isn't there ────────────
  await alex.page.goto(`${BASE}/wordbirds/NOSUCHROOM`)
  await alex.page.getByTestId("not-found").waitFor()
  check("a missing room says 'Room not found.'", true)
} catch (e) {
  check("browser run finished", false, e.message.split("\n")[0])
  for (const p of phones) await p.page.screenshot({ path: `${SHOTS}/failure-${p.username}.png` }).catch(() => {})
} finally {
  await browser.close()
}

const failed = results.filter(r => !r.ok)
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed. Screenshots: ${SHOTS}`)
process.exit(failed.length ? 1 : 0)
