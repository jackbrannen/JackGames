// Builds a tutorial from short screen descriptions, so every game's fades,
// faces and hands work the same way.
//
//   film(theme, cast, [{ text, ms, faces, hands, draw(t, h) }, ...])
//
//   cast   the three or four players bottom left: [{ player, label }]. You are "you".
//   faces  who's in this moment: { you: "happy", 0: "think" }; a face can be
//          a function of t.
//   hands  what tap(), moves() and everyone() return; h[i] is hand i now.
//   draw   the pieces on screen by name: { question: <…/>, list: <…/> }. A
//          name on this screen and the one before stays up without a flicker;
//          a new one fades in and a dropped one fades out. So a name that
//          carries over must start exactly how the last screen left it.
//   ms     how long it runs; left out, it ends when the hands are done.
import { createContext, useContext } from "react"
import { AREA, ALONE, CREW, MATES, APART_SPOT, Bubble, Clip, Caret, Drain, Face, Hand, MockButton, PLAYER, restOf } from "./pieces.jsx"
import { carried, clamp01, doneBy, easeBack, everyoneTaps, glove, linear, plan, prog, typed, typedEnd } from "./motion.js"
import { ThumbsUpIcon } from "../Selections.jsx"
import { TEAM } from "../styles.js"

export const L = AREA.x
export const W = AREA.w
export const FOOT_Y = 312
export const TYPE = 60
export const FOOT = { x: AREA.cx + 40, y: FOOT_Y + 5 }

// Four names at most; the fourth (Avalon's fifth player) is green. In team
// games, 0 to 2 are the other side, US are your teammates and APART is
// someone on neither side.
export const US = [5, 6, 7]
export const APART = 8
const PLAYERS = [PLAYER.coral, PLAYER.blue, PLAYER.violet, PLAYER.green, , PLAYER.green, PLAYER.pink, PLAYER.teal, PLAYER.teal]
export const cast = (...names) => names.map((label, i) => ({ player: PLAYERS[i], label }))
const colorOf = who => (who === "you" ? PLAYER.you : PLAYERS[who]).hand
// For team games: squad({ us: ["Sam"], them: ["Alex", "Jo"], apart: "Mia" }).
// `us` are with you, on your side of the screen, and `them` are across from
// you. Everyone it names is in the tutorial, so the sides on screen 1 have to
// match, and nobody disappears later except when a screen is private. Call the sides Boys and Girls, as the games do, never "your side" and "their side".
export const OURS = TEAM.boys
export const THEIRS = TEAM.girls
const tagged = (label, bg) => <span style={{ background: bg, color: "#FFFFFF", padding: "1px 5px" }}>{label}</span>
export const squad = ({ us, them, apart }, [a, b] = [OURS, THEIRS]) => {
  const people = { you: tagged("You", a), sides: { you: a } }
  them.forEach((n, i) => { people[i] = { player: PLAYERS[i], label: tagged(n, b) }; people.sides[i] = b })
  us.forEach((n, i) => { people[US[i]] = { player: PLAYERS[US[i]], label: tagged(n, a) }; people.sides[US[i]] = a })
  if (apart) people[APART] = { player: PLAYERS[APART], label: tagged(apart, "#1D1D1D") }
  return people
}
// Each player's side color, for their speech bubbles. None without teams.
const Sided = createContext(null)
const SPOTS = [...CREW, { x: 150, y: 369 }, , ...MATES, APART_SPOT]
const spotOf = who => (who === "you" ? ALONE : SPOTS[who])

// ─── Hands ────────────────────────────────────────────────────────────────

const firstMove = list => Math.min(...list.map(m => m.at))
export const moves = (who, list, grab) => ({ who, p: plan(restOf(spotOf(who)), list, grab), from: firstMove(list) - 620 })
export const tap = (who, spot, at) => moves(who, [{ tap: spot, at }])
// Everyone taps the same button, each at their own spot and time.
export const everyone = (whos, button, at) => {
  const plans = []
  for (let i = 0; i < whos.length; i += 3) plans.push(...everyoneTaps(whos.slice(i, i + 3).map(w => restOf(spotOf(w))), i ? { x: button.x + 62, y: button.y + 3 } : button, at + i * 150))
  return plans.map((p, i) => ({ who: whos[i], p, from: p.taps[0] - 620 }))
}
export const pressOf = h => Math.max(0, ...h.map(x => x.press))

