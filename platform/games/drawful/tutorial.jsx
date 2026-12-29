// Drawful's How to Play: 10 tap-through screens. 1 everyone draws a secret
// prompt; 2-7 Mia's drawing comes up, so you write a fake title, vote and see
// the points; 8-9 yours comes up, so you keep quiet while the others write
// and vote; 10 the final scores.
import def from "./game.js"
import { film, cast, everyone, voting, pressOf, bounce, Title, Small, Dim, Bar, Btn, Fields, fieldsEnd, Ballot, Cards, Final, Sketch, drawing, circle, curve, FOOT_Y, L, W } from "../../app/components/tutorial/film.jsx"
import { prog } from "../../app/components/tutorial/motion.js"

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

const FAKES = [{ text: FAKE, start: 900 }, { text: "Bad skydive", start: 1300 }, { text: "Tomato stack", start: 1080 }]
const FAKES_2 = [{ text: "Cat at work", start: 1000 }, { text: "Lawyer cat", start: 1500 }, { text: "Mayor of Catville", start: 1200 }]
const S3 = fieldsEnd(FAKES) + 700
const S8 = fieldsEnd(FAKES_2) + 700
const fields = (t, list, end) => <Fields theme={T} t={t} y={157} gap={44} h={39} hint="Your fake title…" list={list} end={end} />
const TOP = 156, GAP = 34, ROW_H = 30
const middle = options => o => TOP + options.indexOf(o) * GAP + ROW_H / 2
const ballot = (t, options, more) => <Ballot t={t} theme={T} y={TOP} gap={GAP} h={ROW_H} options={options} {...more} />
const VOTES = { [REAL]: [["you", 1100]], [FAKE]: [[DAN, 1450]], "Bad skydive": [[LEO, 1800]] }
const OPTIONS_2 = ["Cat at work", "Cat's job interview", "Mayor of Catville", "Lawyer cat"]
const VOTES_2 = { "Mayor of Catville": [[MIA, 1500]], "Cat's job interview": [[DAN, 1850]], "Cat at work": [[LEO, 2200]] }
const voteBtn = (t, h, first, lock) => <Btn theme={T} label={t >= first ? "Lock in vote" : "Pick a title"} on={t >= first} pressed={t > lock - 150 ? pressOf(h) : 0} />
const CARDS_1 = [
  { text: "Tomato stack", by: "Leo", pts: 0 },
  { text: "Bad skydive", by: "Dan", pts: 1, chose: "Leo" },
  { text: FAKE, by: "You", pts: 1, chose: "Dan" },
  { text: REAL, real: true, pts: 1, chose: "You" },
]
const cards = (t, starts) => <Cards t={t} theme={T} good={T.good} y={154} gap={42} h={39} cards={CARDS_1} starts={starts} />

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
      fake: fields(t, FAKES, S3),
      go: <Btn theme={T} label="Submit" on={t > 1000} pressed={pressOf(h)} />,
    }),
  },
  { text: "The real title gets mixed in with the fakes.", ms: 2700, faces: ALL, draw: t => ({ pic: mia, ballot: ballot(t, OPTIONS, { at: 600 }) }) },
  {
    text: "Vote for the title you think is real.",
    faces: { you: "think", [DAN]: "think", [LEO]: "think" }, hands: voting(VOTES, middle(OPTIONS), 2700),
    draw: (t, h) => ({ pic: mia, ballot: ballot(t, OPTIONS, { votes: VOTES }), go: voteBtn(t, h, 1100, 2700) }),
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
      artist: <Bar y={16} x={L + 164} w={42} h={28} pad={0} bg={T.accent} ink={T.onAccent} size={16} weight={900} center pop={bounce(t, 1600)} shown={prog(t, 1600, 200)}>+1</Bar>,
    }),
  },
  {
    text: "When it's your drawing, sit back while everyone writes fakes.",
    faces: { you: "shush", [MIA]: "think", [DAN]: "think", [LEO]: "think" }, hands: everyone([MIA, DAN, LEO], { x: 170, y: FOOT_Y }, S8),
    draw: (t, h) => ({ pic2: mine, fake2: fields(t, FAKES_2, S8), go2: <Btn theme={T} label="Submit" on={t > 1100} pressed={pressOf(h)} /> }),
  },
  {
    text: "Then they vote for the real title. Don't give it away!",
    faces: { you: "shush", [MIA]: "think", [DAN]: "think", [LEO]: "think" }, hands: voting(VOTES_2, middle(OPTIONS_2), 3100),
    draw: (t, h) => ({ pic2: mine, ballot2: ballot(t, OPTIONS_2, { votes: VOTES_2, at: 400 }), go3: voteBtn(t, h, 1500, 3100) }),
  },
  {
    text: "After every drawing has had a turn, the highest score wins!", ms: 2200,
    faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} rows={[["You", 7], ["Dan", 6], ["Mia", 4], ["Leo", 3]]} /> }),
  },
])
