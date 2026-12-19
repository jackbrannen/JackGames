// Where your tiles sit in your hand. Positions are yours alone (never sent):
// { id: { x, y } } in px from the tray's top left. Tiles go wherever you drop
// them, with a faint pull into line when they land near a neighbor: beside
// it, above it or below it.

export const FLUSH = 1    // the gap between two letters pulled together
const LOOSE = 6           // the gap between newly dealt letters
const PULL = 0.4          // how close (in tiles) a drop has to be to be pulled
const NEAR = 2.5

export const tileSize = width => Math.max(30, Math.min(46, Math.floor((width - 6 * LOOSE) / 7)))
export const perRow = (width, T) => Math.max(1, Math.floor((width + LOOSE) / (T + LOOSE)))
// Three rows, so there's room to arrange words; a big hand gets a fourth.
export const rowsFor = (n, width, T) => Math.max(3, Math.min(4, Math.ceil((n + 1) / perRow(width, T))))

const hit = (a, b, T) => Math.abs(a.x - b.x) < T && Math.abs(a.y - b.y) < T

function freeSpot(pos, skip, box) {
  const { width, height, T } = box
  for (let y = 0; y <= height - T + 0.5; y += T + LOOSE) {
    for (let x = 0; x <= width - T + 0.5; x += (T + LOOSE) / 4) {
      if (!Object.entries(pos).some(([id, p]) => id !== skip && hit(p, { x, y }, T))) return { x, y }
    }
  }
  return null
}

// Everything back in rows, keeping the reading order.
export function tidy(pos, box) {
  const { width, height, T } = box
  const ids = Object.keys(pos).sort((a, b) => Math.round((pos[a].y - pos[b].y) / T) || pos[a].x - pos[b].x)
  const cols = perRow(width, T)
  const rows = Math.ceil(ids.length / cols)
  const step = Math.min(T + LOOSE, rows > 1 ? (height - T) / (rows - 1) : T)
  return Object.fromEntries(ids.map((id, i) => [id, { x: (i % cols) * (T + LOOSE), y: Math.floor(i / cols) * step }]))
}

// Finds a new spot for any tile that ended up on top of another; `keep`
// tiles stay where they are.
function separate(pos, box, keep = []) {
  const out = Object.fromEntries(keep.map(id => [id, pos[id]]))
  for (const id of Object.keys(pos)) {
    if (out[id]) continue
    const clash = Object.values(out).some(p => hit(p, pos[id], box.T))
    const spot = clash ? freeSpot({ ...pos, ...out }, id, box) : pos[id]
    if (!spot) return tidy(pos, box)
    out[id] = spot
  }
  return out
}

// Keeps what's still in the hand and finds room for what's new.
export function reconcile(prev, ids, box) {
  const pos = {}
  for (const id of ids) {
    if (prev[id]) pos[id] = { x: Math.min(Math.max(0, prev[id].x), box.width - box.T), y: Math.min(Math.max(0, prev[id].y), box.height - box.T) }
  }
  const settled = separate(pos, box)
  let full = false
  for (const id of ids) {
    if (settled[id]) continue
    const spot = freeSpot(settled, id, box)
    if (!spot) full = true
    settled[id] = spot ?? { x: box.width, y: box.height }
  }
  return full ? tidy(settled, box) : settled
}

// Where dropped tiles would snap: the nearest spot right beside, above or
// below a tile already in the hand, if one is close. { other, id, dx, dy,
// side } where `side` is which side of `other` the tile `id` lands on.
const SIDES = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }
export const FACING = { left: "right", right: "left", top: "bottom", bottom: "top" }
// A letter joined side by side only takes letters beside it, and one joined
// in a column only takes letters above or below it.
function joinedWay(pos, id, T) {
  const a = pos[id]
  let across = false, down = false
  for (const [other, b] of Object.entries(pos)) {
    if (other === id) continue
    if (Math.abs(a.y - b.y) <= NEAR && Math.abs(Math.abs(a.x - b.x) - T - FLUSH) <= NEAR) across = true
    if (Math.abs(a.x - b.x) <= NEAR && Math.abs(Math.abs(a.y - b.y) - T - FLUSH) <= NEAR) down = true
  }
  return { across, down }
}

export function pullFor(pos, drops, box) {
  const { height, T } = box
  let pull = null
  // Letters moved together keep their own direction too.
  const held = Object.keys(drops).reduce((w, id) => { const j = joinedWay(drops, id, T); return { across: w.across || j.across, down: w.down || j.down } }, { across: false, down: false })
  for (const [other, p] of Object.entries(pos)) {
    if (drops[other]) continue
    const way = joinedWay(pos, other, T)
    for (const [side, [sx, sy]] of Object.entries(SIDES)) {
      if (sy ? way.across || held.across : way.down || held.down) continue
      const [tx, ty] = [p.x + sx * (T + FLUSH), p.y + sy * (T + FLUSH)]
      if (ty < -0.5 || ty > height - T + 0.5) continue
      for (const id of Object.keys(drops)) {
        const [dx, dy] = [tx - drops[id].x, ty - drops[id].y]
        // Beside wins over above or below when both are close: words run across.
        const d = Math.hypot(dx, dy) * (sy ? 1.5 : 1)
        if (d < T * PULL && (!pull || d < pull.d)) pull = { d, dx, dy, other, id, side }
      }
    }
  }
  return pull
}

