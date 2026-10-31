// Copycats in 4 browsers: questions round the ring, the real answer and the
// fakes, the target watching, votes, likes, results, end.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch([{ username: "Ana" }, { username: "Bo" }, { username: "Cy" }, { username: "Di" }])
const { phones, check } = env
const [ana, , cy, di] = phones

const failed = await finish(env, async () => {
  const code = await createRoom("copycats")
  await joinAll(phones, "copycats", code)
  await shot(ana, "cc-01-lobby")
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")

  const ids = await Promise.all(phones.map(p => view(p).then(x => x.me)))
  const nameOf = id => phones[ids.indexOf(id)].username
  const target0 = (await view(ana)).game.myTarget
  await ana.page.getByText(`You're asking ${nameOf(target0)}.`).waitFor()
  check("each phone says who you're asking", true)
  await shot(ana, "cc-02-writing")
  for (const [i, p] of phones.entries()) {
    await p.page.getByRole("textbox").fill(`What is question ${i + 1}?`)
    await button(p, "Submit question").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "answering")

  for (let r = 0; r < 4; r++) {
    const v = await view(ana)
    const target = phones[ids.indexOf(v.game.target)]
    const fakers = phones.filter(p => p !== target)
    if (r === 0) {
      await target.page.getByText("You must answer truthfully.", { exact: false }).waitFor()
      await shot(target, "cc-03-target-answers")
      await shot(fakers[0], "cc-04-faker-writes")
    }
    await target.page.getByRole("textbox").fill(`The truth ${r}`)
    await button(target, "Submit answer").click()
    for (const [i, p] of fakers.entries()) {
      await p.page.getByRole("textbox").fill(i === 0 ? "Same fake" : i === 1 ? "same fake" : `fake ${r}-${i}`)
      await button(p, "Submit answer").click()
      if (r === 0 && i === 0) {
        await target.page.getByTestId("incoming").first().waitFor()
        check("the target watches the fakes come in", true)
        await shot(target, "cc-05-target-watches")
      }
      if (r === 0 && i === 1) {
        await p.page.getByTestId("bonus").waitFor()
        check("matching another fake shows the +1 bonus", true)
      }
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "voting")
    if (r === 0) {
      check("twin fakes become one choice", (await view(target)).game.groups.length === 3)
      await target.page.getByRole("button", { name: "Like" }).first().click()
      await waitFor(fakers[2], () => window.__jgRoom.view.game.groups.some(g => g.likes === 1))
      check("a like shows on every phone", true)
      await shot(fakers[0], "cc-06-voting")
    }
    // Everyone finds the real answer except the last faker.
    for (const [i, p] of fakers.entries()) {
      const pick = i < 2 ? `The truth ${r}` : "Same fake"
      await p.page.getByTestId("option").filter({ hasText: pick }).click()
      await button(p, "Lock in vote").click()
      if (r === 0 && i === 0) {
        await waitFor(target, () => window.__jgRoom.view.game.groups.some(g => g.votes === 1))
        await target.page.getByText("1 vote").waitFor()
        check("the target sees the votes come in", true)
        await shot(target, "cc-07-target-votes")
      }
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "results")
    if (r === 0) {
      await cy.page.getByTestId("real-answer").waitFor()
      const s = (await view(ana)).game.scores
      check("2 points for finding it, 1 a vote plus the twin bonus", s[ids[phones.indexOf(fakers[0])]] === 4 && s[ids[phones.indexOf(fakers[1])]] === 4 && s[ids[phones.indexOf(fakers[2])]] === 0, JSON.stringify(s))
      await shot(cy, "cc-08-results")
    }
    const label = r === 3 ? "See final scores" : "Next round"
    await button(ana, label).click()
    await button(di, label).click()
    if (r < 3) await waitAll(phones, n => window.__jgRoom.view.game?.ri === n && window.__jgRoom.view.game.phase === "answering", r + 1)
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await ana.page.waitForTimeout(400)
  await shot(ana, "cc-09-game-over")
  const end = await view(di)
  check("the end screen ranks all 4 with their likes", end.result.players.length === 4 && end.result.players.some(p => p.likes > 0))
})
process.exit(failed ? 1 : 0)
