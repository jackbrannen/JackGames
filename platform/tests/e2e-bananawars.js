// Banana Wars in 4 browsers: dragging a word onto the center, the live drag
// on everyone else's phone, a locked word, Done, taps, a group move, an
// island changing hands, a trade, and the end.
import { readFileSync } from "node:fs"
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame, SHOTS } from "./e2elib.js"

const WORDS = JSON.parse(readFileSync(new URL("../data/bananawars-words.json", import.meta.url), "utf8")).words.split(" ")
const dict = new Set(WORDS)

const env = await launch([
  { username: "Ana", team: "Girls" }, { username: "Bo", team: "Boys" },
  { username: "Cleo", team: "Girls" }, { username: "Dan", team: "Boys" },
])
const { phones, check } = env
const [ana, bo, cleo, dan] = phones

const handOf = async p => { const v = await view(p); return v.game.hands[v.me] }
const boardOf = async p => Object.entries((await view(p)).game.board).map(([id, t]) => ({ id, ...t }))
// The longest word these letters spell (2 to `max`), as tile ids in order.
// `start` is a letter already on the board that the word begins with.
function spellFrom(hand, max, { start = "", min = 2 } = {}) {
  let best = null
  for (const w of WORDS) {
    if (w.length > max || w.length < min || (best && w.length <= best.word.length) || !w.startsWith(start)) continue
    const left = hand.slice()
    const ids = []
    for (const l of w.slice(start.length)) {
      const i = left.findIndex(t => t.l === l)
      if (i < 0) break
      ids.push(left.splice(i, 1)[0].id)
    }
    if (ids.length === w.length - start.length) best = { word: w, ids }
  }
  return best
}
const center = async loc => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
const tile = (p, id) => p.page.locator(`[data-tile="${id}"]`)
// Where a board cell is on this phone, from a tile already there.
async function cellAt(p, x, y) {
  return p.page.evaluate(([x, y]) => {
    const svg = document.querySelector("[data-testid=board] svg")
    const m = svg.querySelector("g").getScreenCTM()
    return [m.e + x * 44 * m.a, m.f + y * 44 * m.d]
  }, [x, y])
}
async function dragTo(p, from, to, { hold } = {}) {
  await p.page.mouse.move(...from)
  await p.page.mouse.down()
  for (let i = 1; i <= 6; i++) await p.page.mouse.move(from[0] + (to[0] - from[0]) * i / 6, from[1] + (to[1] - from[1]) * i / 6)
  if (hold) await hold()
  await p.page.mouse.up()
}
const dragTile = async (p, id, x, y, opts) => dragTo(p, await center(tile(p, id)), await cellAt(p, x, y), opts)
const landed = (p, id, x, y) => waitFor(p, ([id, x, y]) => { const t = window.__jgRoom.view.game.board[id]; return t && t.x === x && t.y === y }, [id, x, y])
const unselect = p => waitFor(p, () => !document.querySelector("[data-testid=selected]"))

