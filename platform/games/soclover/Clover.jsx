// The clover board: four card slots in a 2×2 square, a clue strip on each
// side, and the loose cards under it. Cards are dragged between the pool and
// the slots (dropping on a filled slot swaps) and turned with ↻.
//
// On the shared solving board (`shared`) a drop is an action: the board
// shows it at once and falls back to the room's board if the room refuses
// it. While a finger holds a card, everyone else sees it glide under that
// finger with the holder's name (live messages, never saved; SPEC 8.7). The
// position is sent relative to the board's width, so phones of any size line
// up. The writing board is this phone's own.
//
// As in the old game: a card you turn spins a quarter turn into place, and
// cards that change spots (a swap, or someone else's move) slide there. The
// writing board can also be turned as a whole (`boardRot`, 0-3 quarter
// turns, animated), which is only a way of looking at it: the slots and
// clues it reports stay where they are. While writing (`onClueChange`) each
// strip shows the two words facing it and the clue box: "Word × Word = clue".
//
// It lives outside screens/ because the card words are sized from the
// card's measured width (never under the 13px floor), not from the kit.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../app/room/RoomContext.js"
import { useLiveSender } from "../../app/room/liveSender.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, GREEN, RED } from "../../app/components/styles.js"
import { HolderTag } from "../../app/components/kit.jsx"
import { CARDS, OUTER_EDGES, LEAF_EDGES, wordAt } from "./game.js"
import { alpha, MUTED } from "../../app/theme.js"

const HOLD_REFRESH_MS = 1000
const HOLD_EXPIRES_MS = 3000
const POS_EVERY_MS = 120   // how often positions go out (useLiveSender), for the glide
const INK = "#2A1A0A"
const DIM = "#B8B8B8"
const STRIP = 40
const STRIP_EDIT = 56       // the old game's taller strip, with room for the clue box
const BOARD_TURN_MS = 400
const CARD_TURN_MS = 220
const SLIDE_MS = 320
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

