// Typecast's How to Play: 10 tap-through screens. Screens 1-6 are your own
// phone (casting); 7-10 are the group guessing your casting on one shared
// board while you keep quiet. The look copies the real casting board
// (DragBoard): the orange page, a dark tray of dark word chips with cream
// text above a two-column grid of cream panels, each a name over a dashed
// drop zone; and the real reveal, each panel turning over in turn and then
// its ✓ or ✗.
import { at, Glove, Smiley, Pulse, Phone, MockButton, PLAYER, PHONE, LINE } from "../../app/components/tutorial/pieces.jsx"
import { prog, glove, carried, plan, dragTimes, easeBack, easeOut, lerp, mix, clamp01 } from "../../app/components/tutorial/motion.js"

const BG = "#D24E35"
const DARK = "#B83A22"
const WL = "#8E2D1B"
const CREAM = "#FFF1EA"
const INK = "#2A2D34"
const GREEN = "#1F8A4C"

const NAMES = ["Mom", "Dave", "Sarah", "Grandpa"]
const WORDS = ["Coffee", "Football", "Yoga", "Submarine", "Glitter", "Tornado", "Cactus", "Trampoline"]
const CASTING = ["Coffee", "Football", "Yoga", "Submarine"]   // your picks, name by name
const GUESS = ["Coffee", "Football", "Glitter", "Submarine"]  // the group's

const CHIP_H = 26
const chipW = w => Math.round(w.length * 7.2 + 18)
const GAP = 6
const PAD = 6
const PANEL_H = 72

// Where each word sits in a tray at `top` holding `list`, flowing left to
// right.
function flow(list, left, top, width) {
  const pos = {}
  let x = left + PAD, y = PAD, rows = list.length ? 1 : 0
  for (const w of list) {
    const cw = chipW(w)
    if (x + cw > left + width - PAD + 0.5) { x = left + PAD; y += CHIP_H + GAP; rows++ }
    pos[w] = { x: x + cw / 2, y: top + y + CHIP_H / 2 }
    x += cw + GAP
  }
  const h = Math.max(40, PAD * 2 + rows * CHIP_H + Math.max(0, rows - 1) * GAP)
  return { pos, h }
}

// The board's layout for a tray holding `list`.
function layout(L, width, top, list) {
  const tray = flow(list, L, top, width)
  const colW = (width - 8) / 2
  const pTop = top + tray.h + 12
  const panel = i => ({ x: L + (i % 2) * (colW + 8), y: pTop + Math.floor(i / 2) * (PANEL_H + 8), w: colW, h: PANEL_H })
  const zone = i => { const p = panel(i); return { x: p.x + 8, y: p.y + 30, w: p.w - 16, h: 34 } }
  const inSlot = (i, w) => { const z = zone(i); return { x: z.x + 4 + chipW(w) / 2, y: z.y + z.h / 2 } }
  return { L, width, top, tray, panel, zone, inSlot, bottom: pTop + 2 * PANEL_H + 8 }
}

// The tray's contents change at these moments (`states`: [[time, list]]);
// chips glide to their new spots, and the panels with them, over 300 ms.
function boardAt(t, L, width, top, states) {
  let k = 0
  while (k + 1 < states.length && t >= states[k + 1][0]) k++
  const now = layout(L, width, top, states[k][1])
  if (k === 0) return { ...now, glide: () => now }
  const before = layout(L, width, top, states[k - 1][1])
  const p = prog(t, states[k][0], 300, easeOut)
  const pos = {}
  for (const w of states[k][1]) pos[w] = before.tray.pos[w] ? mix(before.tray.pos[w], now.tray.pos[w], p) : now.tray.pos[w]
  const off = lerp(before.tray.h - now.tray.h, 0, p)
  const moved = f => i => { const r = now[f](i); return { ...r, y: r.y + off } }
  return { ...now, tray: { pos, h: lerp(before.tray.h, now.tray.h, p) }, panel: moved("panel"), zone: moved("zone"), inSlot: (i, w) => { const r = now.inSlot(i, w); return { ...r, y: r.y + off } }, bottom: now.bottom + off }
}

