// Mind Reader's How to Play: 7 tap-through screens. 1-2 everyone types words
// that go with the base word; 3 matches; 4 a real term counts double; 5 words
// nobody else typed; 6 Mia picks the next word; 7 the final scores.
import def from "./game.js"
import { film, cast, moves, tap, everyone, pressOf, pops, bounce, Title, Small, Dim, Strong, Bar, Btn, Input, Put, Layer, Clock, Final, FOOT_Y, L, W } from "../../app/components/tutorial/film.jsx"
import { typed, typedEnd, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = cast("Mia", "Dan", "Leo")
const [MIA, DAN, LEO] = [0, 1, 2]
const ALL = { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" }
const MINE = ["beach", "castle", "box", "hot"]
const AT = [600, 1500, 2450, 3200]
const MS1 = 4200

const Base = () => <Put y={14} w={W - 8}><div style={{ fontSize: 13 }}><Dim>What goes with</Dim></div><div style={{ fontSize: 34, fontWeight: 900, lineHeight: 1.1 }}>Sand</div></Put>
const wide = w => w.length * 9 + 18
const Chips = ({ words, y, t = 99999, start = [], on }) => words.map((w, i) => (
  <Bar key={w} x={L + words.slice(0, i).reduce((s, x) => s + wide(x) + 5, 0)} y={y} w={wide(w)} h={34} pad={0} center size={14.5} bg={on === w ? T.accent : T.panel} ink={T.ink} pop={pops(t, start[i] ?? -9999)}>{w}</Bar>
))
const Row = ({ t, y, who, n, start }) => <Bar y={y} h={26} bg={T.panel} ink={T.ink} size={14}>{who}<span style={{ fontSize: 17, letterSpacing: "1px", opacity: 0.75 }}>{typed("•".repeat(n), t, start, 150)}</span></Bar>
const typing = (t, live = true) => {
  const i = AT.findLastIndex(a => t >= a)
  const now = i < 0 ? "" : typed(MINE[i], t, AT[i], 65)
  const added = i >= 0 && t > typedEnd(MINE[i], AT[i], 65) + 180
  return (
    <>
      <Clock y={72} w={W} left={1 - 0.75 * Math.min(1, t / 6000)} bg={T.panel} color={T.dark} />
      <Input theme={T} y={90} w={W - 66} h={42} t={t} text={added ? "" : now} hint="Type a word" live={live} />
      <Bar x={L + W - 60} y={90} w={60} h={42} pad={0} center bg={T.dark} ink="#FFFFFF" size={15}>Add</Bar>
      <Small y={140} size={12.5}><Dim>Your words</Dim></Small>
      <Chips words={MINE} y={160} t={t} start={MINE.map((w, k) => typedEnd(w, AT[k], 65) + 180)} />
      <Row t={t} y={201} who="Mia" n={9} start={800} /><Row t={t} y={230} who="Dan" n={12} start={600} /><Row t={t} y={259} who="Leo" n={7} start={1000} />
    </>
  )
}
// One of your words, and everyone who typed it.
const Who = ({ y, word, term, whos, t, start, how, pts }) => (
  <Layer shown={prog(t, start, 250)}>
    <Bar y={y} h={38} bg="#D5CAFA" ink={T.ink} size={17} weight={900} gap={0}>{term && <Dim>sand</Dim>}{word}</Bar>
    {whos.map((n, i) => <Bar key={n} x={L + i * 63} y={y + 44} w={59} h={32} pad={0} center size={14} bg={term ? T.accent : T.wl} ink={term ? T.onAccent : "#FFFFFF"} pop={pops(t, start + 400, i, 260)}>{n}</Bar>)}
    <Put y={y + 84} shown={prog(t, start + 1500, 250)} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14.5 }}><Dim>{how}</Dim><span style={{ background: T.dark, color: "#FFFFFF", fontWeight: 900, padding: "3px 9px", fontSize: 16 }}>{pts ? `+${pts}` : 0}</span></Put>
  </Layer>
)
const head = <Title><Dim>Your words for</Dim> Sand</Title>

export default film(T, PEOPLE, [
  {
    text: "Everyone sees the same word, and types all they can to go with it.", ms: MS1, faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" },
    draw: t => ({ base: <Base />, type: typing(t) }),
  },
  {
    text: "Try to read their minds, before time runs out!", faces: { you: "happy", [MIA]: "think", [DAN]: "think", [LEO]: "happy" }, hands: everyone(["you", MIA, DAN, LEO], { x: 170, y: FOOT_Y }, 1100),
    draw: (t, h) => ({ base: <Base />, type: typing(MS1 + t, t < 1100), done: <Btn theme={T} label="Done" pressed={pressOf(h)} /> }),
  },
  {
    text: "You get a point for each other person who typed your word.", ms: 3000, faces: { you: "laugh", [MIA]: "happy", [LEO]: "happy", [DAN]: "think" },
    draw: t => ({ head, a: <Who y={56} word="beach" whos={["You", "Mia", "Leo"]} t={t} start={500} how="2 matches" pts={2} /> }),
  },
  {
    text: "Matches count double if it makes a real term, like sandcastle.", ms: 3000, faces: { you: "laugh", [DAN]: "laugh", [MIA]: "happy", [LEO]: "happy" },
    draw: t => ({ head, a: <Who y={56} word="beach" whos={["You", "Mia", "Leo"]} t={99999} start={0} how="2 matches" pts={2} />, b: <Who y={176} word="castle" term whos={["You", "Dan"]} t={t} start={500} how="1 match × 2" pts={2} /> }),
  },
  {
    text: "A real term only you typed is worth 2. Any other word gets nothing.", ms: 4700, faces: { you: "laugh", [MIA]: "think", [DAN]: "think", [LEO]: "think" },
    draw: t => ({ head, c: <Who y={56} word="box" term whos={["You"]} t={t} start={500} how="only you" pts={2} />, d: <Who y={176} word="hot" whos={["You"]} t={t} start={2500} how="only you" pts={0} /> }),
  },
  {
    text: "Then someone picks the next word from everything you all typed.", faces: { [MIA]: "happy" }, hands: [moves(MIA, [{ tap: { x: L + 100, y: 128 }, at: 1400 }, { tap: { x: 205, y: 317 }, at: 2500 }])],
    draw: (t, h) => ({
      pick: <><Title>Pick the next word</Title><Chips words={MINE} y={62} /><Chips words={["dune", "storm", "paper"]} y={104} on={t >= 1400 ? "storm" : null} /><Chips words={["crab", "man", "flip-flops"]} y={146} /></>,
      use: <Btn theme={T} label={t >= 1400 ? "Use storm" : "Pick a word"} on={t >= 1400} pressed={t > 2200 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "Everyone gets a turn to pick. Then the highest score wins!", ms: 2200, faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} rows={[["You", 23], ["Mia", 19], ["Leo", 15], ["Dan", 12]]} /> }),
  },
])
