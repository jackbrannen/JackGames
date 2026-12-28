// Fishbowl's How to Play: 11 tap-through screens, on one clue all the way
// through. 1 writing clues; 2 your turn; 3 round 1, describe it; 4 right; 5 a
// skip; 6 turns; 7 the bowl fills up again; 8 round 2, one word; 9 round 3, act it
// out; 10 round 4, sounds; 11 the end.
import def from "./game.js"
import { film, squad, tap, swipe, pressOf, pops, bounce, Say, Title, Small, Dim, Strong, Bar, Btn, Input, Layer, Clock, Teams, Final, Clue, Bowl, Slip, OURS, THEIRS, YOURS_THEIRS, FOOT, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { typed, typedEnd, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad(["Sam", "Alex", "Jo"], [0])
const [SAM, ALEX, JO] = [0, 1, 2]
const ALL = { you: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy" }
const [C1, C2, C3] = ["Grandma's wig", "The Moon", "Elvis"]
const score = (a, b = 0) => <Teams y={12} names={YOURS_THEIRS} boys={a} girls={b} />
const bar = left => <Clock y={44} w={W} left={left} bg={T.panel} color={T.dark} />
const E1 = typedEnd(C1, 600, TYPE) + 800
const S4 = swipe("you", true, 1200), S5 = swipe("you", false, 1500)
const Round = ({ n, rule, t = 99999 }) => <Bar y={236} h={40} bg={T.dark} ink="#FFFFFF" pop={pops(t, 500)}><Dim>Round {n}</Dim><Strong>{rule}</Strong></Bar>
const again = (n, rule, says, guess, a, b) => ({
  ms: 5000, faces: { you: t => (t > 3500 ? "laugh" : "happy"), [SAM]: t => (t > 3500 ? "laugh" : "think") },
  draw: t => ({ score: score(a, b), bar2: bar(1 - 0.3 * (t / 5000)), clue2: <Clue clue={C1} />, [`round${n}`]: <Round n={n} rule={rule} t={t} />, [`you${n}`]: <Say who="you" says={says} x={332 - (says.length * 7.4 + 34)} w={says.length * 7.4 + 34} t={t} start={1700} />, [`sam${n}`]: <Say who={SAM} says={guess} t={t} start={3500} /> }),
})

export default film(T, PEOPLE, [
  {
    text: "It's boys against girls. First, everyone writes clues for the bowl.", ms: E1 + 2300, faces: ALL, hands: [tap("you", { x: L + W - 20, y: 92 }, E1)],
    draw: t => ({
      write: <><Title y={18}>Write clues</Title><Input theme={T} y={62} w={W - 66} h={42} size={15} t={t} text={t > E1 + 100 ? "" : typed(C1, t, 600, TYPE)} hint="A person, place, thing…" live={t < E1} /><Bar x={L + W - 60} y={62} w={60} h={42} pad={0} center bg={T.btn} ink={T.btnText}>Add</Bar></>,
      bowl: <><Bowl n={(t > E1 + 850) + (t > 2050) + (t > 2850) + (t > 3650)} /><Slip t={t} from={{ x: 150, y: 84 }} start={E1 + 200}>{C1}</Slip><Slip t={t} from={{ x: 60, y: 320 }} start={1400}>{C2}</Slip><Slip t={t} from={{ x: 84, y: 316 }} start={2200}>{C3}</Slip><Slip t={t} from={{ x: 109, y: 322 }} start={3000}>Pizza</Slip></>,
    }),
  },
  {
    text: "Sides take turns sending one person up. Only you see your clues!", ms: 2700, faces: ALL, hands: [tap("you", FOOT, 1400)],
    draw: (t, h) => ({ score: score(0), bowl: <Layer shown={1 - prog(t, 1550, 200)}><Bowl n={4} /></Layer>, clue: <Layer shown={prog(t, 1700, 250)}><Clue clue={C1} /></Layer>, go: <Btn theme={T} label="Start turn" shown={1 - prog(t, 1550, 200)} pressed={pressOf(h)} /> }),
  },
  {
    text: "Round 1: say anything but the clue, so your side can guess it.", ms: 5000, faces: { you: t => (t > 3500 ? "laugh" : "happy"), [SAM]: t => (t > 3500 ? "laugh" : "think") },
    draw: t => ({ score: score(0), bar: bar(1 - 0.3 * (t / 5000)), clue: <Clue clue={C1} />, round1: <Round n={1} rule="Describe it" t={t} />, you1: <Say who="you" says="Fake hair on an old lady!" t={t} start={1700} />, sam1: <Say who={SAM} says="Grandma's wig!" t={t} start={3500} /> }),
  },
  {
    text: "Swipe right when they get it. That's a point, and a new clue!", ms: 3000, faces: { you: "laugh", [SAM]: "laugh" }, hands: [S4],
    draw: t => ({ score: score(t > 1800 ? 1 : 0), bar: bar(0.7 - 0.1 * (t / 3000)), clue: <Clue t={t} clue={C1} next={C2} hand={S4} right theme={T} />, round1: <Round n={1} rule="Describe it" /> }),
  },
  {
    text: "Swipe left to save it for later. Skips are limited, or cost a point.", ms: 3400, faces: { you: "think", [SAM]: "think" }, hands: [S5],
    draw: t => ({ score: score(1), bar: bar(0.6 - 0.1 * (t / 3400)), clue: <Clue t={t} clue={C2} next={C3} hand={S5} theme={T} />, round1: <Round n={1} rule="Describe it" /> }),
  },
  {
    text: "Time's up? The other side goes, and so on until the bowl's empty.", ms: 4300, faces: ALL,
    draw: t => ({ score: score(t > 3300 ? 7 : t > 2000 ? 4 : 1, t > 3700 ? 6 : t > 2600 ? 3 : 0), bar: bar(1 - (t < 900 ? 0.5 + 0.5 * prog(t, 0, 800, x => x) : prog(t, 900, 3300, x => x))), up: <Bar y={104} h={44} center bg={T.dark} ink="#FFFFFF" pop={bounce(t, 850)}>{t < 1900 ? "Time's up!" : t < 3900 ? "Next up…" : "The bowl's empty!"}</Bar>, bowl2: <Bowl n={Math.max(0, 7 - Math.floor(Math.max(0, t - 1200) / 380))} /> }),
  },
  {
    text: "Then every clue goes back in the bowl for the next round.", ms: 3000, faces: ALL,
    draw: t => ({ score: score(7, 6), bowl2: <Bowl n={Math.min(9, Math.max(0, Math.floor((t - 700) / 110)))} />, next: <Bar y={104} h={44} center bg={T.dark} ink="#FFFFFF" pop={bounce(t, 1900)}>Round 2</Bar> }),
  },
  { text: "Round 2: the same clues again, but now you can only say one word.", ...again(2, "One word", "Hairpiece!", "Grandma's wig!", 7, 6) },
  { text: "Round 3: the same clues once more. Act them out, with no words!", ...again(3, "Act it out", "👵 💇 🙈", "Grandma's wig!", 12, 13) },
  { text: "If you play a 4th round, it's sound effects only.", ...again(4, "Sound effects only", "Snore… fwip! Eek!", "Grandma's wig!", 18, 19) },
  {
    text: "After the last round, the side with more points wins!", ms: 2000, faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} title="Your side wins!" rows={[["Your side", 25], ["Their side", 24]]} colors={[OURS, THEIRS]} /> }),
  },
])