function Chip({ w, x, y, lifted = 0, fade = 1, tag, shown = 1 }) {
  if (shown <= 0) return null
  return (
    <div style={{ ...at(x, y, chipW(w), CHIP_H), background: INK, color: CREAM, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", opacity: clamp01(shown) * fade, zIndex: lifted > 0 ? 25 : 12,
      boxShadow: lifted > 0 ? `0 ${6 * lifted}px ${16 * lifted}px rgba(0,0,0,0.4)` : "none", transform: `scale(${1 + 0.06 * lifted})` }}>
      {w}
      {tag && <div style={{ position: "absolute", top: -9, right: -4, width: 24, height: 10, background: tag, border: `1.5px solid ${LINE}`, borderRadius: 3 }} />}
    </div>
  )
}

// The tray and the four panels (chips are drawn separately).
function Board({ b, shown = 1, pulse }) {
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 6, opacity: clamp01(shown) }}>
      <div style={{ position: "absolute", left: b.L, top: b.top, width: b.width, height: b.tray.h, background: DARK }} />
      {NAMES.map((n, i) => {
        const p = b.panel(i), z = b.zone(i)
        return (
          <div key={n}>
            <div style={{ position: "absolute", left: p.x, top: p.y, width: p.w, height: p.h, background: CREAM }} />
            <div style={{ position: "absolute", left: p.x + 8, top: p.y + 7, fontSize: 13, fontWeight: 800, color: INK }}>{n}</div>
            <div style={{ position: "absolute", left: z.x, top: z.y, width: z.w, height: z.h, border: `2px dashed ${WL}`, boxSizing: "border-box" }} />
          </div>
        )
      })}
      {pulse}
    </div>
  )
}

// ─── Your phone (screens 1-6) ─────────────────────────────────────────────

const SL = PHONE.x + 10
const SW = PHONE.w - 20
const STOP = PHONE.y + 14
const YOU = { x: 26, y: 318 }
const YOU_REST = { x: 52, y: 300 }
const FOOT_Y = PHONE.y + PHONE.h - 26

function Solo({ t, b, chips, footer, pulse, g }) {
  return (
    <>
      <Phone bg={BG}>
        <Board b={b} pulse={pulse} />
        {chips}
        {footer}
      </Phone>
      <Smiley x={YOU.x} y={YOU.y} color={PLAYER.you} label="You" />
      {g && <Glove color={PLAYER.you} {...g} />}
    </>
  )
}
const footerBtn = (label, enabled, pressed = 0) => (
  <MockButton x={PHONE.cx} y={FOOT_Y} w={SW} h={38} bg={INK} ink={CREAM} label={label} size={14} shown={enabled ? 1 : 0.4} pressed={pressed} />
)

const trayChips = (b, list, fade = () => 1) => list.map(w => <Chip key={w} w={w} {...b.tray.pos[w]} fade={fade(w)} />)

const step1 = {
  text: "You start with the names of four players.", ms: 700, still: true,
  scene: t => {
    const b = layout(SL, SW, STOP, [])
    return <Solo t={t} b={b} footer={footerBtn("Place a word on each name", false)} />
  },
}

const step2 = {
  text: "The game gives you random words.", ms: 1900, still: true,
  scene: t => {
    const grow = prog(t, 150, 350)
    const full = layout(SL, SW, STOP, WORDS)
    const b = boardAt(t, SL, SW, STOP, [[0, []], [150, WORDS]])
    return (
      <Solo t={t} b={b} footer={footerBtn("Place a word on each name", false)}
        chips={WORDS.map((w, i) => {
          const p = prog(t, 350 + i * 110, 380, easeBack)
          return <Chip key={w} w={w} x={full.tray.pos[w].x} y={full.tray.pos[w].y - 14 * (1 - p)} shown={grow * prog(t, 350 + i * 110, 160)} />
        })} />
    )
  },
}

