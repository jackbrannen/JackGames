// Secret Phrase's How to Play: 10 tap-through screens. You and Sam have the
// phrase; Alex and Jo have to guess it. 1 the sides; 2 the three jobs; 3
// Alex asks; 4-5 you see the phrase and slip it in; 6 Sam does too; 7-8 the
// guess and the reveal; 9 the vote; 10 how it ends.
import def from "./game.js"
import { film, squad, tap, everyone, pressOf, pops, Say, Small, Dim, Strong, Bar, Btn, Put, Layer, Clock, Sides, Teams, Final, Title, Checks, OURS, THEIRS, YOURS_THEIRS, FOOT, FOOT_Y, L, W } from "../../app/components/tutorial/film.jsx"
import { prog, easeBack } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad(["Sam", "Alex", "Jo"], [0])
const [SAM, ALEX, JO] = [0, 1, 2]
const ALL = { you: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy" }
const PHRASE = "a bag of wet sand"

const Phrase = ({ shown = 1, label = "The secret phrase", open }) => (
  <Put y={open ? 60 : 124} shown={shown} style={{ height: 62, padding: "10px 14px", background: open ? "transparent" : T.accent, color: open ? T.ink : T.onAccent, border: open ? "3px solid #FFFFFF" : "none" }}>
    <div style={{ fontSize: 12 }}><Dim>{label}</Dim></div><div style={{ fontSize: 19, fontWeight: 900 }}>{PHRASE}</div>
  </Put>
)
// Who does what this turn. `up` is whose go it is.
const Jobs = ({ t = 9999, up }) => {
  const cell = (label, who, x, w, y, on, i) => (
    <Put key={label} x={x} y={y} w={w} shown={pops(t, 500, i, 500)} style={{ height: 48, padding: "7px 12px", background: on ? T.accent : T.dark, color: on ? T.onAccent : "#FFFFFF" }}>
      <div style={{ fontSize: 11.5 }}><Dim>{label}</Dim></div><div style={{ fontSize: 16, fontWeight: 900 }}>{who}</div>
    </Put>
  )
  return <>{cell("Official guesser", "Alex", L, W, 196, up === 0, 0)}{cell("First answerer", "You", L, 122, 248, up === 1, 1)}{cell("Second answerer", "Sam", L + 128, 122, 248, up === 2, 2)}</>
}
const clock = left => <Clock left={left} bg={T.dark} color={T.accent} />

const VOTERS = everyone(["you", SAM, ALEX, JO], { x: 130, y: 162 }, 1100)

export default film(T, PEOPLE, [
  {
    text: "It's boys against girls. One side has a secret phrase to hide.", ms: 2000, faces: ALL,
    draw: t => ({ sides: <Sides t={t} theme={T} members={[["You", "Sam"], ["Alex", "Jo"]]} /> }),
  },
  {
    text: "Each turn, two people on that side answer, and one rival guesses.", ms: 2600, faces: ALL,
    draw: t => ({ jobs: <Jobs t={t} /> }),
  },
  {
    text: "First, the guesser asks you any question, out loud.", ms: 2800, faces: { you: "happy", [ALEX]: "think" },
    draw: t => ({ jobs: <Layer shown={1 - prog(t, 100, 250)}><Jobs /></Layer>, ask: <Say who={ALEX} says="How was your weekend?" t={t} start={600} /> }),
  },
  {
    text: "Tap to see your side's secret phrase.", faces: { you: "happy" }, hands: [tap("you", FOOT, 1100)],
    draw: (t, h) => ({
      clock: t > 1300 && clock(1),
      phrase: <Phrase shown={prog(t, 1300, 250)} />,
      start: <Btn theme={T} label="Start my answer" shown={1 - prog(t, 1250, 200)} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Sneak it into your answer before time runs out.", ms: 3600, faces: { you: "happy", [ALEX]: t => (t > 1600 ? "think" : "happy"), [JO]: "think" },
    draw: t => ({ clock: clock(1 - 0.6 * (t / 3600)), phrase: <Phrase />, say: <Say who="you" says="I slept like a bag of wet sand!" t={t} start={600} y={80} /> }),
  },
  {
    text: "Then your teammate answers the same question, and does it too.", ms: 5400, faces: { you: "happy", [SAM]: "happy", [ALEX]: t => (t > 3300 ? "think" : "happy"), [JO]: "think" },
    draw: t => ({ clock2: clock(1 - 0.6 * prog(t, 2300, 3100, x => x)), phrase: <Phrase />, ask2: <Say who={ALEX} says="Sam, how was yours?" t={t} start={600} end={2100} />, sam: <Say who={SAM} says="Hauled a bag of wet sand uphill!" t={t} start={2500} /> }),
  },
  {
    text: "Their side talks it over, then the guesser makes one guess.", ms: 4800, faces: { you: "shush", [SAM]: "shush", [ALEX]: t => (t > 2600 ? "happy" : "think"), [JO]: "happy" },
    draw: t => ({ phrase: <Phrase />, jo: <Say who={JO} says="You both said sand!" t={t} start={500} end={2300} />, alex: <Say who={ALEX} says="It's “a bag of wet sand”!" t={t} start={2700} /> }),
  },
  {
    text: "Only then does the guesser tap to reveal the phrase.", faces: ALL, hands: [tap(ALEX, FOOT, 1100)], ms: 2600,
    draw: (t, h) => ({
      open: <Layer shown={prog(t, 1350, 250)}><div style={{ position: "absolute", inset: 0, transformOrigin: "170px 90px", transform: `scale(${0.9 + 0.1 * prog(t, 1350, 350, easeBack)})` }}><Phrase open /></div></Layer>,
      guess: <Btn theme={T} label="Guess the phrase" shown={1 - prog(t, 1250, 200)} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Everyone votes on whether they got it. If so, they score a point.", faces: ALL, ms: 4400,
    hands: VOTERS,
    draw: (t, h) => ({
      open: <Phrase open />,
      vote: <>
        <Bar y={138} h={40} bg={T.dark} ink="#FFFFFF">Correct</Bar>
        <Checks t={t} y={138} h={40} votes={VOTERS.map(v => [v.who, v.p.taps[0]]).sort((a, b) => a[1] - b[1])} />
        <Bar y={184} h={40} bg={T.dark} ink="#FFFFFF">Incorrect</Bar>
      </>,
      score: <Layer shown={prog(t, 2900, 250)}><Teams y={244} names={YOURS_THEIRS} boys={0} girls={t > 3500 ? 1 : 0} /></Layer>,
    }),
  },
  {
    text: "The sides swap jobs. After the last turn, more points wins!", ms: 2000,
    faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} title="Your side wins!" rows={[["Your side", 5], ["Their side", 3]]} colors={[OURS, THEIRS]} /> }),
  },
])
