// Faker in 4 browsers: writing, the Agree/Disagree vote, the private news,
// arguing and the faker vote, the reveal, End game, the recap. Then a Dummy
// Game: every field starts filled in, and nothing is sent until tapped.
import { launch, finish, createRoom, joinAll, view, shot, button, waitAll, waitFor, startGame, BASE } from "./e2elib.js"

const env = await launch(["Ana", "Bo", "Cy", "Di"].map(username => ({ username })))
const { phones, check } = env

const failed = await finish(env, async () => {
  const code = await createRoom("faker")
  await joinAll(phones, "faker", code)
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")
  await shot(phones[0], "fak-01-writing")
  for (const [i, p] of phones.entries()) {
    await p.page.getByRole("textbox").fill(`Hot take number ${i + 1}`)
    await button(p, "Submit hot take").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "voting")
  await shot(phones[0], "fak-02-vote")

  for (let r = 0; r < 2; r++) {
    for (const [i, p] of phones.entries()) {
      const side = i % 2 ? "Disagree" : "Agree"
      await button(p, side).click()
      await button(p, `Vote ${side}`).click()
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "arguing")
    const views = await Promise.all(phones.map(view))
    const fakers = views.filter(v => v.game.round.faker)
    check("exactly one phone is told it's the faker", fakers.length === 1)
    const fakerIdx = views.findIndex(v => v.game.round.faker)
    if (r === 0) {
      await phones[fakerIdx].page.getByTestId("assignment").waitFor()
      check("the faker's news says to argue against their vote", /You are the faker\. You will be arguing (Agree|Disagree), against what you actually voted\./.test(await phones[fakerIdx].page.getByTestId("assignment").innerText()))
      await shot(phones[fakerIdx], "fak-03-faker-news")
      await shot(phones[(fakerIdx + 1) % 4], "fak-04-news")
    }
    const fakerName = phones[fakerIdx].username
    for (const [i, p] of phones.entries()) {
      await button(p, "Got it").click()
      if (i === fakerIdx) {
        await p.page.getByText("Wait for the other players to vote.", { exact: true }).waitFor()
        check("the faker has nobody to vote for", (await p.page.getByTestId("option").count()) === 0)
        if (r === 0) await shot(p, "fak-05-faker-waits")
        await button(p, "Okay").click()
        continue
      }
      const target = fakerName
      await button(p, target).click()
      if (r === 0 && i === (fakerIdx + 1) % 4) await shot(p, "fak-05-arguing")
      await button(p, `Vote for ${target}`).click()
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal")
    await phones[0].page.getByTestId("faker").waitFor()
    if (r === 0) {
      await phones[0].page.waitForTimeout(3000)
      await shot(phones[0], "fak-06-reveal")
      check("the reveal names the faker", (await phones[0].page.getByTestId("faker").innerText()).includes(`${fakerName} was the faker`))
      for (const p of phones.slice(0, 2)) await button(p, "Next question").click()
      await waitAll(phones, () => window.__jgRoom.view.game?.ri === 1 && window.__jgRoom.view.game.phase === "voting")
    }
  }
  await button(phones[1], "End game").click()
  // It asks on every phone; someone else goes ahead from the pop-up.
  await phones[2].page.getByTestId("proposal").getByRole("button", { name: "End game", exact: true }).click()
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await phones[0].page.waitForTimeout(400)
  await shot(phones[0], "fak-07-game-over")
  check("the end screen ranks all 4 and lists the 2 rounds played", (await view(phones[0])).result.players.length === 4 && (await phones[0].page.getByTestId("recap-round").count()) === 2)

  // ── Dummy Game (SPEC 10.3) ──
  const dummy = await createRoom("faker", true)
  for (const p of phones) { await p.page.goto(`${BASE}/faker/${dummy}`); await waitFor(p, () => !!window.__jgRoom?.view?.me) }
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")
  const takes = await Promise.all(phones.map(async p => { await p.page.waitForFunction(() => document.querySelector("input,textarea")?.value); return p.page.getByRole("textbox").inputValue() }))
  check("a Dummy Game fills in every hot take", takes.every(t => t.trim().length > 0), takes.join(" | "))
  check("a Dummy Game never submits by itself", (await view(phones[0])).game.phase === "writing" && !(await view(phones[0])).game.myTake)
  await shot(phones[0], "fak-08-dummy-take")
  for (const p of phones) await button(p, "Submit hot take").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "voting")
  const sides = await Promise.all(phones.map(p => p.page.getByRole("button", { name: /^Vote (Agree|Disagree)$/ }).count()))
  check("a Dummy Game picks Agree or Disagree on every phone", sides.every(n => n === 1))
  for (const p of phones) await p.page.getByRole("button", { name: /^Vote (Agree|Disagree)$/ }).click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "arguing")
  for (const p of phones) await button(p, "Got it").click()
  const suspects = await Promise.all(phones.map(p => p.page.getByRole("button", { name: /^Vote for / }).count()))
  check("a Dummy Game picks a suspect on every phone but the faker's", suspects.filter(n => n === 1).length === 3 && (await Promise.all(phones.map(p => button(p, "Okay").count()))).filter(n => n === 1).length === 1)
  await shot(phones[0], "fak-09-dummy-suspect")
})
process.exit(failed ? 1 : 0)
