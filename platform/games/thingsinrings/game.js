// Things in Rings: Boys vs Girls, plus one Knower. In the lobby the Knower
// secretly writes a rule for each of three rings (Red, Green, Blue), a
// public hint for each, and can pre-place a few words. Everyone else writes
// 5 words; the pool is dealt into two team hands. Teams take turns placing
// a word in a zone of the diagram; the Knower says where it really goes.
// Empty your hand first to win.
//
// Ported from the live tir_* SQL (submit_words, maybe_deal_hands,
// submit_guess, resolve_placement, team_turn_decision, advance_team_turn,
// submit_more_words, set_team_hand_size, move_card_zone). Decisions applied
// (rebuild/AUDIT.md section 9): one Knower for the whole game (item 1);
// the game starts by itself once the Knower is ready (item 3); the team
// version is the design and the rules are rewritten from it (17.11); the
// room carries on without a team player but not without the Knower (19.21).
// The ring rules only reach the Knower's phone until the game ends (AUDIT
// bug 1).

export const RINGS = ["A", "B", "C"]
export const ZONES = ["A", "B", "C", "AB", "AC", "BC", "ABC", "OUTSIDE"]
// N/A is gone (Jack, 2026-10-30): every word goes in one of the zones.
const PLACE_ZONES = ZONES
export const TEAMS = ["boys", "girls"]
export const WORDS_EACH = 5
export const MORE_WORDS = 3
const MAX_HAND = 6
const MAX_TEXT = 40
const MAX_RULE = 80

const other = t => (t === "boys" ? "girls" : "boys")
const clean = (v, max = MAX_TEXT) => String(v ?? "").trim().slice(0, max)

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ── The lobby step: the Knower ────────────────────────────────

function lobbySetup() {
  return { knower: null, rules: null, hints: null, prefill: [], ready: false, nextId: 1 }
}

function clearKnower(L) {
  Object.assign(L, lobbySetup(), { nextId: L.nextId })
}

const isKnower = (L, id) => L.knower === id || "Only the Knower can do that."

// ── The game ──────────────────────────────────────────────────

const teamPlayers = (g, ctx) => ctx.players.filter(p => !p.left && g.teams[p.id]).map(p => p.id)
const onTeam = (g, ctx, team) => teamPlayers(g, ctx).filter(id => g.teams[id] === team)
const hand = (g, team) => g.cards.filter(c => c.owner === team && !c.zone)
const pool = g => g.cards.filter(c => !c.owner && !c.zone)
const textTaken = (g, text) => g.cards.some(c => c.text.toLowerCase() === text.toLowerCase())

function newCard(g, text, extra = {}) {
  const card = { id: `c${g.nextId++}`, text, zone: null, owner: null, by: null, ...extra }
  g.cards.push(card)
  return card
}

// Draws up to n words from the pool into a team's hand; returns how many.
function draw(g, ctx, team, n) {
  const picks = shuffle(ctx.rng, pool(g)).slice(0, n)
  for (const c of picks) c.owner = team
  return picks.length
}

// Checks a list of new words: the right number, all filled in, no repeats,
// nothing already in the game.
function checkWords(g, ctx, words, n) {
  if (!Array.isArray(words) || words.length !== n) throw ctx.error(`Write all ${n} words.`)
  const list = words.map(w => clean(w))
  if (list.some(w => !w)) throw ctx.error(`Write all ${n} words.`)
  const seen = new Set()
  for (const w of list) {
    if (seen.has(w.toLowerCase())) throw ctx.error(`You wrote "${w}" twice.`)
    seen.add(w.toLowerCase())
    if (textTaken(g, w)) throw ctx.error(`"${w}" was already submitted. Try something else.`)
  }
  return list
}

// Once every team player has written their words: equal hands for both
// teams from the whole pool (up to 6 each), and a random team starts.
function maybeDeal(g, ctx) {
  if (g.phase !== "writing") return
  if (teamPlayers(g, ctx).some(id => !g.submitted[id])) return
  const size = Math.min(MAX_HAND, Math.floor(pool(g).length / 2))
  for (const t of TEAMS) draw(g, ctx, t, size)
  g.active = ctx.rng() < 0.5 ? "boys" : "girls"
  g.starting = g.active
  g.round = 1
  g.attempt = 1
  g.phase = "playing"
}

function endWith(g, ctx, winners) {
  g.winners = winners
  g.over = true
  ctx.end()
}

