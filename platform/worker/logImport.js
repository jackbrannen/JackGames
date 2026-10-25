// Copies the Supabase games' history into the hub's game log (Records), so
// the log keeps every game once Supabase is gone. Safe to run again: each
// room is one entry keyed by game and code, so a rerun picks up new rooms
// and replaces the old ones. Run it one last time when the Supabase games
// are switched off.
//
// One entry per room: when its first player joined, and everyone who
// joined. Bots and rooms made with the Dummy Game button are left out.
// Codenames, Avalon, Hearing Voices and So Clover never flagged their
// dummy rooms in the database, so theirs can't be told apart.

// [game, players table, games table, dummy column, players have is_bot]
const TABLES = [
  ["Fishbowl", "players", "games", "is_demo"],
  ["Game of What", "gow_players", "gow_games", "is_dummy"],
  ["Codenames", "codenames_players"],
  ["Avalon", "avalon_players"],
  ["First to Worst", "ftw_players", "ftw_games", "is_demo"],
  ["Telestrations", "tel_players", "tel_games", "is_dummy", true],
  ["Exquisite Corpse", "ec_players", "ec_games", "is_dummy", true],
  ["Reverse Charades", "reversecharades_players", "reversecharades_games", "is_dummy"],
  ["So Clover", "soclover_players"],
  ["Copycats", "cc_players", "cc_games", "is_dummy"],
  ["Drawful", "drawful_players", "drawful_games", "is_dummy"],
  ["Mr. White", "mrwhite_players", "mrwhite_games", "is_dummy"],
  ["Alpha Jam", "alphajam_players", "alphajam_games", "is_dummy"],
  ["What On Earth", "woe_players", "woe_games", "is_dummy"],
  ["Decrypto", "dc_players", "dc_games", "is_dummy", true],
  ["Same Page", "sp_players", "sp_games", "is_dummy"],
  ["Typecast", "tc_players", "tc_games", "is_dummy"],
  ["Sound Board", "sb_players", "sb_games", "is_demo"],
  ["Secret Phrase", "secretphrase_players", "secretphrase_games", "is_dummy"],
  ["Hearing Voices", "hv_players"],
]

const PAGE = 1000

async function selectAll(env, table, query) {
  const rows = []
  for (let offset = 0; ; offset += PAGE) {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?${query}&limit=${PAGE}&offset=${offset}`, {
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}` },
    })
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`)
    const page = await res.json()
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

async function entriesFor(env, [game, playersTable, gamesTable, dummyColumn, hasBots]) {
  const dummy = new Set()
  if (gamesTable) {
    for (const g of await selectAll(env, gamesTable, `select=code&${dummyColumn}=eq.true`)) dummy.add(String(g.code).toUpperCase())
  }
  const rows = await selectAll(env, playersTable,
    `select=first_name,last_name,game_code,created_at${hasBots ? "&is_bot=eq.false" : ""}&order=created_at.asc`)
  const rooms = new Map()
  for (const row of rows) {
    const code = String(row.game_code ?? "").toUpperCase()
    const firstName = String(row.first_name ?? "").trim(), lastName = String(row.last_name ?? "").trim()
    if (!code || !firstName || !lastName || dummy.has(code)) continue
    const at = Date.parse(row.created_at)
    let room = rooms.get(code)
    if (!room) rooms.set(code, room = { at, game, code, players: [], source: "supabase" })
    room.at = Math.min(room.at, at)
    const key = `${firstName} ${lastName}`.toLowerCase()
    if (!room.players.some(p => `${p.firstName} ${p.lastName}`.toLowerCase() === key)) room.players.push({ firstName, lastName })
  }
  return [...rooms.values()]
}

export async function importSupabaseLogs(env) {
  const perGame = await Promise.all(TABLES.map(t => entriesFor(env, t)))
  return perGame.flat()
}
