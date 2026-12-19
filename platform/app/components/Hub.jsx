// games.jackbrannen.com/ — every game on the platform, built from the game
// definitions so player counts can't drift from the games themselves.
// Grouped and filtered like the old hub (JackGames/app/page.js): Easy Peasy,
// Medium Schmedium, Big Boys, Filters by player count and game type, and
// Profile to change your name.
import { useState } from "react"
import { GAMES } from "../../games/index.js"
import { navigate } from "../lib/nav.js"
import { loadProfile, saveProfile } from "../lib/profile.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, COLUMN } from "./styles.js"
import { Modal, modalStyle } from "./Modal.jsx"
import HowToPlay from "./HowToPlay.jsx"
import { SCREENS } from "../gameScreens.js"
import GameLog from "./GameLog.jsx"

const YELLOW = "#FBDF54"
const PANEL = "#1A1B26"
const CHIP = "#21232E"

const TYPES = ["Word games", "Cooperative", "Drawing", "Voting/Judging", "Teams", "Hidden roles", "Acting", "Original"]

const GROUPS = [
  { name: "Easy Peasy", description: "Quick and low-energy" },
  { name: "Medium Schmedium", description: "Some brainpower required" },
  { name: "Big Boys", description: "Better lock in" },
]

// Which group each game sits in and its types, in the old hub's order.
const CATALOG = {
  typecast: ["Easy Peasy", ["Word games", "Cooperative", "Original"]],
  soclover: ["Easy Peasy", ["Word games", "Cooperative"]],
  faker: ["Easy Peasy", ["Voting/Judging", "Hidden roles", "Acting", "Original"]],
  firsttoworst: ["Easy Peasy", ["Word games", "Voting/Judging", "Cooperative"]],
  overboard: ["Easy Peasy", ["Cooperative", "Original"]],
  exquisitecorpse: ["Easy Peasy", ["Drawing", "Cooperative"]],
  mrwhite: ["Easy Peasy", ["Hidden roles", "Acting"]],
  copycats: ["Easy Peasy", ["Voting/Judging", "Original"]],
  gameofwhat: ["Easy Peasy", ["Word games", "Voting/Judging"]],
  wordbirds: ["Medium Schmedium", ["Word games"]],
  thingsinrings: ["Medium Schmedium", ["Word games"]],
  soundboard: ["Medium Schmedium", ["Teams", "Word games", "Acting", "Original"]],
  drawful: ["Medium Schmedium", ["Drawing", "Voting/Judging"]],
  whatonearth: ["Medium Schmedium", ["Word games", "Cooperative"]],
  secretphrase: ["Medium Schmedium", ["Teams", "Acting", "Original"]],
  telestrations: ["Medium Schmedium", ["Drawing"]],
  hearingvoices: ["Medium Schmedium", ["Teams", "Acting", "Original"]],
  samepage: ["Medium Schmedium", ["Word games", "Cooperative", "Original"]],
  bananawars: ["Medium Schmedium", ["Teams", "Word games"]],
  reversecharades: ["Big Boys", ["Teams", "Word games", "Acting"]],
  codenames: ["Big Boys", ["Teams", "Word games"]],
  avalon: ["Big Boys", ["Hidden roles", "Teams"]],
  decrypto: ["Big Boys", ["Teams", "Word games"]],
  fishbowl: ["Big Boys", ["Teams", "Acting"]],
}


