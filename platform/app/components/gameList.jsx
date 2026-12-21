// The games on the platform, grouped and ordered as on the hub (Easy
// Peasy, Medium Schmedium, Big Boys), with each game's card. The hub and
// "Play something else" both draw from here, so they always match.
import { GAMES } from "../../games/index.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "./styles.js"

export const TYPES = ["Word games", "Cooperative", "Drawing", "Voting/Judging", "Teams", "Hidden roles", "Acting", "Original"]

export const GROUPS = [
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
  mindreader: ["Easy Peasy", ["Word games", "Original"]],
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

// Games pinned to the end of their group, after the color-sorted ones.
const PIN_LAST = ["faker"]
const orderKey = g => (PIN_LAST.includes(g.id) ? 3000 + PIN_LAST.indexOf(g.id) : rainbowKey(g.theme.bg))

export const groupOf = g => CATALOG[g.id]?.[0] ?? "Medium Schmedium"
export const typesOf = g => CATALOG[g.id]?.[1] ?? []
export const playersLabel = g => (g.players.max ? `${g.players.min}–${g.players.max} players` : `${g.players.min}+ players`)

export function Tags({ list }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 7 }}>
      {list.map(t => (
        <span key={t} style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, background: "rgba(0,0,0,0.15)", padding: "3px 7px" }}><span style={{ opacity: OPACITY.muted }}>{t}</span></span>
      ))}
    </div>
  )
}

// Every game, sorted, in its group. `games` defaults to all of them.
export function groupedGames(games = Object.values(GAMES)) {
  const sorted = games.slice().sort((a, b) => orderKey(a) - orderKey(b))
  return GROUPS.map(group => ({ ...group, games: sorted.filter(g => groupOf(g) === group.name) })).filter(x => x.games.length)
}

// A group's heading: its name, big, with the one-line description under it.
export function GroupHeading({ group }) {
  return (
    <div style={{ marginBottom: 2 }}>
      <div style={{ fontSize: 44, fontWeight: FONT_WEIGHT.black, lineHeight: 1.05 }}>{group.name}</div>
      <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, color: "rgba(255,255,255,0.65)", marginTop: 4 }}>{group.description}</div>
    </div>
  )
}

// One game's card: name, player count and types, tagline. `label` replaces
// the name (e.g. "Setting up…"); `side` sits over the right edge.
export function GameCard({ game: g, onClick, disabled, label, side, testId = "hub-game" }) {
  return (
    <div style={{ position: "relative" }}>
      <button data-testid={testId} onClick={onClick} disabled={disabled}
        style={{ display: "block", width: "100%", background: g.theme.bg, color: g.theme.ink, padding: side ? "16px 52px 16px 20px" : "16px 20px", textAlign: "left" }}>
        <div style={{ fontSize: 20, fontWeight: FONT_WEIGHT.black, lineHeight: 1.2, marginBottom: 6 }}>{label ?? g.name}</div>
        <Tags list={[playersLabel(g), ...typesOf(g)]} />
        <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal }}>{g.tagline}</div>
      </button>
      {side}
    </div>
  )
}
