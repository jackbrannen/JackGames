// Shared by the room server and the lobby screen, so the Start button and the
// server can never disagree about whether a game can start (AUDIT bug 7).

export const TEAM_SETS = {
  boysGirls: [
    { key: "boys", label: "Boys" },
    { key: "girls", label: "Girls" },
  ],
  redBlue: [
    { key: "red", label: "Red", singular: true },
    { key: "blue", label: "Blue", singular: true },
  ],
}

// The game's sides. A game whose sides depend on a setting (Hearing Voices'
// Collaborative mode has none) says so with `teamsWhen(settings)`; with no
// settings given, this is every side the game can have.
export function teamsOf(def, settings) {
  if (settings && def.teamsWhen && !def.teamsWhen(settings)) return []
  return TEAM_SETS[def.teams] ?? []
}

function plural(n, word) {
  return `${n} more ${word}${n === 1 ? "" : "s"}`
}

// Returns why the game can't start yet, or null when it can. `lobby` is the
// game's public lobby view, for games with a lobby step of their own (the
// Things in Rings Knower).
export function startProblem(def, players, lobby = null, settings = null) {
  const active = players.filter(p => !p.left)
  const { min, max } = def.players
  if (active.length < min) return `Need ${plural(min - active.length, "player")} to start.`
  if (max && active.length > max) return `Too many players. The most is ${max}.`
  const teams = teamsOf(def, settings ?? defaultSettings(def))
  if (teams.length) {
    // Players outside the sides (the Things in Rings Knower) don't pick one.
    const exempt = new Set(def.teamExempt?.(lobby) ?? [])
    const sided = active.filter(p => !exempt.has(p.id))
    const unteamed = sided.filter(p => !teams.some(t => t.key === p.team))
    if (unteamed.length) return `${unteamed[0].name} needs to pick a side.`
    for (const t of teams) {
      const n = sided.filter(p => p.team === t.key).length
      if (n < def.teamMin) return `${t.label} need${t.singular ? "s" : ""} ${def.teamMin - n} more to start.`
    }
  }
  return def.startCheck?.(active, lobby) ?? null
}

export function defaultSettings(def) {
  const out = {}
  for (const [key, s] of Object.entries(def.settings ?? {})) out[key] = s.default
  return out
}

// A number setting's bounds. `max` can depend on how many players there
// are (e.g. Same Page: up to 3 matches per player).
export function settingRange(s, playerCount) {
  const max = typeof s.max === "function" ? s.max(playerCount) : s.max
  return { min: s.min, max: Math.max(s.min, max) }
}

// Number settings pulled back inside their range after players leave.
export function clampSettings(def, settings, playerCount) {
  for (const [key, s] of Object.entries(def.settings ?? {})) {
    if (s.type !== "number") continue
    const { min, max } = settingRange(s, playerCount)
    settings[key] = Math.min(max, Math.max(min, settings[key]))
  }
}

// Validates one setting change. Returns the cleaned value or throws a
// message for the player.
export function checkSetting(def, key, value, playerCount = 0) {
  const s = def.settings?.[key]
  if (!s) throw new Error("Unknown setting.")
  if (s.type === "choice") {
    if (!s.options.includes(value)) throw new Error("That isn't one of the options.")
    return value
  }
  if (s.type === "boolean") return !!value
  if (s.type === "number") {
    const n = Number(value)
    const { min, max } = settingRange(s, playerCount)
    if (!Number.isFinite(n) || n < min || n > max) throw new Error(`Pick a number from ${min} to ${max}.`)
    return Math.round(n)
  }
  throw new Error("Unknown setting.")
}
