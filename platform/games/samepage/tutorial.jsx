// Same Page's How to Play: 10 tap-through screens. 1 the target; 2-3 your
// answers, and passing; 4-6 each prompt's reveal, counting matches; 7 extras
// go in the bank; 8 a bad round comes out of it; 9 what loses; 10 what wins.
import def from "./game.js"
import { film, cast, moves, tap, everyone, pressOf, pops, bounce, Title, Small, Dim, Strong, Bar, Btn, Put, Layer, FOOT_Y, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { Caret } from "../../app/components/tutorial/pieces.jsx"
import { typed, typedEnd, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = cast("Mia", "Dan", "Leo")
const [MIA, DAN, LEO] = [0, 1, 2]
const ALL = { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" }
const PROMPTS = [["S", "Something at the beach"], ["P", "A pizza topping"], ["Q", "A bad name for a dog"]]
const MINE = ["Sand", "Pepperoni", ""]

const Prompt = ({ i, y }) => (
  <>
    <Bar y={y} w={34} h={34} pad={0} center size={19} weight={900} bg={T.accent} ink={T.ink}>{PROMPTS[i][0]}</Bar>
    <Bar y={y} x={L + 34} w={W - 34} h={34} size={14} bg={T.dark} ink="#FFFFFF">{PROMPTS[i][1]}</Bar>
  </>
)
const S = [600, 600 + 4 * TYPE + 500]
const Answers = ({ t = 99999, shrug }) => PROMPTS.map((_, i) => (
  <Layer key={i}>
    <Prompt i={i} y={18 + i * 88} />
    <Bar y={52 + i * 88} h={40} w={W - 82} bg={T.input} ink={T.ink} gap={0}>{i === 2 && shrug ? <span style={{ fontSize: 20 }}>🤷</span> : typed(MINE[i], t, S[i] ?? 0, TYPE)}{i < 2 && t >= S[i] && t < typedEnd(MINE[i], S[i], TYPE) + 200 && <Caret t={t} />}</Bar>
    <Bar x={L + W - 78} y={52 + i * 88} w={78} h={40} pad={0} center size={13.5} bg={i === 2 && shrug ? T.dark : T.wl} ink="#FFFFFF">No idea</Bar>
  </Layer>
))
// Everyone's answers to a prompt, and the count.
const Reveal = ({ i, answers, t = 99999, n, match }) => (
  <>
    <Prompt i={i} y={78} />
    {answers.map(([who, a], k) => (
      <Bar key={who} x={L + (k % 2) * 127} y={120 + Math.floor(k / 2) * 50} w={123} h={44} bg={n && a === match ? T.dark : "#FFFFFF"} ink={n && a === match ? "#FFFFFF" : T.ink} pop={pops(t, 500, k, 200)} pad={10}>
        <span><span style={{ display: "block", fontSize: 11.5 }}><Dim>{who}</Dim></span><span style={{ fontSize: 14, fontWeight: 900 }}>{a}</span></span>
      </Bar>
    ))}
    {[["−", L], ["+", L + W - 48]].map(([s, x]) => <Bar key={s} x={x} y={226} w={48} h={44} pad={0} center size={24} weight={900} bg={T.btn} ink="#FFFFFF">{s}</Bar>)}
    <Bar x={L + 48} y={226} w={W - 96} h={44} center bg={T.panel} ink={T.ink} gap={6}><Strong>{n || "None"}</Strong>{n > 0 && <Dim>matched</Dim>}</Bar>
  </>
)
const PLUS = { x: L + W - 18, y: 254 }
const R1 = [["You", "Sand"], ["Mia", "Sand"], ["Dan", "Sunburn"], ["Leo", "Sand"]]
const R2 = [["You", "Pepperoni"], ["Mia", "Pineapple"], ["Dan", "Pepperoni"], ["Leo", "Peppers"]]
const R3 = [["You", "🤷"], ["Mia", "Quiche"], ["Dan", "Quincy"], ["Leo", "Quasimodo"]]
const Banks = ({ y = 18, need = 2, bank, pop = 0 }) => [["matches needed", need], ["banked", bank]].map(([k, v], i) => (
  <Put key={k} x={L + i * 128} y={y} w={122} style={{ height: 52, background: i ? T.dark : T.panel, color: i ? "#FFFFFF" : T.ink, padding: "5px 10px", transform: i && pop ? `scale(${1 + 0.12 * Math.sin(Math.PI * pop)})` : undefined }}>
    <div style={{ fontSize: 22, fontWeight: 900, lineHeight: 1.1 }}>{v}</div><div style={{ fontSize: 11, whiteSpace: "nowrap" }}><Dim>{k}</Dim></div>
  </Put>
))
const Total = ({ n, pressed }) => <Btn theme={T} label={`Submit ${n} matches`} pressed={pressed} />
const Round = ({ n, got, line, t, y = 110 }) => (
  <>
    <Small y={y}><Dim>Round</Dim> <Strong>{n}</Strong></Small>
    <Bar y={y + 24} h={50} bg="#FFFFFF" ink={T.ink} size={17} pop={pops(t, 500)}><Strong>{got}</Strong><Dim>matched</Dim></Bar>
    <Bar y={y + 82} h={50} bg={T.dark} ink="#FFFFFF" size={16} pop={pops(t, 1500)}>{line}</Bar>
  </>
)

export default film(T, PEOPLE, [
  {
    text: "You're all one team. Every round, you need enough matching answers.", ms: 2200, faces: ALL,
    draw: t => ({ banks: <Layer shown={prog(t, 500, 300)}><Banks bank={0} /></Layer> }),
  },
  {
    text: "Everyone gets the same 3 prompts, each with a letter to start with.", ms: typedEnd(MINE[1], S[1], TYPE) + 700, faces: { you: "think" },
    draw: t => ({ ans: <Answers t={t} /> }),
  },
  {
    text: "Stuck on one? Pass with No idea. Then submit.", faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" },
    hands: [tap("you", { x: L + W - 24, y: 254 }, 1100), ...everyone([MIA, DAN, LEO], { x: 150, y: FOOT_Y }, 2100), tap("you", { x: 262, y: FOOT_Y + 5 }, 2500)],
    draw: (t, h) => ({ ans: <Answers shrug={t >= 1100} />, go: <Btn theme={T} label="Submit" on={t >= 1100} pressed={pressOf(h.slice(1))} /> }),
  },
  {
    text: "See what everyone wrote, and count how many people match.", faces: { you: "happy", [MIA]: "happy", [DAN]: "think", [LEO]: "happy" }, ms: 4300,
    hands: [moves(MIA, [{ tap: PLUS, at: 2300 }, { tap: PLUS, at: 3100 }])],
    draw: t => ({ banks: <Banks bank={0} />, r1: <Reveal i={0} answers={R1} match="Sand" t={t} n={t >= 3100 ? 3 : t >= 2300 ? 2 : 0} /> }),
  },
  {
    text: "Do the same for the next one. These add up!", faces: { you: "happy", [MIA]: "think", [DAN]: "happy", [LEO]: "think" }, ms: 3300,
    hands: [tap(DAN, PLUS, 2100)],
    draw: t => ({ banks: <Banks bank={0} />, r2: <Reveal i={1} answers={R2} match="Pepperoni" t={t} n={t >= 2100 ? 2 : 0} />, sum: <Total n={t >= 2100 ? 5 : 3} /> }),
  },
  {
    text: "Nobody matched on the last one. Submit your total!", faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    hands: [tap("you", { x: 225, y: FOOT_Y + 5 }, 2700)],
    draw: (t, h) => ({ banks: <Banks bank={0} />, r3: <Reveal i={2} answers={R3} t={t} n={0} />, sum: <Total n={5} pressed={h[0].press} /> }),
  },
  {
    text: "Matches you didn't need go in the bank.", ms: 3200, faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => ({ banks: <Banks bank={t > 2100 ? 3 : 0} pop={prog(t, 2050, 400)} />, round1: <Round n={1} got={5} t={t} line={<><Dim>That's</Dim><Strong>3 extra</Strong></>} /> }),
  },
  {
    text: "Fall short, and the bank makes up the difference.", ms: 3200, faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" },
    draw: t => ({ banks: <Banks bank={t > 2100 ? 1 : 3} pop={prog(t, 2050, 400)} />, round2: <Round n={2} got={0} t={t} line={<><Dim>That's</Dim><Strong>2 short</Strong></>} /> }),
  },
  {
    text: "If the bank can't cover it, the game's over for everyone!", ms: 3400, faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" },
    draw: t => ({ banks: <Banks bank={t > 2100 ? 0 : 1} pop={prog(t, 2050, 400)} />, round3: <Round n={3} got={0} t={t} line={<><Dim>That's</Dim><Strong>2 short</Strong></>} />, over: <Bar y={256} h={40} center bg="#A3162E" ink="#FFFFFF" pop={bounce(t, 2600)}>Game over</Bar> }),
  },
  {
    text: "Survive every round, and you all win!", ms: 3000, faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => ({ win: <>
      <Put y={20} shown={prog(t, 300, 300)} style={{ fontSize: 28, fontWeight: 900 }}>You survived!</Put>
      {Array.from({ length: 8 }, (_, i) => <Bar key={i} x={L + (i % 4) * 63} y={76 + Math.floor(i / 4) * 63} w={59} h={59} pad={0} center size={22} weight={900} bg={T.dark} ink="#FFFFFF" pop={pops(t, 600, i, 200)}>{i + 1} ✓</Bar>)}
    </> }),
  },
])