// The turn passes. If the first team emptied its hand and the other team's
// one turn to tie is over, the first team wins.
function advanceTurn(g, ctx) {
  if (g.firstEmpty && g.active !== g.firstEmpty) { endWith(g, ctx, [g.firstEmpty]); return }
  g.active = other(g.active)
  g.attempt = 1
  g.decision = false
  g.pending = null
  g.sel = null
  g.round++
}

// The pool ran dry: everyone on a team writes 3 more, then the team gets
// the words it was owed and play picks up where it left off.
function toReplenish(g, team, count) {
  g.owed = { team, count }
  g.more = {}
  g.phase = "replenish"
}

function maybeEndReplenish(g, ctx) {
  if (g.phase !== "replenish") return
  if (teamPlayers(g, ctx).some(id => !g.more[id])) return
  if (g.owed?.count) draw(g, ctx, g.owed.team, g.owed.count)
  g.owed = null
  g.more = {}
  g.phase = "playing"
}

function resolve(g, ctx, zone) {
  const p = g.pending
  const card = g.cards.find(c => c.id === p.card)
  const correct = zone === p.zone
  const penalty = g.attempt <= 1 ? 1 : 2
  const team = g.active
  card.zone = zone
  card.owner = null
  card.by = p.by
  g.pending = null
  g.sel = null
  g.last = { n: (g.last?.n ?? 0) + 1, card: card.id, text: card.text, by: p.by, team, guessed: p.zone, actual: zone, correct, penalty }

  if (correct) {
    if (hand(g, team).length) { g.decision = true; return }
    if (team === g.starting) { g.firstEmpty = team; advanceTurn(g, ctx); return }
    endWith(g, ctx, g.firstEmpty ? [g.firstEmpty, team] : [team])
    return
  }
  const got = draw(g, ctx, team, penalty)
  advanceTurn(g, ctx)
  if (!g.over && got < penalty) toReplenish(g, team, penalty - got)
}

const activeMember = (g, id) => (g.teams[id] && g.teams[id] === g.active) || "It's not your team's turn."

