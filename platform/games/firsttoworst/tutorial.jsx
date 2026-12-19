// First to Worst's How to Play: 12 tap-through screens. Screens 1-8 are
// your own phone (writing words for others, then ranking the five you're
// dealt); 9-12 are the group rebuilding someone else's ranking on one
// shared list while they keep quiet. The look copies the real screens: five
// stacked text boxes over a Submit footer; the ranking list of full-width
// rows (number box, word, drag handle) between FIRST and WORST with Lock it
// in; and the real reveal, every word sliding at once from the group's
// order to the real one, then each one's "Off by" line.
import { at, Glove, Smiley, Phone, MockButton, Caret, PLAYER, PHONE, LINE } from "../../app/components/tutorial/pieces.jsx"
import { prog, glove, plan, typed, typedEnd, easeOut, lerp, clamp01 } from "../../app/components/tutorial/motion.js"

const BG = "#004F45"
const DARK = "#003638"
const PANEL = "#00423F"
const WL = "#006648"
const INPUT = "#006648"
const BRIGHT = "#007A56"
const BTN = "#F3E8CF"
const BTN_INK = "#1C2A22"
const GOOD = "#12BAAA"
const NAME = "#F3E8CF"

const ROW_H = 40
const ROW_GAP = 4
const STEP = ROW_H + ROW_GAP

// ─── Pieces ───────────────────────────────────────────────────────────────

const EndLabel = ({ x, y, children }) => (
  <div style={{ position: "absolute", left: x, top: y, fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", color: "#FFFFFF", opacity: 0.75, zIndex: 7 }}>{children}</div>
)

// One ranking row: number box, the word, the drag handle.
function Row({ x, y, w, n, word, held = 0, handle = true, tag, h = ROW_H, children, shadow = 0 }) {
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, display: "flex", gap: 4, zIndex: held ? 25 : 8 }}>
      {n != null && <div style={{ width: 30, flexShrink: 0, background: DARK, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 900 }}>{n}</div>}
      <div style={{ position: "relative", flex: 1, minWidth: 0, background: held ? BRIGHT : PANEL, color: "#FFFFFF", padding: "0 12px", display: "flex", flexDirection: "column", justifyContent: "center",
        boxShadow: held || shadow ? `0 6px 16px rgba(0,0,0,${0.35 * Math.max(held, shadow)})` : "none" }}>
        <div style={{ fontSize: 15, fontWeight: 700, whiteSpace: "nowrap" }}>{word}</div>
        {children}
        {tag && <div style={{ position: "absolute", top: -6, right: 6, width: 26, height: 11, background: tag, border: `1.5px solid ${LINE}`, borderRadius: 3 }} />}
      </div>
      {handle && <div style={{ width: 34, flexShrink: 0, background: WL, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 900 }}>≡</div>}
    </div>
  )
}

// A list being reordered by drags. `moves`: [{ word, from, to, at, dur }]
// in order. Returns each word's y offset from its spot, its number, and
// whether it's held, the way RankList shows a move: the held row follows
// the finger and the rows it passes step aside.
function listAt(t, order, moves) {
  let cur = order.slice()
  let active = null
  for (const m of moves) {
    const end = m.at + m.dur
    if (t >= end) { cur = cur.filter(w => w !== m.word); cur.splice(m.to, 0, m.word); continue }
    if (t >= m.at) active = m
    break
  }
  const rows = cur.map((word, i) => ({ word, i, dy: 0, n: i + 1, held: 0 }))
  if (active) {
    const p = prog(t, active.at, active.dur)
    const dy = (active.to - active.from) * STEP * p
    const dir = Math.sign(active.to - active.from)
    const travelled = Math.abs(dy) / STEP
    let landing = active.from
    for (const r of rows) {
      if (r.word === active.word) { r.dy = dy; r.held = 1; continue }
      const dist = (r.i - active.from) * dir
      if (dist > 0 && dist <= Math.abs(active.to - active.from)) {
        const s = clamp01((travelled - (dist - 0.5)) / 0.3)
        r.dy = -dir * STEP * s
        if (s > 0.5) { r.n -= dir; landing += dir }
      }
    }
    rows.find(r => r.word === active.word).n = landing + 1
  }
  return rows
}

