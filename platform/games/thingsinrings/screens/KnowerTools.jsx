// Menu tile, Knower only: how many words each team holds, and moving a word
// that's already on the board.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { ZONES } from "../game.js"
import { ZONE_COLORS, ZONE_NAMES, zoneInk, TEAM_LABEL } from "./parts.jsx"

const ORDER = [...ZONES, "NA"]
const sub = { fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, marginBottom: 8 }

export default function KnowerTools() {
  const { view, act, toast, theme } = useRoomCtx()
  const [moving, setMoving] = useState(null)
  const g = view.game
  if (!g) return null
  const count = t => g.cards.filter(c => c.owner === t && !c.zone).length
  const run = (a, args) => act(a, args).catch(e => toast(e.message))
  const placed = g.cards.filter(c => c.zone)
  const btn = { width: 40, height: 40, background: theme.dark, color: "white", fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={sub}>Words per team</div>
      {["boys", "girls"].map(t => (
        <div key={t} style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ flex: 1, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy }}>{TEAM_LABEL[t]}</span>
          <button style={btn} aria-label={`${TEAM_LABEL[t]}: fewer words`} onClick={() => run("setHandSize", { team: t, size: count(t) - 1 })}>−</button>
          <div style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, minWidth: 28, textAlign: "center" }}>{count(t)}</div>
          <button style={btn} aria-label={`${TEAM_LABEL[t]}: more words`} onClick={() => run("setHandSize", { team: t, size: count(t) + 1 })}>+</button>
        </div>
      ))}
      <div style={{ ...sub, marginTop: 12 }}>Move a placed word</div>
      {placed.length === 0 && <div style={{ fontSize: FONT_SIZE.small }}>No words placed yet</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {placed.map(c => (
          <button key={c.id} onClick={() => setMoving(m => (m === c.id ? null : c.id))}
            style={{ background: ZONE_COLORS[c.zone], color: zoneInk(c.zone), padding: "8px 12px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, outline: moving === c.id ? "3px solid #FFFFFF" : "none" }}>
            {c.text}
          </button>
        ))}
      </div>
      {moving && (
        <>
          <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold }}>Move it to:</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {ORDER.map(z => (
              <button key={z} onClick={async () => { await run("moveWord", { card: moving, zone: z }); setMoving(null) }}
                style={{ background: ZONE_COLORS[z], color: zoneInk(z), fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, padding: "8px 10px" }}>
                {z === "NA" ? "N/A" : ZONE_NAMES[z]}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
