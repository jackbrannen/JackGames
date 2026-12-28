// Shared setup for the browser tests: phone-sized browsers with saved
// profiles, room helpers and a PASS/FAIL log.
import { chromium, webkit } from "playwright"
import { mkdirSync, existsSync } from "node:fs"

export const BASE = process.env.BASE ?? "http://127.0.0.1:3433"
export const SHOTS = process.env.SHOTS ?? "/tmp/platformbuild/shots"
// WIDTH=360 runs every script on a narrow phone.
const WIDTH = Number(process.env.WIDTH ?? 390)
// HEIGHT=1180 with WIDTH=820 is an iPad Air held upright.
const HEIGHT = Number(process.env.HEIGHT ?? 844)
mkdirSync(SHOTS, { recursive: true })

const CACHED = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell`

// BROWSER=webkit runs Safari's engine (what Game Tester and iPhones use).
export async function launch(people) {
  const browser = process.env.BROWSER === "webkit"
    ? await webkit.launch()
    : await chromium.launch(existsSync(chromium.executablePath()) ? {} : { executablePath: CACHED })
  const results = []
  const check = (name, ok, detail = "") => {
    results.push({ name, ok })
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`)
  }
  const phones = []
  for (const person of people) phones.push(await phone(browser, person, check))
  overflowCheck = check
  return { browser, phones, check, results }
}

export async function phone(browser, person, check) {
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    // VIDEO=<dir> records each phone (Playwright saves it when the context closes).
    ...(process.env.VIDEO ? { recordVideo: { dir: `${process.env.VIDEO}/${person.username}`, size: { width: WIDTH, height: HEIGHT } } } : {}) })
  await context.addInitScript(p => {
    if (!localStorage.getItem("jackgames:profile")) localStorage.setItem("jackgames:profile", JSON.stringify(p))
  }, { username: person.username, firstName: person.firstName ?? person.username, lastName: person.lastName ?? "Test" })
  const page = await context.newPage()
  page.on("pageerror", e => check(`no page errors on ${person.username}'s phone`, false, e.message))
  return { ...person, context, page, startedAt: Date.now() }
}

export const view = p => p.page.evaluate(() => window.__jgRoom?.view ?? null)
// Every screenshot also checks that nothing pushes the page sideways.
let overflowCheck = null
export async function shot(p, name) {
  const wide = await p.page.evaluate(() => {
    const w = document.documentElement.clientWidth
    const out = [...document.querySelectorAll("body *")].filter(el => {
      const r = el.getBoundingClientRect()
      // An SVG's own viewport clips what's drawn inside it.
      if (el.ownerSVGElement) return false
      return r.width > 0 && (r.right > w + 1 || r.left < -1) && getComputedStyle(el).position !== "fixed"
    })
    return document.documentElement.scrollWidth > w || out.length ? out.slice(0, 3).map(el => `${el.tagName}.${(el.innerText ?? "").slice(0, 30)}`) : null
  })
  if (wide) overflowCheck?.(`nothing wider than the screen on ${name}`, false, wide.join(" | "))
  // FULLPAGE=1 captures below the fold too (end-screen recaps).
  return p.page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: !!process.env.FULLPAGE })
}
export const button = (p, name) => p.page.getByRole("button", { name, exact: true })
export const waitFor = (p, fn, arg, timeout = 10_000) => p.page.waitForFunction(fn, arg, { timeout })
export const waitAll = (phones, fn, arg) => Promise.all(phones.map(p => waitFor(p, fn, arg)))
export const gamePhase = (p, phase) => waitFor(p, ph => window.__jgRoom?.view?.game?.phase === ph, phase)

export async function createRoom(gameId, isDummy = false) {
  const res = await fetch(`${BASE}/api/create`, { method: "POST", body: JSON.stringify({ gameId, isDummy }) })
  return (await res.json()).code
}

// Everyone opens the room and joins (team buttons for side games). Games with
// the "need to be ready" setting are set to everyone, so a script can have
// each phone tap Ready in turn; `share: null` leaves it at the usual number.
export async function joinAll(phones, gameId, code, { share = 1 } = {}) {
  for (const p of phones) await p.page.goto(`${BASE}/${gameId}/${code}`)
  for (const p of phones) {
    await button(p, p.team ? `Join ${p.team}` : "Join").click()
    await waitFor(p, () => !!window.__jgRoom?.view?.me)
  }
  if (share != null && phones.length) {
    await phones[0].page.evaluate(async value => {
      const room = window.__jgRoom
      if ("readyShare" in room.view.settings) await room.act("setSetting", { key: "readyShare", value })
    }, share)
  }
}

export async function finish({ browser, phones, results, check }, run) {
  try {
    await run()
  } catch (e) {
    check("browser run finished", false, e.message.split("\n")[0])
    for (const p of phones) await p.page.screenshot({ path: `${SHOTS}/failure-${p.username}.png` }).catch(() => {})
  } finally {
    await browser.close()
  }
  const failed = results.filter(r => !r.ok)
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed. Screenshots: ${SHOTS}`)
  return failed.length
}

// The room vote: pick a choice, then Vote, which closes the window.
export async function vote(p, choice) {
  const box = p.page.getByTestId("vote")
  await box.or(p.page.getByTestId("vote-bar")).first().waitFor()
  if (!(await box.isVisible())) await p.page.getByTestId("vote-bar").getByRole("button").click()
  await box.getByRole("button", { name: choice }).click()
  await box.getByRole("button", { name: /^(Vote|Change vote)$/ }).click()
}

// A few strokes across the drawing canvas, with the mouse.
export async function scribble(p, n = 3) {
  // Tapping a color below the canvas can scroll the page (on a scaled iPad
  // the canvas, tools and colors don't all fit), leaving the canvas's top
  // under the sticky status bar; bring it back into view first.
  await p.page.getByTestId("canvas").scrollIntoViewIfNeeded()
  const box = await p.page.getByTestId("canvas").boundingBox()
  for (let i = 0; i < n; i++) {
    const y = box.y + box.height * (0.3 + 0.2 * i)
    await p.page.mouse.move(box.x + box.width * 0.2, y)
    await p.page.mouse.down()
    for (let k = 1; k <= 8; k++) await p.page.mouse.move(box.x + box.width * (0.2 + 0.07 * k), y + (k % 2 ? 12 : -12))
    await p.page.mouse.up()
  }
}

// Whether every drawing on the page has loaded from the room.
export const imagesLoaded = p => p.page.evaluate(() => {
  const imgs = [...document.querySelectorAll("img")].filter(i => i.src.includes("/img/"))
  return imgs.length > 0 && imgs.every(i => i.complete && i.naturalWidth > 0)
})

// Start game asks on every phone first (ProposalModal); this taps Start
// game in the footer, then Start game in that confirm.
export async function startGame(p) {
  await button(p, "Start game").click()
  await p.page.getByTestId("proposal").getByRole("button", { name: "Start game", exact: true }).click()
}
