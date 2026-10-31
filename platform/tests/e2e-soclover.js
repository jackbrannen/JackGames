// So Clover in 3 browsers: arranging and cluing a board by dragging and
// turning cards, a draft surviving a reload, solving together on one live
// board (holds shown, two people moving cards), a second try with locked
// cards, every board and the co-op end screen.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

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
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")

  for (const [n, p] of phones.entries()) {
    for (let i = 0; i < 4; i++) await drag(p, "[data-cpool] [data-card]", `[data-cslot="${i}"]`)
    if (n === 0) {
      await p.page.locator('[data-cslot="1"] [data-testid="rotate"]').click()
      await shot(p, "sc-01-arranging")
      // The draft survives a reload.
      const top = p.page.getByTestId("clue-input").first()
      await top.fill("zzkeep")
      await p.page.reload()
      await p.page.getByTestId("clue-input").first().waitFor()
      check("a half-made board survives a reload", (await p.page.getByTestId("clue-input").first().inputValue()) === "zzkeep" && (await p.page.locator("[data-cslot] [data-card]").count()) === 4)
    }
    for (let i = 0; i < 4; i++) await p.page.getByTestId("clue-input").nth(i).fill(`zz${p.username}${i}`)
    if (n === 0) {
      await shot(p, "sc-02-clued")
      // Turning the whole board moves the clues round with it, and back.
      const before = await p.page.getByTestId("clue-input").first().inputValue()
      await button(p, "↻ Turn board").click()
      await p.page.waitForTimeout(700)
      await shot(p, "sc-02b-turned")
      const after = await p.page.getByTestId("clue-input").first().inputValue()
      check("turning the board shows another leaf's clue on top", after !== before, `${before} → ${after}`)
      for (let t = 0; t < 3; t++) { await button(p, "↻ Turn board").click(); await p.page.waitForTimeout(600) }
      check("four turns bring it back", (await p.page.getByTestId("clue-input").first().inputValue()) === before)
    }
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
      // It glides there live: the other phone shows it over the slot it's being dragged to.
      await solvers[1].page.waitForTimeout(900)
      const ghost = await solvers[1].page.getByTestId("remote-card").boundingBox()
      const slot = await solvers[1].page.locator('[data-cslot="0"]').boundingBox()
      const cx = ghost.x + ghost.width / 2, cy = ghost.y + ghost.height / 2
      check("the held card follows the finger on the other phones", cx > slot.x && cx < slot.x + slot.width && cy > slot.y && cy < slot.y + slot.height, `${Math.round(cx)},${Math.round(cy)} vs slot ${Math.round(slot.x)},${Math.round(slot.y)}`)
      await shot(solvers[1], "sc-03-someone-holding")
      await solvers[0].page.mouse.up()
      await waitFor(solvers[0], () => !!window.__jgRoom.view.game.board.slots[0])
      await solve(solvers, key, [3])
      await shot(solvers[0], "sc-04-solving")
      await shot(author, "sc-05-author-watching")
      await button(solvers[1], "Ready").click()
      check("one Ready isn't enough", (await g(phones[0])).phase === "guessing")
      await button(solvers[0], "Ready").click()
      await waitAll(phones, () => window.__jgRoom.view.game.phase === "scored")
      await shot(solvers[0], "sc-06-scored")
      check("three right on the first try", (await g(author)).board.correct.filter(Boolean).length === 3)
      await button(solvers[0], "Try again").click()
      await waitAll(phones, () => window.__jgRoom.view.game.phase === "guessing")
      await solve(solvers, key)
      for (const p of solvers) await button(p, "Ready (second try)").click()
    } else {
      await solve(solvers, key)
      for (const p of solvers) await button(p, "Ready").click()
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