// ─── Your phone (screens 1-8) ─────────────────────────────────────────────

const L = PHONE.x + 10
const W = PHONE.w - 20
const FOOT_Y = PHONE.y + PHONE.h - 26
const YOU = { x: 26, y: 318 }
const YOU_REST = { x: 52, y: 300 }

const FOR = ["Sarah", "Dan", "Mia", "Leo", "Ava"]
const MINE = ["Sunshine", "Mold", "Stapler", "Jazz", "Tax day"]
const BOX_Y = i => 26 + i * 52

function Solo({ t, children, footer, g, slide = 0 }) {
  return (
    <>
      <Phone bg={BG} slide={slide}>
        {children}
        {footer}
      </Phone>
      <Smiley x={YOU.x} y={YOU.y} color={PLAYER.you} label="You" />
      {g && <Glove color={PLAYER.you} {...g} />}
    </>
  )
}
const footerBtn = (label, enabled, pressed = 0) => (
  <MockButton x={PHONE.cx} y={FOOT_Y} w={W} h={38} bg={BTN} ink={BTN_INK} label={label} size={15} shown={enabled ? 1 : 0.4} pressed={pressed} />
)

// The five boxes. `texts` so far; `caret` is the box being typed in.
function Boxes({ t, texts, caret = null, dx = 0 }) {
  return FOR.map((name, i) => (
    <div key={name} style={{ position: "absolute", left: L + dx, top: BOX_Y(i), width: W, zIndex: 7 }}>
      <div style={{ fontSize: 12, marginBottom: 3, color: "#FFFFFF", whiteSpace: "nowrap" }}>
        <span style={{ fontWeight: 600, opacity: 0.75 }}>Write a word for </span><span style={{ fontWeight: 900, color: NAME }}>{name}</span>
      </div>
      <div style={{ height: 30, background: INPUT, color: "#FFFFFF", display: "flex", alignItems: "center", padding: "0 10px", fontSize: 14, fontWeight: 700 }}>
        {texts[i] ?? ""}{caret === i && <Caret t={t} color="#FFFFFF" h={15} />}
      </div>
    </div>
  ))
}

const step1 = {
  text: "You write words for other players.", ms: 900, still: true,
  scene: t => <Solo t={t} footer={footerBtn("Submit", false)}><div style={{ opacity: prog(t, 0, 500) }}><Boxes t={t} texts={[]} /></div></Solo>,
}

const typingStep = (text, k) => ({
  text, ms: typedEnd(MINE[k], 400, 140) + 900,
  scene: t => {
    const texts = MINE.slice(0, k).concat([typed(MINE[k], t, 400, 140)])
    return <Solo t={t} footer={footerBtn("Submit", false)}><Boxes t={t} texts={texts} caret={k} /></Solo>
  },
})
const step2 = typingStep("They can be good words.", 0)
const step3 = typingStep("Or they can be bad words.", 1)
const step4 = typingStep("Or they can be totally random.", 2)

const S5_JAZZ = 300
const S5_TAX = typedEnd(MINE[3], S5_JAZZ, 90) + 200
const S5_TAP = typedEnd(MINE[4], S5_TAX, 90) + 700
const S5P = plan(YOU_REST, [{ tap: { x: PHONE.cx + 20, y: FOOT_Y + 4 }, at: S5_TAP }])
const step5 = {
  text: "When you're done, submit.", ms: S5_TAP + 700,
  scene: t => {
    const texts = [...MINE.slice(0, 3), typed(MINE[3], t, S5_JAZZ, 90), typed(MINE[4], t, S5_TAX, 90)]
    const caret = t < S5_TAX ? 3 : t < S5_TAP - 300 ? 4 : null
    const g = glove(t, { ...S5P, from: S5_TAP - 700 })
    return <Solo t={t} g={g} footer={footerBtn("Submit", t > S5_TAX + 400, g.press)}><Boxes t={t} texts={texts} caret={caret} /></Solo>
  },
}

