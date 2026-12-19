// The theme contract (app/theme.js): every game names every surface and the
// text on it, and every pair is readable. Runs before every build.
import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync } from "node:fs"
import { GAMES } from "../games/index.js"
import { PAIRS, THEME_KEYS, HUB_THEME } from "../app/theme.js"

const lum = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
export const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

// Pairs that may sit below the usual minimum, each one a decision.
const EXCEPTIONS = {
  // Cream on orange-red, picked 2026-11-13 over a darker red (3.9:1).
  typecast: { "ink/bg": 3 },
}

const themes = { hub: HUB_THEME, ...Object.fromEntries(Object.values(GAMES).map(g => [g.id, g.theme])) }

describe("theme contract", () => {
  for (const [id, theme] of Object.entries(themes)) {
    it(`${id} sets every key as #RRGGBB`, () => {
      const bad = THEME_KEYS.filter(k => !/^#[0-9A-F]{6}$/i.test(theme[k] ?? ""))
      expect(bad).toEqual([])
    })
    it(`${id} pairs are readable`, () => {
      const low = PAIRS.map(([text, surface, min]) => {
        const need = EXCEPTIONS[id]?.[`${text}/${surface}`] ?? min
        const r = contrast(theme[text], theme[surface])
        return r < need ? `${text} ${theme[text]} on ${surface} ${theme[surface]}: ${r.toFixed(2)} < ${need}` : null
      }).filter(Boolean)
      expect(low).toEqual([])
    })
  }

  // A selected setting, vote choice or pick is the accent; unselected ones sit
  // on dark (settings, votes) or wl (badges), inside a mid modal. The accent
  // has to stand apart from all three or "selected" can't be seen.
  for (const [id, theme] of Object.entries(themes)) {
    it(`${id} accent stands out from dark, mid and wl`, () => {
      const close = ["dark", "mid", "wl"].map(k => [k, contrast(theme.accent, theme[k])])
        .filter(([, r]) => r < 1.5).map(([k, r]) => `accent ${theme.accent} vs ${k} ${theme[k]}: ${r.toFixed(2)} < 1.5`)
      expect(close).toEqual([])
    })
  }

  it("no theme still uses the old keys", () => {
    const old = Object.entries(themes).filter(([, t]) => ["inkRgb", "inputInk", "inputInkRgb"].some(k => k in t)).map(([id]) => id)
    expect(old).toEqual([])
  })

  // Shared components take text colors from the theme, never a guess.
  it("shared components don't hard-code text colors", () => {
    const dir = new URL("../app/components/", import.meta.url)
    const skip = new Set(["Hub.jsx", "gameList.jsx", "GameLog.jsx", "Picker.jsx", "ClueCard.jsx", "DrawingCanvas.jsx", "styles.js"])
    const hits = readdirSync(dir).filter(f => /\.jsx?$/.test(f) && !skip.has(f)).flatMap(f =>
      readFileSync(new URL(f, dir), "utf8").split("\n")
        .map((line, i) => (/color: ?"(#000|#000000|#FFF|#FFFFFF|white|black)"|color: ?"rgba\((0|255),/i.test(line) ? `${f}:${i + 1}` : null))
        .filter(Boolean))
    expect(hits).toEqual([])
  })
})
