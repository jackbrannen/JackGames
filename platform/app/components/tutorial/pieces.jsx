// The tutorials' shared cast: colored smileys (one color per player, shared
// with that player's glove), the cartoon glove that drags, turns and taps,
// the soft highlight pulse, the typing caret and the phone frame. Every
// piece is placed by its center (the glove by its fingertip) in the stage's
// own 340 × 360 coordinates.
import { caretOn, clamp01 } from "./motion.js"

export const LINE = "#1D1D1D"

// One color per player. "You" is always yellow.
export const PLAYER = {
  you: "#FFD23F",
  coral: "#FF7A6B",
  blue: "#5AB0F7",
  violet: "#B79BFF",
  mint: "#5EE0B0",
}

export const at = (x, y, w, h) => ({ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h })

// face: "happy", "think" or "shush" (finger to lips, for whoever sits out).
export function Smiley({ x, y, color, face = "happy", label, size = 36, shown = 1, bob = 0 }) {
  if (shown <= 0) return null
  const eyes = face === "think" ? [[16, 14], [27, 14]] : [[14.5, 16], [25.5, 16]]
  return (
    <div style={{ ...at(x, y + bob, size, size), opacity: clamp01(shown), transform: `scale(${0.6 + 0.4 * clamp01(shown)})`, zIndex: 20 }}>
      <svg viewBox="0 0 40 40" width={size} height={size} style={{ display: "block", overflow: "visible" }}>
        <circle cx="20" cy="20" r="18" fill={color} stroke={LINE} strokeWidth="2" />
        {eyes.map(([cx, cy]) => <ellipse key={cx} cx={cx} cy={cy} rx="2.3" ry="3.1" fill={LINE} />)}
        {face === "happy" && <path d="M12.5 24 Q20 31.5 27.5 24" fill="none" stroke={LINE} strokeWidth="2.4" strokeLinecap="round" />}
        {face === "think" && <>
          <path d="M23 9.5 L30 8" stroke={LINE} strokeWidth="2" strokeLinecap="round" />
          <path d="M15 27.5 L25.5 25.5" stroke={LINE} strokeWidth="2.4" strokeLinecap="round" />
        </>}
        {face === "shush" && <>
          <ellipse cx="20" cy="27" rx="3" ry="2.4" fill={LINE} />
          <rect x="17.8" y="17" width="4.6" height="15" rx="2.3" fill="#FFFFFF" stroke={LINE} strokeWidth="1.6" />
          <rect x="14" y="29" width="12.5" height="10" rx="4" fill="#FFFFFF" stroke={LINE} strokeWidth="1.6" />
        </>}
      </svg>
      {label && (
        <div style={{ position: "absolute", top: size + 1, left: -20, right: -20, textAlign: "center", fontSize: 12, fontWeight: 900, color: "#FFFFFF", textShadow: "0 1px 2px rgba(0,0,0,0.6)" }}>{label}</div>
      )}
    </div>
  )
}

// The glove, its fingertip at (x, y). A press squeezes it a little and
// shows a ring where it touches.
export function Glove({ x, y, color, press = 0, shown = 1 }) {
  if (shown <= 0) return null
  return (
    <div style={{ position: "absolute", left: x - 12, top: y - 2, width: 40, height: 46, opacity: shown, zIndex: 40, pointerEvents: "none" }}>
      {press > 0 && (
        <div style={{ position: "absolute", left: 12 - 14, top: 2 - 14, width: 28, height: 28, borderRadius: "50%", border: `3px solid ${color}`, opacity: press * 0.9, transform: `scale(${0.5 + 0.6 * press})` }} />
      )}
      <svg viewBox="0 0 40 46" width="40" height="46" style={{ display: "block", overflow: "visible", transformOrigin: "12px 2px", transform: `scale(${1 - 0.12 * press}) rotate(${-8 + 6 * press}deg)`, filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.35))" }}>
        <rect x="17" y="12" width="7.5" height="13" rx="3.7" fill="#FFFFFF" stroke={LINE} strokeWidth="1.8" />
        <rect x="23.5" y="15" width="7" height="12" rx="3.5" fill="#FFFFFF" stroke={LINE} strokeWidth="1.8" />
        <rect x="7.5" y="1" width="9" height="24" rx="4.5" fill="#FFFFFF" stroke={LINE} strokeWidth="1.8" />
        <rect x="6" y="17" width="25" height="19" rx="8" fill="#FFFFFF" stroke={LINE} strokeWidth="1.8" />
        <path d="M10.5 24 L10.5 17" stroke={LINE} strokeWidth="1.4" strokeLinecap="round" />
        <ellipse cx="5.5" cy="26" rx="4.5" ry="7" transform="rotate(-28 5.5 26)" fill="#FFFFFF" stroke={LINE} strokeWidth="1.8" />
        <rect x="8" y="34" width="21" height="10" rx="3" fill={color} stroke={LINE} strokeWidth="1.8" />
      </svg>
    </div>
  )
}

