// Codenames in 4 browsers: sides and cluegivers in the lobby, a clue, the
// shared selection, a right guess, a wrong one, End turn, the black card.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch([
  { username: "Ana", team: "Red" }, { username: "Bo", team: "Red" },
  { username: "Cy", team: "Blue" }, { username: "Di", team: "Blue" },
])
const { phones, check } = env
const [ana, bo, cy, di] = phones

const failed = await finish(env, async () => {
  const code = await createRoom("codenames")
  await joinAll(phones, "codenames", code)
  await bo.page.getByTestId("cluegiver-pick").filter({ hasText: "Ana" }).click()
  await cy.page.getByTestId("cluegiver-pick").filter({ hasText: "Cy" }).click()
  await waitFor(ana, () => window.__jgRoom.view.lobby.cluegivers.red && window.__jgRoom.view.lobby.cluegivers.blue)
  await ana.page.getByTestId("lobby-tag").first().waitFor()
  check("a teammate can pick the cluegiver, and the lobby shows it", true)
  await shot(ana, "cn-01-lobby")
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "clue")

  const key = (await view(ana)).game.cards
  check("only cluegivers see the key", key.every(c => c.color) && (await view(bo)).game.cards.every(c => !c.color))
  await shot(ana, "cn-02-cluegiver")
  await shot(bo, "cn-03-guesser-waits")

  await ana.page.getByRole("button", { name: "What clues are allowed?" }).click()
  await ana.page.getByTestId("clue-rules").waitFor()
  await shot(ana, "cn-04-clue-rules")
  await button(ana, "Got it").click()
  await ana.page.getByRole("textbox", { name: "Your clue" }).fill("zebra")
  await button(ana, "Number 2").click()
  await button(ana, "Give clue").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "guess")

  const red = key.filter(c => c.color === "red")
  const tan = key.filter(c => c.color === "tan")
  const black = key.find(c => c.color === "black")
  const card = (p, c) => p.page.locator(`[data-testid=card][data-word="${c.word}"]`)
  await card(bo, red[0]).click()
  await waitFor(cy, id => window.__jgRoom.view.game.selected === id, red[0].id)
  check("the side's selection shows on every phone", true)
  await shot(bo, "cn-05-selected")
  await button(bo, "Submit guess").click()
  await waitFor(ana, () => window.__jgRoom.view.game.guesses === 1)
  check("a right guess keeps the turn", (await view(bo)).game.turn === "red")
  await card(bo, tan[0]).click()
  await button(bo, "Submit guess").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.turn === "blue")
  check("a bystander passes the turn", true)
  await di.page.waitForTimeout(500)
  await shot(di, "cn-06-blue-turn")

  await cy.page.getByRole("textbox", { name: "Your clue" }).fill("quilt")
  await button(cy, "Number 1").click()
  await button(cy, "Give clue").click()
  await waitFor(di, () => window.__jgRoom.view.game.phase === "guess")
  await button(di, "End turn").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.turn === "red" && window.__jgRoom.view.game.phase === "clue")
  check("End turn passes the turn", true)

  await ana.page.getByRole("textbox", { name: "Your clue" }).fill("nebula")
  await button(ana, "Number 1").click()
  await button(ana, "Give clue").click()
  await waitFor(bo, () => window.__jgRoom.view.game.phase === "guess")
  await card(bo, black).click()
  await button(bo, "Submit guess").click()
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await di.page.getByText("Turn history").waitFor()
  await di.page.waitForTimeout(400)
  await shot(di, "cn-07-game-over")
  check("the black card ends it for the other side", (await view(di)).result.coop.title === "Blue wins!")
})
process.exit(failed ? 1 : 0)
