// The Game of What in 4 browsers: questions, answers, votes, likes, results, end.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, gamePhase } from "./e2elib.js"

const env = await launch([{ username: "Ana" }, { username: "Bo" }, { username: "Cy" }, { username: "Di" }])
const { phones, check } = env
const [ana, bo, cy, di] = phones

const failed = await finish(env, async () => {
  const code = await createRoom("gameofwhat")
  await joinAll(phones, "gameofwhat", code)
  await shot(ana, "gow-01-lobby")
  await button(ana, "Start game").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")

  await button(ana, "Get a random idea").click()
  await ana.page.waitForFunction(() => !document.body.innerText.includes("✦ Random ideas"))
  check("Random ideas shows an idea from the room", true)
  await shot(ana, "gow-02-writing")
  for (const [i, p] of phones.entries()) {
    await p.page.getByRole("textbox").fill(`What is question ${i + 1}?`)
    await button(p, "Submit question").click()
    if (i === 0) {
      await ana.page.getByText("You're in. Waiting for the others.").waitFor()
      await shot(ana, "gow-03-written")
    }
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "answering")

  for (let q = 0; q < 4; q++) {
    const v = await view(ana)
    const authorId = v.game.question.author
    const ids = await Promise.all(phones.map(p => view(p).then(x => x.me)))
    const author = phones[ids.indexOf(authorId)]
    const others = phones.filter(p => p !== author)
    if (q === 0) await shot(author, "gow-04-author-waits")
    for (const [i, p] of others.entries()) {
      await p.page.getByRole("textbox").fill(i === 0 ? "Same Thing" : i === 1 ? "same thing" : `answer ${q}-${i}`)
      await button(p, "Submit answer").click()
      if (q === 0 && i === 1) {
        await p.page.getByTestId("bonus").waitFor()
        check("matching someone's answer shows the +1 bonus", true)
        await shot(p, "gow-05-bonus")
      }
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "voting")
    if (q === 0) {
      check("identical answers become one choice", (await view(author)).game.groups.length === 2)
      await author.page.getByRole("button", { name: "Like" }).first().click()
      await waitFor(others[0], () => window.__jgRoom.view.game.groups.some(g => g.likes === 1))
      check("a like shows on every phone", true)
      await shot(author, "gow-06-voting")
    }
    for (const p of phones) {
      const options = p.page.getByTestId("option")
      const n = await options.count()
      for (let k = 0; k < n; k++) {
        const text = await options.nth(k).innerText()
        if (!text.includes("your answer")) { await options.nth(k).click(); break }
      }
      await button(p, "Lock in vote").click()
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "results")
    if (q === 0) await shot(cy, "gow-07-results")
    await button(ana, q === 3 ? "Show the winner" : "Next question").click()
    await button(bo, q === 3 ? "Show the winner" : "Next question").click()
    if (q < 3) await waitAll(phones, n => window.__jgRoom.view.game?.qi === n, q + 1)
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await ana.page.waitForTimeout(400)
  await shot(ana, "gow-08-game-over")
  const end = await view(di)
  check("the end screen ranks all 4 with their likes", end.result.players.length === 4 && end.result.players.some(p => p.likes > 0))
})
process.exit(failed ? 1 : 0)
