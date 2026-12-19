// Exquisite Corpse's How to Play: 8 tap-through screens following your
// drawing around the room. You start it (a head in a top hat) and fold it;
// Mia carries it on from the strip below your fold (a striped sweater), Dan
// from hers (chicken legs) and Leo from his (roller skates). Then you reveal
// it layer by layer, stitched at the folds, and save it. You sit top right;
// the others cluster bottom left. Each artist draws in their own ink, and
// their hand is their player color. Only one person draws on your drawing
// at a time, so until the reveal only that round's artist is shown, each in
// their own spot, and you're not shown: you can't see what they draw.
// The look copies the real drawing screen: a white canvas with the dashed
// fold line and its "≡ Fold" tab, the Draw / Erase / Fill tools and the
// color swatches, over Done drawing; and the real reveal, each layer added
// under the last, overlapping it by the strip.
import { at, Hand, Face, Crew, MockButton, PLAYER, ALONE, CREW, AREA, restOf } from "../../app/components/tutorial/pieces.jsx"
import { prog, glove, plan, doneBy, easeOut, easeBack, clamp01 } from "../../app/components/tutorial/motion.js"

const BG = "#1A3A5C"
const DARK = "#0E2438"
const WL = "#276994"
const BTN = "#FBDF54"
const BTN_INK = "#000000"
const WHITE = "#FFFFFF"

const L = AREA.x
const W = AREA.w
const CAN = { x: L, y: 20, w: W, h: 190 }
const FOOT_Y = 312

// ─── The drawing ──────────────────────────────────────────────────────────
// Strokes are point lists in the coordinates of the whole stitched drawing:
// layer k's canvas shows y from TOP[k] to TOP[k] + CAN.h.

const line = (...pts) => pts
const circle = (cx, cy, r, n = 28) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.sin((i / n) * 2 * Math.PI), cy - r * Math.cos((i / n) * 2 * Math.PI)])
const quad = (a, c, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n
  return [(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]]
})
const shift = (pts, dy) => pts.map(([x, y]) => [x, y + dy])

// Where each fold ends up, in the layer's own canvas, and so where each
// layer starts in the whole drawing.
const FOLD = [140, 140, 125]
const TOP = [0, 140, 280, 405]
const FOLD_START = 160

const ARTISTS = [
  { player: PLAYER.you, name: "You", ink: "#1A1A1A" },
  { player: PLAYER.coral, name: "Mia", ink: "#E53935" },
  { player: PLAYER.blue, name: "Dan", ink: "#1E88E5" },
  { player: PLAYER.violet, name: "Leo", ink: "#8E24AA" },
]

const LAYERS = [
  [ // You: a head in a top hat, the neck running on below the fold.
    line([80, 48], [170, 48]),
    line([98, 48], [98, 14], [152, 14], [152, 48]),
    circle(125, 87, 35),
    circle(111, 80, 3, 10),
    circle(139, 80, 3, 10),
    quad([106, 98], [125, 116], [144, 98]),
    line([114, 121], [112, 180]),
    line([136, 121], [138, 180]),
  ],
  [ // Mia: a striped sweater with arms, and the tops of two legs.
    line([112, 40], [78, 52], [70, 150], [180, 150], [172, 52], [138, 40]),
    line([73, 85], [177, 85]),
    line([71, 118], [179, 118]),
    line([78, 56], [38, 110]),
    line([172, 56], [212, 110]),
    line([102, 150], [102, 184]),
    line([148, 150], [148, 184]),
  ],
  [ // Dan: chicken legs.
    line([102, 44], [96, 120]),
    line([148, 44], [154, 120]),
    line([80, 138], [96, 120], [112, 138]),
    line([96, 120], [96, 142]),
    line([138, 138], [154, 120], [170, 138]),
    line([154, 120], [154, 142]),
  ],
  [ // Leo: roller skates.
    line([72, 20], [120, 20], [120, 36], [72, 36], [72, 20]),
    line([130, 20], [178, 20], [178, 36], [130, 36], [130, 20]),
    circle(82, 44, 6, 14),
    circle(110, 44, 6, 14),
    circle(140, 44, 6, 14),
    circle(168, 44, 6, 14),
  ],
].map((strokes, k) => strokes.map(pts => shift(pts, TOP[k])))

