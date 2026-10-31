// Avalon in 5 browsers: the role reveal and the card in the menu, a
// rejected team, three quests with the cards flipping over, and the
// Assassin's guess.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, startGame } from "./e2elib.js"

const env = await launch(["Ann", "Bea", "Cal", "Dot", "Eli"].map(username => ({ username })))
const { phones, check } = env
const phoneOf = async id => phones[(await Promise.all(phones.map(view))).findIndex(v => v.me === id)]
const roleOf = async p => (await view(p)).game.myCard.role
const isEvil = r => r === "assassin" || r === "minion"

const failed = await finish(env, async () => {
  const code = await createRoom("avalon")
  await joinAll(phones, "avalon", code)
  await shot(phones[0], "av-01-lobby")
  await startGame(phones[0])
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "reveal")
  await shot(phones[0], "av-02-reveal-hidden")

  const roles = {}
  for (const p of phones) roles[p.username] = await roleOf(p)
  const merlin = phones.find(p => roles[p.username] === "merlin")
  const assassin = phones.find(p => roles[p.username] === "assassin")
  const loyal = phones.find(p => roles[p.username] === "loyal")
  const views = await Promise.all(phones.map(view))
  const evilIds = views.filter(v => isEvil(v.game.myCard.role)).map(v => v.me)
  check("a loyal servant's phone holds nobody else's role", (await view(loyal)).game.known.length === 0
    && !JSON.stringify(await view(loyal)).includes('"role":"merlin"'))

  for (const p of phones) {
    await button(p, "Reveal my role").click()
    await p.page.getByTestId("role-card").waitFor()
  }
  await merlin.page.waitForTimeout(400)
  await shot(merlin, "av-03-merlin")
  await shot(assassin, "av-04-assassin")
  await shot(loyal, "av-05-loyal")
  const seen = await merlin.page.getByTestId("role-card").innerText()
  check("Merlin's card shows the evil players", (await view(merlin)).game.known.length === 2 && seen.includes("The evil players"))
  for (const p of phones) await button(p, "Hide my card").click()
  await loyal.page.waitForTimeout(700)
  // The card is in the menu.
  await loyal.page.getByRole("button", { name: "Menu" }).click()
  await loyal.page.getByText("My role").click()
  await loyal.page.getByTestId("role-card").waitFor()
  check("the menu shows your card again", true)
  await shot(loyal, "av-06-menu-role")
  await loyal.page.reload()
  for (const p of phones) await button(p, "I'm ready to play").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "propose")
  check("everyone ready moves on to the first proposal", true)

  async function proposeAndVote(ids, approved) {
    const v = await view(phones[0])
    const leader = await phoneOf(v.game.leader)
    for (const id of ids) await leader.page.getByTestId("player").filter({ hasText: v.players.find(q => q.id === id).name }).click()
    await button(leader, `Propose team (${ids.length}/${ids.length})`).click()
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "vote")
    await button(leader, approved ? "Approved" : "Rejected or tie").click()
    return leader
  }

  const idOf = async p => (await view(p)).me
  const good = []
  for (const p of phones) if (!isEvil(roles[p.username])) good.push(p)
  const goodIds = await Promise.all(good.map(idOf))

  // One rejected team first.
  let v0 = await view(phones[0])
  const firstLeader = v0.game.leader
  await shot(await phoneOf(firstLeader), "av-07-propose")
  await proposeAndVote(goodIds.slice(0, 2), false)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "propose" && window.__jgRoom.view.game.rejects === 1)
  check("a rejection passes the leader on", (await view(phones[0])).game.leader !== firstLeader)

  async function quest(ids, n) {
    await proposeAndVote(ids, true)
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "mission")
    if (n === 1) await shot(await phoneOf(ids[0]), "av-08-mission-good")
    for (const id of ids) await button(await phoneOf(id), "Success").click()
    await waitAll(phones, () => window.__jgRoom.view.game?.phase === "result")
    await phones[0].page.getByTestId("quest-result").waitFor()
    if (n === 1) {
      await phones[0].page.waitForTimeout(600)
      await shot(phones[0], "av-09-result-flipping")
      await phones[0].page.waitForTimeout(2200)
      await shot(phones[0], "av-10-result")
    } else await phones[0].page.waitForTimeout(2600)
    for (const p of phones.slice(0, 3)) await button(p, n < 3 ? "Next quest" : "Continue").click()
  }
  await quest(goodIds.slice(0, 2), 1)
  await waitAll(phones, () => window.__jgRoom.view.game?.quest === 2)
  check("half the players ready moves on to quest 2", true)
  await quest(goodIds.slice(0, 3), 2)
  await waitAll(phones, () => window.__jgRoom.view.game?.quest === 3)
  await quest(goodIds.slice(0, 2), 3)
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "servants")
  await shot(assassin, "av-11-servants")
  await button(assassin, "Choose a target").click()
  await waitAll(phones, () => window.__jgRoom.view.game?.phase === "assassination")
  const targets = await assassin.page.getByTestId("option").allInnerTexts()
  check("the Assassin picks only from players they don't know are evil", targets.length === 3)
  await assassin.page.getByTestId("option").filter({ hasText: merlin.username }).click()
  await shot(assassin, "av-12-assassinate")
  await button(assassin, "Assassinate").click()
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await phones[0].page.getByTestId("side-evil").waitFor()
  await phones[0].page.waitForTimeout(500)
  await shot(phones[0], "av-13-end")
  check("naming Merlin wins it for evil", (await view(phones[0])).game.winner === "evil" && evilIds.length === 2)
})
process.exit(failed ? 1 : 0)
