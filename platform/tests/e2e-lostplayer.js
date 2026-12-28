// Two things every game shares, in 6 browsers:
//   1. "Players who need to be ready": 4 of 6 by default, changed in the
//      lobby and mid-game (First to Worst).
//   2. A player drops out: the vote can be closed and reopened, a split vote
//      ends by itself, Play something else has a way back, and the game
//      carries on without them.
import { launch, finish, createRoom, joinAll, startGame, waitFor, waitAll, view, shot, button, vote as say } from "./e2elib.js"

const L = await launch(["Ana", "Ben", "Cy", "Dee", "Eve", "Sam"].map(username => ({ username })))
const { phones, check } = L
const quorum = p => p.page.getByTestId("quorum").innerText()

const failed = await finish(L, async () => {
  const code = await createRoom("firsttoworst")
  await joinAll(phones, "firsttoworst", code, { share: null })
  const [ana, ben] = phones

  // ── The setting, in the lobby ──
  await button(ana, "⚙ Settings").click()
  const n = ana.page.getByTestId("setting-readyShare")
  await n.scrollIntoViewIfNeeded()
  check("the lobby setting starts at 4 of 6", (await n.innerText()).replace(/\s+/g, " ") === "4 of 6", await n.innerText())
  await shot(ana, "lp-01-lobby-setting")
  await button(ana, "Players who need to be ready: fewer").click()
  await button(ana, "Save").click()
  await ana.page.getByTestId("settings").waitFor({ state: "detached" })
  check("lowered to 3 of 6 for the room", Math.round((await view(ben)).settings.readyShare * 6) === 3)
  await ben.page.evaluate(() => window.__jgRoom.act("setSetting", { key: "readyShare", value: null }))

  // ── A player drops out while everyone else is done ──
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "writing")
  const here = phones.slice(0, 5)
  const sam = phones[5]
  for (const [i, p] of here.entries()) await p.page.evaluate(i => window.__jgRoom.act("submitWords", { words: [1, 2, 3, 4, 5].map(k => `word ${i} ${k}`) }), i)
  await sam.page.close()
  await waitFor(ana, () => window.__jgRoom.view.stuck.length === 1, null, 40_000)
  const vote = p => p.page.getByTestId("vote")
  const openVote = () => ana.page.getByTestId("options-bar").getByRole("button").click()
  await openVote()
  await vote(ben).waitFor()
  await shot(ben, "lp-02-vote")
  check("Vote waits for a choice", await vote(ben).getByRole("button", { name: "Vote", exact: true }).isDisabled())
  await vote(ben).getByRole("button", { name: "Close" }).click()
  await vote(ben).waitFor({ state: "detached" })
  check("Close hides it on Ben's phone only", await vote(ana).isVisible())
  await ben.page.getByTestId("vote-bar").waitFor()
  await shot(ben, "lp-03-closed")
  await button(ben, "Menu").click()
  check("the menu works again", await ben.page.getByTestId("menu").isVisible())
  await button(ben, "Menu").click()
  await ben.page.getByTestId("vote-bar").getByRole("button", { name: "Vote" }).click()
  await vote(ben).waitFor()
  await ben.page.mouse.click(5, 300)
  await vote(ben).waitFor({ state: "detached" })
  check("tapping outside closes it too", true)

  // ── A split vote ends by itself ──
  await say(here[0], /^Wait/); await say(here[1], /^Wait/)
  await ben.page.getByText("You voted: Wait for Sam").waitFor()
  check("Vote closes the window and the bar shows your vote", !(await vote(ben).isVisible()) && Object.keys((await view(ana)).vote.ballots).length === 2)
  await shot(ben, "lp-03b-voted")
  await ben.page.getByTestId("vote-bar").getByRole("button", { name: "See vote" }).click()
  await ben.page.getByTestId("my-vote").waitFor()
  await shot(ben, "lp-03c-see-vote")
  await vote(ben).getByRole("button", { name: "Close" }).click()
  await say(here[2], /^Continue/); await say(here[3], /^Continue/)
  check("still open while Eve hasn't voted", !!(await view(ana)).vote)
  await say(here[4], /^Back/)
  await waitAll(here, () => !window.__jgRoom.view.vote)
  check("a tie closes the vote and the game stays put", (await view(ana)).phase === "playing")
  await ana.page.waitForTimeout(700)   // the toast slides in from the side
  await shot(ana, "lp-04-tie")

  // ── Play something else has a way back ──
  await openVote()
  for (const p of here.slice(0, 3)) await say(p, /^Play something else/)
  await here[4].page.getByTestId("picker").waitFor()
  check("no bar over the game list", !(await here[4].page.getByTestId("options-bar").isVisible()))
  await shot(here[4], "lp-05-picker")
  await button(here[4], "Back to the game").click()
  await waitAll(here, () => !window.__jgRoom.view.picking)
  check("Back to the game takes the list down on every phone", !(await ana.page.getByTestId("picker").isVisible()))

  // ── Carry on without them ──
  await openVote()
  for (const p of here.slice(0, 3)) await say(p, /^Continue/)
  await waitAll(here, () => window.__jgRoom.view.game.phase === "ranking")
  check("the game carries on without Sam", (await view(ana)).stuck.length === 0)

  // ── The setting, during the game ──
  for (const p of here) await p.page.evaluate(() => window.__jgRoom.act("lockRanking", { order: window.__jgRoom.view.game.myHand.map(w => w.id) }))
  await waitAll(here, () => window.__jgRoom.view.game.phase === "guessing")
  const subject = (await view(ana)).game.subject
  const guessers = []
  for (const p of here) if ((await view(p)).me !== subject) guessers.push(p)
  const [g1, g2] = guessers
  check("with 5 left, 3 of the 4 guessing are enough", (await quorum(g1)).replace(/\s+/g, " ").includes("3 of 4"), await quorum(g1))
  await button(g1, "Ready").click()
  await waitFor(g1, () => window.__jgRoom.view.quorum.done === 1)
  await g1.page.getByTestId("quorum").scrollIntoViewIfNeeded()
  await shot(g1, "lp-06-waiting")
  await button(g2, "Ready").click()
  await waitFor(g1, () => window.__jgRoom.view.quorum.done === 2)
  await g1.page.getByTestId("quorum").getByRole("button", { name: "Change" }).click()
  await g1.page.getByTestId("settings").waitFor()
  check("Settings explains the smaller count on this screen", (await g1.page.getByTestId("asked-now").innerText()).includes("4 players are asked, so it takes 3"))
  await shot(g1, "lp-07-change")
  await button(g1, "Players who need to be ready: fewer").click()
  await button(g1, "Save").click()
  await waitAll(here, () => window.__jgRoom.view.game.phase === "reveal")
  check("lowering it mid-game moves on at once", true)
})
process.exit(failed ? 1 : 0)