export default {
  id: "thingsinrings",
  name: "Things in Rings",
  title: ["Things", "in Rings"],
  tagline: "Work out the secret rules behind three rings",
  theme: {
    bg: "#C0C9BC", ink: "#2A303C",
    status: "#2C3827", statusInk: "#FFFFFF",
    dark: "#2C3827", onDark: "#FFFFFF", mid: "#3E4F37", onMid: "#FFFFFF",
    wl: "#506647", onWl: "#FFFFFF", panel: "#94A68D", onPanel: "#2A303C",
    input: "#FFFFFF", onInput: "#2A303C",
    accent: "#F4C542", onAccent: "#000000", btn: "#2A303C", btnText: "#FFF4F0",
    notifBg: "#1F2A1B", onNotif: "#FFFFFF",
    nameInk: "#945D00", nameOnMid: "#F4C542",
  },
  players: { min: 3, max: null },
  teams: "boysGirls",
  settings: {},
  autoStart: true,

  lobbyInfo(players) {
    return `${players.length} players · one is the Knower, the rest split into Boys and Girls`
  },

  lobbySetup,

  // What a phone sees of the lobby step. The rules stay on the Knower's phone.
  lobbyView(L, me) {
    const v = { knower: L.knower, ready: L.ready, hints: L.hints, rulesSet: !!L.rules, prefill: L.prefill }
    if (me && me === L.knower) v.rules = L.rules
    return v
  },

  // The Knower is on neither side, so never has to pick one.
  teamExempt: lobby => (lobby?.knower ? [lobby.knower] : []),

  startCheck(players, lobby) {
    if (!lobby?.knower || !players.some(p => p.id === lobby.knower)) return "One player has to be the Knower."
    for (const t of TEAMS) {
      if (!players.some(p => p.team === t && p.id !== lobby.knower)) return `${t === "boys" ? "Boys" : "Girls"} need 1 more to start.`
    }
    if (!lobby.ready) return "Waiting for the Knower to set up the rings."
    return null
  },

  onLobbyLeave(L, id) {
    if (L.knower === id) clearKnower(L)
  },

  setup({ players, lobby, rng }) {
    const g = {
      phase: "writing",
      knower: lobby.knower,
      rules: { ...lobby.rules },
      hints: { ...lobby.hints },
      teams: Object.fromEntries(players.filter(p => p.id !== lobby.knower).map(p => [p.id, p.team])),
      cards: [],
      nextId: 1,
      submitted: {},
      more: {},
      active: null,
      starting: null,
      round: 0,
      attempt: 1,
      decision: false,
      pending: null,
      sel: null,
      last: null,
      firstEmpty: null,
      owed: null,
      winners: null,
      over: false,
    }
    for (const c of lobby.prefill) newCard(g, c.text, { zone: c.zone, prefill: true })
    return g
  },

  phases: {
    writing: {
      waitingAmong: (g, ctx) => teamPlayers(g, ctx),
      waitingOn: (g, ctx) => teamPlayers(g, ctx).filter(id => !g.submitted[id]),
    },
    playing: {
      waitingList: false,   // everyone acts together; nobody is "done"
      waitingAmong: (g, ctx) => (g.pending ? [g.knower] : onTeam(g, ctx, g.active)),
      waitingOn: (g, ctx) => (g.pending ? [g.knower] : onTeam(g, ctx, g.active)),
      needs: (g, ctx) => (g.pending ? [g.knower] : []),
    },
    replenish: {
      waitingAmong: (g, ctx) => teamPlayers(g, ctx),
      waitingOn: (g, ctx) => teamPlayers(g, ctx).filter(id => !g.more[id]),
    },
  },

  actions: {
    // ── Lobby ──
    becomeKnower: {
      roomPhase: ["lobby"],
      run(L, ctx) {
        if (L.knower === ctx.player) return
        // Taking over wipes what the last Knower wrote: it was theirs.
        clearKnower(L)
        L.knower = ctx.player
      },
    },
    stepDown: {
      roomPhase: ["lobby"],
      run(L, ctx) {
        if (L.knower !== ctx.player) return
        clearKnower(L)
      },
    },
    setRings: {
      roomPhase: ["lobby"],
      run(L, ctx, { rules, hints }) {
        const ok = isKnower(L, ctx.player)
        if (ok !== true) throw ctx.error(ok)
        if (L.ready) throw ctx.error("Tap Ready again to change them.")
        const r = {}, h = {}
        for (const k of RINGS) {
          r[k] = clean(rules?.[k], MAX_RULE)
          h[k] = clean(hints?.[k], MAX_RULE)
          if (!r[k] || !h[k]) throw ctx.error("Write a rule and a hint for every ring.")
        }
        L.rules = r
        L.hints = h
      },
    },
    addPrefill: {
      roomPhase: ["lobby"],
      run(L, ctx, { zone, text }) {
        const ok = isKnower(L, ctx.player)
        if (ok !== true) throw ctx.error(ok)
        if (!L.rules) throw ctx.error("Write the rules first.")
        if (!PLACE_ZONES.includes(zone)) throw ctx.error("Pick a zone.")
        const t = clean(text)
        if (!t) throw ctx.error("Write a word first.")
        if (L.prefill.some(c => c.text.toLowerCase() === t.toLowerCase())) throw ctx.error(`"${t}" is already on the board.`)
        L.prefill.push({ id: `p${L.nextId++}`, text: t, zone })
      },
    },
    removePrefill: {
      roomPhase: ["lobby"],
      run(L, ctx, { id }) {
        const ok = isKnower(L, ctx.player)
        if (ok !== true) throw ctx.error(ok)
        L.prefill = L.prefill.filter(c => c.id !== id)
      },
    },
    setKnowerReady: {
      roomPhase: ["lobby"],
      run(L, ctx, { ready }) {
        const ok = isKnower(L, ctx.player)
        if (ok !== true) throw ctx.error(ok)
        if (ready && !L.rules) throw ctx.error("Write the rules first.")
        L.ready = !!ready
      },
    },

    // ── Writing ──
    submitWords: {
      phase: ["writing"],
      who: (g, id) => !!g.teams[id] || "The Knower doesn't write words.",
      run(g, ctx, { words }) {
        if (g.submitted[ctx.player]) throw ctx.error("Yours are already in.")
        for (const w of checkWords(g, ctx, words, WORDS_EACH)) newCard(g, w, { writer: ctx.player })
        g.submitted[ctx.player] = true
        maybeDeal(g, ctx)
      },
    },
    submitMore: {
      phase: ["replenish"],
      who: (g, id) => !!g.teams[id] || "The Knower doesn't write words.",
      run(g, ctx, { words }) {
        if (g.more[ctx.player]) throw ctx.error("Yours are already in.")
        for (const w of checkWords(g, ctx, words, MORE_WORDS)) newCard(g, w, { writer: ctx.player })
        g.more[ctx.player] = true
        maybeEndReplenish(g, ctx)
      },
    },

    // ── Playing ──
    // The team's shared pick, shown live on every phone. Either part can be
    // null (nothing picked yet).
    select: {
      phase: ["playing"],
      who: activeMember,
      run(g, ctx, { card = null, zone = null }) {
        if (g.pending || g.decision) return
        if (card !== null && !hand(g, g.active).some(c => c.id === card)) throw ctx.error("That word isn't in your hand.")
        if (zone !== null && !ZONES.includes(zone)) throw ctx.error("Pick one of the zones.")
        g.sel = { card, zone, by: ctx.player }
      },
    },
    guess: {
      phase: ["playing"],
      who: activeMember,
      run(g, ctx, { card, zone }) {
        if (g.pending) throw ctx.error("Waiting for the Knower.")
        if (g.decision) throw ctx.error("Decide whether to keep going first.")
        if (!hand(g, g.active).some(c => c.id === card)) throw ctx.error("Pick a word from your hand.")
        if (!ZONES.includes(zone)) throw ctx.error("Pick a zone.")
        g.pending = { card, zone, by: ctx.player }
        g.sel = null
      },
    },
    resolve: {
      phase: ["playing"],
      who: (g, id) => id === g.knower || "Only the Knower can do that.",
      run(g, ctx, { zone }) {
        if (!g.pending) throw ctx.error("There's nothing to place.")
        if (!PLACE_ZONES.includes(zone)) throw ctx.error("Pick a zone.")
        resolve(g, ctx, zone)
      },
    },
    keepGoing: {
      phase: ["playing"],
      who: activeMember,
      run(g, ctx, { go }) {
        if (!g.decision) return
        g.decision = false
        if (go) g.attempt++
        else advanceTurn(g, ctx)
      },
    },

    // ── The Knower's tools (Menu) ──
    setHandSize: {
      phase: ["playing"],
      whilePaused: true,
      who: (g, id) => id === g.knower || "Only the Knower can do that.",
      run(g, ctx, { team, size }) {
        if (!TEAMS.includes(team)) throw ctx.error("Unknown team.")
        if (!Number.isInteger(size) || size < 0 || size > 15) throw ctx.error("Pick a number from 0 to 15.")
        const now = hand(g, team)
        if (size > now.length) {
          if (draw(g, ctx, team, size - now.length) < size - now.length) throw ctx.error("There aren't enough words left in the pool.")
        } else {
          const keep = new Set([g.pending?.card, g.sel?.card].filter(Boolean))
          const back = shuffle(ctx.rng, now.filter(c => !keep.has(c.id))).slice(0, now.length - size)
          for (const c of back) c.owner = null
          if (g.sel && !hand(g, g.active).some(c => c.id === g.sel.card)) g.sel = { ...g.sel, card: null }
        }
      },
    },
    moveWord: {
      phase: ["playing"],
      whilePaused: true,
      who: (g, id) => id === g.knower || "Only the Knower can do that.",
      run(g, ctx, { card, zone }) {
        const c = g.cards.find(x => x.id === card && x.zone)
        if (!c) throw ctx.error("Pick a word on the board.")
        if (!PLACE_ZONES.includes(zone)) throw ctx.error("Pick a zone.")
        c.zone = zone
      },
    },
  },

  view(g, me) {
    const v = {
      phase: g.phase, knower: g.knower, hints: g.hints, teams: g.teams,
      // Placed words and both hands; the pool stays face down.
      cards: g.cards.filter(c => c.zone || c.owner).map(({ id, text, zone, owner }) => ({ id, text, zone, owner })),
      pool: pool(g).length,
      submitted: g.submitted, more: g.more,
      active: g.active, round: g.round, attempt: g.attempt, decision: g.decision,
      pending: g.pending, sel: g.sel, last: g.last, firstEmpty: g.firstEmpty, owed: g.owed,
      winners: g.winners, over: g.over,
    }
    if (g.over || me === g.knower) v.rules = g.rules
    if (me && g.teams[me]) v.mine = g.cards.filter(c => c.writer === me).map(c => c.text)
    return v
  },

  secrets(g) {
    return g.over ? [] : RINGS.map(k => ({ value: g.rules[k], visibleTo: [g.knower] }))
  },

  continueWithout(g, id, ctx) {
    if (id === g.knower) return false
    const team = g.teams[id]
    return ctx.players.some(p => !p.left && p.id !== id && g.teams[p.id] === team)
  },

  onLeave(g, id, ctx) {
    delete g.teams[id]
    delete g.submitted[id]
    delete g.more[id]
    maybeDeal(g, ctx)
    maybeEndReplenish(g, ctx)
  },

  endGame(g) {
    return { winners: g.winners ?? [] }
  },
}
