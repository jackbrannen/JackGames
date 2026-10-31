// Exquisite Corpse in 4 browsers: starting drawings, dragging the fold,
// adding below another player's strip, the reveal stitched at the folds,
// anyone driving it once the owner steps away, the gallery and saving.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, scribble, imagesLoaded, startGame } from "./e2elib.js"

const env = await launch([{ username: "Ana" }, { username: "Bo" }, { username: "Cy" }, { username: "Di" }])
const { phones, check } = env
const [ana, bo] = phones

const failed = await finish(env, async () => {
  const code = await createRoom("exquisitecorpse")
  await joinAll(phones, "exquisitecorpse", code)
  await shot(ana, "ec-01-lobby")
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "drawing")
  await ana.page.getByText("Drag the fold line.", { exact: false }).waitFor()
  check("the fold hint shows", true)
  await shot(ana, "ec-02-start")

  // Ana drags her fold up to the top of its range.
  const handle = await ana.page.getByTestId("fold-handle").boundingBox()
  const canvasBox = await ana.page.getByTestId("canvas").boundingBox()
  await ana.page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
  await ana.page.mouse.down()
  await ana.page.mouse.move(handle.x + handle.width / 2, canvasBox.y + canvasBox.height * 0.3, { steps: 6 })
  await ana.page.mouse.up()

  for (let r = 0; r < 4; r++) {
    await waitAll(phones, n => window.__jgRoom.view.game?.round === n && window.__jgRoom.view.game.phase === "drawing", r)
    if (r === 1) {
      await waitFor(ana, () => [...document.querySelectorAll("canvas")].length > 0)
      await ana.page.waitForTimeout(500)
      const mine = (await view(ana)).game.mine
      check("the next player gets only the strip, at its own height", !!mine.peek && mine.peek.ratio > 0.05 && mine.peek.ratio < 0.55)
      check("the view carries no whole layer", !JSON.stringify(await view(ana)).includes('"image"'))
      await shot(ana, "ec-03-add-layer")
    }
    for (const p of phones) {
      await scribble(p, 2)
      await button(p, "Done drawing").click()
    }
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal")
  const ids = await Promise.all(phones.map(p => view(p).then(x => x.me)))

  for (let ci = 0; ci < 4; ci++) {
    await waitAll(phones, n => window.__jgRoom.view.game?.ci === n, ci)
    const v = await view(ana)
    const owner = phones[ids.indexOf(v.game.presenter)]
    const others = phones.filter(p => p !== owner)
    if (ci === 0) {
      await others[0].page.getByText(/to start…$/).waitFor()
      await shot(owner, "ec-04-reveal-owner")
    }
    if (ci === 1) {
      // The owner steps away: after 15 s anyone can show it.
      await owner.context.setOffline(true)
      await waitFor(others[0], () => window.__jgRoom.view.players.some(p => p.presence === "away"), null, 40_000)
      for (let s = 0; s < 4; s++) await button(others[0], s ? "Reveal the next layer" : "Reveal the first layer").click().then(() => others[0].page.waitForTimeout(250))
      check("anyone can show a drawing once its owner has stepped away", (await view(others[1])).game.layers.length === 4)
      await owner.context.setOffline(false)
      await waitFor(others[0], () => window.__jgRoom.view.players.every(p => p.presence === "here"), null, 20_000)
      check("once the owner is back, only they can move on", await others[0].page.getByText(/^Waiting for /).isVisible())
      await button(owner, "Next drawing").click()
      continue
    }
    for (let s = 0; s < 4; s++) {
      await button(owner, s ? "Reveal the next layer" : "Reveal the first layer").click()
      await waitFor(others[0], n => window.__jgRoom.view.game.layers.length === n, s + 1)
    }
    await others[1].page.waitForTimeout(600)
    if (ci === 0) {
      check("the layers load and stitch", await imagesLoaded(others[1]))
      await shot(others[1], "ec-05-revealed")
    }
    await button(owner, ci === 3 ? "Finish" : "Next drawing").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await bo.page.waitForTimeout(800)
  await shot(bo, "ec-06-end")
  check("the gallery shows every drawing", (await bo.page.getByTestId("chain-thumb").count()) === 4)
  await bo.page.getByTestId("chain-thumb").first().click()
  await bo.page.getByTestId("chain-modal").waitFor()
  await bo.page.waitForTimeout(500)
  await shot(bo, "ec-07-modal")
  const [download] = await Promise.all([bo.page.waitForEvent("download", { timeout: 10_000 }), button(bo, "Save image").click()])
  check("Save image downloads the stitched drawing", (await download.suggestedFilename()).endsWith("-exquisite-corpse.jpg"))
})
process.exit(failed ? 1 : 0)
