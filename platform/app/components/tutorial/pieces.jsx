// The tutorials' shared cast: each player's face and hand in that player's
// own color, the soft highlight pulse, the typing caret and the mock button.
// Every piece is placed by its center (the hand by its fingertip) in the
// stage's own 340 × 400 coordinates. What's on the phones is inside the
// bordered SCREEN; people stand outside it and their hands reach in.
import { caretOn, clamp01, easeBack, prog } from "./motion.js"

// One color per player: the hand's fill, and the filter that turns the
// standard yellow emoji into that color. "You" is always yellow.
export const PLAYER = {
  you: { hand: "#FFC933", tint: "none" },
  coral: { hand: "#FF8A7A", tint: "hue-rotate(-42deg) saturate(1.15)" },
  blue: { hand: "#4FCBFF", tint: "hue-rotate(165deg) saturate(1.3) brightness(1.05)" },
  violet: { hand: "#D3A4FF", tint: "hue-rotate(215deg) saturate(1.1) brightness(1.1)" },
  green: { hand: "#8EDB8A", tint: "hue-rotate(62deg) saturate(1.05)" },
  pink: { hand: "#FF9AD5", tint: "hue-rotate(-85deg) saturate(1.05) brightness(1.1)" },
  teal: { hand: "#5FE0C8", tint: "hue-rotate(120deg) saturate(1.05)" },
}

// Where what you'd see on a phone sits: its left edge, width and middle.
export const AREA = { x: 45, w: 250, cx: 170 }
// The bordered phone screen around it.
export const SCREEN = { x: 36, y: 6, w: 268, h: 336 }
// Outside it: you are always top right; everyone else is clustered bottom
// left. In team games your teammates are bottom right instead, on your side,
// and someone on neither side is top left, across from you.
export const ALONE = { x: 329, y: 34 }
export const CREW = [{ x: 28, y: 374 }, { x: 69, y: 368 }, { x: 109, y: 377 }]
export const MATES = [{ x: 312, y: 374 }, { x: 271, y: 368 }, { x: 231, y: 377 }]
export const APART_SPOT = { x: 11, y: 34 }
// Where a player's hand waits, beside their face.
export const restOf = p => (p.y > 200 ? { x: p.x + (p.x > 200 ? -20 : 14), y: p.y - 8 } : { x: p.x + (p.x > 200 ? -18 : 6), y: p.y + 52 })

// For anything that slides on or off the phone: cut off at the screen's edge.
export const Clip = ({ children }) => (
  <div data-clip style={{ position: "absolute", left: SCREEN.x + 2, top: SCREEN.y + 2, width: SCREEN.w - 4, height: SCREEN.h - 4, borderRadius: 12, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: -SCREEN.x - 2, top: -SCREEN.y - 2, width: 340, height: 400 }}>{children}</div>
  </div>
)

export const at = (x, y, w, h) => ({ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h })

const FACES = { happy: "🙂", think: "🤔", shush: "🤫", laugh: "😆" }

export function Face({ x, y, player, face = "happy", label, size = 42, shown = 1, bob = 0 }) {
  if (shown <= 0) return null
  return (
    <div data-person style={{ ...at(x, y + bob, size, size), opacity: clamp01(shown), transform: `scale(${0.6 + 0.4 * clamp01(shown)})`, zIndex: 20 }}>
      <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.9, lineHeight: 1, filter: player.tint }}>{FACES[face]}</div>
      {label && (
        <div style={{ position: "absolute", top: size, left: 0, right: 0, whiteSpace: "nowrap", textAlign: "center", fontSize: 12, fontWeight: 900, lineHeight: 1.2 }}>{label}</div>
      )}
    </div>
  )
}

// Someone talking out loud: `b` is { says, x, y, w, tail, end }, the bubble's
// top left corner and width, and where its tail's tip points. It pops in at
// `start`; `gone` (0 to 1) fades it out. `bobAt` bobs the speaker meanwhile.
export function Bubble({ b, t, start, gone = 0, bg = "#FFFFFF", ink = "#1D1D1D" }) {
  const tall = b.h ?? 36   // more than one line needs a taller one
  const p = prog(t, start, 320, easeBack)
  const shown = Math.min(prog(t, start, 160), 1 - gone)
  if (shown <= 0) return null
  const base = b.end < b.y ? b.y + 2 : b.y + tall - 2
  return (
    <div data-person style={{ position: "absolute", inset: 0, opacity: shown, zIndex: 15, transformOrigin: `${b.tail}px ${b.end}px`, transform: `scale(${0.8 + 0.2 * p})` }}>
      <svg width="340" height="400" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <path d={`M${b.tail - 6} ${base}L${b.tail} ${b.end}L${b.tail + 6} ${base}Z`} fill={bg} />
      </svg>
      <div style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: tall, padding: b.h ? "0 12px" : 0, boxSizing: "border-box", textAlign: "center", lineHeight: 1.33, borderRadius: 14, background: bg, color: ink, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13.5, fontWeight: 800, whiteSpace: b.h ? "normal" : "nowrap" }}>{b.says}</div>
    </div>
  )
}
export const bobAt = (t, start, dur = 900) => (t > start && t < start + dur ? -5 * Math.abs(Math.sin((t - start) / 130)) : 0)

