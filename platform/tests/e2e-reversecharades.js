// Reverse Charades in 4 browsers (2 Boys, 2 Girls): clues in the lobby, the
// guesser starting the turn, the clue on the right phones only, Correct and
// Skip from the controller, End early, and the other side's turn.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch([
  { username: "Al", team: "Boys" }, { username: "Ben", team: "Boys" },
  { username: "Cat", team: "Girls" }, { username: "Dee", team: "Girls" },
])
const { phones, check } = env
const phoneOf = async id => phones[(await Promise.all(phones.map(view))).findIndex(v => v.me === id)]

const failed = await finish(env, async () => {
  const code = await createRoom("reversecharades")
  await joinAll(phones, "reversecharades", code)
  for (const p of phones) {
    for (let i = 1; i <= 4; i++) {
      await p.page.getByRole("textbox", { name: "New clue" }).fill(`${p.username} thing ${i}`)
      await button(p, "Add clue").click()
      await waitFor(p, n => window.__jgRoom.view.lobby.mine.length === n, i)
    }
    await button(p, "I'm ready").click()
  }
  await waitFor(phones[0], () => window.__jgRoom.view.lobby.ready.length === 4)
  await shot(phones[0], "rc-01-lobby")
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "start")

  const v = await view(phones[0])
  const guesser = await phoneOf(v.game.guesser)
  const controller = await phoneOf(v.game.controller)
  check("the earliest Boy guesses first, the other Boy controls", guesser.username === "Al" && controller.username === "Ben")
  await shot(guesser, "rc-02-guesser-start")
  await shot(phones[2], "rc-03-other-side-start")
  await button(guesser, "Start turn").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "playing")
  const clue = (await view(controller)).game.clue
  check("the controller sees the clue; the guesser and the other side don't", !!clue
    && !JSON.stringify(await view(guesser)).includes(clue.text)
    && !JSON.stringify(await view(phones[2])).includes(clue.text))
  await shot(controller, "rc-04-controller")
  await shot(guesser, "rc-05-guesser")
  await shot(phones[3], "rc-06-watching")
  await button(controller, "✓ Correct").click()
  await waitFor(guesser, () => window.__jgRoom.view.game.scores.boys === 1)
  check("Correct scores for the side", true)
  await button(controller, "Skip · 0/1").click()
  await waitFor(controller, () => window.__jgRoom.view.game.skips === 1)
  await button(guesser, "End early").click()
  await button(guesser, "End turn").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.team === "girls" && window.__jgRoom.view.game.phase === "start")
  check("End early passes the turn to the Girls", (await phoneOf((await view(phones[0])).game.guesser)).username === "Cat")
  await shot(phones[2], "rc-07-girls-turn")
})
process.exit(failed ? 1 : 0)
