// Overboard in 4 browsers: writing, the shared drag board (live holds,
// refusals, swaps), answering with reactions, the 50% end and the results.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll } from "./e2elib.js"

const env = await launch(["Ana", "Bo", "Cy", "Di"].map(username => ({ username })))
const { phones, check } = env

const center = async (p, sel) => {
  const b = await p.page.locator(sel).first().boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
// A real pointer drag: press, move in steps, release.
async function drag(p, fromSel, toSel, { release = true } = {}) {
  const a = await center(p, fromSel)
  const b = await center(p, toSel)
  await p.page.mouse.move(a.x, a.y)
  await p.page.mouse.down()
  await p.page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 })
  await p.page.mouse.move(b.x, b.y, { steps: 5 })
  if (release) await p.page.mouse.up()
}
const board = p => view(p).then(v => v.game.board)
const settle = p => p.page.waitForTimeout(250)

const failed = await finish(env, async () => {
  const code = await createRoom("overboard")
  await joinAll(phones, "overboard", code)
  await shot(phones[0], "ob-01-lobby")
  await button(phones[0], "Start game").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")
  await shot(phones[0], "ob-02-writing")
  for (const [i, p] of phones.entries()) {
    await p.page.locator("textarea").fill(`What's the ${["smallest", "oddest", "biggest", "deepest"][i]} thing you believe?`)
    await p.page.getByPlaceholder("changing your mind").fill(["small stuff", "odd beliefs", "big ideas", "deep end"][i])
    await p.page.getByTestId("depth-stop").nth(i + 1).click()
    if (i === 3) {
      await p.page.waitForTimeout(400)
      const bg = await p.page.locator("textarea").evaluate(el => getComputedStyle(el).backgroundColor)
      check("the question box takes on the depth color", bg === "rgb(8, 50, 104)", bg)
      await shot(p, "ob-03-writing-deep")
    }
    await button(p, "Lock it in").click()
    if (i === 0) {
      await p.page.getByText("Locked in").waitFor()
      check("locking in shows the waiting screen", true)
    }
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "assigning")
  await shot(phones[1], "ob-04-board")

  // A held chip shows on everyone else's board with the holder's name.
  await drag(phones[0], '[data-tray] [data-chip]', '[data-slot="0"]', { release: false })
  await phones[1].page.getByText("Ana has it").waitFor({ timeout: 3000 }).then(() => check("everyone else sees who's holding a chip", true), () => check("everyone else sees who's holding a chip", false))
  await shot(phones[1], "ob-05-held")
  await phones[0].page.mouse.up()
  await settle(phones[0])

  // Fill the board by dragging, trying each tray chip on each empty spot.
  // Refused drops (someone's own question) spring back with a toast.
  let refused = false
  for (let round = 0; round < 12; round++) {
    const b = await board(phones[0])
    const empty = b.findIndex(c => c == null)
    if (empty === -1) break
    const tray = await phones[0].page.locator("[data-tray] [data-chip]").evaluateAll(els => els.map(e => e.dataset.chip))
    let placed = false
    for (const chip of tray) {
      const p = phones[round % phones.length]
      await drag(p, `[data-chip="${chip}"]`, `[data-slot="${empty}"]`)
      await settle(p)
      if ((await board(phones[0]))[empty] === chip) { placed = true; break }
      refused = true
    }
    if (!placed) {
      // The last chip is that spot's own question: drop it on a filled spot to swap.
      const chip = tray[0]
      const b2 = await board(phones[0])
      for (let j = 0; j < b2.length && !placed; j++) {
        if (b2[j] == null) continue
        await drag(phones[0], `[data-chip="${chip}"]`, `[data-slot="${j}"]`)
        await settle(phones[0])
        placed = (await board(phones[0]))[j] === chip
      }
    }
  }
  const full = (await board(phones[0])).every(Boolean)
  check("the board fills by dragging", full)
  // Drop a chip back onto the spot whose owner wrote it, found by elimination:
  // a placed chip refused on a spot is that spot's owner's question.
  if (!refused) {
    const b = await board(phones[0])
    for (let j = 1; j < b.length && !refused; j++) {
      await drag(phones[0], '[data-slot="0"] [data-chip]', `[data-slot="${j}"]`)
      await settle(phones[0])
      const now = await board(phones[0])
      if (now[0] === b[0]) refused = true
      else { await drag(phones[0], `[data-slot="${j}"] [data-chip]`, '[data-slot="0"]'); await settle(phones[0]) }
    }
  }
  check("dropping someone's own question is refused", refused)
  await waitAll(phones, n => window.__jgRoom.view.game.board.every(Boolean), null)
  check("every phone shows the same board", new Set(await Promise.all(phones.map(p => board(p).then(JSON.stringify)))).size === 1)
  await shot(phones[2], "ob-06-board-full")

  // A swap between two filled spots, then everyone readies; a change un-readies.
  await button(phones[0], "Ready").click()
  await waitFor(phones[0], () => window.__jgRoom.view.game.ready.length === 1)
  let swapped = false
  for (const [i, j] of [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]) {
    const before = await board(phones[1])
    await drag(phones[1], `[data-slot="${i}"] [data-chip]`, `[data-slot="${j}"]`)
    await settle(phones[1])
    const after = await board(phones[1])
    if (after[i] === before[i]) continue
    swapped = after[i] === before[j] && after[j] === before[i]
    break
  }
  check("a drop on a filled spot swaps them", swapped)
  await phones[0].page.getByText("The board changed.").waitFor({ timeout: 3000 }).then(() => check("a change un-readies everyone and says why", true), () => check("a change un-readies everyone and says why", false))
  await shot(phones[0], "ob-07-changed")
  for (const p of phones) {
    if (!(await view(p)).game.ready.includes((await view(p)).me)) await button(p, "Ready").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "answering")
  check("everyone ready starts the answering", true)
  await shot(phones[0], "ob-08-answering")
  const leak = await Promise.all(phones.map(p => view(p).then(v => JSON.stringify(v).includes('"author"'))))
  check("no phone is ever told who wrote which question", !leak.some(Boolean))

  // Reactions float on every phone and add up for the end.
  const react = phones[0].page.getByRole("button", { name: "React ❤️" }).first()
  for (let i = 0; i < 5; i++) await react.click()
  await phones[1].page.waitForFunction(() => document.querySelectorAll('[data-testid="react"] span[aria-hidden]').length > 0, null, { timeout: 3000 })
    .then(() => check("reactions float up on everyone else's phone", true), () => check("reactions float up on everyone else's phone", false))
  await shot(phones[1], "ob-09-floats")
  const firstAnswerer = (await view(phones[0])).game.cards[0].answerer

  await button(phones[0], "End game").click()
  await shot(phones[0], "ob-10-end-confirm")
  await button(phones[0], "Yes, end game").click()
  await phones[0].page.getByText(/Ending once 1 more taps End game/).waitFor()
  check("one tap of 4 doesn't end it", (await view(phones[1])).phase === "playing")
  await button(phones[1], "End game").click()
  await button(phones[1], "Yes, end game").click()
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await phones[0].page.waitForTimeout(400)
  await shot(phones[0], "ob-11-game-over")
  const card = (await view(phones[2])).game.cards.find(c => c.answerer === firstAnswerer)
  check("the end screen shows the reaction tally", card.reactions["❤️"] === 5, JSON.stringify(card.reactions))
  check("the ❤️ ×5 tally is on screen", await phones[2].page.getByText("×5").first().isVisible())
})
process.exit(failed ? 1 : 0)
