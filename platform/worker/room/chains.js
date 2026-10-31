// Pass-the-chain rounds, shared by Exquisite Corpse and Telestrations.
// Everyone owns a chain. Each round everyone adds one entry to a different
// chain, and by the end everyone has touched every chain once: round r's
// seat s works on the chain of seat (s - offsets[r]), where offsets is 0
// then a shuffle of 1..n-1 (the live games' pass_offsets).
//
// Someone who leaves simply adds nothing from then on, so the chains they'd
// have reached are one entry short. Then each chain is revealed one entry
// at a time by its owner; anyone can drive it once the owner has stepped
// away or left (AUDIT decision 17.6).

function shuffle(rng, arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function newChains(rng, players) {
  const seats = shuffle(rng, players.map(p => p.id))
  const n = seats.length
  return {
    seats,
    offsets: [0, ...shuffle(rng, Array.from({ length: n - 1 }, (_, i) => i + 1))],
    chains: Object.fromEntries(seats.map(id => [id, []])),
    round: 0,
    done: [],              // who has added their entry this round
    order: [], ci: 0, step: -1,   // the reveal
  }
}

const isActive = (ctx, id) => ctx.players.some(p => p.id === id && !p.left)
export const rounds = c => c.seats.length

// The chain this player adds to this round, or null.
export function chainFor(c, id) {
  const s = c.seats.indexOf(id)
  if (s < 0) return null
  const n = c.seats.length
  return c.seats[(((s - c.offsets[c.round]) % n) + n) % n]
}

export const lastEntry = (c, owner) => c.chains[owner].at(-1) ?? null

export const adders = (c, ctx) => c.seats.filter(id => isActive(ctx, id))
export const pending = (c, ctx) => adders(c, ctx).filter(id => !c.done.includes(id))

export function add(c, id, entry) {
  c.chains[chainFor(c, id)].push({ ...entry, author: id, round: c.round })
  c.done.push(id)
}

// Moves to the next round. False once every round has been played.
export function nextRound(c) {
  if (c.round + 1 >= rounds(c)) return false
  c.round++
  c.done = []
  return true
}

export function startReveal(c, rng) {
  c.order = shuffle(rng, c.seats.filter(id => c.chains[id].length))
  c.ci = 0
  c.step = -1
  return c.order.length > 0
}

export const presenter = c => c.order[c.ci]
export const current = c => c.chains[presenter(c)]
export const allShown = c => c.step >= current(c).length - 1
export const lastChain = c => c.ci >= c.order.length - 1

export function canPresent(c, ctx, id) {
  const p = presenter(c)
  return id === p || !isActive(ctx, p) || ctx.isAway(p)
}

// Where the reveal is, for actions that must not repeat on a double tap.
export const revealAt = c => `${c.ci}:${c.step}`

// Reveal the next entry; once the chain is all out, move to the next one.
// False when there's no next chain.
export function advance(c) {
  if (!allShown(c)) { c.step++; return true }
  if (lastChain(c)) return false
  c.ci++
  c.step = -1
  return true
}