const lengthOf = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0)
// The first fraction p of a stroke, and the point where it ends.
function partial(pts, p) {
  if (p >= 1) return { pts, end: pts.at(-1) }
  let left = lengthOf(pts) * p
  const out = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]]
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (d >= left) {
      const e = [a[0] + ((b[0] - a[0]) * left) / (d || 1), a[1] + ((b[1] - a[1]) * left) / (d || 1)]
      out.push(e)
      return { pts: out, end: e }
    }
    out.push(b)
    left -= d
  }
  return { pts: out, end: pts.at(-1) }
}

// A hand drawing a layer: each stroke at an even speed, lifting between
// them. `view` is the canvas it's drawn on (which layer's), so the fingertip
// lands on the stage. Returns what glove() takes plus each stroke's times.
function drawPlan(rest, k, start, speed = 0.3) {
  const toStage = ([x, y]) => ({ x: CAN.x + x, y: CAN.y + y - TOP[k] })
  const path = [[0, rest]]
  const holds = []
  const times = []
  let t = start
  let prev = rest
  for (const pts of LAYERS[k]) {
    const dur = lengthOf(pts) / speed
    path.push([t - 260, prev])
    for (let s = 0; s <= dur; s += 24) path.push([t + s, toStage(partial(pts, s / dur).end)])
    path.push([t + dur, toStage(pts.at(-1))])
    holds.push([t, t + dur])
    times.push([t, t + dur])
    prev = toStage(pts.at(-1))
    t += dur + 300
  }
  const end = t - 300 + 120
  return { path, holds, taps: [], to: end, done: end + 450, times }
}

// The strokes of layers 0..k, each drawn as far as `progress(k, i)` says.
function Ink({ upTo, progress = () => 1 }) {
  const out = []
  for (let k = 0; k <= upTo; k++) {
    LAYERS[k].forEach((pts, i) => {
      const p = progress(k, i)
      if (p <= 0) return
      out.push(<polyline key={`${k}-${i}`} points={partial(pts, p).pts.map(q => q.join(",")).join(" ")} fill="none" stroke={ARTISTS[k].ink} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />)
    })
  }
  return out
}

