// Telestrations in 4 browsers: sentences, drawing them, describing the
// drawings, the step-by-step reveal, the gallery and saving.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, scribble, imagesLoaded, startGame } from "./e2elib.js"

const env = await launch([{ username: "Ana" }, { username: "Bo" }, { username: "Cy" }, { username: "Di" }])
const { phones, check } = env
const [ana, bo] = phones

const failed = await finish(env, async () => {
  const code = await createRoom("telestrations")
  await joinAll(phones, "telestrations", code)
  await shot(ana, "tel-01-lobby")
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "playing")
  check("the step timer runs", !!(await view(ana)).timers.step)
  await shot(ana, "tel-02-write")
  for (const [i, p] of phones.entries()) {
    await p.page.getByRole("textbox").fill(`${p.username} sees a purple cow ${i}`)
    await button(p, "Lock it in").click()
  }
  for (let r = 1; r < 4; r++) {
    await waitAll(phones, n => window.__jgRoom.view.game?.round === n, r)
    const drawing = r % 2 === 1
    if (r === 1) {
      const own = (await view(ana)).game.mine
      check("you see only the sentence before yours", own.prev.type === "text" && own.prev.author !== (await view(ana)).me)
      await shot(ana, "tel-03-draw")
    }
    if (r === 2) {
      await waitFor(ana, () => [...document.querySelectorAll("img")].some(i => i.complete && i.naturalWidth > 0))
      check("the drawing to describe loads", await imagesLoaded(ana))
      await shot(ana, "tel-04-describe")
    }
    for (const p of phones) {
      if (drawing) {
        await scribble(p, 2)
        await button(p, "Done drawing").click()
      } else {
        await p.page.getByRole("textbox").fill(`A wobbly drawing, round ${r}`)
        await button(p, "Lock it in").click()
      }
    }
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal")
  const ids = await Promise.all(phones.map(p => view(p).then(x => x.me)))
  for (let ci = 0; ci < 4; ci++) {
    await waitAll(phones, n => window.__jgRoom.view.game?.ci === n, ci)
    const owner = phones[ids.indexOf((await view(ana)).game.presenter)]
    const other = phones.find(p => p !== owner)
    for (let s = 0; s < 4; s++) {
      await button(owner, s ? "Reveal the next step" : "Reveal the first step").click()
      await waitFor(other, n => window.__jgRoom.view.game.steps.length === n, s + 1)
    }
    if (ci === 0) {
      await other.page.waitForTimeout(600)
      check("every step shows, drawings loaded", (await other.page.getByTestId("step").count()) === 4 && await imagesLoaded(other))
      await shot(other, "tel-05-reveal")
    }
    await button(owner, ci === 3 ? "Finish" : "Next telestration").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await bo.page.waitForTimeout(800)
  await shot(bo, "tel-06-end")
  check("the gallery shows every telestration", (await bo.page.getByTestId("chain-thumb").count()) === 4)
  await bo.page.getByTestId("chain-thumb").first().click()
  await bo.page.getByTestId("chain-modal").waitFor()
  await bo.page.waitForTimeout(500)
  await shot(bo, "tel-07-modal")
  const [download] = await Promise.all([bo.page.waitForEvent("download", { timeout: 10_000 }), button(bo, "Save image").click()])
  check("Save image downloads the telestration", (await download.suggestedFilename()).endsWith("-telestration.jpg"))
})
process.exit(failed ? 1 : 0)
