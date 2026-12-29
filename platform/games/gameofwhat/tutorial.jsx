// The Game of What's How to Play: 9 tap-through screens. 1 everyone writes a
// question; 2-6 Mia's comes up first, so you all answer, vote, like and see
// the points; 7-8 yours comes up, so you only vote; 9 the final scores. You
// sit top right; Mia, Dan and Leo cluster bottom left.
import def from "./game.js"
import { film, cast, moves, everyone, voting, pressOf, Title, Small, Dim, Strong, Bar, Btn, Fields, fieldsEnd, Ballot, Cards, Final, FOOT_Y, L } from "../../app/components/tutorial/film.jsx"
import { prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = cast("Mia", "Dan", "Leo")
const [MIA, DAN, LEO] = [0, 1, 2]
const faces = (you, mia, dan = mia, leo = mia) => ({ you, [MIA]: mia, [DAN]: dan, [LEO]: leo })
const ALL = faces("happy", "happy")
const SUBMIT = { x: 170, y: FOOT_Y }

const MY_Q = "What's a terrible baby name?"
const MIA_Q = "What shouldn't a pilot say?"
const QUESTIONS = [{ text: MY_Q, start: 500 }, { text: MIA_Q, start: 750 }, { text: "What ruins a wedding?", start: 1000 }, { text: "What's in Grandma's purse?", start: 620 }]
const MINE = "Who wants to drive?"
const ANSWERS = [{ text: MINE, start: 900 }, { text: "Oops!", start: 1500 }, { text: "Anyone smell that?", start: 1100 }]
const NAMES = [{ text: "Wi-Fi", start: 1000 }, { text: "Soup", start: 1500 }, { text: "Kevin Two", start: 1250 }]
const S1 = fieldsEnd(QUESTIONS) + 700
const S2 = fieldsEnd(ANSWERS) + 700
const S7 = fieldsEnd(NAMES) + 700

const Question = ({ by, text }) => (
  <>
    <Small y={18} size={12.5}><Strong>{by}</Strong><Dim> question</Dim></Small>
    <Bar y={38} h={42} bg={T.dark} ink={T.onDark}>{text}</Bar>
  </>
)
const first = <Question by="Mia's" text={MIA_Q} />
const second = <Question by="Your" text={MY_Q} />
const note = <Small y={96}><Dim>Vote for your favorite.</Dim></Small>

const TOP = 124, GAP = 50, ROW_H = 44
const middle = options => o => TOP + options.indexOf(o) * GAP + ROW_H / 2
const ballot = (t, options, more) => <Ballot t={t} theme={T} y={TOP} gap={GAP} h={ROW_H} options={options} {...more} />
const LOCK = 2700
const voteBtn = (t, h) => <Btn theme={T} label={t >= 1000 ? "Lock in vote" : "Pick your favorite"} on={t >= 1000} pressed={t > LOCK - 150 ? pressOf(h) : 0} />

const SHUFFLED = ["Oops!", MINE, "Anyone smell that?"]
const VOTES_1 = { "Oops!": [["you", 1000], [LEO, 1900]], [MINE]: [[MIA, 1300], [DAN, 1600]] }
const VOTED_1 = { "Oops!": [["you", -999], [LEO, -999]], [MINE]: [[MIA, -999], [DAN, -999]] }
const LIKES = { "Anyone smell that?": [900, 1500], [MINE]: [1200], "Oops!": [1800] }
const thumb = (who, o, at) => moves(who, [{ tap: { x: L + 240, y: middle(SHUFFLED)(o) + 3 }, at }])
const CARDS = [
  { text: "Anyone smell that?", by: "Leo", pts: 0, likes: 2 },
  { text: "Oops!", by: "Dan", pts: 2, chose: "You & Leo", likes: 1 },
  { text: MINE, by: "You", pts: 2, chose: "Mia & Dan", likes: 1 },
]
const SHUFFLED_2 = ["Soup", "Kevin Two", "Wi-Fi"]
const VOTES_2 = { "Wi-Fi": [["you", 1300], [DAN, 1900]], Soup: [[MIA, 1600], [LEO, 2200]] }

export default film(T, PEOPLE, [
  {
    text: "First, everyone writes a question that invites funny answers.",
    faces: faces("think", "think"), hands: everyone(["you", MIA, DAN, LEO], SUBMIT, S1),
    draw: (t, h) => ({
      write: <><Title>Write a question</Title><Fields theme={T} t={t} y={56} gap={56} h={48} hint="Write a question…" list={QUESTIONS} end={S1} /></>,
      go: <Btn theme={T} label="Submit question" on={t > 600} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Each question gets a round. Everyone but its writer answers it.",
    faces: { you: "think", [DAN]: "think", [LEO]: "think" }, hands: everyone(["you", DAN, LEO], SUBMIT, S2),
    draw: (t, h) => ({
      q: first,
      answer: <Fields theme={T} t={t} y={104} gap={56} h={48} hint="Your answer…" list={ANSWERS} end={S2} />,
      go: <Btn theme={T} label="Submit answer" on={t > 1000} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Then the answers show up without names.", ms: 2200, faces: ALL,
    draw: t => ({ q: first, note, ballot: ballot(t, SHUFFLED, { at: 700 }) }),
  },
  {
    text: "Everyone votes for a favorite, but not their own.", faces: faces("think", "think"), hands: voting(VOTES_1, middle(SHUFFLED), LOCK),
    draw: (t, h) => ({ q: first, note, ballot: ballot(t, SHUFFLED, { votes: VOTES_1 }), go: voteBtn(t, h) }),
  },
  {
    text: "Like any answers you enjoy, too. Likes are just for fun!", faces: faces("laugh", "laugh"),
    hands: [thumb("you", "Anyone smell that?", 900), thumb(MIA, MINE, 1200), thumb(DAN, "Anyone smell that?", 1500), thumb(LEO, "Oops!", 1800)],
    draw: t => ({ q: first, note, ballot: ballot(t, SHUFFLED, { votes: VOTED_1, likes: LIKES }) }),
  },
  {
    text: "Every vote is a point for whoever wrote that answer.", ms: 3300,
    faces: { you: t => (t > 2600 ? "laugh" : "happy"), [MIA]: "happy", [DAN]: t => (t > 1800 ? "laugh" : "happy"), [LEO]: "happy" },
    draw: t => ({ q: first, cards: <Cards t={t} theme={T} y={98} gap={56} h={50} cards={CARDS} starts={[800, 1600, 2400]} /> }),
  },
  {
    text: "When it's your question, sit back while everyone else answers.",
    faces: faces("happy", "think"), hands: everyone([MIA, DAN, LEO], SUBMIT, S7),
    draw: (t, h) => ({
      q: second,
      answer2: <Fields theme={T} t={t} y={104} gap={56} h={48} hint="Your answer…" list={NAMES} end={S7} />,
      go2: <Btn theme={T} label="Submit answer" on={t > 1100} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Then everyone votes, and that includes you.", faces: faces("think", "think"), hands: voting(VOTES_2, middle(SHUFFLED_2), LOCK + 300),
    draw: (t, h) => ({ q: second, note, ballot2: ballot(t, SHUFFLED_2, { votes: VOTES_2, at: 400 }), go: voteBtn(t - 300, h) }),
  },
  {
    text: "After every question has had a turn, the highest score wins!", ms: 2200, faces: faces("laugh", "laugh"),
    draw: t => ({ final: <Final t={t} theme={T} rows={[["You", 9], ["Leo", 7], ["Mia", 6], ["Dan", 5]]} /> }),
  },
])