// Within each group, games run in rainbow order of their background color
// (reds through pinks), then the near-neutral ones (tans, grays, near-blacks)
// from light to dark. Worked out from the colors, so a recolored game moves.
function rainbowKey(hex) {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  const sat = max === 0 ? 0 : d / max
  if (sat < 0.3 || max < 0.3) return 1000 + (1 - (max + min) / 2) * 100
  let h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h *= 60
  if (h < 0) h += 360
  return h >= 345 ? h - 360 : h
}
// Games that aren't ours, linked out, as on the old hub.
const ELSEWHERE = [
  { name: "Secret Hitler", tagline: "No login required.", players: "5–10 players", min: 5, max: 10, types: ["Hidden roles"], url: "https://secret-hitler.online", bg: "#C73B32" },
  { name: "Wavelength", tagline: "iPhone game", players: "4+ players", min: 4, max: null, types: ["Cooperative", "Voting/Judging"], url: "https://apps.apple.com/us/app/wavelength/id1512834505", bg: "#C4486C" },
  { name: "Heads Up!", tagline: "iPhone game", players: "3+ players", min: 3, max: null, types: ["Teams", "Word games"], url: "https://apps.apple.com/us/app/heads-up/id623592465", bg: "#2171C7" },
  { name: "Among Us", tagline: "iPhone game", players: "4–15 players", min: 4, max: 15, types: [], url: "https://apps.apple.com/us/app/among-us/id1351168404", bg: "#1B1B2E" },
]

// Games pinned to the end of their group, after the color-sorted ones.
const PIN_LAST = ["faker"]
const orderKey = g => (PIN_LAST.includes(g.id) ? 3000 + PIN_LAST.indexOf(g.id) : rainbowKey(g.theme.bg))

const groupOf = g => CATALOG[g.id]?.[0] ?? "Medium Schmedium"
const typesOf = g => CATALOG[g.id]?.[1] ?? []
const playersLabel = g => (g.players.max ? `${g.players.min}–${g.players.max} players` : `${g.players.min}+ players`)

function fits(min, max, gameTypes, count, types) {
  if (count !== null && (min > count || (max && max < count))) return false
  if (types.size && !gameTypes.some(t => types.has(t))) return false
  return true
}

function Tags({ list }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 7 }}>
      {list.map(t => (
        <span key={t} style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, background: "rgba(0,0,0,0.15)", padding: "3px 7px" }}><span style={{ opacity: OPACITY.muted }}>{t}</span></span>
      ))}
    </div>
  )
}

function ProfileIcon({ color }) {
  return (
    <svg width={14} height={14} viewBox="0 0 16 16" fill={color} style={{ display: "block", flexShrink: 0 }}>
      <circle cx="8" cy="5" r="3" />
      <path d="M2 14c0-3.3 2.7-6 6-6s6 2.7 6 6v1H2v-1z" />
    </svg>
  )
}

const input = { background: CHIP, color: "white", fontSize: 18, padding: "14px 16px", width: "100%", display: "block", border: "none", outline: "none" }

// First, last and display name. All three are needed: a profile is never
// saved without a display name (CLAUDE.md "Profile rules").
function ProfileModal({ onClose, onSaved }) {
  const [p] = useState(() => loadProfile())
  const [first, setFirst] = useState(p?.firstName ?? "")
  const [last, setLast] = useState(p?.lastName ?? "")
  const [name, setName] = useState(p?.username ?? "")
  const [saved, setSaved] = useState(false)
  const ok = first.trim() && last.trim() && name.trim()
  const save = () => {
    if (!ok) return
    const next = { firstName: first.trim(), lastName: last.trim(), username: name.trim() }
    saveProfile(next)
    onSaved(next)
    setSaved(true)
    setTimeout(onClose, 700)
  }
  return (
    <Modal theme={{ mid: "#1C1C26" }} onClose={onClose} title="Your profile" testId="profile">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <input value={first} onChange={e => setFirst(e.target.value)} placeholder="First name" maxLength={40} style={input} />
        <input value={last} onChange={e => setLast(e.target.value)} placeholder="Last name" maxLength={40} style={input} />
        <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && save()} placeholder="Display name" maxLength={40} style={input} />
      </div>
      <div style={modalStyle.buttons}>
        <button onClick={save} disabled={!ok} style={modalStyle.action(saved ? CHIP : YELLOW, saved ? "white" : "#000")}>{saved ? "Saved ✓" : "Save"}</button>
        <button onClick={onClose} style={modalStyle.cancel}>Cancel</button>
      </div>
    </Modal>
  )
}

function FilterIcon({ color }) {
  return (
    <svg width={14} height={14} viewBox="0 0 16 16" fill={color} style={{ display: "block", flexShrink: 0 }}>
      <path d="M1 2h14l-5.5 6.5V14l-3-1.5V8.5L1 2z" />
    </svg>
  )
}

