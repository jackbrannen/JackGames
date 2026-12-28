// Avalon: hidden roles, good against evil. Merlin and the Loyal Servants
// against the Assassin and the Minions of Mordred. A leader proposes a team
// for each of 5 quests; the room votes on it out loud and the leader enters
// the result. The quest team plays Success or Fail cards in secret (good
// players can only play Success). Three quests either way decides it, but
// if good gets there first the Assassin has one shot at naming Merlin.
//
// Ported from the live avalon SQL (start_avalon_game, submit_avalon_proposal,
// resolve_avalon_vote, submit_avalon_card, advance_avalon_quest,
// submit_avalon_assassination). Decisions applied (rebuild/AUDIT.md section
// 9): no continuing without anyone (item 19.2); the vote stays in person and
// the roles stay Merlin, Assassin, Loyal and Minion (Jack, 2026-10-25). Roles
// only reach the phones allowed to know them (AUDIT secret leaks), and only
// the leader and the Assassin can do their parts (AUDIT bug 2).

import { READY_SETTING } from "../../worker/room/lobbyRules.js"

export const GOOD = "#4A8FD4"
export const EVIL = "#AA2222"

// Good and evil counts by player count.
const SIDES = { 5: [3, 2], 6: [4, 2], 7: [4, 3], 8: [5, 3], 9: [6, 3], 10: [6, 4] }
export const QUEST_SIZES = {
  5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5], 9: [3, 4, 4, 5, 5], 10: [3, 4, 4, 5, 5],
}
const QUEST_ART = { success: 5, fail: 4 }
export const MAX_REJECTS = 5

export const ROLE_NAME = {
  merlin: "Merlin",
  loyal: "Loyal Servant of Arthur",
  assassin: "The Assassin",
  minion: "Minion of Mordred",
}
export const teamOfRole = r => (r === "assassin" || r === "minion" ? "evil" : "good")
// Two fails are needed on quest 4 with 7 or more players.
export const doubleFail = (n, quest) => quest === 4 && n >= 7

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Art drawn without repeats until a pool of `n` runs out, then a fresh pool.
function artDealer(rng, n) {
  let pool = []
  return () => {
    if (!pool.length) pool = shuffle(rng, Array.from({ length: n }, (_, i) => i + 1))
    return pool.pop()
  }
}

const n = g => g.seats.length
const sizeOf = g => QUEST_SIZES[n(g)][g.quest - 1]
export const leaderOf = g => g.seats[g.leader]
const evilIds = g => g.seats.filter(id => teamOfRole(g.roles[id]) === "evil")
const assassinOf = g => g.seats.find(id => g.roles[id] === "assassin")
const wins = (g, r) => g.results.filter(x => x === r).length

function nextLeader(g) {
  g.leader = (g.leader + 1) % n(g)
}

function finish(g, ctx, winner, how) {
  g.winner = winner
  g.how = how
  ctx.end()
}

