// Every How to Play tutorial draws every screen at many moments without
// throwing, and every screen has its one line of text.
import { describe, it, expect } from "vitest"
import { renderToString } from "react-dom/server"
import { SCREENS } from "../app/gameScreens.js"

const withTutorials = Object.entries(SCREENS).filter(([, s]) => s.tutorial)

describe("tutorials", () => {
  it("exist for So Clover, Typecast, First to Worst, Overboard, Exquisite Corpse, Faker, Mr. White and Copycats", () => {
    expect(withTutorials.map(([id]) => id).sort()).toEqual(expect.arrayContaining(["copycats", "exquisitecorpse", "faker", "firsttoworst", "mrwhite", "overboard", "soclover", "typecast"]))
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
