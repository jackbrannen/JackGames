// So Clover's How to Play: 18 tap-through screens. Screens 1-10 are your
// own phone (arranging and cluing your board); 11-18 are your team solving
// it around one shared board while you keep quiet. The board, cards and
// strips copy Clover.jsx's look: white cards with a word on every edge,
// dark green clue strips, yellow clues, a green ↻ to turn a card, and the
// green and red rings the real check draws one card at a time.
import { at, Glove, Smiley, Pulse, Caret, Phone, MockButton, PLAYER, PHONE } from "../../app/components/tutorial/pieces.jsx"
import { prog, typed, typedEnd, glove, carried, plan, easeBack, easeOut, lerp, clamp01 } from "../../app/components/tutorial/motion.js"

const BG = "#2C8654"
const DARK = "#1C5E39"
const CLUE = "#FFE38A"
const INK = "#2A1A0A"
const DIM = "#B8B8B8"
const TURN = "#22C55E"
const RIGHT = "#22C55E"
const WRONG = "#F04F52"

// Words on each card, as [top, right, bottom, left] when it's turned the
// right way. The answer: A top-left, B top-right, C bottom-right, D
// bottom-left, which pairs Moon + Travel, Cheese + Snap, Mountain + Hot and
// Green + Stack.
const WORDS = {
  A: ["Moon", "Piano", "Ghost", "Stack"],
  B: ["Travel", "Cheese", "Robot", "Garden"],
  C: ["Pencil", "Snap", "Mountain", "Tiger"],
  D: ["Candle", "Bubble", "Hot", "Green"],
}
const CLUES = ["Rocket", "Mousetrap", "Volcano", "Money"]
const wordAt = (card, rot, edge) => WORDS[card][(edge - rot + 8) % 4]
// The edges of each spot (0 top-left, clockwise) that face a strip.
const OUTER = [[0, 3], [0, 1], [1, 2], [2, 3]]
// Each strip (0 top, clockwise) and the [spot, edge] of the two words facing it.
const LEAF = [[[0, 0], [1, 0]], [[1, 1], [2, 1]], [[2, 2], [3, 2]], [[3, 3], [0, 3]]]

const CS = 76
const ST = 24
const BY = 30
const POOL_Y = 272
const SMALL = 62
const SOLO = PHONE.cx
const GROUP = 170

function geo(cx) {
  const bx = cx - CS - ST
  const slot = p => ({ x: bx + ST + CS / 2 + (p === 1 || p === 2 ? CS : 0), y: BY + ST + CS / 2 + (p >= 2 ? CS : 0) })
  const pool = i => ({ x: cx + [-102, -34, 34, 102][i], y: POOL_Y })
  const center = { x: cx, y: BY + CS + ST }
  // Strip s as a box: center and size.
  const strip = s => [
    { x: cx, y: BY + ST / 2, w: 2 * CS, h: ST },
    { x: bx + 2 * CS + ST * 1.5, y: center.y, w: ST, h: 2 * CS },
    { x: cx, y: BY + 2 * CS + ST * 1.5, w: 2 * CS, h: ST },
    { x: bx + ST / 2, y: center.y, w: ST, h: 2 * CS },
  ][s]
  // Where the word on `edge` of the card in spot p sits.
  const word = (p, edge) => {
    const c = slot(p)
    const d = CS / 2 - 9
    return [{ x: c.x, y: c.y - d, w: CS - 18, h: 16 }, { x: c.x + d, y: c.y, w: 16, h: CS - 18 }, { x: c.x, y: c.y + d, w: CS - 18, h: 16 }, { x: c.x - d, y: c.y, w: 16, h: CS - 18 }][edge]
  }
  return { bx, slot, pool, center, strip, word }
}
const SG = geo(SOLO)
const GG = geo(GROUP)

// ─── Drawing ──────────────────────────────────────────────────────────────