// Where drag number `k` of a hand has its thing now: at `home` before, `dest`
// after, both middles.
export const dragged = (t, hand, k, home, dest) => carried(t, hand.p, ...hand.p.holds[k], home, dest)

// ─── The film ─────────────────────────────────────────────────────────────

// How far apart two #RRGGBB colors are: their biggest gap in red, green or blue.
export const apart = (a, b) => Math.max(...[1, 3, 5].map(i => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16))))

export function film(theme, players, defs, extra = {}) {
  const steps = defs.map(d => ({ hands: [], faces: {}, ...d, ms: d.ms ?? doneBy(...(d.hands ?? []).map(h => h.p)) + 300 }))
  const handsAt = (d, t) => d.hands.map(h => glove(t, { ...h.p, from: h.from }))
  const faceOf = (f, t) => (typeof f === "function" ? f(t) : f)
  // Next has to light up when a screen ends, so a game whose buttons are
  // already about its dark color lights it white.
  const lit = apart(theme.btn, theme.dark) < 60 ? { btn: "#FFFFFF", btnInk: "#111111" } : { btn: theme.btn, btnInk: theme.btnText }
  return {
    bg: theme.bg, ink: theme.ink, dark: theme.dark, ...lit, ...extra,
    steps: steps.map((d, k) => ({
      text: d.text, ms: d.ms,
      scene: now_ => {
        const t = Math.min(now_, d.ms)   // it stops dead on its last frame, where the next screen picks up
        const h = handsAt(d, t)
        const now = d.draw(t, h)
        const prev = steps[k - 1]
        const old = prev && t < 700 ? prev.draw(prev.ms, handsAt(prev, prev.ms)) : {}
        const out = 1 - prog(t, 80, 230)
        const inn = prev ? prog(t, 320, 280) : 1
        const names = [...new Set([...Object.keys(old), ...Object.keys(now)])]
        return (
          <Sided.Provider value={players.sides}>
            {names.map(n => {
              const p = !(n in now) ? out : n in old || t >= 700 ? 1 : inn
              return p > 0 && <div key={n} style={{ position: "absolute", inset: 0, opacity: p }}>{n in now ? now[n] : old[n]}</div>
            })}
            {["you", ...Object.keys(players).filter(k => k !== "you" && k !== "sides").map(Number)].map(who => {
              const was = prev && who in prev.faces
              if (!(who in d.faces) && !was) return null
              const here = who in d.faces
              const p = here ? (was || !prev ? 1 : prog(t, 250, 250)) : out
              const c = who === "you" ? { player: PLAYER.you, label: players.you ?? "You" } : players[who]
              return <Face key={who} {...spotOf(who)} {...c} shown={p} face={here ? faceOf(d.faces[who], t) : faceOf(prev.faces[who], prev.ms)} />
            })}
            {h.map((g, i) => <Hand key={i} player={d.hands[i].who === "you" ? PLAYER.you : players[d.hands[i].who].player} {...g} />)}
          </Sided.Provider>
        )
      },
    })),
  }
}

// ─── Pieces ───────────────────────────────────────────────────────────────
// All of them take their text color from the page unless given an `ink`.

