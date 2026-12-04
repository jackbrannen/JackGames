// Durable Object holding one WordBirds game room's authoritative state.
// One instance per game code (idFromName(code)). Replaces wb_games/wb_players
// + all wb_* RPCs from Supabase. No row locking needed anywhere below: a DO
// processes one request at a time, so the "select ... for update" pattern in
// the original SQL is redundant here by construction.

const RARE_LETTERS = ["Q", "Z", "X", "J", "K"]

function buildLetterPool() {
  const pool = []
  for (const l of ["Q", "Z", "X", "J", "K"]) pool.push(l)
  for (const l of ["E", "A", "R", "I", "O", "T", "N", "S"]) for (let i = 0; i < 8; i++) pool.push(l)
  for (const l of ["B", "C", "D", "F", "G", "H", "L", "M", "P", "U", "V", "W", "Y"]) for (let i = 0; i < 4; i++) pool.push(l)
  return pool
}

// Direct port of wb_generate_cards(p_reverse_chance, p_round_number).
function generateCards(reverseChance, roundNumber = 8) {
  const pool = buildLetterPool()
  const t = Math.min(1, Math.max(0, (roundNumber - 1) / 7))
  const w3 = 10 - 9 * t, w4 = 6 - 5 * t, w5 = 3 - 2 * t, w6 = 1
  const total = w3 + w4 + w5 + w6
  const r = Math.random() * total
  let count
  if (r < w3) count = 3
  else if (r < w3 + w4) count = 4
  else if (r < w3 + w4 + w5) count = 5
  else count = 6

  let reverseSlot = null
  if (Math.random() * 100 < reverseChance) reverseSlot = Math.floor(Math.random() * count)
  const needRed = reverseSlot !== null

  const values = new Array(count).fill("")
  const reds = new Array(count).fill(false)
  const usedLetters = []
  let requiredCount = 0
  let requiredRareCount = 0

  for (let i = 0; i < count; i++) {
    if (i === reverseSlot) continue
    let letter, isRed
    let tries = 0
    for (;;) {
      letter = pool[Math.floor(Math.random() * pool.length)]
      isRed = requiredCount >= 3 ? !needRed : Math.random() < 0.3
      tries++
      const dup = usedLetters.includes(letter)
      const rareBlock = isRed === needRed && RARE_LETTERS.includes(letter) && requiredRareCount >= 1
      if (tries > 20 || (!dup && !rareBlock)) break
    }
    usedLetters.push(letter)
    values[i] = letter
    reds[i] = isRed
    if (isRed === needRed) {
      requiredCount++
      if (RARE_LETTERS.includes(letter)) requiredRareCount++
    }
  }

  if (requiredCount === 0) {
    for (let i = 0; i < count; i++) {
      if (i !== reverseSlot) { reds[i] = needRed; break }
    }
  }

  const cards = []
  for (let i = 0; i < count; i++) {
    if (i === reverseSlot) cards.push({ type: "reverse" })
    else cards.push({ type: "letter", value: values[i], red: reds[i] })
  }
  return cards
}

function shuffle(arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function uuid() {
  return crypto.randomUUID()
}

function nowIso() {
  return new Date().toISOString()
}

function defaultGame(code, isDummy, replayOf) {
  return {
    code,
    phase: "lobby",
    is_dummy: !!isDummy,
    round_number: 0,
    cards: [],
    cards_visible_at: null,
    reverse_chance: 10,
    paused: false,
    replay_code: null,
    replay_of: replayOf ?? null,
    created_at: nowIso(),
    boys_score: 0,
    girls_score: 0,
    matchup_boys: [],
    matchup_girls: [],
    redeal_pending_by: null,
    round_ready_ids: [],
    round_result_pending_by: null,
    round_result_pending_winner: null,
    redeal_countdown: false,
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } })
}

export class GameRoom {
  constructor(state, env) {
    this.state = state
    this.env = env
    this.sockets = new Set()
    this.game = null
    this.players = []
    this.state.blockConcurrencyWhile(async () => {
      this.game = (await this.state.storage.get("game")) ?? null
      this.players = (await this.state.storage.get("players")) ?? []
    })
  }

  async persist() {
    await this.state.storage.put("game", this.game)
    await this.state.storage.put("players", this.players)
  }

  broadcast() {
    const payload = JSON.stringify({ type: "state", game: this.game, players: this.players })
    for (const ws of this.sockets) {
      try { ws.send(payload) } catch { this.sockets.delete(ws) }
    }
  }

  async mutate(fn) {
    fn()
    await this.persist()
    this.broadcast()
  }

  currentMatchup() {
    const idx = (this.game.round_number ?? 1) - 1
    return { boy: this.game.matchup_boys[idx] ?? null, girl: this.game.matchup_girls[idx] ?? null }
  }