// Screen 3: Coffee, Football and Yoga onto Mom, Dave and Sarah.
const S3_AT = [700, 1900, 3100]
const s3States = [[0, WORDS], ...CASTING.slice(0, 3).map((w, k) => [S3_AT[k] + 650, WORDS.filter(x => !CASTING.slice(0, k + 1).includes(x))])]
const s3Layout = k => layout(SL, SW, STOP, s3States[k][1])
const S3_MOVES = CASTING.slice(0, 3).map((w, k) => ({ word: w, from: s3Layout(k).tray.pos[w], to: s3Layout(k).inSlot(k, w), at: S3_AT[k] }))
const S3P = plan(YOU_REST, S3_MOVES)

// The chips sitting on names, where the board is now.
const seated = (b, picks) => picks.map((w, i) => w && <Chip key={w} w={w} {...b.inSlot(i, w)} />)

const step3 = {
  text: "Drag each word onto the name it fits best.", ms: 4200,
  scene: t => {
    const b = boardAt(t, SL, SW, STOP, s3States)
    const g = glove(t, { ...S3P, from: 150, to: 4000 })
    const placed = CASTING.slice(0, 3).map((w, k) => (t >= dragTimes(S3_MOVES[k])[1] + 220 ? w : null))
    const inTray = s3States.filter(s => t >= s[0]).pop()[1]
    return (
      <Solo t={t} b={b} g={g} footer={footerBtn("Place a word on each name", false)}
        chips={<>
          {trayChips(b, inTray.filter(w => !S3_MOVES.some(m => m.word === w && t >= m.at)))}
          {S3_MOVES.map(m => {
            if (t < m.at) return null
            if (placed.includes(m.word)) return null
            const [down, up] = dragTimes(m)
            const c = carried(t, S3P, down, up, m.from, m.to)
            return <Chip key={m.word} w={m.word} {...c} />
          })}
          {seated(b, placed)}
        </>} />
    )
  },
}

const LEFT = WORDS.filter(w => !CASTING.slice(0, 3).includes(w))
const B4 = layout(SL, SW, STOP, LEFT)
const step4 = {
  text: "Some words are a real stretch. That's part of the fun.", ms: 2600,
  scene: t => (
    <Solo t={t} b={B4} footer={footerBtn("Place a word on each name", false)}
      chips={<>{trayChips(B4, LEFT)}{seated(B4, CASTING.slice(0, 3))}</>}
      pulse={<>
        <Pulse {...(z => ({ x: z.x + z.w / 2, y: z.y + z.h / 2, w: z.w + 6, h: z.h + 6 }))(B4.zone(3))} t={t} start={300} dur={2200} />
        {LEFT.map(w => <Pulse key={w} x={B4.tray.pos[w].x} y={B4.tray.pos[w].y} w={chipW(w) + 4} h={CHIP_H + 4} t={t} start={300} dur={2200} round={9} />)}
      </>} />
  ),
}

const S5 = { word: "Submarine", from: B4.tray.pos.Submarine, to: B4.inSlot(3, "Submarine"), at: 700 }
const S5P = plan(YOU_REST, [S5])
const EXTRAS = LEFT.filter(w => w !== "Submarine")
const step5 = {
  text: "You get twice as many words as names, so some words get left out.", ms: 2700,
  scene: t => {
    const up = dragTimes(S5)[1]
    const b = boardAt(t, SL, SW, STOP, [[0, LEFT], [up, EXTRAS]])
    const g = glove(t, { ...S5P, from: 150, to: 2000 })
    const done = t >= up + 220
    const fade = 1 - 0.6 * prog(t, up + 400, 500)
    return (
      <Solo t={t} b={b} g={g} footer={footerBtn(done ? "Submit your casting" : "Place a word on each name", done)}
        chips={<>
          {trayChips(b, t < S5.at ? LEFT : EXTRAS, () => fade)}
          {t >= S5.at && !done && <Chip w="Submarine" {...carried(t, S5P, S5.at, up, S5.from, S5.to)} />}
          {seated(b, done ? CASTING : CASTING.slice(0, 3))}
        </>} />
    )
  },
}

