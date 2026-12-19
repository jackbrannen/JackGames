// Banana Wars' board: what's joined to what, who owns each tile, and which
// tiles can move. Pure functions over `tiles`, no room and no players' names.
//
// A tile on the board: { l, x, y, o, by, f, open, s, pt }
//   o     the team it's unfinished for, or null once it's in a finished word
//   by    who placed it (unset for a piece a team became responsible for)
//   f     the team responsible for the broken word it's left in
//   open  placed while its team held an island, so it isn't locked
//   s     worked out by derive(), the state phones draw:
//           "locked"  a word being built, joined to the center
//           "prot"    finished, but holding a locked tile to the center
//           "open"    being built, joined, but anyone can take it
//           "island"  not joined to the center
//           "frag"    left in a broken word
//           "free"    finished; anyone can use it
//   pt    for "prot", whose locked tile it holds
// The center is the cell 0,0: a tile is joined when a path of touching tiles
// leads there.

const key = (x, y) => `${x},${y}`
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]

export const onBoard = tiles => Object.entries(tiles).filter(([, t]) => t.x != null)

export function grid(tiles) {
  const at = new Map()
  for (const [id, t] of onBoard(tiles)) at.set(key(t.x, t.y), id)
  return at
}

export const neighbors = (at, t) => SIDES.map(([dx, dy]) => at.get(key(t.x + dx, t.y + dy))).filter(Boolean)

// Every tile joined to the ones given, through tiles `pass` allows.
export function flood(tiles, at, from, pass = () => true) {
  const seen = new Set(from)
  const todo = [...seen]
  while (todo.length) {
    for (const n of neighbors(at, tiles[todo.pop()])) {
      if (!seen.has(n) && pass(tiles[n], n)) { seen.add(n); todo.push(n) }
    }
  }
  return seen
}

export function joined(tiles, at = grid(tiles)) {
  const c = at.get("0,0")
  return c ? flood(tiles, at, [c]) : new Set()
}

// Every line of 2 or more touching tiles, across and down: [[id, ...], ...].
// `pass` limits it to some tiles (a finished word's own letters, say).
export function runs(tiles, at = grid(tiles), pass = () => true) {
  const out = []
  const has = (x, y) => { const id = at.get(key(x, y)); return id && pass(tiles[id], id) ? id : null }
  for (const [id, t] of onBoard(tiles)) {
    if (!pass(t, id)) continue
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (has(t.x - dx, t.y - dy)) continue
      const run = [id]
      for (let n = 1, next; (next = has(t.x + dx * n, t.y + dy * n)); n++) run.push(next)
      if (run.length > 1) out.push(run)
    }
  }
  return out
}

export const spell = (tiles, run) => run.map(id => tiles[id].l).join("")

// The finished tiles that hold a locked tile to the center: taking one away
// would cut that locked tile off. Found in one walk from the center (a tile
// is a cut point for a branch when nothing in the branch reaches around it).
// Returns Map id -> the team it's holding. A tile holding both teams' words
// shows the team whose word went down most recently.
function holders(tiles, at) {
  const out = new Map()
  const root = at.get("0,0")
  if (!root) return out
  const seen = new Map()
  let n = 0
  // Returns [how far back this branch reaches, the team with the newest
  // locked tile in it, when that tile went down].
  const walk = (id, from) => {
    const mine = n++
    seen.set(id, mine)
    let low = mine
    const t = tiles[id]
    let [team, when] = t.s === "locked" ? [t.o, t.at ?? 0] : [null, -1]
    let holding = null, holdingWhen = -1
    for (const next of neighbors(at, t)) {
      if (next === from) continue
      if (seen.has(next)) { low = Math.min(low, seen.get(next)); continue }
      const [reach, theirs, theirWhen] = walk(next, id)
      low = Math.min(low, reach)
      if (theirs && reach >= mine && theirWhen > holdingWhen) { holding = theirs; holdingWhen = theirWhen }
      if (theirs && theirWhen > when) { team = theirs; when = theirWhen }
    }
    if (holding) out.set(id, holding)
    return [low, team, when]
  }
  walk(root, null)
  // A letter with locked tiles on both sides of it in a line: the word is
  // being built through it.
  for (const [id, t] of onBoard(tiles)) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const a = tiles[at.get(key(t.x - dx, t.y - dy))]
      const b = tiles[at.get(key(t.x + dx, t.y + dy))]
      if (a?.s === "locked" && b?.s === "locked" && a.o === b.o) out.set(id, a.o)
    }
  }
  return out
}

