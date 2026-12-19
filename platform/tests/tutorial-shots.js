// Screenshots of a How to Play tutorial at chosen moments, for checking a
// tutorial by eye. Needs the app running (npm run dev, on 3430).
//
//   GAME="Exquisite Corpse" node tests/tutorial-shots.js '[[0,1500],[0,99999],[3,600]]'
//
// Each pair is [screen from 0, ms into its animation]; 99999 is its last
// frame. Shots go to /tmp/tutorial-shots (OUT=<dir> to change), named
// s<screen>-t<ms>.png, at 390 × 844 like a phone.
import { mkdirSync } from "node:fs"
import { chromium } from "playwright"

const GAME = process.env.GAME ?? "First to Worst"
const BASE = process.env.BASE ?? "http://localhost:3430"
const OUT = process.env.OUT ?? "/tmp/tutorial-shots"
const frames = JSON.parse(process.argv[2] ?? "[[0,99999]]")
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
await page.goto(BASE)
await page.getByRole("button", { name: `How to play ${GAME}`, exact: true }).click()
await page.getByTestId("tutorial-stage").waitFor()
for (const [step, t] of frames) {
  // The tutorial player holds this frame still while it's set.
  await page.evaluate(([step, t]) => { window.__tutorial = { step, t } }, [step, t])
  await page.waitForTimeout(150)
  await page.screenshot({ path: `${OUT}/s${String(step + 1).padStart(2, "0")}-t${t}.png` })
}
await browser.close()
console.log(`${frames.length} shots in ${OUT}`)
