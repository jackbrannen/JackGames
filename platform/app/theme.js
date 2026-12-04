// The theme contract. Every game's theme names each surface AND the text
// color that sits on it, so no shared component ever guesses ("white on the
// modal", "black on the accent"). tests/theme.test.js fails the build if a
// theme is missing a key or a pair below is hard to read.
//
//   surface   text on it   used for
//   bg        ink          the page
//   status    statusInk    the status bar
//   dark      onDark       footer, lobby header, notices, tray, player rows
//   mid       onMid        modals, the menu drawer
//   wl        onWl         secondary buttons, count badges, off states
//   panel     onPanel      pick rows and cards on the page
//   input     onInput      text boxes (placeholder: onInput at 65%)
//   accent    onAccent     selected picks, winner badges, "secret" boxes
//   btn       btnText      the main footer button
//   notifBg   onNotif      toasts, the watching bar
//   bg        nameInk      a name or emphasized value in a sentence on the page
//   mid       nameOnMid    a name or emphasized value in a modal
//
// Games may add their own keys (cards, team colors) next to these.

export const PAIRS = [
  ["ink", "bg", 4.5], ["statusInk", "status", 4.5], ["onDark", "dark", 4.5], ["onMid", "mid", 4.5],
  ["onWl", "wl", 4.5], ["onPanel", "panel", 4.5], ["onInput", "input", 4.5], ["onAccent", "accent", 4.5],
  ["btnText", "btn", 4.5], ["onNotif", "notifBg", 4.5], ["nameInk", "bg", 3], ["nameOnMid", "mid", 3],
]
export const THEME_KEYS = [...new Set(PAIRS.flat().filter(k => typeof k === "string"))]

// Faded text (subtitles, placeholders, secondary labels).
export const MUTED = 0.65

// "#RRGGBB" at an opacity, for faded text, dividers and rings.
export function alpha(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

// The hub and game log have no game theme; their fixed colors live here so
// static styles (modals, section headers) still resolve there.
export const HUB_THEME = {
  bg: "#111118", ink: "#FFFFFF", status: "#26262E", statusInk: "#FFFFFF", dark: "#111118", onDark: "#FFFFFF",
  mid: "#1C1C26", onMid: "#FFFFFF", wl: "#3A3A44", onWl: "#FFFFFF", panel: "#26262E", onPanel: "#FFFFFF",
  input: "#21232E", onInput: "#FFFFFF", accent: "#FBDF54", onAccent: "#000000", btn: "#FBDF54", btnText: "#000000",
  notifBg: "#26262E", onNotif: "#FFFFFF", nameInk: "#FBDF54", nameOnMid: "#FBDF54",
}

// CSS variables for every contract key (--ink, --on-mid, ...) plus
// --placeholder, set on <body> so static style objects can use var(--on-mid).
export function themeVars(theme) {
  const vars = {}
  for (const k of THEME_KEYS) vars[`--${k.replace(/[A-Z]/g, c => "-" + c.toLowerCase())}`] = theme[k]
  vars["--placeholder"] = alpha(theme.onInput, MUTED)
  return vars
}

// A CSS-variable color at an opacity, for static styles: fade("on-mid", 0.85).
export const fade = (v, a) => `color-mix(in srgb, var(--${v}) ${Math.round(a * 100)}%, transparent)`