  applyRoundResult(winnerId, round) {
    const g = this.game
    if (g.phase !== "playing") return
    if (round !== g.round_number) return
    const total = g.matchup_boys.length
    if (total === 0 || g.round_number > total) {
      g.phase = "finished"; g.cards_visible_at = null
      g.round_result_pending_by = null; g.round_result_pending_winner = null
      return
    }
    const { boy, girl } = this.currentMatchup()
    let boysD = 0, girlsD = 0
    if (winnerId === boy) boysD = 1
    else if (winnerId === girl) girlsD = 1
    else return

    const next = g.round_number + 1
    if (next > total) {
      g.boys_score += boysD; g.girls_score += girlsD
      g.phase = "finished"; g.cards_visible_at = null; g.paused = false
      g.round_result_pending_by = null; g.round_result_pending_winner = null
    } else {
      const reverse = Math.min(g.reverse_chance + 5, 30)
      g.boys_score += boysD; g.girls_score += girlsD
      g.round_number = next
      g.reverse_chance = reverse
      g.cards = generateCards(reverse, next)
      g.cards_visible_at = null
      g.round_ready_ids = []
      g.redeal_pending_by = null
      g.redeal_countdown = false
      g.paused = false
      g.round_result_pending_by = null
      g.round_result_pending_winner = null
    }
  }

