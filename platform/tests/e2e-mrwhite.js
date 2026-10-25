// Mr. White in 5 browsers: Claude deals the words, statements, an innocent
// eliminated, then Mr. White caught and guessing.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, gamePhase } from "./e2elib.js"

const env = await launch(["Ana", "Bo", "Cy", "Di", "Ed"].map(username => ({ username })))
const { phones, check } = env

const failed = await finish(env, async () => {
  const code = await createRoom("mrwhite")
  await joinAll(phones, "mrwhite", code)
  await button(phones[0], "Start game").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "statements")
  const views = await Promise.all(phones.map(view))
  const words = views.map(v => v.game.myWord)
  const odd = words.filter(w => words.filter(x => x === w).length === 1)
  check("Claude dealt a pair: 4 phones share a word, 1 has another", odd.length === 1 && new Set(words).size === 2, words.join(", "))
  check("no phone was told who Mr. White is", views.every(v => !("mrWhite" in v.game)))
  const mw = phones[words.indexOf(odd[0])]
  const others = phones.filter(p => p !== mw)
  await shot(mw, "mw-01-word-card")
  for (const p of phones) await button(p, "Hide my word").click()
  await waitFor(others[0], () => !document.body.innerText.includes("Open the menu to view your card again."))
  await shot(others[0], "mw-02-statements")
  for (const p of phones.slice(0, 3)) await button(p, "Finish statements").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "discussion")
  await shot(others[0], "mw-03-discussion")

  // An innocent player is voted out.
  await button(others[0], "I've been eliminated").click()
  await button(others[0], "Yes, reveal me").click()
  await others[1].page.getByText("Revealing…").waitFor()
  await others[1].page.getByTestId("verdict").waitFor()
  await shot(others[1], "mw-04-verdict")
  check("the verdict shows after the pause", true)
  await button(others[1], "Next round").click()
  await button(others[2], "Next round").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.round === 2)

  // Round 2: Mr. White is caught and guesses.
  for (const p of [others[1], mw]) await button(p, "Finish statements").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "discussion")
  await button(mw, "I've been eliminated").click()
  await button(mw, "Yes, reveal me").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "guess")
  await shot(mw, "mw-05-guess")
  await mw.page.getByRole("textbox").fill("a wrong guess")
  await button(mw, "Submit guess").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "judge")
  await shot(others[0], "mw-06-judge")
  check("eliminated players still judge the guess", await button(others[0], "No").isVisible())
  await button(others[0], "No").click()
  await button(others[1], "No").click()
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await mw.page.waitForTimeout(400)
  await shot(mw, "mw-07-game-over")
  check("the group wins: 'Mr. White was caught!'", (await phones[0].page.getByTestId("headline").innerText()) === "Mr. White was caught!")
})
process.exit(failed ? 1 : 0)
