// The animated How to Play screens, on three screen sizes: everything fits
// without scrolling, in order (count, text, animation, Replay, Next), an
// animation plays once until Replay, Next lights up when it ends, and Back, the X and the hub's last
// button all work. The games run side by side, eight phones at a time
// (ONLY=drawful,avalon picks some). Then
// the same tutorial from a So Clover lobby and from its in-game menu.
import { BASE, launch, shot, button, createRoom, joinAll, startGame } from "./e2elib.js"

const GAMES = [["soclover", "So Clover"], ["typecast", "Typecast"], ["firsttoworst", "First to Worst"], ["overboard", "Overboard"], ["exquisitecorpse", "Exquisite Corpse"], ["faker", "Faker"], ["mrwhite", "Mr. White"], ["copycats", "Copycats"],
  ["gameofwhat", "The Game of What"], ["wordbirds", "Word Birds"], ["thingsinrings", "Things in Rings"], ["soundboard", "Sound Board"], ["drawful", "Drawful"], ["whatonearth", "What On Earth"], ["secretphrase", "Secret Phrase"], ["telestrations", "Telestrations"], ["hearingvoices", "Hearing Voices"], ["samepage", "Same Page"], ["bananawars", "Banana Wars"], ["mindreader", "Mind Reader"], ["reversecharades", "Reverse Charades"], ["codenames", "Codenames"], ["avalon", "Avalon"], ["decrypto", "Decrypto"], ["fishbowl", "Fishbowl"]]
  .filter(([id]) => !process.env.ONLY || process.env.ONLY.split(",").includes(id))
const SIZES = [[390, 844], [360, 640], [1180, 820]]
const { browser, phones, check, results } = await launch(Array.from({ length: 8 }, (_, i) => ({ username: `zzTutor${i}` })))

async function walk(phone, game, name) {
  const { page } = phone
  const id = t => page.getByTestId(t)
  const stage = () => id("tutorial-stage").innerHTML()
  const playing = on => page.locator(`[data-testid=tutorial-stage][data-playing=${on}]`).waitFor({ timeout: 15000 })
  for (const [w, h] of SIZES) {
    const at = `${name} ${w}×${h}`
    await page.setViewportSize({ width: w, height: h })
    await page.goto(BASE)
    await page.getByRole("button", { name: `How to play ${name}`, exact: true }).click()
    const total = Number((await id("tutorial-count").innerText()).split(" of ")[1])
    const order = await page.evaluate(() => ["count", "text", "stage", "replay", "next"].map(k => {
      const r = document.querySelector(`[data-testid=tutorial-${k}]`).getBoundingClientRect()
      return [Math.round(r.top), Math.round(r.bottom)]
    }))
    check(`${at}: in order and all on screen`, order.every(([top, bottom], i) => bottom <= h && (i === 0 || top >= order[i - 1][1])), JSON.stringify(order))
    const pop = await id("tutorial-box").boundingBox()
    const edge = await id("tutorial-screen").boundingBox()
    check(`${at}: a pop-up with the game's page around it, and the phone's edge inside it`, pop.x >= 8 && pop.y >= 8 && pop.x + pop.width <= w - 8 && pop.y + pop.height <= h - 8
      && edge.x > pop.x && edge.x + edge.width < pop.x + pop.width && edge.y + edge.height < pop.y + pop.height, JSON.stringify([pop, edge]))
    const spots = new Set()
    for (let k = 1; k <= total; k++) {
      await page.getByText(`${k} of ${total}`, { exact: true }).waitFor()
      const box = await id("tutorial-stage").boundingBox()
      spots.add([box.x, box.y, box.width].map(Math.round).join())
      if (k < total) await id("tutorial-next").click()
    }
    check(`${at}: the animation never moves between its ${total} screens`, spots.size === 1)
    if (w === 390) {
      check(`${name}: no written rules`, !(await page.getByText("All the rules").count()) && !(await button(phone, "Got it").count()))
      const look = () => id("tutorial-next").evaluate(el => Promise.all(el.getAnimations().map(a => a.finished.catch(() => {}))).then(() => getComputedStyle(el).backgroundColor))
      await playing(true)
      const quiet = await id("tutorial-back").evaluate(el => getComputedStyle(el).backgroundColor)
      check(`${name}: Next is quiet and Replay hidden while it plays`, (await look()) === quiet && !(await id("tutorial-replay").isVisible()))
      await playing(false)
      check(`${name}: Next lights up and Replay appears when it ends`, (await look()) !== quiet && await id("tutorial-replay").isVisible())
      const end = await stage()
      await page.waitForTimeout(2000)   // long enough for a loop to have started over
      check(`${name}: it plays once and stays on its last frame`, (await stage()) === end)
      await id("tutorial-replay").click()
      await playing(true)
      check(`${name}: Replay plays it again`, (await stage()) !== end)
      await id("tutorial-back").click()
      check(`${name}: Back goes back`, (await id("tutorial-count").innerText()) === `${total - 1} of ${total}`)
      await id("tutorial-next").click()
    }
    await shot(phone, `tutorial-${game}-${w}`)
    await id("tutorial-close").click()
    check(`${at}: the X closes it`, (await id("tutorial").count()) === 0)
  }
  await page.getByRole("button", { name: `How to play ${name}`, exact: true }).click()
  while (!(await button(phone, "Play").count())) await id("tutorial-next").click()
  await button(phone, "Play").click()
  await page.waitForURL(`**/${game}**`)
  check(`${name}: the hub's last screen starts the game`, true)
}

const queue = [...GAMES]
await Promise.all(phones.map(async phone => {
  for (let next; (next = queue.shift());) {
    const [game, name] = next
    await walk(phone, game, name).catch(e => check(`${name}: browser run finished`, false, e.message.split("\n")[0]))
  }
}))

async function inRoom() {
  const [p] = phones
  await Promise.all(phones.map(x => x.page.setViewportSize({ width: 390, height: 844 })))
  await joinAll(phones, "soclover", await createRoom("soclover"))
  const id = t => p.page.getByTestId(t)
  // On top of everything, with a Done that closes it.
  const works = async where => {
    await id("tutorial").waitFor()
    const onTop = await id("tutorial-close").evaluate(el => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) })
    for (let k = 1; k < 18; k++) await id("tutorial-next").click()
    await shot(p, `tutorial-from-${where}`)
    await button(p, "Done").click()
    check(`it opens from the ${where}, on top, and Done closes it`, onTop && (await id("tutorial").count()) === 0)
  }
  await button(p, "How to play").click()
  await works("lobby")
  await startGame(p)
  await p.page.getByRole("button", { name: "Menu", exact: true }).click()
  await p.page.getByRole("button", { name: "How to play" }).click()
  await works("menu")
}
await inRoom().catch(e => check("in a room: browser run finished", false, e.message.split("\n")[0]))
await browser.close()
const failed = results.filter(r => !r.ok).length
console.log(`\n${results.length - failed} passed, ${failed} failed.`)
process.exit(failed ? 1 : 0)
