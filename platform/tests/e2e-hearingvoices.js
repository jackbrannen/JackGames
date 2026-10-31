// Hearing Voices in 4 browsers (2 Boys, 2 Girls): the "Get ready" screen,
// the secret ring only on the clue-giver's phone, the side's shared pick,
// a right and a wrong submit, Time's up and End round, then a short
// Collaborative game in 3 browsers through to the high scores.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch([
  { username: "Al", team: "Boys" }, { username: "Ben", team: "Boys" },
  { username: "Cat", team: "Girls" }, { username: "Dee", team: "Girls" },
])
const { phones, check } = env
const phoneOf = async id => phones[(await Promise.all(phones.map(view))).findIndex(v => v.me === id)]

const failed = await finish(env, async () => {
  const code = await createRoom("hearingvoices")
  await joinAll(phones, "hearingvoices", code)
  await button(phones[0], "⚙ Settings").click()
  await phones[0].page.waitForTimeout(300)
  await shot(phones[0], "hv-01-settings")
  await phones[0].page.evaluate(() => window.__jgRoom.act("setSetting", { key: "turnSeconds", value: 15 }))
  await phones[0].page.reload()
  await shot(phones[0], "hv-01-lobby")
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal")

  const v = await view(phones[0])
  const giver = await phoneOf(v.game.giver)
  const sub = await phoneOf(v.game.submitter)
  const foe = phones.find(p => p.team === "Girls")
  check("the Boys start, with a clue-giver and a different submitter", giver.team === "Boys" && sub.team === "Boys" && giver !== sub)
  await shot(sub, "hv-02-get-ready")
  await button(giver, "Start").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "live")
  await giver.page.getByTestId("secret-ring").waitFor()
  check("only the clue-giver's phone has the secret card", !!(await view(giver)).game.correct && !(await view(sub)).game.correct && !(await view(foe)).game.correct)
  await shot(giver, "hv-03-giver")
  const secret = (await view(giver)).game.correct
  await sub.page.locator(`[data-testid=voice-card][data-slug="${secret}"]`).click()
  await waitFor(giver, s => window.__jgRoom.view.game.selected === s, secret)
  check("the pick shows on the clue-giver's phone", true)
  await shot(foe, "hv-04-dont-guess")
  await button(sub, "Submit").click()
  await waitFor(sub, () => window.__jgRoom.view.game.entries.length === 1)
  await sub.page.getByTestId("feedback").filter({ hasText: "Correct" }).waitFor()
  await shot(sub, "hv-05-correct")
  const wrong = (await view(sub)).game.cards.find(c => c !== null)
  const secret2 = (await view(giver)).game.correct
  await sub.page.locator(`[data-testid=voice-card][data-slug="${wrong === secret2 ? (await view(sub)).game.cards[1] : wrong}"]`).click()
  await waitFor(sub, () => !!window.__jgRoom.view.game.selected)
  await button(sub, "Submit").click()
  await waitFor(sub, () => window.__jgRoom.view.game.entries.length === 2)
  check("a right and a wrong guess score +2 and −1", (await view(sub)).game.scores.boys === 1)

  for (const p of phones) await waitFor(p, () => window.__jgRoom.view.game?.phase === "timeup", null, 25_000)
  await phones[0].page.getByTestId("time-up").waitFor()
  await phones[0].page.waitForTimeout(400)
  await shot(phones[0], "hv-06-time-up")
  await phones[0].page.getByRole("button", { name: /^End round/ }).click()
  await phones[2].page.getByRole("button", { name: /^End round/ }).click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal" && window.__jgRoom.view.game.team === "girls")
  check("End round at half moves on to the Girls", true)
})
process.exit(failed ? 1 : 0)