function Word({ text, s, edge, color }) {
  const fs = Math.max(9, s * 0.145)
  const room = s * 0.62
  const squeeze = Math.min(1, room / (text.length * fs * 0.62))
  const vertical = edge === 1 || edge === 3
  const pos = { position: "absolute", display: "flex", alignItems: "center", justifyContent: "center" }
  const inset = s * 0.07
  const place = [
    { top: inset, left: 0, right: 0 }, { right: inset, top: 0, bottom: 0 },
    { bottom: inset, left: 0, right: 0 }, { left: inset, top: 0, bottom: 0 },
  ][edge]
  return (
    <div style={{ ...pos, ...place }}>
      <span style={{ display: "inline-block", whiteSpace: "nowrap", writingMode: vertical ? "vertical-rl" : undefined, fontSize: fs, fontWeight: 900, lineHeight: 1, color,
        transform: `${edge === 3 ? "rotate(180deg) " : ""}${vertical ? `scaleY(${squeeze})` : `scaleX(${squeeze})`}` }}>{text}</span>
    </div>
  )
}

// One card at (x, y). `outer` greys the inner words once it's on the board;
// `spin` is extra turn in degrees (a turn animating in); `turnBtn` shows ↻.
function Card({ id, x, y, s = CS, rot = 0, spin = 0, outer, turnBtn, lifted = 0, locked = 0, pop = 0, shown = 1 }) {
  if (shown <= 0) return null
  return (
    <div style={{ ...at(x, y, s, s), zIndex: lifted > 0 ? 25 : 10, opacity: clamp01(shown), transform: `rotate(${spin}deg) scale(${1 + 0.05 * lifted + 0.12 * pop})`,
      background: "#FFFFFF", boxShadow: lifted > 0 ? `0 ${4 + 6 * lifted}px ${8 + 14 * lifted}px rgba(0,0,0,0.4)` : "0 2px 8px rgba(0,0,0,0.28)", overflow: "hidden" }}>
      {[0, 1, 2, 3].map(e => <Word key={e} text={wordAt(id, rot, e)} s={s} edge={e} color={!outer || outer.includes(e) ? INK : DIM} />)}
      {turnBtn && !locked && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: TURN, fontSize: s * 0.34, fontWeight: 900, lineHeight: 1 }}>↻</div>}
      {locked > 0 && <div style={{ position: "absolute", inset: 0, background: "rgba(34,197,94,0.18)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: s * 0.27, color: RIGHT, fontWeight: 900, opacity: locked }}>✓</div>}
    </div>
  )
}

// The board's strips and empty spots. `clues`: what each strip shows;
// `boxes` 0-1 brings in the white clue boxes you type into (writing); `caret`
// is the strip being typed in.
function Board({ g, t, clues = ["", "", "", ""], boxes = 0, caret = null, writing = false, spin = 0, shown = 1, marks = [] }) {
  const c = g.center
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 6, opacity: clamp01(shown), transformOrigin: `${c.x}px ${c.y}px`, transform: `rotate(${spin}deg) scale(${0.9 + 0.1 * clamp01(shown)})` }}>
      <div style={{ ...at(c.x, c.y, 2 * CS + 2 * ST, 2 * CS + 2 * ST), background: DARK }} />
      {[0, 1, 2, 3].map(p => {
        const s = g.slot(p)
        return (
          <div key={p}>
            <div style={{ ...at(s.x, s.y, CS, CS), background: BG }} />
            <div style={{ ...at(s.x, s.y, CS - 20, CS - 20), border: "2px dashed rgba(255,255,255,0.65)" }} />
            {marks[p] && <div style={{ ...at(s.x, s.y, CS, CS), boxShadow: `0 0 0 5px ${marks[p].color}`, opacity: marks[p].o, zIndex: 9 }} />}
          </div>
        )
      })}
      {[0, 1, 2, 3].map(s => {
        const r = g.strip(s)
        const turn = s === 1 ? 90 : s === 3 ? -90 : 0
        const vertical = s === 1 || s === 3
        let inner = null
        if (writing) {
          const pop = clamp01((boxes - s * 0.15) / 0.4)
          if (pop > 0) {
            inner = (
              <div style={{ width: 98, height: 18, background: "#FFFFFF", color: "#1A1A1A", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, transform: `scale(${easeBack(pop)})` }}>
                {clues[s]}{caret === s && <Caret t={t} h={12} />}
              </div>
            )
          }
        } else if (clues[s]) {
          inner = <span style={{ fontSize: 14, fontWeight: 900, color: CLUE, whiteSpace: "nowrap" }}>{clues[s]}</span>
        }
        return (
          <div key={s} style={{ ...at(r.x, r.y, r.w, r.h), display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: vertical ? r.h : r.w, height: vertical ? r.w : r.h, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", transform: `rotate(${turn}deg)` }}>{inner}</div>
          </div>
        )
      })}
    </div>
  )
}

