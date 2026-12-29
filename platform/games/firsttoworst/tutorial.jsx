// First to Worst's How to Play: 12 tap-through screens. Screens 1-8 are you
// (writing words for others, then ranking the five you're dealt); 9-12 are
// the others rebuilding your ranking on one shared list while you keep
// quiet. You sit top right throughout; the others cluster bottom left. The look copies the real screens: five stacked text boxes over
// a Submit footer; the ranking list of full-width rows (number box, word,
// drag handle) between FIRST and WORST with Lock it in; and the real reveal,
// every word sliding at once from the group's order to the real one, then
// each one's "Off by" line.
import { Clip, Hand, Face, Crew, MockButton, Caret, PLAYER, ALONE, CREW, AREA, restOf } from "../../app/components/tutorial/pieces.jsx"
import { prog, glove, plan, everyoneTaps, doneBy, typed, typedEnd, easeBack, easeOut, lerp, clamp01 } from "../../app/components/tutorial/motion.js"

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
function Row({ x, y, w, n, word, held = 0, handle = 1, h = ROW_H, children, shadow = 0 }) {
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, display: "flex", gap: 4, zIndex: held ? 25 : 8 }}>
      {n != null && <div style={{ width: 30, flexShrink: 0, background: DARK, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 900 }}>{n}</div>}
      <div style={{ position: "relative", flex: 1, minWidth: 0, background: held ? BRIGHT : PANEL, color: "#FFFFFF", padding: "0 12px", display: "flex", flexDirection: "column", justifyContent: "center",
        boxShadow: held || shadow ? `0 6px 16px rgba(0,0,0,${0.35 * Math.max(held, shadow)})` : "none" }}>
        <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.15, whiteSpace: "nowrap" }}>{word}</div>
        {children}
      </div>
      {/* The handle's box stays when it fades, so the row never changes width. */}
      <div style={{ width: 34, flexShrink: 0, background: WL, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 900, opacity: handle }}>≡</div>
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

// ─── You (screens 1-8) ────────────────────────────────────────────────────

const L = AREA.x
const W = AREA.w
const FOOT_Y = 308
const YOU_REST = restOf(ALONE)

const FOR = ["Sam", "Dan", "Mia", "Leo", "Ava"]
const MINE = ["Sunshine", "Mold", "Stapler", "Jazz", "Tax day"]
const BOX_Y = i => 26 + i * 52

function Solo({ children, footer, g }) {
  return (
    <>
      {children}
      {footer}
      <Face {...ALONE} player={PLAYER.you} label="You" />
      {g && <Hand player={PLAYER.you} {...g} />}
    </>
  )
}
const footerBtn = (label, enabled, pressed = 0) => (
  <MockButton x={AREA.cx} y={FOOT_Y} w={W} h={38} bg={BTN} ink={BTN_INK} label={label} size={15} shown={enabled ? 1 : 0.4} pressed={pressed} />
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
  text: "You write words for other players.", ms: 900,
  scene: t => <Solo footer={footerBtn("Submit", false)}><div style={{ opacity: prog(t, 0, 500) }}><Boxes t={t} texts={[]} /></div></Solo>,
}

const typingStep = (text, k) => ({
  text, ms: typedEnd(MINE[k], 300, TYPE) + 700,
  scene: t => {
    const texts = MINE.slice(0, k).concat([typed(MINE[k], t, 300, TYPE)])
    return <Solo footer={footerBtn("Submit", false)}><Boxes t={t} texts={texts} caret={k} /></Solo>
  },
})
const TYPE = 65
const step2 = typingStep("They can be good words.", 0)
const step3 = typingStep("Or they can be bad words.", 1)
const step4 = typingStep("Or they can be totally random.", 2)

const S5_JAZZ = 300
const S5_TAX = typedEnd(MINE[3], S5_JAZZ, TYPE) + 150
const S5_TAP = typedEnd(MINE[4], S5_TAX, TYPE) + 600
const S5P = plan(YOU_REST, [{ tap: { x: AREA.cx + 20, y: FOOT_Y + 4 }, at: S5_TAP }])
const step5 = {
  text: "When you're done, submit.", ms: S5P.done,
  scene: t => {
    const texts = [...MINE.slice(0, 3), typed(MINE[3], t, S5_JAZZ, TYPE), typed(MINE[4], t, S5_TAX, TYPE)]
    const caret = t < S5_TAX ? 3 : t < S5_TAP - 300 ? 4 : null
    const g = glove(t, { ...S5P, from: S5_TAP - 700 })
    return <Solo g={g} footer={footerBtn("Submit", t > S5_TAX + 400, g.press)}><Boxes t={t} texts={texts} caret={caret} /></Solo>
  },
}

