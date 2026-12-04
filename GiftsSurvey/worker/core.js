// The survey's rules. No Cloudflare APIs, so tests drive it directly.
//
// Phases:
//   picking  the host is choosing who's up; everyone else waits
//   voting   everyone but the active person marks gifts, then confirms
//   results  ranked gifts for the active person, until the host moves on
//   ended    the archive: anyone can re-open anyone's results
//
// Votes are kept here and never sent to phones. Phones only ever see who
// has finished and, once revealed, the totals.
import { PARTICIPANTS, GIFTS, HOST_NAME } from "../shared/content.js"

const GIFT_IDS = new Set(GIFTS.map(g => g.id))

export function newState(code) {
  return {
    code,
    phase: "picking",
    attending: [],      // names that have joined, in join order
    devices: {},        // device id -> the name that device last joined as
    round: null,        // { person, voters: [], done: [], votes: { voter: [giftId] } }
    turns: [],          // names that have had a turn, in first-turn order
    results: {},        // person -> { gifts: [{ id, count }], voterCount }, latest turn wins
    seq: 0,
  }
}

export class GameError extends Error {}

function fail(msg) {
  throw new GameError(msg)
}

function rank(votes) {
  const counts = {}
  for (const picks of Object.values(votes)) for (const id of picks) counts[id] = (counts[id] ?? 0) + 1
  // Highest first; ties keep the gift list's order.
  return GIFTS.filter(g => counts[g.id] > 0)
    .map(g => ({ id: g.id, count: counts[g.id] }))
    .sort((a, b) => b.count - a.count)
}

export function everyoneHasGone(s) {
  return PARTICIPANTS.every(n => s.turns.includes(n))
}

function reveal(s) {
  const r = s.round
  s.results[r.person] = { gifts: rank(r.votes), voterCount: r.done.length }
  if (!s.turns.includes(r.person)) s.turns.push(r.person)
  s.phase = "results"
}

// Drop `name` from the room: it no longer shows as joined. A vote already
// locked in still counts; an unfinished one stops holding up the round.
function release(s, name) {
  s.attending = s.attending.filter(n => n !== name)
  const r = s.round
  if (s.phase === "voting" && r.voters.includes(name) && !r.done.includes(name)) {
    r.voters = r.voters.filter(n => n !== name)
    if (r.voters.every(v => r.done.includes(v))) reveal(s)
  }
}

// Whether a phone other than `device` is joined as `name` right now.
// `online` is the set of device ids with an open socket; a device that
// joined once and closed its tab doesn't keep a name taken. Without it
// (tests), every known device counts.
function heldElsewhere(s, name, device, online) {
  return Object.entries(s.devices ?? {}).some(([d, n]) => d !== device && n === name && (!online || online.has(d)))
}

// Names another connected phone is joined as, so this one can't take them.
export function takenNames(s, device, online) {
  const names = new Set()
  for (const [d, n] of Object.entries(s.devices ?? {})) {
    if (d !== device && (!online || online.has(d)) && s.attending.includes(n)) names.add(n)
  }
  return [...names]
}

// A phone joining (or rejoining) as `name`. Someone arriving mid-round is
// added to that round's voters, so they get to weigh in too. `device` is the
// phone's own id: if it last joined under a different name, that name is
// released here, so a name change sticks even when the phone was offline
// as it happened (and its "leave" never arrived). A name another connected
// phone is joined as can't be taken.
export function join(s, name, device, online) {
  if (!PARTICIPANTS.includes(name)) fail("That name isn't on the list.")
  if (device && takenNames(s, device, online).includes(name)) {
    fail(`Someone else is already joined as ${name}. Pick your own name.`)
  }
  let changed = false
  if (!s.attending.includes(name)) {
    s.attending.push(name)
    changed = true
  }
  const r = s.round
  if (s.phase === "voting" && r.person !== name && !r.voters.includes(name)) {
    r.voters.push(name)
    changed = true
  }
  // After the new name is in, so releasing the old one can't end a round
  // the new name should still vote in.
  if (device) {
    s.devices ??= {}
    const prev = s.devices[device]
    if (prev !== name) {
      s.devices[device] = name
      changed = true
      if (prev && !heldElsewhere(s, prev, device, online)) release(s, prev)
    }
  }
  return changed
}

// Every action a phone can send. `name` is the name that phone joined as.
export function act(s, name, action, args = {}, online) {
  if (!name || !PARTICIPANTS.includes(name)) fail("Pick your name first.")
  const isHost = name === HOST_NAME
  const hostOnly = () => { if (!isHost) fail(`Only ${HOST_NAME} can do that.`) }

  switch (action) {
    case "pick": {
      hostOnly()
      if (s.phase !== "picking") fail("Someone is already up.")
      const person = args.person
      if (!PARTICIPANTS.includes(person)) fail("That name isn't on the list.")
      const voters = s.attending.filter(n => n !== person)
      s.round = { person, voters, done: [], votes: {} }
      s.phase = "voting"
      if (voters.length === 0) reveal(s)
      return
    }

    case "vote": {
      if (s.phase !== "voting") fail("Voting for this person has ended.")
      const r = s.round
      if (name === r.person) fail("You don't vote on yourself.")
      if (r.done.includes(name)) return   // a repeat tap or a resend: already counted
      if (!r.voters.includes(name)) r.voters.push(name)
      const gifts = Array.isArray(args.gifts) ? args.gifts : []
      r.votes[name] = [...new Set(gifts.filter(id => GIFT_IDS.has(id)))]
      r.done.push(name)
      if (r.voters.every(v => r.done.includes(v))) reveal(s)
      return
    }

    // Host escape hatches for a round that can't finish on its own (someone
    // left without voting) or was started by mistake.
    case "revealNow": {
      hostOnly()
      if (s.phase !== "voting") fail("There's no vote in progress.")
      reveal(s)
      return
    }

    case "cancelRound": {
      hostOnly()
      if (s.phase !== "voting") fail("There's no vote in progress.")
      s.round = null
      s.phase = "picking"
      return
    }

    case "next": {
      hostOnly()
      if (s.phase !== "results") fail("There are no results up.")
      s.round = null
      s.phase = everyoneHasGone(s) ? "ended" : "picking"
      return
    }

    case "finish": {
      hostOnly()
      if (s.phase !== "picking" && s.phase !== "results") fail("Finish the current vote first.")
      s.round = null
      s.phase = "ended"
      return
    }

    // This phone is switching to a different name: drop this one right away.
    // (If this never arrives, the phone's next join under the new name does
    // the same.)
    case "leave": {
      const device = args.device
      if (device && s.devices?.[device] === name) delete s.devices[device]
      if (!heldElsewhere(s, name, device, online)) release(s, name)
      return
    }

    // Wipe every turn, vote and result and go back to picking. Who has
    // joined is kept, so no one has to pick their name again.
    case "restart": {
      hostOnly()
      s.round = null
      s.turns = []
      s.results = {}
      s.phase = "picking"
      return
    }

    default:
      fail("Unknown action.")
  }
}

// What every phone sees. The same for everyone: nothing in here is private.
export function publicView(s) {
  const r = s.round
  const view = {
    code: s.code,
    seq: s.seq,
    phase: s.phase,
    attending: s.attending,
    turns: s.turns,
    everyoneHasGone: everyoneHasGone(s),
    round: r ? { person: r.person, voters: r.voters, done: r.done } : null,
    results: null,
    archive: null,
  }
  if (s.phase === "results") view.results = s.results[r.person]
  if (s.phase === "ended") view.archive = s.turns.map(person => ({ person, ...s.results[person] }))
  return view
}