// A ↻ turn: the new face starts a quarter turn back and spins into place.
const turnSpin = (t, at) => (t >= at && t < at + 220 ? -90 * (1 - easeOut((t - at) / 220)) : 0)
const turnsBy = (t, taps) => taps.filter(a => t >= a).length

const dragOf = (s, m) => [m.at, m.at + (m.dur ?? 650)]
// A card dragged by glove plan `s` with move `m`, growing to board size.
function dragged(t, s, m, home, homeSize = SMALL, destSize = CS) {
  const [down, up] = dragOf(s, m)
  const pos = carried(t, s, down, up, home, m.to)
  return { ...pos, s: t < down ? homeSize : lerp(homeSize, destSize, prog(t, down, 400)) }
}

// ─── Your phone (screens 1-10) ────────────────────────────────────────────

const YOU = { x: 26, y: 318 }
const YOU_REST = { x: 52, y: 300 }
const you = (face = "happy") => <Smiley key="you" x={YOU.x} y={YOU.y} color={PLAYER.you} label="You" face={face} />

// The deal: pool spot i holds [card, turn]. Dragged in this order onto
// spots 0-3, then fixed on screen 5 by a swap, a turn and a board turn.
const DEAL = [["A", 3], ["C", 2], ["D", 3], ["B", 3]]
const PLACED = [["A", 3], ["C", 2], ["D", 3], ["B", 3]]
const SOLVED = [["A", 0], ["B", 0], ["C", 0], ["D", 0]]

function SoloBoardCards({ cards, turnBtn = true, g = SG }) {
  return cards.map(([id, rot, spin = 0], p) => {
    const s = g.slot(p)
    return <Card key={id} id={id} x={s.x} y={s.y} rot={rot} spin={spin} outer={OUTER[p]} turnBtn={turnBtn} />
  })
}

function Solo({ t, children, board, cards, glovePos }) {
  return (
    <>
      <Phone bg={BG}>
        <Board g={SG} t={t} {...board} />
        {cards}
        {children}
      </Phone>
      {you()}
      {glovePos && <Glove color={PLAYER.you} {...glovePos} />}
    </>
  )
}

const turnBoardBtn = (pressed = 0) => <MockButton x={SOLO} y={POOL_Y} w={150} h={36} bg={DARK} ink="#FFFFFF" label="↻ Turn board" size={15} pressed={pressed} />

const step1 = {
  text: "This is your board.", ms: 700, still: true,
  scene: t => <Solo t={t} board={{ writing: true, shown: prog(t, 0, 500) }} />,
}

const step2 = {
  text: "These are your cards.", ms: 1600, still: true,
  scene: t => (
    <Solo t={t} board={{ writing: true }}
      cards={DEAL.map(([id, rot], i) => {
        const p = prog(t, 200 + i * 180, 520, easeBack)
        const home = SG.pool(i)
        return <Card key={id} id={id} x={home.x} y={home.y - 70 * (1 - p)} s={SMALL} rot={rot} shown={prog(t, 200 + i * 180, 200)} />
      })} />
  ),
}