const chip = { fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, padding: "8px 12px", lineHeight: 1 }

export default function Hub() {
  const [profile, setProfile] = useState(() => loadProfile())
  const [profileOpen, setProfileOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [count, setCount] = useState(null)
  const [types, setTypes] = useState(() => new Set())
  const [info, setInfo] = useState(null)
  const isJack = profile?.firstName?.trim().toLowerCase() === "jack" && profile?.lastName?.trim().toLowerCase() === "brannen"

  const active = count !== null || types.size > 0
  const activeCount = (count !== null ? 1 : 0) + types.size
  const shown = Object.values(GAMES).filter(g => fits(g.players.min, g.players.max, typesOf(g), count, types)).sort((a, b) => orderKey(a) - orderKey(b))
  const elsewhere = ELSEWHERE.filter(g => fits(g.min, g.max, g.types, count, types))
  const toggle = t => setTypes(prev => { const n = new Set(prev); n.has(t) ? n.delete(t) : n.add(t); return n })

  return (
    <div style={{ minHeight: "100dvh", background: "#111118", color: "white", padding: "40px 16px" }}>
      <div style={{ maxWidth: COLUMN, margin: "0 auto", display: "flex", flexDirection: "column", gap: 10 }}>
        <h1 style={{ fontSize: "clamp(48px, 14vw, 88px)", fontWeight: FONT_WEIGHT.black, letterSpacing: "-2px", lineHeight: 0.9, marginBottom: 30 }}>
          Jack's<br />Games
        </h1>

        <div style={{ display: "flex", gap: 10 }}>
          <button data-testid="filters" onClick={() => setFiltersOpen(o => !o)}
            style={{ display: "flex", alignItems: "center", gap: 8, background: active ? YELLOW : CHIP, color: active ? "#000" : "rgba(255,255,255,0.75)", padding: "13px 20px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy }}>
            <FilterIcon color={active ? "#000" : "rgba(255,255,255,0.65)"} />
            Filters{activeCount > 0 ? ` (${activeCount})` : ""}
          </button>
          <button onClick={() => setProfileOpen(true)}
            style={{ display: "flex", alignItems: "center", gap: 8, background: CHIP, color: "rgba(255,255,255,0.75)", padding: "13px 20px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy }}>
            <ProfileIcon color="rgba(255,255,255,0.65)" />
            Profile
          </button>
        </div>

        {filtersOpen && (
          <div style={{ background: PANEL, padding: 20 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, textTransform: "uppercase", letterSpacing: "0.12em", color: "rgba(255,255,255,0.65)" }}>Filters</div>
              <button onClick={() => setFiltersOpen(false)} aria-label="Close filters"
                style={{ background: "transparent", color: "rgba(255,255,255,0.65)", fontSize: 20, lineHeight: 1, padding: "0 4px" }}>✕</button>
            </div>
            <div style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy, marginBottom: 10 }}>Players</div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
              <button onClick={() => setCount(c => (c === null || c === 2 ? null : c - 1))} disabled={count === null} aria-label="Fewer players"
                style={{ ...chip, width: 36, background: "rgba(255,255,255,0.12)", color: "white" }}>−</button>
              <span data-testid="player-count" style={{ fontSize: 22, fontWeight: FONT_WEIGHT.black, color: count !== null ? YELLOW : "rgba(255,255,255,0.65)", minWidth: 44, textAlign: "center" }}>
                {count ?? "Any"}
              </span>
              <button onClick={() => setCount(c => (c === null ? 2 : c >= 10 ? null : c + 1))} aria-label="More players"
                style={{ ...chip, width: 36, background: "rgba(255,255,255,0.12)", color: "white" }}>+</button>
            </div>
            <div style={{ height: 1, background: "rgba(255,255,255,0.09)", marginBottom: 20 }} />
            <div style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy, marginBottom: 10 }}>Game type</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: active ? 20 : 0 }}>
              {TYPES.map(t => (
                <button key={t} onClick={() => toggle(t)}
                  style={{ ...chip, background: types.has(t) ? YELLOW : "rgba(255,255,255,0.1)", color: types.has(t) ? "#000" : "rgba(255,255,255,0.75)" }}>
                  {t}
                </button>
              ))}
            </div>
            {active && (
              <button onClick={() => { setCount(null); setTypes(new Set()) }}
                style={{ background: "transparent", color: "rgba(255,255,255,0.75)", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, textDecoration: "underline", padding: 0 }}>
                Clear filters
              </button>
            )}
          </div>
        )}

        {shown.length === 0 && elsewhere.length === 0 && (
          <div style={{ padding: "32px 0", color: "rgba(255,255,255,0.65)", fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.semibold }}>No games match these filters.</div>
        )}

        {GROUPS.map((group, i) => {
          const games = shown.filter(g => groupOf(g) === group.name)
          if (!games.length) return null
          return (
            <div key={group.name} data-testid="hub-group" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: i === 0 ? 8 : 28 }}>
              <div style={{ marginBottom: 2 }}>
                <div style={{ fontSize: 44, fontWeight: FONT_WEIGHT.black, lineHeight: 1.05 }}>{group.name}</div>
                <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, color: "rgba(255,255,255,0.65)", marginTop: 4 }}>{group.description}</div>
              </div>
              {games.map(g => (
                <div key={g.id} style={{ position: "relative" }}>
                  <button data-testid="hub-game" onClick={() => navigate(`/${g.id}`)}
                    style={{ display: "block", width: "100%", background: g.theme.bg, color: g.theme.ink, padding: "16px 52px 16px 20px", textAlign: "left" }}>
                    <div style={{ fontSize: 20, fontWeight: FONT_WEIGHT.black, lineHeight: 1.2, marginBottom: 6 }}>{g.name}</div>
                    <Tags list={[playersLabel(g), ...typesOf(g)]} />
                    <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal }}>{g.tagline}</div>
                  </button>
                  <button onClick={() => setInfo(g)} aria-label={`How to play ${g.name}`}
                    style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: 44, background: "rgba(0,0,0,0.2)", color: g.theme.ink, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, opacity: OPACITY.normal }}>
                    ?
                  </button>
                </div>
              ))}
            </div>
          )
        })}

        {elsewhere.length > 0 && (
          <div data-testid="elsewhere" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 28 }}>
            <div style={{ fontSize: 22, fontWeight: FONT_WEIGHT.black, color: "rgba(255,255,255,0.65)", marginBottom: 2 }}>Games elsewhere</div>
            {elsewhere.map(g => (
              <a key={g.name} href={g.url} target="_blank" rel="noopener noreferrer"
                style={{ display: "block", background: g.bg, color: "white", padding: "16px 20px", textDecoration: "none" }}>
                <div style={{ fontSize: 20, fontWeight: FONT_WEIGHT.black, lineHeight: 1.2, marginBottom: 6 }}>{g.name}</div>
                <Tags list={[g.players, ...g.types]} />
                <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal }}>{g.tagline}</div>
              </a>
            ))}
          </div>
        )}

        {isJack && (
          <button onClick={() => setLogOpen(true)}
            style={{ alignSelf: "flex-start", background: "transparent", color: "white", opacity: OPACITY.muted, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, padding: "20px 0" }}>
            View logs
          </button>
        )}
      </div>
      {info && (
        <HowToPlay gameId={info.id} tutorial={SCREENS[info.id]?.tutorial} theme={{ mid: "#1C1C26" }} onClose={() => setInfo(null)} title={info.name}
          onFinish={() => navigate(`/${info.id}`)} finishLabel="Play"
          footer={
            <div style={modalStyle.buttons}>
              <button onClick={() => navigate(`/${info.id}`)} style={modalStyle.action(YELLOW, "#000")}>Play {info.name}</button>
              <button onClick={() => setInfo(null)} style={modalStyle.cancel}>Close</button>
            </div>
          } />
      )}
      {profileOpen && <ProfileModal onClose={() => setProfileOpen(false)} onSaved={setProfile} />}
      {logOpen && <GameLog onClose={() => setLogOpen(false)} />}
    </div>
  )
}