export const Dim = ({ children }) => <span style={{ opacity: 0.75, fontWeight: 600 }}>{children}</span>
export const Strong = ({ children, color }) => <span style={{ fontWeight: 900, color }}>{children}</span>
export const Put = ({ y, x = L, w = W, shown = 1, z = 7, style, children }) => shown > 0 && (
  <div style={{ position: "absolute", left: x, top: y, width: w, boxSizing: "border-box", opacity: clamp01(shown), zIndex: z, ...style }}>{children}</div>
)
export const Layer = ({ shown = 1, children }) => shown > 0 && <div style={{ position: "absolute", inset: 0, opacity: clamp01(shown) }}>{children}</div>
export const Title = ({ y = 18, w = W, shown, children }) => <Put y={y} w={w} shown={shown} style={{ fontSize: 21, fontWeight: 900, lineHeight: 1.2, letterSpacing: "-0.4px" }}>{children}</Put>
export const Small = ({ y, x, w, shown, size = 13, children }) => <Put y={y} x={x} w={w} shown={shown} style={{ fontSize: size, lineHeight: 1.4 }}>{children}</Put>
// A filled box with one line in it. `pop` (0 to 1) drops it in.
export const Bar = ({ y, x, w, h = 40, bg, ink, size = 15, weight = 800, shown = 1, pop = 1, center, gap = 10, pad = 13, z, style, children }) => (
  <Put y={y + 10 * (1 - pop)} x={x} w={w} z={z} shown={shown * clamp01(pop)} style={{ height: h, background: bg, color: ink, display: "flex", alignItems: "center", justifyContent: center ? "center" : undefined, gap, padding: `0 ${pad}px`, fontSize: size, fontWeight: weight, whiteSpace: "nowrap", ...style }}>{children}</Put>
)
export const Btn = ({ theme, label, on = 1, shown = 1, pressed = 0, bg, ink, x = AREA.cx, w = W, y = FOOT_Y, h = 38 }) => (
  <MockButton x={x} y={y} w={w} h={h} bg={bg ?? theme.btn} ink={ink ?? theme.btnText} label={label} size={15} shown={shown * (on ? 1 : 0.4)} pressed={pressed} />
)
export const Input = ({ theme, y, x, w, h = 46, t, text, hint, live, shown, size = 16 }) => (
  <Bar y={y} x={x} w={w} h={h} bg={theme.input} ink={theme.onInput} size={size} weight={700} gap={0} shown={shown}>
    {text || <span style={{ opacity: 0.65 }}>{hint}</span>}{live && <Caret t={t} color={theme.onInput} h={17} />}
  </Bar>
)
// Everyone writing at once, each in the same field: { text, start }. All the
// same look, readable and without names, or yours seems to be the odd one out.
export const Fields = ({ theme, t, y, gap, h = 46, size = 15, hint, list, end }) => list.map((f, i) => (
  <Input key={i} theme={theme} y={y + i * gap} h={h} t={t} size={size} hint={hint} text={typed(f.text, t, f.start, TYPE)} live={t >= f.start && t < end} />
))
export const fieldsEnd = list => Math.max(...list.map(f => typedEnd(f.text, f.start, TYPE)))
// Who picked a row: a check in each player's color, at the row's right end.
export const Checks = ({ t = 99999, y, h, right = L + W, votes = [] }) => votes.map(([who, at], i) => (
  <Layer key={who} shown={prog(t, at, 140)}>
    <Bar x={right - 30 - i * 25} y={y + h / 2 - 10.5} w={21} h={21} pad={0} center size={13} weight={900} z={9} bg={colorOf(who)} ink="#1A1A1A" style={{ borderRadius: "50%", transform: `scale(${0.6 + 0.4 * prog(t, at, 260, easeBack)})` }}>✓</Bar>
  </Layer>
))
export const pops = (t, start, i = 0, every = 160) => prog(t, start + i * every, 320)
export const bounce = (t, start) => prog(t, start, 350, easeBack)

// Someone talking. Those along the top talk from under their face, the others
// from over theirs. `y` moves a bubble clear of another one; `lines` with a
// `w` makes room for a long one. In team games a bubble is its side's color.
export function Say({ who, says, t, start, end = Infinity, y, lines = 1, w = says.length * 7.4 + 28, x }) {
  const side = useContext(Sided)?.[who]
  const s = spotOf(who)
  const top = s.y < 200, right = s.x > 200
  const more = (lines - 1) * 18
  const b = {
    says, w, h: lines > 1 ? 36 + more : undefined, tail: who === "you" ? 326 : s.x, end: top ? 72 : s.y - 28,
    y: y ?? (top ? 82 : s.y - 76 - more), x: x ?? (right ? Math.min(344, s.x + 32) - w : Math.max(6, s.x - 24)),
  }
  return <Bubble b={b} t={t} {...(side && { bg: side, ink: "#FFFFFF" })} start={start} gone={prog(t, end, 220)} />
}