const step3 = {
  text: "Each card has a word on every edge.", ms: 3400,
  scene: t => (
    <Solo t={t} board={{ writing: true }}
      cards={DEAL.map(([id, rot], i) => <Card key={id} id={id} {...SG.pool(i)} s={SMALL} rot={rot} />)}>
      {[0, 1, 2, 3].map(e => DEAL.map((_, i) => {
        const c = SG.pool(i)
        const d = SMALL / 2 - 7
        const r = [{ x: c.x, y: c.y - d, w: SMALL - 10, h: 13 }, { x: c.x + d, y: c.y, w: 13, h: SMALL - 10 }, { x: c.x, y: c.y + d, w: SMALL - 10, h: 13 }, { x: c.x - d, y: c.y, w: 13, h: SMALL - 10 }][e]
        return <Pulse key={`${e}${i}`} {...r} t={t} start={300 + e * 750} dur={700} />
      }))}
    </Solo>
  ),
}

const S4 = plan(YOU_REST, DEAL.map((_, i) => ({ from: SG.pool(i), to: SG.slot(i), at: 650 + i * 1350 })))
const step4 = {
  text: "Drag your cards onto the board.", ms: 5900,
  scene: t => {
    const g = glove(t, { ...S4, from: 100, to: 5600 })
    return (
      <Solo t={t} board={{ writing: true }} glovePos={g}
        cards={DEAL.map(([id, rot], i) => {
          const m = { from: SG.pool(i), to: SG.slot(i), at: 650 + i * 1350 }
          const c = dragged(t, S4, m, SG.pool(i))
          const on = t >= dragOf(S4, m)[1]
          return <Card key={id} id={id} x={c.x} y={c.y} s={c.s} rot={rot} lifted={c.lifted} outer={on ? OUTER[i] : undefined} turnBtn={on} />
        })} />
    )
  },
}

// Screen 5: a swap (A onto B's spot), a turn (C) and a board turn, which
// leaves the board solved.
const S5_SWAP = { from: SG.slot(0), to: SG.slot(3), at: 800 }
const S5_TURN = 2500
const S5_BOARD = 3500
const S5 = plan(YOU_REST, [S5_SWAP, { tap: SG.slot(1), at: S5_TURN }, { tap: { x: SOLO + 20, y: POOL_Y }, at: S5_BOARD }])
const step5 = {
  text: "Swap them, rotate them, or spin the whole board.", ms: 4500,
  scene: t => {
    const g = glove(t, { ...S5, from: 100, to: 4300 })
    const spinning = t >= S5_BOARD + 60
    const spin = spinning && t < S5_BOARD + 460 ? 90 * prog(t, S5_BOARD + 60, 400) : 0
    const done = t >= S5_BOARD + 460
    let cards
    if (done) cards = <SoloBoardCards cards={SOLVED} />
    else {
      const [, up] = dragOf(S5, S5_SWAP)
      const a = carried(t, S5, S5_SWAP.at, up, SG.slot(0), SG.slot(3))
      const bPos = t < up ? SG.slot(3) : { x: SG.slot(3).x, y: lerp(SG.slot(3).y, SG.slot(0).y, prog(t, up, 320, easeOut)) }
      const swapped = t >= up + 320
      const turned = t >= S5_TURN
      // During the board turn every card swings round the board's middle.
      const round = (p, rot, extra = 0) => {
        const s = { ...SG.slot(p) }
        if (!spin) return { ...s, spin: extra }
        const a2 = (spin * Math.PI) / 180, dx = s.x - SG.center.x, dy = s.y - SG.center.y
        return { x: SG.center.x + dx * Math.cos(a2) - dy * Math.sin(a2), y: SG.center.y + dx * Math.sin(a2) + dy * Math.cos(a2), spin: spin + extra }
      }
      cards = <>
        <Card id="A" {...(swapped ? round(3) : a)} rot={3} lifted={swapped ? 0 : a.lifted} outer={swapped ? OUTER[3] : t < S5_SWAP.at ? OUTER[0] : undefined} turnBtn />
        <Card id="B" {...(swapped ? round(0) : bPos)} rot={3} outer={swapped ? OUTER[0] : OUTER[3]} turnBtn />
        <Card id="C" {...round(1, 0, turnSpin(t, S5_TURN))} rot={turned ? 3 : 2} outer={OUTER[1]} turnBtn />
        <Card id="D" {...round(2)} rot={3} outer={OUTER[2]} turnBtn />
      </>
    }
    return (
      <Solo t={t} board={{ writing: true, spin }} glovePos={g} cards={cards}>
        {turnBoardBtn(g.press * (t > S5_BOARD - 200 ? 1 : 0))}
      </Solo>
    )
  },
}

