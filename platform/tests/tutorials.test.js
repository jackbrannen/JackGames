// Every How to Play tutorial draws every screen at many moments without
// throwing, and every screen has its one line of text.
import { describe, it, expect } from "vitest"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { renderToString } from "react-dom/server"
import { SCREENS } from "../app/gameScreens.js"
import { apart } from "../app/components/tutorial/film.jsx"

const withTutorials = Object.entries(SCREENS).filter(([, s]) => s.tutorial)

describe("tutorials", () => {
  // The hub, lobby and in-game menu all read SCREENS[id].tutorial, so a
  // tutorial hooked up there replaces the written rules in all three.
  const built = readdirSync(new URL("../games/", import.meta.url)).filter(id => existsSync(new URL(`../games/${id}/tutorial.jsx`, import.meta.url)))
  it("every tutorial.jsx is hooked up, so the hub shows it instead of the written rules", () => {
    expect(built.length).toBeGreaterThan(0)
    expect(withTutorials.map(([id]) => id).sort()).toEqual(built.sort())
  })
  it("the browser test opens every one from the hub", () => {
    const e2e = readFileSync(new URL("./e2e-tutorials.js", import.meta.url), "utf8")
    expect(built.filter(id => !e2e.includes(`["${id}", `))).toEqual([])
  })
  it("Next visibly lights up when a screen ends", () => {
    expect(withTutorials.filter(([, s]) => apart(s.tutorial.btn, s.tutorial.dark) < 60).map(([id]) => id)).toEqual([])
  })
  for (const [id, s] of withTutorials) {
    it(`${id}: every screen draws`, () => {
      for (const step of s.tutorial.steps) {
        expect(step.text.trim().length).toBeGreaterThan(0)
        expect(step.ms).toBeGreaterThan(0)
        for (let t = 0; t <= step.ms + 300; t += 97) renderToString(step.scene(t))
      }
    })
  }
})
