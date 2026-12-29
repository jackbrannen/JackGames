// What On Earth's How to Play: 10 tap-through screens. You and Mia are the
// Earthlings, Dan and Leo the Aliens. 1 who's who; 2 the secret word; 3 the
// translator card; 4 a phrase as a clue, each word beginning with the card's next
// letter, in order; 5 the blank can be any word; 6 the Aliens guess; 7-8 Got it! and the points; 9 the
// next tries; 10 the end.
import def from "./game.js"
import { film, cast, tap, moves, pressOf, pops, bounce, Say, Title, Small, Dim, Strong, Bar, Btn, Put, Layer, Clock, Final, FOOT, L, W } from "../../app/components/tutorial/film.jsx"
import { Pulse } from "../../app/components/tutorial/pieces.jsx"
import { prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = cast("Mia", "Dan", "Leo")
const [MIA, DAN, LEO] = [0, 1, 2]
const CARD = "MS_TGAS"
const PHRASE = ["My", "ship", "hid", "the", "gold", "at", "sea"]   // one word per tile
const SAYS = "My ship hid the gold at sea!"
const TW = 33, TX = i => L + (W - 7 * 35 + 2) / 2 + i * 35

const Secret = ({ shown }) => <Put y={16} w={W - 8} shown={shown}><div style={{ fontSize: 13 }}><Dim>Your secret word</Dim></div><div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1.15 }}>Pirate</div></Put>
const Card = ({ letters = CARD, y = 134, p = () => 1 }) => (
  <>
    <Put y={y} shown={p(0)} style={{ height: 62, background: T.mid }} />
    {[...letters].map((l, i) => (
      <Bar key={i} x={TX(i)} y={y + 12} w={TW} h={38} pad={0} center size={19} weight={900} pop={p(i)} bg={l === "_" ? "transparent" : T.accent} ink={T.onAccent} style={{ boxSizing: "border-box", border: l === "_" ? `2px dashed ${T.accent}` : "none" }}>{l === "_" ? "" : l}</Bar>
    ))}
  </>
)
const Glow = ({ i, t, start, dur = 480 }) => <Pulse x={TX(i) + TW / 2} y={165} w={TW} h={38} t={t} start={start} dur={dur} />
// The phrase word by word, each one under the tile it begins with.
const Decode = ({ t = 99999, start = 0, step = 200 }) => PHRASE.map((w, i) => (
  <Layer key={w} shown={pops(t, start, i, step)}>
    <Bar x={TX(i)} y={202} w={TW} h={30} pad={0} center gap={0} size={13} weight={600} bg={T.panel} ink="#FFFFFF"><Strong color={T.accent}>{w[0]}</Strong>{w.slice(1)}</Bar>
  </Layer>
))
const TRIES = [[CARD, "1st try", "3 points"], ["B_RT_EL", "2nd try", "2 points"], ["_K_O_D_", "3rd try", "1 point"]]
const clock = left => <Clock y={123} w={W} left={left} bg={T.panel} color={T.accent} />