const edgePulses = (t, g, leaves, start, dur) => leaves.flatMap((s, k) => [
  <Pulse key={`s${s}${k}`} {...g.strip(s)} t={t} start={start[k]} dur={dur} />,
  ...LEAF[s].map(([p, e]) => <Pulse key={`w${s}${p}${k}`} {...g.word(p, e)} t={t} start={start[k]} dur={dur} />),
])

const step6 = {
  text: "Two words touch each edge.", ms: 3900,
  scene: t => (
    <Solo t={t} board={{ writing: true }} cards={<SoloBoardCards cards={SOLVED} />}>
      {turnBoardBtn()}
      {edgePulses(t, SG, [0, 1, 2, 3], [300, 1200, 2100, 3000], 820)}
    </Solo>
  ),
}

// Screen 7: B turned once shows new pairs; three more turns bring it back.
const S7_TAPS = [700, 2700, 3100, 3500]
const S7 = plan(YOU_REST, S7_TAPS.map(at => ({ tap: SG.slot(1), at })))
const step7 = {
  text: "Moving a card changes which words touch.", ms: 5000,
  scene: t => {
    const g = glove(t, { ...S7, from: 100, to: 4900 })
    const rot = turnsBy(t, S7_TAPS) % 4
    const spin = S7_TAPS.reduce((s, a) => s + turnSpin(t, a), 0)
    const cards = SOLVED.map(([id, r], p) => (id === "B" ? ["B", rot, spin] : [id, r]))
    return (
      <Solo t={t} board={{ writing: true }} glovePos={g} cards={<SoloBoardCards cards={cards} />}>
        {turnBoardBtn()}
        {edgePulses(t, SG, [0, 1], [1000, 1000], 1400)}
        {edgePulses(t, SG, [0, 1], [3800, 3800], 1100)}
      </Solo>
    )
  },
}

const step8 = {
  text: "Each edge gets a clue.", ms: 1300, still: true,
  scene: t => (
    <Solo t={t} board={{ writing: true, boxes: prog(t, 300, 900, p => p) }} cards={<SoloBoardCards cards={SOLVED} />}>
      {turnBoardBtn()}
    </Solo>
  ),
}

const S9_AT = 500
const step9 = {
  text: "Try to keep each clue to a single word, but you can cheat a little if you want.", ms: typedEnd(CLUES[0], S9_AT, 130) + 600,
  scene: t => (
    <Solo t={t} board={{ writing: true, boxes: 1, clues: [typed(CLUES[0], t, S9_AT, 130), "", "", ""], caret: 0 }} cards={<SoloBoardCards cards={SOLVED} />}>
      {turnBoardBtn()}
    </Solo>
  ),
}