  // ── HTTP / WS entry point ────────────────────────────────
  async fetch(request) {
    const url = new URL(request.url)
    const path = url.pathname // e.g. /ws, /state, /create, /join, ...

    if (path === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 })
      const pair = new WebSocketPair()
      const [client, server] = Object.values(pair)
      server.accept()
      this.sockets.add(server)
      server.send(JSON.stringify({ type: "state", game: this.game, players: this.players }))
      server.addEventListener("close", () => this.sockets.delete(server))
      server.addEventListener("error", () => this.sockets.delete(server))
      return new Response(null, { status: 101, webSocket: client })
    }

    let body = {}
    if (request.method === "POST") {
      try { body = await request.json() } catch { body = {} }
    }

    switch (path) {
      case "/create": {
        if (this.game && this.game.phase !== "finished") return json({ ok: false, reason: "taken" })
        this.game = defaultGame(body.code, body.isDummy, body.replayOf)
        this.players = []
        await this.persist()
        return json({ ok: true, code: body.code })
      }

      case "/state": {
        if (!this.game) return json({ ok: false, reason: "not_found" }, 404)
        return json({ ok: true, game: this.game, players: this.players })
      }

      case "/join": {
        if (!this.game) return json({ ok: false, reason: "not_found" }, 404)
        const name = (body.name ?? "").trim()
        if (!name) return json({ ok: false, reason: "invalid" }, 400)
        const taken = this.players.some(p => p.name.toLowerCase() === name.toLowerCase())
        if (taken) return json({ ok: false, reason: "name_taken" })
        const player = {
          id: uuid(),
          game_code: this.game.code,
          name,
          first_name: (body.firstName ?? "").trim(),
          last_name: (body.lastName ?? "").trim(),
          team: body.team ?? null,
          created_at: nowIso(),
        }
        await this.mutate(() => { this.players.push(player) })
        return json({ ok: true, player })
      }

      case "/remove-player": {
        await this.mutate(() => { this.players = this.players.filter(p => p.id !== body.id) })
        return json({ ok: true })
      }

      case "/set-team": {
        // wb_set_team: lobby-only.
        if (!this.game || this.game.phase !== "lobby") return json({ ok: true })
        if (body.team !== "boys" && body.team !== "girls") return json({ ok: true })
        await this.mutate(() => {
          const p = this.players.find(p => p.id === body.playerId)
          if (p) p.team = body.team
        })
        return json({ ok: true })
      }

      case "/start-game": {
        const g = this.game
        if (!g || g.phase !== "lobby") return json({ ok: true })
        const boys = this.players.filter(p => p.team === "boys").map(p => p.id)
        const girls = this.players.filter(p => p.team === "girls").map(p => p.id)
        const unteamed = this.players.filter(p => !p.team).length
        const nb = boys.length, ng = girls.length
        if (nb < 2 || ng < 2) return json({ ok: false, reason: `need at least 2 per team (boys=${nb}, girls=${ng})` }, 400)
        if (nb + ng < 4) return json({ ok: false, reason: `need at least 4 players, got ${nb + ng}` }, 400)
        if (unteamed > 0) return json({ ok: false, reason: `${unteamed} player(s) have no team` }, 400)

        const bigIsBoys = nb >= ng
        const bigSrc = bigIsBoys ? boys : girls
        const smallSrc = bigIsBoys ? girls : boys
        const mSmall = Math.min(nb, ng)
        const passes = nb + ng <= 6 ? 2 : 1
        const total = Math.max(nb, ng) * passes

        let bigSeq = []
        for (let i = 0; i < passes; i++) bigSeq = bigSeq.concat(shuffle(bigSrc))
        const smallShuffled = shuffle(smallSrc)
        const smallSeq = []
        for (let j = 0; j < total; j++) smallSeq.push(smallShuffled[j % mSmall])

        await this.mutate(() => {
          g.phase = "playing"
          g.round_number = 1
          g.matchup_boys = bigIsBoys ? bigSeq : smallSeq
          g.matchup_girls = bigIsBoys ? smallSeq : bigSeq
          g.boys_score = 0
          g.girls_score = 0
          g.reverse_chance = 10
          g.cards = generateCards(10, 1)
          g.cards_visible_at = null
          g.round_ready_ids = []
          g.redeal_pending_by = null
          g.paused = false
        })
        return json({ ok: true })
      }

      case "/mark-ready": {
        const g = this.game
        if (!g || g.phase !== "playing" || g.cards_visible_at !== null) return json({ ok: true })
        const { boy, girl } = this.currentMatchup()
        const pid = body.playerId
        if (pid !== boy && pid !== girl) return json({ ok: true })
        await this.mutate(() => {
          const ready = g.round_ready_ids.includes(pid) ? g.round_ready_ids : [...g.round_ready_ids, pid]
          g.round_ready_ids = ready
          if (ready.includes(boy) && ready.includes(girl)) {
            g.cards_visible_at = new Date(Date.now() + 3000).toISOString()
            g.redeal_countdown = false
          }
        })
        return json({ ok: true })
      }

      case "/request-redeal": {
        const g = this.game
        if (!g || g.phase !== "playing" || g.redeal_pending_by) return json({ ok: true })
        const { boy, girl } = this.currentMatchup()
        if (body.playerId !== boy && body.playerId !== girl) return json({ ok: true })
        await this.mutate(() => { g.redeal_pending_by = body.playerId })
        return json({ ok: true })
      }

      case "/respond-redeal": {
        const g = this.game
        if (!g || !g.redeal_pending_by) return json({ ok: true })
        const { boy, girl } = this.currentMatchup()
        if (body.playerId === g.redeal_pending_by) return json({ ok: true })
        if (body.playerId !== boy && body.playerId !== girl) return json({ ok: true })
        await this.mutate(() => {
          if (body.accept) {
            g.cards = generateCards(g.reverse_chance, g.round_number)
            g.cards_visible_at = new Date(Date.now() + 3000).toISOString()
            g.redeal_pending_by = null
            g.redeal_countdown = true
          } else {
            g.redeal_pending_by = null
          }
        })
        return json({ ok: true })
      }

      case "/redeal-cards": {
        const g = this.game
        if (!g || g.phase !== "playing") return json({ ok: true })
        await this.mutate(() => {
          g.cards = generateCards(g.reverse_chance, g.round_number)
          g.cards_visible_at = new Date(Date.now() + 3000).toISOString()
        })
        return json({ ok: true })
      }

      case "/propose-round-result": {
        const g = this.game
        if (!g || g.phase !== "playing") return json({ ok: true })
        if (body.round !== g.round_number) return json({ ok: true })
        if (g.round_result_pending_by) return json({ ok: true })
        const { boy, girl } = this.currentMatchup()
        if (body.winnerId !== boy && body.winnerId !== girl) return json({ ok: true })
        await this.mutate(() => {
          g.round_result_pending_by = body.playerId
          g.round_result_pending_winner = body.winnerId
        })
        return json({ ok: true })
      }

      case "/respond-round-result": {
        const g = this.game
        if (!g || !g.round_result_pending_by) return json({ ok: true })
        if (body.round !== g.round_number) return json({ ok: true })
        if (body.playerId === g.round_result_pending_by) return json({ ok: true })
        await this.mutate(() => {
          if (body.accept) this.applyRoundResult(g.round_result_pending_winner, body.round)
          else { g.round_result_pending_by = null; g.round_result_pending_winner = null }
        })
        return json({ ok: true })
      }

      case "/adjust-team-score": {
        const g = this.game
        if (!g || (body.team !== "boys" && body.team !== "girls")) return json({ ok: true })
        if (!["playing", "finished"].includes(g.phase)) return json({ ok: true })
        await this.mutate(() => {
          if (body.team === "boys") g.boys_score = Math.max(g.boys_score + body.delta, 0)
          else g.girls_score = Math.max(g.girls_score + body.delta, 0)
        })
        return json({ ok: true })
      }

      case "/set-paused": {
        const g = this.game
        if (!g || g.phase !== "playing") return json({ ok: true })
        await this.mutate(() => { g.paused = !!body.paused })
        return json({ ok: true })
      }

      case "/reset-to-lobby": {
        const g = this.game
        if (!g) return json({ ok: true })
        await this.mutate(() => {
          g.phase = "lobby"; g.round_number = 0
          g.cards = []; g.cards_visible_at = null
          g.reverse_chance = 10; g.paused = false
          g.boys_score = 0; g.girls_score = 0
          g.matchup_boys = []; g.matchup_girls = []
        })
        return json({ ok: true })
      }

      case "/set-replay-code": {
        // internal: called by the parent game's create-replay flow on the child DO's sibling call
        const g = this.game
        if (!g) return json({ ok: false }, 404)
        if (g.replay_code) return json({ ok: true, replayCode: g.replay_code })
        await this.mutate(() => { g.replay_code = body.replayCode })
        return json({ ok: true, replayCode: g.replay_code })
      }

      default:
        return json({ ok: false, reason: "not_found" }, 404)
    }
  }
}