const B6 = layout(SL, SW, STOP, EXTRAS)
const S6P = plan(YOU_REST, [{ tap: { x: PHONE.cx + 30, y: FOOT_Y + 4 }, at: 800 }])
const solo6 = (t, g, pressed = 0) => (
  <Solo t={t} b={B6} g={g} footer={footerBtn("Submit your casting", true, pressed)}
    chips={<>{trayChips(B6, EXTRAS, () => 0.4)}{seated(B6, CASTING)}</>} />
)
const step6 = {
  text: "When every name has a word, submit your casting.", ms: 1600,
  scene: t => { const g = glove(t, { ...S6P, from: 150 }); return solo6(t, g, g.press) },
}

// ─── The group (screens 7-10) ─────────────────────────────────────────────

const GL = 50
const GW = 240
const GTOP = 16
const TEAM = [
  { color: PLAYER.coral, x: 24, y: 170, rest: { x: 40, y: 206 } },
  { color: PLAYER.blue, x: 316, y: 170, rest: { x: 292, y: 206 } },
  { color: PLAYER.violet, x: 170, y: 334, rest: { x: 206, y: 320 } },
]
function Group({ t, face = "think", shown = [1, 1, 1], you = 1, gloves = [], bob = false, children }) {
  return (
    <>
      {children}
      {TEAM.map((m, i) => <Smiley key={i} x={m.x} y={m.y} color={m.color} face={face} shown={shown[i]} bob={bob ? -4 * Math.abs(Math.sin((t - i * 120) / 260)) : 0} />)}
      <Smiley x={316} y={30} size={32} color={PLAYER.you} face="shush" label="You" shown={you} />
      {gloves.map((g, i) => g && <Glove key={i} color={TEAM[i].color} {...g} />)}
    </>
  )
}

const G7 = layout(GL, GW, GTOP, WORDS)
const step7 = {
  text: "Now the other players get your board.", ms: 2100,
  scene: t => {
    const slide = prog(t, 200, 700)
    return (
      <>
        {slide < 1 && <><Phone bg={BG} slide={slide}><Board b={B6} />{trayChips(B6, EXTRAS, () => 0.4)}{seated(B6, CASTING)}</Phone></>}
        <Group t={t} face="happy" you={0} shown={[0, 1, 2].map(i => prog(t, 1300 + i * 150, 300, easeBack))}>
          <Board b={G7} shown={prog(t, 800, 400)} />
          {WORDS.map((w, i) => <Chip key={w} w={w} {...G7.tray.pos[w]} shown={prog(t, 950 + i * 60, 250)} />)}
        </Group>
      </>
    )
  },
}

// Screen 8: each teammate moves words; a tag in their color rides on the
// word they hold.
const S8_SLOT = { Coffee: 0, Football: 1, Glitter: 2, Submarine: 3 }
const s8Order = [["Coffee", 600, 0], ["Football", 1100, 1], ["Glitter", 1600, 2], ["Submarine", 2700, 0]]
const s8States = [[0, WORDS]]
s8Order.forEach(([w, a], k) => s8States.push([a + 650, WORDS.filter(x => !s8Order.slice(0, k + 1).map(o => o[0]).includes(x))]))
const s8Layout = k => layout(GL, GW, GTOP, s8States[k][1])
const S8_MOVES = s8Order.map(([w, a, who], k) => ({ word: w, who, from: s8Layout(k).tray.pos[w], to: s8Layout(k).inSlot(S8_SLOT[w], w), at: a }))
const S8P = TEAM.map((m, i) => plan(m.rest, S8_MOVES.filter(x => x.who === i)))

const step8 = {
  text: "They work together to guess which word you put on each name.", ms: 3800,
  scene: t => {
    const b = boardAt(t, GL, GW, GTOP, s8States)
    const inTray = s8States.filter(s => t >= s[0]).pop()[1]
    const done = m => t >= dragTimes(m)[1] + 220
    const placed = NAMES.map((_, i) => S8_MOVES.find(m => S8_SLOT[m.word] === i && done(m))?.word ?? null)
    return (
      <Group t={t} gloves={S8P.map(p => glove(t, { ...p, from: 150, to: p.holds.at(-1)[1] + 350 }))}>
        <Board b={b} />
        {trayChips(b, inTray.filter(w => !S8_MOVES.some(m => m.word === w && t >= m.at)))}
        {S8_MOVES.map(m => {
          if (t < m.at || done(m)) return null
          const [down, up] = dragTimes(m)
          return <Chip key={m.word} w={m.word} {...carried(t, S8P[m.who], down, up, m.from, m.to)} tag={TEAM[m.who].color} />
        })}
        {seated(b, placed)}
      </Group>
    )
  },
}

