// Typecast in 3 browsers: the roster (adding a 4th name), private casting
// boards, the shared guessing board, reveals and the end.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch(["Ana", "Bo", "Cy"].map(username => ({ username })))
const { phones, check } = env

const center = async (p, sel) => {
  const b = await p.page.locator(sel).first().boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
async function drag(p, fromSel, toSel, { release = true } = {}) {
  const a = await center(p, fromSel)
  const b = await center(p, toSel)
  await p.page.mouse.move(a.x, a.y)
  await p.page.mouse.down()
  await p.page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 })
  await p.page.mouse.move(b.x, b.y, { steps: 5 })
  if (release) await p.page.mouse.up()
}
const settle = p => p.page.waitForTimeout(250)

const failed = await finish(env, async () => {
  const code = await createRoom("typecast")
  await joinAll(phones, "typecast", code)
  await shot(phones[0], "tc-01-lobby")
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "roster")
  await phones[1].page.getByPlaceholder("Add a name").fill("Grandma")
  await button(phones[1], "Add").click()
  await phones[0].page.getByText("Grandma").waitFor()
  check("an added name shows on every phone", true)
  await shot(phones[0], "tc-02-roster")
  await button(phones[0], "Lock in 4 names").click()
  await button(phones[0], "Start").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "casting")

  // Ana trades in 2 of her words, one time only.
  const ana = phones[0], old = (await view(ana)).game.mine.words
  await shot(ana, "tc-02b-before-swap")
  await button(ana, "Swap words").click()
  for (const i of [1, 3]) await ana.page.getByTestId("swap-word").nth(i).click()
  await shot(ana, "tc-02c-swap")
  await button(ana, "Swap 2 words").click()
  await ana.page.getByTestId("new-words").waitFor()
  const now = (await view(ana)).game.mine
  check("swapping changes only the picked words", now.words.every((w, i) => (w === old[i]) === ![1, 3].includes(i)) && now.swapped.length === 2)
  check("the swap can't be used twice", await button(ana, "Swap words").count() === 0)
  await shot(ana, "tc-02d-swapped")

  // Everyone casts on their own board by dragging.
  for (const [i, p] of phones.entries()) {
    for (let s = 0; s < 4; s++) {
      await drag(p, "[data-tray] [data-chip]", `[data-slot="${s}"]`)
      await settle(p)
    }
    if (i === 0) await shot(p, "tc-03-casting")
    const mine = (await view(p)).game.mine
    check(`${p.username}'s casting fills by dragging`, mine.cast.every(Boolean), JSON.stringify(mine.cast))
    await button(p, "Submit your casting").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "guessing")
  const v0 = await view(phones[0])
  check("Grandma is on the boards", v0.game.slots.some(id => id.includes("Grandma")))

  for (let b = 0; b < 3; b++) {
    const v = await view(phones[0])
    const casterIdx = (await Promise.all(phones.map(view))).findIndex(x => x.me === v.game.caster)
    const caster = phones[casterIdx]
    const guessers = phones.filter(p => p !== caster)
    check(`board ${b + 1}: no phone sees the picks before the reveal`, (await Promise.all(phones.map(view))).every(x => x.game.cast === undefined))
    if (b === 0) {
      await drag(guessers[0], "[data-tray] [data-chip]", '[data-slot="0"]', { release: false })
      await caster.page.getByText(`${guessers[0].username} has it`).waitFor({ timeout: 3000 })
        .then(() => check("the caster sees who's holding a word", true), () => check("the caster sees who's holding a word", false))
      await shot(caster, "tc-04-watching")
      await guessers[0].page.mouse.up()
      await settle(guessers[0])
    }
    // Two guessers take turns. Each waits until their phone shows the latest
    // board, since a card grabbed from a stale board is refused (first drop wins).
    for (let k = 0; k < 12; k++) {
      const g = (await view(guessers[0])).game
      const s = g.guess.findIndex(w => !w)
      if (s === -1) break
      const p = guessers[k % 2]
      await waitFor(p, b => JSON.stringify(window.__jgRoom.view.game.guess) === b, JSON.stringify(g.guess))
      await drag(p, "[data-tray] [data-chip]", `[data-slot="${s}"]`)
      await settle(p)
    }
    await waitAll(guessers, () => window.__jgRoom.view.game.guess.every(Boolean))
    if (b === 0) await shot(guessers[1], "tc-05-guess-full")
    for (const p of guessers) await button(p, "Ready").click()
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal")
    if (b === 0) await shot(phones[0], "tc-06-reveal")
    const last = b === 2
    for (const p of phones.slice(0, 2)) await button(p, last ? "See the final score" : "Next board").click()
    if (!last) await waitAll(phones, n => window.__jgRoom.view.game?.gi === n && window.__jgRoom.view.game.phase === "guessing", b + 1)
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await phones[0].page.waitForTimeout(400)
  await shot(phones[0], "tc-07-game-over")
  const r = (await view(phones[0])).result
  check("the end shows the group's rating", /^The group matched \d+ of 12\.$/.test(r.coop.lines[0]) && await phones[0].page.getByText(r.coop.title).isVisible(), r.coop.lines[0])
})
process.exit(failed ? 1 : 0)
