// Nominations in 6 browsers: writing, picking, a round, the reveal, the end.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll } from "./e2elib.js"

const env = await launch(["Ana", "Bo", "Cy", "Di", "Ed", "Flo"].map(username => ({ username })))
const { phones, check } = env
const ids = () => Promise.all(phones.map(p => view(p).then(v => v.me)))

const failed = await finish(env, async () => {
  const code = await createRoom("nominations")
  await joinAll(phones, "nominations", code)
  await shot(phones[0], "nom-01-lobby")
  await button(phones[0], "Start game").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")
  await shot(phones[0], "nom-02-writing")
  for (const [i, p] of phones.entries()) {
    await p.page.getByRole("textbox").fill(`Most likely to do thing ${i + 1}`)
    await button(p, "Submit superlative").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "assigning")
  await shot(phones[0], "nom-03-role")
  for (const [i, p] of phones.entries()) {
    await p.page.getByRole("button", { name: i % 2 ? /^Bluffer/ : /^Truth-teller/ }).click()
    await p.page.getByRole("button", { name: /^Play as / }).click()
    for (let k = 0; k < 2; k++) {
      const v = await view(p)
      if (v.game.phase !== "assigning") break
      const pending = (v.game.own?.role === "truthteller" && !v.game.own.pick) || (v.game.partner && !v.game.partner.pick)
      if (!pending) break
      await p.page.getByText(/^Superlative [12] of 2$/).waitFor()
      if (i === 0 && k === 1) await shot(p, "nom-04-second-pick")
      const names = phones.filter(q => q !== p).map(q => q.username)
      const picks = () => { const g = window.__jgRoom.view.game; return JSON.stringify([g.phase, g.own?.pick, g.partner?.pick]) }
      const before = await p.page.evaluate(picks)
      await button(p, names[k]).click()
      await button(p, `Pick ${names[k]}`).click()
      await waitFor(p, b => { const g = window.__jgRoom.view.game; return JSON.stringify([g.phase, g.own?.pick, g.partner?.pick]) !== b }, before)
    }
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "voting")
  check("round 1 starts on its own once everyone has picked", true)

  for (let r = 0; r < 6; r++) {
    const views = await Promise.all(phones.map(view))
    const speakers = views[0].game.round.speakers
    const me = await ids()
    const voters = phones.filter((p, i) => !speakers.includes(me[i]))
    const speakerPhones = phones.filter((p, i) => speakers.includes(me[i]))
    if (r === 0) {
      const leaks = views.filter((v, i) => !speakers.includes(me[i])).some(v => JSON.stringify(v.game.round).includes('"bluffer"'))
      check("voters' phones don't know who's bluffing", !leaks)
      await button(speakerPhones[0], "Show who you argue for").click()
      await speakerPhones[0].page.getByTestId("target").waitFor()
      await shot(speakerPhones[0], "nom-05-speaker")
      await shot(voters[0], "nom-06-vote")
    }
    for (const p of voters) {
      const speakerName = (await view(phones[0])).players.find(x => x.id === speakers[0]).name
      await button(p, speakerName).click()
      await button(p, `Vote for ${speakerName}`).click()
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal")
    if (r === 0) await shot(voters[0], "nom-07-reveal")
    const label = r === 5 ? "See the final score" : "Next round"
    for (const p of phones.slice(0, 3)) await button(p, label).click()
    if (r < 5) await waitAll(phones, n => window.__jgRoom.view.game?.ri === n && window.__jgRoom.view.game.phase === "voting", r + 1)
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await phones[0].page.waitForTimeout(400)
  await shot(phones[0], "nom-08-game-over")
  check("the end screen ranks all 6 and shows round by round", (await view(phones[0])).result.players.length === 6 && await phones[0].page.getByText("Round by round").isVisible())
})
process.exit(failed ? 1 : 0)
