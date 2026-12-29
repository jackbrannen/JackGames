// Measures every screen of every How to Play tutorial at several moments, in
// Safari's engine and Chrome's (Safari's text is wider): no text spills out
// of its box or touches its border, and nothing but people, their hands and their speech bubbles
// crosses the edge of the bordered phone screen. Needs the app running
// (npm run dev, on 3430).
//
//   node tests/tutorial-fit.js          every game
//   ONLY="Drawful,Avalon" node tests/tutorial-fit.js
import { readFileSync } from "node:fs"
import { chromium, webkit } from "playwright"

const BASE = process.env.BASE ?? "http://localhost:3430"
const listed = readFileSync(new URL("./e2e-tutorials.js", import.meta.url), "utf8")
const GAMES = [...listed.matchAll(/\["(\w+)", "([^"]+)"\]/g)].map(m => m[2]).filter(n => !process.env.ONLY || process.env.ONLY.split(",").includes(n))

// Runs in the page: what's wrong with the frame showing now.
const problems = () => {
  const stage = document.querySelector("[data-testid=tutorial-stage]")
  const screen = document.querySelector("[data-testid=tutorial-screen]").getBoundingClientRect()
  const scale = screen.width / 268
  const out = []
  const seen = el => { let o = 1; for (let e = el; e && e !== stage; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o > 0.3 }
  // The nearest box that cuts off what's inside it. Clip (data-clip) cuts on purpose.
  const cutter = el => { for (let e = el; e && e !== stage; e = e.parentElement) if (getComputedStyle(e).overflow === "hidden") return e }
  const solid = el => { const c = getComputedStyle(el).backgroundColor; return c !== "transparent" && c !== "rgba(0, 0, 0, 0)" }
  // How thick a box's own border is, drawn as a border or as an inset ring.
  const rim = el => {
    const c = getComputedStyle(el)
    const ring = c.boxShadow.split(/,(?![^(]*\))/).filter(s => s.includes("inset")).map(s => parseFloat(s.match(/0px 0px 0px ([\d.]+)px/)?.[1] ?? 0))
    return Math.max(0, parseFloat(c.borderLeftWidth) || 0, ...ring)
  }
  const past = (r, box, slack) => Math.max(box.left - r.left, r.right - box.right, box.top - r.top, r.bottom - box.bottom) / scale > slack
  for (const el of stage.querySelectorAll("div, span, img, svg")) {
    if (el.closest("[data-person]") || el.closest("svg") !== null && el.tagName !== "svg" || el.dataset.testid === "tutorial-screen") continue
    const text = [...el.childNodes].filter(n => n.nodeType === 3 && n.data.trim())
    if (!text.length && !solid(el) && el.tagName !== "IMG") continue
    if (!seen(el)) continue
    const range = document.createRange()
    if (text.length) { range.setStartBefore(text[0]); range.setEndAfter(text.at(-1)) }
    const r = text.length ? range.getBoundingClientRect() : el.getBoundingClientRect()
    if (!r.width) continue
    const what = (el.textContent.trim() || el.tagName).slice(0, 40)
    const cut = cutter(el)
    if (cut) {
      const b = cut.getBoundingClientRect()
      if (text.length && !("clip" in cut.dataset) && Math.max(b.left - r.left, r.right - b.right) / scale > 0.5) out.push(`"${what}" is cut off`)
      continue
    }
    if (past(r, screen, 0)) out.push(`"${what}" crosses the screen's edge`)
    for (let e = el; text.length && e && e !== stage; e = e.parentElement) {
      const w = rim(e), b = e.getBoundingClientRect()
      if (w && Math.min(r.left - b.left, b.right - r.right) / scale < w + 2) { out.push(`"${what}" touches its box's border`); break }
    }
    if (text.length) {
      let box = el
      while (box && box !== stage && !solid(box)) box = box.parentElement
      if (box && box !== stage) {
        const b = box.getBoundingClientRect()
        if (Math.max(b.left - r.left, r.right - b.right) / scale > 0) out.push(`"${what}" spills out of its box`)
        if (Math.max(b.top - r.top, r.bottom - b.bottom) / scale > 2) out.push(`"${what}" spills out of the top or bottom of its box`)
      }
    }
  }
  return out
}

let bad = 0
async function check(browser, engine, game) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(BASE)
  await page.getByRole("button", { name: `How to play ${game}`, exact: true }).click()
  await page.getByTestId("tutorial-stage").waitFor()
  // Text comes out a little wider in some browsers than here, so leave room.
  await page.addStyleTag({ content: "[data-testid=tutorial-stage] { letter-spacing: 0.02em }" })
  const total = Number((await page.getByTestId("tutorial-count").innerText()).split(" of ")[1])
  for (let step = 0; step < total; step++) {
    const found = new Map()
    for (const t of [500, 1000, 1700, 2500, 3400, 99999]) {
      const list = await page.evaluate(async ([step, t, fn]) => {
        window.__tutorial = { step, t }
        await new Promise(done => requestAnimationFrame(() => setTimeout(done)))
        return (0, eval)(`(${fn})`)()
      }, [step, t, problems.toString()])
      for (const p of list) if (!found.has(p)) found.set(p, t)
    }
    for (const [p, t] of found) { bad++; console.log(`${engine} · ${game} ${step + 1} at ${t}: ${p}`) }
  }
  await page.close()
}
await Promise.all([[webkit, "Safari"], [chromium, "Chrome"]].map(async ([engine, name]) => {
  const browser = await engine.launch()
  const queue = [...GAMES]
  await Promise.all(Array.from({ length: 3 }, async () => { for (let g; (g = queue.shift());) await check(browser, name, g) }))
  await browser.close()
}))
console.log(bad ? `\n${bad} problems.` : `\nEverything fits in all ${GAMES.length} tutorials.`)
process.exit(bad ? 1 : 0)
