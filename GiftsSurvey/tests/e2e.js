// Phone-sized browsers playing a whole session against `wrangler dev` on
// 3434 (run `vite build` first). Uses the PRACTICE room and resets it.
// Screenshots go to /tmp/giftsbuild/shots.
import { chromium, devices } from "playwright"
import { existsSync } from "node:fs"
import { homedir } from "node:os"

const BASE = process.env.BASE || "http://localhost:3434"
const CODE = "PRACTICE"
const SHOTS = "/tmp/giftsbuild/shots"
let failures = 0

function check(cond, msg) {
  if (cond) console.log("  ok  " + msg)
  else { failures++; console.log("  FAIL " + msg) }
}

// Playwright's own browser may not be downloaded; fall back to the cached
// headless shell the platform tests use.
const CACHED = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell`
const browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : { executablePath: CACHED })
async function phone(name, { viaCode = false } = {}) {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] })
  const page = await ctx.newPage()
  page.on("pageerror", e => { failures++; console.log(`  FAIL page error on ${name}: ${e.message}`) })
  if (viaCode) {
    await page.goto(BASE + "/")
    await page.fill("[data-testid=code-input]", "practice")
    await page.click("[data-testid=code-submit]")
  } else {
    await page.goto(`${BASE}/${CODE}`)
  }
  await page.getByTestId("name-option").getByText(name, { exact: true }).click()
  await page.getByTestId("status").waitFor()
  return { name, ctx, page }
}
const heading = p => p.page.getByTestId("heading").innerText()
const shot = (p, label) => p.page.screenshot({ path: `${SHOTS}/${label}.png`, fullPage: false })
async function waitHeading(p, re) {
  await p.page.getByTestId("heading").filter({ hasText: re }).waitFor({ timeout: 5000 })
}

await fetch(`${BASE}/api/room/${CODE}/reset`, { method: "POST", headers: { "x-reset-key": process.env.RESET_KEY || "dev" } })

console.log("Joining")
const bad = await browser.newPage()
await bad.goto(BASE + "/")
await bad.fill("[data-testid=code-input]", "NOPE")
await bad.click("[data-testid=code-submit]")
check(/No room/.test(await bad.getByTestId("code-error").innerText()), "a wrong code says so")
await bad.close()

const jack = await phone("Jack")
const leah = await phone("Leah", { viaCode: true })
const jeff = await phone("Jeff")
const miles = await phone("Miles")
await shot(jack, "01-host-picker")
await shot(leah, "02-holding")
check(/Who's up next/.test(await heading(jack)), "Jack gets the picker")
check(/Waiting for Jack/.test(await heading(leah)), "others get the holding screen")

console.log("Round 1: Leah")
await jack.page.getByTestId("pick-option").getByText("Leah", { exact: true }).click()
await jack.page.getByTestId("confirm").click()
await waitHeading(leah, /Sit tight/)
await waitHeading(jeff, /What gifts do you see in Leah/)
await shot(leah, "03-sit-tight")
check((await leah.page.getByTestId("finished-row").count()) === 3, "Leah sees 3 voters")

// Jeff: select two, deselect one, Done shows one.
const jg = jeff.page.getByTestId("gift-option")
await jg.nth(2).click()          // Teaching
await jg.nth(13).click()         // Mercy
await jg.nth(2).click()          // Teaching off
check((await jg.nth(13).getAttribute("aria-pressed")) === "true", "Mercy shows selected")
check((await jg.nth(2).getAttribute("aria-pressed")) === "false", "Teaching deselected")
await jeff.page.mouse.wheel(0, 3000)
await jeff.page.waitForTimeout(300)
const box = await jeff.page.getByTestId("done").boundingBox()
const vh = jeff.page.viewportSize().height
check(box && box.y + box.height <= vh + 1 && box.y > vh - 120, "Done stays fixed at the bottom after scrolling")
await shot(jeff, "04-voting-scrolled")
await jeff.page.evaluate(() => window.scrollTo(0, 0))
await shot(jeff, "05-voting-top")
await jeff.page.getByTestId("done").click()
const list = await jeff.page.getByTestId("confirm-list").innerText()
check(/Mercy/.test(list) && !/Teaching/.test(list), "confirmation lists exactly the selections")
await shot(jeff, "06-confirm")
await jeff.page.getByText("Keep editing").click()
check((await jg.nth(13).getAttribute("aria-pressed")) === "true", "Keep editing keeps the selection")
await jeff.page.getByTestId("done").click()
await jeff.page.getByTestId("confirm").click()
await waitHeading(jeff, /your picks are in/)
await shot(jeff, "07-submitted")
await leah.page.getByTestId("finished-row").filter({ hasText: "Jeff" }).filter({ hasText: "Finished" }).waitFor()
check(true, "Leah's list shows Jeff finished")

// Miles picks something, then reloads: selections are gone, still voting.
await miles.page.getByTestId("gift-option").nth(0).click()
await miles.page.reload()
await waitHeading(miles, /What gifts do you see in Leah/)
check((await miles.page.locator("[aria-pressed=true]").count()) === 0, "rejoin mid-vote starts with nothing selected")
await miles.page.getByTestId("gift-option").nth(2).click()   // Teaching
await miles.page.getByTestId("gift-option").nth(13).click()  // Mercy
await miles.page.getByTestId("done").click()
await miles.page.getByTestId("confirm").click()

// Jack: zero selections.
await jack.page.getByTestId("done").click()
check(/didn't choose anything for Leah/.test(await jack.page.getByTestId("modal").innerText()), "zero selections message")
await shot(jack, "08-confirm-empty")
await jack.page.getByTestId("confirm").click()

await waitHeading(leah, /gifts others see in you/)
await waitHeading(jeff, /gifts we see in Leah/)
const rows = await leah.page.getByTestId("result-row").allInnerTexts()
check(rows.length === 2, `two gifts shown (zero-vote gifts hidden): ${rows.length}`)
check(/Mercy[\s\S]*2 votes/.test(rows[0]) && /Teaching[\s\S]*1 vote$/.test(rows[1]), "ranked with counts on their own line")
check(/Waiting for Jack to move on/.test(await jeff.page.getByTestId("footer-text").innerText()), "non-hosts wait for Jack")
await shot(leah, "09-results-own")
await shot(jack, "10-results-host")

console.log("Round 2: Jeff, with Miles gone and a late joiner")
await jack.page.getByTestId("next").click()
await jack.page.getByTestId("had-turn").first().waitFor()
await shot(jack, "11-picker-after-turn")
await miles.ctx.close()
await jack.page.getByTestId("pick-option").getByText("Jeff", { exact: true }).click()
await jack.page.getByTestId("confirm").click()
await waitHeading(jeff, /Sit tight/)
const robyn = await phone("Robyn")
await waitHeading(robyn, /What gifts do you see in Jeff/)
await jeff.page.getByTestId("finished-row").filter({ hasText: "Robyn" }).waitFor()
check(true, "late joiner appears in the who's-finished list")
for (const p of [leah, robyn]) {
  await p.page.getByTestId("gift-option").nth(9).click()   // Faith
  await p.page.getByTestId("done").click()
  await p.page.getByTestId("confirm").click()
}
await jack.page.getByTestId("gift-option").nth(12).click()  // Service
await jack.page.getByTestId("done").click()
await jack.page.getByTestId("confirm").click()
await waitHeading(jack, /your picks are in/)
await shot(jack, "12-host-submitted-controls")
check(/Sit tight/.test(await heading(jeff)), "Miles left without voting, so the round waits")
await jack.page.getByTestId("reveal-now").click()
check(/Miles/.test(await jack.page.getByTestId("modal").innerText()), "reveal-now names who's still voting")
await jack.page.getByTestId("confirm").click()
await waitHeading(jeff, /gifts others see in you/)
const rows2 = await jeff.page.getByTestId("result-row").allInnerTexts()
check(/Faith[\s\S]*2 votes/.test(rows2[0]) && /Service[\s\S]*1 vote$/.test(rows2[1]), "early reveal counts the votes that are in")

console.log("Ending")
await jack.page.getByTestId("next").click()
await jack.page.getByTestId("finish").click()
await jack.page.getByTestId("confirm").click()
await waitHeading(leah, /That's everyone/)
await shot(leah, "13-archive")
check((await leah.page.getByTestId("archive-option").count()) === 2, "archive lists the two who had turns")
await leah.page.getByTestId("archive-option").filter({ hasText: "Jeff" }).click()
await waitHeading(leah, /gifts we see in Jeff/)
await shot(leah, "14-archive-detail")
await leah.page.getByTestId("back").click()
await waitHeading(leah, /That's everyone/)
check(true, "back returns to the name list")

console.log("Rejoin after the end")
// Miles's phone closed earlier, so his name is free for a new phone.
const leah2 = await phone("Miles")
await waitHeading(leah2, /That's everyone/)
check(true, "rejoining lands on the end screen")

console.log("Start over")
await jack.page.getByTestId("me").click()
await jack.page.getByTestId("restart").click()
await shot(jack, "15-restart-confirm")
await jack.page.getByTestId("confirm").click()
await waitHeading(jack, /Who's up next/)
await waitHeading(leah, /Waiting for Jack/)
check((await jack.page.getByTestId("had-turn").count()) === 0, "start over clears everyone's turns")
await leah.page.getByTestId("me").click()
check((await leah.page.getByTestId("restart").count()) === 0, "only Jack sees Start over")

console.log("Switching names")
await leah2.ctx.close()
await leah.page.getByTestId("change-name").click()
await leah.page.getByTestId("name-option").getByText("Taryn", { exact: true }).click()
await waitHeading(leah, /Waiting for Jack/)
const leahRow = jack.page.getByTestId("pick-option").filter({ hasText: /^Leah/ })
await leahRow.filter({ hasText: "not joined" }).waitFor({ timeout: 5000 })
check(true, "the old name shows as not joined after switching")
check((await jack.page.getByTestId("pick-option").filter({ hasText: /^Taryn/ }).filter({ hasText: "not joined" }).count()) === 0, "the new name shows as joined")

// A new phone sees names in use as taken and can't tap them.
const newcomer = await browser.newContext({ ...devices["iPhone 13"] })
const np = await newcomer.newPage()
await np.goto(`${BASE}/${CODE}`)
const jackOpt = np.getByTestId("name-option").filter({ hasText: /^Jack/ })
await jackOpt.getByTestId("name-taken").waitFor({ timeout: 5000 })
check(await jackOpt.isDisabled(), "a name someone is joined as is greyed out")
check(!(await np.getByTestId("name-option").filter({ hasText: /^Leah/ }).isDisabled()), "a released name is free again")
// A phone whose list was out of date: the room turns it away anyway.
await newcomer.close()
const raceCtx = await browser.newContext({ ...devices["iPhone 13"] })
const rp = await raceCtx.newPage()
await rp.goto(`${BASE}/${CODE}`)
await rp.getByTestId("name-option").first().waitFor()
await rp.evaluate(() => localStorage.setItem("gifts:session", JSON.stringify({ code: "PRACTICE", name: "Jack" })))
await rp.reload()
await rp.getByText(/already joined as Jack/).waitFor({ timeout: 5000 })
check(true, "joining as a name in use is refused")
await raceCtx.close()

// A wipe while phones are open keeps them joined, so rounds still wait
// for them.
await fetch(`${BASE}/api/room/${CODE}/reset`, { method: "POST", headers: { "x-reset-key": process.env.RESET_KEY || "dev" } })
await jack.page.getByTestId("pick-option").filter({ hasText: /^Taryn/ }).waitFor()
check((await jack.page.getByTestId("pick-option").filter({ hasText: /^Taryn/ }).filter({ hasText: "not joined" }).count()) === 0, "a reset keeps connected phones joined")

// Same switch, but the phone is offline as it happens, so its "leave" never
// reaches the room. Coming back under the new name must still release Taryn.
await leah.ctx.setOffline(true)
await leah.page.getByTestId("me").click()
await leah.page.getByTestId("change-name").click()
await leah.ctx.setOffline(false)
await leah.page.getByTestId("name-option").getByText("Miles", { exact: true }).click()
await jack.page.getByTestId("pick-option").filter({ hasText: /^Taryn/ }).filter({ hasText: "not joined" }).waitFor({ timeout: 5000 })
check(true, "an offline name change still releases the old name")

await browser.close()
console.log(failures ? `\n${failures} failure(s)` : "\nAll good")
process.exit(failures ? 1 : 0)