export default {
  id: "avalon",
  name: "Avalon",
  title: ["Avalon"],
  tagline: "Find the traitors before they sabotage the quests",
  theme: {
    bg: "#0F1923", ink: "#E8DCC8",
    status: "#0A1520", statusInk: "#FFFFFF",
    dark: "#0A1520", onDark: "#FFFFFF", mid: "#1C2B3A", onMid: "#FFFFFF",
    wl: "#19303B", onWl: "#FFFFFF", panel: "#1C2B3A", onPanel: "#E8DCC8",
    input: "#1C2B3A", onInput: "#E8DCC8",
    accent: "#C8A84B", onAccent: "#000000", btn: "#C8A84B", btnText: "#000000",
    notifBg: "#070D13", onNotif: "#FFFFFF",
    nameInk: "#C8A84B", nameOnMid: "#C8A84B",
    cardBack: "#243040",
  },
  players: { min: 5, max: 10 },
  teams: "none",
  settings: { readyShare: { ...READY_SETTING, note: "At the role reveal, the game starts once this many have read their card." } },

  lobbyInfo(players) {
    const s = SIDES[players.length]
    return s ? `${s[0]} good · ${s[1]} evil` : "5 to 10 players"
  },

  setup({ players, rng }) {
    const count = players.length
    const [good, evil] = SIDES[count]
    const roles = shuffle(rng, ["assassin", ...Array(evil - 1).fill("minion"), "merlin", ...Array(good - 1).fill("loyal")])
    const seats = shuffle(rng, players.map(p => p.id))
    const loyalArt = artDealer(rng, 5)
    const minionArt = artDealer(rng, 5)
    const g = { phase: "reveal", seats, roles: {}, art: {}, leader: 0, quest: 1, rejects: 0, team: [], cards: {}, results: [], reveal: [], winner: null, how: null, target: null }
    players.forEach((p, i) => {
      const r = roles[i]
      g.roles[p.id] = r
      g.art[p.id] = r === "loyal" ? loyalArt() : r === "minion" ? minionArt() : null
    })
    return g
  },

  phases: {
    // Everyone looks at their card, then taps Ready (the "need to be ready" setting).
    reveal: {
      advance: "share",
      onAdvance(g) { g.phase = "propose" },
    },
    propose: {
      waitingOn: g => [leaderOf(g)],
      needs: g => [leaderOf(g)],
    },
    vote: {
      waitingOn: g => [leaderOf(g)],
      needs: g => [leaderOf(g)],
    },
    mission: {
      waitingAmong: g => g.team,
      waitingOn: g => g.team.filter(id => !g.cards[id]),
    },
    // The cards flip over; 50%+ tap Next quest.
    result: {
      advance: "majority",
      onAdvance(g, ctx) {
        if (wins(g, "success") >= 3) { g.phase = "servants"; return }
        if (wins(g, "fail") >= 3) { finish(g, ctx, "evil", "quests"); return }
        nextLeader(g)
        g.quest++
        g.rejects = 0
        g.team = []
        g.cards = {}
        g.reveal = []
        g.phase = "propose"
      },
    },
    // Good has 3 quests; the Assassin moves on to name Merlin.
    servants: {
      waitingOn: g => [assassinOf(g)],
      needs: g => [assassinOf(g)],
    },
    assassination: {
      waitingOn: g => [assassinOf(g)],
      needs: g => [assassinOf(g)],
    },
  },

  actions: {
    propose: {
      phase: ["propose"],
      who: (g, id) => leaderOf(g) === id || "Only the leader proposes the team.",
      run(g, ctx, { ids }) {
        const pick = [...new Set(Array.isArray(ids) ? ids : [])]
        if (pick.some(id => !g.seats.includes(id))) throw ctx.error("Pick from the players in the game.")
        if (pick.length !== sizeOf(g)) throw ctx.error(`Pick ${sizeOf(g)} players.`)
        g.team = pick
        g.phase = "vote"
      },
    },
    // The room votes out loud; the leader enters what it decided.
    recordVote: {
      phase: ["vote"],
      who: (g, id) => leaderOf(g) === id || "Only the leader enters the vote.",
      run(g, ctx, { approved }) {
        if (approved) {
          g.cards = {}
          g.phase = "mission"
          return
        }
        g.rejects++
        if (g.rejects >= MAX_REJECTS) { finish(g, ctx, "evil", "rejects"); return }
        nextLeader(g)
        g.team = []
        g.phase = "propose"
      },
    },
    playCard: {
      phase: ["mission"],
      who: (g, id) => g.team.includes(id) || "You're not on this quest.",
      run(g, ctx, { card }) {
        if (g.cards[ctx.player]) return
        if (card !== "success" && card !== "fail") throw ctx.error("Pick Success or Fail.")
        // A good player's card is always a success.
        g.cards[ctx.player] = teamOfRole(g.roles[ctx.player]) === "good" ? "success" : card
        if (g.team.some(id => !g.cards[id])) return
        const fails = g.team.filter(id => g.cards[id] === "fail").length
        const result = fails >= (doubleFail(n(g), g.quest) ? 2 : 1) ? "fail" : "success"
        g.results.push(result)
        // The cards come out in a random order, so nobody learns who played what.
        const art = { success: artDealer(ctx.rng, QUEST_ART.success), fail: artDealer(ctx.rng, QUEST_ART.fail) }
        g.reveal = shuffle(ctx.rng, g.team.map(id => g.cards[id])).map(type => ({ type, art: art[type]() }))
        g.phase = "result"
      },
    },
    proceed: {
      phase: ["servants"],
      who: (g, id) => assassinOf(g) === id || "Only the Assassin moves on.",
      run(g) { g.phase = "assassination" },
    },
    assassinate: {
      phase: ["assassination"],
      who: (g, id) => assassinOf(g) === id || "Only the Assassin picks the target.",
      run(g, ctx, { target }) {
        if (!g.seats.includes(target) || teamOfRole(g.roles[target]) !== "good") throw ctx.error("Pick one of the good players.")
        g.target = target
        if (g.roles[target] === "merlin") finish(g, ctx, "evil", "merlin")
        else finish(g, ctx, "good", "quests")
      },
    },
  },

  // Your own card, plus whoever your role lets you see: evil players see
  // each other, Merlin sees all of evil. Everyone sees everything at the end.
  view(g, me) {
    const myRole = me ? g.roles[me] : null
    let known = []
    if (g.winner) known = g.seats
    else if (myRole && (teamOfRole(myRole) === "evil" || myRole === "merlin")) known = evilIds(g).filter(id => id !== me)
    const card = id => ({ id, role: g.roles[id], art: g.art[id] })
    return {
      phase: g.phase, seats: g.seats, leader: leaderOf(g), quest: g.quest, rejects: g.rejects,
      sizes: QUEST_SIZES[n(g)], team: g.team, results: g.results, reveal: g.reveal,
      played: g.team.filter(id => !!g.cards[id]),
      myCard: myRole ? card(me) : null,
      myPlayed: me ? g.cards[me] ?? null : null,
      known: known.map(card),
      evilCount: evilIds(g).length,
      winner: g.winner, how: g.how, target: g.target,
    }
  },

  secrets(g) {
    // Each role as it appears in a card ({"id":"...","role":"merlin"}).
    return g.seats.map(id => {
      const r = g.roles[id]
      const evil = teamOfRole(r) === "evil"
      const merlin = g.seats.find(x => g.roles[x] === "merlin")
      const visibleTo = evil ? [...evilIds(g), merlin] : [id]
      return { value: `${id}","role":"${r}`, visibleTo }
    })
  },

  // Avalon can't go on without anyone: back to the lobby.
  continueWithout() {
    return false
  },

  endGame(g) {
    return { custom: true, winner: g.winner }
  },
}
