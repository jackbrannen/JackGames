// So Clover in 3 browsers: arranging and cluing a board by dragging and
// turning cards, a draft surviving a reload, solving together on one live
// board (holds shown, two people moving cards), a second try with locked
// cards, every board and the co-op end screen.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll } from "./e2elib.js"

const env = await launch([{ username: "Al" }, { username: "Bo" }, { username: "Cy" }])
const { phones, check } = env

// Grab a card off-center (its middle is the ↻ button) and drop it on a target.
async function grab(p, sel) {
  const el = p.page.locator(sel).first()
  await el.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(async e => {
    throw new Error(`can't reach ${sel} on ${p.username}'s phone (${await p.page.locator(sel).count()} found)`)
  })
  const b = await el.boundingBox()
  return { x: b.x + 14, y: b.y + b.height / 2 }
}
async function center(p, sel) {
  const b = await p.page.locator(sel).first().boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
async function drag(p, fromSel, toSel, { release = true } = {}) {
  const a = await grab(p, fromSel)
  const b = await center(p, toSel)
  await p.page.mouse.move(a.x, a.y)
  await p.page.mouse.down()
  await p.page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 })
  await p.page.mouse.move(b.x, b.y, { steps: 5 })
  if (release) await p.page.mouse.up()
}
const g = p => view(p).then(v => v.game)
const phoneOf = async id => phones[(await Promise.all(phones.map(view))).findIndex(v => v.me === id)]

// Solvers put each card of the answer in place and turn it; `wrong` slots
// are left turned one step off.
async function solve(solvers, key, wrong = []) {
  for (let i = 0; i < 4; i++) {
    const p = solvers[i % solvers.length]
    const b = (await g(p)).board
    if (b.locked[i]) continue
    if (b.slots[i]?.card !== key[i].card) {
      const from = b.slots.findIndex(s => s?.card === key[i].card)
      await drag(p, from === -1 ? `[data-cpool] [data-card="${key[i].card}"]` : `[data-cslot="${from}"] [data-card]`, `[data-cslot="${i}"]`)
      await waitFor(p, ([n, c]) => window.__jgRoom.view.game.board.slots[n]?.card === c, [i, key[i].card])
    }
    const want = wrong.includes(i) ? (key[i].rot + 1) % 4 : key[i].rot
    for (let t = 0; t < 4 && (await g(p)).board.slots[i].rot !== want; t++) {
      const before = (await g(p)).board.slots[i].rot
      await p.page.locator(`[data-cslot="${i}"] [data-testid="rotate"]`).click()
      await waitFor(p, ([n, r]) => window.__jgRoom.view.game.board.slots[n].rot !== r, [i, before])
    }
  }
}

const failed = await finish(env, async () => {
  const code = await createRoom("soclover")
  await joinAll(phones, "soclover", code)
  await button(phones[0], "Start game").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")

  for (const [n, p] of phones.entries()) {
    for (let i = 0; i < 4; i++) await drag(p, "[data-cpool] [data-card]", `[data-cslot="${i}"]`)
    if (n === 0) {
      await p.page.locator('[data-cslot="1"] [data-testid="rotate"]').click()
      await shot(p, "sc-01-arranging")
      // The draft survives a reload.
      await p.page.getByLabel("Top clue").fill("zzkeep")
      await p.page.reload()
      await p.page.getByLabel("Top clue").waitFor()
      check("a half-made board survives a reload", (await p.page.getByLabel("Top clue").inputValue()) === "zzkeep" && (await p.page.locator("[data-cslot] [data-card]").count()) === 4)
    }
    for (const [i, leaf] of ["Top", "Right", "Bottom", "Left"].entries()) await p.page.getByLabel(`${leaf} clue`).fill(`zz${p.username}${i}`)
    if (n === 0) await shot(p, "sc-02-clued")
    await button(p, "Submit my board").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "guessing")

  for (let b = 0; b < 3; b++) {
    const v = await g(phones[0])
    const author = await phoneOf(v.board.owner)
    const solvers = phones.filter(p => p !== author)
    const key = (await g(author)).board.key
    if (b === 0) {
      const leaks = await Promise.all(solvers.map(p => g(p).then(x => x.board.key !== undefined)))
      check("the answer never reaches a solver's phone", !leaks.some(Boolean))
      check("the author can't move cards", (await author.page.locator('[data-testid="rotate"]').count()) === 0)
      // A held card shows on the other solver's phone.
      await drag(solvers[0], "[data-cpool] [data-card]", '[data-cslot="0"]', { release: false })
      await solvers[1].page.getByText("Al has it").or(solvers[1].page.getByText(`${solvers[0].username} has it`)).first().waitFor({ timeout: 4000 })
      check("everyone sees who's holding a card", true)
      await shot(solvers[1], "sc-03-someone-holding")
      await solvers[0].page.mouse.up()
      await waitFor(solvers[0], () => !!window.__jgRoom.view.game.board.slots[0])
      await solve(solvers, key, [3])
      await shot(solvers[0], "sc-04-solving")
      await shot(author, "sc-05-author-watching")
      await button(solvers[1], "Submit").click()
      await waitAll(phones, () => window.__jgRoom.view.game.phase === "scored")
      await shot(solvers[0], "sc-06-scored")
      check("three right on the first try", (await g(author)).board.correct.filter(Boolean).length === 3)
      await button(solvers[0], "Try again").click()
      await waitAll(phones, () => window.__jgRoom.view.game.phase === "guessing")
      await solve(solvers, key)
      await button(solvers[0], "Submit second try").click()
    } else {
      await solve(solvers, key)
      await button(solvers[0], "Submit").click()
    }
    await waitAll(phones, () => window.__jgRoom.view.game.phase === "complete")
    if (b === 0) {
      await shot(author, "sc-07-complete")
      check("the second try adds its card to the first three (4 points)", (await g(author)).board.points === 4)
    }
    const label = b === 2 ? "See the final score" : "Next board"
    for (const p of phones.slice(0, 2)) await button(p, label).click()
    if (b < 2) await waitAll(phones, n => window.__jgRoom.view.game?.bi === n && window.__jgRoom.view.game.phase === "guessing", b + 1)
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await phones[0].page.waitForTimeout(400)
  await shot(phones[0], "sc-08-game-over")
  const res = (await view(phones[0])).result
  check("the team total is 4 + 5 + 5", res.coop.title === "14 points", res.coop.title)
  check("the end screen lists every board", (await phones[0].page.getByTestId("board-result").count()) === 3)
})
process.exit(failed ? 1 : 0)
