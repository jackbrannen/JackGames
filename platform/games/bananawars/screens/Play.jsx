// The whole game on one screen: teammates' hands, the board, your hand.
// Everyone's tiles move at once.
//
// 1. Drag a tile from the hand or the board, or tap it (a border shows) and
//    tap where it goes. Tapping a selected tile again selects everything
//    joined to it, so it all moves together.
// 2. A drop shows at once and falls back if the room refuses it: whoever
//    the room hears from first gets the spot.
// 3. While a finger holds tiles over the board, the phone sends live
//    messages (never saved), so everyone sees them move, tagged with who.
// 4. One finger on empty board pans, two fingers pan and zoom (a wheel or
//    trackpad does on a computer).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useLiveSender } from "../../../app/room/liveSender.js"
import { StatusBar } from "../../../app/components/Screen.jsx"
import Footer, { FooterText } from "../../../app/components/Footer.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { HolderTag, ScoreChip } from "../../../app/components/kit.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { FONT_SIZE, FONT_WEIGHT, FOOTER_H, OPACITY, COLUMN, ON_TEAM } from "../../../app/components/styles.js"
import { TEAMS, TEAM_NAME, TRADE_FOR } from "../game.js"
import { liftProblem, rangeOf } from "../board.js"
import { CELL, face, TEAM_FACE } from "./Tile.jsx"
import { Grid, Landing, Tiles, camFor } from "./Board.jsx"
import { dropInHand, handRange, reconcile, rowsFor, tileSize } from "./hand.js"

const TAP_PX = 7             // a finger that moves less than this is a tap
const TOUCH_LIFT = 30        // a held tile floats this far above a finger
const HOLD_REFRESH_MS = 1000
const HOLD_EXPIRES_MS = 3000
const EDGE_PX = 34           // hold a tile this near the side and the board pans
const EDGE_WAIT_MS = 350
const ZOOM = [0.25, 2.2]
const TRAY_PAD = 12
const TRAY_GAP = 6

const CSS = `
@keyframes bwJiggle { 0%, 100% { transform: rotate(-3deg) } 50% { transform: rotate(3deg) } }
@keyframes bwShake { 0%, 100% { transform: translateX(0) } 20%, 60% { transform: translateX(-4px) } 40%, 80% { transform: translateX(4px) } }
@keyframes bwDeal { from { transform: scale(0.2); opacity: 0 } to { transform: scale(1); opacity: 1 } }
@keyframes bwGone { to { transform: scale(0); opacity: 0 } }
@keyframes bwCount { 0% { transform: scale(1) } 40% { transform: scale(1.3) } 100% { transform: scale(1) } }
.bw-jiggle, .bw-shake { transform-box: fill-box; transform-origin: center }
.bw-jiggle { animation: bwJiggle 0.42s ease-in-out infinite }
.bw-shake { animation: bwShake 0.35s ease-in-out }
@media (prefers-reduced-motion: reduce) { .bw-jiggle { animation-duration: 1.6s } }
`
const inside = (el, x, y) => {
  const r = el?.getBoundingClientRect()
  return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
}
const clampZoom = k => Math.min(ZOOM[1], Math.max(ZOOM[0], k))
const without = (set, ids) => new Set([...set].filter(id => !ids.includes(id)))

