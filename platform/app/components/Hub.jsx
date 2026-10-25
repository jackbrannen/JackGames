// games.jackbrannen.com/ — every game on the platform, built from the game
// definitions so player counts can't drift from the games themselves.
import { useState } from "react"
import { GAMES } from "../../games/index.js"
import { navigate } from "../lib/nav.js"
import { loadProfile } from "../lib/profile.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "./styles.js"
import GameLog from "./GameLog.jsx"

export default function Hub() {
  const [profile] = useState(() => loadProfile())
  const [logOpen, setLogOpen] = useState(false)
  const isJack = profile?.firstName?.trim().toLowerCase() === "jack" && profile?.lastName?.trim().toLowerCase() === "brannen"

  return (
    <div style={{ minHeight: "100dvh", background: "#111118", color: "white", padding: "40px 16px" }}>
      <div style={{ maxWidth: 480, margin: "0 auto" }}>
        <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-1px", marginBottom: 24 }}>Jack Games</h1>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {Object.values(GAMES).map(g => (
            <button key={g.id} onClick={() => navigate(`/${g.id}`)}
              style={{ display: "block", width: "100%", background: g.theme.bg, color: g.theme.ink, padding: 20, textAlign: "left" }}>
              <div style={{ fontSize: 20, fontWeight: 900, marginBottom: 5 }}>{g.name}</div>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6, opacity: 0.8 }}>{g.players.min}+ players</div>
              <div style={{ fontSize: 14, fontWeight: 600, opacity: 0.75 }}>{g.tagline}</div>
            </button>
          ))}
        </div>
        {isJack && (
          <button onClick={() => setLogOpen(true)}
            style={{ background: "transparent", color: "white", opacity: OPACITY.muted, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, padding: "20px 0" }}>
            View logs
          </button>
        )}
      </div>
      {logOpen && <GameLog onClose={() => setLogOpen(false)} />}
    </div>
  )
}