export default film(T, PEOPLE, [
  {
    text: "Each round, two people are Earthlings. Everyone else is an Alien.", ms: 2300, faces: { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" },
    draw: t => ({ who: [["Earthlings", "You & Mia", T.accent, "#000000"], ["Aliens", "Dan & Leo", T.panel, "#FFFFFF"]].map(([a, b, bg, ink], i) => <Bar key={a} y={104 + i * 60} h={52} bg={bg} ink={ink} pop={pops(t, 500, i, 500)}><Dim>{a}</Dim><Strong>{b}</Strong></Bar>) }),
  },
  {
    text: "The Earthlings get a secret word.", faces: { you: "shush", [MIA]: "shush" }, hands: [tap("you", FOOT, 1100)],
    draw: (t, h) => ({ word: <Secret shown={prog(t, 1300, 250)} />, ready: <Btn theme={T} label="Ready" shown={1 - prog(t, 1250, 200)} pressed={pressOf(h)} /> }),
  },
  {
    text: "Everyone sees the translator card: some letters and a blank.", ms: 3000, faces: { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" },
    draw: t => ({ word: <Secret />, card: <Card p={i => pops(t, 600, i, 120)} /> }),
  },
  {
    text: "Say a phrase as a clue. Each word begins with the next letter, in order.", ms: 5000, faces: { you: "happy", [MIA]: "happy", [DAN]: "think", [LEO]: "think" },
    draw: t => ({
      clock: clock(1 - 0.2 * (t / 5000)), word: <Secret />, card: <><Card />{PHRASE.map((w, i) => <Glow key={w} i={i} t={t} start={1300 + i * 480} />)}</>,
      say: <Say who="you" says={SAYS} t={t} start={900} y={84} />,
      decode: <Decode t={t} start={1300} step={480} />,
    }),
  },
  {
    text: "A blank can be any letter, so that word can be anything.", ms: 3000, faces: { you: "happy", [MIA]: "happy", [DAN]: "think", [LEO]: "think" },
    draw: t => ({ clock: clock(0.8 - 0.1 * (t / 3000)), word: <Secret />, card: <><Card /><Glow i={2} t={t} start={900} dur={1800} /></>, say: <Say who="you" says={SAYS} t={99999} start={0} y={84} />, decode: <Decode /> }),
  },
  {
    text: "The Aliens guess the secret word out loud until time runs out.", ms: 4300, faces: { you: "happy", [MIA]: "happy", [DAN]: t => (t > 2600 ? "laugh" : "think"), [LEO]: "think" },
    draw: t => ({ word: <Secret />, clock: clock(0.7 - 0.3 * (t / 4300)), card: <Card />, decode: <Decode />, leo: <Say who={LEO} says="Sailor?" t={t} start={900} end={2300} />, dan: <Say who={DAN} says="Pirate!" t={t} start={2600} /> }),
  },
  {
    text: "When someone gets it, tap who it was.", faces: { you: "happy", [MIA]: "happy", [DAN]: "laugh", [LEO]: "happy" }, ms: 3200,
    hands: [moves("you", [{ tap: FOOT, at: 1100 }, { tap: { x: 214, y: 162 }, at: 2300 }])],
    draw: (t, h) => ({
      word: <Secret />, clock2: clock(0.4),
      card: <Layer shown={1 - prog(t, 1250, 200)}><Card /><Decode /></Layer>,
      got: <Btn theme={T} label="Got it!" shown={1 - prog(t, 1250, 200)} pressed={h[0].press} />,
      pick: <Layer shown={prog(t, 1450, 250)}>{["Dan", "Leo", "No one"].map((n, i) => <Bar key={n} y={134 + i * 48} h={42} bg={t >= 2300 && !i ? T.accent : T.panel} ink={t >= 2300 && !i ? "#000000" : "#FFFFFF"}>{n}</Bar>)}</Layer>,
    }),
  },
  {
    text: "Both Earthlings and the Alien who got it score points.", ms: 2600, faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "happy" },
    draw: t => ({ pts: ["You", "Mia", "Dan"].map((n, i) => <Layer key={n}><Bar y={100 + i * 50} w={56} h={44} pad={0} center size={18} weight={900} bg={T.accent} ink="#000000" pop={bounce(t, 700 + i * 300)}>+3</Bar><Bar y={100 + i * 50} x={L + 56} w={W - 56} h={44} bg={T.panel} ink="#FFFFFF" pop={bounce(t, 700 + i * 300)}>{n}</Bar></Layer>) }),
  },
  {
    text: "Nobody got it? Same word, but a new card: more blanks, fewer points.", ms: 7600, faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" },
    draw: t => {
      // Time runs out on one card, then the next one comes in with more blanks.
      const n = t > 4900 ? 2 : t > 2300 ? 1 : 0, from = [0, 2300, 4900][n]
      const [letters, name, pts] = TRIES[n]
      return {
        word: <Secret />, clock3: clock(n ? 1 - 0.35 * prog(t, from + 900, 2600, x => x) : 0.35 - 0.35 * prog(t, 300, 900, x => x)),
        card3: <Layer shown={n ? 1 : 1 - prog(t, 2050, 200)}>
          <Card letters={letters} p={i => (n ? pops(t, from, i, 70) : 1)} />
          {[...letters].map((l, i) => l === "_" && n > 0 && <Glow key={i} i={i} t={t} start={from + 900} dur={1300} />)}
          <Bar y={204} h={42} bg={T.panel} ink="#FFFFFF" pop={n ? pops(t, from + 300) : pops(t, 0)}><Dim>{name}</Dim><Strong color={T.accent}>{pts}</Strong></Bar>
        </Layer>,
        up: <Bar y={256} h={38} center bg={T.accent} ink="#000000" pop={bounce(t, 1200)} shown={1 - prog(t, 2050, 200)}>Time's up!</Bar>,
      }
    },
  },
  {
    text: "Everyone gets to be an Earthling twice. The highest score wins!", ms: 2200, faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} rows={[["You", 11], ["Dan", 9], ["Mia", 8], ["Leo", 6]]} /> }),
  },
])
