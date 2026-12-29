// The hub's game log in 3 browsers plus Jack's: a game is logged when it
// starts, a Dummy Game never is, only Jack sees View logs, and test players
// (Bo Test, Cy Test) never show in it.
import { launch, finish, createRoom, joinAll, shot, button, waitFor, waitAll, phone, BASE, startGame } from "./e2elib.js"

const env = await launch([{ username: "Ana", lastName: "Lopez" }, { username: "Bo" }, { username: "Cy" }])
const { browser, phones, check } = env
const [ana] = phones
// Only games from this run: a random room code can match an old test game's.
const since = Date.now()
const logged = async () => (await (await fetch(`${BASE}/api/logs`)).json()).items.filter(e => e.at >= since)

const failed = await finish(env, async () => {
  // A real game.
  const code = await createRoom("samepage")
  await joinAll(phones, "samepage", code)
  check("a game isn't logged before it starts", !(await logged()).some(e => e.code === code))
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.phase === "playing")
  const entry = (await logged()).find(e => e.code === code)
  check("a started game is logged with everyone seated",
    entry?.game === "Same Page" && entry.source === "cloudflare" && entry.players.map(p => p.firstName).sort().join() === "Ana,Bo,Cy",
    JSON.stringify(entry))

  // A Dummy Game, started the same way.
  await ana.page.goto(`${BASE}/samepage`)
  await button(ana, "Dummy game").click()
  await waitFor(ana, () => window.__jgRoom?.view?.isDummy && !!window.__jgRoom.view.me)
  const dummy = await ana.page.evaluate(() => window.__jgRoom.view.code)
  for (const p of phones.slice(1)) {
    await p.page.goto(`${BASE}/samepage/${dummy}`)
    await waitFor(p, () => !!window.__jgRoom?.view?.me)
  }
  await startGame(ana)
  await waitAll(phones, () => window.__jgRoom.view.phase === "playing")
  check("a started Dummy Game is never logged", !(await logged()).some(e => e.code === dummy))

  // The hub: View logs is Jack's only.
  await ana.page.goto(`${BASE}/`)
  check("View logs is hidden from everyone but Jack", (await button(ana, "View logs").count()) === 0)
  const jack = await phone(browser, { username: "Jack", firstName: "Jack", lastName: "Brannen" }, check)
  await jack.page.goto(`${BASE}/`)
  await button(jack, "View logs").click()
  await jack.page.getByTestId("log-person").first().waitFor()
  await shot(jack, "log-01-by-player")
  check("By player lists Ana's Same Page game", await jack.page.getByTestId("log-person").filter({ hasText: "Ana Lopez" }).filter({ hasText: "Same Page" }).count() > 0)
  await button(jack, "By session").click()
  await jack.page.getByTestId("log-session").first().waitFor()
  await shot(jack, "log-02-by-session")
  const text = await jack.page.getByTestId("game-log").innerText()
  check("By session shows the real game", text.includes(code))
  check("By session never shows the Dummy Game", !text.includes(dummy))
  check("test players are hidden from the logs", !/Bo Test|Cy Test|Test agents/i.test(text))
  await button(jack, "By player").click()
  check("test players are hidden from By player", (await jack.page.getByTestId("log-person").filter({ hasText: /Bo Test|Cy Test/ }).count()) === 0)
  await jack.context.close()
})
process.exit(failed ? 1 : 0)