// The five you're dealt, as they come, then your order.
const DEALT = ["Pizza", "Socks", "Traffic", "Electricity", "Rom-coms"]
const LIST_Y = 40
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
  text: "You get five words written by other players.", ms: 1800,
  scene: t => {
    const out = prog(t, 200, 600)
    const into = prog(t, 700, 650, easeOut)
    return (
      <Solo footer={footerBtn(into > 0.5 ? "Lock it in" : "Submit", into > 0.5)}>
        <Clip>
        {out < 1 && <Boxes t={t} texts={MINE} dx={-340 * out} />}
        {into > 0 && <RankScreen t={t} rows={DEALT.map((word, i) => ({ word, i, dy: 0, n: i + 1 }))} dx={340 * (1 - into)} />}
        </Clip>
      </Solo>
    )
  },
}

// Screen 7: Electricity to the top, then Rom-coms up to third. The hand
// holds a row by its drag handle, just below and right of the handle's middle.
const handle = i => ({ x: L + W - 17 + 4, y: rowY(i) + ROW_H / 2 + 7 })
const S7_MOVES = [
  { word: "Electricity", from: 3, to: 0, at: 700, dur: 1000 },
  { word: "Rom-coms", from: 4, to: 2, at: 2500, dur: 800 },
]
const S7P = plan(YOU_REST, S7_MOVES.map(m => ({ from: handle(m.from), to: handle(m.to), at: m.at, dur: m.dur })))
const RANKED = ["Electricity", "Pizza", "Rom-coms", "Socks", "Traffic"]
const step7 = {
  text: "Drag them in order from first to worst. It's your own opinion.", ms: S7P.done,
  scene: t => {
    const g = glove(t, { ...S7P, from: 150 })
    return <Solo g={g} footer={footerBtn("Lock it in", true)}><RankScreen t={t} rows={listAt(t, DEALT, S7_MOVES)} /></Solo>
  },
}

const S8_TAP = 700
const S8P = plan(YOU_REST, [{ tap: { x: AREA.cx + 20, y: FOOT_Y + 4 }, at: S8_TAP }])
const waiting = shown => (
  <div style={{ position: "absolute", left: L, top: 40, width: W, color: "#FFFFFF", opacity: clamp01(shown), zIndex: 7 }}>
    <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.5, marginBottom: 10 }}>You're in. Waiting for the others.</div>
    <div style={{ fontSize: 14, fontWeight: 600, opacity: 0.75, lineHeight: 1.5 }}>No peeking at anyone else's phone!</div>
  </div>
)
const step8 = {
  text: "Lock it in, and keep it secret.", ms: S8P.done,
  scene: t => {
    const g = glove(t, { ...S8P, from: 150 })
    const locked = t >= S8_TAP + 150
    return (
      <Solo g={g} footer={locked ? null : footerBtn("Lock it in", true, g.press)}>
        {!locked && <RankScreen t={t} rows={RANKED.map((word, i) => ({ word, i, dy: 0, n: i + 1 }))} />}
        {locked && waiting(prog(t, S8_TAP + 150, 300))}
      </Solo>
    )
  },
}

// ─── The group (screens 9-12) ─────────────────────────────────────────────

// The guessers are the other three. You ranked this list, so you sit out,
// shushing.
const TEAM = [{ player: PLAYER.coral }, { player: PLAYER.blue }, { player: PLAYER.violet }]
const REST = CREW.map(restOf)
function Group({ t, youFace = "shush", children, ...crew }) {
  return (
    <>
      {children}
      <Crew t={t} players={TEAM} {...crew} />
      <Face {...ALONE} player={PLAYER.you} face={youFace} label="You" />
    </>
  )
}

// Your five words, in the order the group starts from.
const SHARED = ["Traffic", "Socks", "Electricity", "Pizza", "Rom-coms"]
function SharedList({ rows, shown = 1 }) {
  return (
    <div style={{ position: "absolute", inset: 0, opacity: clamp01(shown) }}>
      <EndLabel x={L} y={LIST_Y - 18}>FIRST</EndLabel>
      {rows.map(r => <Row key={r.word} x={L} y={rowY(r.i) + r.dy} w={W} n={r.n} word={r.word} held={r.held} />)}
      <EndLabel x={L} y={rowY(5) + 2}>WORST</EndLabel>
    </div>
  )
}
const still = list => list.map((word, i) => ({ word, i, dy: 0, n: i + 1, held: 0 }))

