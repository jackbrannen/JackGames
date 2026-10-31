// Fishbowl in 4 browsers (2 Boys, 2 Girls): writing clues in the lobby and
// readying up, a turn with Correct, a swipe and a skip, the clue only on
// the clue-giver's phone, time running out, and the bowl emptying into
// round 2 with the clock carried over.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch([
  { username: "Al", team: "Boys" }, { username: "Ben", team: "Boys" },
  { username: "Cat", team: "Girls" }, { username: "Dee", team: "Girls" },
])
const { phones, check } = env
const phoneOf = async id => phones[(await Promise.all(phones.map(view))).findIndex(v => v.me === id)]

const failed = await finish(env, async () => {
  const code = await createRoom("fishbowl")
  await joinAll(phones, "fishbowl", code)
  for (const p of phones) {
    for (let i = 1; i <= 3; i++) {
      await p.page.getByRole("textbox", { name: "New clue" }).fill(`${p.username} clue ${i}`)
      await button(p, "Add clue").click()
      await waitFor(p, n => window.__jgRoom.view.lobby.mine.length === n, i)
    }
    if (p === phones[0]) {
      await p.page.getByTestId("clue-writer").scrollIntoViewIfNeeded()
      await shot(p, "fb-01-lobby-clues")
    }
    await button(p, "I'm ready").click()
  }
  await waitFor(phones[0], () => window.__jgRoom.view.lobby.ready.length === 4)
  check("other phones only see clue counts", !JSON.stringify(await view(phones[1])).includes("Al clue 1"))
  await shot(phones[1], "fb-02-lobby-ready")
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "ready")
  await phones[0].page.getByTestId("new-round").waitFor()

  let v = await view(phones[0])
  let up = await phoneOf(v.game.turnPlayer)
  check("the Girls go first by default", up.team === "Girls")
  await shot(up, "fb-03-your-turn")
  await shot(phones[0], "fb-04-waiting")
  await button(up, "Start turn").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "turn")
  const clue = (await view(up)).game.clue
  check("only the clue-giver's phone holds the clue", !!clue && (await Promise.all(phones.filter(p => p !== up).map(view))).every(x => !x.game.clue && !JSON.stringify(x).includes(clue.text)))
  await shot(up, "fb-05-clue")
  await shot(phones[0], "fb-06-playing-now")
  await button(up, "Correct").click()
  await waitFor(up, id => window.__jgRoom.view.game.clue?.id !== id, clue.id)
  // A swipe right counts too.
  const card = await up.page.getByTestId("clue-card").boundingBox()
  const before = (await view(up)).game.scores.girls
  await up.page.mouse.move(card.x + card.width / 2, card.y + card.height / 2)
  await up.page.mouse.down()
  await up.page.mouse.move(card.x + card.width / 2 + 160, card.y + card.height / 2, { steps: 8 })
  await up.page.mouse.up()
  await waitFor(up, b => window.__jgRoom.view.game.scores.girls === b + 1, before)
  check("swiping right scores", true)
  await button(up, "Skip · 0/1").click()
  await waitFor(up, () => window.__jgRoom.view.game.skips === 1)
  check("Skip uses up the turn's one skip", await button(up, "Skip · 1/1").isDisabled())
  await button(up, "End early").click()
  await button(up, "End turn").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "ready")
  v = await view(phones[0])
  up = await phoneOf(v.game.turnPlayer)
  check("the Boys go next", up.team === "Boys")

  // The Boys clear the bowl quickly: round 2, same player, clock carried.
  await button(up, "Start turn").click()
  await waitFor(up, () => !!window.__jgRoom.view.game.clue)
  for (let i = 0; i < 20; i++) {
    const c = (await view(up)).game.clue
    if (!c) break
    await button(up, "Correct").click()
    await waitFor(up, id => window.__jgRoom.view.game.clue?.id !== id, c.id)
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.round === 2 && window.__jgRoom.view.game.phase === "ready")
  const v2 = await view(up)
  check("an empty bowl carries the same player into round 2", v2.game.turnPlayer === (await view(up)).me && v2.game.bank > 3000 && v2.game.left === 12)
  await shot(up, "fb-07-carry-on")
  await button(up, "Continue turn").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "turn")
  await up.page.getByRole("button", { name: "Pause" }).click()
  await waitAll(phones, () => !!window.__jgRoom.view.pause)
  check("the clue-giver can pause", true)
  await shot(phones[2], "fb-08-paused")
})
process.exit(failed ? 1 : 0)
