// Pieces shared by the First to Worst screens.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useLiveSender } from "../../../app/room/liveSender.js"
import { ScoreChip, HolderTag } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, RED } from "../../../app/components/styles.js"
import { Dim, Strong } from "../../../app/components/Recap.jsx"
import { wordPoints } from "../game.js"

// `hold` keeps this round's result out of the score while it's revealed.
function Score({ hold }) {
  const { view, theme } = useRoomCtx()
  const g = view.game
  if (g.mode !== "wyr") {
    const max = g.max - (hold?.max ?? 0)
    if (!max) return null
    return <ScoreChip color={theme.good} ink="#000000">{g.points - (hold?.points ?? 0)} / {max} points</ScoreChip>
  }
  return (
    <>
      <ScoreChip color={theme.good} ink="#000000">Right {g.right - (hold?.right ?? 0)}</ScoreChip>
      <ScoreChip color={theme.wl}>Wrong {g.wrong - (hold?.wrong ?? 0)}</ScoreChip>
    </>
  )
}

export function status(view, hold) {
  const g = view.game
  if (g.phase === "writing") return { label: "Write your words" }
  if (g.phase === "ranking") return { label: g.mode === "wyr" ? "Pick your favorite" : "Rank your words" }
  return { label: `Round ${g.ri + 1} of ${g.total}`, right: <Score hold={hold} /> }
}

export const isWyr = view => view.game.mode === "wyr"

// FIRST at the top, WORST at the bottom.
export const EndLabel = ({ children }) => (
  <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, textTransform: "uppercase", letterSpacing: "0.12em", opacity: OPACITY.moderate, margin: "6px 0" }}>{children}</div>
)

const HOLD_REFRESH_MS = 1000
const HOLD_EXPIRES_MS = 3000

// A ranked list you put in order by dragging, top first. `order` is word
// ids. onMove(word, to, at) may return a promise (the shared list): this
// phone shows its own drop at once and goes back to the room's order if the
// room refuses it.
// `shared` sends live messages while a finger holds a word (never saved):
// everyone else sees the word slide to wherever it would land, the other
// words making room, with the holder's name on it. `moved` is { word, name }
// for the last move someone else made. `marks` adds a line under a word.
const ROW_GAP = 4

