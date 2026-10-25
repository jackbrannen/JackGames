// The clover board: four card slots in a 2×2 square, a clue strip on each
// side, and the loose cards under it. Cards are dragged between the pool and
// the slots (dropping on a filled slot swaps) and turned with ↻.
//
// On the shared solving board (`shared`) a drop is an action: the board
// shows it at once and falls back to the room's board if the room refuses
// it, and while a finger holds a card, everyone else sees who has it (live
// messages, never saved; SPEC 8.7). The writing board is this phone's own.
//
// It lives outside screens/ because the card words are sized from the
// card's measured width (never under the 13px floor), not from the kit.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../app/room/RoomContext.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, GREEN, RED } from "../../app/components/styles.js"
import { CARDS, OUTER_EDGES, wordAt } from "./game.js"

const HOLD_REFRESH_MS = 1000
const HOLD_EXPIRES_MS = 3000
const INK = "#2A1A0A"
const DIM = "#B8B8B8"
const STRIP = 40
const cap = w => w.charAt(0).toUpperCase() + w.slice(1)

// Words are sized to the card and never go under the 13px floor; a word too
// long for its edge even then is squeezed sideways instead.
const WIDTH_PER_PX = 0.66
const wordSize = (word, cs) => Math.max(FONT_SIZE.min, Math.min(Math.floor(cs * 0.14), Math.floor((cs - 34) / (word.length * WIDTH_PER_PX))))
function Word({ word, cs, vertical = false, flip = false, color }) {
  const fs = wordSize(word, cs)
  const room = cs - 34
  const squeeze = Math.min(1, room / (word.length * WIDTH_PER_PX * fs))
  const along = vertical ? `scaleY(${squeeze})` : `scaleX(${squeeze})`
  return (
    <span style={{ display: "inline-block", whiteSpace: "nowrap", writingMode: vertical ? "vertical-rl" : undefined, transform: `${flip ? "rotate(180deg) " : ""}${along}`, fontSize: fs, fontWeight: FONT_WEIGHT.black, lineHeight: 1, color }}>
      {word}
    </span>
  )
}

// One card, with its words on all four edges. Only the two edges facing a
// leaf (`outer`) are dark; the inner ones are greyed out.
export function CardFace({ card, rot, cs, outer = [0, 1, 2, 3] }) {
  const w = e => cap(wordAt(card, rot, e))
  const color = e => (outer.includes(e) ? INK : DIM)
  const row = { position: "absolute", display: "flex", alignItems: "center", justifyContent: "center" }
  return (
    <div style={{ width: cs, height: cs, background: "#FFFFFF", position: "relative", boxShadow: "0 2px 8px rgba(0,0,0,0.28)", overflow: "hidden" }}>
      <div style={{ ...row, top: 6, left: 17, right: 17 }}><Word word={w(0)} cs={cs} color={color(0)} /></div>
      <div style={{ ...row, bottom: 6, left: 17, right: 17 }}><Word word={w(2)} cs={cs} color={color(2)} /></div>
      <div style={{ ...row, right: 6, top: 17, bottom: 17 }}><Word word={w(1)} cs={cs} vertical color={color(1)} /></div>
      <div style={{ ...row, left: 6, top: 17, bottom: 17 }}><Word word={w(3)} cs={cs} vertical flip color={color(3)} /></div>
    </div>
  )
}

