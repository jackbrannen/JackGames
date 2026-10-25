// Secret Phrase in 4 browsers (2 Boys, 2 Girls): who sees the phrase when,
// both answers, the lockout, the official guess, voting, and every turn.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll } from "./e2elib.js"

const env = await launch([
  { username: "Al", team: "Boys" }, { username: "Ben", team: "Boys" },
  { username: "Cat", team: "Girls" }, { username: "Dee", team: "Girls" },
])
const { phones, check } = env
const phoneOf = async id => phones[(await Promise.all(phones.map(view))).findIndex(v => v.me === id)]
const seesPhrase = p => p.page.getByTestId("phrase").isVisible()

const failed = await finish(env, async () => {
  const code = await createRoom("secretphrase")
  await joinAll(phones, "secretphrase", code)
  await shot(phones[0], "sp-01-lobby")
  await button(phones[0], "Start game").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "answering")

  for (let turn = 0; turn < 4; turn++) {
    const v = await view(phones[0])
    const t = v.game.turn
    const primary = await phoneOf(t.primary)
    const secondary = await phoneOf(t.secondary)
    const guesser = await phoneOf(t.guesser)
    const guessSide = phones.filter(p => p.team.toLowerCase() !== t.team)

    if (turn === 0) {
      await shot(primary, "sp-02-primary-wait")
      await shot(guesser, "sp-03-guesser")
      check("the first answerer can't see the phrase before starting", !(await seesPhrase(primary)))
    }
    await button(primary, `Start my answer (20 seconds)`).click()
    await primary.page.getByTestId("phrase").waitFor()
    if (turn === 0) {
      check("the first answerer sees the phrase once they start", true)
      check("the second answerer can't see it yet", !(await seesPhrase(secondary)))
      const leaks = await Promise.all(guessSide.map(p => view(p).then(x => JSON.stringify(x).includes(`"phrase":`))))
      check("the guessing side's phones are never sent the phrase", !leaks.some(Boolean))
      await guesser.page.getByTestId("timer").waitFor()
      check("everyone sees the answer timer", true)
      await shot(primary, "sp-04-primary-answering")
    }
    await button(primary, "Done answering").click()
    await secondary.page.getByTestId("times-up").waitFor()
    if (turn === 0) await shot(secondary, "sp-05-times-up")
    await button(secondary, "Start my answer (20 seconds)").click()
    await secondary.page.getByTestId("phrase").waitFor()
    await button(secondary, "Done answering").click()
    await button(guesser, "Guess the phrase").waitFor({ timeout: 6000 })
    if (turn === 0) check("the guesser's button appears after the lockout", true)
    await button(guesser, "Guess the phrase").click()
    if (turn === 0) await shot(guesser, "sp-06-official-guess")
    await button(guesser, "Reveal secret phrase").click()
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "confirm")
    if (turn === 0) {
      const all = await Promise.all(phones.map(seesPhrase))
      check("the phrase is revealed to everyone", all.every(Boolean))
    }
    const correct = turn % 2 === 0
    await phones[0].page.getByTestId(correct ? "vote-correct" : "vote-incorrect").click()
    if (turn === 0) {
      await phones[1].page.getByTestId("vote-incorrect").click()
      await phones[1].page.waitForTimeout(300)
      await shot(phones[0], "sp-07-voting")
      await phones[1].page.getByTestId("vote-correct").click()
    } else {
      await phones[1].page.getByTestId(correct ? "vote-correct" : "vote-incorrect").click()
      if (!correct) await phones[2].page.getByTestId("vote-incorrect").click()
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "result")
    const r = await view(phones[0])
    check(`turn ${turn + 1} counts as ${correct ? "correct" : "incorrect"}`, r.game.outcome === correct)
    if (turn === 0) await shot(phones[0], "sp-08-result")
    const label = turn === 3 ? "See the final score" : "Next turn"
    for (const p of phones.slice(0, 2)) await button(p, label).click()
    if (turn < 3) await waitAll(phones, n => window.__jgRoom.view.game?.ti === n && window.__jgRoom.view.game.phase === "answering", turn + 1)
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await phones[0].page.waitForTimeout(400)
  await shot(phones[0], "sp-09-game-over")
  const res = (await view(phones[0])).result
  check("the end screen shows both sides' scores", res.teams.boys + res.teams.girls === 2, JSON.stringify(res.teams))
})
process.exit(failed ? 1 : 0)