const G9 = layout(GL, GW, GTOP, WORDS.filter(w => !GUESS.includes(w)))
const READY_Y = G9.bottom + 26
const S9_TAPS = [600, 1100, 1600]
const S9P = TEAM.map((m, i) => plan(m.rest, [{ tap: { x: 150 + i * 20, y: READY_Y + 4 }, at: S9_TAPS[i] }]))
const step9 = {
  text: "When they're all happy with the board, they tap Ready.", ms: 2400,
  scene: t => {
    const gl = S9P.map((p, i) => glove(t, { ...p, from: 150, to: S9_TAPS[i] + 500 }))
    return (
      <Group t={t} gloves={gl} face="think">
        <Board b={G9} />
        {trayChips(G9, WORDS.filter(w => !GUESS.includes(w)))}
        {seated(G9, GUESS)}
        <MockButton x={170} y={READY_Y} w={GW} h={38} bg={INK} ink={CREAM} label="Ready" size={14} pressed={Math.max(...gl.map(g => g.press))} />
      </Group>
    )
  },
}

// Screen 10: the reveal, as the game plays it. Two beats a name, 250 ms
// apart after a 200 ms lead: the panel turns over (320 ms), then its ✓ or ✗.
const FLIP_MS = 320
const BEAT = 250
const LEAD = 200
const R_TOP = 40
function RevealPanel({ i, t, start }) {
  const p = G9.panel(i)
  const y = R_TOP + Math.floor(i / 2) * (PANEL_H + 14)
  const flipAt = start + LEAD + i * 2 * BEAT
  const markAt = flipAt + BEAT
  const right = CASTING[i] === GUESS[i]
  const flip = prog(t, flipAt, FLIP_MS, p2 => p2)
  const up = t >= flipAt
  const marked = t >= markAt
  const angle = up ? 180 * (1 - flip) : 180
  return (
    <div style={{ position: "absolute", left: p.x, top: y, width: p.w, height: PANEL_H + 6, transform: `perspective(800px) rotateX(${angle}deg)`, zIndex: 7 }}>
      {angle < 90
        ? (
          <div style={{ width: "100%", height: "100%", background: CREAM, color: INK, padding: 10, boxSizing: "border-box" }}>
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 5 }}>{NAMES[i]}</div>
            <div style={{ fontSize: 14, fontWeight: 900, color: marked && right ? GREEN : INK, whiteSpace: "nowrap" }}>
              <span style={{ display: "inline-block", width: "1.1em", visibility: marked ? "visible" : "hidden", transform: `translateY(${6 * (1 - prog(t, markAt, 250))}px)`, opacity: prog(t, markAt, 250) }}>{right ? "✓" : "✗"}</span>{CASTING[i]}
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, opacity: 0.75, marginTop: 2, visibility: marked && !right ? "visible" : "hidden" }}>guessed {GUESS[i]}</div>
          </div>
        )
        : <div style={{ width: "100%", height: "100%", background: DARK }} />}
    </div>
  )
}
const step10 = {
  text: "Then your real choices are revealed, and you see which ones the group matched.", ms: 2800,
  scene: t => {
    const start = 500
    const end = start + LEAD + 7 * BEAT + FLIP_MS
    return (
      <Group t={t} face={t > end ? "happy" : "think"} bob={t > end + 200}>
        {NAMES.map((_, i) => <RevealPanel key={i} i={i} t={t} start={start} />)}
        <div style={{ position: "absolute", left: GL, top: R_TOP + 2 * (PANEL_H + 14) + 6, width: GW, fontSize: 15, fontWeight: 800, color: CREAM, opacity: prog(t, end, 300), zIndex: 7 }}>
          The group matched 3 of 4.
        </div>
      </Group>
    )
  },
}

export default {
  bg: BG,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10],
}
