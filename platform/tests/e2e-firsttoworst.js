// First to Worst in 3 browsers: writing (Personal), ranking, the shared
// list with moves showing on every phone, Ready, the reveal, the end.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch([{ username: "Ana" }, { username: "Bo" }, { username: "Cy" }])
const { phones, check } = env
const [ana] = phones

// Drags a word's row onto spot `to` with the pointer, in small steps.
async function drag(p, word, to, { hold } = {}) {
  const rows = p.page.getByTestId("rank-row")
  const from = await p.page.locator(`[data-testid=rank-row][data-word="${word}"]`).boundingBox()
  const dest = await rows.nth(to).boundingBox()
  const x = from.x + from.width / 2
  await p.page.mouse.move(x, from.y + from.height / 2)
  await p.page.mouse.down()
  const steps = 8
  for (let k = 1; k <= steps; k++) await p.page.mouse.move(x, from.y + from.height / 2 + ((dest.y - from.y) * k) / steps)
  if (hold) await hold()
  await p.page.mouse.up()
}

const failed = await finish(env, async () => {
  const code = await createRoom("firsttoworst")
  await joinAll(phones, "firsttoworst", code)
  await shot(ana, "ftw-01-lobby")
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")

  await ana.page.getByText(/^For (Bo|Cy) · /).first().waitFor()
  check("Personal words say who each is for", true)
  await shot(ana, "ftw-02-writing")
  for (const [i, p] of phones.entries()) {
    const boxes = p.page.getByRole("textbox")
    for (let k = 0; k < 5; k++) await boxes.nth(k).fill(`${p.username} thing ${k + 1}`)
    await button(p, "Submit").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "ranking")
  await shot(ana, "ftw-03-ranking")
  // Ana drags her bottom word to the top before locking in.
  const hand = (await view(ana)).game.myHand
  await drag(ana, hand[4].id, 0)
  await ana.page.waitForTimeout(200)
  const shownTop = await ana.page.getByTestId("rank-row").first().getAttribute("data-word")
  check("dragging reorders your own ranking", shownTop === hand[4].id)
  await button(ana, "Lock it in").click()
  await waitFor(ana, () => !!window.__jgRoom.view.game?.myRanking)
  check("the ranking locked in is the dragged order", (await view(ana)).game.myRanking[0] === hand[4].id)
  for (const p of phones.slice(1)) await button(p, "Lock it in").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "guessing")

  const ids = await Promise.all(phones.map(p => view(p).then(x => x.me)))
  for (let r = 0; r < 3; r++) {
    await waitAll(phones, n => window.__jgRoom.view.game?.phase === "guessing" && window.__jgRoom.view.game.ri === n, r)
    const v = await view(ana)
    const subject = phones[ids.indexOf(v.game.subject)]
    const [x, y] = phones.filter(p => p !== subject)
    const first = v.game.items.find(w => w.id === v.game.guess[3])
    await drag(x, first.id, 0, {
      hold: r === 0 ? async () => {
        await y.page.getByText(`${x.username} is moving this`).waitFor()
        check("while someone holds a word, everyone sees who has it", true)
        // On the other phone the word has slid up to the top spot, under Bo's finger.
        const rows = y.page.getByTestId("rank-row")
        await y.page.waitForTimeout(900)
        const held = await y.page.locator(`[data-testid=rank-row][data-word="${first.id}"]`).boundingBox()
        const top = await rows.nth(0).boundingBox()
        // The list's first row has shifted down a spot; the held word sits where it was.
        const label = await y.page.getByText("First", { exact: true }).boundingBox()
        check("the held word slides live on the other phones", held.y < top.y && held.y > label.y, `held ${Math.round(held.y)}, first row ${Math.round(top.y)}`)
        await shot(y, "ftw-04a-someone-holding")
      } : null,
    })
    await waitFor(y, w => window.__jgRoom.view.game.guess[0] === w, first.id)
    await y.page.getByText(`Moved by ${x.username}`).waitFor()
    if (r === 0) {
      check("a drop shows on every phone with who made it", true)
      await shot(y, "ftw-04-guessing")
      await shot(subject, "ftw-05-subject-quiet")
    }
    await button(x, "Ready").click()
    await button(y, "Ready").click()
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal")
    if (r === 0) {
      const g = (await view(ana)).game
      check("the reveal counts Right and Wrong", g.right + g.wrong === 5)
      await shot(x, "ftw-06-reveal")
    }
    const label = r === 2 ? "See final score" : "Next round"
    await button(phones[0], label).click()
    await button(phones[1], label).click()
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await ana.page.getByText("Everyone's words").waitFor()
  await ana.page.waitForTimeout(400)
  await shot(ana, "ftw-07-game-over")
  const end = await view(ana)
  check("the end screen shows the group's Right and Wrong", /^Right \d+ · Wrong \d+$/.test(end.result.coop.title) && end.result.coop.title.split(/\D+/).filter(Boolean).reduce((a, b) => a + Number(b), 0) === 15)
})
process.exit(failed ? 1 : 0)