const step9 = {
  text: "Now the group works on your ranking.", ms: 2400,
  scene: t => (
    <>
      {waiting(1 - prog(t, 200, 300))}
      <Group t={t} face="happy" youFace={t < 2000 ? "happy" : "shush"} shown={[0, 1, 2].map(i => prog(t, 1000 + i * 160, 300, easeBack))}>
        <SharedList rows={still(SHARED)} shown={prog(t, 550, 400)} />
      </Group>
    </>
  ),
}

const S10_MOVES = [
  { word: "Electricity", from: 2, to: 0, at: 700, dur: 900, who: 0 },
  { word: "Traffic", from: 1, to: 4, at: 2300, dur: 1000, who: 2 },
]
const S10P = REST.map((rest, i) => plan(rest, S10_MOVES.filter(x => x.who === i).map(x => ({ from: handle(x.from), to: handle(x.to), at: x.at, dur: x.dur }))))
const GUESS = ["Electricity", "Socks", "Pizza", "Rom-coms", "Traffic"]
const step10 = {
  text: "They work together to guess the order you chose.", ms: doneBy(...S10P),
  scene: t => (
    <Group t={t} hands={S10P.map(p => glove(t, { ...p, from: 150 }))}>
      <SharedList rows={listAt(t, SHARED, S10_MOVES)} />
    </Group>
  ),
}

const S11P = everyoneTaps(REST, { x: AREA.cx, y: FOOT_Y }, 700)
const step11 = {
  text: "When they're all happy with the list, they tap Ready.", ms: doneBy(...S11P),
  scene: t => {
    const hands = S11P.map(p => glove(t, { ...p, from: 150 }))
    return (
      <Group t={t} hands={hands}>
        <SharedList rows={still(GUESS)} />
        <MockButton x={AREA.cx} y={FOOT_Y} w={W} h={38} bg={BTN} ink={BTN_INK} label="Ready" size={15} pressed={Math.max(...hands.map(h => h.press))} />
      </Group>
    )
  },
}

// Screen 12: the reveal as the game plays it. The group's order for 1.5 s,
// then every word slides at once to its real spot (900 ms), then each
// shows how far off the group was, its points and who wrote it.
const TRUTH = RANKED
const BY = { Electricity: "Ava", Pizza: "Leo", "Rom-coms": "Sam", Socks: "Mia", Traffic: "Dan" }
// The same list as screens 9-11, in the same place: only the handles and
// Ready fade out before the words slide.
const R_H = ROW_H
const R_STEP = STEP
const RY = LIST_Y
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
    // It takes no room until it opens, so the words sit as they did on screen 11.
    <div style={{ height: 16 * shown, overflow: "hidden", opacity: shown, fontSize: 11, lineHeight: "16px", whiteSpace: "nowrap" }}>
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
      <Group t={t} face={landed ? "happy" : "think"} youFace={landed ? "happy" : "shush"}>
        <EndLabel x={L} y={RY - 18}>FIRST</EndLabel>
        {TRUTH.map((_, i) => <div key={i} style={{ position: "absolute", left: L, top: RY + i * R_STEP, width: 30, height: R_H, background: DARK, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 900, zIndex: 7 }}>{i + 1}</div>)}
        {GUESS.map(word => {
          const y = lerp(GUESS.indexOf(word), TRUTH.indexOf(word), sliding ? p : 0)
          return (
            <Row key={word} x={L + 34} y={RY + y * R_STEP} w={W - 34} h={R_H} word={word} handle={1 - prog(t, 100, 300)} shadow={sliding && !landed ? 1 : 0}>
              <OffBy word={word} shown={prog(t, start + LEAD + SLIDE, 300)} />
            </Row>
          )
        })}
        <EndLabel x={L} y={RY + 5 * R_STEP + 2}>WORST</EndLabel>
        <MockButton x={AREA.cx} y={FOOT_Y} w={W} h={38} bg={BTN} ink={BTN_INK} label="Ready" size={15} shown={1 - prog(t, 100, 300)} />
      </Group>
    )
  },
}

export default {
  bg: BG, dark: DARK, btn: BTN, btnInk: BTN_INK,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10, step11, step12],
}
