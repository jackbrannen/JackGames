// The whole game on one screen: the board, teammates' hands, your hand.
// Everyone's tiles move at once.
//
// 1. Drag a tile from the hand or the board, or tap it (a border shows) and
//    tap where it goes. Tapping a selected tile again selects everything
//    joined to it, so it all moves together.
// 2. A drop shows at once and falls back if the room refuses it: whoever
//    the room hears from first gets the spot.
// 3. While a finger holds tiles over the board, the phone sends live
//    messages (never saved), so everyone sees them move, tagged with who.
// 4. A straight strip of selected letters on the board can be turned, and
//    your own last few moves undone.
// 5. One finger on empty board pans, two fingers pan and zoom (a wheel or
//    trackpad does on a computer).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useLiveSender } from "../../../app/room/liveSender.js"
import { StatusBar } from "../../../app/components/Screen.jsx"
import Footer, { FooterText } from "../../../app/components/Footer.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { Dim, Strong } from "../../../app/components/Recap.jsx"
import { HolderTag, ScoreChip } from "../../../app/components/kit.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { FONT_SIZE, FONT_WEIGHT, FOOTER_H, COLUMN, ON_TEAM } from "../../../app/components/styles.js"
import { HAND, TEAMS, TEAM_NAME, TRADE_FOR } from "../game.js"
import { holderOf, liftProblem, rangeOf, stripOf, turned } from "../board.js"
import { CELL, face, TEAM_FACE } from "./Tile.jsx"
import { TurnIcon, UndoIcon } from "./icons.jsx"
import { camFor, Grid, Landing, Tiles } from "./Board.jsx"
import { FACING, dropInHand, handRange, pullFor, reconcile, rowsFor, tileSize } from "./hand.js"

const TAP_PX = 7             // a finger that moves less than this is a tap
const TOUCH_LIFT = 30        // a held tile floats this far above a finger
const HOLD_REFRESH_MS = 1000
const HOLD_EXPIRES_MS = 3000
const EDGE_PX = 34           // hold a tile this near the side and the board pans
const EDGE_WAIT_MS = 350
const ZOOM = [0.25, 2.2]
const ARROW_MS = 20000        // the longest the arrow to an off-board island stays up
const FLASH_MS = 1800         // how long it flashes once it's on the board
const FLY_MS = 420             // a traded tile flying off; the new ones follow         // how long the arrow to an off-board island stays up
const TRAY_PAD = 12
const TRAY_GAP = 6