function useSize(ref) {
  const [size, setSize] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setSize(s => (s && s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return size
}

export default function Play() {
  const { conn, view, theme, def, me, players, act, toast, nameOf, barH } = useRoomCtx()
  const g = view.game
  const team = me ? g.team : null
  const myHand = (team && g.hands[view.me]) || []

  // ── What's on its way: tiles shown where you dropped them until the room answers ──
  const [pending, setPending] = useState({})   // id -> { x, y, l } | { hand: true, l } | { gone: true }
  const letters = useMemo(() => {
    const out = {}
    for (const [id, t] of Object.entries(g.board)) out[id] = t.l
    for (const t of myHand) out[t.id] = t.l
    return out
  }, [g])
  const board = useMemo(() => {
    const out = { ...g.board }
    for (const [id, p] of Object.entries(pending)) {
      if (p.x == null) delete out[id]
      else out[id] = { l: p.l, x: p.x, y: p.y, o: team, by: view.me, s: "locked" }
    }
    return out
  }, [g, pending])
  const hand = useMemo(() => [
    ...myHand.filter(t => !pending[t.id] || pending[t.id].hand),
    ...Object.entries(pending).filter(([id, p]) => p.hand && !myHand.some(t => t.id === id)).map(([id, p]) => ({ id, l: p.l })),
  ], [g, pending])

  async function send(action, args, ids, shown) {
    setPending(p => ({ ...p, ...shown }))
    try {
      return await act(action, args)
    } catch (e) {
      toast(e.message)
      shake(ids)
    } finally {
      setPending(p => Object.fromEntries(Object.entries(p).filter(([id, v]) => shown[id] !== v)))
    }
  }

  const [shaking, setShaking] = useState(new Set())
  function shake(ids) {
    setShaking(s => new Set([...s, ...ids]))
    setTimeout(() => setShaking(s => without(s, ids)), 400)
  }

  // ── The board's zoom and position ──
  const boardRef = useRef(null)
  const size = useSize(boardRef)
  const [cam, setCam] = useState(null)
  const camRef = useRef(null)
  camRef.current = cam
  useLayoutEffect(() => {
    if (!size) return
    if (!cam) setCam(camFor(Object.values(g.board), size.w, size.h))
  }, [size])
  // Keeps the same spot in the middle when the board's own size changes.
  const lastSize = useRef(null)
  useLayoutEffect(() => {
    const was = lastSize.current
    lastSize.current = size
    if (was && size && cam) setCam(c => ({ ...c, x: c.x + (size.w - was.w) / 2, y: c.y + (size.h - was.h) / 2 }))
  }, [size])
  const show = tiles => { if (size) setCam(camFor(tiles, size.w, size.h)) }
  const toCell = (x, y) => {
    const r = boardRef.current.getBoundingClientRect(), c = camRef.current
    return [(x - r.left - c.x) / c.k / CELL, (y - r.top - c.y) / c.k / CELL]
  }
  const zoomAt = (px, py, k, dx = 0, dy = 0) => setCam(c => {
    const next = clampZoom(k(c.k))
    return { k: next, x: px - ((px - c.x) * next) / c.k + dx, y: py - ((py - c.y) * next) / c.k + dy }
  })
  useEffect(() => {
    const el = boardRef.current
    const wheel = e => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - r.left, e.clientY - r.top, k => k * Math.exp(-e.deltaY * 0.01))
      else if (e.deltaMode === 0 && (e.deltaX || Math.abs(e.deltaY) < 50)) setCam(c => ({ ...c, x: c.x - e.deltaX, y: c.y - e.deltaY }))
      else zoomAt(e.clientX - r.left, e.clientY - r.top, k => k * (e.deltaY > 0 ? 0.88 : 1.14))
    }
    el.addEventListener("wheel", wheel, { passive: false })
    return () => el.removeEventListener("wheel", wheel)
  }, [])

  // ── Your hand ──
  const trayRef = useRef(null)
  const traySize = useSize(trayRef)
  const width = traySize?.w ?? Math.min(window.innerWidth, COLUMN) - TRAY_PAD * 2
  const T = tileSize(width)
  const box = { width, T, height: rowsFor(hand.length, width, T) * (T + TRAY_GAP) }
  const [placed, setPlaced] = useState({})
  const pos = useMemo(() => reconcile(placed, hand.map(t => t.id), box), [placed, hand, width, box.height])
  useEffect(() => { if (pos !== placed) setPlaced(pos) }, [pos])
  const dealt = useRef(new Set(hand.map(t => t.id)))
  const fresh = hand.filter(t => !dealt.current.has(t.id)).map(t => t.id)
  useEffect(() => { for (const t of hand) dealt.current.add(t.id) }, [hand])

  // ── Selecting ──
  const [sel, setSel] = useState({ ids: [], anchor: null })
  const who = { team, me: view.me, gone: id => !players.some(p => p.id === id && !p.left) }
  const canLift = ids => liftProblem(g.board, ids.filter(id => g.board[id]), who)
  const inHand = id => hand.some(t => t.id === id)
  useEffect(() => {
    if (sel.ids.some(id => !board[id] && !inHand(id))) setSel({ ids: [], anchor: null })
  }, [board, hand])

  function tap(id) {
    if (sel.ids.includes(id)) {
      const range = inHand(id) ? handRange(pos, id, T) : rangeOf(board, id, who)
      if (sel.ids.length > 1 || range.length === 1) { setSel({ ids: [], anchor: null }); return }
      setSel({ ids: range, anchor: id })
      return
    }
    const problem = !inHand(id) && canLift([id])
    // A tile that can't move alone may still move with its word.
    const range = problem ? rangeOf(board, id, who) : null
    if (problem && (range.length === 1 || canLift(range))) { shake([id]); toast(problem); return }
    setSel({ ids: range ?? [id], anchor: id })
  }

  // ── Moves ──
  const fromOf = id => (g.board[id] ? [g.board[id].x, g.board[id].y] : undefined)
  // How the held tiles sit around the one being held, in board cells.
  function shape(ids, anchor) {
    return Object.fromEntries(ids.map(id => [id, board[anchor]
      ? [board[id].x - board[anchor].x, board[id].y - board[anchor].y]
      : [Math.round((pos[id].x - pos[anchor].x) / T), Math.round((pos[id].y - pos[anchor].y) / T)]]))
  }
  function placeAt(ids, anchor, cx, cy) {
    const off = shape(ids, anchor)
    // The anchor first: the game's first tile goes on the center mark.
    const order = [anchor, ...ids.filter(id => id !== anchor)]
    const moves = order.map(id => ({ id, from: fromOf(id), x: cx + off[id][0], y: cy + off[id][1] }))
    setSel({ ids: [], anchor: null })
    if (moves.every(m => m.from && m.from[0] === m.x && m.from[1] === m.y)) return
    const others = new Set(Object.entries(board).filter(([id]) => !ids.includes(id)).map(([, t]) => `${t.x},${t.y}`))
    if (moves.some(m => others.has(`${m.x},${m.y}`))) { shake(ids); return }
    const [ox, oy] = others.size ? [0, 0] : [cx, cy]
    send("place", { moves }, ids, Object.fromEntries(moves.map(m => [m.id, { x: m.x - ox, y: m.y - oy, l: letters[m.id] }])))
  }
  function takeBack(ids, spots) {
    setSel({ ids: [], anchor: null })
    if (spots) setPlaced(p => dropInHand(p, spots, box))
    send("takeBack", { moves: ids.map(id => ({ id, from: fromOf(id) })) }, ids, Object.fromEntries(ids.map(id => [id, { hand: true, l: letters[id] }])))
  }
  const tradeRef = useRef(null)
  const [leaving, setLeaving] = useState(null)
  function trade(ids) {
    if (ids.length !== 1) { toast(ids.length ? "Trade one tile at a time." : "Tap a tile first, or drag it here."); return }
    const [id] = ids
    const t = g.board[id]
    if (t && t.s !== "island") { shake(ids); toast("You can trade a tile from your hand or from an island."); return }
    setSel({ ids: [], anchor: null })
    setLeaving({ id, l: letters[id] })
    setTimeout(() => setLeaving(v => (v?.id === id ? null : v)), 350)
    send("trade", { move: { id, from: fromOf(id) } }, ids, { [id]: { gone: true } })
  }
  async function done() {
    try {
      const r = await act("done")
      if (r.wrong.length) toast(`${[...new Set(r.wrong)].map(w => w.toUpperCase()).join(", ")} ${new Set(r.wrong).size === 1 ? "isn't a word" : "aren't words"}`)
      else if (r.alone) toast("A word needs at least 2 letters.")
    } catch (e) {
      const mess = Object.values(g.board).filter(t => (t.o === team && t.s === "island") || t.f === team)
      if (mess.length) show(mess)
      throw e
    }
  }

  // ── Fingers ──
  const [drag, setDrag] = useState(null)   // { ids, anchor, x, y, lift, board: from the board? }
  const gest = useRef({ points: new Map(), drag: null, pan: null })
  const sendLive = useLiveSender()
  const live = useRef(null)
  live.current = d => {
    if (!d || !inside(boardRef.current, d.x, d.y - d.lift)) {
      if (gest.current.told) { gest.current.told = false; sendLive({ bw: 1, tiles: [] }) }
      return
    }
    gest.current.told = true
    const [x, y] = toCell(d.x, d.y - d.lift)
    sendLive({ bw: 1, x, y, tiles: d.ids.map(id => [id, letters[id], ...d.shape[id]]) })
  }

  function down(e, zone) {
    if (e.button > 0 || !cam) return
    const G = gest.current
    const id = e.target.closest?.("[data-tile]")?.dataset.tile ?? null
    if (zone === "board") {
      G.points.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (G.points.size === 2) {   // a second finger: whatever was starting is a pinch instead
        if (G.drag) { G.drag = null; setDrag(null); live.current(null) }
        G.pan = { moved: true }
        return
      }
      if (G.points.size > 2) return
    } else if (G.drag) return
    if (id && team) {
      G.drag = { pointer: e.pointerId, id, zone, x0: e.clientX, y0: e.clientY, lift: e.pointerType === "touch" ? TOUCH_LIFT : 0, on: false, sentAt: 0 }
    } else if (zone === "board") {
      G.pan = { moved: false, x0: e.clientX, y0: e.clientY }
    } else if (zone === "tray") {
      G.drag = { pointer: e.pointerId, id: null, zone, x0: e.clientX, y0: e.clientY }
    }
  }

  const handlers = useRef({})
  handlers.current.move = e => {
    const G = gest.current
    const point = G.points.get(e.pointerId)
    if (point && !G.drag) {
      const r = boardRef.current.getBoundingClientRect()
      const [dx, dy] = [e.clientX - point.x, e.clientY - point.y]
      if (G.points.size >= 2) {
        const other = [...G.points].find(([id]) => id !== e.pointerId)[1]
        const gap = (x, y) => Math.max(20, Math.hypot(x - other.x, y - other.y))
        const ratio = gap(e.clientX, e.clientY) / gap(point.x, point.y)
        zoomAt((point.x + other.x) / 2 - r.left, (point.y + other.y) / 2 - r.top, k => k * ratio, dx / 2, dy / 2)
      } else if (G.pan) {
        if (!G.pan.moved && Math.hypot(e.clientX - G.pan.x0, e.clientY - G.pan.y0) < TAP_PX) return
        G.pan.moved = true
        setCam(c => ({ ...c, x: c.x + dx, y: c.y + dy }))
      }
      point.x = e.clientX
      point.y = e.clientY
      return
    }
    const d = G.drag
    if (!d || d.pointer !== e.pointerId || !d.id) return
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < TAP_PX || d.refused) return
      const ids = sel.ids.includes(d.id) ? sel.ids : [d.id]
      if (!board[d.id] && !inHand(d.id)) { G.drag = null; return }
      if (pending[d.id] || canLift(ids)) { d.refused = true; shake(ids); return }
      Object.assign(d, { on: true, ids, shape: shape(ids, d.id) })
      if (!sel.ids.includes(d.id)) setSel({ ids: [], anchor: null })
    }
    d.x = e.clientX
    d.y = e.clientY
    d.sentAt = Date.now()
    live.current(d)
    setDrag({ ...d })
  }
  handlers.current.up = e => {
    const G = gest.current
    const wasPoint = G.points.delete(e.pointerId)
    const cancelled = e.type === "pointercancel"
    const d = G.drag
    if (d && d.pointer === e.pointerId) {
      G.drag = null
      setDrag(null)
      if (d.on) live.current(null)
      if (cancelled || d.refused) return
      if (d.on) drop(d)
      else if (d.id) tap(d.id)
      else if (sel.ids.length && sel.ids.every(id => g.board[id])) takeBack(sel.ids)
      else setSel({ ids: [], anchor: null })
      return
    }
    if (wasPoint && G.pan) {
      const p = G.pan
      if (G.points.size) { G.pan = { moved: true }; return }
      G.pan = null
      if (!cancelled && !p.moved && sel.ids.length) placeAt(sel.ids, sel.anchor, ...toCell(e.clientX, e.clientY).map(Math.round))
    }
  }
  function drop(d) {
    const [x, y] = [d.x, d.y - d.lift]
    if (inside(tradeRef.current, d.x, d.y) || inside(tradeRef.current, x, y)) { trade(d.ids); return }
    if (inside(boardRef.current, x, y)) { placeAt(d.ids, d.id, ...toCell(x, y).map(Math.round)); return }
    const tray = trayRef.current?.getBoundingClientRect()
    if (!tray || y < tray.top - T) { setSel({ ids: [], anchor: null }); return }
    const spots = Object.fromEntries(d.ids.map(id => [id, d.zone === "tray"
      ? { x: x - tray.left - T / 2 + pos[id].x - pos[d.id].x, y: y - tray.top - T / 2 + pos[id].y - pos[d.id].y }
      : { x: x - tray.left - T / 2 + d.shape[id][0] * (T + 1), y: y - tray.top - T / 2 + d.shape[id][1] * (T + 1) }]))
    if (d.zone === "tray") setPlaced(dropInHand(pos, spots, box))
    else takeBack(d.ids, spots)
  }
  useEffect(() => {
    const move = e => handlers.current.move(e)
    const up = e => handlers.current.up(e)
    document.addEventListener("pointermove", move)
    document.addEventListener("pointerup", up)
    document.addEventListener("pointercancel", up)
    return () => {
      document.removeEventListener("pointermove", move)
      document.removeEventListener("pointerup", up)
      document.removeEventListener("pointercancel", up)
    }
  }, [])

  // While a tile is held: keep telling the others, and pan at the sides.
  useEffect(() => {
    if (!drag) return
    let raf
    let edgeSince = null
    const tick = () => {
      const d = gest.current.drag
      const r = boardRef.current?.getBoundingClientRect()
      if (d?.on && r) {
        const y = d.y - d.lift
        const over = y >= r.top && y <= r.bottom
        const dx = !over ? 0 : d.x < r.left + EDGE_PX ? 5 : d.x > r.right - EDGE_PX ? -5 : 0
        const dy = over && y < r.top + EDGE_PX ? 5 : 0
        if (dx || dy) {
          edgeSince ??= Date.now()
          if (Date.now() - edgeSince > EDGE_WAIT_MS) setCam(c => ({ ...c, x: c.x + dx, y: c.y + dy }))
        } else edgeSince = null
        if (Date.now() - d.sentAt > HOLD_REFRESH_MS) { d.sentAt = Date.now(); live.current(d) }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [!!drag])

  // ── What everyone else is holding ──
  const [others, setOthers] = useState({})   // player -> { x, y, tiles, at }
  useEffect(() => conn.onEvent(msg => {
    if (msg.t !== "live" || !msg.data?.bw) return
    setOthers(o => {
      const { [msg.from]: _, ...rest } = o
      return msg.data.tiles?.length ? { ...rest, [msg.from]: { ...msg.data, at: Date.now() } } : rest
    })
  }), [conn])
  useEffect(() => {
    const t = setInterval(() => setOthers(o => {
      const keep = Object.entries(o).filter(([, v]) => Date.now() - v.at < HOLD_EXPIRES_MS)
      return keep.length === Object.keys(o).length ? o : Object.fromEntries(keep)
    }), 500)
    return () => clearInterval(t)
  }, [])

  const moving = useMemo(() => new Set(drag?.ids ?? []), [drag?.ids])
  const held = useMemo(() => new Set([...moving, ...Object.values(others).flatMap(v => v.tiles.map(t => t[0]))]), [moving, others])
  const selected = useMemo(() => new Set(sel.ids), [sel])
  const bad = useMemo(() => new Set(g.bad), [g])
  const still = useMemo(() => new Set(Object.keys(pending)), [pending])
  const overBoard = drag && inside(boardRef.current, drag.x, drag.y - drag.lift)
  const spot = overBoard && cam ? toCell(drag.x, drag.y - drag.lift).map(Math.round) : null
  const mates = players.filter(p => !p.left && p.id !== view.me && g.hands[p.id])
  const ghostSize = drag && (overBoard && cam ? CELL * cam.k : T)
  const btn = { background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, padding: "10px 14px", whiteSpace: "nowrap", flexShrink: 0 }

  return (
    <>
      <style>{CSS}</style>
      <div style={{ marginTop: barH, height: `calc(100dvh - ${FOOTER_H + barH}px - env(safe-area-inset-bottom, 0px))`, display: "flex", flexDirection: "column", overflow: "hidden", background: theme.bg, color: theme.ink, userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
        <StatusBar label="Tiles left" right={TEAMS.map(t => (
          <span key={`${t}${g.count[t]}`} data-testid={`count-${t}`} style={{ display: "inline-block", animation: "bwCount 0.3s ease-out" }}>
            <ScoreChip color={teamColor(def, theme, t)}>{TEAM_NAME[t]} {g.count[t]}</ScoreChip>
          </span>
        ))} />
        {mates.length > 0 && (
          <div data-testid="mates" style={{ display: "flex", justifyContent: "safe center", gap: 16, padding: "6px 12px 8px", overflowX: "auto", flexShrink: 0, background: theme.panel, color: theme.onPanel }}>
            {mates.map(p => (
              <div key={p.id} style={{ flexShrink: 0, minWidth: 0 }}>
                <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, marginBottom: 3, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                <div style={{ display: "flex", gap: 2, minHeight: 21 }}>
                  {g.hands[p.id].map(t => (
                    <span key={t.id} style={{ width: 19, height: 21, borderRadius: 3, background: TEAM_FACE[team].dark, color: ON_TEAM, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, display: "flex", alignItems: "center", justifyContent: "center" }}>{t.l.toUpperCase()}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div ref={boardRef} data-testid="board" onPointerDown={e => down(e, "board")} style={{ position: "relative", flex: 1, minHeight: 0, overflow: "hidden", touchAction: "none", cursor: "grab" }}>
          {cam && (
            <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, display: "block" }}>
              <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.k})`}>
                <Grid mark={!Object.values(board).some(t => t.x === 0 && t.y === 0)} />
                <Tiles board={board} selected={selected} bad={bad} held={held} shaking={shaking} still={still} />
                {spot && <Landing board={board} moving={moving} spots={drag.ids.map(id => [spot[0] + drag.shape[id][0], spot[1] + drag.shape[id][1]])} />}
              </g>
            </svg>
          )}
          {cam && size && Object.entries(others).map(([id, v]) => {
            const mine = players.find(p => p.id === id)?.team
            const S = CELL * cam.k
            const [x, y] = [cam.x + v.x * S, cam.y + v.y * S]
            if (!mine || x < 0 || y < 0 || x > size.w || y > size.h) return null
            return (
              <div key={id} data-testid="live-ghost" style={{ position: "absolute", left: 0, top: 0, transform: `translate(${x}px, ${y}px)`, transition: "transform 0.16s linear", pointerEvents: "none", zIndex: 5 }}>
                {v.tiles.map(([tile, l, dx, dy]) => <Floating key={tile} l={l} size={S} x={dx * S} y={dy * S} bg={TEAM_FACE[mine].mid} ink={ON_TEAM} />)}
                <HolderTag who={nameOf(id)} bg={TEAM_FACE[mine].dark} ink={ON_TEAM} style={{ position: "absolute", top: S / 2 + 4, left: Math.max(4 - x, Math.min(-S / 2, size.w - x - 124)), width: "max-content", maxWidth: 120 }} />
              </div>
            )
          })}
          <button data-testid="fit" onPointerDown={e => e.stopPropagation()} onClick={() => show(Object.values(board))} style={{ ...btn, position: "absolute", right: 10, bottom: 10, zIndex: 6 }}>Show all</button>
        </div>

        {team && (
          <div onPointerDown={e => down(e, "tray")} style={{ flexShrink: 0, background: theme.panel, color: theme.onPanel, touchAction: "none" }}>
            <div style={{ maxWidth: COLUMN, margin: "0 auto", padding: `8px ${TRAY_PAD}px 4px` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <button ref={tradeRef} data-testid="trade" onPointerDown={e => e.stopPropagation()} onClick={() => trade(sel.ids)} style={{ ...btn, position: "relative", outline: drag && inside(tradeRef.current, drag.x, drag.y) ? `3px solid ${theme.ink}` : "none", outlineOffset: 2 }}>
                  Trade 1 for {TRADE_FOR}
                  {leaving && <span style={{ position: "absolute", left: "50%", top: "50%" }}><span style={{ position: "absolute", animation: "bwGone 0.35s ease-in forwards" }}><Floating l={leaving.l} size={T} x={0} y={0} bg={TEAM_FACE[team].dark} ink={ON_TEAM} /></span></span>}
                </button>
                <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal, lineHeight: 1.3, minWidth: 0 }}>
                  {sel.ids.length === 0 ? "Drag or tap a tile" : sel.ids.length === 1 ? "Tap a spot, or tap it again for the group" : "Tap a spot, or drag them together"}
                </div>
              </div>
              <div ref={trayRef} data-testid="hand" style={{ position: "relative", height: box.height }}>
                {hand.map(t => (
                  <HandTile key={t.id} t={t} T={T} at={pos[t.id] ?? { x: 0, y: 0 }} team={team} selected={selected.has(t.id)} held={moving.has(t.id)} shaking={shaking.has(t.id)}
                    deal={fresh.includes(t.id) ? fresh.indexOf(t.id) : null} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {drag && (
        <div style={{ position: "fixed", left: 0, top: 0, transform: `translate(${drag.x}px, ${drag.y - drag.lift}px)`, pointerEvents: "none", zIndex: 200 }}>
          {drag.ids.map(id => <Floating key={id} l={letters[id] ?? ""} size={ghostSize} x={drag.shape[id][0] * ghostSize} y={drag.shape[id][1] * ghostSize} {...face({ s: "locked", o: team }, theme)} shadow />)}
        </div>
      )}
      <Footer>{team ? <FooterButton onClick={done}>Done</FooterButton> : <FooterText>You're watching</FooterText>}</Footer>
    </>
  )
}

// A tile in the air, centered on x, y.
function Floating({ l, size, x, y, bg, ink, shadow }) {
  return (
    <svg width={size} height={size} viewBox={`${-CELL / 2} ${-CELL / 2} ${CELL} ${CELL}`} style={{ position: "absolute", left: x - size / 2, top: y - size / 2, overflow: "visible", filter: shadow ? "drop-shadow(0 6px 10px rgba(0,0,0,0.45))" : undefined }}>
      <rect x={-20.5} y={-20.5} width={41} height={41} rx={6} fill={bg} />
      <text textAnchor="middle" dominantBaseline="central" y={1} style={{ fill: ink, fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black }}>{l.toUpperCase()}</text>
    </svg>
  )
}

function HandTile({ t, T, at, team, selected, held, shaking, deal }) {
  const { theme } = useRoomCtx()
  // Kept from the first render, so the animation isn't cut short by the next one.
  const [delay] = useState(deal)
  return (
    <div data-testid="hand-tile" data-tile={t.id} data-l={t.l}
      style={{ position: "absolute", left: 0, top: 0, width: T, height: T, transform: `translate(${at.x}px, ${at.y}px)`, transition: "transform 0.2s cubic-bezier(0.3, 1.3, 0.6, 1)", cursor: "grab", touchAction: "none" }}>
      <div style={{ width: "100%", height: "100%", animation: delay == null ? undefined : `bwDeal 0.28s ease-out ${delay * 90}ms both` }}>
        <div className={shaking ? "bw-shake" : undefined} style={{
          width: "100%", height: "100%", borderRadius: 6, background: TEAM_FACE[team].dark, color: ON_TEAM, display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, lineHeight: 1, filter: held ? "opacity(0.3)" : undefined, outline: selected ? `3px solid ${theme.ink}` : "none", outlineOffset: -1,
        }}>
          <span data-testid={selected ? "selected" : undefined}>{t.l.toUpperCase()}</span>
        </div>
      </div>
    </div>
  )
}
