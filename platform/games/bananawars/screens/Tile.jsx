// One letter tile, drawn in SVG around its own center, and its colors.
import { memo } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { FONT_SIZE, FONT_WEIGHT, RED, TEAM } from "../../../app/components/styles.js"

export const CELL = 44
const HALF = 20.5

// Dark: being built and locked. Middle: islands, and anything the other team
// can take. Light: finished, holding a locked word in place (or, in Peaceful
// Mode, finished and still that team's).
export const TEAM_FACE = {
  boys: { dark: "#2B4F74", mid: TEAM.boys, light: "#C9DDF1" },
  girls: { dark: "#7A2F6C", mid: TEAM.girls, light: "#F3D2ED" },
}

export function face(t, theme) {
  if (t.start) return { bg: theme.starter, ink: theme.onStarter }
  if (t.own && t.s === "free") return { bg: TEAM_FACE[t.own].light, ink: theme.onTile }
  if (!t.s || t.s === "free") return { bg: theme.tile, ink: theme.onTile }
  if (t.s === "prot") return { bg: TEAM_FACE[t.pt].light, ink: theme.onTile }
  return { bg: TEAM_FACE[t.o ?? t.f][t.s === "locked" ? "dark" : "mid"], ink: "#FFFFFF" }
}
export const loose = t => t.s === "island" || t.s === "frag"

export default memo(function Tile({ id, x, y, l, bg, ink, jiggle, selected, bad, held, shaking, still, flash }) {
  const { theme } = useRoomCtx()
  return (
    <g data-testid="tile" data-tile={id} data-l={l} data-x={x} data-y={y}
      style={{ transform: `translate(${x * CELL}px, ${y * CELL}px)`, transition: still ? "none" : "transform 0.22s ease-out" }} opacity={held ? 0.3 : undefined}>
      <rect x={-CELL / 2} y={-CELL / 2} width={CELL} height={CELL} fill="transparent" />
      <g className={shaking ? "bw-shake" : jiggle ? "bw-jiggle" : undefined} style={{ animationDelay: jiggle ? `-${(Number(id.slice(1)) % 7) * 60}ms` : undefined }}>
        <rect x={-HALF} y={-HALF} width={HALF * 2} height={HALF * 2} rx={6} style={{ fill: bg, transition: "fill 0.35s" }}
          stroke={bad ? RED : theme.ink} strokeOpacity={bad ? 1 : 0.25} strokeWidth={bad ? 3.5 : 1} />
        {selected && <rect data-testid="selected" x={-HALF - 0.5} y={-HALF - 0.5} width={HALF * 2 + 1} height={HALF * 2 + 1} rx={6.5} fill="none" stroke={theme.ink} strokeWidth={4} />}
        <text textAnchor="middle" dominantBaseline="central" y={1} style={{ fill: ink, fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black }}>{l.toUpperCase()}</text>
        {flash > 0 && <rect key={flash} data-testid="flash" x={-HALF} y={-HALF} width={HALF * 2} height={HALF * 2} rx={6} fill="#E8231B" fillOpacity={0.6} stroke="#E8231B" strokeWidth={4} opacity={0} className="bw-flash" pointerEvents="none" />}
      </g>
    </g>
  )
})
