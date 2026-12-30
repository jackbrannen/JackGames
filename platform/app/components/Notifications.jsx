// Strips at the top of the screen for pokes, messages and toasts. They
// arrive over the room socket and are never stored. Everyone sees every
// poke and message, their own included. A poke aimed at me pings, vibrates
// and flashes. Tap or swipe to dismiss; each goes after 4 s.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { useKeyboardSlide } from "./Footer.jsx"
import { sideX } from "./styles.js"
import { MUTED } from "../theme.js"

export function playPing() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = "sine"
    osc.frequency.setValueAtTime(900, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.35)
    gain.gain.setValueAtTime(0.35, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.5)
  } catch {}
}

export default function Notifications() {
  const { conn, theme, view } = useRoomCtx()
  const [items, setItems] = useState([])
  const meRef = useRef(view?.me)
  meRef.current = view?.me
  const touches = useRef({})
  const slide = useKeyboardSlide()

  useEffect(() => conn.onEvent(msg => {
    if (msg.t !== "notify") return
    const forMe = msg.kind === "poke" && msg.toId === meRef.current
    const byMe = !!msg.fromId && msg.fromId === meRef.current
    setItems(prev => (prev.some(n => n.id === msg.id) ? prev : [{ ...msg, forMe, byMe, exiting: false }, ...prev]))
    if (forMe) {
      if (navigator.vibrate) navigator.vibrate([80, 40, 160])
      playPing()
    }
    setTimeout(() => setItems(prev => prev.map(n => (n.id === msg.id ? { ...n, exiting: true } : n))), 3500)
    setTimeout(() => setItems(prev => prev.filter(n => n.id !== msg.id)), 4000)
  }), [conn])

  function dismiss(id) {
    setItems(prev => prev.map(n => (n.id === id ? { ...n, exiting: true } : n)))
    setTimeout(() => setItems(prev => prev.filter(n => n.id !== id)), 450)
  }

  return (
    <>
      <style>{`
        @keyframes notifEnter { from { transform: translateX(60px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        @keyframes notifExit  { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-16px); opacity: 0; } }
        @keyframes notifPoke  {
          0%   { transform: translateX(60px); opacity: 0; background: ${theme.notifBg}; color: ${theme.onNotif}; }
          25%  { transform: translateX(0); opacity: 1; background: ${theme.accent}; color: ${theme.onAccent}; }
          50%  { background: ${theme.notifBg}; color: ${theme.onNotif}; }
          70%  { background: ${theme.accent}; color: ${theme.onAccent}; }
          100% { background: ${theme.notifBg}; color: ${theme.onNotif}; opacity: 1; }
        }
      `}</style>
      <div style={{ position: "fixed", top: 12 + slide, right: sideX(12), left: sideX(12), zIndex: 260, display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end", pointerEvents: "none" }}>
        {items.map(n => (
          <div key={n.id} data-testid="notification"
            onClick={() => dismiss(n.id)}
            onTouchStart={e => { touches.current[n.id] = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
            onTouchMove={e => {
              const s = touches.current[n.id]
              if (!s) return
              const dx = e.touches[0].clientX - s.x
              const dy = e.touches[0].clientY - s.y
              e.currentTarget.style.transform = `translate(${dx}px, ${dy}px)`
              e.currentTarget.style.opacity = `${Math.max(0, 1 - Math.hypot(dx, dy) / 120)}`
            }}
            onTouchEnd={e => {
              const s = touches.current[n.id]
              delete touches.current[n.id]
              if (!s) return
              const dist = Math.hypot(e.changedTouches[0].clientX - s.x, e.changedTouches[0].clientY - s.y)
              if (dist >= 40) setItems(prev => prev.filter(x => x.id !== n.id))
              else { e.currentTarget.style.transform = ""; e.currentTarget.style.opacity = "" }
            }}
            style={{
              background: theme.notifBg, color: theme.onNotif, padding: "8px 12px", maxWidth: 280, boxShadow: "0 2px 16px rgba(0,0,0,0.6)",
              cursor: "pointer", display: "flex", alignItems: "flex-start", gap: 8, pointerEvents: "all",
              animation: n.exiting ? "notifExit 0.45s ease-in forwards" : n.forMe ? "notifPoke 0.45s ease-out forwards" : "notifEnter 0.3s ease-out forwards",
            }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.3 }}>
                {n.kind === "poke" ? `👉 ${n.byMe ? "You" : n.from} poked ${n.forMe ? "you" : n.to}` : n.text}
              </div>
              {n.kind === "message" && <div style={{ fontSize: 13, opacity: MUTED, marginTop: 2 }}>{n.byMe ? "You" : n.from}</div>}
            </div>
            <div style={{ fontSize: 13, opacity: MUTED, lineHeight: 1, flexShrink: 0, marginTop: 1 }}>✕</div>
          </div>
        ))}
      </div>
    </>
  )
}
