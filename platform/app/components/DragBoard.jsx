// The shared drag board (SPEC 8.7): chips in a tray, slots in a two-column
// grid, everyone dragging on the same board at once. Overboard's question
// board and Typecast's casting boards are both this.
//
// 1. A drop is a normal action (`onMove(chip, to, from)`, to = slot index or
//    null for the tray). The board shows the move at once and falls back to
//    the room's board if the room refuses it (the toast says why).
// 2. While a finger holds a chip, the phone sends live messages (never
//    saved) with where it is on the board. Everyone else sees that chip
//    faded in its spot, and a copy of it following the finger, labelled
//    with who has it. Nothing on the board shifts while it's held.
// 3. Chips that move because of someone else's drop slide to their new spot
//    (swaps included), so nothing teleports.
//
// chips: [{ id, label, bg, ink, border }]
// slots: [{ key, label, chip }]   chip = a chip id or null
// shared: false for a board only you see (Typecast's casting): no live
// messages go out.
// columns: how many slots side by side (Decrypto stacks its 3 clues in 1).
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { useLiveSender } from "../room/liveSender.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "./styles.js"
import { HolderTag } from "./kit.jsx"

const HOLD_REFRESH_MS = 1000
const HOLD_EXPIRES_MS = 3000
const EDGE_PX = 70
const GHOST_HALF = 85   // half the widest a held chip or its name tag gets (170)
const SCROLL_STEP = 12

function scrollParent(el) {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p
  }
  return null
}