export function RankList({ items, order, onMove, editable = true, shared = false, moved, marks }) {
  const { theme, conn, nameOf } = useRoomCtx()
  const [override, setOverride] = useState(null)
  const [drag, setDrag] = useState(null)       // { id, from, startY, dy, tops, hs, sentAt }
  const [held, setHeld] = useState({})         // playerId -> { word, to, at }
  const rows = useRef(new Map())
  // Each row's spot and height (rows wrap to two lines, so they differ),
  // measured without transforms after every render.
  const geom = useRef({ tops: [], hs: [] })
  useEffect(() => setOverride(null), [order.join(",")])
  const shown = override ?? order
  // The render where the order changes puts every row in its new spot, so
  // the shifts that made room during the move drop to 0 at once. Sliding
  // them would fling the moved row in from where it started.
  const lastOrder = useRef(shown.join(","))
  const reordered = lastOrder.current !== shown.join(",")
  const text = id => items.find(w => w.id === id)?.text ?? ""

  useEffect(() => {
    if (!shared) return
    return conn.onEvent(msg => {
      if (msg.t === "live" && msg.data?.list === "ftw") setHeld(h => ({ ...h, [msg.from]: { word: msg.data.hold, to: msg.data.to, at: Date.now() } }))
    })
  }, [conn, shared])
  useEffect(() => {
    if (!shared) return
    const t = setInterval(() => setHeld(h => {
      const keep = Object.fromEntries(Object.entries(h).filter(([, v]) => v.word && Date.now() - v.at < HOLD_EXPIRES_MS))
      return Object.keys(keep).length === Object.keys(h).length ? h : keep
    }), 500)
    return () => clearInterval(t)
  }, [shared])
  const holderOf = id => Object.entries(held).find(([, v]) => v.word === id)?.[0]
  const send = useLiveSender()
  const live = (word, to) => { if (shared) send({ list: "ftw", hold: word, to }) }
  useLayoutEffect(() => {
    lastOrder.current = shown.join(",")
    geom.current = {
      tops: shown.map(w => rows.current.get(w)?.offsetTop ?? 0),
      hs: shown.map(w => rows.current.get(w)?.offsetHeight ?? 0),
    }
  })

  // A finger held still still holds the word.
  const dragging = !!drag
  const dragNow = useRef(null)
  dragNow.current = drag
  useEffect(() => {
    if (!dragging || !shared) return
    const t = setInterval(() => { const d = dragNow.current; if (d) live(d.id, d.sentTo) }, HOLD_REFRESH_MS)
    return () => clearInterval(t)
  }, [dragging])

  // Where the dragged word would land: going up, past every row whose
  // middle its top edge has crossed; going down, its bottom edge.
  const target = d => {
    const top = d.tops[d.from] + d.dy
    const bottom = top + d.hs[d.from]
    let to = d.from
    d.tops.forEach((t, i) => {
      const mid = t + d.hs[i] / 2
      if (i < d.from && top < mid) to--
      if (i > d.from && bottom > mid) to++
    })
    return to
  }

  function down(e, id) {
    if (!editable) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const { tops, hs } = geom.current
    const from = shown.indexOf(id)
    setDrag({ id, from, startY: e.clientY, dy: 0, tops, hs, sentTo: from, sentAt: Date.now() })
    live(id, from)
  }
  // Tells the others where the word would land, whenever that changes (and
  // every second, so the hold doesn't expire).
  function move(e) {
    if (!drag) return
    const d = { ...drag, dy: e.clientY - drag.startY }
    const t = target(d)
    if (t !== d.sentTo || Date.now() - d.sentAt > HOLD_REFRESH_MS) {
      live(d.id, t)
      d.sentTo = t
      d.sentAt = Date.now()
    }
    setDrag(d)
  }
  function up() {
    if (!drag) return
    const to = target(drag)
    const { id, from } = drag
    setDrag(null)
    if (to === from) { live(null, null); return }
    const next = shown.filter(w => w !== id)
    next.splice(to, 0, id)
    setOverride(next)
    // Let go only once the move is in, so other phones see the word land
    // where it was heading instead of snapping back first.
    Promise.resolve(onMove(id, to, from)).catch(() => setOverride(null)).finally(() => live(null, null))
  }

  // The word being moved, here or on someone else's phone, and where it
  // would land; the words in between shift one row to make room.
  const remote = !drag && Object.entries(held).find(([, v]) => v.word && Number.isInteger(v.to) && shown.includes(v.word))
  const { tops, hs } = drag ?? geom.current
  const active = drag
    ? { id: drag.id, from: drag.from, to: target(drag) }
    : remote ? { id: remote[1].word, from: shown.indexOf(remote[1].word), to: Math.max(0, Math.min(shown.length - 1, remote[1].to)) } : null
  // The rows in between make room for the moving one: by its height.
  const shift = i => {
    if (!active || i === active.from) return 0
    const { from, to } = active
    const room = (hs[from] ?? 0) + ROW_GAP
    if (from < to && i > from && i <= to) return -room
    if (to < from && i >= to && i < from) return room
    return 0
  }
  // Where the moving row ends up: past the rows it jumps, by their heights.
  const landing = ({ from, to }) => {
    let d = 0
    if (to > from) for (let k = from + 1; k <= to; k++) d += (hs[k] ?? 0) + ROW_GAP
    else for (let k = to; k < from; k++) d -= (hs[k] ?? 0) + ROW_GAP
    return d
  }
  // The spot number each row shows while things move.
  const spot = (id, i) => (active?.id === id ? active.to : i + Math.sign(shift(i)))
  const offset = (id, i) => (drag?.id === id ? drag.dy : active && !drag && active.id === id ? landing(active) : shift(i))

  return (
    <div>
      <EndLabel>First</EndLabel>
      <div data-testid="rank-list" style={{ display: "flex", flexDirection: "column", gap: ROW_GAP }}>
        {shown.map((id, i) => {
          const mine = drag?.id === id
          const holder = !mine && holderOf(id)
          const hot = !drag && moved?.word === id
          return (
            <div key={id} ref={el => (el ? rows.current.set(id, el) : rows.current.delete(id))} data-testid="rank-row" data-word={id}
              onPointerDown={e => down(e, id)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { setDrag(null); live(null, null) }}
              style={{
                display: "flex", gap: 4, alignItems: "stretch", position: "relative", zIndex: mine || holder ? 5 : 1,
                transform: `translateY(${offset(id, i)}px)`, transition: mine || reordered ? "none" : "transform 150ms ease",
                touchAction: editable ? "none" : undefined, userSelect: "none", WebkitUserSelect: "none", cursor: editable ? (mine ? "grabbing" : "grab") : "default",
              }}>
              <div style={{ width: 36, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: theme.dark, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }}>{spot(id, i) + 1}</div>
              <div style={{ position: "relative", flex: 1, minWidth: 0, padding: "14px 16px", outline: holder ? `3px dashed ${theme.accent}` : "none", outlineOffset: -3, background: mine || hot ? theme.bright : theme.panel, boxShadow: mine ? "0 6px 18px rgba(0,0,0,0.35)" : "none", transition: "background 300ms ease" }}>
                <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, lineHeight: 1.35, overflowWrap: "anywhere" }}>{text(id)}</div>
                {/* A badge over the corner, so the row never changes height mid-move. */}
                {(holder || (hot && moved.name)) && (
                  <HolderTag before={holder ? null : "Moved by"} who={holder ? nameOf(holder) : moved.name} after={holder ? "is moving this" : null}
                    bg={holder ? theme.accent : theme.dark} ink={holder ? theme.onAccent : theme.onDark} style={{ position: "absolute", top: -9, right: 6, zIndex: 2, maxWidth: "calc(100% - 12px)" }} />
                )}
                {marks?.[id]}
              </div>
              {editable && <div aria-hidden="true" style={{ width: 40, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: theme.wl, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }}>≡</div>}
            </div>
          )
        })}
      </div>
      <EndLabel>Worst</EndLabel>
    </div>
  )
}

