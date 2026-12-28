// Banana Wars' How to Play: 19 tap-through screens. 1 the race; 2-3 you spell
// TACO and submit it; 4 the other side hangs CAKE off it; 5 dark and light
// tiles are locked; 6 white ones aren't (Sam adds an S); 7-8 letters stick
// together in your hand and move as one (KITE); 9 an empty hand gets 7 more;
// 10 you and Sam build TEAR; 11 two taps pick it all up; 12-15 islands: how
// you get one, what it stops, what they can take, how to fix it; 16 a broken
// word; 17 taking from their island; 18 a trade; 19 the end.
// Every color and count here is what board.js works out for the same moves.
import def from "./game.js"
import { film, squad, moves, tap, dragged, pops, Bar, Btn, Put, Layer, Small, Dim, Teams, Final, OURS, THEIRS, YOURS_THEIRS, FOOT, L, W } from "../../app/components/tutorial/film.jsx"
import { prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad(["Sam", "Alex", "Jo"], [0])
const [SAM, ALEX, JO] = [0, 1, 2]
const ALL = { you: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy" }
const US = { you: "happy", [SAM]: "happy" }
// The board's own colors. Dark: being built, locked. Loose: islands, broken
// words and anything not locked. Light: holding a word in place. White: done.
const LOOK = { ours: ["#2B4F74", "#FFFFFF"], oursLoose: [OURS, "#FFFFFF"], oursLight: ["#C9DDF1", T.ink], theirs: ["#7A2F6C", "#FFFFFF"], theirsLoose: [THEIRS, "#FFFFFF"], theirsLight: ["#F3D2ED", T.ink], done: [T.tile, T.onTile] }
const S = 30, STUCK = 29
const at = (c, r = 0) => ({ x: 170 + c * S, y: 78 + r * S })   // the middle is 0, 0
const RACK_Y = 266
const rack = i => ({ x: 61 + i * 32, y: RACK_Y })
const TRADE = { x: 290, y: RACK_Y }
const GRAB = { x: 8, y: 9 }
const SAMS = { x: 62, y: 306 }                          // tiles out of (or into)
const theirs = i => ({ x: 176 + i * 32, y: 306 })       // the others' hands
const on = p => ({ x: p.x + 4, y: p.y + 5 })            // where a finger taps a tile

const Tile = ({ p, l, look = "done", center, shake = 0, turn = 0, pop = 0, sel, flash = 0, spark, shown = 1, lifted = 0 }) => (
  <Put x={p.x - 14} y={p.y - 14} w={28} z={lifted ? 30 : 9} shown={shown} style={{ height: 28, borderRadius: 5, background: LOOK[look][0], color: LOOK[look][1], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 900, border: center ? `3px solid ${T.ink}` : "1px solid rgba(42,31,0,0.35)", outline: sel ? `3px solid ${T.ink}` : "none", outlineOffset: -1, transform: `translateX(${shake}px) rotate(${turn}deg) scale(${1 + 0.12 * lifted + 0.14 * pop})` }}>
    {l}
    {flash > 0 && <div style={{ position: "absolute", inset: -1, borderRadius: 5, background: "#E8231B", opacity: 0.6 * flash }} />}
    {spark && <div style={{ position: "absolute", top: -2, bottom: -2, width: 4, borderRadius: 2, background: "#1FE0CF", boxShadow: "0 0 6px 2px #1FE0CF", [spark]: -3 }} />}
  </Put>
)
const Board = () => (
  <Put y={50} style={{ height: 196, background: T.panel, overflow: "hidden" }}>
    {Array.from({ length: 7 }, (_, r) => Array.from({ length: 9 }, (_, c) => <div key={`${r}${c}`} style={{ position: "absolute", left: 125 + (c - 4) * S - 14, top: 28 + (r - 1) * S - 14, width: 28, height: 28, borderRadius: 5, background: c === 4 && r === 1 ? "rgba(42,31,0,0.28)" : "rgba(42,31,0,0.06)" }} />))}
  </Put>
)
const Rack = ({ letters, t = 99999, start = 0 }) => [...letters].map((l, i) => l !== "_" && <Tile key={i} p={rack(i)} l={l} look="ours" shown={pops(t, start, i, 90)} />)
const Trade = () => <Bar x={TRADE.x - 16} y={TRADE.y - 16} w={32} h={32} pad={0} center size={19} weight={900} bg={T.dark} ink="#FFFFFF">⇄</Bar>
const left = (a, b) => <><Teams y={16} names={YOURS_THEIRS} boys={a} girls={b} /><Small y={18} x={L + 212} w={40}><Dim>left</Dim></Small></>

// The words, as [letter, column, row].
const TACO = [["T", -2, 0], ["A", -1, 0], ["C", 0, 0], ["O", 1, 0]]
const TACOS = [...TACO, ["S", 2, 0]]
const AKE = [["A", 0, 1], ["K", 0, 2], ["E", 0, 3]]
const ITE = [["I", 1, 2], ["T", 2, 2], ["E", 3, 2]]
const EAR = [["E", 2, 3], ["A", 2, 4], ["R", 2, 5]]
const EAR2 = [["E", -2, 1], ["A", -2, 2], ["R", -2, 3]]
// `looks` is one look for them all, or some of them by place ("0,0").
const Word = ({ letters, looks = "done", ...rest }) => letters.map(([l, c, r]) => <Tile key={`${c},${r}`} p={at(c, r)} l={l} look={typeof looks === "string" ? looks : looks[`${c},${r}`] ?? "done"} center={!c && !r} {...rest} />)
const light = (side, ...spots) => Object.fromEntries(spots.map(s => [s, `${side}Light`]))
const drag = (t, h, k, home, dest) => { const p = dragged(t, h, k, home, dest); return { p, lifted: p.lifted } }
// Loose tiles wiggle. Screens with one last a whole number of wiggles, so
// the next picks up level.
const WIG = 420
const wig = t => 4 * Math.sin((t / WIG) * 2 * Math.PI)
const no = (t, start) => (t > start && t < start + 380 ? 4 * Math.sin(((t - start) / 380) * 4 * Math.PI) : 0)   // it won't budge
const blip = (t, start) => (t > start && t < start + 380 ? Math.sin(((t - start) / 380) * Math.PI) : 0)
const inn = (t, start) => prog(t, start, 200)
const tapped = (t, at_) => Math.max(0, 1 - Math.abs(t - at_) / 140)
const Submit = ({ t = 0, at: at_ = -999, shown = 1 }) => <Btn theme={T} label="Submit" pressed={tapped(t, at_)} shown={shown} />

const ORDER = [[2, 2], [1, 1], [0, 0], [3, 3]]   // [rack spot, letter in TACO], the middle first
const H2 = moves("you", ORDER.map(([r, k], i) => ({ from: rack(r), to: at(TACO[k][1]), at: 1000 + i * 1150, dur: 600 })), GRAB)
const H4 = moves(ALEX, AKE.map(([, c, r], i) => ({ from: theirs(i), to: at(c, r), at: 1300 + i * 1100, dur: 600 })), GRAB)
const H5 = moves("you", [{ tap: on(at(0, 2)), at: 1300 }, { tap: on(at(0, 0)), at: 2900 }])
const H6 = moves(SAM, [{ from: SAMS, to: at(2), at: 1700, dur: 700 }, { tap: FOOT, at: 3500 }], GRAB)
const T_AT = rack(4), I_AT = { x: T_AT.x - STUCK, y: RACK_Y }, E_AT = { x: T_AT.x + STUCK, y: RACK_Y }
const H7 = moves("you", [{ from: rack(5), to: I_AT, at: 1100, dur: 900 }, { from: rack(6), to: E_AT, at: 2900, dur: 800 }], GRAB)
const H8 = moves("you", [{ from: T_AT, to: at(2, 2), at: 1300, dur: 900 }], GRAB)
const H10 = [moves("you", [{ from: rack(0), to: at(2, 3), at: 1000, dur: 600 }, { from: rack(2), to: at(2, 5), at: 3500, dur: 600 }], GRAB), moves(SAM, [{ from: SAMS, to: at(2, 4), at: 2200, dur: 700 }], GRAB)]
const H11 = moves("you", [{ tap: { x: at(2, 4).x + GRAB.x, y: at(2, 4).y + GRAB.y }, at: 1200 }, { tap: { x: at(2, 4).x + GRAB.x, y: at(2, 4).y + GRAB.y }, at: 1900 }, { from: at(2, 4), to: at(-2, 2), at: 3000, dur: 1000 }, { tap: FOOT, at: 5200 }], GRAB)
const H12 = moves("you", [{ from: at(-2, 1), to: rack(0), at: 1300, dur: 800 }], GRAB)
const H14 = [moves(SAM, [{ from: SAMS, to: at(0, 4), at: 1000, dur: 700 }], GRAB), moves(ALEX, [{ from: at(0, 4), to: theirs(0), at: 2900, dur: 700 }], GRAB)]
const H15 = moves("you", [{ from: rack(0), to: at(-2, 1), at: 1200, dur: 800 }, { tap: FOOT, at: 3200 }], GRAB)
const H16 = moves("you", [{ from: at(0, 3), to: rack(0), at: 1200, dur: 700 }, { from: rack(0), to: at(0, 3), at: 3600, dur: 700 }, { tap: FOOT, at: 5300 }], GRAB)
const H17 = [moves(JO, [{ from: at(1, 2), to: theirs(1), at: 1100, dur: 700 }], GRAB), moves("you", [{ from: at(3, 2), to: rack(2), at: 3400, dur: 800 }], GRAB)]
const H18 = moves("you", [{ from: at(2, 2), to: TRADE, at: 1300, dur: 800 }], GRAB)
const up = (h, k = 0) => h.p.holds[k][1]
const downAt = (h, k = 0) => h.p.holds[k][0]
const HAND = "ELRQONI"   // the second hand; E and R get played

export default film(T, PEOPLE, [
  {
    text: "Boys and girls race to use up all their letter tiles.", ms: 2600, faces: ALL,
    draw: t => ({ left: <Layer shown={prog(t, 300, 300)}>{left(60, 60)}</Layer>, board: <Board />, play: <Rack letters="TACOTIE" t={t} start={900} /> }),
  },
  {
    text: "No turns! Drag your tiles to make a word, starting in the middle.", faces: US, hands: [H2],
    draw: t => ({
      left: left(60, 60), board: <Board />,
      play: <><Rack letters="____TIE" />{ORDER.map(([r, k], i) => <Tile key={k} {...drag(t, H2, i, rack(r), at(TACO[k][1]))} l={TACO[k][0]} look="ours" center={!TACO[k][1] && t > up(H2, i)} />)}</>,
    }),
  },
  {
    text: "Tap Submit to check it. Real words turn white, and they're done.", faces: { you: "laugh", [SAM]: "laugh" }, ms: 2700, hands: [tap("you", FOOT, 1200)],
    draw: t => ({ left: left(t > 1400 ? 56 : 60, 60), board: <Board />, play: <><Rack letters="____TIE" /><Word letters={TACO} looks={t > 1400 ? "done" : "ours"} /></>, go: <Submit t={t} at={1200} shown={1 - inn(t, 1350)} /> }),
  },
  {
    text: "The other side builds on the same board, all at the same time.", faces: { [ALEX]: "happy", [JO]: "happy" }, hands: [H4],
    draw: t => ({
      left: left(56, 60), board: <Board />,
      play: <><Rack letters="____TIE" /><Word letters={TACO} looks={t > up(H4) ? light("theirs", "0,0") : "done"} />{AKE.map(([l, c, r], i) => <Tile key={l} {...drag(t, H4, i, theirs(i), at(c, r))} l={l} look="theirs" shown={inn(t, 350)} />)}</>,
    }),
  },
  {
    text: "Dark tiles are being built, and light ones hold them up. Both are locked.", faces: { you: "think", [ALEX]: "happy", [JO]: "happy" }, ms: 4000, hands: [H5],
    draw: t => ({
      left: left(56, 60), board: <Board />,
      play: <><Rack letters="____TIE" />{[...TACO, ...AKE].map(([l, c, r]) => <Tile key={`${c},${r}`} p={at(c, r)} l={l} center={!c && !r} look={r ? "theirs" : c ? "done" : "theirsLight"} shake={c ? 0 : r === 2 ? no(t, 1320) : r ? 0 : no(t, 2920)} />)}</>,
    }),
  },
  {
    text: "White tiles are finished. Anyone can build on them or move them.", faces: { [SAM]: "happy", you: "happy", [ALEX]: "happy", [JO]: "happy" }, ms: 4500, hands: [H6],
    draw: t => {
      const down = t > up(H6), done = t > 3700
      return {
        left: left(done ? 55 : 56, t > 700 ? 57 : 60), board: <Board />,
        play: <><Rack letters="____TIE" /><Word letters={TACO} looks={t < 700 ? light("theirs", "0,0") : down && !done ? light("ours", "0,0", "1,0") : "done"} /><Word letters={AKE} looks={t > 700 ? "done" : "theirs"} /><Tile {...drag(t, H6, 0, SAMS, at(2))} l="S" look={done ? "done" : "ours"} shown={inn(t, 900)} /></>,
        go: <Submit t={t} at={3500} shown={inn(t, 2700) * (1 - inn(t, 3650))} />,
      }
    },
  },
  {
    text: "In your hand, drop letters side by side, and they stick together.", faces: US, ms: 4700, hands: [H7],
    draw: t => {
      const near = k => t > up(H7, k) - 330 && t < up(H7, k) + 60
      return {
        left: left(55, 57), board: <Board />,
        play: <><Word letters={[...TACOS, ...AKE]} />
          <Tile p={T_AT} l="T" look="ours" pop={blip(t, up(H7, 0) + 120) + blip(t, up(H7, 1) + 120)} spark={near(0) ? "left" : near(1) ? "right" : null} />
          <Tile {...drag(t, H7, 0, rack(5), I_AT)} l="I" look="ours" pop={blip(t, up(H7, 0) + 120) + blip(t, up(H7, 1) + 120)} />
          <Tile {...drag(t, H7, 1, rack(6), E_AT)} l="E" look="ours" pop={blip(t, up(H7, 1) + 120)} /></>,
      }
    },
  },
  {
    text: "Letters that are stuck together move together.", faces: US, ms: 3300, hands: [H8],
    draw: t => {
      const { p, lifted } = drag(t, H8, 0, T_AT, at(2, 2)), down = t > up(H8), gap = down ? S : STUCK
      return {
        left: left(55, 57), board: <Board />,
        play: <><Word letters={[...TACOS, ...AKE]} looks={down ? light("ours", "0,0", "0,1", "0,2") : "done"} />{ITE.map(([l], i) => <Tile key={i} p={{ x: p.x + (i - 1) * gap, y: p.y }} lifted={lifted} l={l} look="ours" />)}</>,
        go: <Submit shown={inn(t, up(H8) + 200)} />,
      }
    },
  },
  {
    text: "Play your whole hand, and you get 7 more tiles.", faces: { you: "laugh", [SAM]: "laugh" }, ms: 3900, hands: [tap("you", FOOT, 2700)],
    draw: t => {
      const done = t > 2900
      return {
        left: left(done ? 52 : 55, 57), board: <Board />,
        play: <><Word letters={[...TACOS, ...AKE]} looks={done ? "done" : light("ours", "0,0", "0,1", "0,2")} /><Word letters={ITE} looks={done ? "done" : "ours"} /><Rack letters={HAND} t={t} start={700} /></>,
        go: <Submit t={t} at={2700} shown={1 - inn(t, 2850)} />,
      }
    },
  },
  {
    text: "Your side builds together, and can move each other's letters.", faces: US, ms: 5000, hands: H10,
    draw: t => ({
      left: left(52, 57), board: <Board />,
      play: <><Rack letters="_L_QONI" /><Word letters={[...TACOS, ...AKE, ...ITE]} looks={t > up(H10[0]) ? light("ours", "0,0", "0,1", "0,2", "1,2", "2,2") : "done"} />
        <Tile {...drag(t, H10[0], 0, rack(0), at(2, 3))} l="E" look="ours" /><Tile {...drag(t, H10[1], 0, SAMS, at(2, 4))} l="A" look="ours" shown={inn(t, 1300)} /><Tile {...drag(t, H10[0], 1, rack(2), at(2, 5))} l="R" look="ours" /></>,
      go: <Submit shown={inn(t, 4200)} />,
    }),
  },
  {
    text: "Tap a tile twice to select all the letters it's joined to, then drag.", faces: US, ms: 6000, hands: [H11],
    draw: t => {
      const { p, lifted } = drag(t, H11, 0, at(2, 4), at(-2, 2)), done = t > 5400, held = t > downAt(H11), down = t > up(H11)
      return {
        left: left(done ? 49 : 52, 57), board: <Board />,
        play: <><Rack letters="_L_QONI" /><Word letters={[...TACOS, ...AKE, ...ITE]} looks={done || (held && !down) ? "done" : down ? light("ours", "0,0", "-1,0", "-2,0") : light("ours", "0,0", "0,1", "0,2", "1,2", "2,2")} />
          {EAR.map(([l], i) => <Tile key={l} p={{ x: p.x, y: p.y + (i - 1) * S }} lifted={lifted} l={l} look={done ? "done" : "ours"} sel={t < 4900 && (t > 1900 || (t > 1200 && i === 1))} />)}</>,
        go: <Submit t={t} at={5200} shown={1 - inn(t, 5350)} />,
      }
    },
  },
  {
    text: "Tiles cut off from the middle are an island. They're your side's to fix.", faces: { you: "think", [SAM]: "think" }, ms: WIG * 9, hands: [H12],
    draw: t => {
      const off = t > downAt(H12) + 250
      return {
        left: left(off ? 52 : 49, 57), board: <Board />,
        play: <><Rack letters="_L_QONI" /><Word letters={[...TACOS, ...AKE, ...ITE]} /><Tile {...drag(t, H12, 0, at(-2, 1), rack(0))} l="E" look={off ? "ours" : "done"} /><Word letters={EAR2.slice(1)} looks={off ? "oursLoose" : "done"} turn={off ? wig(t) : 0} /></>,
        go: <Submit shown={inn(t, up(H12) + 200)} />,
      }
    },
  },
  {
    text: "Islands count as tiles left, and you can't Submit until they're fixed.", faces: { you: "think", [SAM]: "think" }, ms: WIG * 9, hands: [tap("you", FOOT, 1300)],
    draw: t => ({
      left: left(52, 57), board: <Board />,
      play: <><Rack letters="EL_QONI" /><Word letters={[...TACOS, ...AKE, ...ITE]} /><Word letters={EAR2.slice(1)} looks="oursLoose" turn={wig(t)} flash={t > 1400 && t < 3200 ? Math.abs(Math.sin(((t - 1400) / 450) * Math.PI)) : 0} /></>,
      go: <Submit t={t} at={1300} />,
      toast: <Bar x={80} y={202} w={180} h={34} z={25} pad={0} center size={14} bg="#FFFFFF" ink={T.ink} shown={inn(t, 1450)} style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.3)" }}>Fix your island first.</Bar>,
    }),
  },
  {
    text: "And while you have one, new words aren't locked. They can take them!", faces: { you: "think", [SAM]: "think", [ALEX]: "laugh", [JO]: "laugh" }, ms: WIG * 11, hands: H14,
    draw: t => {
      const taken = t > downAt(H14[1])
      const s = t < 2600 ? drag(t, H14[0], 0, SAMS, at(0, 4)) : drag(t, H14[1], 0, at(0, 4), theirs(0))
      return {
        left: left(taken ? 51 : 52, taken ? 58 : 57), board: <Board />,
        play: <><Rack letters="EL_QONI" /><Word letters={[...TACOS, ...AKE, ...ITE]} /><Word letters={EAR2.slice(1)} looks="oursLoose" turn={wig(t)} /><Tile {...s} l="S" look={taken ? "theirs" : t > up(H14[0]) ? "oursLoose" : "ours"} shown={inn(t, 500) * (1 - inn(t, up(H14[1]) + 350))} /></>,
      }
    },
  },
  {
    text: "To fix an island, join it back to the middle. Then you can Submit.", faces: US, ms: 4100, hands: [H15],
    draw: t => {
      const back = t > up(H15), done = t > 3400
      return {
        left: left(done ? 48 : 51, 58), board: <Board />,
        play: <><Rack letters="_L_QONI" /><Word letters={[...TACOS, ...AKE, ...ITE]} looks={back && !done ? light("ours", "0,0", "-1,0", "-2,0") : "done"} /><Tile {...drag(t, H15, 0, rack(0), at(-2, 1))} l="E" look={done ? "done" : "ours"} /><Word letters={EAR2.slice(1)} looks={done ? "done" : back ? "ours" : "oursLoose"} turn={back ? 0 : wig(t)} /></>,
        go: <Submit t={t} at={3200} shown={1 - inn(t, 3350)} />,
      }
    },
  },
  {
    text: "Break a word, and you have to fix that too. Loose letters wiggle.", faces: { you: t => (t > 1500 && t < 4300 ? "think" : "happy"), [SAM]: "happy" }, ms: 6200, hands: [H16],
    draw: t => {
      const off = t > downAt(H16) + 250, back = t > up(H16, 1), done = t > 5500
      const e = t < 2600 ? drag(t, H16, 0, at(0, 3), rack(0)) : drag(t, H16, 1, rack(0), at(0, 3))
      return {
        left: left(off && !done ? 50 : 48, 58), board: <Board />,
        play: <><Rack letters="_L_QONI" /><Word letters={[...TACOS, AKE[1], ...ITE, ...EAR2]} looks={back && !done ? light("ours", "0,0", "0,2") : "done"} /><Tile p={at(0, 1)} l="A" look={!off || done ? "done" : back ? "oursLight" : "oursLoose"} turn={off && !back ? wig(t) : 0} /><Tile {...e} l="E" look={off && !done ? "ours" : "done"} /></>,
        go: <Submit t={t} at={5300} shown={inn(t, 4500) * (1 - inn(t, 5450))} />,
      }
    },
  },
  {
    text: "Take a tile from their island, and the rest becomes yours to fix.", faces: { you: "happy", [SAM]: "happy", [ALEX]: t => (t > 4300 ? "laugh" : "think"), [JO]: t => (t > 4300 ? "laugh" : "think") }, ms: WIG * 13, hands: H17,
    draw: t => {
      const off = t > downAt(H17[0]) + 250, mine = t > downAt(H17[1]) + 250
      return {
        left: left(mine ? 50 : 48, mine ? 59 : off ? 61 : 58), board: <Board />,
        play: <><Rack letters="_L_QONI" /><Word letters={[...TACOS, ...AKE, ...EAR2]} /><Tile {...drag(t, H17[0], 0, at(1, 2), theirs(1))} l="I" look={off ? "theirs" : "done"} shown={1 - inn(t, up(H17[0]) + 350)} />
          <Tile p={at(2, 2)} l="T" look={mine ? "oursLoose" : off ? "theirsLoose" : "done"} turn={off ? wig(t) : 0} /><Tile {...drag(t, H17[1], 0, at(3, 2), rack(2))} l="E" look={mine ? "ours" : off ? "theirsLoose" : "done"} turn={off && t < downAt(H17[1]) ? wig(t) : 0} /></>,
      }
    },
  },
  {
    text: "Stuck? Trade a tile from your hand or an island for 3 new ones.", faces: US, ms: 4200, hands: [H18],
    draw: t => {
      const gone = t > up(H18) + 150
      return {
        left: left(gone ? 52 : 50, 59), board: <Board />,
        play: <><Rack letters="_LEQONI" /><Word letters={[...TACOS, ...AKE, ...EAR2]} />{!gone && <Tile {...drag(t, H18, 0, at(2, 2), TRADE)} l="T" look={t > downAt(H18) ? "ours" : "oursLoose"} turn={t < downAt(H18) ? wig(t) : 0} />}{[..."ASM"].map((l, i) => <Tile key={l} p={i ? { x: rack(i - 1).x, y: RACK_Y + 32 } : rack(0)} l={l} look="ours" shown={pops(t, up(H18) + 350, i, 250)} />)}</>,
        trade: <Trade />,
      }
    },
  },
  {
    text: "The first side with no tiles left wins!", ms: 2000, faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ final: <><Final t={t} theme={{ ...T, accent: T.btn, onAccent: "#FFFFFF" }} title="Your side wins!" rows={[["Your side", 0], ["Their side", 14]]} colors={[OURS, THEIRS]} /><Small y={168} shown={prog(t, 900, 300)}><Dim>tiles left</Dim></Small></> }),
  },
])
