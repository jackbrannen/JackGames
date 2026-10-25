// The hub's game log (Jack only): every game played, on Cloudflare and,
// imported, on the old Supabase games. By Player counts each person's games;
// By Session lists each room. Dummy Games are never logged. Test players
// (named Test, Firefox, Bot…) go in their own section, and Alice/Bob are
// left out, as on the old hub.
import { useEffect, useState } from "react"
import { GAMES } from "../../games/index.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SPACE } from "./styles.js"

const isTestName = key => /\b(test|player|first|last|bot|firefox|safari|chrome)\w*/.test(key)
const isAliceBob = key => /\b(alice|bob)\b/.test(key)
const titleCase = s => s.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ")
const shortDate = at => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()

export function summarize(items) {
  const sessions = []
  const people = new Map()
  for (const e of items) {
    const players = e.players
      .map(p => { const name = titleCase(`${p.firstName} ${p.lastName}`); return { name, key: name.toLowerCase() } })
      .filter(p => !isAliceBob(p.key))
    if (!players.length) continue
    sessions.push({ ...e, players: players.sort((a, b) => a.name.localeCompare(b.name)) })
    for (const p of players) {
      if (!people.has(p.key)) people.set(p.key, { name: p.name, key: p.key, games: new Map() })
      const games = people.get(p.key).games
      const g = games.get(e.game) ?? { game: e.game, gameId: e.gameId, count: 0, first: e.at, last: e.at }
      g.count++
      g.first = Math.min(g.first, e.at)
      g.last = Math.max(g.last, e.at)
      games.set(e.game, g)
    }
  }
  const personRows = [...people.values()]
    .map(p => ({ ...p, games: [...p.games.values()].sort((a, b) => b.last - a.last), total: [...p.games.values()].reduce((n, g) => n + g.count, 0) }))
    .sort((a, b) => b.total - a.total)
  sessions.sort((a, b) => b.at - a.at)
  // A session is a test one only if every remaining player is a test player.
  return {
    real: personRows.filter(p => !isTestName(p.key)),
    test: personRows.filter(p => isTestName(p.key)),
    sessionsReal: sessions.filter(s => s.players.some(p => !isTestName(p.key))),
    sessionsTest: sessions.filter(s => s.players.every(p => isTestName(p.key))),
  }
}

const muted = `rgba(255,255,255,${OPACITY.muted})`

function GameTag({ game, gameId }) {
  const def = GAMES[gameId] ?? Object.values(GAMES).find(d => d.name === game)
  return (
    <span style={{ background: def?.theme.bg ?? "#33333d", color: def?.theme.ink ?? "white", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, padding: "3px 8px" }}>
      {game}
    </span>
  )
}

function Person({ person }) {
  return (
    <div data-testid="log-person" style={{ borderTop: "1px solid #2a2a33", padding: `${SPACE.sm}px 0` }}>
      <div style={{ fontSize: FONT_SIZE.sectionHeader, fontWeight: FONT_WEIGHT.heavy, marginBottom: 10 }}>{person.name}</div>
      {person.games.map(g => (
        <div key={g.game} style={{ display: "flex", alignItems: "center", gap: 10, paddingBottom: SPACE.xs, flexWrap: "wrap" }}>
          <GameTag game={g.game} gameId={g.gameId} />
          <span style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold }}>{g.count}×</span>
          <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, color: muted }}>
            {sameDay(g.first, g.last) ? shortDate(g.first) : `${shortDate(g.first)} – ${shortDate(g.last)}`}
          </span>
        </div>
      ))}
    </div>
  )
}

function Session({ session }) {
  return (
    <div data-testid="log-session" style={{ borderTop: "1px solid #2a2a33", padding: `${SPACE.sm}px 0` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: SPACE.xs }}>
        <GameTag game={session.game} gameId={session.gameId} />
        <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, color: muted }}>{shortDate(session.at)}</span>
        <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, color: muted }}>{session.code}</span>
      </div>
      <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal }}>
        {session.players.map(p => p.name).join(", ")}
      </div>
    </div>
  )
}

function TestSection({ children }) {
  return (
    <>
      <div style={{ margin: `${SPACE.lg}px 0 ${SPACE.sm}px`, fontSize: FONT_SIZE.eyebrow, fontWeight: FONT_WEIGHT.heavy, textTransform: "uppercase", letterSpacing: "0.18em", color: muted }}>
        Test agents
      </div>
      <div style={{ opacity: OPACITY.muted }}>{children}</div>
    </>
  )
}

export default function GameLog({ onClose }) {
  const [log, setLog] = useState(null)
  const [error, setError] = useState("")
  const [tab, setTab] = useState("player")

  useEffect(() => {
    fetch("/api/logs")
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(d => setLog(summarize(d.items ?? [])))
      .catch(() => setError("Couldn't load the logs. Try again."))
  }, [])

  const tabButton = key => ({
    background: tab === key ? "#2a2a33" : "transparent", color: tab === key ? "white" : muted,
    fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, padding: "8px 14px",
  })
  const empty = log && (tab === "player" ? !log.real.length && !log.test.length : !log.sessionsReal.length && !log.sessionsTest.length)
  const note = text => <div style={{ color: muted, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.semibold, paddingTop: 40 }}>{text}</div>

  return (
    <div data-testid="game-log" style={{ position: "fixed", inset: 0, background: "#111118", color: "white", overflowY: "auto", zIndex: 100, padding: "24px 16px 60px" }}>
      <div style={{ maxWidth: 500, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: SPACE.xs, marginBottom: SPACE.md }}>
          <div style={{ flex: 1, fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black }}>Game logs</div>
          <button onClick={onClose} aria-label="Close" style={{ background: "transparent", color: muted, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.heavy, padding: "4px 8px" }}>✕</button>
        </div>
        <div style={{ display: "flex", gap: SPACE.xs, marginBottom: SPACE.md }}>
          <button onClick={() => setTab("player")} style={tabButton("player")}>By player</button>
          <button onClick={() => setTab("session")} style={tabButton("session")}>By session</button>
        </div>
        {error && note(error)}
        {!log && !error && note("Loading…")}
        {empty && note("No games logged yet.")}
        {log && tab === "player" && (
          <>
            {log.real.map(p => <Person key={p.key} person={p} />)}
            {log.test.length > 0 && <TestSection>{log.test.map(p => <Person key={p.key} person={p} />)}</TestSection>}
          </>
        )}
        {log && tab === "session" && (
          <>
            {log.sessionsReal.map(s => <Session key={`${s.source}:${s.game}:${s.code}:${s.at}`} session={s} />)}
            {log.sessionsTest.length > 0 && <TestSection>{log.sessionsTest.map(s => <Session key={`${s.source}:${s.game}:${s.code}:${s.at}`} session={s} />)}</TestSection>}
          </>
        )}
      </div>
    </div>
  )
}