// A countdown bar, as under the status bar.
export const Clock = ({ y = 18, left, bg, color, w = W }) => (
  <Put y={y} w={w} style={{ height: 8, background: bg }}><Drain left={left} color={color} /></Put>
)
// Boys and Girls scores, as in the status bar.
export const Teams = ({ y = 18, x = L, boys, girls, shown, names = ["Boys", "Girls"], colors = [TEAM.boys, TEAM.girls] }) => (
  <Put y={y} x={x} shown={shown} style={{ display: "flex", gap: 6 }}>
    {[[names[0], boys, colors[0]], [names[1], girls, colors[1]]].map(([n, v, c]) => <span key={n} style={{ background: c, color: "#FFFFFF", padding: "4px 9px", fontSize: 13, fontWeight: 900, lineHeight: 1.2 }}>{n}{v != null && ` ${v}`}</span>)}
  </Put>
)
// The two sides: a panel each, with its name as a heading over the people on
// it, so the heading can't be mistaken for one more player. `members` has to be
// exactly the people outside the screen.
export const Sides = ({ t, y = 72, names = ["Boys", "Girls"], colors = [OURS, THEIRS], members }) => names.map((n, s) => (
  <Put key={n} y={y} x={L + s * 128} w={122} shown={pops(t, 300, s)} style={{ height: 62 + Math.max(...members.map(m => m.length)) * 32, background: colors[s], color: "#FFFFFF", padding: "10px 13px" }}>
    <div style={{ fontSize: 21, fontWeight: 900, lineHeight: 1.2, paddingBottom: 7, borderBottom: "2px solid rgba(255,255,255,0.55)", marginBottom: 8 }}>{n}</div>
    {members[s].map((m, i) => <div key={m} style={{ fontSize: 16, fontWeight: 700, lineHeight: "32px", opacity: pops(t, 700 + s * 170, i, 340) }}>{m}</div>)}
  </Put>
))

// The final scores: [[name, points], ...], best first.
export const Final = ({ t, theme, title = "You win!", rows, colors }) => (
  <>
    <Put y={20} shown={prog(t, 300, 300)} style={{ fontSize: 28, fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.6px" }}>{title}</Put>
    {rows.map(([who, n], i) => {
      const p = pops(t, 600, i)
      return (
        <Layer key={who}>
          <Bar y={72 + i * 46} w={52} h={42} pad={0} center size={18} weight={900} bg={i ? theme.wl : theme.accent} ink={i ? theme.onWl : theme.onAccent} pop={p}>{n}</Bar>
          <Bar y={72 + i * 46} x={L + 52} w={W - 52} h={42} size={16} bg={colors?.[i] ?? theme.panel} ink={colors ? "#FFFFFF" : theme.onPanel} pop={p}>{who}</Bar>
        </Layer>
      )
    })}
  </>
)

// ─── Clue cards and the bowl (Reverse Charades, Fishbowl) ─────────────────

export const CLUE = { x: AREA.cx, y: 176, h: 104 }   // clear of what you say, under your face
export const swipe = (who, right, at) => moves(who, [{ from: CLUE, to: { x: CLUE.x + (right ? 105 : -105), y: CLUE.y + 4 }, at, dur: 480 }], { x: right ? 10 : 50, y: 32 })
const ClueCard = ({ x = CLUE.x, turn = 0, shown = 1, children }) => (
  <Put x={x - W / 2} y={CLUE.y - CLUE.h / 2} shown={shown} z={9} style={{ height: CLUE.h, background: "#FFFFFF", color: "#1A1A1A", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 12, fontSize: 25, fontWeight: 900, lineHeight: 1.15, letterSpacing: "-0.5px", transform: `rotate(${turn}deg)` }}>{children}</Put>
)
// A clue. With a `hand` from swipe(), it's swiped off to `next`.
export function Clue({ t = 0, clue, next, hand, right, theme }) {
  if (!hand) return <ClueCard>{clue}</ClueCard>
  const [down, up] = hand.p.holds[0]
  const at = dragged(t, hand, 0, CLUE, { x: CLUE.x + (right ? 190 : -190), y: CLUE.y })
  const dx = at.x - CLUE.x
  return (
    <Clip>
      {t > down && t < up + 500 && <Bar y={CLUE.y - CLUE.h / 2} h={CLUE.h} bg={right ? theme.good : theme.skip} ink="#FFFFFF" size={18} weight={900} shown={1 - prog(t, up + 260, 200)} style={{ justifyContent: right ? "flex-start" : "flex-end" }}>{right ? "✓ Correct" : "Skip ✕"}</Bar>}
      {t < up + 220 && <ClueCard x={CLUE.x + dx} turn={dx / 22} shown={1 - prog(t, up + 40, 170)}>{clue}</ClueCard>}
      {next && <ClueCard shown={prog(t, up + 320, 220)}>{next}</ClueCard>}
    </Clip>
  )
}
// The bowl with `n` slips of paper in it, and any slips on their way in.
export const Bowl = ({ y = 176, n, glass = "rgba(255,255,255,0.35)", line = "#FFFFFF" }) => (
  <svg width="170" height="112" viewBox="0 0 170 112" style={{ position: "absolute", left: AREA.cx - 85, top: y, zIndex: 6, overflow: "visible" }}>
    {Array.from({ length: Math.round(n) }, (_, i) => <rect key={i} x={36 + ((i * 41) % 74)} y={82 - Math.floor(i / 3) * 15 - (i % 3) * 4} width="34" height="15" fill="#FFFFFF" stroke="rgba(0,0,0,0.25)" transform={`rotate(${((i * 37) % 50) - 25} ${53 + ((i * 41) % 74)} ${88 - Math.floor(i / 3) * 15})`} />)}
    <path d="M22 6C-8 60 28 108 60 108H110C142 108 178 60 148 6" fill={glass} stroke={line} strokeWidth="4" strokeLinecap="round" />
    <ellipse cx="85" cy="6" rx="63" ry="7" fill="none" stroke={line} strokeWidth="4" />
  </svg>
)
export const Slip = ({ t, from, start, to = { x: AREA.cx, y: 196 }, children }) => {
  const p = prog(t, start, 650)
  const x = from.x + (to.x - from.x) * p, y = from.y + (to.y - from.y) * p - 40 * Math.sin(Math.PI * p)
  const w = String(children).length * 7.2 + 20
  return <Bar x={x - w / 2} y={y - 13} w={w} h={26} pad={0} center size={12.5} z={14} bg="#FFFFFF" ink="#1A1A1A" shown={prog(t, start - 300, 200) * (1 - prog(t, start + 560, 120))} style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }}>{children}</Bar>
}

