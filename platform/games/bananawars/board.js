// Banana Wars' board: what's joined to what, who owns each tile, and which
// tiles can move. Pure functions over `tiles`, no room and no players' names.
//
// A tile on the board: { l, x, y, start, o, by, own, f, open, s, pt }
//   start one of the two words the game starts with: never moves
//   o     the team it's unfinished for, or null once it's in a finished word
//   by    who placed it (unset for a piece a team became responsible for)
//   own   Peaceful Mode only: the team that finished it, which keeps it
//   f     the team responsible for the broken word it's left in
//   open  placed while its team held an island, so it isn't locked
//   s     worked out by derive(), the state phones draw:
//           "start"   part of a starting word
//           "locked"  a word being built, joined to the center
//           "prot"    finished, but holding a locked tile to the center
//           "open"    being built, joined, but anyone can take it
//           "island"  not joined to the center
//           "frag"    left in a broken word
//           "free"    finished; anyone can use it
//   pt    for "prot", whose locked tile it holds
// The center is the cell 0,0, where the starting words cross: a tile is joined
// when a path of touching tiles leads there.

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

// The finished tiles that hold each unfinished word to the center: every one
// on the word's shortest route there (one clear branch, even where a longer
// way round exists). A tile on two words' routes shows the team whose word
// went down most recently. Returns Map id -> the team it's holding.
function holders(tiles, at) {
  const out = new Map()
  const root = at.get("0,0")
  if (!root) return out
  // One walk out from the center: how far each tile is, and the step back.
  const dist = new Map([[root, 0]]), back = new Map()
  for (const queue = [root]; queue.length;) {
    const id = queue.shift()
    for (const next of neighbors(at, tiles[id])) {
      if (dist.has(next)) continue
      dist.set(next, dist.get(id) + 1)
      back.set(next, id)
      queue.push(next)
    }
  }
  // Each word (a team's locked tiles joined together) is held by the route
  // from its nearest tile.
  const seen = new Set(), claimed = new Map()
  for (const [id, t] of onBoard(tiles)) {
    if (t.s !== "locked" || seen.has(id) || !dist.has(id)) continue
    const word = [id], when = []
    seen.add(id)
    for (let i = 0; i < word.length; i++) {
      when.push(tiles[word[i]].at ?? 0)
      for (const n of neighbors(at, tiles[word[i]])) {
        if (!seen.has(n) && tiles[n].s === "locked" && tiles[n].o === t.o) { seen.add(n); word.push(n) }
      }
    }
    const near = word.filter(w => dist.has(w)).sort((a, b) => dist.get(a) - dist.get(b))[0]
    const newest = Math.max(...when)
    for (let step = back.get(near); step != null; step = back.get(step)) {
      if (tiles[step].s === "locked") continue
      if ((claimed.get(step) ?? -1) < newest) { claimed.set(step, newest); out.set(step, t.o) }
    }
  }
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
// that were joined before it. In a `peaceful` game a team's tiles are always
// its own, so nothing is ever left open for the other team.
export function derive(tiles, { cause = null, before = null, isWord, peaceful = false }) {
  const at = grid(tiles)
  const main = joined(tiles, at)
  const board = onBoard(tiles)

  // Cut off from the center: the team that did it is responsible.
  for (const [id, t] of board) {
    if (main.has(id) || !cause) continue
    if (!t.o || (before?.has(id) && t.o !== cause)) { t.o = cause; delete t.by; delete t.f; delete t.own }
  }

  const holding = new Set(board.filter(([id, t]) => t.o && !main.has(id)).map(([, t]) => t.o))
  for (const [id, t] of board) {
    if (peaceful || !t.o || !holding.has(t.o)) delete t.open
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
  const finishedRuns = runs(tiles, at, (t, id) => !t.o && main.has(id))
  // A letter that's still part of a finished word the other way isn't loose.
  const standing = new Set(finishedRuns.filter(r => isWord(spell(tiles, r))).flat())
  for (const seg of finishedRuns) {
    if (isWord(spell(tiles, seg))) continue
    const across = tiles[seg[0]].y === tiles[seg[1]].y
    const line = whole.get(`${across}${seg[0]}`)
    if (line.length > seg.length && isWord(spell(tiles, line))) continue
    const loose = seg.filter(id => !standing.has(id) && !tiles[id].start)
    const owner = seg.map(id => tiles[id].f).find(Boolean) ?? cause
    for (const id of loose) { tiles[id].f ??= owner; broken.add(id) }
  }

  for (const [id, t] of board) {
    if (!broken.has(id)) delete t.f
    delete t.pt
    t.s = t.start ? "start" : t.o ? (!main.has(id) ? "island" : t.open ? "open" : "locked") : t.f ? "frag" : "free"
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
export const holderOf = t => t.o ?? t.own ?? t.f   // whose tile it is, in Peaceful Mode

// Why this player can't move these tiles off their spots together, or null
// when they can. A move is refused only if it would cut a locked tile off
// from the center (or take a letter someone's word runs through).
export function liftProblem(tiles, ids, { team, peaceful = false }) {
  const moving = new Set(ids)
  const at = grid(tiles)
  for (const id of ids) {
    const t = tiles[id]
    if (t?.x == null) continue
    if (t.start) return "The starting words stay put."
    if (peaceful && holderOf(t) && holderOf(t) !== team) return "That's the other team's word."
    // Anyone on the team can move a teammate's letters, finished or not.
    if (t.s === "locked" && t.o !== team) return "That word is locked until they finish it."
    // A finished tile on a word's way back to the center stays put.
    if (t.pt && !t.o) return HOLDING
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const [a, b] = [at.get(key(t.x - dx, t.y - dy)), at.get(key(t.x + dx, t.y + dy))]
      if (!a || !b || (moving.has(a) && moving.has(b)) || t.o === team) continue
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
  if (!c && cut.length) return HOLDING
  return null
}

// What a second tap on a tile selects: every tile of the same kind touching
// it, or, for finished tiles, the words it's in (never the starting words'
// own letters, which don't move).
export function rangeOf(tiles, id, { team }) {
  const t = tiles[id]
  const at = grid(tiles)
  if (!t.o) return [...new Set([id, ...runs(tiles, at, n => !n.o).filter(r => r.includes(id)).flat().filter(n => !tiles[n].start)])]
  const mine = n => n.o === t.o && n.s === t.s && (n.s !== "locked" || n.o === team)
  return [...flood(tiles, at, [id], mine)]
}

// Tiles in one straight, unbroken line: { ids in reading order, across }, or
// null. These can be turned between across and down.
export function stripOf(tiles, ids) {
  if (ids.length < 2 || ids.some(id => tiles[id]?.x == null)) return null
  const across = ids.every(id => tiles[id].y === tiles[ids[0]].y)
  if (!across && !ids.every(id => tiles[id].x === tiles[ids[0]].x)) return null
  const along = id => (across ? tiles[id].x : tiles[id].y)
  const sorted = [...ids].sort((a, b) => along(a) - along(b))
  return along(sorted.at(-1)) - along(sorted[0]) === ids.length - 1 ? { ids: sorted, across } : null
}

// Where a strip's letters go when it turns around its letter number `pivot`:
// a quarter turn right for one lying across, a quarter turn back for one
// going down, so it always reads the right way. [[id, x, y], ...]
export function turned(tiles, { ids, across }, pivot) {
  const p = tiles[ids[pivot]]
  return ids.map((id, i) => (across ? [id, p.x, p.y + i - pivot] : [id, p.x + i - pivot, p.y]))
}
