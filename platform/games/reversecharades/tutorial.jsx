// Reverse Charades' How to Play: 8 tap-through screens. Sam guesses while you
// and Alex act. 1 writing clues; 2 the three game styles; 3 the jobs; 4 the clue; 5
// right; 6 a skip; 7 the other side; 8
// the bowl is empty, and that's the end (it's played once unless Rounds is
// changed). Clues are things everyone knows and could really guess.
import def from "./game.js"
import { film, squad, US, tap, swipe, pressOf, pops, Say, Title, Small, Dim, Strong, Bar, Btn, Input, Layer, Clock, Teams, Final, Clue, Bowl, Slip, OURS, THEIRS, FOOT, FOOT_Y, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { typed, typedEnd, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad({ us: ["Sam", "Alex"], them: ["Jo", "Mia"] })
const [SAM, ALEX, JO, MIA] = [...US.slice(0, 2), 0, 1]
const [C1, C2, C3] = ["Flamingo", "Titanic", "Birthday cake"]
const ALL = { you: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy", [MIA]: "happy" }
const score = (n, m = 0) => <Teams y={12} boys={n} girls={m} />
const bar = left => <Clock y={44} w={W} left={left} bg={T.dark} color={T.accent} />
const E1 = typedEnd(C1, 600, TYPE) + 800
const S4 = swipe("you", true, 1200), S5 = swipe("you", false, 1500)
const STYLES = [["Catchphrase", "Say anything but the clue"], ["Body cues", "Tell them how to move"], ["Chain reaction", "Take turns, a word each"]]

export default film(T, PEOPLE, [
  {
    text: "It's boys against girls. First, everyone writes clues for the bowl.", ms: E1 + 2300, faces: ALL, hands: [tap("you", { x: L + W - 20, y: 92 }, E1)],
    draw: (t, h) => ({
      write: <><Title y={18}>Write clues</Title><Input theme={T} y={62} w={W - 66} h={42} size={15} t={t} text={t > E1 + 100 ? "" : typed(C1, t, 600, TYPE)} hint="A person, place…" live={t < E1} /><Bar x={L + W - 60} y={62} w={60} h={42} pad={0} center bg={T.btn} ink={T.btnText}>Add</Bar></>,
      bowl: <><Bowl n={(t > E1 + 850) + (t > 2050) + (t > 2850) + (t > 3650)} /><Slip t={t} from={{ x: 150, y: 84 }} start={E1 + 200}>{C1}</Slip><Slip t={t} from={{ x: 60, y: 320 }} start={1400}>{C2}</Slip><Slip t={t} from={{ x: 84, y: 316 }} start={2200}>{C3}</Slip><Slip t={t} from={{ x: 109, y: 322 }} start={3000}>Elvis</Slip></>,
    }),
  },
  {
    text: "Before you start, choose how the actors give their clues.", ms: 3900, faces: ALL, hands: [tap("you", { x: 230, y: 124 }, 2800)],
    draw: t => ({ styles: STYLES.map(([a, b], i) => { const on = !i && t >= 2800; return <Bar key={a} y={88 + i * 62} h={56} bg={on ? T.accent : T.panel} ink={on ? T.onAccent : "#FFFFFF"} pop={pops(t, 500, i, 600)}><span><span style={{ display: "block", fontSize: 16, fontWeight: 900 }}>{a}</span><span style={{ fontSize: 13 }}><Dim>{b}</Dim></span></span></Bar> }) }),
  },
  {
    text: "On the Boys' turn, one person guesses and everyone else acts.", faces: ALL, ms: 3700, hands: [tap(SAM, FOOT, 2300)],
    draw: (t, h) => ({ score: score(0), jobs: [["Guessing", "Sam"], ["Acting", "You & Alex"]].map(([a, b], i) => <Bar key={a} y={92 + i * 54} h={48} bg={i ? T.panel : T.accent} ink={i ? "#FFFFFF" : T.onAccent} pop={pops(t, 500, i, 500)}><Dim>{a}</Dim><Strong>{b}</Strong></Bar>), go: <Btn theme={T} label="Start turn" shown={1 - prog(t, 2450, 200)} pressed={pressOf(h)} /> }),
  },
  {
    text: "Get your guesser to say the clue. Only the actors can see it.", ms: 6300, faces: { ...ALL, [SAM]: t => (t > 4600 ? "laugh" : "think") },
    draw: t => ({ score: score(0), bar: bar(1 - 0.3 * (t / 6300)), clue: <Clue clue={C1} />, alex: <Say who={ALEX} says="It's a big pink bird!" t={t} start={900} end={4100} />, you: <Say who="you" says="It stands on one leg!" t={t} start={2400} end={4200} />, sam: <Say who={SAM} says="Flamingo!" t={t} start={4500} /> }),
  },
  {
    text: "One actor has the controls: swipe right when it's guessed. 1 point!", faces: { ...ALL, you: "laugh", [SAM]: "laugh", [ALEX]: "laugh" }, ms: 3000, hands: [S4],
    draw: t => ({ score: score(t > 1800 ? 1 : 0), bar: bar(0.7 - 0.1 * (t / 3000)), clue: <Clue t={t} clue={C1} next={C2} hand={S4} right theme={T} /> }),
  },
  {
    text: "Swipe left to save it for later. Skips are limited, or cost a point.", faces: { ...ALL, you: "think", [SAM]: "think", [ALEX]: "think" }, ms: 3300, hands: [S5],
    draw: t => ({ score: score(1), bar: bar(0.6 - 0.1 * (t / 3300)), clue: <Clue t={t} clue={C2} next={C3} hand={S5} theme={T} /> }),
  },
  {
    text: "When time runs out, the Girls go, and you just watch.", ms: 3000, faces: ALL,
    draw: t => ({ score: score(1), bar: bar(1 - prog(t, 400, 1300, x => x)), up: <><Bar y={92} h={44} center bg={T.dark} ink="#FFFFFF" shown={prog(t, 1700, 150) }>Time's up!</Bar><Bar y={146} h={48} bg={THEIRS} ink="#FFFFFF" pop={pops(t, 2100)}><Dim>Guessing next</Dim><Strong>Jo</Strong></Bar></> }),
  },
  {
    text: "When the bowl's empty, the side with more points wins!", ms: 4400, faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh", [MIA]: "laugh" },
    draw: t => ({ bowl2: <Layer shown={1 - prog(t, 2200, 250)}><Bowl n={Math.max(0, 6 - Math.floor(t / 300))} /></Layer>, final: <Final t={t - 2200} theme={T} title="Boys win!" rows={[["Boys", 13], ["Girls", 11]]} colors={[OURS, THEIRS]} /> }),
  },
])
