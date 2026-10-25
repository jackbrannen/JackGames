// What On Earth in 4 browsers: who sees the word, the translator card, New
// word, Got it!, End early and No one, Earthling-only pause, every round and
// the end screen.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll } from "./e2elib.js"

const env = await launch([{ username: "Al" }, { username: "Bo" }, { username: "Cy" }, { username: "Di" }])
const { phones, check } = env
const roles = async () => {
  const views = await Promise.all(phones.map(view))
  const ids = views[0].game.earthlings
  return { earthling: phones[views.findIndex(v => v.me === ids[0])], aliens: phones.filter((_, i) => !ids.includes(views[i].me)) }
}
const phaseIs = (p, phase, ri) => waitFor(p, ([ph, r]) => window.__jgRoom?.view?.game?.phase === ph && window.__jgRoom.view.game.ri === r, [phase, ri])

const failed = await finish(env, async () => {
  const code = await createRoom("whatonearth")
  await joinAll(phones, "whatonearth", code)
  await shot(phones[0], "woe-01-lobby")
  await button(phones[0], "Start game").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "ready")

  for (let r = 0; r < 4; r++) {
    const { earthling, aliens } = await roles()
    if (r === 0) {
      await shot(earthling, "woe-02-ready-earthling")
      await shot(aliens[0], "woe-03-ready-alien")
      check("Aliens have no Ready button", !(await button(aliens[0], "Ready").isVisible()))
    }
    await button(earthling, "Ready").click()
    if (r === 0) {
      await phaseIs(aliens[0], "intro", 0)
      await shot(aliens[0], "woe-04-intro")
    }
    for (const p of phones) await phaseIs(p, "playing", r)
    await earthling.page.getByTestId("word").waitFor()
    if (r === 0) {
      const word = (await view(earthling)).game.word
      const leaks = await Promise.all(aliens.map(p => view(p).then(v => JSON.stringify(v).includes(`"${word}"`))))
      check("the Aliens' phones are never sent the word", !leaks.some(Boolean))
      check("everyone sees the translator card", await aliens[0].page.getByTestId("letters").isVisible())
      check("Earthlings get Pause, Aliens don't", (await button(earthling, "Pause").isVisible()) && !(await button(aliens[0], "Pause").isVisible()))
      await shot(earthling, "woe-05-playing-earthling")
      await shot(aliens[0], "woe-06-playing-alien")
      await earthling.page.getByTestId("new-word").click()
      await button(earthling, "Get new word").click()
      await waitFor(earthling, w => window.__jgRoom.view.game.word !== w && window.__jgRoom.view.game.swapUsed, word)
      check("New word swaps the word once", !(await earthling.page.getByTestId("new-word").isVisible()))
    }
    if (r === 1) {
      await button(earthling, "End early").click()
      await earthling.page.getByTestId("confirm").getByRole("button", { name: "End early" }).click()
      await earthling.page.getByTestId("no-one").waitFor()
      await shot(earthling, "woe-07-who-got-it")
      await shot(aliens[0], "woe-08-time-up-alien")
      await earthling.page.getByTestId("no-one").click()
      await button(earthling, "Confirm").click()
      for (const p of phones) await waitFor(p, () => window.__jgRoom.view.game.attempt === 2 && window.__jgRoom.view.game.phase === "playing")
      check("No one moves on to attempt 2", true)
    }
    await button(earthling, "Got it!").click()
    await earthling.page.getByTestId("got-it").getByTestId("alien").first().click()
    if (r === 0) await shot(earthling, "woe-09-award-confirm")
    await button(earthling, "Confirm").click()
    if (r < 3) {
      await waitAll(phones, n => window.__jgRoom.view.game?.phase === "ready" && window.__jgRoom.view.game.ri === n, r + 1)
      if (r === 0) {
        await shot(phones[0], "woe-10-next-round")
        check("the last round's result shows", await phones[0].page.getByTestId("last-result").isVisible())
      }
    }
  }
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await phones[0].page.waitForTimeout(400)
  await shot(phones[0], "woe-11-game-over")
  const res = (await view(phones[0])).result
  const total = res.players.reduce((a, p) => a + p.score, 0)
  check("the end screen adds up (3 + 2 + 3 + 3 points, three players each)", total === 33, String(total))
})
process.exit(failed ? 1 : 0)