function Strip({ text, side, cs }) {
  const { theme } = useRoomCtx()
  const vertical = side === 1 || side === 3
  const label = text
    ? <span data-testid="clue" style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, color: theme.accent, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 2 * cs - 8 }}>{text}</span>
    : <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, color: "#FFFFFF", opacity: OPACITY.muted }}>clue</span>
  return (
    <div style={{ width: vertical ? STRIP : 2 * cs, height: vertical ? 2 * cs : STRIP, background: theme.dark, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <div style={{ writingMode: vertical ? "vertical-rl" : undefined, transform: side === 3 ? "rotate(180deg)" : undefined, display: "flex", alignItems: "center", justifyContent: "center" }}>{label}</div>
    </div>
  )
}

export default function Clover({ id = "clover", slots, pool, clues = [], editable = false, locked = [false, false, false, false], marks = [], onMove, onRotate, shared = false, showPool = true }) {
  const { conn, nameOf, toast, theme } = useRoomCtx()
  const boxRef = useRef(null)
  const [width, setWidth] = useState(340)
  const [override, setOverride] = useState(null)
  const [drag, setDrag] = useState(null)
  const [held, setHeld] = useState({})
  const dragRef = useRef(null)

  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => setWidth(Math.min(380, el.clientWidth))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const cs = Math.floor((width - 2 * STRIP) / 2)

  const state = override ?? { slots, pool }

  useEffect(() => {
    if (!shared) return
    return conn.onEvent(msg => {
      if (msg.t !== "live" || msg.data?.board !== id) return
      setHeld(h => ({ ...h, [msg.from]: { card: msg.data.hold, at: Date.now() } }))
    })
  }, [conn, id, shared])
  useEffect(() => {
    if (!shared) return
    const t = setInterval(() => setHeld(h => {
      const now = Date.now()
      const keep = Object.fromEntries(Object.entries(h).filter(([, v]) => v.card != null && now - v.at < HOLD_EXPIRES_MS))
      return Object.keys(keep).length === Object.keys(h).length ? h : keep
    }), 500)
    return () => clearInterval(t)
  }, [shared])
  const holderOf = card => Object.entries(held).find(([, v]) => v.card === card)?.[0]
  const live = hold => { if (shared) conn.live({ board: id, hold }) }

  function start(e, entry, from) {
    if (!editable || e.button > 0 || (from !== null && locked[from])) return
    e.preventDefault()
    const d = { ...entry, from, x: e.clientX, y: e.clientY, sentAt: Date.now() }
    dragRef.current = d
    setDrag(d)
    live(entry.card)
  }

  useEffect(() => {
    if (!drag) return
    const move = e => {
      const d = dragRef.current
      if (!d) return
      d.x = e.clientX
      d.y = e.clientY
      if (Date.now() - d.sentAt > HOLD_REFRESH_MS) { d.sentAt = Date.now(); live(d.card) }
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
      document.removeEventListener("pointermove", move)
      document.removeEventListener("pointerup", up)
      document.removeEventListener("pointercancel", up)
    }
  }, [!!drag])

  async function drop(d, x, y) {
    const el = document.elementFromPoint(x, y)
    const slotEl = el?.closest(`[data-clover="${id}"] [data-cslot]`)
    const poolEl = el?.closest(`[data-clover="${id}"] [data-cpool]`)
    let to
    if (slotEl) to = Number(slotEl.dataset.cslot)
    else if (poolEl) to = null
    else return
    if (to === d.from || (to !== null && locked[to])) return
    // The move, shown at once.
    const next = { slots: state.slots.slice(), pool: state.pool.filter(p => p.card !== d.card) }
    const entry = { card: d.card, rot: d.rot }
    if (d.from !== null) next.slots[d.from] = null
    if (to === null) next.pool.push(entry)
    else {
      const displaced = next.slots[to]
      next.slots[to] = entry
      if (displaced) {
        if (d.from === null) next.pool.push(displaced)
        else next.slots[d.from] = displaced
      }
    }
    if (!shared) { onMove(next); return }
    setOverride(next)
    try {
      await onMove(d.card, to, d.from)
    } catch (err) {
      toast(err.message)
    }
    setOverride(null)
  }

  function cardEl(entry, from) {
    const mine = drag?.card === entry.card
    const holder = !mine && holderOf(entry.card)
    const isLocked = from !== null && locked[from]
    return (
      <div key={entry.card} data-testid={from === null ? "pool-card" : "slot-card"} data-card={entry.card}
        onPointerDown={e => start(e, entry, from)}
        style={{ position: "relative", touchAction: "none", cursor: editable && !isLocked ? "grab" : "default", opacity: mine ? 0.35 : holder ? OPACITY.muted : 1, outline: holder ? `3px dashed ${theme.accent}` : "none" }}>
        <CardFace card={entry.card} rot={entry.rot} cs={cs} outer={from === null ? undefined : OUTER_EDGES[from]} />
        {editable && !isLocked && (
          <button data-testid="rotate" aria-label="Turn this card" onPointerDown={e => e.stopPropagation()}
            onClick={e => { e.stopPropagation(); onRotate(entry.card) }}
            style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", background: "transparent", color: GREEN, fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, padding: 4, lineHeight: 1 }}>↻</button>
        )}
        {isLocked && <div style={{ position: "absolute", inset: 0, background: "rgba(34,197,94,0.18)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: FONT_SIZE.heading, color: GREEN, fontWeight: FONT_WEIGHT.black }}>✓</div>}
        {holder && <div style={{ position: "absolute", left: 0, right: 0, bottom: -2, background: theme.accent, color: "#000", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, textAlign: "center" }}>{nameOf(holder)} has it</div>}
      </div>
    )
  }

  function slotEl(i) {
    const entry = state.slots[i]
    const mark = marks[i]
    return (
      <div data-cslot={i} data-testid="cslot" style={{ width: cs, height: cs, position: "relative", touchAction: "none", boxShadow: mark === "right" ? `inset 0 0 0 5px ${GREEN}, 0 0 0 3px ${GREEN}` : mark === "wrong" ? `inset 0 0 0 5px ${RED}, 0 0 0 3px ${RED}` : "none" }}>
        {entry ? cardEl(entry, i) : (
          <div style={{ position: "absolute", inset: 12, border: "2px dashed rgba(255,255,255,0.65)", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, color: "#FFFFFF", opacity: OPACITY.muted }}>
            {editable ? "Drag a card here" : ""}
          </div>
        )}
      </div>
    )
  }

  const ghost = drag
  return (
    <div ref={boxRef} data-clover={id} style={{ width: "100%", userSelect: "none", WebkitUserSelect: "none" }}>
      <div style={{ margin: "0 auto", width: 2 * cs + 2 * STRIP, display: "grid", gridTemplateColumns: `${STRIP}px ${cs}px ${cs}px ${STRIP}px`, gridTemplateRows: `${STRIP}px ${cs}px ${cs}px ${STRIP}px` }}>
        <div style={{ background: theme.dark }} />
        <div style={{ gridColumn: "2 / 4" }}><Strip text={clues[0]} side={0} cs={cs} /></div>
        <div style={{ background: theme.dark }} />
        <div style={{ gridColumn: 1, gridRow: "2 / 4" }}><Strip text={clues[3]} side={3} cs={cs} /></div>
        <div style={{ gridColumn: 2, gridRow: 2 }}>{slotEl(0)}</div>
        <div style={{ gridColumn: 3, gridRow: 2 }}>{slotEl(1)}</div>
        <div style={{ gridColumn: 4, gridRow: "2 / 4" }}><Strip text={clues[1]} side={1} cs={cs} /></div>
        <div style={{ gridColumn: 2, gridRow: 3 }}>{slotEl(3)}</div>
        <div style={{ gridColumn: 3, gridRow: 3 }}>{slotEl(2)}</div>
        <div style={{ gridColumn: 1, gridRow: 4, background: theme.dark }} />
        <div style={{ gridColumn: "2 / 4", gridRow: 4 }}><Strip text={clues[2]} side={2} cs={cs} /></div>
        <div style={{ gridColumn: 4, gridRow: 4, background: theme.dark }} />
      </div>
      {showPool && (
        <div data-cpool data-testid="cpool" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, minHeight: cs * 0.6, padding: "16px 0", touchAction: "none" }}>
          {state.pool.map(p => cardEl(p, null))}
          {state.pool.length === 0 && <div style={{ alignSelf: "center", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.muted }}>Every card is placed</div>}
        </div>
      )}
      {ghost && (
        <div style={{ position: "fixed", left: ghost.x, top: ghost.y, transform: "translate(-50%, -50%)", pointerEvents: "none", zIndex: 200, boxShadow: "0 8px 24px rgba(0,0,0,0.45)" }}>
          <CardFace card={ghost.card} rot={ghost.rot} cs={cs} />
        </div>
      )}
    </div>
  )
}

export { CARDS }