// Works out every tile's state after a change. `cause` is the team that made
// it: pieces it cut off and words it broke are theirs. `before` is the tiles
// that were joined before it.
export function derive(tiles, { cause = null, before = null, isWord }) {
  const at = grid(tiles)
  const main = joined(tiles, at)
  const board = onBoard(tiles)

  // Cut off from the center: the team that did it is responsible.
  for (const [id, t] of board) {
    if (main.has(id) || !cause) continue
    if (!t.o || (before?.has(id) && t.o !== cause)) { t.o = cause; delete t.by; delete t.f }
  }

  const holding = new Set(board.filter(([id, t]) => t.o && !main.has(id)).map(([, t]) => t.o))
  for (const [id, t] of board) {
    if (!t.o || !holding.has(t.o)) delete t.open
    else if (main.has(id) && before && !before.has(id)) t.open = true
  }

  // Broken words: what's left of a finished word, when neither it nor the
  // line it's now part of is a word.
  const whole = new Map()
  for (const run of runs(tiles, at)) {
    const across = tiles[run[0]].y === tiles[run[1]].y
    for (const id of run) whole.set(`${across}${id}`, run)
  }
  const broken = new Set()
  for (const seg of runs(tiles, at, (t, id) => !t.o && main.has(id))) {
    if (isWord(spell(tiles, seg))) continue
    const across = tiles[seg[0]].y === tiles[seg[1]].y
    const line = whole.get(`${across}${seg[0]}`)
    if (line.length > seg.length && isWord(spell(tiles, line))) continue
    const owner = seg.map(id => tiles[id].f).find(Boolean) ?? cause
    for (const id of seg) { tiles[id].f ??= owner; broken.add(id) }
  }

  for (const [id, t] of board) {
    if (!broken.has(id)) delete t.f
    delete t.pt
    t.s = t.o ? (!main.has(id) ? "island" : t.open ? "open" : "locked") : t.f ? "frag" : "free"
  }
  for (const [id, team] of holders(tiles, at)) {
    const t = tiles[id]
    if (t.s === "locked") continue
    t.pt = team
    if (t.s === "free") t.s = "prot"
  }
}

// Unfinished for a team: its own tiles, and broken-word letters that aren't
// also in a word that still stands.
export function unfinished(tiles, team, isWord) {
  const board = onBoard(tiles)
  let n = board.filter(([, t]) => t.o === team).length
  const frags = board.filter(([, t]) => !t.o && t.f === team)
  if (frags.length) {
    const standing = new Set(runs(tiles, undefined, t => !t.o).filter(r => isWord(spell(tiles, r))).flat())
    n += frags.filter(([id]) => !standing.has(id)).length
  }
  return n
}

const HOLDING = "That tile is holding a word in place."

// Why this player can't move these tiles off their spots together, or null
// when they can. A move is refused only if it would cut a locked tile off
// from the center (or take a letter someone's word runs through).
export function liftProblem(tiles, ids, { team, me, gone = () => false }) {
  const moving = new Set(ids)
  const at = grid(tiles)
  for (const id of ids) {
    const t = tiles[id]
    if (t?.x == null) continue
    // Anyone on the team can move a teammate's letters, finished or not.
    if (t.s === "locked" && t.o !== team) return "That word is locked until they finish it."
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const [a, b] = [at.get(key(t.x - dx, t.y - dy)), at.get(key(t.x + dx, t.y + dy))]
      if (!a || !b || (moving.has(a) && moving.has(b)) || t.s === "locked") continue
      if (tiles[a].s === "locked" && tiles[b].s === "locked" && tiles[a].o === tiles[b].o) return HOLDING
    }
  }
  const before = joined(tiles, at)
  for (const id of ids) if (tiles[id]?.x != null) at.delete(key(tiles[id].x, tiles[id].y))
  const c = at.get("0,0")
  const after = c ? flood(tiles, at, [c]) : new Set()
  const cut = [...before].filter(id => !moving.has(id) && !after.has(id))
  // Moving your own team's unfinished letters may cut off the rest of your
  // unfinished word: it becomes your island. Finished tiles holding a word
  // never budge, and the other team's word can't be cut loose.
  const editing = ids.every(id => tiles[id]?.x == null || tiles[id].o === team)
  if (cut.some(id => tiles[id].s === "locked" && (!editing || tiles[id].o !== team))) return HOLDING
  if (!c && cut.length) return "The center tile stays put while anything is built off it."
  return null
}

// What a second tap on a tile selects: every tile of the same kind touching
// it, or, for finished tiles, the words it's in.
export function rangeOf(tiles, id, { team, me, gone = () => false }) {
  const t = tiles[id]
  const at = grid(tiles)
  if (!t.o) return [...new Set([id, ...runs(tiles, at, n => !n.o).filter(r => r.includes(id)).flat()])]
  const mine = n => n.o === t.o && n.s === t.s && (n.s !== "locked" || n.o === team)
  return [...flood(tiles, at, [id], mine)]
}