// Groups of letters snapped together, as { id: [ids in its group] }.
function groupsOf(pos, T) {
  const out = {}
  for (const id of Object.keys(pos)) if (!out[id]) { const g = handRange(pos, id, T); for (const m of g) out[m] = g }
  return out
}

// Moves the letters in `rest` out of the way of the `moved` ones (which stay
// put). Changes `out`; false when the hand is too full to fit them.
function makeRoom(out, rest, moved, box) {
  const { width, height, T } = box
  const group = groupsOf(rest, T)
  const rank = Object.fromEntries(moved.map(id => [id, 0]))   // who pushed whom: lower stays
  const dirOf = {}
  const row = T + LOOSE
  for (let n = 0; n < 400; n++) {
    let clash = null
    const ids = Object.keys(out)
    for (const a of ids) {
      if (rank[a] == null) continue
      for (const b of ids) {
        if (a === b || (rank[b] != null && rank[b] <= rank[a]) || group[a]?.includes(b) || !hit(out[a], out[b], T)) continue
        clash = [a, b]
        break
      }
      if (clash) break
    }
    if (!clash) return true
    const [a, b] = clash
    let dir = dirOf[a] ?? (out[b].x >= out[a].x ? 1 : -1)
    // A drop into the middle of joined letters splits them there: only the
    // part on the far side moves. Otherwise the group moves as one.
    const side = id => (dir > 0 ? out[id].x >= out[a].x - 0.5 : out[id].x <= out[a].x + 0.5)
    let g = (group[b] ?? [b]).filter(side)
    if (!g.includes(b)) g = group[b] ?? [b]
    // Letters that were only in the way keep a loose gap, so they don't snap
    // onto what pushed them. A word you drop a letter into closes up around it.
    const split = () => g.length < (group[b] ?? [b]).length
    const shiftBy = d => { const gap = split() ? FLUSH : LOOSE; return d > 0 ? out[a].x + T + gap - out[b].x : out[a].x - T - gap - out[b].x }
    let dx = shiftBy(dir)
    if (Math.min(...g.map(id => out[id].x)) + dx < -0.5) { dir = 1; g = group[b] ?? [b]; dx = shiftBy(1) }
    const xs = g.map(id => out[id].x)
    let dy = 0
    if (Math.max(...xs) + dx > width - T + 0.5) {
      // Off the end of the row: to the start of the next one.
      dx = -Math.min(...xs)
      dy = row
      dir = 1
    }
    if (Math.max(...g.map(id => out[id].y)) + dy > height - T + 0.5) return false
    for (const id of g) { out[id] = { x: out[id].x + dx, y: out[id].y + dy }; rank[id] = rank[a] + 1; dirOf[id] = dir }
  }
  return false
}

// Drops tiles into the hand: `drops` is { id: { x, y } }, moved together.
// `onPull(ids)` hears which tiles snapped together (the neighbor first).
export function dropInHand(pos, drops, box, onPull) {
  const { width, height, T } = box
  const moved = Object.keys(drops)
  const rest = Object.fromEntries(Object.entries(pos).filter(([id]) => !drops[id]))
  const shift = (dx, dy) => { for (const id of moved) drops[id] = { x: drops[id].x + dx, y: drops[id].y + dy } }
  drops = { ...drops }
  const pull = pullFor(rest, drops, box)
  if (pull) shift(pull.dx, pull.dy)
  const xs = moved.map(id => drops[id].x), ys = moved.map(id => drops[id].y)
  shift(Math.max(0, -Math.min(...xs)) || Math.min(0, width - T - Math.max(...xs)), Math.max(0, -Math.min(...ys)) || Math.min(0, height - T - Math.max(...ys)))

  // Letters it lands on slide aside, pushing along whatever they bump into.
  // Letters snapped together always move as one. Whatever is pushed past the
  // end of its row goes to the start of the next row and makes room there.
  const out = { ...rest, ...drops }
  const crowded = !makeRoom(out, rest, moved, box)
  const result = crowded ? tidy(out, box) : separate(out, box, moved)
  if (pull && onPull && !crowded) onPull([pull.other, ...moved])
  return result
}

// The letters pulled together with this one, across and down.
export function handRange(pos, id, T) {
  const seen = new Set([id])
  const todo = [id]
  while (todo.length) {
    const a = pos[todo.pop()]
    for (const [other, b] of Object.entries(pos)) {
      const across = Math.abs(a.y - b.y) <= NEAR && Math.abs(Math.abs(a.x - b.x) - T - FLUSH) <= NEAR
      const down = Math.abs(a.x - b.x) <= NEAR && Math.abs(Math.abs(a.y - b.y) - T - FLUSH) <= NEAR
      if (seen.has(other) || !(across || down)) continue
      seen.add(other)
      todo.push(other)
    }
  }
  return [...seen].sort((a, b) => pos[a].y - pos[b].y || pos[a].x - pos[b].x)
}