const failed = await finish(env, async () => {
  const code = await createRoom("bananawars")
  await joinAll(phones, "bananawars", code)
  await shot(ana, "bw-01-lobby")
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "play")
  for (const p of phones) await p.page.getByTestId("hand-tile").nth(6).waitFor()
  const start = (await view(ana)).game
  check("each team starts with 30 tiles a player, 7 in a hand", start.count.boys === 60 && start.count.girls === 60 && (await handOf(ana)).length === 7)
  await shot(ana, "bw-02-start")

  // A hand with no vowels can't start; trade until it can.
  let first
  let trades = 0
  while (!(first = spellFrom(await handOf(ana), 4, { min: 3 }))) {
    await tile(ana, (await handOf(ana))[0].id).click()
    await button(ana, "Trade 1 for 3").click()
    trades++
    await waitFor(ana, n => window.__jgRoom.view.game.count.girls === 60 + 2 * n, trades)
  }
  check("Submit only shows when your team has a word waiting", (await ana.page.getByRole("button", { name: "Submit" }).count()) === 0)
  const handBefore = (await handOf(ana)).length
  // The first tile, held: the others see it move, then it snaps to the center.
  await dragTile(ana, first.ids[0], 1, -1, {
    hold: async () => {
      for (const p of [bo, cleo]) await p.page.getByTestId("live-ghost").waitFor({ state: "attached" })
      check("everyone sees a tile while it's being moved", true)
      await shot(bo, "bw-03-live-drag")
      await shot(ana, "bw-04-dragging")
    },
  })
  for (const p of phones) await landed(p, first.ids[0], 0, 0)
  check("the first tile snaps to the center", true)
  for (let i = 1; i < first.ids.length; i++) {
    await dragTile(ana, first.ids[i], i, 0)
    await landed(ana, first.ids[i], i, 0)
  }
  await ana.page.waitForTimeout(300)
  const handAfter = (await view(ana)).game.hands[(await view(ana)).me].length
  check("a hand isn't refilled until it's empty", handAfter === handBefore - first.ids.length, `${handBefore} - ${first.ids.length} → ${handAfter}`)
  check("the center tile has a thick frame", (await ana.page.getByTestId("center-frame").count()) === 1)
  check("the count holds until Done", (await view(ana)).game.count.girls === 60 + 2 * trades)
  await waitAll(phones, id => window.__jgRoom.view.game.board[id]?.s === "locked", first.ids.at(-1))
  await shot(bo, "bw-05-their-locked-word")

  // Bo can't move a locked tile.
  await dragTile(bo, first.ids.at(-1), 0, 4)
  await bo.page.waitForTimeout(500)
  check("the other team can't move a locked tile", (await boardOf(bo)).find(t => t.id === first.ids.at(-1)).y === 0)

  await button(ana, "Submit").click()
  await waitAll(phones, id => window.__jgRoom.view.game.board[id]?.s === "free", first.ids[0])
  check("Done frees the word and lowers the count", (await view(bo)).game.count.girls === 60 + 2 * trades - first.ids.length)
  await ana.page.waitForTimeout(400)
  await shot(ana, "bw-06-done")

  // Bo builds down from the first letter. A selected tile doesn't jump to a
  // tapped spot: tiles move only by dragging.
  const down = []
  const hand = await handOf(bo)
  await tile(bo, hand[0].id).click()
  await bo.page.mouse.click(...await cellAt(bo, 0, 1))
  await bo.page.waitForTimeout(300)
  check("tapping the board doesn't move a selected tile", !(await view(bo)).game.board[hand[0].id])
  for (const t of hand.slice(0, 2)) {
    await dragTile(bo, t.id, 0, down.length + 1)
    down.push(t)
    await landed(bo, t.id, 0, down.length)
  }
  await waitFor(ana, id => window.__jgRoom.view.game.board[id]?.s === "prot", first.ids[0])
  check("the letter holding it to the center is protected", true)
  await bo.page.waitForTimeout(300)
  await shot(bo, "bw-07-building-off-a-word")
  const word = [first.word[0], ...down.map(t => t.l)].join("")
  await button(bo, "Submit").click()
  if (dict.has(word)) await waitFor(bo, id => window.__jgRoom.view.game.board[id].s === "free", down[0].id)
  else {
    await waitFor(bo, () => window.__jgRoom.view.game.bad.length === 3)
    await bo.page.waitForTimeout(300)
    check("a word that isn't one stays locked, outlined", true)
    await shot(bo, "bw-08-not-a-word")
  }

  // Dan builds off in open space: an island, moved as one.
  const dans = (await handOf(dan)).slice(0, 2)
  for (const [i, t] of dans.entries()) {
    await dragTile(dan, t.id, i - 2, -3)
    await landed(dan, t.id, i - 2, -3)
  }
  await waitAll(phones, id => window.__jgRoom.view.game.board[id]?.s === "island", dans[0].id)
  check("a word in open space is an island", true)
  await tile(dan, dans[0].id).click()
  await tile(dan, dans[0].id).click()
  check("a second tap selects the whole island", (await dan.page.getByTestId("selected").count()) === 2)
  await shot(dan, "bw-09-island-selected")
  await dragTile(dan, dans[0].id, -2, -2)
  await landed(cleo, dans[0].id, -2, -2)
  await landed(cleo, dans[1].id, -1, -2)
  check("it all moves together", true)
  check("it stays selected after the drop", (await dan.page.getByTestId("selected").count()) === 2)
  await tile(dan, dans[0].id).click()                  // a tap on the group lets it go
  await unselect(dan)

  // Cleo takes a tile off it, and the whole island.
  const before = (await view(cleo)).game.count
  const tray = await cleo.page.getByTestId("hand").boundingBox()
  await dragTo(cleo, await center(tile(cleo, dans[0].id)), [tray.x + 100, tray.y + tray.height - 12])
  await waitFor(cleo, id => window.__jgRoom.view.game.board[id]?.o === "girls", dans[1].id)
  const after = (await view(cleo)).game.count
  check("taking one tile takes on the whole island", after.girls === before.girls + 2 && after.boys === before.boys - 2, JSON.stringify([before, after]))
  await cleo.page.waitForTimeout(300)
  await shot(cleo, "bw-10-island-taken")
  await button(cleo, "Submit").click()
  await cleo.page.getByText("Fix your island first.").waitFor()
  check("Done waits for the island", true)
  check("the island flashes where it is", (await cleo.page.getByTestId("flash").count()) > 0)
  // Off the board, an arrow points the way to it.
  const bb = await cleo.page.getByTestId("board").boundingBox()
  await cleo.page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2)
  await cleo.page.mouse.wheel(1500, 0)
  await button(cleo, "Submit").click()
  await cleo.page.getByTestId("island-arrow").waitFor()
  check("an arrow points to an island off the board", true)
  await cleo.page.screenshot({ path: `${SHOTS}/bw-10b-island-arrow.png` })
  await cleo.page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2)
  await cleo.page.mouse.wheel(-1500, 0)
  await cleo.page.getByTestId("island-arrow").waitFor({ state: "detached" })

  // Cleo trades the island tile by dragging it onto Trade.
  await dragTo(cleo, await center(tile(cleo, dans[1].id)), await center(cleo.page.getByTestId("trade")))
  await waitFor(cleo, n => window.__jgRoom.view.game.count.girls === n, after.girls + 2)
  check("trading an island tile adds 2", true)
  await cleo.page.waitForTimeout(700)
  await shot(cleo, "bw-11-traded")

  // Letters dropped side by side in the hand join, and a second tap takes both.
  const hand2 = await handOf(cleo)
  const box = await cleo.page.getByTestId("hand").boundingBox()
  const size = (await tile(cleo, hand2[0].id).boundingBox()).width
  const low = box.y + box.height - size / 2 - 2
  const free = box.x + box.width - 2.2 * size
  await dragTo(cleo, await center(tile(cleo, hand2[0].id)), [free, low])
  await cleo.page.waitForTimeout(300)
  const [x0, y0] = await center(tile(cleo, hand2[0].id))
  await dragTo(cleo, await center(tile(cleo, hand2[1].id)), [x0 + size + 6, y0 - 5])
  await cleo.page.waitForTimeout(300)
  const [x1, y1] = await center(tile(cleo, hand2[1].id))
  check("a letter dropped by another is pulled into line", Math.abs(x1 - x0 - size - 1) < 1.5 && Math.abs(y1 - y0) < 1.5, `${x1 - x0}, ${y1 - y0}`)
  {
    // Grabbing one of them lifts both.
    const [gx, gy] = await center(tile(cleo, hand2[0].id))
    await cleo.page.mouse.move(gx, gy); await cleo.page.mouse.down()
    await cleo.page.mouse.move(gx, gy + 40, { steps: 5 })
    const lifted = await cleo.page.evaluate(() => [...document.querySelectorAll("[data-testid=hand-tile]")].filter(el => getComputedStyle(el).visibility === "hidden").length)
    check("grabbing a snapped letter picks up the group, with no ghost left behind", lifted === 2, String(lifted))
    await cleo.page.mouse.move(gx, gy, { steps: 5 }); await cleo.page.mouse.up()
    await cleo.page.waitForTimeout(400)
  }
  await tile(cleo, hand2[0].id).click()
  check("a tap in the hand takes letters snapped together", (await cleo.page.getByTestId("selected").count()) >= 2)
  await tile(cleo, hand2[0].id).click()
  check("a second tap takes just that letter", (await cleo.page.getByTestId("selected").count()) === 1)
  await shot(cleo, "bw-12-hand-group")

  // A short game played to the end: Ana and Bo, with Ana building a
  // staircase of words (each starts on the last one's last letter).
  const code2 = await createRoom("bananawars")
  await joinAll([ana, bo], "bananawars", code2)
  await button(ana, "⚙ Settings").click()
  await button(ana, "20").click()
  await shot(ana, "bw-13-settings")
  await button(ana, "Save").click()
  await bo.page.getByText("20 tiles per player").waitFor()
  await startGame(ana)
  await waitAll([ana, bo], () => window.__jgRoom.view.game?.phase === "play")
  const short = (await view(bo)).game.count
  check("the Tiles per player setting sets each team's tiles", short.boys === 20 && short.girls === 20)
  const act = (action, args) => ana.page.evaluate(([a, b]) => window.__jgRoom.act(a, b), [action, args])
  let at = [0, 0], last = null, across = true
  for (let turn = 0; turn < 150 && (await view(ana)).phase === "playing"; turn++) {
    const hand = await handOf(ana)
    const found = spellFrom(hand, 8, { start: last?.l ?? "", min: 2 })
    if (!found) { await act("trade", { move: { id: hand[0].id } }); continue }
    const step = across ? [1, 0] : [0, 1]
    const skip = last ? 1 : 0
    await act("place", { moves: found.ids.map((id, i) => ({ id, x: at[0] + step[0] * (i + skip), y: at[1] + step[1] * (i + skip) })) })
    await act("done")
    const n = found.word.length - 1
    at = [at[0] + step[0] * n, at[1] + step[1] * n]
    last = { l: found.word.at(-1) }
    across = !across
  }
  await waitAll([ana, bo], () => window.__jgRoom.view.phase === "ended")
  await bo.page.getByText("Girls win!").waitFor()
  await bo.page.waitForTimeout(500)
  check("the first team to run out of tiles wins", (await view(bo)).game.count.girls === 0)
  await bo.page.getByTestId("end-board").waitFor()
  check("the end screen lists the words each team submitted", (await bo.page.locator("[data-testid=end-word][data-team=girls]").count()) > 0)
  check("and each player's letters and swaps", (await bo.page.getByTestId("end-players").textContent()).includes("Ana"))
  const eb = await bo.page.getByTestId("end-board").boundingBox()
  const camBefore = await bo.page.locator("[data-testid=end-board] g[transform]").first().getAttribute("transform")
  await bo.page.mouse.move(eb.x + eb.width / 2, eb.y + eb.height / 2)
  await bo.page.mouse.down(); await bo.page.mouse.move(eb.x + eb.width / 2 + 60, eb.y + eb.height / 2 + 30, { steps: 5 }); await bo.page.mouse.up()
  await bo.page.keyboard.press("Meta+Equal")
  const camAfter = await bo.page.locator("[data-testid=end-board] g[transform]").first().getAttribute("transform")
  check("the end board pans and zooms", camBefore !== camAfter, `${camBefore} → ${camAfter}`)
  await shot(bo, "bw-14-end")
  await bo.page.screenshot({ path: `${SHOTS}/bw-14-end-full.png`, fullPage: true })
})
process.exit(failed ? 1 : 0)
