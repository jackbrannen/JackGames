// The Game of What's How to Play: 10 tap-through screens. 1 everyone writes a
// question; 2-6 Mia's comes up first, so you answer, vote, like and see the
// points; 7-9 yours comes up, so you only vote, and two people match; 10 the
// final scores. You sit top right; Mia, Dan and Leo cluster bottom left.
import def from "./game.js"
import { film, cast, tap, moves, everyone, pressOf, pops, bounce, Title, Small, Dim, Strong, Bar, Btn, Input, Ballot, Cards, Final, Layer, FOOT, FOOT_Y, TYPE, L } from "../../app/components/tutorial/film.jsx"
import { typed, typedEnd, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = cast("Mia", "Dan", "Leo")
const [MIA, DAN, LEO] = [0, 1, 2]
const ALL = { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" }

const MY_Q = "What's a terrible baby name?"
const MIA_Q = "What shouldn't a pilot say?"
const MINE = "Who wants to drive?"
const ANSWERS = ["Oops!", MINE, "Anyone smell that?"]
const NOTA = "None of the above"

const Question = ({ by, text }) => (
  <>
    <Small y={18} size={12.5}><Strong>{by}</Strong><Dim> question</Dim></Small>
    <Bar y={38} h={42} bg={T.dark} ink={T.onDark}>{text}</Bar>
  </>
)
const first = <Question by="Mia's" text={MIA_Q} />
const second = <Question by="Your" text={MY_Q} />

const S1 = typedEnd(MY_Q, 500, TYPE) + 800
const S2 = typedEnd(MINE, 900, TYPE) + 900
const Dots = ({ t, row, who, n, start, per, end }) => (
  <Bar y={166 + row * 46} bg={T.panel} ink={T.onPanel} size={14}>
    {who}<span style={{ fontSize: 17, letterSpacing: "1px", opacity: 0.75 }}>{typed("•".repeat(n), Math.min(t, end), start, per)}</span>
  </Bar>
)
const vote = (t, at, pick) => (t >= at ? pick : null)
const ballot = (t, pick, more) => <Ballot t={t} theme={T} y={118} gap={43} h={38} options={[...ANSWERS, NOTA]} mine={MINE} pick={pick} {...more} />
const note = text => <Small y={91}><Dim>{text}</Dim></Small>
const row = i => 118 + i * 43 + 22

const CARDS_1 = [
  { text: "Anyone smell that?", by: "Leo", pts: 0, likes: 1 },
  { text: "Oops!", by: "Dan", pts: 2, chose: "You & Leo" },
  { text: MINE, by: "You", pts: 2, chose: "Mia & Dan" },
]
const CARDS_2 = [
  { text: "Soup", by: "Dan", pts: 1, chose: "Leo" },
  { text: "Wi-Fi", by: "Mia & Leo", pts: 1, chose: "You", twin: true },
]

export default film(T, PEOPLE, [
  {
    text: "First, everyone writes a question that invites funny answers.",
    faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" }, hands: everyone(["you", MIA, DAN, LEO], { x: 170, y: FOOT_Y }, S1),
    draw: (t, h) => ({
      write: <>
        <Title>Write a question</Title>
        <Input theme={T} y={56} t={t} text={typed(MY_Q, t, 500, TYPE)} size={15} hint="Write a question for everyone…" live={t >= 500 && t < S1} />
        {["Mia", "Dan", "Leo"].map((who, i) => <Dots key={who} t={t} row={i - 1} who={who} n={[20, 16, 22][i]} start={[900, 600, 1200][i]} per={70} end={S1} />)}
      </>,
      go: <Btn theme={T} label="Submit question" on={t > 600} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Each question gets a round. Everyone but its writer answers it.",
    faces: { you: "think", [DAN]: "think", [LEO]: "think" }, hands: everyone(["you", DAN, LEO], { x: 170, y: FOOT_Y }, S2),
    draw: (t, h) => ({
      q: first,
      answer: <>
        <Input theme={T} y={110} t={t} text={typed(MINE, t, 900, TYPE)} hint="Your answer…" live={t >= 900 && t < S2} />
        <Dots t={t} row={0} who="Dan" n={5} start={1300} per={130} end={S2} />
        <Dots t={t} row={1} who="Leo" n={18} start={1000} per={70} end={S2} />
      </>,
      go: <Btn theme={T} label="Submit answer" on={t > 1000} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Then the answers show up without names.", ms: 2600,
    faces: ALL,
    draw: t => ({ q: first, note: note("Vote for your favorite."), ballot: ballot(t, null, { at: 700 }) }),
  },
  {
    text: "Everyone votes for a favorite, even Mia. You can't pick your own.",
    faces: ALL, hands: [moves("you", [{ tap: { x: L + 130, y: row(0) }, at: 1200 }, { tap: FOOT, at: 2300 }]), ...everyone([MIA, DAN, LEO], { x: 170, y: FOOT_Y }, 2000)], ms: 3700,
    draw: (t, h) => ({ q: first, note: note("Vote for your favorite."), ballot: ballot(99999, vote(t, 1200, "Oops!")), go: <Btn theme={T} label={t >= 1200 ? "Lock in vote" : "Pick your favorite"} on={t >= 1200} shown={1 - prog(t, 3100, 250)} pressed={t > 1800 ? pressOf(h) : 0} /> }),
  },
  {
    text: "Like any other answers you enjoy. Likes are just for fun!",
    faces: ALL, hands: [tap("you", { x: L + 240, y: row(2) }, 1000)],
    draw: t => ({ q: first, note: note("Vote for your favorite."), ballot: ballot(99999, "Oops!", { liked: vote(t, 1000, ANSWERS[2]) }) }),
  },
  {
    text: "Every vote is a point for whoever wrote that answer.", ms: 3300,
    faces: { you: t => (t > 2600 ? "laugh" : "happy"), [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" },
    draw: t => ({ q: first, cards: <Cards t={t} theme={T} y={98} cards={CARDS_1} starts={[800, 1600, 2400]} /> }),
  },
  {
    text: "When it's your question, sit back while everyone else answers.", ms: 3300,
    faces: { you: "happy", [MIA]: "think", [DAN]: "think", [LEO]: "think" },
    draw: t => ({
      q: second,
      dots: <>{["Mia", "Dan", "Leo"].map((who, i) => <Layer key={who}><Dots t={t} row={i - 1} who={who} n={[5, 4, 5][i]} start={[1000, 1500, 1900][i]} per={150} end={9999} /></Layer>)}</>,
    }),
  },
  {
    text: "Then everyone votes, and that includes you.",
    faces: ALL, hands: [moves("you", [{ tap: { x: L + 130, y: row(1) }, at: 1500 }, { tap: FOOT, at: 2600 }]), ...everyone([MIA, DAN, LEO], { x: 170, y: FOOT_Y }, 2300)], ms: 4000,
    draw: (t, h) => ({
      q: second, note: note("Vote for your favorite."),
      ballot2: <Ballot theme={T} y={118} gap={43} h={38} options={["Soup", "Wi-Fi", NOTA]} pick={vote(t, 1500, "Wi-Fi")} />,
      go: <Btn theme={T} label={t >= 1500 ? "Lock in vote" : "Pick your favorite"} on={t >= 1500} shown={1 - prog(t, 3400, 250)} pressed={t > 2100 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "Mia and Leo match! They both get its votes, plus a bonus.", ms: 3400,
    faces: { you: "happy", [MIA]: t => (t > 1900 ? "laugh" : "happy"), [DAN]: "happy", [LEO]: t => (t > 1900 ? "laugh" : "happy") },
    draw: t => ({
      q: second, cards: <Cards t={t} theme={T} y={98} cards={CARDS_2} starts={[800, 1600]} />,
      bonus: <Bar y={212} bg={T.accent} ink={T.onAccent} size={14} gap={5} pop={bounce(t, 2500)} shown={prog(t, 2500, 200)}><Strong>Mia</Strong><Dim>and</Dim><Strong>Leo</Strong><Dim>get</Dim><Strong>+2 each</Strong></Bar>,
    }),
  },
  {
    text: "After every question has had a turn, the highest score wins!", ms: 2200,
    faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} rows={[["You", 9], ["Leo", 7], ["Mia", 6], ["Dan", 5]]} /> }),
  },
])
