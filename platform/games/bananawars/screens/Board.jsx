// The board itself: a very faint grid, the center mark and the tiles. SVG, so
// it stays sharp at any zoom. `cam` is { x, y, k }: where the center mark is
// on screen (px from the board's top left), and the zoom.
import { memo } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { RED } from "../../../app/components/styles.js"
import Tile, { CELL, face, loose } from "./Tile.jsx"
import { REACH } from "../game.js"

const EDGE = (REACH + 0.5) * CELL

const NONE = new Set()
export const Tiles = memo(function Tiles({ board, selected = NONE, bad = NONE, held = NONE, shaking = NONE, still = NONE, flashing = NONE, flashKey = 0 }) {
  const { theme } = useRoomCtx()
  // Always in the same order, so a tile that moves slides instead of being redrawn.
  return Object.keys(board).sort().map(id => {
    const t = board[id]
    return <Tile key={id} id={id} x={t.x} y={t.y} l={t.l} {...face(t, theme)} jiggle={loose(t)}
      selected={selected.has(id)} bad={bad.has(id)} held={held.has(id)} shaking={shaking.has(id)} still={still.has(id)}
      flash={flashing.has(id) ? flashKey : 0} />
  })
})

export const Grid = memo(function Grid({ mark }) {
  const { theme } = useRoomCtx()
  return (
    <>
      <defs>
        <pattern id="bw-grid" width={CELL} height={CELL} patternUnits="userSpaceOnUse" x={-CELL / 2} y={-CELL / 2}>
          <path d={`M ${CELL} 0 H 0 V ${CELL}`} fill="none" stroke={theme.ink} strokeOpacity={0.12} strokeWidth={1} />
        </pattern>
      </defs>
      <rect x={-EDGE} y={-EDGE} width={EDGE * 2} height={EDGE * 2} fill="url(#bw-grid)" stroke={theme.ink} strokeOpacity={0.3} />
      {mark && (
        <g data-testid="center-mark" stroke={theme.ink} strokeOpacity={0.6} strokeWidth={2.5} fill="none">
          <rect x={-CELL / 2 + 2} y={-CELL / 2 + 2} width={CELL - 4} height={CELL - 4} rx={6} strokeDasharray="5 4" />
          <path d="M -7 0 H 7 M 0 -7 V 7" />
        </g>
      )}
    </>
  )
})

// A thick frame around whatever tile sits on the center, so everyone can
// still see where the center is once it's covered. Drawn over the tiles.
export function CenterFrame({ board }) {
  const { theme } = useRoomCtx()
  if (!Object.values(board).some(t => t.x === 0 && t.y === 0)) return null
  return <rect data-testid="center-frame" x={-CELL / 2 + 0.25} y={-CELL / 2 + 0.25} width={CELL - 0.5} height={CELL - 0.5} rx={8} fill="none" stroke={theme.ink} strokeWidth={4} pointerEvents="none" />
}

// Where the tiles being dragged would land.
export function Landing({ spots, board, moving }) {
  const { theme } = useRoomCtx()
  const taken = new Set(Object.entries(board).filter(([id]) => !moving.has(id)).map(([, t]) => `${t.x},${t.y}`))
  return spots.map(([x, y]) => (
    <rect key={`${x},${y}`} x={x * CELL - CELL / 2 + 2} y={y * CELL - CELL / 2 + 2} width={CELL - 4} height={CELL - 4} rx={6} fill={theme.ink} fillOpacity={0.14}
      stroke={taken.has(`${x},${y}`) ? RED : theme.ink} strokeWidth={2.5} pointerEvents="none" />
  ))
}

// The zoom and position that show all of these tiles.
export function camFor(tiles, width, height, maxZoom = 1) {
  if (!tiles.length) return { x: width / 2, y: height / 2, k: maxZoom }
  const xs = tiles.map(t => t.x), ys = tiles.map(t => t.y)
  const [x0, x1, y0, y1] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1]
  const k = Math.max(0.25, Math.min(maxZoom, width / ((x1 - x0 + 1) * CELL), height / ((y1 - y0 + 1) * CELL)))
  return { x: width / 2 - ((x0 + x1) / 2) * CELL * k, y: height / 2 - ((y0 + y1) / 2) * CELL * k, k }
}