// One canvas: layer k's view of the drawing, with its fold line. While it's
// passed on, the part above the fold folds up into it (`away`) and the strip below
// slides to the top (`slide`).
function Canvas({ k, upTo = k, progress, fold = null, away = 0, slide = 0 }) {
  const svg = top => (
    <svg width={CAN.w} height={CAN.h} viewBox={`0 ${TOP[k]} ${CAN.w} ${CAN.h}`} style={{ position: "absolute", left: 0, top, display: "block" }}>
      <Ink upTo={upTo} progress={progress} />
    </svg>
  )
  const passing = away > 0 || slide > 0
  const f = FOLD[k]
  return (
    // While it's passed on the canvas itself is see-through, so the page
    // shows behind the fold; only the paper is white.
    <div style={{ position: "absolute", left: CAN.x, top: CAN.y, width: CAN.w, height: CAN.h, background: passing ? "transparent" : WHITE, overflow: "hidden", zIndex: 7 }}>
      {!passing ? svg(0) : (
        <>
          <div style={{ position: "absolute", left: 0, top: 0, width: CAN.w, height: f, overflow: "hidden", transformOrigin: "50% 100%",
            transform: `scaleY(${1 - away})`, background: WHITE }}>{svg(0)}
            {/* It darkens as it folds under, like paper turning away. */}
            <div style={{ position: "absolute", inset: 0, background: DARK, opacity: 0.5 * away }} /></div>
          <div style={{ position: "absolute", left: 0, top: f - f * slide, width: CAN.w, height: CAN.h - f, overflow: "hidden", background: WHITE }}>{svg(-f)}</div>
          {/* The next player's fresh paper unrolls under the strip as it rises. */}
          <div style={{ position: "absolute", left: 0, top: CAN.h - f * slide - 1, width: CAN.w, height: slide > 0 ? f * slide + 1 : 0, background: WHITE }} />
        </>
      )}
      {fold != null && !passing && (
        <>
          <div style={{ position: "absolute", left: 0, top: fold - 1, width: CAN.w, borderTop: `2px dashed ${DARK}` }} />
          <div style={{ position: "absolute", right: 0, top: fold - 11, width: 54, height: 22, background: DARK, color: WHITE, fontSize: 11, fontWeight: 800,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>≡ Fold</div>
        </>
      )}
    </div>
  )
}
const tabAt = y => ({ x: CAN.x + CAN.w - 27, y: CAN.y + y })
// The hand holds the tab just below and right of its middle.
const TAB_GRAB = { x: 6, y: 5 }

// The real tools under the canvas: Draw (on), Erase, Fill, and a row of
// colors, the artist's own ink picked.
function Tools({ k }) {
  const tool = (label, x, on) => (
    <div style={{ position: "absolute", left: x, top: 218, width: 40, height: 32, background: on ? BTN : WL, color: on ? BTN_INK : WHITE, fontSize: 10, fontWeight: 800,
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 7 }}>{label}</div>
  )
  const COLORS = ["#1A1A1A", "#7A7A7A", "#E53935", "#FB8C00", "#FDD835", "#43A047", "#1E88E5", "#8E24AA", "#F8BBD0", "#FFFFFF"]
  return (
    <>
      {tool("Draw", L, true)}{tool("Erase", L + 44, false)}{tool("Fill", L + 88, false)}
      {COLORS.map((c, i) => (
        <div key={c} style={{ position: "absolute", left: L + i * 25, top: 258, width: 21, height: 21, boxSizing: "border-box", background: c, zIndex: 7,
          border: c === ARTISTS[k].ink ? `2px solid ${BTN}` : `1px solid ${DARK}` }} />
      ))}
    </>
  )
}
const footer = (label, { shown = 1, pressed = 0 } = {}) => (
  <MockButton x={AREA.cx} y={FOOT_Y} w={W} h={38} bg={BTN} ink={BTN_INK} label={label} size={15} shown={shown} pressed={pressed} />
)

const TEAM = [{ player: PLAYER.coral, label: "Mia" }, { player: PLAYER.blue, label: "Dan" }, { player: PLAYER.violet, label: "Leo" }]
const REST = CREW.map(restOf)
const YOU_REST = restOf(ALONE)
function Scene({ t, children, hands = [], you, youFace = "happy", youShown = 1, crew = [0, 0, 0], face = "think" }) {
  return (
    <>
      {children}
      <Crew t={t} players={TEAM} face={face} shown={crew} hands={hands} />
      <Face {...ALONE} player={PLAYER.you} face={youFace} label="You" shown={youShown} />
      {you && <Hand player={PLAYER.you} {...you} />}
    </>
  )
}
const ALL = [1, 1, 1]
const strokeP = (plan_, i, t) => clamp01((t - plan_.times[i][0]) / (plan_.times[i][1] - plan_.times[i][0]))

// ─── Starting yours (screens 1-3) ─────────────────────────────────────────

const S1P = drawPlan(YOU_REST, 0, 600)
const step1 = {
  text: "Everyone starts their own drawing.", ms: S1P.done,
  scene: t => {
    const g = glove(t, { ...S1P, from: 150 })
    const any = t > S1P.times[0][0]
    return (
      <Scene t={t} you={g}>
        <Canvas k={0} fold={FOLD_START} progress={(_, i) => strokeP(S1P, i, t)} />
        <Tools k={0} />
        {footer(any ? "Done drawing" : "Draw something first", { shown: any ? 1 : 0.4 })}
      </Scene>
    )
  },
}

// Fold a layer: the hand drags the tab from where it starts to FOLD[k].
const foldPlan = (rest, k, start, dur = 800) => plan(rest, [{ from: tabAt(FOLD_START), to: tabAt(FOLD[k]), at: start, dur }], TAB_GRAB)
const foldAt = (t, p, g) => {
  const [down, up] = p.holds[0]
  if (t < down) return FOLD_START
  if (t <= up) return g.y - TAB_GRAB.y - CAN.y
  return p.holds.length ? FOLD[p.k] : FOLD_START
}
const S2P = { ...foldPlan(YOU_REST, 0, 700, 900), k: 0 }
const step2 = {
  text: "Then drag the fold line. The next player only sees what's below it.", ms: S2P.done,
  scene: t => {
    const g = glove(t, { ...S2P, from: 150 })
    return (
      <Scene t={t} you={g}>
        <Canvas k={0} fold={foldAt(t, S2P, g)} />
        <Tools k={0} />
        {footer("Done drawing")}
      </Scene>
    )
  },
}

const S3_TAP = 700
const S3P = plan(YOU_REST, [{ tap: { x: AREA.cx + 26, y: FOOT_Y + 5 }, at: S3_TAP }])
const step3 = {
  text: "Tap Done drawing when you're finished.", ms: S3P.done,
  scene: t => {
    const g = glove(t, { ...S3P, from: 150 })
    return (
      <Scene t={t} you={g}>
        <Canvas k={0} fold={FOLD[0]} />
        <Tools k={0} />
        {footer("Done drawing", { pressed: g.press })}
      </Scene>
    )
  },
}

// ─── Around the room (screens 4-6) ────────────────────────────────────────

// Passing layer k on: the top turns away, then the strip slides up.
const PASS = 1100
const passing = (t, start) => ({ away: prog(t, start, 450), slide: prog(t, start + 500, 500) })

const S4_AT = 300
const step4 = {
  text: "Your drawing is passed on, folded so only that strip shows.", ms: S4_AT + PASS + 900,
  scene: t => {
    const p = passing(t, S4_AT)
    const done = t >= S4_AT + PASS
    return (
      <Scene t={t} crew={[prog(t, S4_AT + PASS, 300, easeBack), 0, 0]} face="happy" youShown={1 - prog(t, S4_AT + PASS - 250, 300)}>
        {done ? <Canvas k={1} upTo={0} /> : <Canvas k={0} {...p} />}
        <Tools k={done ? 1 : 0} />
        {footer("Draw something first", { shown: done ? 0.4 : 1 - 0.6 * prog(t, S4_AT, 300) })}
      </Scene>
    )
  },
}

const S5P = drawPlan(REST[0], 1, 600)
const step5 = {
  text: "The next player carries it on below the strip, without seeing the rest.", ms: S5P.done,
  scene: t => {
    const g = glove(t, { ...S5P, from: 150 })
    const any = t > S5P.times[0][0]
    return (
      <Scene t={t} crew={[1, 0, 0]} hands={[g]} youShown={0}>
        <Canvas k={1} progress={(k, i) => (k === 0 ? 1 : strokeP(S5P, i, t))} />
        <Tools k={1} />
        {footer(any ? "Done drawing" : "Draw something first", { shown: any ? 1 : 0.4 })}
      </Scene>
    )
  },
}

// Screen 6: Mia folds and passes it on; Dan adds legs and folds; Leo adds
// skates (the last layer has no fold).
const S6 = (() => {
  const miaFold = { ...foldPlan(REST[0], 1, 600, 650), k: 1 }
  const pass1 = miaFold.to + 150
  const danDraw = drawPlan(REST[1], 2, pass1 + PASS + 300, 0.42)
  const danFold = { ...foldPlan({ x: CAN.x + 154, y: CAN.y + 142 - TOP[2] + TOP[2] }, 2, danDraw.to + 300, 650), k: 2 }
  const pass2 = danFold.to + 150
  const leoDraw = drawPlan(REST[2], 3, pass2 + PASS + 300, 0.42)
  // Dan's hand carries on from his drawing to the fold tab.
  const danPath = [...danDraw.path, ...danFold.path.slice(1)]
  const dan = { path: danPath, holds: [...danDraw.holds, ...danFold.holds], taps: [], to: danFold.to }
  return { miaFold, pass1, danDraw, danFold, dan, pass2, leoDraw, done: leoDraw.done }
})()
const step6 = {
  text: "It goes around until everyone has added to every drawing.", ms: S6.done,
  scene: t => {
    const mia = glove(t, { ...S6.miaFold, from: 150 })
    const dan = glove(t, { ...S6.dan, from: S6.danDraw.times[0][0] - 600 })
    const leo = glove(t, { ...S6.leoDraw, from: S6.leoDraw.times[0][0] - 600 })
    const { miaFold, pass1, danDraw, danFold, pass2, leoDraw } = S6
    let canvas, k
    if (t < pass1) { k = 1; canvas = <Canvas k={1} fold={foldAt(t, miaFold, mia)} /> }
    else if (t < pass1 + PASS) { k = 1; canvas = <Canvas k={1} {...passing(t, pass1)} /> }
    else if (t < pass2) {
      k = 2
      canvas = <Canvas k={2} fold={t > danDraw.to ? foldAt(t, danFold, dan) : FOLD_START} progress={(j, i) => (j < 2 ? 1 : strokeP(danDraw, i, t))} />
    }
    else if (t < pass2 + PASS) { k = 2; canvas = <Canvas k={2} {...passing(t, pass2)} /> }
    else { k = 3; canvas = <Canvas k={3} progress={(j, i) => (j < 3 ? 1 : strokeP(leoDraw, i, t))} /> }
    // Each artist leaves as their fold goes, and the next one arrives.
    const crew = [
      1 - prog(t, pass1, 300),
      Math.min(prog(t, pass1 + PASS - 300, 300, easeBack), 1 - prog(t, pass2, 300)),
      prog(t, pass2 + PASS - 300, 300, easeBack),
    ]
    return (
      <Scene t={t} crew={crew} hands={[mia, dan, leo]} youShown={0}>
        {canvas}
        <Tools k={k} />
        {footer("Done drawing")}
      </Scene>
    )
  },
}

// ─── The reveal (screens 7-8) ─────────────────────────────────────────────

// The whole drawing, scaled to fit, each layer under the last.
const TOTAL = TOP[3] + CAN.h
const SCALE = 274 / TOTAL
const SHEET = { w: CAN.w * SCALE, h: TOTAL * SCALE, x: AREA.cx - (CAN.w * SCALE) / 2, y: 20 }
function Stitched({ shownOf }) {
  return (
    <>
      <div style={{ position: "absolute", left: SHEET.x, top: SHEET.y, width: SHEET.w, height: SHEET.h, background: WHITE, opacity: 0.12, zIndex: 6 }} />
      {ARTISTS.map((a, k) => {
        const s = shownOf(k)
        if (s <= 0) return null
        const y0 = SHEET.y + TOP[k] * SCALE
        const nextTop = k < 3 ? TOP[k + 1] : TOTAL
        return (
          <div key={k} style={{ opacity: s }}>
            <div style={{ position: "absolute", left: SHEET.x, top: y0 - 6 * (1 - s), width: SHEET.w, height: CAN.h * SCALE, background: WHITE, zIndex: 7 + k, overflow: "hidden" }}>
              <svg width={SHEET.w} height={CAN.h * SCALE} viewBox={`0 ${TOP[k]} ${CAN.w} ${CAN.h}`} style={{ display: "block" }}>
                {/* Each layer's image includes the strip it was drawn under. */}
                <Ink upTo={k} />
              </svg>
            </div>
            <div style={{ position: "absolute", right: 340 - SHEET.x + 8, top: SHEET.y + ((TOP[k] + nextTop) / 2) * SCALE - 14, textAlign: "right", whiteSpace: "nowrap", zIndex: 7 }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: a.player.hand }}>{a.name}</div>
              <div style={{ fontSize: 10, fontWeight: 600, color: WHITE, opacity: 0.75 }}>added this</div>
            </div>
          </div>
        )
      })}
    </>
  )
}

const S7_TAPS = [700, 1500, 2300, 3100]
const S7P = plan(YOU_REST, S7_TAPS.map(at => ({ tap: { x: AREA.cx + 30, y: FOOT_Y + 5 }, at })))
const step7 = {
  text: "Then you reveal your drawing to the group, one layer at a time.", ms: S7P.done + 500,
  scene: t => {
    const g = glove(t, { ...S7P, from: 150 })
    const n = S7_TAPS.filter(a => t >= a + 60).length
    const label = n === 0 ? "Reveal the first layer" : n < 4 ? "Reveal the next layer" : "Next drawing"
    const all = t >= S7_TAPS[3] + 400
    return (
      <Scene t={t} you={g} crew={[prog(t, 150, 300, easeBack), prog(t, 310, 300, easeBack), 1]} youShown={prog(t, 150, 300, easeBack)} face={all ? "laugh" : "think"} youFace={all ? "laugh" : "happy"}>
        <Stitched shownOf={k => prog(t, S7_TAPS[k] + 60, 300, easeOut)} />
        {footer(label, { pressed: g.press })}
      </Scene>
    )
  },
}

const S8_TAP = 800
const S8P = plan(YOU_REST, [{ tap: { x: AREA.cx + 30, y: FOOT_Y + 5 }, at: S8_TAP }])
const step8 = {
  text: "At the end, save the drawings you love.", ms: S8P.done + 300,
  scene: t => {
    const g = glove(t, { ...S8P, from: 150 })
    const saved = t >= S8_TAP + 300
    return (
      <Scene t={t} you={g} crew={ALL} face="laugh" youFace="laugh">
        <Stitched shownOf={() => 1} />
        {footer(saved ? "Saved ✓" : "Save image", { pressed: g.press, shown: saved ? 0.7 : 1 })}
      </Scene>
    )
  },
}

export default {
  bg: BG, dark: DARK, btn: BTN, btnInk: BTN_INK,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8],
}
