// Checks every game on the platform (SPEC section 11.2).
import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync } from "node:fs"
import { GAMES } from "../games/index.js"
import { PLATFORM_ACTIONS } from "../worker/room/core.js"
import { seatedRoom, joinedRoom } from "./harness.js"

const rulesOf = id => readFileSync(new URL(`../games/${id}/rules.md`, import.meta.url), "utf8")

for (const def of Object.values(GAMES)) {
  describe(def.name, () => {
    it("has no action named like a platform action", () => {
      for (const name of Object.keys(def.actions ?? {})) expect(PLATFORM_ACTIONS.has(name)).toBe(false)
    })

    it("states the same minimum in rules.md as the lobby and server use", () => {
      expect(rulesOf(def.id)).toContain(`at least ${def.players.min} players`)
      if (def.teamMin) expect(rulesOf(def.id)).toContain(`at least ${def.teamMin} on each side`)
    })

    it("mentions every action and setting in rules.md", () => {
      const rules = rulesOf(def.id).toLowerCase()
      const words = {
        wordbirds: { raceReady: "ready", requestNewLetters: "new letters", answerNewLetters: "agree", proposeWinner: "round done", adjustScore: "scores" },
        gameofwhat: { submitQuestion: "write a question", submitAnswer: "writes an answer" },
        mrwhite: { eliminateMe: "i've been eliminated", guessWord: "one guess" },
        nominations: { submitSuperlative: "write a superlative", chooseRole: "choose how to play", pickTarget: "pick who it fits", vote: "votes" },
        overboard: { submitQuestion: "lock it in", move: "drag each hint", setReady: "tap ready", react: "react with the emoji" },
        typecast: { addName: "add a name", removeName: "remove", lockRoster: "lock in the list", castMove: "drag one word", submitCasting: "submit your casting", guessMove: "dragging the words", setReady: "tap ready" },
        secretphrase: { startAnswer: "start my answer", endAnswer: "done answering", revealPhrase: "guess the phrase", vote: "everyone votes" },
        thingsinrings: { becomeKnower: "be the knower", stepDown: "step down", setRings: "writes a secret rule", addPrefill: "starter words", removePrefill: "starter words", setKnowerReady: "taps ready", submitWords: "writes 5 words", submitMore: "writes 3 more", select: "picks a word", guess: "place it", resolve: "really belongs", keepGoing: "keep going", setHandSize: "how many words each team holds", moveWord: "move a word" },
        soclover: { submitBoard: "submit my board", moveCard: "drags the cards", rotateCard: "turn", submitGuess: "taps submit", secondAttempt: "try again" },
        whatonearth: { begin: "ready", award: "got it", endEarly: "end early", newWord: "new word", adjustScore: "scores" },
        samepage: { submitAnswers: "submit your answers", setMatchCount: "count how many", resolveRound: "resolve the round" },
      }[def.id] ?? {}
      for (const name of Object.keys(def.actions ?? {})) expect(rules).toContain(words[name] ?? name.toLowerCase())
      for (const s of Object.values(def.settings ?? {})) expect(rules).toContain(s.label.toLowerCase())
    })

    it("never shows a secret to a player it doesn't belong to, or to watchers", () => {
      // Games that start themselves (Things in Rings) test this in their own file.
      if (!def.secrets || def.autoStart) return
      const n = Math.max(def.players.min, 6)
      const { players } = def.teams === "boysGirls" ? seatedRoom(n / 2, n / 2, { gameId: def.id }) : joinedRoom(def.id, n)
      expect(players[0].act("start").ok).toBe(true)
      const core = players[0].core
      expect(core.s.gameId).toBe(def.id)
      // Whole JSON strings, so "pen" isn't found inside "pencil".
      for (const { value, visibleTo } of def.secrets(core.s.game)) {
        for (const c of players) {
          if (!visibleTo.includes(c.me)) expect(JSON.stringify(c.view)).not.toContain(`"${value}"`)
        }
        expect(JSON.stringify(def.view(core.s.game, null))).not.toContain(`"${value}"`)
      }
    })
  })
}

// Jack's UI standards (round 1): game screens are built from the shared kit,
// so a screen that types its own font size, or fades text below the 0.65
// floor, fails here.
describe("UI standards", () => {
  const files = dir => readdirSync(new URL(dir, import.meta.url)).filter(f => f.endsWith(".jsx")).map(f => `${dir}${f}`)
  const screens = Object.keys(GAMES).flatMap(id => files(`../games/${id}/screens/`))
  const shared = files("../app/components/")
  const read = f => readFileSync(new URL(f, import.meta.url), "utf8")

  it("game screens never type their own font size", () => {
    for (const f of screens) {
      const typed = read(f).match(/fontSize(?::\s*["'`\d]|=\{)/g)
      expect(typed, `${f} sets its own fontSize; use the kit or FONT_SIZE`).toBeNull()
    }
  })

  it("no text is faded below the 0.65 opacity floor", () => {
    for (const f of [...screens, ...shared]) {
      for (const [, v] of read(f).matchAll(/opacity:\s*(0?\.\d+)/g)) {
        expect(Number(v), `${f} uses opacity ${v}`).toBeGreaterThanOrEqual(0.65)
      }
    }
  })

  it("buttons and titles use sentence case", () => {
    // Two capitalised words in a row inside JSX text, like "Start Game".
    for (const f of [...screens, ...shared]) {
      const text = read(f).replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
      for (const [, t] of text.matchAll(/>\s*([A-Z][a-z]+ [A-Z][a-z]+)\s*</g)) {
        expect(["Mr. White", "Same Page", "Jack Games", "Secret Phrase", "Knower"].some(ok => t.includes(ok)), `${f}: "${t}" isn't sentence case`).toBe(true)
      }
    }
  })
})
