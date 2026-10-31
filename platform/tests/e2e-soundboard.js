// Sound Board in 4 browsers (2 Boys, 2 Girls): writing words, the It's
// secret pick, the 3-2-1 and Sounds!, the side's shared guess, the result,
// and a second turn for the other side.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch([
  { username: "Al", team: "Boys" }, { username: "Ben", team: "Boys" },
  { username: "Cat", team: "Girls" }, { username: "Dee", team: "Girls" },
])
const { phones, check } = env
const phoneOf = async id => phones[(await Promise.all(phones.map(view))).findIndex(v => v.me === id)]

const failed = await finish(env, async () => {
  const code = await createRoom("soundboard")
  await joinAll(phones, "soundboard", code)
  await shot(phones[0], "sb-01-lobby")
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "submit")

  for (const p of phones) {
    for (let i = 1; i <= 5; i++) await p.page.getByRole("textbox", { name: `Word ${i}` }).fill(`${p.username} sound ${i}`)
    if (p === phones[0]) await shot(p, "sb-02-write")
    await button(p, "Submit").click()
  }
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "board")
  check("everyone's words fill the board", (await view(phones[0])).game.board.filter(Boolean).length === 9)

  async function playTurn(n) {
    const v = await view(phones[0])
    const it = await phoneOf(v.game.it)
    const mate = phones.find(p => p !== it && p.team === it.team)
    const foe = phones.find(p => p.team !== it.team)
    const picks = v.game.board.slice(0, 2)
    for (const w of picks) await it.page.locator(`[data-testid=word][data-word="${w.text}"]`).click()
    if (n === 1) {
      await shot(it, "sb-03-it-picks")
      await shot(foe, "sb-04-waiting")
    }
    await button(it, "Lock in").click()
    await waitAll([foe, mate, it], () => window.__jgRoom.view.game.phase === "countdown")
    if (n === 1) {
      check("only the It's phone holds the picks", !(await view(foe)).game.picks && !(await view(mate)).game.picks && (await view(it)).game.picks.length === 2)
      await it.page.getByTestId("it-words").waitFor()
      await shot(it, "sb-05-it-countdown")
      await shot(mate, "sb-06-countdown")
    }
    await waitFor(mate, () => window.__jgRoom.view.game.phase === "sounds")
    if (n === 1) {
      await mate.page.getByTestId("sounds").waitFor()
      await shot(mate, "sb-07-sounds")
      await shot(it, "sb-08-it-sounds")
    }
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "guessing")
    // The side finds one of the two.
    await mate.page.locator(`[data-testid=word][data-word="${picks[0].text}"]`).click()
    await waitFor(it, id => window.__jgRoom.view.game.guess.includes(id), picks[0].id)
    if (n === 1) {
      check("the side's pick shows on the It's phone", true)
      await shot(it, "sb-09-guessing")
    }
    await button(mate, "Submit guess").click()
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "results")
    const r = (await view(phones[0])).game.last
    if (n === 1) {
      check("a found word scores and a missed one costs its value", r.total === 0 && r.correct.length === 1 && r.missed.length === 1)
      await shot(phones[0], "sb-10-results")
    }
    await button(phones[0], "Got it").click()
    await button(phones[2], "Got it").click()
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "board")
    return it
  }

  const first = await playTurn(1)
  const v = await view(phones[0])
  check("the other side goes next", (await phoneOf(v.game.it)).team !== first.team)
  check("a surviving word gained a point", v.game.board.some(w => w.value === 2))
  await shot(phones[0], "sb-11-board-after")
  await playTurn(2)
  const before = (await view(phones[0])).game.scores.boys
  await phones[0].page.getByRole("button", { name: "Menu" }).click()
  await phones[0].page.getByText("Scores").click()
  await button(phones[0], "Boys plus one").click()
  await waitFor(phones[1], b => window.__jgRoom.view.game.scores.boys === b + 1, before)
  check("the menu's Scores fixes a side's score", true)
  await shot(phones[0], "sb-12-menu-scores")
})
process.exit(failed ? 1 : 0)
