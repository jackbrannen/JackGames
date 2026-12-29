// Secret Phrase's How to Play: 10 tap-through screens. You and Sam have the
// phrase; Alex and Jo have to guess it. 1 the sides; 2 the three jobs; 3
// Alex asks; 4-5 you see the phrase and slip it in; 6 Sam does too; 7-8 the
// guess and the reveal; 9 the vote; 10 how it ends.
import def from "./game.js"
import { film, squad, US, tap, everyone, pressOf, pops, Say, Small, Dim, Strong, Bar, Btn, Put, Layer, Clock, Sides, Teams, Final, Title, Checks, OURS, THEIRS, FOOT, FOOT_Y, L, W } from "../../app/components/tutorial/film.jsx"
import { prog, easeBack } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad({ us: ["Sam"], them: ["Alex", "Jo"] })
const [SAM, ALEX, JO] = [US[0], 0, 1]
const ALL = { you: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy" }
const PHRASE = "a bag of wet sand"

const Phrase = ({ shown = 1, label = "The secret phrase", open }) => (
  <Put y={open ? 60 : 180} shown={shown} style={{ height: 62, padding: "10px 14px", background: open ? "transparent" : T.accent, color: open ? T.ink : T.onAccent, border: open ? "3px solid #FFFFFF" : "none" }}>
    <div style={{ fontSize: 12 }}><Dim>{label}</Dim></div><div style={{ fontSize: 19, fontWeight: 900 }}>{PHRASE}</div>
  </Put>
)
// Who does what this turn. `up` is whose go it is.
const Jobs = ({ t = 9999, up }) => {
  const rows = [["Official guesser", "Alex"], ["First answerer", "You"], ["Second answerer", "Sam"]]
  return rows.map(([label, who], i) => <Bar key={label} y={124 + i * 52} h={46} bg={up === i ? T.accent : T.dark} ink={up === i ? T.onAccent : "#FFFFFF"} pop={pops(t, 500, i, 500)}><Dim>{label}</Dim><Strong>{who}</Strong></Bar>)
}
const clock = left => <Clock left={left} bg={T.dark} color={T.accent} />

const VOTERS = everyone(["you", SAM, ALEX, JO], { x: 130, y: 162 }, 1100)

export default film(T, PEOPLE, [
  {
    text: "It's boys against girls. One side has a secret phrase to hide.", ms: 2000, faces: ALL,
    draw: t => ({ sides: <Sides t={t} members={[["You", "Sam"], ["Alex", "Jo"]]} /> }),
  },
  {
    text: "Each turn, two people on that side answer, and one rival guesses.", ms: 2600, faces: ALL,
    draw: t => ({ jobs: <Jobs t={t} /> }),
  },
  {
    text: "First, the guesser asks you any question, out loud.", ms: 2800, faces: { ...ALL, [ALEX]: "think" },
    draw: t => ({ jobs: <Jobs />, ask: <Say who={ALEX} says="How was your weekend?" t={t} start={600} /> }),
  },
  {
    text: "Tap to see the Boys' secret phrase.", faces: ALL, hands: [tap("you", FOOT, 1100)],
    draw: (t, h) => ({
      clock: t > 1300 && clock(1),
      phrase: <Phrase shown={prog(t, 1300, 250)} />,
      start: <Btn theme={T} label="Start my answer" shown={1 - prog(t, 1250, 200)} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Sneak it into your answer before time runs out.", ms: 6600, faces: { ...ALL, [ALEX]: t => (t > 2600 ? "think" : "happy"), [JO]: "think" },
    draw: t => ({ clock: clock(1 - 0.6 * (t / 6600)), phrase: <Phrase />, say: <Say who="you" says="Exhausting! I ran a marathon, ate a whole pizza, then slept like a bag of wet sand till Monday." t={t} start={600} lines={3} w={256} /> }),
  },
  {
    text: "Then your teammate answers, and tries to say the same thing you did.", ms: 7000, faces: { you: "happy", [SAM]: "happy", [ALEX]: t => (t > 4000 ? "think" : "happy"), [JO]: "think" },
    draw: t => ({ clock2: clock(1 - 0.6 * prog(t, 2500, 4500, x => x)), phrase: <Phrase />, ask2: <Say who={ALEX} says="Sam, how was yours?" t={t} start={600} end={2300} />, sam: <Say who={SAM} says="Exhausting! I ran a marathon, ate a whole pizza, then slept like a bag of wet sand till Monday." t={t} start={2700} lines={3} w={256} /> }),
  },
  {
    text: "The Girls talk it over, then the guesser makes one guess.", ms: 8000, faces: { you: "shush", [SAM]: "shush", [ALEX]: t => (t > 5400 ? "happy" : "think"), [JO]: t => (t > 5400 ? "happy" : "think") },
    draw: t => ({ phrase: <Phrase />, jo: <Say who={JO} says="The marathon? The pizza?" t={t} start={600} end={2700} />, alex: <><Say who={ALEX} says="No, the sand sounded odd!" t={t} start={3100} end={4900} /><Say who={ALEX} says="I guess “a bag of wet sand”!" t={t} start={5400} /></> }),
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
      score: <Layer shown={prog(t, 2900, 250)}><Teams y={244} boys={0} girls={t > 3500 ? 1 : 0} /></Layer>,
    }),
  },
  {
    text: "The sides swap jobs. After the last turn, more points wins!", ms: 2000,
    faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} title="Boys win!" rows={[["Boys", 5], ["Girls", 3]]} colors={[OURS, THEIRS]} /> }),
  },
])
