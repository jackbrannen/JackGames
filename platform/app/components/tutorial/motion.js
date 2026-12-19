// Timing helpers for the How to Play tutorials. A scene is drawn from `t`,
// the milliseconds since its step began, so every frame is a plain function
// of time: no CSS keyframes to keep in step with each other.

export const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x)
export const lerp = (a, b, p) => a + (b - a) * p
export const ease = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)
export const easeOut = p => 1 - Math.pow(1 - p, 3)
export const linear = p => p
// A little past the end and back, for things that drop or pop in.
export const easeBack = p => 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)

// How far through [start, start + dur] t is, eased.
export const prog = (t, start, dur, fn = ease) => fn(clamp01((t - start) / (dur || 1)))

// Mix two numbers or two {x, y, ...} objects.
export function mix(a, b, p) {
  if (typeof a === "number") return lerp(a, b, p)
  const o = { ...a, ...b }
  for (const k in a) if (typeof a[k] === "number" && typeof b[k] === "number") o[k] = lerp(a[k], b[k], p)
  return o
}

// Keyframes [[time, value], ...]: the value at t, eased between frames.
export function track(t, keys, fn = ease) {
  if (t <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i]
    if (t <= t1) {
      const [t0, v0] = keys[i - 1]
      return mix(v0, v1, fn(clamp01((t - t0) / (t1 - t0 || 1))))
    }
  }
  return keys[keys.length - 1][1]
}

// Letters typed so far.
export function typed(text, t, start, per = 105) {
  const n = Math.max(0, Math.min(text.length, Math.floor((t - start) / per)))
  return text.slice(0, n)
}
export const typedEnd = (text, start, per = 105) => start + text.length * per
export const caretOn = t => Math.floor(t / 530) % 2 === 0

// A hand's moves. `path` is keyframes of {x, y} (the fingertip); `taps`
// are moments of a quick press; `holds` are [down, up] for a drag; it fades
// in at `from` and out at `to`.
export function glove(t, { path, taps = [], holds = [], from = 0, to = Infinity }) {
  const pos = track(t, path)
  let press = 0
  for (const at of taps) {
    const d = t - at
    if (d > -110 && d < 170) press = Math.max(press, d < 0 ? 1 + d / 110 : 1 - d / 170)
  }
  for (const [down, up] of holds) {
    if (t >= down - 110 && t <= up + 110) press = Math.max(press, t < down ? 1 - (down - t) / 110 : t > up ? 1 - (t - up) / 110 : 1)
  }
  const shown = Math.min(prog(t, from, 220, linear), 1 - prog(t, to, 260, linear))
  return { ...pos, press, shown }
}

// Something a hand carries between `down` and `up`: at `home` before, held
// where the hand grabbed it, then a quick settle into `dest`.
export function carried(t, g, down, up, home, dest) {
  if (t < down) return { ...home, lifted: 0 }
  const at = time => { const p = track(time, g.path); return { x: p.x - g.grab.x, y: p.y - g.grab.y } }
  if (t <= up) return { ...at(t), lifted: prog(t, down, 160) }
  const p = prog(t, up, 220, easeOut)
  return { ...mix(at(up), dest, p), lifted: 1 - p }
}

// A hand's plan: drags { from, to, at, dur } and taps { tap: point, at }, in
// order, starting from `rest`. Finished, the hand fades out right where it
// is: going back would look like another move. `grab` is how far off a
// dragged thing's middle the fingertip holds it. Returns what glove() and
// carried() take, plus `done`, a beat after the hand is gone.
export function plan(rest, moves, grab = { x: 0, y: 0 }, approach = 450) {
  const path = [[0, rest]]
  const taps = []
  const holds = []
  let prev = rest
  for (const m of moves) {
    if (m.tap) {
      path.push([m.at - approach, prev], [m.at - 40, m.tap], [m.at + 180, m.tap])
      taps.push(m.at)
      prev = m.tap
    } else {
      const dur = m.dur ?? 650
      const from = { x: m.from.x + grab.x, y: m.from.y + grab.y }
      const to = { x: m.to.x + grab.x, y: m.to.y + grab.y }
      path.push([m.at - approach, prev], [m.at, from], [m.at + dur, to], [m.at + dur + 120, to])
      holds.push([m.at, m.at + dur])
      prev = to
    }
  }
  const end = path[path.length - 1][0]
  return { path, taps, holds, grab, to: end, done: end + 450 }
}

// Everyone taps the same button: each hand at its own spot on it and in its
// own time, as people do.
const CREW_TAPS = [{ x: -30, y: 5, after: 0 }, { x: 32, y: 6, after: 780 }, { x: 4, y: -5, after: 290 }]
export const everyoneTaps = (rests, button, start) =>
  rests.map((rest, i) => plan(rest, [{ tap: { x: button.x + CREW_TAPS[i].x, y: button.y + CREW_TAPS[i].y }, at: start + CREW_TAPS[i].after }], undefined, 520))
export const doneBy = (...plans) => Math.max(...plans.filter(Boolean).map(p => p.done))
export const dragTimes = m => [m.at, m.at + (m.dur ?? 650)]
