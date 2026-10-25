// Same Page in 3 browsers: settings, a full round, the timer, the end screen.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, gamePhase } from "./e2elib.js"

const env = await launch([{ username: "Ana" }, { username: "Bo" }, { username: "Cy" }])
const { phones, check } = env
const [ana, bo, cy] = phones

const failed = await finish(env, async () => {
  const code = await createRoom("samepage")
  await joinAll(phones, "samepage", code)
  await shot(ana, "sp-01-lobby")
  // Bo opens Settings first, so Ana saves while Bo's pop-up is open.
  await button(bo, "⚙ Settings").click()
  await button(ana, "⚙ Settings").click()
  for (let i = 0; i < 4; i++) await button(ana, "Number of rounds: fewer").click()
  check("the rounds stepper stops at 4", await button(ana, "Number of rounds: fewer").isDisabled())
  check("nothing changes before Save", (await view(cy)).settings.rounds === 8)
  await shot(ana, "sp-01b-settings")
  await button(ana, "Save").click()
  await waitFor(bo, () => window.__jgRoom.view.settings.rounds === 4)
  await button(bo, "Matching answers needed per round: more").click()
  await button(bo, "Save").click()
  await waitFor(cy, () => window.__jgRoom.view.settings.target === 3)
  const after = (await view(cy)).settings
  check("Bo's save keeps Ana's change made while Bo's pop-up was open", after.rounds === 4 && after.target === 3, `rounds ${after.rounds}, target ${after.target}`)

  await button(ana, "Start game").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "answering")
  await shot(bo, "sp-02-answering")
  for (const [i, p] of phones.entries()) {
    const inputs = p.page.locator("input[type=text]")
    await inputs.nth(0).fill("same")
    await inputs.nth(1).fill(i === 0 ? "solo" : "pair")
    if (i === 2) await p.page.getByRole("button", { name: "No idea, shrug" }).nth(2).click()
    else await inputs.nth(2).fill(`third${i}`)
    if (i === 0) {
      await button(p, "Submit answers").click()
      await waitFor(p, () => !!window.__jgRoom.view.game.answers[window.__jgRoom.view.me])
      const others = await view(bo)
      check("nobody else can see answers before the reveal", JSON.stringify(others).indexOf("solo") === -1)
      await shot(p, "sp-03-waiting")
    } else {
      await button(p, "Submit answers").click()
    }
  }
  await gamePhase(ana, "reveal")
  await shot(ana, "sp-04-reveal")
  const more = n => cy.page.getByRole("button", { name: /^More matches/ }).nth(n)
  await more(0).click()
  await waitFor(ana, () => window.__jgRoom.view.game.counts[0] === 2)
  await more(0).click()
  await waitFor(ana, () => window.__jgRoom.view.game.counts[0] === 3)
  await more(1).click()
  await waitFor(bo, () => window.__jgRoom.view.game.counts[1] === 2)
  check("anyone's stepper taps show on every phone", true)
  check("+ stops at the number of real answers", await more(0).isDisabled())
  await button(bo, "Submit 5 matches").click()
  await shot(bo, "sp-05-confirm")
  await button(bo, "Confirm matches").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.round === 2)
  check("resolving banks the surplus (5 - 3 = 2)", (await view(cy)).game.bank === 2)

  // Mid-game timer from the menu's Settings, starting next round.
  await button(cy, "Menu").click()
  await cy.page.getByTestId("menu").getByRole("button", { name: /Settings$/ }).click()
  await button(cy, "60s").click()
  await shot(cy, "sp-06-midgame-settings")
  await button(cy, "Save").click()
  await waitFor(ana, () => window.__jgRoom.view.staged.timer === 60)
  check("a mid-game timer change waits for the next round", !(await view(ana)).timers.answer)

  // Round 2: everyone matches on the first prompt, exactly the target.
  for (const p of phones) {
    await p.page.locator("input[type=text]").nth(0).fill("x")
    for (let i = 1; i < 3; i++) await p.page.getByRole("button", { name: "No idea, shrug" }).nth(i).click()
    await button(p, "Submit answers").click()
  }
  await gamePhase(ana, "reveal")
  await ana.page.getByRole("button", { name: /^More matches/ }).nth(0).click()
  await ana.page.getByRole("button", { name: /^More matches/ }).nth(0).click()
  await waitFor(ana, () => window.__jgRoom.view.game.counts[0] === 3)
  await button(ana, "Submit 3 matches").click()
  await button(ana, "Confirm matches").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.round === 3)
  await ana.page.getByTestId("timer").waitFor()
  await shot(ana, "sp-07-timer")
  check("the new timer runs from round 3", (await view(ana)).timers.answer?.totalMs === 62_000)

  // Round 3: no matches is short by 3, more than the 2 banked: game over.
  for (const p of phones) {
    for (let i = 0; i < 3; i++) await p.page.getByRole("button", { name: "No idea, shrug" }).nth(i).click()
    await button(p, "Submit answers").click()
  }
  await gamePhase(ana, "reveal")
  await button(ana, "Submit no matches").click()
  await button(ana, "Confirm matches").click()
  await ana.page.getByTestId("headline").waitFor()
  await ana.page.waitForTimeout(400)
  await shot(ana, "sp-08-game-over")
  check("an empty bank ends it: 'Out of sync.'", (await ana.page.getByTestId("headline").innerText()) === "Out of sync.")
  await button(bo, "Play again").click()
  await waitAll(phones, c => !!window.__jgRoom?.view && window.__jgRoom.view.code !== c && window.__jgRoom.view.phase === "lobby" && !!window.__jgRoom.view.me, code)
  check("Play Again keeps the settings", (await view(ana)).settings.rounds === 4 && (await view(ana)).settings.timer === 60)
})
process.exit(failed ? 1 : 0)
