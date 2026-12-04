// A game's home screen: Create Game, join by code, and Dummy Game (every
// game has one; it auto-joins from the saved profile and never submits).
import { useState } from "react"
import { navigate } from "../lib/nav.js"
import { alpha, MUTED } from "../theme.js"

export async function createRoom(gameId, isDummy = false) {
  const res = await fetch("/api/create", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ gameId, isDummy }),
  })
  const data = await res.json().catch(() => ({}))
  if (!data.ok) throw new Error(data.error ?? "Couldn't create a game. Try again.")
  return data.code
}

// The title never breaks inside a word: each line shrinks until its
// longest line fits the screen (a heavy letter is about 0.62em wide).
function titleSize(lines) {
  const longest = Math.max(...lines.map(l => l.length))
  return `min(96px, 16vw, calc((100vw - 48px) / ${(longest * 0.62).toFixed(2)}))`
}

export default function HomeScreen({ def }) {
  const t = def.theme
  const [creating, setCreating] = useState(null)
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const muted = alpha(t.onPanel, MUTED)

  async function create(isDummy) {
    if (creating) return
    setCreating(isDummy ? "dummy" : "game")
    setError("")
    try {
      navigate(`/${def.id}/${await createRoom(def.id, isDummy)}`)
    } catch (e) {
      setError(e.message)
      setCreating(null)
    }
  }

  function join() {
    const c = code.trim().toUpperCase().replace(/[^A-Z]/g, "")
    if (c) navigate(`/${def.id}/${c}`)
  }

  return (
    <div style={{ minHeight: "100dvh", background: t.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
      <h1 style={{ fontSize: titleSize(def.title), fontWeight: 900, color: t.ink, letterSpacing: "-2px", lineHeight: 0.95, textAlign: "center", marginBottom: 20, whiteSpace: "nowrap" }}>
        {def.title.map((line, i) => <span key={i}>{line}{i < def.title.length - 1 && <br />}</span>)}
      </h1>
      <p style={{ color: muted, fontSize: 14, fontWeight: 700, textAlign: "center", marginBottom: 56, maxWidth: 400, textWrap: "balance" }}>{def.tagline}</p>
      <div style={{ width: "100%", maxWidth: 400, display: "flex", flexDirection: "column", gap: 8 }}>
        <button onClick={() => create(false)} disabled={!!creating}
          style={{ background: t.btn, color: t.btnText, fontSize: 22, fontWeight: 900, padding: "22px 40px", width: "100%" }}>
          {creating === "game" ? "Creating…" : "Create game"}
        </button>
        <div style={{ display: "flex", gap: 8 }}>
          <input type="text" placeholder="Room code" value={code} onChange={e => setCode(e.target.value.toUpperCase())}
            onKeyDown={e => { if (e.key === "Enter") join() }}
            style={{ flex: 1, minWidth: 0, background: t.panel, color: t.onPanel, "--placeholder": alpha(t.onPanel, MUTED), fontSize: 18, fontWeight: 800, padding: "18px 16px", textTransform: "uppercase", letterSpacing: "0.06em" }} />
          <button onClick={join} style={{ background: t.panel, color: t.onPanel, fontSize: 18, fontWeight: 900, padding: "18px 20px", flexShrink: 0, animation: code.trim() ? "nudgePulse 1.5s ease-in-out infinite" : "none" }}>
            Join
          </button>
        </div>
      </div>
      {error && <p style={{ color: t.ink, marginTop: 20, fontSize: 14, fontWeight: 700, textAlign: "center" }}>{error}</p>}
      <button onClick={() => create(true)} disabled={!!creating}
        style={{ position: "fixed", bottom: "calc(20px + env(safe-area-inset-bottom))", left: "50%", transform: "translateX(-50%)", background: t.panel, color: muted, fontSize: 13, fontWeight: 700, padding: "8px 16px", whiteSpace: "nowrap" }}>
        {creating === "dummy" ? "Setting up…" : "Dummy game"}
      </button>
    </div>
  )
}
