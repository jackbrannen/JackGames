// Game over: who won, the board (pan and zoom it like in play), every word
// each team submitted and who wrote it (alone, in pairs and so on), and how many letters each player got down and swapped.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { EndActions, EndHeader, END_PAD } from "../../../app/components/EndScreen.jsx"
import { Section, ScoreChip, Note } from "../../../app/components/kit.jsx"
import { Dim, Strong } from "../../../app/components/Recap.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { sideX, FONT_SIZE, FONT_WEIGHT, ON_TEAM } from "../../../app/components/styles.js"
import { TEAMS, TEAM_NAME } from "../game.js"
import { runs, spell } from "../board.js"
import { TEAM_FACE } from "./Tile.jsx"
import { Grid, Tiles, camFor } from "./Board.jsx"

const ZOOM = [0.1, 2.2]
const clamp = k => Math.min(ZOOM[1], Math.max(ZOOM[0], k))

export default function End() {
  const { view, theme, barH, def, nameOf } = useRoomCtx()
  const { winner, count, board, words, stats, teams } = view.game
  const loser = TEAMS.find(t => t !== winner)
  const tiles = Object.values(board)
  // A game from before words were kept: what's on the board, team unknown.
  const onBoard = words ?? runs(board).map(run => ({ w: spell(board, run) }))
  const teamOf = id => teams?.[id] ?? view.players.find(p => p.id === id)?.team
  // Everyone who played, with zeros for anyone who never submitted or swapped.
  const ids = new Set([...Object.keys(stats ?? {}), ...view.players.filter(p => p.team).map(p => p.id)])
  const people = stats ? [...ids].map(id => ({ id, letters: 0, swaps: 0, ...stats[id], team: teamOf(id) })) : []
  return (
    <div style={{ minHeight: "100dvh", background: theme.bg, color: theme.ink, padding: `32px ${sideX()}`, paddingTop: 32 + barH, paddingBottom: END_PAD }}>
      <EndActions>
        <EndHeader result={<span style={{ color: TEAM_FACE[winner].dark }}>{TEAM_NAME[winner]} win!</span>}
          note={<><Strong>{TEAM_NAME[loser]}</Strong> <Dim>had</Dim> <Strong>{count[loser]}</Strong> <Dim>{count[loser] === 1 ? "tile left" : "tiles left"}</Dim></>} />
        <div style={{ display: "flex", gap: 6, marginBottom: 28 }}>
          {TEAMS.map(t => <ScoreChip key={t} color={teamColor(def, theme, t)}>{TEAM_NAME[t]} {count[t]}</ScoreChip>)}
        </div>

        <Section>The board</Section>
        {tiles.length > 0 && <EndBoard board={board} />}

        <div style={{ height: 28 }} />
        <Section>Words</Section>
        {words ? (
          <div data-testid="end-words" style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 28 }}>
            {TEAMS.map(t => {
              const mine = words.filter(w => w.team === t)
              return (
                <div key={t}>
                  <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, marginBottom: 6 }}>
                    <Strong color={TEAM_FACE[t].dark}>{TEAM_NAME[t]}</Strong> <Dim>submitted</Dim> <Strong>{mine.length}</Strong>
                  </div>
                  {mine.length ? byWriters(mine).map(({ by, list }) => (
                    <div key={by.join()} data-testid="end-writers" style={{ marginBottom: 12 }}>
                      {by.length > 0 && <div style={{ fontSize: FONT_SIZE.min, marginBottom: 5 }}>{by.map((id, i) => <span key={id}>{i > 0 && <Dim> + </Dim>}<Strong>{nameOf(id)}</Strong></span>)}</div>}
                      <WordChips words={list} bg={TEAM_FACE[t].dark} ink={ON_TEAM} team={t} />
                    </div>
                  )) : <WordChips words={[]} />}
                </div>
              )
            })}
          </div>
        ) : (
          <div style={{ marginBottom: 28 }}>
            <Note mb={8}>This game finished before the game kept track of who submitted what, so here's every word on the board.</Note>
            <WordChips words={onBoard.map(w => w.w)} bg={theme.panel} ink={theme.onPanel} />
          </div>
        )}

        <Section>Players</Section>
        {stats ? (
          <div data-testid="end-players" style={{ display: "grid", gridTemplateColumns: "auto auto auto", justifyContent: "start", columnGap: 20, rowGap: 6, alignItems: "baseline" }}>
            <span />
            <Dim>Letters</Dim>
            <Dim>Swaps</Dim>
            {TEAMS.flatMap(t => people.filter(p => p.team === t).sort((a, b) => b.letters - a.letters).map(p => [
              <Strong key={`${p.id}n`} color={TEAM_FACE[t].dark}>{nameOf(p.id)}</Strong>,
              <Strong key={`${p.id}l`}>{p.letters}</Strong>,
              <Strong key={`${p.id}s`}>{p.swaps}</Strong>,
            ]))}
          </div>
        ) : (
          <Note>Letters and swaps weren't kept for this game. They'll show from the next one.</Note>
        )}
      </EndActions>
    </div>
  )
}