// Dummy Game: prefill the 5 boxes with random ideas once (never submitted).
export function useDummyFill(setWords, when) {
  const { view, act } = useRoomCtx()
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!view.isDummy || !view.me || !when || done) return
    setDone(true)
    Promise.all([0, 1, 2, 3, 4].map(() => act("idea").then(r => r.idea))).then(setWords).catch(() => {})
  }, [view.isDummy, view.me, when])
}

// How close the group got one word, under it on the reveal and the recap:
// "Off by 2 • 2 points • by Cy" (Spot on when the group had it right).
// `truth` and `guess` are word ids.
export function OffBy({ truth, guess, word, by, hidden }) {
  const { theme, nameOf } = useRoomCtx()
  const pts = wordPoints(truth, guess, word)
  const off = Math.abs(truth.indexOf(word) - guess.indexOf(word))
  const dot = <Dim> • </Dim>
  return (
    <div data-testid="off-by" data-points={pts} style={{ marginTop: 4, fontSize: FONT_SIZE.min, lineHeight: 1.4, visibility: hidden ? "hidden" : "visible" }}>
      {off === 0 ? <Strong color={theme.good}>Spot on</Strong> : <><Dim>Off by </Dim><Strong>{off}</Strong></>}
      {dot}
      <Strong color={pts ? (off === 0 ? theme.good : undefined) : RED}>{pts}</Strong><Dim>{pts === 1 ? " point" : " points"}</Dim>
      {by && <>{dot}<Dim>by </Dim><Strong>{nameOf(by)}</Strong></>}
    </div>
  )
}