export default function DragBoard({ id, chips, slots, onMove, editable = true, emptyTray = "Every card is placed", slotBg, slotInk, trayLabel, shared = true, columns = 2 }) {
  const { conn, theme, nameOf, toast } = useRoomCtx()
  const serverBoard = slots.map(s => s.chip ?? null)
  const [override, setOverride] = useState(null)   // the board while a drop is on its way
  const [drag, setDrag] = useState(null)           // { chip, from, width, x, y }
  const [held, setHeld] = useState({})             // playerId -> { chip, at, x, y } (x, y: fractions of the board)
  const board = override ?? serverBoard
  const boxRef = useRef(null)
  const chipEls = useRef(new Map())
  const lastRects = useRef(new Map())
  const skipSlide = useRef(null)
  const dragRef = useRef(null)
  const scrollRef = useRef(null)

  // Who's holding what, from everyone else's live messages.
  useEffect(() => conn.onEvent(msg => {
    if (msg.t !== "live" || msg.data?.board !== id) return
    setHeld(h => ({ ...h, [msg.from]: { chip: msg.data.hold, at: Date.now(), x: msg.data.x, y: msg.data.y } }))
  }), [conn, id])
  useEffect(() => {
    const t = setInterval(() => setHeld(h => {
      const now = Date.now()
      const keep = Object.fromEntries(Object.entries(h).filter(([, v]) => v.chip && now - v.at < HOLD_EXPIRES_MS))
      return Object.keys(keep).length === Object.keys(h).length ? h : keep
    }), 500)
    return () => clearInterval(t)
  }, [])
  const holderOf = chip => Object.entries(held).find(([, v]) => v.chip === chip)?.[0]

  // Slide chips that moved since the last render to their new spot. Spots
  // are measured with offsetLeft/offsetTop (relative to the board, which is
  // the chips' offset parent), which ignore transforms, so a slide still
  // running when the next render comes doesn't skew the measurement.
  useLayoutEffect(() => {
    const now = new Map()
    for (const [chip, el] of chipEls.current) {
      if (!el.isConnected) continue
      const pos = { x: el.offsetLeft, y: el.offsetTop }
      now.set(chip, pos)
      const before = lastRects.current.get(chip)
      if (before && chip !== skipSlide.current && (before.x !== pos.x || before.y !== pos.y)) {
        el.style.transition = "none"
        el.style.transform = `translate(${before.x - pos.x}px, ${before.y - pos.y}px)`
        el.getBoundingClientRect()
        requestAnimationFrame(() => {
          el.style.transition = "transform 0.3s cubic-bezier(0.34, 1.4, 0.64, 1)"
          el.style.transform = ""
        })
      }
    }
    skipSlide.current = null
    lastRects.current = now
  })

  const sendLive = useLiveSender()
  function live(hold, x, y) {
    if (!shared) return
    const r = boxRef.current?.getBoundingClientRect()
    const pos = hold && r && x != null ? { x: (x - r.left) / r.width, y: (y - r.top) / r.height } : {}
    sendLive({ board: id, hold, ...pos })
  }

  function start(e, chip, from) {
    if (!editable || e.button > 0) return
    e.preventDefault()
    const width = e.currentTarget.getBoundingClientRect().width
    const d = { chip, from, width, x: e.clientX, y: e.clientY, sentAt: Date.now() }
    dragRef.current = d
    scrollRef.current = scrollParent(boxRef.current)
    setDrag(d)
    live(chip, e.clientX, e.clientY)
  }

  useEffect(() => {
    if (!drag) return
    let raf = null
    const tick = () => {
      const d = dragRef.current
      const sc = scrollRef.current
      if (d && sc) {
        const r = sc.getBoundingClientRect()
        if (d.y < r.top + EDGE_PX) sc.scrollTop -= SCROLL_STEP
        else if (d.y > r.bottom - EDGE_PX) sc.scrollTop += SCROLL_STEP
      }
      if (d && Date.now() - d.sentAt > HOLD_REFRESH_MS) { d.sentAt = Date.now(); live(d.chip, d.x, d.y) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const move = e => {
      const d = dragRef.current
      if (!d) return
      d.x = e.clientX
      d.y = e.clientY
      d.sentAt = Date.now()
      live(d.chip, d.x, d.y)
      setDrag({ ...d })
    }
    const up = e => {
      const d = dragRef.current
      if (!d) return
      dragRef.current = null
      setDrag(null)
      live(null)
      drop(d, e.clientX, e.clientY)
    }
    document.addEventListener("pointermove", move)
    document.addEventListener("pointerup", up)
    document.addEventListener("pointercancel", up)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener("pointermove", move)
      document.removeEventListener("pointerup", up)
      document.removeEventListener("pointercancel", up)
    }
  }, [!!drag])

  async function drop(d, x, y) {
    const el = document.elementFromPoint(x, y)
    const slotEl = el?.closest(`[data-board="${id}"] [data-slot]`)
    const trayEl = el?.closest(`[data-board="${id}"] [data-tray]`)
    let to
    if (slotEl) to = Number(slotEl.dataset.slot)
    else if (trayEl) to = null
    else return
    if (to === d.from) return
    const next = board.slice()
    const displaced = to === null ? null : next[to]
    if (d.from !== null) next[d.from] = displaced ?? null
    if (to !== null) next[to] = d.chip
    skipSlide.current = d.chip
    setOverride(next)
    try {
      await onMove(d.chip, to, d.from)
    } catch (err) {
      toast(err.message)
    }
    setOverride(null)
  }

  const byId = new Map(chips.map(c => [c.id, c]))
  const placed = new Set(board.filter(Boolean))
  const tray = chips.filter(c => !placed.has(c.id))

  function chipEl(chip, from) {
    const c = byId.get(chip)
    if (!c) return null
    const mine = drag?.chip === chip
    const holder = !mine && holderOf(chip)
    return (
      <div
        key={chip}
        ref={el => { if (el) chipEls.current.set(chip, el); else chipEls.current.delete(chip) }}
        data-testid="chip" data-chip={chip}
        onPointerDown={e => start(e, chip, from)}
        style={{
          background: c.bg, color: c.ink, border: c.border ? `2px solid ${c.border}` : "none", borderRadius: 10,
          padding: "10px 14px", fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.25, maxWidth: 170,
          overflowWrap: "anywhere", cursor: editable ? "grab" : "default", touchAction: "none", userSelect: "none",
          opacity: mine ? 0.35 : holder ? OPACITY.muted : 1, outline: holder ? `2px dashed ${theme.accent}` : "none", outlineOffset: 2,
        }}
      >
        {c.label}
      </div>
    )
  }

  const ghost = drag && byId.get(drag.chip)
  const others = Object.entries(held).filter(([, v]) => v.chip && v.x != null && byId.has(v.chip) && v.chip !== drag?.chip)
  return (
    <div ref={boxRef} data-board={id} style={{ position: "relative", userSelect: "none", WebkitUserSelect: "none" }}>
      <div data-tray data-testid="tray" style={{ display: "flex", flexWrap: "wrap", gap: 8, minHeight: 52, padding: 8, marginBottom: 16, background: theme.dark }}>
        {trayLabel && <div style={{ width: "100%", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, color: "white", opacity: OPACITY.moderate }}>{trayLabel}</div>}
        {tray.map(c => chipEl(c.id, null))}
        {tray.length === 0 && <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, color: "white", opacity: OPACITY.moderate, alignSelf: "center", padding: "0 6px" }}>{emptyTray}</div>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 8 }}>
        {slots.map((s, i) => (
          <div key={s.key} data-slot={i} data-testid="slot" style={{ background: slotBg ?? theme.panel, color: slotInk ?? theme.ink, padding: 10, minWidth: 0, touchAction: "none" }}>
            <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, marginBottom: 8, overflowWrap: "anywhere" }}>{s.label}</div>
            <div style={{ minHeight: 46, display: "flex", alignItems: "center", border: board[i] == null ? `2px dashed ${theme.wl}` : "2px solid transparent", padding: 4 }}>
              {board[i] != null && chipEl(board[i], i)}
            </div>
          </div>
        ))}
      </div>
      {others.map(([who, v]) => {
        const c = byId.get(v.chip)
        return (
          // Kept far enough in from the sides that a chip held near an edge
          // stays on the board.
          <div key={who} data-testid="live-ghost" style={{ position: "absolute", left: `clamp(${GHOST_HALF}px, ${v.x * 100}%, calc(100% - ${GHOST_HALF}px))`, top: `${v.y * 100}%`, transform: "translate(-50%, -50%)", pointerEvents: "none", zIndex: 50, transition: "left 0.16s linear, top 0.16s linear" }}>
            <div style={{ background: c.bg, color: c.ink, border: c.border ? `2px solid ${c.border}` : "none", borderRadius: 10, padding: "10px 14px", fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.25, width: "fit-content", maxWidth: 170, overflowWrap: "anywhere", boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }}>{c.label}</div>
            <HolderTag who={nameOf(who)} after="has it" bg={theme.accent} style={{ marginTop: 4, width: "max-content", maxWidth: 170 }} />
          </div>
        )
      })}
      {ghost && (
        <div style={{ position: "fixed", left: drag.x, top: drag.y, transform: "translate(-50%, -50%)", pointerEvents: "none", zIndex: 200 }}>
          <div style={{
            background: ghost.bg, color: ghost.ink, border: ghost.border ? `2px solid ${ghost.border}` : "none", borderRadius: 10, width: drag.width,
            padding: "10px 14px", fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.25, overflowWrap: "anywhere",
            boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
          }}>{ghost.label}</div>
        </div>
      )}
    </div>
  )
}
