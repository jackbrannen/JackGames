// Mind Reader in 4 browsers: the countdown, rapid typing, the clock leaving
// out a half-typed word, the reveal, Claude's phrase check, picking the next word,
// a round nobody types in, the end, and a Dummy Game's filled box.
import { launch, finish, createRoom, joinAll, view, shot, button, waitFor, waitAll, gamePhase, startGame } from "./e2elib.js"

const env = await launch([{ username: "Ana" }, { username: "Bartholomew" }, { username: "Cy" }, { username: "Di" }])
const { phones, check } = env
const [ana, bart, cy, di] = phones

const opened = () => waitAll(phones, () => window.__jgRoom.view.game?.phase === "typing" && window.__jgRoom.view.game.open)
const box = p => p.page.getByRole("textbox", { name: "Type a word" })
async function type(p, ...words) {
  for (const w of words) {
    const n = (await view(p)).game.mine.length
    await box(p).fill(w)
    await box(p).press("Enter")
    await waitFor(p, k => window.__jgRoom.view.game.mine?.length === k, n + 1)
  }
}
const picker = async () => {
  const id = (await view(ana)).game.picker
  const ids = await Promise.all(phones.map(p => view(p).then(v => v.me)))
  return phones[ids.indexOf(id)]
}
async function pick(text) {
  const p = await picker()
  await p.page.getByText("Pick the next word").waitFor()
  const chip = p.page.locator('button[data-testid="chip"]').filter({ hasText: text }).first()
  await chip.click()
  return p
}