// The five you're dealt, as they come, then your order.
const DEALT = ["Pizza", "Socks", "Traffic", "Electricity", "Rom-coms"]
const LIST_Y = 46
const rowY = i => LIST_Y + i * STEP

function RankScreen({ t, rows, dx = 0, shown = 1 }) {
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateX(${dx}px)`, opacity: clamp01(shown) }}>
      <EndLabel x={L} y={LIST_Y - 18}>FIRST</EndLabel>
      {rows.map(r => <Row key={r.word} x={L} y={rowY(r.i) + r.dy} w={W} n={r.n} word={r.word} held={r.held} />)}
      <EndLabel x={L} y={rowY(5) + 2}>WORST</EndLabel>
    </div>
  )
}

const step6 = {
  text: "You get five words written by other players.", ms: 1800, still: true,
  scene: t => {
    const out = prog(t, 200, 600)
    const into = prog(t, 700, 650, easeOut)
    return (
      <Solo t={t} footer={footerBtn(into > 0.5 ? "Lock it in" : "Submit", into > 0.5)}>
        {out < 1 && <Boxes t={t} texts={MINE} dx={-340 * out} />}
        {into > 0 && <RankScreen t={t} rows={DEALT.map((word, i) => ({ word, i, dy: 0, n: i + 1 }))} dx={340 * (1 - into)} />}
      </Solo>
    )
  },
}

// Screen 7: Electricity to the top, then Rom-coms up to third.
const handle = i => ({ x: L + W - 17, y: rowY(i) + ROW_H / 2 })
const S7_MOVES = [
  { word: "Electricity", from: 3, to: 0, at: 700, dur: 1000 },
  { word: "Rom-coms", from: 4, to: 2, at: 2500, dur: 800 },
]
const S7P = plan(YOU_REST, S7_MOVES.map(m => ({ from: handle(m.from), to: handle(m.to), at: m.at, dur: m.dur })))
const RANKED = ["Electricity", "Pizza", "Rom-coms", "Socks", "Traffic"]
const step7 = {
  text: "Drag them in order from first to worst. It's your own opinion.", ms: 3900,
  scene: t => {
    const g = glove(t, { ...S7P, from: 150, to: 3700 })
    return <Solo t={t} g={g} footer={footerBtn("Lock it in", true)}><RankScreen t={t} rows={listAt(t, DEALT, S7_MOVES)} /></Solo>
  },
}

const S8_TAP = 700
const S8P = plan(YOU_REST, [{ tap: { x: PHONE.cx + 20, y: FOOT_Y + 4 }, at: S8_TAP }])
const waiting = shown => (
  <div style={{ position: "absolute", left: L, top: 40, width: W, color: "#FFFFFF", opacity: clamp01(shown), zIndex: 7 }}>
    <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.5, marginBottom: 10 }}>You're in. Waiting for the others.</div>
    <div style={{ fontSize: 14, fontWeight: 600, opacity: 0.75, lineHeight: 1.5 }}>No peeking at anyone else's phone!</div>
  </div>
)
const step8 = {
  text: "Lock it in, and keep it secret.", ms: 1700,
  scene: t => {
    const g = glove(t, { ...S8P, from: 150, to: 1300 })
    const locked = t >= S8_TAP + 150
    return (
      <Solo t={t} g={g} footer={locked ? null : footerBtn("Lock it in", true, g.press)}>
        {!locked && <RankScreen t={t} rows={RANKED.map((word, i) => ({ word, i, dy: 0, n: i + 1 }))} />}
        {locked && waiting(prog(t, S8_TAP + 150, 300))}
      </Solo>
    )
  },
}

// ─── The group (screens 9-12) ─────────────────────────────────────────────

const GL = 46
const GW = 248
const GY = 40
const growY = i => GY + i * STEP
// The guessers: you and two others. The ranker sits out, shushing.
const TEAM = [
  { color: PLAYER.coral, x: 22, y: 110, rest: { x: 40, y: 150 } },
  { color: PLAYER.blue, x: 318, y: 150, rest: { x: 290, y: 190 } },
  { color: PLAYER.you, x: 22, y: 220, rest: { x: 44, y: 270 }, label: "You" },
]
function Group({ t, face = "think", shown = [1, 1, 1, 1], gloves = [], bob = false, children }) {
  return (
    <>
      {children}
      {TEAM.map((m, i) => <Smiley key={i} x={m.x} y={m.y} color={m.color} face={face} label={m.label} shown={shown[i]} bob={bob ? -4 * Math.abs(Math.sin((t - i * 120) / 260)) : 0} />)}
      <Smiley x={316} y={28} size={32} color={PLAYER.violet} face="shush" shown={shown[3]} />
      {gloves.map((g, i) => g && <Glove key={i} color={TEAM[i].color} {...g} />)}
    </>
  )
}

const SHARED = ["Mondays", "Sushi", "Glitter", "Fireworks", "Jury duty"]
function SharedList({ rows, tags = {}, shown = 1, handle = true }) {
  return (
    <div style={{ position: "absolute", inset: 0, opacity: clamp01(shown) }}>
      <EndLabel x={GL} y={GY - 18}>FIRST</EndLabel>
      {rows.map(r => <Row key={r.word} x={GL} y={growY(r.i) + r.dy} w={GW} n={r.n} word={r.word} held={r.held} tag={tags[r.word]} handle={handle} />)}
      <EndLabel x={GL} y={growY(5) + 2}>WORST</EndLabel>
    </div>
  )
}
const still = list => list.map((word, i) => ({ word, i, dy: 0, n: i + 1, held: 0 }))

const step9 = {
  text: "Now the group works on someone else's ranking.", ms: 2100,
  scene: t => {
    const slide = prog(t, 200, 700)
    return (
      <>
        {slide < 1 && <Solo t={t} slide={slide}>{waiting(1)}</Solo>}
        <Group t={t} face="happy" shown={[0, 1, 2, 3].map(i => prog(t, 1250 + i * 150, 300))}>
          <SharedList rows={still(SHARED)} shown={prog(t, 800, 400)} />
        </Group>
      </>
    )
  },
}

const ghandle = i => ({ x: GL + GW - 17, y: growY(i) + ROW_H / 2 })
const S10_MOVES = [
  { word: "Fireworks", from: 3, to: 0, at: 700, dur: 1000, who: 0 },
  { word: "Mondays", from: 1, to: 4, at: 2400, dur: 1000, who: 1 },
]
const S10P = TEAM.map((m, i) => plan(m.rest, S10_MOVES.filter(x => x.who === i).map(x => ({ from: ghandle(x.from), to: ghandle(x.to), at: x.at, dur: x.dur }))))
const GUESS = ["Fireworks", "Sushi", "Glitter", "Jury duty", "Mondays"]
const step10 = {
  text: "They work together to guess the order that person chose.", ms: 3800,
  scene: t => {
    const active = S10_MOVES.find(m => t >= m.at && t < m.at + m.dur)
    const tags = active ? { [active.word]: TEAM[active.who].color } : {}
    return (
      <Group t={t} gloves={S10P.map((p, i) => (p.holds.length ? glove(t, { ...p, from: 150, to: p.holds.at(-1)[1] + 350 }) : glove(t, { path: [[0, TEAM[i].rest]], from: 150 })))}>
        <SharedList rows={listAt(t, SHARED, S10_MOVES)} tags={tags} />
      </Group>
    )
  },
}

const READY_Y = growY(5) + 46
const S11_TAPS = [600, 1100, 1600]
const S11P = TEAM.map((m, i) => plan(m.rest, [{ tap: { x: 150 + i * 20, y: READY_Y + 4 }, at: S11_TAPS[i] }]))
const step11 = {
  text: "When they're all happy with the list, they tap Ready.", ms: 2400,
  scene: t => {
    const gl = S11P.map((p, i) => glove(t, { ...p, from: 150, to: S11_TAPS[i] + 500 }))
    return (
      <Group t={t} gloves={gl}>
        <SharedList rows={still(GUESS)} />
        <MockButton x={170} y={READY_Y} w={GW} h={38} bg={BTN} ink={BTN_INK} label="Ready" size={15} pressed={Math.max(...gl.map(g => g.press))} />
      </Group>
    )
  },
}

// Screen 12: the reveal as the game plays it. The group's order for 1.5 s,
// then every word slides at once to its real spot (900 ms), then each
// shows how far off the group was, its points and who wrote it.
const TRUTH = ["Sushi", "Fireworks", "Glitter", "Mondays", "Jury duty"]
const BY = { Sushi: "Leo", Fireworks: "Ava", Glitter: "Dan", Mondays: "Sarah", "Jury duty": "You" }
const R_H = 50
const R_STEP = R_H + 4
const RY = 30
const LEAD = 1500
const SLIDE = 900
// The game's slide curve, cubic-bezier(.45, 0, .2, 1).
function bezier(p) {
  const x1 = 0.45, y1 = 0, x2 = 0.2, y2 = 1
  let lo = 0, hi = 1, u = p
  for (let k = 0; k < 20; k++) {
    u = (lo + hi) / 2
    const x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u
    if (x < p) lo = u; else hi = u
  }
  return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u
}
const points = off => [4, 3, 2, 1, 0][off]
function OffBy({ word, shown }) {
  const off = Math.abs(TRUTH.indexOf(word) - GUESS.indexOf(word))
  const pts = points(off)
  const dim = { fontWeight: 600, opacity: 0.75 }
  const strong = c => ({ fontWeight: 900, color: c })
  return (
    <div style={{ marginTop: 3, fontSize: 11, whiteSpace: "nowrap", visibility: shown ? "visible" : "hidden" }}>
      {off === 0 ? <span style={strong(GOOD)}>Spot on</span> : <><span style={dim}>Off by </span><span style={strong()}>{off}</span></>}
      <span style={dim}> • </span><span style={strong(off === 0 ? GOOD : undefined)}>{pts}</span><span style={dim}>{pts === 1 ? " point" : " points"}</span>
      <span style={dim}> • by </span><span style={strong()}>{BY[word]}</span>
    </div>
  )
}
const step12 = {
  text: "Then the real ranking is revealed.", ms: 3400,
  scene: t => {
    const start = 300
    const sliding = t >= start + LEAD
    const p = bezier(clamp01((t - start - LEAD) / SLIDE))
    const landed = t >= start + LEAD + SLIDE
    return (
      <Group t={t} face={landed ? "happy" : "think"}>
        <EndLabel x={GL} y={RY - 18}>FIRST</EndLabel>
        {TRUTH.map((_, i) => <div key={i} style={{ position: "absolute", left: GL, top: RY + i * R_STEP, width: 30, height: R_H, background: DARK, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 900, zIndex: 7 }}>{i + 1}</div>)}
        {GUESS.map(word => {
          const y = lerp(GUESS.indexOf(word), TRUTH.indexOf(word), sliding ? p : 0)
          return (
            <Row key={word} x={GL + 34} y={RY + y * R_STEP} w={GW - 34} h={R_H} word={word} handle={false} shadow={sliding && !landed ? 1 : 0}>
              <OffBy word={word} shown={landed} />
            </Row>
          )
        })}
        <EndLabel x={GL} y={RY + 5 * R_STEP + 2}>WORST</EndLabel>
      </Group>
    )
  },
}

export default {
  bg: BG,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10, step11, step12],
}