// ─── Votes and results (Game of What, Drawful) ────────────────────────────

export const ROW_W = 220
const Like = ({ theme, y, h, n, on }) => (
  <Put x={L + ROW_W + 6} y={y} w={28} style={{ height: h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, color: on ? theme.accent : undefined }}>
    <span style={{ display: "flex", opacity: on ? 1 : 0.65 }}><ThumbsUpIcon filled={on} size={19} /></span>
    {n > 0 && <span style={{ fontSize: 12, fontWeight: 800, lineHeight: 1 }}>{n}</span>}
  </Put>
)
// The answers with likes beside them, and everybody's votes on them at once:
// `votes` is { answer: [[who, when], ...] }, `likes` is { answer: [when, ...] }.
export const Ballot = ({ t = 99999, theme, y, gap = 45, h = 40, options, votes = {}, likes = {}, at = -9999 }) => options.map((o, i) => {
  const n = (likes[o] ?? []).filter(a => t >= a).length
  return (
    <Layer key={o} shown={pops(t, at, i, 250)}>
      <Bar y={y + i * gap} w={ROW_W} h={h} bg={theme.panel} ink={theme.onPanel} weight={700} pad={12} size={14.5}>{o}</Bar>
      <Checks t={t} y={y + i * gap} h={h} right={L + ROW_W} votes={votes[o]} />
      <Like theme={theme} y={y + i * gap} h={h} on={n > 0} n={n} />
    </Layer>
  )
})
// The hands for those votes: everyone taps their pick, then the button.
export const voting = (votes, rowY, start) => {
  const order = Object.values(votes).flat().sort((a, b) => a[1] - b[1])
  return order.map(([who, at], k) => {
    const row = rowY(Object.keys(votes).find(o => votes[o].some(v => v[0] === who)))
    return moves(who, [{ tap: { x: L + [150, 70, 180, 110][k], y: row + 5 }, at }, { tap: { x: AREA.cx + [44, -36, 72, 4][k], y: FOOT_Y + [5, 6, 3, -3][k] }, at: start + k * 330 }])
  })
}
// Answers turning over one by one: { text, by, chose, pts, real, likes }.
export const Cards = ({ t = 99999, theme, y, gap = 55, h = 50, cards, starts, good }) => cards.map((c, i) => {
  const turn = prog(t, starts[i], 360, linear)
  const up = turn >= 0.5
  return (
    <Layer key={c.text}>
      <Bar y={y + i * gap} w={ROW_W} h={h} pad={8} gap={8} bg={!up ? theme.dark : c.real ? good : theme.panel} ink={c.real ? "#FFFFFF" : theme.onPanel}
        style={{ transform: turn > 0 && turn < 1 ? `scaleY(${Math.abs(Math.cos(turn * Math.PI))})` : undefined }}>
        {up && (
          <>
            <span style={{ width: 34, flexShrink: 0, textAlign: "center", padding: "5px 0", fontSize: 16, fontWeight: 900, lineHeight: 1.2, background: c.pts ? theme.accent : theme.wl, color: c.pts ? theme.onAccent : theme.onWl }}>{c.pts ? `+${c.pts}` : "0"}</span>
            <span>
              <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 14.5, fontWeight: 800, lineHeight: 1.3 }}>
                {c.text}
              </span>
              <span style={{ display: "block", fontSize: 11, lineHeight: 1.35 }}>
                {c.real ? <Dim>The real title</Dim> : <><Dim>by </Dim><Strong>{c.by}</Strong></>}
                {c.chose && <><Dim> · picked by </Dim><Strong>{c.chose}</Strong></>}
              </span>
            </span>
          </>
        )}
      </Bar>
      {up && !c.nolike && <Like theme={theme} y={y + i * gap} h={h} n={c.likes ?? 0} on={!!c.likes} />}
    </Layer>
  )
})