const S10_STARTS = [null, 300, 300 + 9 * 95 + 250, 300 + 16 * 95 + 500]
const step10 = {
  text: "Write a clue for every edge.", ms: S10_STARTS[3] + 5 * 95 + 600,
  scene: t => {
    const clues = CLUES.map((c, s) => (s === 0 ? c : typed(c, t, S10_STARTS[s], 95)))
    const caret = t < S10_STARTS[2] ? 1 : t < S10_STARTS[3] ? 2 : 3
    return (
      <Solo t={t} board={{ writing: true, boxes: 1, clues, caret }} cards={<SoloBoardCards cards={SOLVED} />}>
        {turnBoardBtn()}
      </Solo>
    )
  },
}

// ─── The team (screens 11-18) ─────────────────────────────────────────────

const TEAM = [
  { color: PLAYER.coral, x: 24, y: 132, rest: { x: 44, y: 168 } },
  { color: PLAYER.blue, x: 316, y: 132, rest: { x: 290, y: 168 } },
  { color: PLAYER.violet, x: 170, y: 334, rest: { x: 204, y: 318 } },
]
// The loose cards the team gets, [card, turn] in pool spot order.
const LOOSE = [["D", 0], ["A", 3], ["B", 0], ["C", 2]]

function Team({ t, face = "think", shown = [1, 1, 1, 1], bob = false, gloves = [] }) {
  return (
    <>
      {TEAM.map((m, i) => <Smiley key={i} x={m.x} y={m.y} color={m.color} face={face} shown={shown[i]} bob={bob ? -4 * Math.abs(Math.sin((t - i * 120) / 260)) : 0} />)}
      <Smiley x={314} y={30} size={32} color={PLAYER.you} face="shush" label="You" shown={shown[3]} />
      {gloves.map((g, i) => g && <Glove key={i} color={TEAM[i].color} {...g} />)}
    </>
  )
}
const teamBoard = (t, props = {}) => <Board g={GG} t={t} clues={CLUES} {...props} />
const readyBtn = (shown = 1, pressed = 0) => <MockButton x={GROUP} y={POOL_Y} w={140} h={40} bg="#FFF1C9" ink="#1C3B27" label="Ready" size={16} shown={shown} pressed={pressed} />

const step11 = {
  text: "Now your team gets your board, with the clues in place and the cards removed.", ms: 2300,
  scene: t => {
    const slide = prog(t, 200, 700)
    return (
      <>
        <Phone bg={BG} slide={slide}>
          <Board g={SG} t={t} writing boxes={1} clues={CLUES} />
          <SoloBoardCards cards={SOLVED} />
        </Phone>
        {slide >= 1 && teamBoard(t, { shown: prog(t, 900, 400) })}
        {LOOSE.map(([id, rot], i) => {
          const p = prog(t, 1150 + i * 120, 450, easeBack)
          const h = GG.pool(i)
          return <Card key={id} id={id} x={h.x} y={h.y - 40 * (1 - p)} s={SMALL} rot={rot} shown={prog(t, 1150 + i * 120, 200)} />
        })}
        <Team t={t} face="happy" shown={[0, 1, 2, 3].map(i => prog(t, 1600 + i * 140, 300, easeBack))} />
      </>
    )
  },
}

// Screen 12: the team places all four (A and B right; D and C in each
// other's spots).
const S12 = [
  [{ from: GG.pool(1), to: GG.slot(0), at: 700, card: 1 }, { from: GG.pool(3), to: GG.slot(3), at: 2500, card: 3 }],
  [{ from: GG.pool(2), to: GG.slot(1), at: 1100, card: 2 }],
  [{ from: GG.pool(0), to: GG.slot(2), at: 1700, card: 0 }],
]
const S12P = S12.map((moves, i) => plan(TEAM[i].rest, moves))
const SPOT_OF = { 1: 0, 2: 1, 0: 2, 3: 3 }   // pool spot -> board spot
const step12 = {
  text: "Your team works together to place the cards.", ms: 3600,
  scene: t => (
    <>
      {teamBoard(t)}
      {LOOSE.map(([id, rot], i) => {
        const who = S12.findIndex(ms => ms.some(m => m.card === i))
        const m = S12[who].find(x => x.card === i)
        const c = dragged(t, S12P[who], m, GG.pool(i))
        const on = t >= dragOf(S12P[who], m)[1]
        return <Card key={id} id={id} x={c.x} y={c.y} s={c.s} rot={rot} lifted={c.lifted} outer={on ? OUTER[SPOT_OF[i]] : undefined} turnBtn />
      })}
      <Team t={t} gloves={S12P.map(p => glove(t, { ...p, from: 200 }))} />
    </>
  ),
}

