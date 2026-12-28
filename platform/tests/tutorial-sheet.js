// One picture of a whole How to Play tutorial, for checking it by eye: a row
// per screen, at several moments (early, middle, late, its last frame).
// Needs the app running (npm run dev, on 3430).
//
//   GAME="The Game of What" node tests/tutorial-sheet.js
//
// TIMES='[400,1500,99999]' picks the moments, FROM and TO the screens
// (from 1). Saved to /tmp/tutorial-shots/<game>.png (OUT=<dir> to change).
import { mkdirSync } from "node:fs"
import { chromium } from "playwright"

const GAME = process.env.GAME ?? "The Game of What"
const BASE = process.env.BASE ?? "http://localhost:3430"
const OUT = process.env.OUT ?? "/tmp/tutorial-shots"
const times = JSON.parse(process.env.TIMES ?? "[150,1300,2400,99999]")
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 640 } })
page.setDefaultTimeout(5000)
const errors = []
page.on("pageerror", e => errors.push(e.message.split("\n")[0]))
await page.goto(BASE)
await page.getByRole("button", { name: `How to play ${GAME}`, exact: true }).click()
await page.getByTestId("tutorial-stage").waitFor().catch(() => { console.log("It never opened.", ...errors); process.exit(1) })
const total = Number((await page.getByTestId("tutorial-count").innerText()).split(" of ")[1])
const from = Number(process.env.FROM ?? 1), to = Math.min(total, Number(process.env.TO ?? total))
const cells = []
for (let step = from - 1; step < to; step++) {
  for (const t of times) {
    await page.evaluate(([step, t]) => { window.__tutorial = { step, t } }, [step, t])
    await page.waitForTimeout(60)
    cells.push((await page.screenshot({ type: "jpeg", quality: 80, clip: { x: 0, y: 20, width: 390, height: 550 } })).toString("base64"))
  }
}
const cols = times.length * (to - from + 1 > 4 ? 2 : 1)
const sheet = await browser.newPage({ viewport: { width: cols * 250, height: 100 } })
await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},246px);gap:4px;background:#888">${cells.map(c => `<img width=246 src="data:image/jpeg;base64,${c}">`).join("")}`)
await sheet.screenshot({ path: `${OUT}/${GAME.replace(/\W+/g, "-")}.png`, fullPage: true })
await browser.close()
console.log(`${total} screens in ${OUT}/${GAME.replace(/\W+/g, "-")}.png${errors.length ? "\nERRORS " + [...new Set(errors)].join("\n") : ""}`)