// Words grouped by who put the letters down: each player's own first, then
// pairs, then bigger groups, the most words first in each.
function byWriters(words) {
  const groups = {}
  for (const { w, by = [] } of words) {
    const ids = [...by].sort()
    ;(groups[ids.join()] ??= { by: ids, list: [] }).list.push(w)
  }
  return Object.values(groups).sort((a, b) => a.by.length - b.by.length || b.list.length - a.list.length)
}

function WordChips({ words, bg, ink, team }) {
  if (!words.length) return <div style={{ fontSize: FONT_SIZE.min }}><Dim>None</Dim></div>
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
      {words.map((w, i) => (
        <span key={i} data-testid="end-word" data-team={team} style={{ background: bg, color: ink, borderRadius: 5, padding: "3px 7px", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, letterSpacing: 0.5 }}>{w.toUpperCase()}</span>
      ))}
    </div>
  )
}

// The finished board: starts showing all of it, then drag to pan, pinch or
// ⌘-scroll to zoom (⌘+ and ⌘− too).
function EndBoard({ board }) {
  const { theme } = useRoomCtx()
  const ref = useRef(null)
  const [size, setSize] = useState(null)
  const [cam, setCam] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(() => { if (size && !cam) setCam(camFor(Object.values(board), size.w, size.h)) }, [size])
  const zoomAt = (px, py, f) => setCam(c => {
    const k = clamp(c.k * f)
    return { k, x: px - ((px - c.x) * k) / c.k, y: py - ((py - c.y) * k) / c.k }
  })
  const pts = useRef(new Map())
  const pinch = useRef(null)
  useEffect(() => {
    const el = ref.current
    const wheel = e => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.01))
      else setCam(c => ({ ...c, x: c.x - e.deltaX, y: c.y - e.deltaY }))
    }
    const key = e => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return
      const f = e.key === "=" || e.key === "+" ? 1.25 : e.key === "-" || e.key === "_" ? 0.8 : 0
      if (!f) return
      e.preventDefault()
      zoomAt(el.clientWidth / 2, el.clientHeight / 2, f)
    }
    el.addEventListener("wheel", wheel, { passive: false })
    window.addEventListener("keydown", key)
    return () => { el.removeEventListener("wheel", wheel); window.removeEventListener("keydown", key) }
  }, [])
  const down = e => { e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, [e.clientX, e.clientY]); pinch.current = null }
  const move = e => {
    const p = pts.current
    if (!p.has(e.pointerId)) return
    const was = p.get(e.pointerId)
    p.set(e.pointerId, [e.clientX, e.clientY])
    if (p.size === 1) { setCam(c => ({ ...c, x: c.x + e.clientX - was[0], y: c.y + e.clientY - was[1] })); return }
    const [a, b] = [...p.values()]
    const d = Math.hypot(a[0] - b[0], a[1] - b[1])
    const r = ref.current.getBoundingClientRect()
    const mid = [(a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top]
    const last = pinch.current
    if (last) {
      const f = d / last.d
      setCam(c => {
        const k = clamp(c.k * f)
        return { k, x: mid[0] - ((last.mid[0] - c.x) * k) / c.k, y: mid[1] - ((last.mid[1] - c.y) * k) / c.k }
      })
    }
    pinch.current = { d, mid }
  }
  const up = e => { pts.current.delete(e.pointerId); pinch.current = null }
  return (
    <div ref={ref} data-testid="end-board" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      style={{ position: "relative", height: "60dvh", overflow: "hidden", touchAction: "none", cursor: "grab", borderRadius: 8, userSelect: "none", WebkitUserSelect: "none",
        // Lighter than the page, in a dark frame. An outline, not a border, so it doesn't shift the pan and zoom math.
        background: theme.panel, outline: `3px solid ${theme.ink}` }}>
      {cam && (
        <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, display: "block" }}>
          <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.k})`}>
            <Grid />
            <Tiles board={board} />
          </g>
        </svg>
      )}
    </div>
  )
}