const failed = await finish(env, async () => {
  const code = await createRoom("mindreader")
  await joinAll(phones, "mindreader", code)
  await ana.page.getByText("5 rounds · 30s to type").waitFor()
  check("the lobby says how long the game is", true)
  await shot(ana, "mr-01-lobby")
  await startGame(ana)
  await gamePhase(ana, "typing")
  await ana.page.getByTestId("countdown").waitFor()
  check("the word is hidden during the countdown", (await view(ana)).game.base === null && !(await ana.page.getByTestId("base-word").count()))
  await shot(ana, "mr-02-countdown")
  await opened()
  check("the box has focus, so you can type straight away", await box(ana).evaluate(el => el === document.activeElement))

  // Round 1: "sand" goes in, so the next word is one we know.
  await Promise.all([type(ana, "sand"), type(bart, "sand"), type(cy, "sand"), type(di, "zebra")])
  await box(ana).fill("SAND")
  await button(ana, "Add").click()
  await ana.page.getByText("You already have that one.").waitFor()
  check("a repeat is refused, and the box stays focused", (await view(ana)).game.mine.length === 1 && await box(ana).evaluate(el => el === document.activeElement))
  await ana.page.getByText("You already have that one.").waitFor({ state: "hidden", timeout: 15_000 })   // it slides off sideways
  await button(ana, "Done").click()
  await ana.page.getByText("You're in. Waiting for the others.").waitFor()
  await shot(ana, "mr-03-done")
  await box(di).fill("half typed")           // still in the box when time runs out
  await Promise.all([button(bart, "Done").click(), button(cy, "Done").click()])
  await waitFor(di, () => window.__jgRoom.view.game?.phase === "reveal", undefined, 40_000)
  check("a half-typed word is left out when time runs out", !(await view(ana)).game.chips.some(c => c.text === "half typed"))
  await waitFor(ana, () => window.__jgRoom.view.game?.phase === "pick", undefined, 30_000)
  const p1 = await pick("sand")
  await button(p1, "Use sand").click()

  // Round 2, after "sand": a match that's a phrase, a match that isn't, and
  // a phrase on its own.
  await opened()
  check("the picked word is the next one, on every phone", (await Promise.all(phones.map(view))).every(v => v.game.base === "sand"))
  await Promise.all([
    type(ana, "castle", "beach", "box", "hot"), type(bart, "sandcastle", "beaches", "dune", "storm"),
    type(cy, "sand castle", "dollar", "grain of rice on the kitchen floor"), type(di, "paper", "beach", "gritty"),
  ])
  // The status bar and the clock stay put however far you scroll.
  const pinned = await ana.page.evaluate(() => {
    const bar = document.querySelector("[data-testid=status-bar]"), timer = document.querySelector("[data-testid=timer]")
    let el = bar
    while (el && getComputedStyle(el).overflowY !== "auto") el = el.parentElement
    const pad = document.createElement("div")
    pad.style.height = "1500px"
    el.append(pad)
    const before = timer.getBoundingClientRect().top
    el.scrollTop = 600
    const ok = el.scrollTop === 600 && Math.abs(timer.getBoundingClientRect().top - before) < 1 && Math.abs(bar.getBoundingClientRect().bottom - before) < 1
    pad.remove()
    el.scrollTop = 0
    return ok
  })
  check("the timer bar stays in view while you scroll", pinned)
  await shot(ana, "mr-04-typing")
  for (const p of phones) await button(p, "Done").click()
  await gamePhase(ana, "reveal")
  await waitFor(ana, () => !!document.querySelector('[data-testid=label]'), undefined, 30_000)
  await shot(ana, "mr-05-reveal")
  await waitFor(ana, () => window.__jgRoom.view.game?.phase === "pick", undefined, 60_000)
  const p2 = await picker()
  await p2.page.getByText("Pick the next word").waitFor()
  const g = (await view(ana)).game
  const chip = text => g.chips.find(c => c.text === text)
  check("castle, sandcastle and sand castle all match", ["castle", "sandcastle", "sand castle"].every(t => chip(t).n === 2))
  check("each different word gets one bubble", await ana.page.locator('[data-testid=bubble]').count() === new Set(g.chips.map(c => c.k)).size)
  const lastK = g.order.at(-1).k
  const total = k => g.chips.filter(c => c.k === k).reduce((n, c) => n + c.pts, 0)
  check("the words go worst to best", g.order.every((o, i) => i === 0 || total(g.order[i - 1].k) <= total(o.k)) && await ana.page.locator('[data-testid=chip]').last().innerText() === g.chips.find(c => c.k === lastK).text)
  check("every word lands in its players' rows", await ana.page.locator('[data-testid=row-word]').count() === g.chips.length)
  console.log(`      phrases: ${g.failed ? "the check failed (no key?)" : g.chips.filter(c => c.phrase).map(c => c.text).join(", ")}`)
  if (!g.failed) {
    check("Claude calls castle a real term, and beach not", chip("castle").phrase && !chip("beach").phrase)
    check("a real term doubles its match points", chip("castle").pts === 4 && chip("beach").pts === 2)
  }
  await waitFor(p2, () => !!document.querySelector('button[data-testid="chip"]'))
  await shot(p2, "mr-06-picker")
  await shot(phones.find(p => p !== p2), "mr-07-not-picker")
  await pick("castle")
  await shot(p2, "mr-08-picked")
  await button(p2, `Use ${chip("castle").next}`).click()

  // Round 3: nobody types.
  await opened()
  for (const p of phones) await button(p, "Done").click()
  await gamePhase(ana, "wrap")
  await ana.page.getByText("Nobody typed a word. The next one is random.").waitFor()
  check("an empty round says the next word is random", true)
  await shot(ana, "mr-09-nobody")
  await button(ana, "Next round").click()
  await button(bart, "Next round").click()

  await opened()
  await type(cy, "dogs")
  for (const p of phones) await button(p, "Done").click()
  await waitFor(ana, () => window.__jgRoom.view.game?.phase === "pick", undefined, 20_000)
  const p4 = await pick("dogs")
  await button(p4, "Use dog").click()
  check("a picked plural becomes singular", true)

  await opened()
  await Promise.all([type(ana, "house"), type(bart, "house")])
  for (const p of phones) await button(p, "Done").click()
  await waitFor(ana, () => window.__jgRoom.view.game?.phase === "wrap", undefined, 20_000)
  await button(ana, "See final scores").click()
  await button(di, "See final scores").click()
  await waitAll(phones, () => window.__jgRoom.view.phase === "ended")
  await ana.page.getByTestId("chain").waitFor()
  check("the end shows everyone's words for every round", (await ana.page.getByTestId("recap").last().innerText()).includes("grain of rice on the kitchen floor"))
  await ana.page.waitForTimeout(400)
  await ana.page.evaluate(() => window.scrollTo(0, 500))
  check("the end screen's footer stays at the bottom while you scroll", await ana.page.evaluate(() => window.scrollY > 0 && Math.abs(document.querySelector("[data-testid=footer]").getBoundingClientRect().bottom - innerHeight) < 1))
  await ana.page.evaluate(() => window.scrollTo(0, 0))
  check("the end shows the chain", (await ana.page.getByTestId("chain").innerText()).includes("→"))
  check("and a card for every round", await ana.page.getByTestId("recap-card").count() >= 5)
  await ana.page.waitForTimeout(400)
  await shot(ana, "mr-10-end")
  await ana.page.getByTestId("chain").scrollIntoViewIfNeeded()
  await shot(ana, "mr-11-highlights")
  await ana.page.getByTestId("recap-card").last().scrollIntoViewIfNeeded()
  await shot(ana, "mr-12-recap")

  const dummy = await createRoom("mindreader", true)
  await joinAll([], "mindreader", dummy)
  for (const p of phones) {
    await p.page.goto(`${process.env.BASE ?? "http://127.0.0.1:3433"}/mindreader/${dummy}`)
    await waitFor(p, () => !!window.__jgRoom?.view?.me)
  }
  await startGame(ana)
  await opened()
  await waitFor(ana, () => !!document.querySelector("input[type=text]")?.value)
  check("a Dummy Game fills in the box", true)
})
process.exit(failed ? 1 : 0)
