// Things in Rings in 4 browsers (Kai the Knower, Al on Boys, Cat and Dee on
// Girls): the Knower's lobby setup and auto-start, writing, the live shared
// pick, the Knower's ruling, keep going, a miss, the Knower's tools, the
// one-more-turn tie and the end screen.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll } from "./e2elib.js"

const env = await launch([
  { username: "Kai", team: "Boys" }, { username: "Al", team: "Boys" },
  { username: "Cat", team: "Girls" }, { username: "Dee", team: "Girls" },
])
const { phones, check } = env
const [kai, al, cat, dee] = phones
const teamPhones = [al, cat, dee]
const g = p => view(p).then(v => v.game)
const tap = (p, zone) => p.page.getByTestId(`zone-${zone}`).first().dispatchEvent("click")
const activePhone = async () => {
  const s = await g(kai)
  const views = await Promise.all(teamPhones.map(view))
  return teamPhones[views.findIndex(v => s.teams[v.me] === s.active)]
}
const lastN = p => p.page.evaluate(() => window.__jgRoom.view.game.last?.n ?? 0)
async function closeResults(n) {
  for (const p of phones) {
    await waitFor(p, k => window.__jgRoom.view.game?.last?.n === k || window.__jgRoom.view.phase === "ended", n)
    const modal = p.page.getByTestId("result")
    if (await modal.isVisible().catch(() => false)) await modal.getByRole("button", { name: "Continue" }).click()
  }
}
// The active team picks its first word and `zone`; the Knower answers `actual`.
async function turn(zone, actual, { shots = false } = {}) {
  const p = await activePhone()
  // Words only answer taps once this phone knows it's picking time (on the
  // live site a "Try another word" can still be on its way).
  await waitFor(p, () => { const g = window.__jgRoom.view.game; return !g.pending && !g.decision })
  await p.page.getByTestId("hand-word").first().click()
  await tap(p, zone)
  await waitFor(kai, z => window.__jgRoom.view.game.sel?.zone === z && !!window.__jgRoom.view.game.sel?.card, zone)
  if (shots) {
    await shot(p, "tir-07-picking")
    await shot(kai, "tir-08-watching-the-pick")
  }
  await button(p, "Place it").click()
  await kai.page.getByTestId("pending").waitFor()
  await tap(kai, actual)
  if (shots) await shot(kai, "tir-09-knower-ruling")
  const n = (await lastN(kai)) + 1
  await button(kai, "Confirm").click()
  return n
}

const failed = await finish(env, async () => {
  const code = await createRoom("thingsinrings")
  await joinAll(phones, "thingsinrings", code)
  await button(kai, "Be the Knower").click()
  await kai.page.getByLabel("Red ring rule").waitFor()
  for (const [ring, rule, hint] of [["Red", "Fruit", "Food"], ["Green", "Green things", "A colour"], ["Blue", "Animals", "Alive"]]) {
    await kai.page.getByLabel(`${ring} ring rule`).fill(rule)
    await kai.page.getByLabel(`${ring} ring hint`).fill(hint)
  }
  await shot(kai, "tir-01-knower-rules")
  await button(kai, "Lock in rules and hints").click()
  await kai.page.getByText("Starter words (optional)").waitFor()
  await tap(kai, "A")
  await kai.page.getByPlaceholder("Add a word").fill("apple")
  await button(kai, "Add").click()
  await waitFor(kai, () => window.__jgRoom.view.lobby.prefill.length === 1)
  await shot(kai, "tir-02-knower-prefill")
  await shot(al, "tir-03-lobby-player")
  const leak = await Promise.all(teamPhones.map(p => view(p).then(v => JSON.stringify(v).includes("Green things"))))
  check("the rules never reach a team player's phone in the lobby", !leak.some(Boolean))
  check("the lobby has no Start button", !(await button(al, "Start game").isVisible()))
  await button(kai, "I'm ready").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")
  check("the game starts by itself when the Knower is ready", true)

  let w = 0
  for (const p of teamPhones) {
    for (let i = 1; i <= 5; i++) await p.page.getByPlaceholder(`Word ${i}`).fill(`${p.username}${++w}`)
    if (p === al) await shot(al, "tir-04-writing")
    await button(p, "Submit words").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "playing")
  await shot(kai, "tir-05-knower-board")
  await shot(cat, "tir-06-playing")
  const hands = await g(kai)
  check("both teams get equal hands", hands.cards.filter(c => c.owner === "boys").length === hands.cards.filter(c => c.owner === "girls").length)

  // A right guess, keep going, then a miss.
  const first = (await g(kai)).active
  let n = await turn("AB", "AB", { shots: true })
  await closeResults(n)
  check("a right guess offers keep going", await button(await activePhone(), "Try another word").isVisible())
  await shot(await activePhone(), "tir-10-keep-going")
  await button(await activePhone(), "Try another word").click()
  n = await turn("C", "OUTSIDE")
  await waitFor(kai, k => window.__jgRoom.view.game.last?.n === k, n)
  await shot(cat, "tir-11-result")
  await closeResults(n)
  check("a miss after keeping going costs 2 words", (await g(kai)).last.penalty === 2)
  check("the turn passes after a miss", (await g(kai)).active !== first)

  // The Knower's tools: hands of 1 to finish quickly.
  await kai.page.getByRole("button", { name: "Menu" }).click()
  await kai.page.getByText("Knower tools").click()
  await shot(kai, "tir-12-knower-tools")
  for (const t of ["Boys", "Girls"]) {
    for (let i = 0; i < 12 && (await g(kai)).cards.filter(c => c.owner === t.toLowerCase() && !c.zone).length > 1; i++) {
      // Wait for the hand to shrink, not a fixed delay: on the live site an
      // update can take longer than 150 ms, and the loop then tapped once too
      // often (2026-11-13).
      const before = (await g(kai)).cards.filter(c => c.owner === t.toLowerCase() && !c.zone).length
      await kai.page.getByRole("button", { name: `${t}: fewer words` }).click()
      await waitFor(kai, ([team, n]) => window.__jgRoom.view.game.cards.filter(c => c.owner === team && !c.zone).length < n, [t.toLowerCase(), before])
    }
  }
  await kai.page.getByRole("button", { name: "Done" }).click()
  const sizes = (await g(kai)).cards.filter(c => c.owner && !c.zone).length
  check("the Knower can change hand sizes", sizes === 2, String(sizes))
  check("only the Knower has the Knower tools", !(await (async () => {
    await al.page.getByRole("button", { name: "Menu" }).click()
    const has = await al.page.getByText("Knower tools").isVisible()
    await al.page.getByRole("button", { name: "Menu" }).click()
    return has
  })()))

  // The second team misses (its word goes to the board, a penalty word comes
  // in), the first team empties its hand, and the second team ties.
  n = await turn("A", "B")
  await closeResults(n)
  n = await turn("A", "A")
  await closeResults(n)
  check("the other team gets one more turn to tie", (await g(kai)).firstEmpty === first)
  await shot(cat, "tir-12b-one-more-turn")
  n = await turn("B", "B")
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await phones[0].page.waitForTimeout(400)
  await shot(al, "tir-13-game-over")
  const res = (await view(al)).result
  check("a tie when both teams empty their hands", res.winners.length === 2, JSON.stringify(res.winners))
  check("the end screen shows the secret rules", (await al.page.getByTestId("ring-text").count()) === 3)
})
process.exit(failed ? 1 : 0)
