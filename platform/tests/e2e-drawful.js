// Drawful in 4 browsers: secret prompts, drawing on the canvas (undo, fill),
// the timer sending an unfinished drawing, fake titles, the vote, results
// and the end.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, scribble, imagesLoaded, startGame } from "./e2elib.js"

const env = await launch([{ username: "Ana" }, { username: "Bo" }, { username: "Cy" }, { username: "Di" }])
const { phones, check } = env
const [ana, bo, cy, di] = phones

const failed = await finish(env, async () => {
  const code = await createRoom("drawful")
  await joinAll(phones, "drawful", code)
  await ana.page.evaluate(() => window.__jgRoom.act("setSetting", { key: "drawSeconds", value: 60 }))
  await shot(ana, "df-01-lobby")
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "drawing")

  const prompts = await Promise.all(phones.map(p => view(p).then(v => v.game.myPrompt)))
  check("everyone has their own prompt", new Set(prompts).size === 4 && prompts.every(Boolean))
  check("nobody's view holds another prompt", (await view(bo)).game.myPrompt === prompts[1] && !JSON.stringify(await view(bo)).includes(prompts[0]))
  await shot(ana, "df-02-drawing-blank")
  check("Done drawing waits for a mark", await button(ana, "Draw something first").isDisabled())

  await scribble(ana)
  await button(ana, "Undo").click()
  check("undo takes a stroke back", await button(ana, "Done drawing").isEnabled())
  await button(ana, "Fill").click()
  const box = await ana.page.getByTestId("canvas").boundingBox()
  await ana.page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.42)
  await button(ana, "Draw").click()
  await button(ana, "Color #E53935").click()
  await scribble(ana, 1)
  await shot(ana, "df-03-drawing")
  for (const p of [ana, bo, cy]) {
    if (p !== ana) await scribble(p)
    await button(p, "Done drawing").click()
  }
  await ana.page.getByText("You're in. Waiting for the others.").waitFor()
  await shot(ana, "df-04-waiting")
  // Di draws but never taps Done: the timer sends it.
  await scribble(di)
  await Promise.all(phones.map(p => waitFor(p, () => window.__jgRoom.view.game?.phase === "guessing", null, 80_000)))
  check("the timer sent the unfinished drawing", (await view(ana)).game.total === 4)

  const ids = await Promise.all(phones.map(p => view(p).then(x => x.me)))
  for (let r = 0; r < 4; r++) {
    await waitAll(phones, n => window.__jgRoom.view.game?.phase === "guessing" && window.__jgRoom.view.game.di === n, r)
    const v = await view(ana)
    const artist = phones[ids.indexOf(v.game.artist)]
    const guessers = phones.filter(p => p !== artist)
    await waitFor(artist, () => [...document.querySelectorAll("img")].some(i => i.complete && i.naturalWidth > 0))
    check(`drawing ${r + 1} loads from the room`, await imagesLoaded(artist))
    if (r === 0) {
      await artist.page.getByText("Watch the fake titles come in.").waitFor()
      await shot(artist, "df-05-artist-guessing")
      await shot(guessers[0], "df-06-guessing")
    }
    for (const [i, p] of guessers.entries()) {
      await p.page.getByRole("textbox").fill(i < 2 ? "twin fake" : `fake ${r}`)
      await button(p, "Submit").click()
      if (r === 0 && i === 1) {
        await p.page.getByTestId("bonus").waitFor()
        check("matching another fake shows the +1 bonus", true)
      }
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "voting")
    const groups = (await view(artist)).game.groups
    check(`drawing ${r + 1}: the twin fakes are one choice`, groups.length === 3)
    if (r === 0) await shot(guessers[0], "df-07-voting")
    const real = prompts[phones.indexOf(artist)]
    for (const [i, p] of guessers.entries()) {
      const pick = i === 2 ? "Twin fake" : real
      await p.page.getByTestId("option").filter({ hasText: pick }).first().click()
      await button(p, "Lock in vote").click()
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "results")
    if (r === 0) {
      await cy.page.getByTestId("real-answer").waitFor()
      const s = (await view(ana)).game.scores
      check("the artist scores for each finder", s[ids[phones.indexOf(artist)]] === 2, JSON.stringify(s))
      await shot(cy, "df-08-results")
    }
    const label = r === 3 ? "See final scores" : "Next drawing"
    await button(ana, label).click()
    await button(bo, label).click()
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await ana.page.waitForTimeout(400)
  await shot(ana, "df-09-game-over")
  check("the end screen ranks all 4", (await view(di)).result.players.length === 4)
})
process.exit(failed ? 1 : 0)