const CSS = `
@keyframes bwJiggle { 0%, 100% { transform: rotate(-3deg) } 50% { transform: rotate(3deg) } }
@keyframes bwShake { 0%, 100% { transform: translateX(0) } 20%, 60% { transform: translateX(-4px) } 40%, 80% { transform: translateX(4px) } }
@keyframes bwDeal { from { transform: scale(0.2); opacity: 0 } to { transform: scale(1); opacity: 1 } }
@keyframes bwFlyOff { 0% { transform: translate(0, 0) rotate(0) } 20% { transform: translate(10px, -6px) rotate(6deg) } 100% { transform: translate(var(--bw-off), -24px) rotate(-30deg) } }
@keyframes bwFlyIn { from { transform: translateX(var(--bw-from)) rotate(-20deg) } to { transform: none } }
@keyframes bwCount { 0% { transform: scale(1) } 40% { transform: scale(1.3) } 100% { transform: scale(1) } }
@keyframes bwSnap { 0% { transform: scale(1) } 30% { transform: scale(1.1) } 100% { transform: scale(1) } }
@keyframes bwSpark { 0%, 32% { opacity: 1 } 33%, 100% { opacity: 0 } }
@keyframes bwFlash { 0%, 100% { opacity: 0 } 50% { opacity: 1 } }
.bw-flash { animation: bwFlash 0.45s ease-in-out infinite }
@keyframes bwNudge { 0%, 100% { transform: translateX(0) } 50% { transform: translateX(6px) } }
.bw-spark > path { animation: bwSpark 0.18s steps(1) infinite }
.bw-spark > path:nth-child(2) { animation-delay: -0.06s }
.bw-spark > path:nth-child(3) { animation-delay: -0.12s }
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
  // A reload brings back this phone's last view of the room (the board spot in
  // the middle and the zoom), or both starting words. Kept per tab,
  // so two test phones side by side don't share it.
  const viewKey = `bw-view:${location.pathname}`
  useLayoutEffect(() => {
    if (!size || cam) return
    let saved = null
    try { saved = JSON.parse(sessionStorage.getItem(viewKey)) } catch {}
    if (!(saved?.k > 0)) { setCam(camFor(Object.values(g.board).filter(t => t.start), size.w, size.h)); return }
    const { mx, my, k } = saved
    setCam({ x: size.w / 2 - mx * k, y: size.h / 2 - my * k, k })
  }, [size])
  useEffect(() => {
    if (!cam || !size) return
    const t = setTimeout(() => {
      try { sessionStorage.setItem(viewKey, JSON.stringify({ mx: (size.w / 2 - cam.x) / cam.k, my: (size.h / 2 - cam.y) / cam.k, k: cam.k })) } catch {}
    }, 250)
    return () => clearTimeout(t)
  }, [cam, size])
  // Keeps the same spot in the middle when the board's own size changes.
  const lastSize = useRef(null)
  useLayoutEffect(() => {
    const was = lastSize.current
    lastSize.current = size
    if (was && size && cam) setCam(c => ({ ...c, x: c.x + (size.w - was.w) / 2, y: c.y + (size.h - was.h) / 2 }))
  }, [size])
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
    // ⌘+ / ⌘− zoom the board around its middle instead of the whole page.
    const key = e => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return
      const by = e.key === "=" || e.key === "+" ? 1.25 : e.key === "-" || e.key === "_" ? 0.8 : 0
      if (!by) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoomAt(r.width / 2, r.height / 2, k => k * by)
    }
    el.addEventListener("wheel", wheel, { passive: false })
    window.addEventListener("keydown", key)
    return () => { el.removeEventListener("wheel", wheel); window.removeEventListener("keydown", key) }
  }, [])

  // ── Your hand ──
  const trayRef = useRef(null)
  const traySize = useSize(trayRef)
  const width = traySize?.w ?? Math.min(window.innerWidth, COLUMN) - TRAY_PAD * 2
  const T = tileSize(width)
  const box = { width, T, height: rowsFor(hand.length, width, T) * (T + TRAY_GAP) }
  // Where you've put each letter, kept per tab so a reload doesn't reset it.
  const handKey = `bw-hand:${location.pathname}`
  const [placed, setPlaced] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(handKey)) ?? {} } catch { return {} }
  })
  useEffect(() => { try { sessionStorage.setItem(handKey, JSON.stringify(placed)) } catch {} }, [placed])
  // Letters that just snapped together pop, so it's clear they're joined.
  const [snaps, setSnaps] = useState({})
  // Where letters were let go in your hand: they start there and snap into place.
  const [released, setReleased] = useState({})
  const letGo = spots => setReleased(r => ({ ...r, ...Object.fromEntries(Object.entries(spots).map(([id, p]) => [id, { ...p, n: (r[id]?.n ?? 0) + 1 }])) }))
  const snapped = ids => setSnaps(s => ({ ...s, ...Object.fromEntries(ids.map(id => [id, (s[id] ?? 0) + 1])) }))
  const pos = useMemo(() => reconcile(placed, hand.map(t => t.id), box), [placed, hand, width, box.height])
  useEffect(() => { if (pos !== placed) setPlaced(pos) }, [pos])
  const dealt = useRef(new Set(hand.map(t => t.id)))
  const fresh = hand.filter(t => !dealt.current.has(t.id)).map(t => t.id)
  useEffect(() => { for (const t of hand) dealt.current.add(t.id) }, [hand])

  // ── Selecting ──
  const [sel, setSel] = useState({ ids: [], anchor: null })
  const who = { team, peaceful: g.peaceful }
  const canLift = ids => liftProblem(g.board, ids.filter(id => g.board[id]), who)
  const inHand = id => hand.some(t => t.id === id)
  useEffect(() => {
    if (sel.ids.some(id => !board[id] && !inHand(id))) setSel({ ids: [], anchor: null })
  }, [board, hand])

  function tap(id) {
    // In your hand, letters snapped together are picked up together. Tap one
    // of them again to take just that letter; tap it once more to let go.
    if (inHand(id)) {
      const group = handRange(pos, id, T)
      if (!sel.ids.includes(id)) { setSel({ ids: group, anchor: id }); return }
      setSel(sel.ids.length > 1 ? { ids: [id], anchor: id } : { ids: [], anchor: null })
      return
    }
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
  // A group you dragged stays selected after you drop it, so you can keep
  // moving it; a single tile lets go.
  const after = (ids, anchor) => setSel(ids.length > 1 ? { ids, anchor } : { ids: [], anchor: null })
  function placeAt(ids, anchor, cx, cy) {
    const off = shape(ids, anchor)
    const moves = ids.map(id => ({ id, from: fromOf(id), x: cx + off[id][0], y: cy + off[id][1] }))
    after(ids, anchor)
    if (moves.every(m => m.from && m.from[0] === m.x && m.from[1] === m.y)) return
    const others = new Set(Object.entries(board).filter(([id]) => !ids.includes(id)).map(([, t]) => `${t.x},${t.y}`))
    if (moves.some(m => others.has(`${m.x},${m.y}`))) { shake(ids); return }
    send("place", { moves }, ids, Object.fromEntries(moves.map(m => [m.id, { x: m.x, y: m.y, l: letters[m.id] }])))
  }
  // Turns the selected strip around its first letter, or around another one
  // when something's in the way. Turning it again uses the same letter, so it
  // goes right back.
  const pivotRef = useRef(null)   // { strip, pivot }
  function turn() {
    const problem = canLift(strip.ids)
    if (problem) { shake(strip.ids); toast(problem); return }
    const name = strip.ids.join()
    const still = Object.entries(board).filter(([id]) => !strip.ids.includes(id)).map(([, t]) => t)
    const taken = new Map(still.map(t => [`${t.x},${t.y}`, t]))
    const offLimits = t => t && !t.start && (g.peaceful ? (holderOf(t) ?? team) !== team : t.s === "locked" && t.o !== team)
    const fits = spots => spots.every(([, x, y]) => !taken.has(`${x},${y}`) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => offLimits(taken.get(`${x + dx},${y + dy}`))))
    const last = pivotRef.current?.strip === name ? [pivotRef.current.pivot] : []
    const pivot = [...last, ...strip.ids.keys()].find(p => fits(turned(board, strip, p)))
    if (pivot == null) { shake(strip.ids); toast("There's no room to turn it here."); return }
    pivotRef.current = { strip: name, pivot }
    const spots = turned(board, strip, pivot)
    send("place", { moves: spots.map(([id, x, y]) => ({ id, x, y, from: fromOf(id) })) }, strip.ids, Object.fromEntries(spots.map(([id, x, y]) => [id, { x, y, l: letters[id], slide: true }])))
  }
  async function undo() {
    setSel({ ids: [], anchor: null })
    try { await act("undo") } catch (e) { toast(e.message) }
  }
  function takeBack(ids, spots, anchor = null) {
    if (spots) after(ids, anchor ?? ids[0])
    else setSel({ ids: [], anchor: null })
    if (spots) { letGo(spots); setPlaced(dropInHand(pos, spots, box, snapped)) }
    send("takeBack", { moves: ids.map(id => ({ id, from: fromOf(id) })) }, ids, Object.fromEntries(ids.map(id => [id, { hand: true, l: letters[id] }])))
  }
  const tradeRef = useRef(null)
  // A traded tile flies off the left of the screen; its three replacements
  // fly in from the left after it. `at` is where it starts, if it's held.
  const [leaving, setLeaving] = useState(null)   // { id, l, x, y, size } on screen
  const tradedAt = useRef(0)
  function startOf(id) {
    const t = g.board[id]
    if (t) {
      const r = boardRef.current.getBoundingClientRect(), c = camRef.current
      return { x: r.left + c.x + t.x * CELL * c.k, y: r.top + c.y + t.y * CELL * c.k, size: CELL * c.k }
    }
    const r = trayRef.current.getBoundingClientRect(), p = pos[id] ?? { x: 0, y: 0 }
    return { x: r.left + p.x + T / 2, y: r.top + p.y + T / 2, size: T }
  }
  function trade(ids, at) {
    if (ids.length !== 1) { toast(ids.length ? "Trade one tile at a time." : "Tap a tile first, or drag it here."); return }
    const [id] = ids
    const t = g.board[id]
    if (t && t.s !== "island") { shake(ids); toast("You can trade a tile from your hand or from an island."); return }
    setSel({ ids: [], anchor: null })
    setLeaving({ id, l: letters[id], ...(at ?? startOf(id)) })
    setTimeout(() => setLeaving(v => (v?.id === id ? null : v)), FLY_MS)
    tradedAt.current = Date.now()
    send("trade", { move: { id, from: fromOf(id) } }, ids, { [id]: { gone: true } })
  }
  // { ids, n }: what Submit is waiting on. It flashes until it's been on the
  // board for a moment, so scrolling over to it still shows it flashing.
  const [flash, setFlash] = useState(null)
  async function done() {
    try {
      const r = await act("done")
      if (r.wrong.length) toast(`${[...new Set(r.wrong)].map(w => w.toUpperCase()).join(", ")} ${new Set(r.wrong).size === 1 ? "isn't a word" : "aren't words"}`)
      else if (r.alone) toast("A word needs at least 2 letters.")
    } catch (e) {
      // Flash what needs fixing where it is; an arrow points the way if it's off the board.
      const mess = Object.entries(g.board).filter(([, t]) => (t.o === team && t.s === "island") || t.f === team).map(([id]) => id)
      if (mess.length) {
        const n = Date.now()
        setFlash({ ids: new Set(mess), n })
        setTimeout(() => setFlash(f => (f?.n === n ? null : f)), ARROW_MS)
      }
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
      const ids = sel.ids.includes(d.id) ? sel.ids : inHand(d.id) ? handRange(pos, d.id, T) : [d.id]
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
      else setSel({ ids: [], anchor: null })
      return
    }
    if (wasPoint && G.pan) {
      const p = G.pan
      if (G.points.size) { G.pan = { moved: true }; return }
      G.pan = null
      // A tap on the board lets go of what's selected. Tiles move by dragging.
      if (!cancelled && !p.moved && sel.ids.length) setSel({ ids: [], anchor: null })
    }
  }
  // Where held tiles would land in your hand, or null when they're not over it.
  function traySpots(d) {
    const [x, y] = [d.x, d.y - d.lift]
    const tray = trayRef.current?.getBoundingClientRect()
    if (!tray || y < tray.top - T || inside(boardRef.current, x, y) || inside(tradeRef.current, d.x, d.y)) return null
    return Object.fromEntries(d.ids.map(id => [id, d.zone === "tray"
      ? { x: x - tray.left - T / 2 + pos[id].x - pos[d.id].x, y: y - tray.top - T / 2 + pos[id].y - pos[d.id].y }
      : { x: x - tray.left - T / 2 + d.shape[id][0] * (T + 1), y: y - tray.top - T / 2 + d.shape[id][1] * (T + 1) }]))
  }
  function drop(d) {
    const [x, y] = [d.x, d.y - d.lift]
    if (inside(tradeRef.current, d.x, d.y) || inside(tradeRef.current, x, y)) { trade(d.ids, { x: d.x, y: d.y - d.lift, size: ghostSize }); return }
    if (inside(boardRef.current, x, y)) { placeAt(d.ids, d.id, ...toCell(x, y).map(Math.round)); return }
    const spots = traySpots(d)
    if (!spots) { setSel({ ids: [], anchor: null }); return }
    if (d.zone === "tray") { letGo(spots); setPlaced(dropInHand(pos, spots, box, snapped)) }
    else takeBack(d.ids, spots, d.id)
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
  const flashSeen = !!flash && !!cam && !!size && onScreen(board, flash.ids, cam, size)
  useEffect(() => {
    if (!flashSeen) return
    const n = flash.n
    const t = setTimeout(() => setFlash(f => (f?.n === n ? null : f)), FLASH_MS)
    return () => clearTimeout(t)
  }, [flashSeen, flash?.n])
  // While letters are held over your hand: the two edges that would touch.
  const hoverSpots = drag?.on ? traySpots(drag) : null
  const hover = hoverSpots ? pullFor(Object.fromEntries(Object.entries(pos).filter(([id]) => !hoverSpots[id])), hoverSpots, box) : null
  // While you hold letters over your hand, the others move aside to show
  // where everything will go.
  const preview = useMemo(() => (hoverSpots ? dropInHand(pos, hoverSpots, box) : null), [hoverSpots && JSON.stringify(hoverSpots), pos, box])
  const held = useMemo(() => new Set([...moving, ...Object.values(others).flatMap(v => v.tiles.map(t => t[0]))]), [moving, others])
  const selected = useMemo(() => new Set(sel.ids), [sel])
  const bad = useMemo(() => new Set(g.bad), [g])
  const still = useMemo(() => new Set(Object.keys(pending).filter(id => !pending[id].slide)), [pending])
  const overBoard = drag && inside(boardRef.current, drag.x, drag.y - drag.lift)
  const spot = overBoard && cam ? toCell(drag.x, drag.y - drag.lift).map(Math.round) : null
  const mates = players.filter(p => !p.left && p.id !== view.me && g.hands[p.id])
  const ghostSize = drag && (overBoard && cam ? CELL * cam.k : T)
  // Trade takes one tile, from your hand or an island.
  const canTrade = ids => ids.length === 1 && (inHand(ids[0]) || g.board[ids[0]]?.s === "island")
  const tradable = canTrade(drag?.ids ?? sel.ids)
  // Submit shows only while your team has a word waiting to be checked.
  const waiting = !!team && Object.values(g.board).some(t => t.o === team)
  // An empty hand gets its new tiles once your own words are submitted.
  const more = Math.min(HAND, g.draw)
  const owed = !!team && !hand.length && more > 0 && Object.values(board).some(t => t.o === team && t.by === view.me)
  const strip = team && !drag ? stripOf(board, sel.ids) : null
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
        <div ref={boardRef} data-testid="board" onPointerDown={e => down(e, "board")} style={{ position: "relative", flex: 1, minHeight: 0, overflow: "hidden", touchAction: "none", cursor: "grab" }}>
          {cam && (
            <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, display: "block" }}>
              <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.k})`}>
                <Grid />
                <Tiles board={board} selected={selected} bad={bad} held={held} shaking={shaking} still={still} flashing={flash?.ids} flashKey={flash?.n ?? 0} />
                {spot && <Landing board={board} moving={moving} spots={drag.ids.map(id => [spot[0] + drag.shape[id][0], spot[1] + drag.shape[id][1]])} />}
              </g>
            </svg>
          )}
          {flash && cam && size && <ArrowTo board={board} ids={flash.ids} cam={cam} size={size} />}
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
          {strip && (
            <button data-testid="turn" aria-label={strip.across ? "Turn these letters to go down" : "Turn these letters to go across"} onPointerDown={e => e.stopPropagation()} onClick={turn}
              style={{ ...btn, ...iconBtn, position: "absolute", right: 12, bottom: 12, zIndex: 7 }}>
              <TurnIcon across={strip.across} />
            </button>
          )}
        </div>

        {team && (
          <div onPointerDown={e => down(e, "tray")} style={{ flexShrink: 0, background: theme.panel, color: theme.onPanel, touchAction: "none" }}>
            <div style={{ maxWidth: COLUMN, margin: "0 auto", padding: `8px ${TRAY_PAD}px 4px` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                {mates.length > 0 && (
                  <div data-testid="mates" style={{ display: "flex", gap: 14, overflowX: "auto", minWidth: 0, flex: 1 }}>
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
                <button data-testid="undo" aria-label="Undo your last move" disabled={!g.undo} onPointerDown={e => e.stopPropagation()} onClick={undo} style={{ ...btn, ...iconBtn, marginLeft: "auto" }}>
                  <UndoIcon />
                </button>
                <button ref={tradeRef} data-testid="trade" aria-label={`Trade 1 for ${TRADE_FOR}`} disabled={!tradable} onPointerDown={e => e.stopPropagation()} onClick={() => trade(sel.ids)}
                  style={{ ...btn, ...iconBtn, position: "relative", outline: drag && tradable && inside(tradeRef.current, drag.x, drag.y) ? `3px solid ${theme.ink}` : "none", outlineOffset: 2 }}>
                  <SwapIcon />
                </button>
              </div>
              <div ref={trayRef} data-testid="hand" style={{ position: "relative", height: box.height }}>
                {!hand.length && <EmptyHand g={g} team={team} me={view.me} more={more} owed={owed} />}
                {hand.map(t => (
                  <HandTile key={t.id} t={t} T={T} at={(!moving.has(t.id) && preview?.[t.id]) || pos[t.id] || { x: 0, y: 0 }} team={team} selected={selected.has(t.id)} held={moving.has(t.id)} shaking={shaking.has(t.id)} snap={snaps[t.id] ?? 0} from={released[t.id]} edge={hover?.other === t.id ? hover.side : null}
                    deal={fresh.includes(t.id) ? fresh.indexOf(t.id) : null} flyFrom={fresh.includes(t.id) && Date.now() - tradedAt.current < 2000 ? -((trayRef.current?.getBoundingClientRect().left ?? 0) + (pos[t.id]?.x ?? 0) + T + 16) : null} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {leaving && (
        <div data-testid="traded" style={{ position: "fixed", left: 0, top: 0, transform: `translate(${leaving.x}px, ${leaving.y}px)`, pointerEvents: "none", zIndex: 200 }}>
          <div style={{ "--bw-off": `${-(leaving.x + leaving.size)}px`, animation: `bwFlyOff ${FLY_MS}ms cubic-bezier(0.5, 0, 0.9, 0.6) forwards` }}>
            <Floating l={leaving.l} size={leaving.size} x={0} y={0} bg={TEAM_FACE[team].dark} ink={ON_TEAM} shadow />
          </div>
        </div>
      )}
      {drag && (
        <div style={{ position: "fixed", left: 0, top: 0, transform: `translate(${drag.x}px, ${drag.y - drag.lift}px)`, pointerEvents: "none", zIndex: 200 }}>
          {drag.ids.map(id => <Floating key={id} l={letters[id] ?? ""} size={ghostSize} x={drag.shape[id][0] * ghostSize} y={drag.shape[id][1] * ghostSize} {...face({ s: "locked", o: team }, theme)} shadow edge={hover?.id === id ? FACING[hover.side] : null} />)}
        </div>
      )}
      <Footer>{!team ? <FooterText>You're watching</FooterText> : waiting ? <FooterButton onClick={done}>{owed ? `Submit to get ${more} more ${more === 1 ? "tile" : "tiles"}` : "Submit"}</FooterButton> : <FooterText>{""}</FooterText>}</Footer>
    </>
  )
}

const iconBtn = { width: 52, height: 44, padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }

// Why your hand is empty and what gets you more tiles.
function EmptyHand({ g, team, me, more, owed }) {
  if (!owed && g.draw > 0) return null   // new ones are on their way
  const tiles = Object.entries(g.board)
  const fix = tiles.some(([, t]) => t.o === team && t.s === "island") ? "First, join your team's island back up."
    : tiles.some(([, t]) => t.f === team) ? "First, fix the word your team broke."
    : tiles.some(([id, t]) => t.o === team && t.by === me && g.bad.includes(id)) ? "First, fix the letters outlined in red."
    : null
  return (
    <div data-testid="empty-hand" style={{ fontSize: FONT_SIZE.small, lineHeight: 1.4, paddingTop: 4 }}>
      {owed ? (
        <>
          <div><Dim>You get</Dim> <Strong>{more} more {more === 1 ? "tile" : "tiles"}</Strong> <Dim>once your words on the board are submitted.</Dim></div>
          {fix && <div style={{ marginTop: 6 }}><Strong>{fix}</Strong></div>}
        </>
      ) : <div><Strong>No tiles left to draw.</Strong> <Dim>Help your team finish its words.</Dim></div>}
    </div>
  )
}

// Where these tiles are on screen, and whether any of them is on the board.
const spotsOf = (board, ids, cam) => [...ids].map(id => board[id]).filter(Boolean).map(t => [cam.x + t.x * CELL * cam.k, cam.y + t.y * CELL * cam.k])
const onScreen = (board, ids, cam, size) => spotsOf(board, ids, cam).some(([x, y]) => x > 0 && x < size.w && y > 0 && y < size.h)

// When what needs fixing is off the board: an arrow at the edge pointing to it.
function ArrowTo({ board, ids, cam, size }) {
  const { theme } = useRoomCtx()
  const spots = spotsOf(board, ids, cam)
  if (!spots.length || onScreen(board, ids, cam, size)) return null
  const [tx, ty] = [spots.reduce((n, p) => n + p[0], 0) / spots.length, spots.reduce((n, p) => n + p[1], 0) / spots.length]
  const [dx, dy] = [tx - size.w / 2, ty - size.h / 2]
  const k = Math.min((size.w / 2 - 34) / Math.abs(dx || 1e-6), (size.h / 2 - 34) / Math.abs(dy || 1e-6))
  const angle = Math.atan2(dy, dx) * 180 / Math.PI
  return (
    <div data-testid="island-arrow" style={{ position: "absolute", left: size.w / 2 + dx * k - 24, top: size.h / 2 + dy * k - 24, width: 48, height: 48, transform: `rotate(${angle}deg)`, pointerEvents: "none", zIndex: 6 }}>
      <svg width={48} height={48} viewBox="0 0 48 48" style={{ animation: "bwNudge 0.7s ease-in-out infinite", filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))" }}>
        <circle cx={24} cy={24} r={22} fill={theme.dark} />
        <path d="M14 24 H32 M25 16 L33 24 L25 32" fill="none" stroke={theme.onDark} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

// A tile in the air, centered on x, y.
// Teal electricity crackling along the edge where two letters in your hand
// will join: three jagged lines that take turns, in tile coordinates.
const SPARK = "#1FE0CF"
const JAGS = [[0, 2.5, -2, 3, -1.5, 2, -3, 1.5, 0], [0, -2, 3, -1, 2.5, -3, 1, -2, 0], [0, 1.5, -3, 2, -2.5, 1, 3, -1.5, 0]]
function sparkPath(side, jag) {
  const step = 41 / (jag.length - 1)
  jag = jag.map(o => o * 0.5)
  const edge = side === "left" || side === "top" ? -20.5 : 20.5
  return "M" + jag.map((off, i) => {
    const along = -20.5 + i * step
    return side === "left" || side === "right" ? `${edge + off},${along}` : `${along},${edge + off}`
  }).join(" L")
}
function Spark({ side }) {
  return (
    <g className="bw-spark" data-testid="spark" fill="none" stroke={SPARK} strokeWidth={1.2} strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 1.5px ${SPARK})` }}>
      {JAGS.map((j, i) => <path key={i} d={sparkPath(side, j)} />)}
    </g>
  )
}

function Floating({ l, size, x, y, bg, ink, shadow, edge }) {
  return (
    <svg width={size} height={size} viewBox={`${-CELL / 2} ${-CELL / 2} ${CELL} ${CELL}`} style={{ position: "absolute", left: x - size / 2, top: y - size / 2, overflow: "visible", filter: shadow ? "drop-shadow(0 6px 10px rgba(0,0,0,0.45))" : undefined }}>
      <rect x={-20.5} y={-20.5} width={41} height={41} rx={6} fill={bg} />
      <text textAnchor="middle" dominantBaseline="central" y={1} style={{ fill: ink, fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black }}>{l.toUpperCase()}</text>
      {edge && <Spark side={edge} />}
    </svg>
  )
}

// Two arrows chasing each other round: trade this tile for new ones.
function SwapIcon() {
  return (
    <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 4v6h-6" />
      <path d="M3 20v-6h6" />
      <path d="M4.5 9a8 8 0 0 1 13.2-3L21 10M3 14l3.3 4a8 8 0 0 0 13.2-3" />
    </svg>
  )
}

function HandTile({ t, T, at, team, selected, held, shaking, deal, snap, edge, from, flyFrom }) {
  const { theme } = useRoomCtx()
  // Let go of here: show it there at once, then slide the last bit into place.
  const [jump, setJump] = useState(from)
  useLayoutEffect(() => {
    if (!from) return
    setJump(from)
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setJump(null)))
    return () => cancelAnimationFrame(raf)
  }, [from?.n])
  const shown = jump ?? at
  // Kept from the first render, so the animation isn't cut short by the next one.
  const [delay] = useState(deal)
  const [fly] = useState(flyFrom)
  return (
    <div data-testid="hand-tile" data-tile={t.id} data-l={t.l}
      style={{ position: "absolute", left: 0, top: 0, width: T, height: T, transform: `translate(${shown.x}px, ${shown.y}px)`, visibility: held ? "hidden" : undefined, transition: jump ? "none" : "transform 0.2s cubic-bezier(0.3, 1.3, 0.6, 1)", cursor: "grab", touchAction: "none" }}>
      <div style={{ width: "100%", height: "100%", "--bw-from": fly != null ? `${fly}px` : undefined,
        animation: delay == null ? undefined : fly != null ? `bwFlyIn 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.15) ${FLY_MS * 0.6 + delay * 110}ms both` : `bwDeal 0.28s ease-out ${delay * 90}ms both` }}>
        <div key={snap} data-testid={snap ? "snapped" : undefined} style={{ width: "100%", height: "100%", borderRadius: 6, animation: snap ? "bwSnap 0.4s ease-out" : undefined }}>
        <div className={shaking ? "bw-shake" : undefined} style={{
          position: "relative", width: "100%", height: "100%", borderRadius: 6, background: TEAM_FACE[team].dark, color: ON_TEAM, display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, lineHeight: 1, outline: selected ? `3px solid ${theme.ink}` : "none", outlineOffset: -1,
        }}>
          <span data-testid={selected ? "selected" : undefined}>{t.l.toUpperCase()}</span>
          {edge && (
            <svg viewBox={`${-CELL / 2} ${-CELL / 2} ${CELL} ${CELL}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }}>
              <Spark side={edge} />
            </svg>
          )}
        </div>
        </div>
      </div>
    </div>
  )
}
