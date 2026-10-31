// Decrypto in 4 browsers (2 Boys, 2 Girls): keywords and the code only on
// the right phones, the Encryptor's clues, dragging digits onto the side's
// shared board, a decode, then round 2 with an interception, Next round.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch([
  { username: "Al", team: "Boys" }, { username: "Ben", team: "Boys" },
  { username: "Cat", team: "Girls" }, { username: "Dee", team: "Girls" },
])
const { phones, check } = env
const phoneOf = async id => phones[(await Promise.all(phones.map(view))).findIndex(v => v.me === id)]

async function center(p, sel) {
  const b = await p.page.locator(sel).first().boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
async function drag(p, fromSel, toSel) {
  const a = await center(p, fromSel)
  const b = await center(p, toSel)
  await p.page.mouse.move(a.x, a.y)
  await p.page.mouse.down()
  await p.page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 })
  await p.page.mouse.move(b.x, b.y, { steps: 5 })
  await p.page.mouse.up()
}
// Drags each digit onto its slot, waiting for the room to confirm each.
async function placeCode(p, digits) {
  for (let i = 0; i < 3; i++) {
    await drag(p, `[data-testid=tray] [data-chip="${digits[i]}"]`, `[data-slot="${i}"]`)
    await waitFor(p, ([i, d]) => window.__jgRoom.view.game.board?.[i] === d, [i, String(digits[i])])
  }
}

const failed = await finish(env, async () => {
  const code = await createRoom("decrypto")
  await joinAll(phones, "decrypto", code)
  await shot(phones[0], "dc-01-lobby")
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "clue")

  async function turn(n, { intercept = false } = {}) {
    const v = await view(phones[0])
    const enc = await phoneOf(v.game.encryptor)
    const team = v.game.turnTeam === "boys" ? "Boys" : "Girls"
    const mate = phones.find(p => p !== enc && p.team === team)
    const foe = phones.find(p => p.team !== team)
    const secret = (await view(enc)).game.code
    if (n === 1) {
      check("only the Encryptor's phone holds the code", !!secret && !(await view(mate)).game.code && !(await view(foe)).game.code)
      const fk = Object.keys((await view(foe)).game.keywords)
      check("each phone holds only its own side's keywords", fk.length === 1 && fk[0] !== v.game.turnTeam)
      await shot(enc, "dc-02-encryptor")
      await shot(foe, "dc-03-waiting")
    }
    for (let i = 0; i < 3; i++) await enc.page.getByRole("textbox", { name: `Clue for ${secret[i]}` }).fill(`clue${n}${i}`)
    await button(enc, "Submit clues").click()
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "guess")
    await placeCode(mate, secret)
    await waitFor(enc, d => window.__jgRoom.view.game.board?.[2] === d, String(secret[2]))
    if (n === 1) {
      check("the side's board shows on the Encryptor's phone", true)
      await enc.page.waitForTimeout(500)
      const tops = () => enc.page.locator("[data-chip]").evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().top)))
      const before = await tops()
      const held = await center(mate, `[data-slot="0"] [data-chip="${secret[0]}"]`)
      await mate.page.mouse.move(held.x, held.y)
      await mate.page.mouse.down()
      await mate.page.mouse.move(held.x + 4, held.y + 4)
      await enc.page.getByText(`${mate.username} has it`).waitFor({ timeout: 3000 })
      const during = await tops()
      check("a teammate holding a digit moves nothing on the board", JSON.stringify(during) === JSON.stringify(before), `${before} / ${during}`)
      await shot(enc, "dc-04-held")
      await mate.page.mouse.move(held.x, held.y)
      await mate.page.mouse.up()
      check("the other side never gets the board", (await view(foe)).game.board.every(x => x === null))
      await shot(mate, "dc-04-decode")
      await shot(foe, "dc-05-listen")
    }
    await button(mate, "Lock in decode").click()
    if (n >= 3) {
      const foeMate = phones.find(p => p !== foe && p.team !== team)
      await placeCode(foe, intercept ? secret : [secret[1], secret[0], secret[2]])
      await shot(foeMate, "dc-06-intercept-live")
      await button(foe, "Lock in intercept").click()
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal")
    const o = (await view(phones[0])).game.outcome
    if (n === 1) {
      check("a right decode reads as decoded", o.decoded && !o.intercepted)
      await shot(foe, "dc-07-reveal")
    }
    if (n === 3) {
      check("a right intercept scores an Interception", o.intercepted === intercept)
      await shot(phones[0], "dc-08-reveal-intercept")
    }
    await button(phones[0], "Next round").click()
    await button(phones[2], "Next round").click()
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "clue")
  }

  await turn(1)
  await turn(2)
  await turn(3, { intercept: true })
  const v = await view(phones[0])
  check("round 2 has begun with both sides' clue sheets", v.game.turn === 4 && v.game.history.length === 3)
  await phones[0].page.waitForTimeout(300)
  await shot(phones[0], "dc-09-clue-sheet")
})
process.exit(failed ? 1 : 0)
