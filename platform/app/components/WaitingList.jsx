// Who the game is waiting on, from the phase's declared waitingOn or its
// ready gate (the room computes it). Rendered by Screen, so no game can
// forget it. Everyone is listed, ✓ at the start for the people who are
// done; "stepped away" under anyone who's away. 💬 (typing) and 👉 (poke,
// after the list has been up for 10 s) sit right after the name.
import { useEffect, useState } from "react"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE, GREEN, RED } from "./styles.js"
import { useRoomCtx } from "../room/RoomContext.js"
import { usePoke } from "./usePoke.js"
import { useTypingIds } from "../room/typing.js"

export function waitingHeading(rows, gate) {
  if (gate?.canDecline) return "Votes so far"
  const left = gate ? Math.max(0, gate.needed - gate.done) : rows.filter(w => !w.done).length
  return gate ? `Waiting for ${left} more` : `Waiting for ${left}`
}

export default function WaitingList() {
  const { view, theme, nameOf } = useRoomCtx()
  const { poke, justSent, cooling } = usePoke()
  const typing = useTypingIds()
  const [pokeReady, setPokeReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setPokeReady(true), 10_000)
    return () => clearTimeout(t)
  }, [])
  const rows = view.waiting
  if (!rows.length) return null
  const gate = view.gate
  return (
    <div data-testid="waiting-list" style={{ padding: `8px ${SIDE}px 24px`, color: theme.ink }}>
      <div style={{ fontSize: FONT_SIZE.sectionHeader, fontWeight: FONT_WEIGHT.heavy, marginBottom: 4 }}>{waitingHeading(rows, gate)}</div>
      {rows.map(w => {
        const me = w.id === view.me
        return (
          <div key={w.id} data-testid="waiting-row" style={{ display: "flex", alignItems: "center", borderBottom: `1px solid rgba(${theme.inkRgb},0.12)`, padding: "10px 0", gap: 12 }}>
            <span aria-label={w.declined ? "said no" : w.done ? "done" : "not yet"} style={{
              width: 22, height: 22, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
              background: w.declined ? RED : w.done ? GREEN : "transparent", border: w.done || w.declined ? "none" : `2px solid rgba(${theme.inkRgb},0.65)`,
              color: "white", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black,
            }}>{w.declined ? "✕" : w.done ? "✓" : ""}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.semibold, opacity: w.done ? OPACITY.full : OPACITY.normal }}>
                  {nameOf(w.id)}{me && <span style={{ fontSize: FONT_SIZE.min, opacity: OPACITY.muted, marginLeft: 6 }}>you</span>}
                </span>
                {!w.done && typing.has(w.id) && <span aria-label="typing" style={{ fontSize: FONT_SIZE.small }}>💬</span>}
                {!w.done && !me && view.me && pokeReady && (
                  <button onClick={() => poke(w.id)} disabled={cooling && justSent !== w.id} aria-label={`Poke ${nameOf(w.id)}`}
                    style={{ background: "transparent", color: justSent === w.id ? GREEN : "inherit", fontSize: FONT_SIZE.heading, padding: "0 4px", lineHeight: 1 }}>
                    {justSent === w.id ? "✓" : "👉"}
                  </button>
                )}
              </div>
              {w.declined && <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.muted, marginTop: 2 }}>said no</div>}
              {w.away && !w.done && (
                <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.muted, fontStyle: "italic", marginTop: 2 }}>stepped away</div>
              )}
            </div>
          </div>
        )
      })}
      {gate && (
        <div style={{ fontSize: FONT_SIZE.min, opacity: OPACITY.muted, fontWeight: FONT_WEIGHT.semibold, marginTop: 10 }}>
          {gate.canDecline
            ? `${gate.done} agree · ${gate.declined} no · ${gate.needed} needed either way`
            : `${gate.done} of ${gate.needed} needed`}
        </div>
      )}
    </div>
  )
}