// A soft glow around a spot, breathing while it's on.
export function Pulse({ x, y, w, h, t, start, dur, color = "#FFF3A8", round = 4 }) {
  const d = t - start
  if (d < 0 || d > dur) return null
  const fade = Math.min(1, d / 180, (dur - d) / 180)
  const breath = 0.55 + 0.45 * Math.sin((d / 650) * Math.PI * 2 - Math.PI / 2)
  return (
    <div style={{ ...at(x, y, w, h), borderRadius: round, zIndex: 30, pointerEvents: "none", opacity: fade,
      background: `rgba(255,243,168,${0.18 + 0.14 * breath})`, boxShadow: `0 0 0 ${2 + 2 * breath}px ${color}, 0 0 ${10 + 10 * breath}px ${4 + 4 * breath}px rgba(255,236,140,0.55)` }} />
  )
}

export const Caret = ({ t, color = "#1A1A1A", h = 14 }) => (
  <span style={{ display: "inline-block", width: 2, height: h, marginLeft: 1, verticalAlign: "middle", background: color, opacity: caretOn(t) ? 1 : 0 }} />
)

// Your own phone, its screen at PHONE (stage coordinates, so what's on it is
// placed like everything else). `slide` 0-1 slides it away to the left with
// all it shows (the handoff).
export const PHONE = { x: 55, y: 11, w: 270, h: 338, cx: 190 }
export function Phone({ bg, slide = 0, children }) {
  if (slide >= 1) return null
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 5, transformOrigin: "190px 180px", transform: `translate(${-390 * slide}px, ${30 * slide}px) rotate(${-12 * slide}deg)`, opacity: 1 - 0.5 * slide }}>
      <div style={{ position: "absolute", left: PHONE.x - 5, top: PHONE.y - 5, width: PHONE.w + 10, height: PHONE.h + 10, background: "#141414", borderRadius: 26, boxShadow: "0 8px 22px rgba(0,0,0,0.35)" }} />
      <div style={{ position: "absolute", left: PHONE.x, top: PHONE.y, width: PHONE.w, height: PHONE.h, background: bg, borderRadius: 21 }} />
      {children}
    </div>
  )
}

// A footer-style button drawn in the scene.
export function MockButton({ x, y, w, h = 38, bg, ink, label, size = 14, shown = 1, pressed = 0 }) {
  if (shown <= 0) return null
  return (
    <div style={{ ...at(x, y, w, h), background: bg, color: ink, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size, fontWeight: 900, opacity: clamp01(shown), transform: `scale(${1 - 0.05 * pressed})`, zIndex: 8, whiteSpace: "nowrap" }}>
      {label}
    </div>
  )
}

// A name tag over something being moved, in the mover's color.
export const Tag = ({ x, y, color, text, shown = 1 }) => shown <= 0 ? null : (
  <div style={{ position: "absolute", left: x, top: y, transform: "translate(-50%, -100%)", background: color, color: LINE, fontSize: 11, fontWeight: 900, padding: "1px 6px", whiteSpace: "nowrap", opacity: clamp01(shown), zIndex: 35, border: `1.5px solid ${LINE}` }}>{text}</div>
)