// Text that never gets cut off: when it's wider than the room it has, it is
// squeezed sideways to fit instead (measured, so it holds for any font).
// `natural` sizes it to the text (shrinking only when squeezed) instead of
// filling its row.
function FitText({ text, deps = text, align = "center", natural = false, style }) {
  const outer = useRef(null)
  const inner = useRef(null)
  const [squeeze, setSqueeze] = useState(1)
  useLayoutEffect(() => {
    const fit = () => {
      const room = outer.current?.clientWidth ?? 0
      const need = inner.current?.offsetWidth ?? 0
      setSqueeze(room > 0 && need > room ? room / need : 1)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(outer.current)
    document.fonts?.ready.then(fit)
    return () => ro.disconnect()
  }, [deps])
  const justify = align === "right" ? "flex-end" : align === "left" ? "flex-start" : "center"
  return (
    <span ref={outer} style={{ flex: natural ? "0 1 auto" : "1 1 0", minWidth: 0, display: "flex", justifyContent: justify }}>
      <span ref={inner} style={{ flexShrink: 0, whiteSpace: "nowrap", transform: squeeze < 1 ? `scaleX(${squeeze})` : undefined, transformOrigin: align, ...style }}>{text}</span>
    </span>
  )
}

function Strip({ text, side, cs, size, words, onChange, invalid }) {
  const { theme } = useRoomCtx()
  const vertical = side === 1 || side === 3
  const long = 2 * cs
  // A row as long as the side, turned to run along it.
  const along = (children, extra) => (
    <div style={{ width: long, height: size, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", transform: vertical ? `rotate(${side === 3 ? -90 : 90}deg)` : undefined, ...extra }}>
      {children}
    </div>
  )
  const box = children => (
    <div style={{ width: vertical ? size : long, height: vertical ? long : size, background: theme.dark, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      {children}
    </div>
  )
  if (onChange) {
    // The old game's strip: the two words facing it, then the clue box. The
    // words are set like a sum (one over "× the other") and take only the
    // room they need; the clue box gets the rest of the strip (at least
    // 96px; past that the words are squeezed, never cut off).
    const wordStyle = { fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, color: theme.onDark, lineHeight: 1.15 }
    const sign = t => <span style={{ fontSize: FONT_SIZE.min, color: theme.onDark, opacity: OPACITY.muted, flexShrink: 0, lineHeight: 1.15 }}>{t}</span>
    return box(along(<>
      <div style={{ flex: "0 1 auto", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        <div style={{ display: "flex", justifyContent: "flex-end" }}><FitText natural text={words[0] ? cap(words[0]) : "…"} align="right" style={wordStyle} /></div>
        <div style={{ display: "flex", justifyContent: "flex-end" }}><FitText natural text={<>{sign("× ")}{words[1] ? cap(words[1]) : "…"}</>} deps={words[1]} align="right" style={wordStyle} /></div>
      </div>
      {sign("=")}
      <input data-testid="clue-input" value={text} maxLength={20} placeholder="clue" aria-label={`Clue for ${cap(words[0] ?? "…")} and ${cap(words[1] ?? "…")}`}
        onChange={e => onChange(e.target.value)} onPointerDown={e => e.stopPropagation()}
        style={{ flex: "1 1 96px", width: 96, minWidth: 96, background: "#FFFFFF", color: "#1A1A1A", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, padding: "6px 8px", textAlign: "center", outline: invalid ? `3px solid ${RED}` : "none" }} />
    </>, { gap: 6, padding: "0 8px" }))
  }
  const label = text
    ? <FitText text={text} style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, color: theme.clueInk }} />
    : <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, color: theme.onDark, opacity: OPACITY.muted }}>clue</span>
  return box(along(<span data-testid="clue" style={{ display: "flex", flex: "1 1 0", minWidth: 0, justifyContent: "center" }}>{label}</span>, { padding: "0 4px" }))
}

export default function Clover({ id = "clover", slots, pool, clues = [], editable = false, locked = [false, false, false, false], marks = [], onMove, onRotate, shared = false, showPool = true, boardRot = 0, onClueChange, badClues = [] }) {
  const { conn, nameOf, toast, theme } = useRoomCtx()
  const boxRef = useRef(null)
  const [width, setWidth] = useState(340)
  const [override, setOverride] = useState(null)
  const [drag, setDrag] = useState(null)
  const [held, setHeld] = useState({})
  const dragRef = useRef(null)
  const gridRef = useRef(null)

  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => setWidth(Math.min(380, el.clientWidth))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const strip = onClueChange ? STRIP_EDIT : STRIP
  const cs = Math.floor((width - 2 * strip) / 2)

  const base = override ?? { slots, pool }

  // The whole board turning: spin the grid a quarter turn, then redraw it
  // turned and put the grid back, so nothing jumps.
  const [rot, setRot] = useState(boardRot)
  const turning = useRef(false)
  useEffect(() => {
    if (boardRot === rot) return
    const el = gridRef.current
    if (!el) { setRot(boardRot); return }
    turning.current = true
    el.style.transition = `transform ${BOARD_TURN_MS}ms ease`
    el.style.transform = "rotate(90deg)"
    const t = setTimeout(() => {
      el.style.transition = "none"
      el.style.transform = ""
      setRot(boardRot)
      requestAnimationFrame(() => { turning.current = false })
    }, BOARD_TURN_MS)
    return () => clearTimeout(t)
  }, [boardRot])
  // The board after the card in hand goes to `to` (a slot, or null for the
  // pool). On a turned board a card keeps the look it had in your hand:
  // slot turns are stored as if the board weren't turned.
  function moved(from, d, to) {
    const toPool = e => ({ card: e.card, rot: (e.rot + rot) % 4 })
    const toSlot = e => ({ card: e.card, rot: (e.rot - rot + 4) % 4 })
    const next = { slots: from.slots.slice(), pool: from.pool.filter(p => p.card !== d.card) }
    const entry = { card: d.card, rot: d.rot }
    if (d.from !== null) next.slots[d.from] = null
    if (to === null) next.pool.push(d.from === null ? entry : toPool(entry))
    else {
      const displaced = next.slots[to]
      next.slots[to] = d.from === null ? toSlot(entry) : entry
      if (displaced) {
        if (d.from === null) next.pool.push(toPool(displaced))
        else next.slots[d.from] = displaced
      }
    }
    return next
  }
  // A card held over another slot's card swaps them on the board while it's
  // held, so the other card is already in your card's old spot when you let
  // go. Without this it slid there on the drop, from where you let go to
  // where you picked up, which looked like your own card snapping back.
  // Everyone else sees the same swap: the live messages say which slot the
  // card is over.
  function swapped(board, card, over) {
    const from = board.slots.findIndex(e => e?.card === card)
    if (from === -1 || over == null || over === from || locked[over] || !board.slots[over]) return board
    return moved(board, { ...board.slots[from], from }, over)
  }
  let state = drag ? swapped(base, drag.card, drag.over) : base
  for (const v of Object.values(held)) if (v.card != null && v.card !== drag?.card) state = swapped(state, v.card, v.over)

  // Visual spot p (0-3: top-left, top-right, bottom-right, bottom-left)
  // shows slot slotAt(p); a card looks turned by `rot` more than it is.
  const slotAt = p => (p - rot + 4) % 4
  const shownRot = entry => (entry.rot + rot) % 4

  // Turns and slides, measured after each render (FLIP).
  const cardEls = useRef(new Map())
  const lastSeen = useRef(new Map())   // card -> { x, y, rot }
  const skipSlide = useRef(null)
  const lastBoardRot = useRef(rot)
  useLayoutEffect(() => {
    const box = boxRef.current?.getBoundingClientRect()
    if (!box) return
    const boardTurned = lastBoardRot.current !== rot
    lastBoardRot.current = rot
    const now = new Map()
    const entries = [...state.slots.filter(Boolean), ...state.pool]
    for (const entry of entries) {
      const el = cardEls.current.get(entry.card)
      if (!el?.isConnected) continue
      // Measured from the card's spot, never the card itself, so a slide
      // still running when the next render comes doesn't skew it.
      const spot = el.parentElement?.dataset.cslot != null ? el.parentElement.getBoundingClientRect() : null
      const pos = spot ? { x: spot.left - box.left, y: spot.top - box.top, rot: entry.rot } : { x: el.offsetLeft, y: el.offsetTop, rot: entry.rot }
      now.set(entry.card, pos)
      const before = lastSeen.current.get(entry.card)
      if (!before || boardTurned) continue
      const face = el.firstElementChild
      const dx = before.x - pos.x, dy = before.y - pos.y
      const slid = Math.abs(dx) > 1 || Math.abs(dy) > 1
      if (before.rot !== pos.rot && !slid && face) {
        face.style.transition = "none"
        face.style.transform = "rotate(-90deg)"
        face.getBoundingClientRect()
        requestAnimationFrame(() => {
          face.style.transition = `transform ${CARD_TURN_MS}ms ease`
          face.style.transform = ""
        })
      }
      if (entry.card !== skipSlide.current && entry.card !== dragRef.current?.card && !holderOf(entry.card) && slid) {
        el.style.transition = "none"
        el.style.transform = `translate(${dx}px, ${dy}px)`
        el.style.zIndex = "5"
        el.getBoundingClientRect()
        requestAnimationFrame(() => {
          el.style.transition = `transform ${SLIDE_MS}ms cubic-bezier(0.34, 1.4, 0.64, 1)`
          el.style.transform = ""
          setTimeout(() => { el.style.zIndex = "" }, SLIDE_MS)
        })
      }
    }
    skipSlide.current = null
    lastSeen.current = now
  })

  useEffect(() => {
    if (!shared) return
    return conn.onEvent(msg => {
      if (msg.t !== "live" || msg.data?.board !== id) return
      setHeld(h => ({ ...h, [msg.from]: { card: msg.data.hold, x: msg.data.x, y: msg.data.y, over: msg.data.over, at: Date.now() } }))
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
  // Where a point on screen is, in board widths from the board's corner.
  const rel = (x, y) => {
    const r = gridRef.current?.getBoundingClientRect()
    return r ? { x: (x - r.left) / r.width, y: (y - r.top) / r.width } : {}
  }
  const send = useLiveSender()
  const live = (hold, at) => { if (shared) send({ board: id, hold, ...(hold != null && at ? { ...rel(at.x, at.y), over: at.over ?? null } : {}) }) }

  function start(e, entry, from) {
    if (!editable || e.button > 0 || (from !== null && locked[from])) return
    e.preventDefault()
    const d = { ...entry, from, x: e.clientX, y: e.clientY, sentAt: Date.now() }
    dragRef.current = d
    setDrag(d)
    live(entry.card, d)
  }

  useEffect(() => {
    if (!drag) return
    const move = e => {
      const d = dragRef.current
      if (!d) return
      d.x = e.clientX
      d.y = e.clientY
      d.over = slotUnder(d.x, d.y)
      d.sentAt = Date.now()
      live(d.card, d)
      setDrag({ ...d })
    }
    const up = e => {
      const d = dragRef.current
      if (!d) return
      dragRef.current = null
      setDrag(null)
      // Let go once the move is in, so other phones see the card land
      // instead of flying back first.
      drop(d, e.clientX, e.clientY).finally(() => live(null))
    }
    document.addEventListener("pointermove", move)
    document.addEventListener("pointerup", up)
    document.addEventListener("pointercancel", up)
    // A finger held still still holds the card.
    const keep = setInterval(() => {
      const d = dragRef.current
      if (d && Date.now() - d.sentAt > HOLD_REFRESH_MS) { d.sentAt = Date.now(); live(d.card, d) }
    }, HOLD_REFRESH_MS)
    return () => {
      clearInterval(keep)
      document.removeEventListener("pointermove", move)
      document.removeEventListener("pointerup", up)
      document.removeEventListener("pointercancel", up)
    }
  }, [!!drag])

  function slotUnder(x, y) {
    const slotEl = document.elementFromPoint(x, y)?.closest(`[data-clover="${id}"] [data-cslot]`)
    return slotEl ? Number(slotEl.dataset.cslot) : null
  }

  async function drop(d, x, y) {
    const el = document.elementFromPoint(x, y)
    const slotEl = el?.closest(`[data-clover="${id}"] [data-cslot]`)
    const poolEl = el?.closest(`[data-clover="${id}"] [data-cpool]`)
    let to
    if (slotEl) to = Number(slotEl.dataset.cslot)
    else if (poolEl) to = null
    else return
    if (to === d.from || (to !== null && locked[to])) return
    skipSlide.current = d.card
    // The move, shown at once.
    const next = moved(base, d, to)
    if (!shared) { onMove(next); return }
    setOverride(next)
    try {
      await onMove(d.card, to, d.from)
    } catch (err) {
      toast(err.message)
    }
    setOverride(null)
  }

  function cardEl(entry, from, visual = null) {
    const mine = drag?.card === entry.card
    const holder = !mine && holderOf(entry.card)
    const isLocked = from !== null && locked[from]
    return (
      <div key={entry.card} data-testid={from === null ? "pool-card" : "slot-card"} data-card={entry.card}
        ref={el => { if (el) cardEls.current.set(entry.card, el); else cardEls.current.delete(entry.card) }}
        onPointerDown={e => start(e, entry, from)}
        style={{ position: "relative", touchAction: "none", pointerEvents: drag ? "none" : undefined, cursor: editable && !isLocked ? "grab" : "default", opacity: mine ? 0.35 : holder ? OPACITY.muted : 1, outline: holder ? `3px dashed ${theme.accent}` : "none" }}>
        <div><CardFace card={entry.card} rot={from === null ? entry.rot : shownRot(entry)} cs={cs} outer={from === null ? undefined : OUTER_EDGES[visual]} /></div>
        {editable && !isLocked && (
          <button data-testid="rotate" aria-label="Turn this card" onPointerDown={e => e.stopPropagation()}
            onClick={e => { e.stopPropagation(); onRotate(entry.card) }}
            style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", background: "transparent", color: GREEN, fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, padding: 4, lineHeight: 1 }}>↻</button>
        )}
        {isLocked && <div style={{ position: "absolute", inset: 0, background: "rgba(34,197,94,0.18)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: FONT_SIZE.heading, color: GREEN, fontWeight: FONT_WEIGHT.black }}>✓</div>}
        {holder && !Number.isFinite(held[holder]?.x) && <HolderTag who={nameOf(holder)} after="has it" style={{ position: "absolute", left: 0, right: 0, bottom: -2, justifyContent: "center" }} />}
      </div>
    )
  }

  // Visual spot p, holding slot slotAt(p).
  function slotEl(p) {
    const i = slotAt(p)
    const entry = state.slots[i]
    const mark = marks[i]
    return (
      <div data-cslot={i} data-testid="cslot" style={{ width: cs, height: cs, position: "relative", boxShadow: mark === "right" ? `inset 0 0 0 5px ${GREEN}, 0 0 0 3px ${GREEN}` : mark === "wrong" ? `inset 0 0 0 5px ${RED}, 0 0 0 3px ${RED}` : "none", transition: "box-shadow 250ms ease" }}>
        {entry ? cardEl(entry, i, p) : (
          <div style={{ position: "absolute", inset: 12, border: `2px dashed ${alpha(theme.onDark, MUTED)}`, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, color: "#FFFFFF", opacity: OPACITY.muted }}>
            {editable ? "Drag a card here" : ""}
          </div>
        )}
      </div>
    )
  }

  // Visual side s (0-3: top, right, bottom, left) shows leaf (s - rot), with
  // the two words facing it as they look now.
  function stripEl(sd) {
    const leaf = (sd - rot + 4) % 4
    const words = LEAF_EDGES[sd].map(([p, edge]) => {
      const e = state.slots[slotAt(p)]
      return e ? wordAt(e.card, shownRot(e), edge) : null
    })
    return <Strip text={clues[leaf] ?? ""} side={sd} cs={cs} size={strip} words={words}
      onChange={onClueChange ? v => onClueChange(leaf, v) : null} invalid={badClues.includes(leaf)} />
  }

  const ghost = drag
  const entryOf = card => [...state.slots, ...state.pool].find(e => e?.card === card)
  // Cards in someone else's hand, where their finger is.
  const remote = !shared ? [] : Object.entries(held).filter(([, v]) => v.card != null && Number.isFinite(v.x) && entryOf(v.card) && gridRef.current)
  return (
    <div ref={boxRef} data-clover={id} style={{ position: "relative", width: "100%", userSelect: "none", WebkitUserSelect: "none" }}>
      <div ref={gridRef} style={{ margin: "0 auto", width: 2 * cs + 2 * strip, display: "grid", gridTemplateColumns: `${strip}px ${cs}px ${cs}px ${strip}px`, gridTemplateRows: `${strip}px ${cs}px ${cs}px ${strip}px` }}>
        <div style={{ background: theme.dark }} />
        <div style={{ gridColumn: "2 / 4" }}>{stripEl(0)}</div>
        <div style={{ background: theme.dark }} />
        <div style={{ gridColumn: 1, gridRow: "2 / 4" }}>{stripEl(3)}</div>
        <div style={{ gridColumn: 2, gridRow: 2 }}>{slotEl(0)}</div>
        <div style={{ gridColumn: 3, gridRow: 2 }}>{slotEl(1)}</div>
        <div style={{ gridColumn: 4, gridRow: "2 / 4" }}>{stripEl(1)}</div>
        <div style={{ gridColumn: 2, gridRow: 3 }}>{slotEl(3)}</div>
        <div style={{ gridColumn: 3, gridRow: 3 }}>{slotEl(2)}</div>
        <div style={{ gridColumn: 1, gridRow: 4, background: theme.dark }} />
        <div style={{ gridColumn: "2 / 4", gridRow: 4 }}>{stripEl(2)}</div>
        <div style={{ gridColumn: 4, gridRow: 4, background: theme.dark }} />
      </div>
      {showPool && (
        <div data-cpool data-testid="cpool" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, minHeight: cs * 0.6, padding: "16px 0" }}>
          {state.pool.map(p => cardEl(p, null))}
          {state.pool.length === 0 && <div style={{ alignSelf: "center", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.muted }}>Every card is placed</div>}
        </div>
      )}
      {remote.map(([who, v]) => {
        const grid = gridRef.current
        const w = grid.offsetWidth
        return (
          <div key={who} data-testid="remote-card" style={{
            position: "absolute", left: grid.offsetLeft + v.x * w, top: grid.offsetTop + v.y * w, transform: "translate(-50%, -50%)",
            transition: `left ${POS_EVERY_MS + 40}ms linear, top ${POS_EVERY_MS + 40}ms linear`, pointerEvents: "none", zIndex: 150, boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
          }}>
            <CardFace card={v.card} rot={shownRot(entryOf(v.card))} cs={cs} />
            <HolderTag who={nameOf(who)} after="has it" style={{ position: "absolute", left: 0, right: 0, bottom: -2, justifyContent: "center" }} />
          </div>
        )
      })}
      {ghost && (
        <div style={{ position: "fixed", left: ghost.x, top: ghost.y, transform: "translate(-50%, -50%)", pointerEvents: "none", zIndex: 200, boxShadow: "0 8px 24px rgba(0,0,0,0.45)" }}>
          <CardFace card={ghost.card} rot={ghost.from === null ? ghost.rot : (ghost.rot + rot) % 4} cs={cs} />
        </div>
      )}
    </div>
  )
}

export { CARDS }