// After screen 12: [card, turn] in each board spot.
const AFTER12 = [["A", 3], ["B", 0], ["D", 0], ["C", 2]]
function TeamCards({ cards, turnBtn = true, locked = [0, 0, 0, 0] }) {
  return cards.map(([id, rot, spin = 0], p) => {
    const s = GG.slot(p)
    return <Card key={id} id={id} x={s.x} y={s.y} rot={rot} spin={spin} outer={OUTER[p]} turnBtn={turnBtn} locked={locked[p]} />
  })
}

const S13_A = 700
const S13_C = 1500
const S13P = [null, plan(TEAM[1].rest, [{ tap: GG.slot(0), at: S13_A }]), plan(TEAM[2].rest, [{ tap: GG.slot(3), at: S13_C }])]
const step13 = {
  text: "They rotate the cards until the clues fit.", ms: 2400,
  scene: t => {
    const cards = [["A", t >= S13_A ? 0 : 3, turnSpin(t, S13_A)], ["B", 0], ["D", 0], ["C", t >= S13_C ? 3 : 2, turnSpin(t, S13_C)]]
    return (
      <>
        {teamBoard(t)}
        <TeamCards cards={cards} />
        <Team t={t} gloves={S13P.map(p => p && glove(t, { ...p, from: 200 }))} />
      </>
    )
  },
}
const SUBMITTED = [["A", 0], ["B", 0], ["D", 0], ["C", 3]]

const S14_TAP = 800
const S14P = plan(TEAM[2].rest, [{ tap: { x: GROUP + 10, y: POOL_Y + 4 }, at: S14_TAP }])
const step14 = {
  text: "When they're ready, they submit.", ms: 1500,
  scene: t => {
    const g = glove(t, { ...S14P, from: 200 })
    return (
      <>
        {teamBoard(t)}
        <TeamCards cards={SUBMITTED} />
        {readyBtn(1, g.press)}
        <Team t={t} gloves={[null, null, g]} />
      </>
    )
  },
}

// The check: one card at a time, as the game does it (550 ms apart).
const RIGHTS = [true, true, false, false]
const marksAt = (t, start, right = RIGHTS) => right.map((r, p) => {
  const when = start + p * 550
  if (t < when) return null
  return { color: r ? RIGHT : WRONG, o: prog(t, when, 250) }
})

const step15 = {
  text: "If any cards are wrong, your team gets a second try.", ms: 3000,
  scene: t => {
    const marks = marksAt(t, 350).map((m, p) => (m && !RIGHTS[p] && t > 2200 ? { ...m, o: 0.45 + 0.55 * Math.abs(Math.cos((t - 2200) / 160)) } : m))
    return (
      <>
        {teamBoard(t, { marks })}
        <TeamCards cards={SUBMITTED} turnBtn={false} />
        <Team t={t} />
      </>
    )
  },
}

