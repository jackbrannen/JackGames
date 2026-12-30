// Banana Wars' How to Play: 25 tap-through screens. 1-20 are Peaceful Mode, the
// default: 1 the race; 2 the two long words the board starts with; 3 your hand
// and Sam's; 4-5 you hang TACOS off one and submit it; 6 the Girls hang LIP off
// it too; 7 what the colors mean, and theirs are off limits; 8 Sam builds CAKE
// off your word; 9-10 letters stick together in your hand and move as one; 11
// the turn button makes them KITE; 12 an empty hand gets 7 more once it's
// submitted; 13 you and Sam build TEAR; 14 two taps pick it up, and it's turned
// and moved to make WEAR; 15 a broken word; 16-18 islands; 19 a trade; 20 undo.
// 21-24 are Chaotic Mode: white words are anyone's, light ones hold a word in
// place, and islands get taken both ways. 25 the end. The Girls' tiles only
// ever come from off the screen's left edge, as you'd see them. Every color
// and count here is what board.js works out for the same moves.
import def from "./game.js"
import { film, squad, US, moves, tap, dragged, pops, Bar, Btn, Put, Layer, Small, Dim, Strong, Teams, Final, OURS, THEIRS, FOOT, L, W } from "../../app/components/tutorial/film.jsx"
import { TurnIcon, UndoIcon } from "./screens/icons.jsx"
import { Clip, Pulse } from "../../app/components/tutorial/pieces.jsx"
import { clamp01, mix, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad({ us: ["Sam"], them: ["Alex", "Jo"] })
const [SAM, ALEX, JO] = [US[0], 0, 1]
const ALL = { you: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy" }
// The board's own colors. Dark: being built, locked. Loose: islands, broken
// words and anything not locked. Light: done, or in Chaotic Mode holding a word
// in place. White: done in Chaotic Mode.
const LOOK = { ours: ["#2B4F74", "#FFFFFF"], oursLoose: [OURS, "#FFFFFF"], oursLight: ["#C9DDF1", T.ink], theirs: ["#7A2F6C", "#FFFFFF"], theirsLoose: [THEIRS, "#FFFFFF"], theirsLight: ["#F3D2ED", T.ink], done: [T.tile, T.onTile] }
const S = 25, STUCK = 29
const at = (c, r = 0) => ({ x: 57.5 + c * S, y: 58 + r * S })   // the across word is row 0; the two cross at 9, 0
const RACK_Y = 268
const rack = i => ({ x: 61 + i * 32, y: RACK_Y })
const TRADE = { x: 283, y: RACK_Y }
const UNDO = { x: 283, y: 240 }
const TURN = { x: 278, y: 212 }
const GRAB = { x: 8, y: 9 }
const sams = i => ({ x: 86 + i * 16, y: 240 })           // Sam's hand, small over yours
const away = (c, r) => ({ x: 10, y: at(c, r).y })        // the Girls' tiles, off your screen
const on = p => ({ x: p.x + 4, y: p.y + 5 })            // where a finger taps a tile
const scaleAt = y => 0.83 + 0.17 * clamp01((y - 215) / 35)   // tiles are a little smaller on the board than in your hand

const Tile = ({ p, l, look = "done", shake = 0, turn = 0, pop = 0, sel, flash = 0, spark, shown = 1, lifted = 0, size = 1 }) => (
  <Put x={p.x - 14} y={p.y - 14} w={28} z={lifted ? 30 : 9} shown={shown} style={{ height: 28, borderRadius: 5, background: LOOK[look][0], color: LOOK[look][1], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 900, border: "1px solid rgba(42,31,0,0.35)", outline: sel ? `3px solid ${T.ink}` : "none", outlineOffset: -1, transform: `translateX(${shake}px) rotate(${turn}deg) scale(${scaleAt(p.y) * size * (1 + 0.12 * lifted + 0.14 * pop)})` }}>
    {l}
    {flash > 0 && <div style={{ position: "absolute", inset: -1, borderRadius: 5, background: "#E8231B", opacity: 0.6 * flash }} />}
    {spark && <div style={{ position: "absolute", top: -2, bottom: -2, width: 4, borderRadius: 2, background: "#1FE0CF", boxShadow: "0 0 6px 2px #1FE0CF", [spark]: -3 }} />}
  </Put>
)
// The starting words. The one going down runs on past the bottom of the board.
const LONG = [...[..."WATERMELON"].map((l, c) => [l, c, 0]), ...[..."IGHTING"].map((l, r) => [l, 9, r + 1])]
// The board, then Sam's hand: small, under the board, as the game shows it.
const Board = ({ sam = "AKEPGAS", t = 99999 }) => (
  <>
    <Put y={36} style={{ height: 193, background: T.panel, overflow: "hidden" }}>
      {Array.from({ length: 8 }, (_, r) => Array.from({ length: 10 }, (_, c) => <div key={`${r}${c}`} style={{ position: "absolute", left: at(c).x - L - 11.5, top: at(c, r).y - 36 - 11.5, width: 23, height: 23, borderRadius: 4, background: "rgba(42,31,0,0.06)" }} />))}
      {LONG.map(([l, c, r], i) => <div key={i} style={{ position: "absolute", left: at(c).x - L - 11.5, top: at(c, r).y - 36 - 11.5, width: 23, height: 23, borderRadius: 4, background: T.starter, color: T.onStarter, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 900, opacity: pops(t, 500, c + r, 60) }}>{l}</div>)}
    </Put>
    <Small y={231} w={32} size={12.5}><Strong>Sam</Strong></Small>
    {[...sam].map((l, i) => l !== "_" && <Bar key={i} x={sams(i).x - 7} y={sams(i).y - 8} w={14} h={16} pad={0} center size={10} weight={900} bg={LOOK.ours[0]} ink="#FFFFFF" style={{ borderRadius: 3 }}>{l}</Bar>)}
  </>
)
const Rack = ({ letters, t = 99999, start = 0 }) => [...letters].map((l, i) => l !== "_" && <Tile key={i} p={rack(i)} l={l} look="ours" shown={pops(t, start, i, 90)} />)
const Trade = ({ on, pressed }) => <Bar x={TRADE.x - 13} y={TRADE.y - 14} w={25} h={28} pad={0} center size={18} weight={900} bg={T.dark} ink="#FFFFFF" shown={on ? 1 : 0.45} style={{ transform: `scale(${1 - 0.1 * pressed})` }}>⇄</Bar>
const Undo = ({ on, pressed }) => <Bar x={UNDO.x - 13} y={UNDO.y - 11} w={25} h={22} pad={0} center bg={T.dark} ink="#FFFFFF" shown={on ? 1 : 0.45} style={{ transform: `scale(${1 - 0.1 * pressed})` }}><UndoIcon size={16} /></Bar>
const Turn = ({ across, pressed, shown }) => <Bar x={TURN.x - 15} y={TURN.y - 14} w={30} h={27} z={12} pad={0} center bg={T.dark} ink="#FFFFFF" shown={shown} style={{ transform: `scale(${1 - 0.1 * pressed})` }}><TurnIcon across={across} size={20} /></Bar>
const left = (a, b) => <><Teams y={9} boys={a} girls={b} /><Small y={11} x={L + 212} w={40}><Dim>left</Dim></Small></>

// The words, as [letter, column, row]: only the letters somebody plays.
const ACOS = [["A", 2, 1], ["C", 2, 2], ["O", 2, 3], ["S", 2, 4]]
const AKE = [["A", 3, 2], ["K", 4, 2], ["E", 5, 2]]
const IP = [["I", 7, 1], ["P", 7, 2]]
const ITE = [["I", 4, 3], ["T", 4, 4], ["E", 4, 5]]
const EAR = [["E", 5, 4], ["A", 6, 4], ["R", 7, 4]]
const EAR2 = [["E", 0, 1], ["A", 0, 2], ["R", 0, 3]]
// `looks` is one look for them all, or some of them by place ("0,0").
const Word = ({ letters, looks = "oursLight", ...rest }) => letters.map(([l, c, r]) => <Tile key={`${c},${r}`} p={at(c, r)} l={l} look={typeof looks === "string" ? looks : looks[`${c},${r}`] ?? "done"} {...rest} />)
const OURS_DONE = [...ACOS, ...AKE, ...ITE, ...EAR2]
const light = (side, ...spots) => Object.fromEntries(spots.map(s => [s, `${side}Light`]))
// What holds the Girls' S on the end of KITE.
const TO_S = ["2,1", "2,2", "3,2", "4,2", "4,3", "4,4", "4,5"]
const drag = (t, h, k, home, dest) => { const p = dragged(t, h, k, home, dest); return { p, lifted: p.lifted } }
// Loose tiles wiggle. Screens with one last a whole number of wiggles, so
// the next picks up level.
const WIG = 420
const wig = t => 4 * Math.sin((t / WIG) * 2 * Math.PI)
const no = (t, start) => (t > start && t < start + 380 ? 4 * Math.sin(((t - start) / 380) * 4 * Math.PI) : 0)   // it won't budge
const blip = (t, start) => (t > start && t < start + 380 ? Math.sin(((t - start) / 380) * Math.PI) : 0)
const inn = (t, start) => prog(t, start, 200)
const tapped = (t, at_) => Math.max(0, 1 - Math.abs(t - at_) / 140)
const Submit = ({ t = 0, at: at_ = -999, shown = 1, more }) => <Btn theme={T} label={more ? "Submit to get 7 more tiles" : "Submit"} pressed={tapped(t, at_)} shown={shown} />

const H4 = moves("you", ACOS.map(([, c, r], i) => ({ from: rack(i), to: at(c, r), at: 1000 + i * 1100, dur: 600 })), GRAB)
const H6 = moves(ALEX, IP.map(([, c, r], i) => ({ from: away(c, r), to: at(c, r), at: 1300 + i * 1200, dur: 800 })), GRAB)
const H7 = tap("you", on(at(7, 2)), 1900)
const H8 = moves(SAM, [...AKE.map(([, c, r], i) => ({ from: sams(i), to: at(c, r), at: 1000 + i * 1000, dur: 600 })), { tap: FOOT, at: 4700 }], GRAB)
const T_AT = rack(4), I_AT = { x: T_AT.x - STUCK, y: RACK_Y }, E_AT = { x: T_AT.x + STUCK, y: RACK_Y }
const H9 = moves("you", [{ from: rack(5), to: I_AT, at: 1100, dur: 900 }, { from: rack(6), to: E_AT, at: 2900, dur: 800 }], GRAB)
const H10 = moves("you", [{ from: T_AT, to: at(5, 3), at: 1300, dur: 900 }], GRAB)
const H13 = [moves("you", [{ from: rack(0), to: at(5, 4), at: 1000, dur: 600 }, { from: at(6, 6), to: at(6, 4), at: 3900, dur: 700 }, { from: rack(2), to: at(7, 4), at: 5400, dur: 600 }], GRAB), moves(SAM, [{ from: sams(5), to: at(6, 6), at: 2300, dur: 700 }], GRAB)]
const EAR_AT = at(5, 5)   // the middle of EAR once it's turned
const H14 = moves("you", [{ tap: on(at(6, 4)), at: 1200 }, { tap: on(at(6, 4)), at: 1900 }, { tap: on(TURN), at: 3100 }, { from: EAR_AT, to: at(0, 2), at: 4500, dur: 1000 }, { tap: FOOT, at: 6700 }], GRAB)
const H15 = moves("you", [{ from: at(0, 3), to: rack(0), at: 1200, dur: 700 }, { from: rack(0), to: at(0, 3), at: 3600, dur: 700 }, { tap: FOOT, at: 5300 }], GRAB)
const H16 = moves("you", [{ from: at(0, 1), to: rack(0), at: 1300, dur: 800 }], GRAB)
const H18 = moves("you", [{ from: rack(0), to: at(0, 1), at: 1200, dur: 800 }, { tap: FOOT, at: 3200 }], GRAB)
const H19 = moves("you", [{ tap: on(rack(3)), at: 1300 }, { tap: { x: TRADE.x + 4, y: TRADE.y + 4 }, at: 2500 }])
const H20 = moves("you", [{ from: rack(1), to: at(2, 5), at: 1100, dur: 800 }, { tap: { x: UNDO.x + 4, y: UNDO.y + 4 }, at: 3200 }], GRAB)
const H21 = moves(JO, [{ from: away(4, 6), to: at(4, 6), at: 2000, dur: 900 }], GRAB)
const H22 = moves("you", [{ tap: on(at(4, 6)), at: 1300 }, { tap: on(at(4, 4)), at: 2900 }])
const H23 = [moves(JO, [{ from: at(4, 3), to: away(4, 3), at: 1500, dur: 700 }], GRAB), moves("you", [{ from: at(4, 6), to: at(0, 4), at: 3400, dur: 1100 }], GRAB)]
const H24 = moves(ALEX, [{ from: at(0, 4), to: away(0, 4), at: 1500, dur: 900 }], GRAB)
const up = (h, k = 0) => h.p.holds[k][1]
const downAt = (h, k = 0) => h.p.holds[k][0]
// Sam's tile, small in Sam's hand and full size once it's picked up.
const picked = (t, h, k = 0) => ({ shown: t >= downAt(h, k) ? 1 : 0, size: 0.5 + 0.5 * prog(t, downAt(h, k), 200) })
// A strip turning around its letter number `k`, from across to down.
const turning = (letters, k, p) => letters.map(([l, c, r], i) => ({ l, p: mix(at(c, r), at(letters[k][1], r + i - k), p) }))
const HAND = "ELRQONI"   // the second hand; E and R get played

export default film(T, PEOPLE, [
  {
    text: "Boys and girls race to use up all their tiles. Everyone gets 30!", ms: 3400, faces: ALL,
    draw: t => ({
      sides: [["Boys", "You & Sam", OURS], ["Girls", "Alex & Jo", THEIRS]].map(([n, who, c], i) => (
        <Put key={n} y={70 + i * 108} shown={pops(t, 400, i, 500)} style={{ height: 96, background: c, color: "#FFFFFF", padding: "13px 14px" }}>
          <div style={{ fontSize: 21, fontWeight: 900, lineHeight: 1.2 }}>{n}</div>
          <div style={{ fontSize: 14, lineHeight: 1.5 }}>{who}</div>
          <div style={{ fontSize: 15, fontWeight: 900, lineHeight: 1.4, opacity: pops(t, 1500, i, 400) }}>30 tiles each = 60</div>
        </Put>
      )),
    }),
  },
  {
    text: "The board starts with two long words. They never move, and anyone can build on them.", ms: 3600, faces: ALL,
    draw: t => ({ left: left(60, 60), board: <Board t={t} /> }),
  },
  {
    text: "You hold 7 at a time. The small ones are your teammate Sam's.", ms: 5200, faces: ALL,
    draw: t => ({
      left: left(60, 60), board: <Board />,
      play: <><Rack letters="ACOSTIE" t={t} start={600} /><Pulse x={157} y={RACK_Y} w={226} h={34} t={t} start={1500} dur={1500} /><Pulse x={121} y={240} w={154} h={20} t={t} start={3300} dur={1600} /></>,
    }),
  },
  {
    text: "No turns! Drag your tiles to build a word off a letter that's already there.", faces: ALL, hands: [H4],
    draw: t => ({
      left: left(60, 60), board: <Board />,
      play: <><Rack letters="____TIE" />{ACOS.map(([l, c, r], i) => <Tile key={l} {...drag(t, H4, i, rack(i), at(c, r))} l={l} look="ours" />)}</>,
    }),
  },
  {
    text: "Tap Submit to check it. Real words turn light, and they're done.", faces: { ...ALL, you: "laugh", [SAM]: "laugh" }, ms: 2700, hands: [tap("you", FOOT, 1200)],
    draw: t => ({ left: left(t > 1400 ? 56 : 60, 60), board: <Board />, play: <><Rack letters="____TIE" /><Word letters={ACOS} looks={t > 1400 ? "oursLight" : "ours"} /></>, go: <Submit t={t} at={1200} shown={1 - inn(t, 1350)} /> }),
  },
  {
    text: "The Girls build on the same board, all at the same time.", faces: ALL, hands: [H6],
    draw: t => ({
      left: left(56, 60), board: <Board />,
      play: <><Rack letters="____TIE" /><Word letters={ACOS} />{IP.map(([l, c, r], i) => <Clip key={l}><Tile {...drag(t, H6, i, away(c, r), at(c, r))} l={l} look="theirs" /></Clip>)}</>,
    }),
  },
  {
    text: "Dark tiles are being built. Light ones are done. You can't touch or move the other team's.", faces: { ...ALL, you: "think" }, ms: 3000, hands: [H7],
    draw: t => ({
      left: left(56, t > 700 ? 58 : 60), board: <Board />,
      play: <><Rack letters="____TIE" /><Word letters={ACOS} /><Word letters={IP.slice(0, 1)} looks={t > 700 ? "theirsLight" : "theirs"} /><Tile p={at(7, 2)} l="P" look={t > 700 ? "theirsLight" : "theirs"} shake={no(t, 1920)} /></>,
    }),
  },
  {
    text: "Your team shares everything: Sam can build on your words, and you can build on Sam's.", faces: ALL, ms: 5600, hands: [H8],
    draw: t => {
      const done = t > 4900, used = AKE.filter((_, i) => t >= downAt(H8, i)).length
      return {
        left: left(done ? 53 : 56, 58), board: <Board sam={"___".slice(0, used) + "AKEPGAS".slice(used)} />,
        play: <><Rack letters="____TIE" /><Word letters={[...ACOS]} /><Word letters={IP} looks="theirsLight" />{AKE.map(([l, c, r], i) => <Tile key={l} {...drag(t, H8, i, sams(i), at(c, r))} {...picked(t, H8, i)} l={l} look={done ? "oursLight" : "ours"} />)}</>,
        go: <Submit t={t} at={4700} shown={inn(t, 4000) * (1 - inn(t, 4850))} />,
      }
    },
  },
  {
    text: "In your hand, drop letters side by side, and they stick together.", faces: ALL, ms: 4700, hands: [H9],
    draw: t => {
      const near = k => t > up(H9, k) - 330 && t < up(H9, k) + 60
      return {
        left: left(53, 58), board: <Board sam="___PGAS" />,
        play: <><Word letters={[...ACOS, ...AKE]} /><Word letters={IP} looks="theirsLight" />
          <Tile p={T_AT} l="T" look="ours" pop={blip(t, up(H9, 0) + 120) + blip(t, up(H9, 1) + 120)} spark={near(0) ? "left" : near(1) ? "right" : null} />
          <Tile {...drag(t, H9, 0, rack(5), I_AT)} l="I" look="ours" pop={blip(t, up(H9, 0) + 120) + blip(t, up(H9, 1) + 120)} />
          <Tile {...drag(t, H9, 1, rack(6), E_AT)} l="E" look="ours" pop={blip(t, up(H9, 1) + 120)} /></>,
      }
    },
  },
  {
    text: "Letters that are stuck together move together.", faces: ALL, ms: 3300, hands: [H10],
    draw: t => {
      const { p, lifted } = drag(t, H10, 0, T_AT, at(5, 3)), down = t > up(H10), gap = S + (STUCK - S) * clamp01((p.y - 215) / 35)
      return {
        left: left(53, 58), board: <Board sam="___PGAS" />,
        play: <><Word letters={[...ACOS, ...AKE]} /><Word letters={IP} looks="theirsLight" />{ITE.map(([l], i) => <Tile key={i} p={{ x: p.x + (i - 1) * gap, y: p.y }} lifted={lifted} l={l} look="ours" sel={down} />)}</>,
        turn: <Turn across shown={inn(t, up(H10) + 100)} pressed={0} />,
        go: <Submit more shown={inn(t, up(H10) + 200)} />,
      }
    },
  },
  {
    text: "Doesn't fit that way? Tap the turn button. Tap it again to turn them back.", faces: ALL, ms: 3200, hands: [tap("you", on(TURN), 1400)],
    draw: t => ({
      left: left(53, 58), board: <Board sam="___PGAS" />,
      play: <><Word letters={[...ACOS, ...AKE]} /><Word letters={IP} looks="theirsLight" />{turning([["I", 4, 3], ["T", 5, 3], ["E", 6, 3]], 0, prog(t, 1500, 250)).map(({ l, p }) => <Tile key={l} p={p} l={l} look="ours" sel />)}</>,
      turn: <Turn across={t < 1500} pressed={tapped(t, 1400)} />,
      go: <Submit more />,
    }),
  },
  {
    text: "Play your whole hand and submit it, and you get 7 more tiles.", faces: { ...ALL, you: "laugh", [SAM]: "laugh" }, ms: 3500, hands: [tap("you", FOOT, 1300)],
    draw: t => {
      const done = t > 1500
      return {
        left: left(done ? 50 : 53, 58), board: <Board sam="___PGAS" />,
        play: <><Word letters={[...ACOS, ...AKE]} /><Word letters={ITE} looks={done ? "oursLight" : "ours"} sel={t < 500} /><Word letters={IP} looks="theirsLight" /><Rack letters={HAND} t={t} start={1900} /></>,
        go: <Submit more t={t} at={1300} shown={1 - inn(t, 1450)} />,
      }
    },
  },
  {
    text: "Build words together. You can move each other's letters once they're on the board.", faces: ALL, ms: 7000, hands: H13,
    draw: t => ({
      left: left(50, 58), board: <Board sam={t >= downAt(H13[1]) ? "___PG_S" : "___PGAS"} />,
      play: <><Word letters={IP} looks="theirsLight" /><Rack letters="_L_QONI" /><Word letters={[...ACOS, ...AKE, ...ITE]} />
        <Tile {...drag(t, H13[0], 0, rack(0), at(5, 4))} l="E" look="ours" />
        <Tile {...(t < 3600 ? { ...drag(t, H13[1], 0, sams(1), at(6, 6)), ...picked(t, H13[1]) } : drag(t, H13[0], 1, at(6, 6), at(6, 4)))} l="A" look={t > up(H13[1]) + 250 && t < downAt(H13[0], 1) ? "oursLoose" : "ours"} />
        <Tile {...drag(t, H13[0], 2, rack(2), at(7, 4))} l="R" look="ours" /></>,
      go: <Submit shown={inn(t, 6200)} />,
    }),
  },
  {
    text: "Tap a tile twice to select all the letters it's joined to. Then turn them or drag them.", faces: ALL, ms: 7500, hands: [H14],
    draw: t => {
      const { p, lifted } = drag(t, H14, 0, EAR_AT, at(0, 2)), done = t > 6900, held = t > downAt(H14), down = t > up(H14)
      const flat = turning(EAR, 0, prog(t, 3200, 250))
      return {
        left: left(done ? 47 : 50, 58), board: <Board sam="___PG_S" />,
        play: <><Word letters={IP} looks="theirsLight" /><Rack letters="_L_QONI" /><Word letters={[...ACOS, ...AKE, ...ITE]} />
          {EAR.map(([l], i) => <Tile key={l} p={held ? { x: p.x, y: p.y + (i - 1) * S } : flat[i].p} lifted={lifted} l={l} look={done ? "oursLight" : "ours"} sel={!done && (t > 1900 || (t > 1200 && i === 1))} />)}</>,
        turn: <Turn across={t < 3200} pressed={tapped(t, 3100)} shown={inn(t, 1950) * (held && !down ? 0 : 1) * (1 - inn(t, 6850))} />,
        go: <Submit t={t} at={6700} shown={1 - inn(t, 6850)} />,
      }
    },
  },
  {
    text: "Pull a letter out of a word, and you have to fix it. Loose letters wiggle.", faces: { ...ALL, you: t => (t > 1500 && t < 4300 ? "think" : "happy") }, ms: 6200, hands: [H15],
    draw: t => {
      const off = t > downAt(H15) + 250, back = t > up(H15, 1), done = t > 5500
      const r = t < 2600 ? drag(t, H15, 0, at(0, 3), rack(0)) : drag(t, H15, 1, rack(0), at(0, 3))
      return {
        left: left(off && !done ? (back ? 48 : 50) : 47, 58), board: <Board sam="___PG_S" />,
        play: <><Word letters={IP} looks="theirsLight" /><Rack letters="_L_QONI" /><Word letters={[...ACOS, ...AKE, ...ITE]} /><Word letters={EAR2.slice(0, 2)} looks={!off || done ? "oursLight" : back ? "oursLight" : "oursLoose"} turn={off && !back ? wig(t) : 0} /><Tile {...r} l="R" look={off && !done ? "ours" : "oursLight"} /></>,
        go: <Submit t={t} at={5300} shown={inn(t, 4500) * (1 - inn(t, 5450))} />,
      }
    },
  },
  {
    text: "Tiles cut off from the long words are an island. They're the Boys' to fix.", faces: { ...ALL, you: "think", [SAM]: "think" }, ms: WIG * 9, hands: [H16],
    draw: t => {
      const off = t > downAt(H16) + 250
      return {
        left: left(off ? 50 : 47, 58), board: <Board sam="___PG_S" />,
        play: <><Word letters={IP} looks="theirsLight" /><Rack letters="_L_QONI" /><Word letters={[...ACOS, ...AKE, ...ITE]} /><Tile {...drag(t, H16, 0, at(0, 1), rack(0))} l="E" look={off ? "ours" : "oursLight"} /><Word letters={EAR2.slice(1)} looks={off ? "oursLoose" : "oursLight"} turn={off ? wig(t) : 0} /></>,
        go: <Submit shown={inn(t, up(H16) + 200)} />,
      }
    },
  },
  {
    text: "Islands count as tiles left, and you can't Submit until they're fixed.", faces: { ...ALL, you: "think", [SAM]: "think" }, ms: WIG * 9, hands: [tap("you", FOOT, 1300)],
    draw: t => ({
      left: left(50, 58), board: <Board sam="___PG_S" />,
      play: <><Word letters={IP} looks="theirsLight" /><Rack letters="EL_QONI" /><Word letters={[...ACOS, ...AKE, ...ITE]} /><Word letters={EAR2.slice(1)} looks="oursLoose" turn={wig(t)} flash={t > 1400 && t < 3200 ? Math.abs(Math.sin(((t - 1400) / 450) * Math.PI)) : 0} /></>,
      go: <Submit t={t} at={1300} />,
      toast: <Bar x={80} y={190} w={180} h={34} z={25} pad={0} center size={14} bg="#FFFFFF" ink={T.ink} shown={inn(t, 1450)} style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.3)" }}>Fix your island first.</Bar>,
    }),
  },
  {
    text: "To fix an island, join it back to the long words. Then you can Submit.", faces: ALL, ms: 4100, hands: [H18],
    draw: t => {
      const back = t > up(H18), done = t > 3400
      return {
        left: left(done ? 47 : 50, 58), board: <Board sam="___PG_S" />,
        play: <><Rack letters="_L_QONI" /><Word letters={[...ACOS, ...AKE, ...ITE]} /><Word letters={IP} looks="theirsLight" /><Tile {...drag(t, H18, 0, rack(0), at(0, 1))} l="E" look={done ? "oursLight" : "ours"} /><Word letters={EAR2.slice(1)} looks={done ? "oursLight" : back ? "ours" : "oursLoose"} turn={back ? 0 : wig(t)} /></>,
        go: <Submit t={t} at={3200} shown={1 - inn(t, 3350)} />,
      }
    },
  },
  {
    text: "Stuck? Tap a tile in your hand or an island, then the arrows, for 3 new ones.", faces: ALL, ms: 4300, hands: [H19],
    draw: t => {
      const gone = t > 2650, off = prog(t, 2650, 420)
      return {
        left: left(gone ? 49 : 47, 58), board: <Board sam="___PG_S" />,
        play: <><Rack letters="_L__ONI" /><Word letters={OURS_DONE} /><Word letters={IP} looks="theirsLight" /><Clip><Tile p={mix(rack(3), { x: 10, y: RACK_Y }, off)} l="Q" look="ours" sel={t > 1300 && !gone} /></Clip>{[..."ASM"].map((l, i) => <Tile key={l} p={rack([0, 2, 3][i])} l={l} look="ours" shown={pops(t, 3150, i, 250)} />)}</>,
        trade: <Trade on={t > 1300 && !gone} pressed={tapped(t, 2500)} />,
        undo: <Undo on={false} pressed={0} />,
      }
    },
  },
  {
    text: "Changed your mind? The back arrow undoes your own last move.", faces: ALL, ms: 4300, hands: [H20],
    draw: t => {
      const l = t < 3300 ? drag(t, H20, 0, rack(1), at(2, 5)) : { p: mix(at(2, 5), rack(1), prog(t, 3300, 300)) }
      return {
        left: left(49, 58), board: <Board sam="___PG_S" />,
        play: <><Rack letters="A_SMONI" /><Word letters={OURS_DONE} /><Word letters={IP} looks="theirsLight" /><Tile {...l} l="L" look="ours" /></>,
        trade: <Trade on={false} pressed={0} />,
        undo: <Undo on={t > up(H20) && t < 3300} pressed={tapped(t, 3200)} />,
        go: <Submit shown={inn(t, up(H20) + 100) * (1 - inn(t, 3300))} />,
      }
    },
  },
  {
    text: "Want a fight? In Chaotic Mode, finished words turn white, and anyone can move them or build on them!", faces: { ...ALL, [ALEX]: "laugh", [JO]: "laugh" }, hands: [H21],
    draw: t => {
      const on = t > up(H21)
      return {
        left: left(49, 58), board: <Board sam="___PG_S" />,
        play: <><Rack letters="ALSMONI" /><Word letters={OURS_DONE} looks={t < 900 ? "oursLight" : on ? light("theirs", ...TO_S) : "done"} /><Word letters={IP} looks={t < 900 ? "theirsLight" : "done"} /><Clip><Tile {...drag(t, H21, 0, away(4, 6), at(4, 6))} l="S" look="theirs" /></Clip></>,
      }
    },
  },
  {
    text: "Nobody can move a word being built, or the light tiles that connect it to the long words.", faces: { ...ALL, you: "think" }, ms: 4000, hands: [H22],
    draw: t => ({
      left: left(49, 58), board: <Board sam="___PG_S" />,
      play: <><Rack letters="ALSMONI" /><Word letters={OURS_DONE.filter(([l, c, r]) => !(c === 4 && r === 4))} looks={light("theirs", ...TO_S)} /><Tile p={at(4, 4)} l="T" look="theirsLight" shake={no(t, 2920)} /><Word letters={IP} looks="done" /><Tile p={at(4, 6)} l="S" look="theirs" shake={no(t, 1320)} /></>,
    }),
  },
  {
    text: "Islands can be taken too. Take one tile, and you inherit the whole thing!", faces: { you: "happy", [SAM]: "happy", [ALEX]: t => (t > 4700 ? "laugh" : "think"), [JO]: t => (t > 4700 ? "laugh" : "think") }, ms: WIG * 14, hands: H23,
    draw: t => {
      const off = t > downAt(H23[0]) + 250, mine = t > up(H23[1])
      return {
        left: left(mine ? 52 : 49, mine ? 58 : off ? 61 : t > 700 ? 57 : 58), board: <Board sam="___PG_S" />,
        play: <><Rack letters="ALSMONI" /><Word letters={OURS_DONE.filter(([, c, r]) => !(c === 4 && r > 2))} looks={t < 700 ? light("theirs", ...TO_S) : "done"} /><Word letters={IP} looks="done" />
          <Clip><Tile {...drag(t, H23[0], 0, at(4, 3), away(4, 3))} l="I" look={off ? "theirs" : t < 700 ? "theirsLight" : "done"} /></Clip>
          <Word letters={ITE.slice(1)} looks={mine ? "oursLoose" : off ? "theirsLoose" : t < 700 ? "theirsLight" : "done"} turn={off ? wig(t) : 0} />
          <Tile {...drag(t, H23[1], 0, at(4, 6), at(0, 4))} l="S" look={mine ? "oursLoose" : off ? "theirsLoose" : t < 700 ? "theirs" : "done"} turn={off && t < downAt(H23[1]) ? wig(t) : 0} /></>,
      }
    },
  },
  {
    text: "And while you have an island, your new words aren't locked. They can take them!", faces: { you: "think", [SAM]: "think", [ALEX]: "laugh", [JO]: "laugh" }, ms: WIG * 9, hands: [H24],
    draw: t => {
      const taken = t > downAt(H24) + 250
      return {
        left: left(taken ? 51 : 52, taken ? 59 : 58), board: <Board sam="___PG_S" />,
        play: <><Rack letters="ALSMONI" /><Word letters={OURS_DONE.filter(([, c, r]) => !(c === 4 && r > 2))} looks="done" /><Word letters={IP} looks="done" /><Word letters={ITE.slice(1)} looks="oursLoose" turn={wig(t)} /><Clip><Tile {...drag(t, H24, 0, at(0, 4), away(0, 4))} l="S" look={taken ? "theirs" : "oursLoose"} /></Clip></>,
      }
    },
  },
  {
    text: "The first side with no tiles left wins!", ms: 2000, faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ final: <><Final t={t} theme={{ ...T, accent: T.btn, onAccent: "#FFFFFF" }} title="Boys win!" rows={[["Boys", 0], ["Girls", 14]]} colors={[OURS, THEIRS]} /><Small y={168} shown={prog(t, 900, 300)}><Dim>tiles left</Dim></Small></> }),
  },
])
