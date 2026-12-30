// Readings taken on Jack's iPhone (First to Worst's writing screen and the
// join screen), where the status bar once landed 189px too low.
import { describe, expect, it } from "vitest"
import { keyboardSlide } from "../app/lib/keyboard.js"

describe("keyboardSlide", () => {
  it("counts the slide once while the keyboard is up", () => {
    expect(keyboardSlide({ pageTop: 189, scrollY: 189, fixedTop: -189 })).toBe(189)
  })
  it("counts it once while the keyboard is closing", () => {
    expect(keyboardSlide({ pageTop: 189, scrollY: 0, fixedTop: 0 })).toBe(189)
  })
  it("ignores ordinary page scrolling", () => {
    expect(keyboardSlide({ pageTop: 48, scrollY: 48, fixedTop: 0 })).toBe(0)
  })
})