const step16 = {
  text: "The right cards stay put.", ms: 1900,
  scene: t => {
    const lock = prog(t, 300, 400)
    const out = prog(t, 900, 450, easeOut)
    const marks = marksAt(1e9, 0).map((m, p) => (RIGHTS[p] ? m : { ...m, o: 1 - out }))
    const pop = p => (t > 900 && t < 1300 ? Math.sin(((t - 900) / 400) * Math.PI) * (1 - p) : 0)
    const d = GG.slot(2), c = GG.slot(3)
    const dTo = GG.pool(1), cTo = GG.pool(2)
    return (
      <>
        {teamBoard(t, { marks })}
        <Card id="A" {...GG.slot(0)} rot={0} outer={OUTER[0]} locked={lock} />
        <Card id="B" {...GG.slot(1)} rot={0} outer={OUTER[1]} locked={lock} />
        <Card id="D" x={lerp(d.x, dTo.x, out)} y={lerp(d.y, dTo.y, out)} s={lerp(CS, SMALL, out)} rot={0} outer={out < 0.5 ? OUTER[2] : undefined} pop={pop(0)} turnBtn />
        <Card id="C" x={lerp(c.x, cTo.x, out)} y={lerp(c.y, cTo.y, out)} s={lerp(CS, SMALL, out)} rot={3} outer={out < 0.5 ? OUTER[3] : undefined} pop={pop(0)} turnBtn />
        <Team t={t} />
      </>
    )
  },
}

const lockedMarks = marksAt(1e9, 0).map((m, p) => (RIGHTS[p] ? m : null))
const S17_D = { from: GG.pool(1), to: GG.slot(3), at: 600 }
const S17_C = { from: GG.pool(2), to: GG.slot(2), at: 1400 }
const S17_TURN = 2500
const S17P = [plan(TEAM[0].rest, [S17_D]), plan(TEAM[1].rest, [S17_C]), plan(TEAM[2].rest, [{ tap: GG.slot(2), at: S17_TURN }])]
const step17 = {
  text: "They fix the rest.", ms: 3300,
  scene: t => {
    const d = dragged(t, S17P[0], S17_D, GG.pool(1))
    const c = dragged(t, S17P[1], S17_C, GG.pool(2))
    const dOn = t >= dragOf(S17P[0], S17_D)[1]
    const cOn = t >= dragOf(S17P[1], S17_C)[1]
    return (
      <>
        {teamBoard(t, { marks: lockedMarks })}
        <Card id="A" {...GG.slot(0)} rot={0} outer={OUTER[0]} locked={1} />
        <Card id="B" {...GG.slot(1)} rot={0} outer={OUTER[1]} locked={1} />
        <Card id="D" x={d.x} y={d.y} s={d.s} lifted={d.lifted} rot={0} outer={dOn ? OUTER[3] : undefined} turnBtn />
        <Card id="C" x={c.x} y={c.y} s={c.s} lifted={c.lifted} rot={t >= S17_TURN ? 0 : 3} spin={turnSpin(t, S17_TURN)} outer={cOn ? OUTER[2] : undefined} turnBtn />
        <Team t={t} gloves={S17P.map(p => glove(t, { ...p, from: 150 }))} />
      </>
    )
  },
}

const S18_TAP = 700
const S18P = plan(TEAM[0].rest, [{ tap: { x: GROUP - 10, y: POOL_Y + 4 }, at: S18_TAP }])
const step18 = {
  text: "Submit again, and the board is solved.", ms: 3800,
  scene: t => {
    const g = glove(t, { ...S18P, from: 150, to: 1100 })
    const start = S18_TAP + 450
    const marks = marksAt(t, start, [true, true, true, true]).map((m, p) => m ?? lockedMarks[p])
    const solved = t > start + 3 * 550 + 250
    return (
      <>
        {teamBoard(t, { marks })}
        <TeamCards cards={SOLVED} turnBtn={false} locked={[1, 1, prog(t, start + 1100, 300), prog(t, start + 1650, 300)]} />
        {readyBtn(1 - prog(t, S18_TAP + 200, 200), g.press)}
        <Team t={t} face={solved ? "happy" : "think"} bob={solved} gloves={[g]} />
      </>
    )
  },
}

export default {
  bg: BG,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10, step11, step12, step13, step14, step15, step16, step17, step18],
}