// A timer bar's fill, `left` from 1 to 0. It's squeezed on a layer of its
// own, never redrawn: changing its width left thin lines behind where its edge
// had been.
export const Drain = ({ left, color, h = 8 }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: h, background: color, willChange: "transform", transformOrigin: "0 0", transform: `scaleX(${clamp01(left)})` }} />
)

// A pointing hand, its fingertip at (x, y): one outline, all in the
// player's color. A press squeezes it a little and shows a ring where it
// touches.
export function Hand({ x, y, player, press = 0, shown = 1 }) {
  if (shown <= 0) return null
  const line = "#1D1D1D"
  return (
    <div data-person style={{ position: "absolute", left: x - 12, top: y - 2, width: 40, height: 47, opacity: shown, zIndex: 40, pointerEvents: "none" }}>
      {press > 0 && (
        <div style={{ position: "absolute", left: 12 - 14, top: 2 - 14, width: 28, height: 28, borderRadius: "50%", border: `3px solid ${player.hand}`, opacity: press * 0.9, transform: `scale(${0.5 + 0.6 * press})` }} />
      )}
      <svg viewBox="0 0 40 47" width="40" height="47" style={{ display: "block", overflow: "visible", transformOrigin: "12px 2px", transform: `scale(${1 - 0.12 * press}) rotate(${-8 + 6 * press}deg)`, filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.35))" }}>
        <path d="M8.4 25.5V5.9a3.9 3.9 0 0 1 7.8 0V16.4a3.5 3.5 0 0 1 7 .5V18.2a3.4 3.4 0 0 1 6.8.4V20a3.1 3.1 0 0 1 6.2.3V30.5C36.2 39.5 31 44.6 23.4 44.6H20.6C15.6 44.6 12.6 42.6 9.8 38.6L2.9 29C1.3 26.7 1.8 24.3 3.6 23.3C5.3 22.4 7.1 23.2 8.4 25.5Z"
          fill={player.hand} stroke={line} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M16.2 17V23.5M23.2 18.5V24M30 20.5V25" stroke={line} strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    </div>
  )
}

// The players working together, with their hands. `hands` line up with
// `players` ([{ player, label }]); a missing one isn't drawn.
export function Crew({ t, players, face = "think", shown = [1, 1, 1], bob = 0, hands = [] }) {
  return (
    <>
      {players.map((m, i) => <Face key={i} {...CREW[i]} player={m.player} label={m.label} face={face} shown={shown[i]} bob={-4 * bob * Math.abs(Math.sin((t - i * 120) / 260))} />)}
      {hands.map((h, i) => h && <Hand key={i} player={players[i].player} {...h} />)}
    </>
  )
}

// A player's raised hand, voting in the room.
export const RaisedHand = ({ x, y, player, shown = 1 }) => shown > 0 && (
  <div data-person style={{ ...at(x, y + 14 * (1 - shown), 36, 36), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, lineHeight: 1, filter: player.tint, opacity: clamp01(shown), zIndex: 22 }}>✋</div>
)

// A soft glow around a spot, breathing while it's on.
export function Pulse({ x, y, w, h, t, start, dur, color = "#FFF3A8", round = 4 }) {
  const d = t - start
  if (d < 0 || d > dur) return null
  const fade = Math.min(1, d / 180, (dur - d) / 180)
  const breath = 0.55 + 0.45 * Math.sin((d / 650) * Math.PI * 2 - Math.PI / 2)
  return (
    <div data-person style={{ ...at(x, y, w, h), borderRadius: round, zIndex: 30, pointerEvents: "none", opacity: fade,
      background: `rgba(255,243,168,${0.18 + 0.14 * breath})`, boxShadow: `0 0 0 ${2 + 2 * breath}px ${color}, 0 0 ${10 + 10 * breath}px ${4 + 4 * breath}px rgba(255,236,140,0.55)` }} />
  )
}

export const Caret = ({ t, color = "#1A1A1A", h = 14 }) => (
  <span style={{ display: "inline-block", width: 2, height: h, marginLeft: 1, verticalAlign: "middle", background: color, opacity: caretOn(t) ? 1 : 0 }} />
)

// A footer-style button drawn in the scene.
export function MockButton({ x, y, w, h = 38, bg, ink, label, size = 14, shown = 1, pressed = 0 }) {
  if (shown <= 0) return null
  return (
    <div style={{ ...at(x, y, w, h), background: bg, color: ink, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size, fontWeight: 900, opacity: clamp01(shown), transform: `scale(${1 - 0.05 * pressed})`, zIndex: 8, whiteSpace: "nowrap" }}>
      {label}
    </div>
  )
}
