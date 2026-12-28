// Drawful's How to Play: 11 tap-through screens. 1 everyone draws a secret
// prompt; 2-7 Mia's drawing comes up, so you write a fake title, vote and see
// the points; 8-10 yours comes up, so you keep quiet while the others write
// and vote, and two fakes match; 11 the final scores.
import def from "./game.js"
import { film, cast, tap, moves, everyone, pressOf, bounce, Title, Small, Dim, Strong, Bar, Btn, Input, Ballot, Cards, Final, Sketch, drawing, circle, curve, FOOT, FOOT_Y, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { typed, typedEnd, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = cast("Mia", "Dan", "Leo")
const [MIA, DAN, LEO] = [0, 1, 2]
const ALL = { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" }
const REAL = "Sunburned snowman"
const FAKE = "Angry ketchup"
const OPTIONS = ["Tomato stack", REAL, "Bad skydive", FAKE]

// A cat in a tie behind a desk, drawn on a 250 × 170 canvas.
const CAT = [
  circle(125, 62, 32), [[100, 42], [98, 14], [118, 31]], [[132, 31], [152, 14], [150, 42]],
  circle(114, 57, 3, 8), circle(136, 57, 3, 8), curve([113, 72], [125, 84], [137, 72]),
  [[92, 62], [70, 56]], [[92, 70], [70, 74]], [[158, 62], [180, 56]], [[158, 70], [180, 74]],
  [[125, 95], [117, 104], [125, 132], [133, 104], [125, 95]], [[40, 133], [210, 133], [210, 160], [40, 160], [40, 133]],
]
const CAT_INK = CAT.map((_, i) => (i === 10 ? "#E53935" : i === 11 ? "#8D5524" : "#1A1A1A"))
// A red snowman under a big sun.
const SNOW = [circle(125, 118, 38), circle(125, 58, 24), circle(117, 53, 2.5, 8), circle(133, 53, 2.5, 8), curve([116, 68], [125, 60], [134, 68]), [[88, 110], [58, 88]], [[162, 110], [192, 88]], circle(214, 32, 17), [[190, 32], [180, 32]], [[214, 56], [214, 66]], [[197, 49], [190, 56]]]
const SNOW_INK = SNOW.map((_, i) => (i < 7 ? "#E53935" : "#FB8C00"))

const CANVAS = { x: L, y: 88 }
const S1 = drawing("you", CAT, CANVAS, 700, { speed: 0.5, then: { x: 210, y: FOOT_Y + 5 } })
const Pic = ({ strokes, inks }) => <Sketch x={L} y={48} w={W} h={100} k={100 / 170} strokes={strokes} inks={inks} line={4.4} bg="#FFFFFF" />
// The picture is centered in its frame: the drawings are 250 wide at 0.59.
const mid = list => list.map(pts => pts.map(([x, y]) => [x + 87, y]))
const mia = <><Title><span style={{ color: T.nameInk }}>Mia's</span> drawing</Title><Pic strokes={mid(SNOW)} inks={SNOW_INK} /></>
const mine = <><Title>Your drawing</Title><Pic strokes={mid(CAT)} inks={CAT_INK} /></>

const S3 = typedEnd(FAKE, 900, TYPE) + 900
const Row = ({ t, y, who, n, start, end = 9999 }) => (
  <Bar y={y} h={36} bg={T.panel} ink={T.onPanel} size={14}>{who}<span style={{ fontSize: 17, letterSpacing: "1px", opacity: 0.75 }}>{typed("•".repeat(n), Math.min(t, end), start, 80)}</span></Bar>
)
const rowY = i => 156 + i * 34
const ballot = (t, pick, at) => <Ballot t={t} at={at} theme={T} y={156} gap={34} h={30} options={OPTIONS} mine={FAKE} pick={pick} />
const CARDS_1 = [
  { text: "Tomato stack", by: "Leo", pts: 0 },
  { text: "Bad skydive", by: "Dan", pts: 1, chose: "Leo" },
  { text: FAKE, by: "You", pts: 1, chose: "Dan" },
  { text: REAL, real: true, pts: 1, chose: "You" },
]
const cards = (t, starts) => <Cards t={t} theme={T} good={T.good} y={154} gap={42} h={39} cards={CARDS_1} starts={starts} />
const TITLES_2 = ["Cat at work", "Cat's job interview", "Mayor of Catville"]
const CARDS_2 = [
  { text: "Mayor of Catville", by: "Mia", pts: 1, chose: "Leo" },
  { text: "Cat at work", by: "Dan & Leo", pts: 1, chose: "Mia", twin: true },
  { text: "Cat's job interview", real: true, pts: 1, chose: "Dan" },
]

export default film(T, PEOPLE, [
  {
    text: "Everyone gets a secret prompt to draw. No letters or numbers!",
    faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" }, hands: [S1, ...everyone([MIA, DAN, LEO], { x: 170, y: FOOT_Y }, S1.p.taps[0] - 300)],
    draw: (t, h) => ({
      draw: <>
        <Small y={18} size={12.5}><Dim>Your prompt</Dim></Small>
        <Bar y={38} h={40} bg={T.accent} ink={T.onAccent}>Cat's job interview</Bar>
        <Sketch {...CANVAS} w={W} h={170} strokes={CAT} inks={CAT_INK} t={t} hand={S1} />
      </>,
      go: <Btn theme={T} label={t > 900 ? "Done drawing" : "Draw something first"} on={t > 900} pressed={t > S1.p.taps[0] - 450 ? pressOf(h) : 0} />,
    }),
  },
  { text: "Then the drawings come up one at a time. This one's Mia's.", ms: 1800, faces: ALL, draw: () => ({ pic: mia }) },
  {
    text: "Everyone but the artist makes up a fake title for it.",
    faces: { you: "think", [DAN]: "think", [LEO]: "think" }, hands: everyone(["you", DAN, LEO], { x: 170, y: FOOT_Y }, S3),
    draw: (t, h) => ({
      pic: mia,
      fake: <><Input theme={T} y={158} h={42} t={t} text={typed(FAKE, t, 900, TYPE)} hint="Your fake title…" live={t >= 900 && t < S3} />
        <Row t={t} y={206} who="Dan" n={11} start={1300} end={S3} /><Row t={t} y={246} who="Leo" n={12} start={1050} end={S3} /></>,
      go: <Btn theme={T} label="Submit" on={t > 1000} pressed={pressOf(h)} />,
    }),
  },
  { text: "The real title gets mixed in with the fakes.", ms: 2700, faces: ALL, draw: t => ({ pic: mia, ballot: ballot(t, null, 600) }) },
  {
    text: "Vote for the title you think is real.",
    faces: { you: "happy", [DAN]: "think", [LEO]: "think" }, hands: [moves("you", [{ tap: { x: L + 130, y: rowY(1) + 18 }, at: 1100 }, { tap: FOOT, at: 2200 }]), ...everyone([DAN, LEO], { x: 170, y: FOOT_Y }, 1900)], ms: 3500,
    draw: (t, h) => ({ pic: mia, ballot: ballot(99999, t >= 1100 ? REAL : null), go: <Btn theme={T} label={t >= 1100 ? "Lock in vote" : "Pick a title"} on={t >= 1100} shown={1 - prog(t, 2900, 250)} pressed={t > 1700 ? pressOf(h) : 0} /> }),
  },
  {
    text: "The fakes turn over first. Each vote yours gets is 1 point.", ms: 3400, faces: ALL,
    draw: t => ({ pic: mia, cards: cards(t, [800, 1600, 2400, Infinity]) }),
  },
  {
    text: "Then the real title! You get a point for finding it, and so does Mia.", ms: 3000,
    faces: { you: t => (t > 1000 ? "laugh" : "happy"), [MIA]: t => (t > 1600 ? "laugh" : "happy"), [DAN]: "happy", [LEO]: "happy" },
    draw: t => ({
      pic: mia, cards: cards(t, [-9999, -9999, -9999, 600]),
      artist: <Bar y={326} x={132} w={163} h={32} bg={T.accent} ink={T.onAccent} size={14} gap={5} center pop={bounce(t, 1600)} shown={prog(t, 1600, 200)}><Strong>Mia</Strong><Dim>gets</Dim><Strong>+1</Strong></Bar>,
    }),
  },
  {
    text: "When it's your drawing, sit back while everyone writes fakes.", ms: 3200,
    faces: { you: "shush", [MIA]: "think", [DAN]: "think", [LEO]: "think" },
    draw: t => ({ pic2: mine, coming: ["Mia", "Dan", "Leo"].map((who, i) => <Row key={who} t={t} y={160 + i * 42} who={who} n={[14, 11, 11][i]} start={[1000, 1500, 1900][i]} />) }),
  },
  {
    text: "Then they vote for the real title. Don't give it away!", ms: 3600,
    faces: { you: "shush", [MIA]: "think", [DAN]: "think", [LEO]: "think" }, hands: everyone([MIA, DAN, LEO], { x: 170, y: FOOT_Y }, 2300),
    draw: (t, h) => ({ pic2: mine, ballot2: <Ballot t={t} at={600} theme={T} y={160} gap={40} h={36} options={TITLES_2} />, go2: <Btn theme={T} label="Lock in vote" shown={prog(t, 1500, 250)} pressed={pressOf(h)} /> }),
  },
  {
    text: "Dan and Leo wrote the same fake, so each gets a bonus point.", ms: 4200,
    faces: { you: "happy", [MIA]: "happy", [DAN]: t => (t > 2100 ? "laugh" : "happy"), [LEO]: t => (t > 2100 ? "laugh" : "happy") },
    draw: t => ({ pic2: mine, cards2: <Cards t={t} theme={T} good={T.good} y={160} gap={44} h={40} cards={CARDS_2} starts={[700, 1700, 2900]} /> }),
  },
  {
    text: "After every drawing has had a turn, the highest score wins!", ms: 2200,
    faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} rows={[["You", 7], ["Dan", 6], ["Mia", 4], ["Leo", 3]]} /> }),
  },
])