// ─── Drawing ──────────────────────────────────────────────────────────────

export const circle = (cx, cy, r, n = 26) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.sin((i / n) * 2 * Math.PI), cy - r * Math.cos((i / n) * 2 * Math.PI)])
export const curve = (a, c, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n
  return [0, 1].map(k => (1 - u) * (1 - u) * a[k] + 2 * (1 - u) * u * c[k] + u * u * b[k])
})
const lengthOf = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0)
function partial(pts, p) {
  if (p >= 1) return pts
  let left = lengthOf(pts) * p
  const out = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]]
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (d >= left) return [...out, [a[0] + ((b[0] - a[0]) * left) / (d || 1), a[1] + ((b[1] - a[1]) * left) / (d || 1)]]
    out.push(b)
    left -= d
  }
  return out
}
// A hand drawing `strokes` (point lists in the canvas's own coordinates) on a
// canvas whose top left is `box`, then tapping `then` if given.
export function drawing(who, strokes, box, start, { speed = 0.45, then } = {}) {
  const on = ([x, y]) => ({ x: box.x + x * (box.k ?? 1), y: box.y + y * (box.k ?? 1) })
  const path = [[0, restOf(spotOf(who))]]
  const holds = [], times = []
  let t = start, prev = path[0][1]
  for (const pts of strokes) {
    const dur = lengthOf(pts) / speed
    path.push([t - 160, prev])
    for (let s = 0; s <= dur; s += 24) path.push([t + s, on(partial(pts, s / dur).at(-1))])
    path.push([t + dur, on(pts.at(-1))])
    holds.push([t, t + dur]); times.push([t, t + dur])
    prev = on(pts.at(-1))
    t += dur + 190
  }
  let end = t - 70
  const taps = []
  if (then) {
    const at = end + 650
    path.push([end, prev], [at - 40, then], [at + 180, then])
    taps.push(at); end = at + 180
  }
  return { who, p: { path, holds, taps, to: end, done: end + 450, times }, from: start - 620 }
}
export const Sketch = ({ x, y, w, h, k = 1, strokes, t, hand, inks, bg = "#FFFFFF", z = 7, line = 3 }) => (
  <Put x={x} y={y} w={w} z={z} style={{ height: h, background: bg, overflow: "hidden" }}>
    <svg width={w} height={h} viewBox={`0 0 ${w / k} ${h / k}`} style={{ display: "block" }}>
      {strokes.map((pts, i) => {
        const p = hand ? clamp01((t - hand.p.times[i][0]) / (hand.p.times[i][1] - hand.p.times[i][0])) : 1
        return p > 0 && <polyline key={i} points={partial(pts, p).map(q => q.join(",")).join(" ")} fill="none" stroke={inks?.[i] ?? "#1A1A1A"} strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" />
      })}
    </svg>
  </Put>
)
export { PLAYER }
