// Where your tiles sit in your hand. Positions are yours alone (never sent):
// { id: { x, y } } in px from the tray's top left. Tiles go wherever you drop
// them, with a faint pull into line when they land near a neighbor.

export const FLUSH = 1    // the gap between two letters pulled together
const LOOSE = 6           // the gap between newly dealt letters
const PULL = 0.4          // how close (in tiles) a drop has to be to be pulled
const NEAR = 2.5

export const tileSize = width => Math.max(30, Math.min(46, Math.floor((width - 6 * LOOSE) / 7)))
export const perRow = (width, T) => Math.max(1, Math.floor((width + LOOSE) / (T + LOOSE)))
// Always a spare row to arrange words in; a big hand gets more.
export const rowsFor = (n, width, T) => Math.max(2, Math.min(4, Math.ceil((n + 1) / perRow(width, T))))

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

// Drops tiles into the hand: `drops` is { id: { x, y } }, moved together.
export function dropInHand(pos, drops, box) {
  const { width, height, T } = box
  const moved = Object.keys(drops)
  const rest = Object.fromEntries(Object.entries(pos).filter(([id]) => !drops[id]))
  const shift = (dx, dy) => { for (const id of moved) drops[id] = { x: drops[id].x + dx, y: drops[id].y + dy } }
  drops = { ...drops }
  // The nearest spot right beside a neighbor, if one is close.
  let pull = null
  for (const p of Object.values(rest)) {
    for (const side of [-1, 1]) {
      for (const id of moved) {
        const [dx, dy] = [p.x + side * (T + FLUSH) - drops[id].x, p.y - drops[id].y]
        const d = Math.hypot(dx, dy)
        if (d < T * PULL && (!pull || d < pull.d)) pull = { d, dx, dy }
      }
    }
  }
  if (pull) shift(pull.dx, pull.dy)
  const xs = moved.map(id => drops[id].x), ys = moved.map(id => drops[id].y)
  shift(Math.max(0, -Math.min(...xs)) || Math.min(0, width - T - Math.max(...xs)), Math.max(0, -Math.min(...ys)) || Math.min(0, height - T - Math.max(...ys)))

  // Tiles it lands on slide aside, and push along whatever they bump into.
  const out = { ...rest, ...drops }
  const todo = moved.map(id => [id, 0])
  let crowded = false
  for (let n = 0; todo.length && n < 200; n++) {
    const [id, way] = todo.shift()
    for (const other of Object.keys(rest)) {
      if (other === id || !hit(out[id], out[other], T)) continue
      const dir = way || (out[other].x >= out[id].x ? 1 : -1)
      const x = out[id].x + dir * (T + FLUSH)
      if (x < -0.5 || x > width - T + 0.5) {
        const spot = freeSpot(out, other, box)
        if (spot) out[other] = spot
        else crowded = true
      } else {
        out[other] = { x, y: out[other].y }
        todo.push([other, dir])
      }
    }
  }
  return crowded ? tidy(out, box) : separate(out, box, moved)
}

// The letters pulled into line with this one.
export function handRange(pos, id, T) {
  const seen = new Set([id])
  const todo = [id]
  while (todo.length) {
    const a = pos[todo.pop()]
    for (const [other, b] of Object.entries(pos)) {
      if (seen.has(other) || Math.abs(a.y - b.y) > NEAR || Math.abs(Math.abs(a.x - b.x) - T - FLUSH) > NEAR) continue
      seen.add(other)
      todo.push(other)
    }
  }
  return [...seen].sort((a, b) => pos[a].x - pos[b].x)
}
