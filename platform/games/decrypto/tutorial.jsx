// Decrypto's How to Play: 14 tap-through screens, each with a bar saying who's
// doing what, in their side's color. 1 the sides; 2 your keywords; 3-4 Sam
// gets a code and writes clues; 5 you decode them; 6 the result; 7 the Girls
// were listening; 8 next it's your code; 9 now both sides guess it; 10-11
// Alex and Jo use your old clues to crack it; 12 you do the same to them; 13
// a wrong decode; 14 the end.
import def from "./game.js"
import { film, squad, US, moves, tap, pressOf, dragged, pops, bounce, Title, Small, Dim, Strong, Bar, Btn, Put, Layer, Sides, OURS, THEIRS, FOOT, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { Caret } from "../../app/components/tutorial/pieces.jsx"
import { typed, typedEnd, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad({ us: ["Sam"], them: ["Alex", "Jo"] })
const [SAM, ALEX, JO] = [US[0], 0, 1]
const ALL = { you: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy" }
const WORDS = ["Apple", "Shark", "Moon", "Piano"]
const CLUES = ["Night", "Pie", "Keys"], CODE = [3, 1, 4]
const CLUES2 = ["Howl", "Fin", "Cider"], CODE2 = [3, 2, 1]
const GRAB = { x: 9, y: 10 }

// Who's acting on this screen, and for whom, in their side's color.
const doing = (what, color = OURS) => <Bar y={14} h={28} bg={color} ink="#FFFFFF" size={12.5} weight={900} center pad={6}>{what}</Bar>
const Keys = ({ t = 99999 }) => WORDS.map((w, i) => (
  <Bar key={w} x={L + (i % 2) * 128} y={48 + Math.floor(i / 2) * 34} w={122} h={30} pad={0} gap={9} size={14} bg={T.panel} ink={T.ink} pop={pops(t, 500, i, 220)}>
    <span style={{ width: 28, height: 30, lineHeight: "30px", textAlign: "center", background: OURS, color: "#FFFFFF", fontWeight: 900 }}>{i + 1}</span>{w}
  </Bar>
))
const slot = i => ({ x: L + 23, y: 141 + i * 42 })
const chip = n => ({ x: 77 + (n - 1) * 62, y: 268 })
const Num = ({ p, n, bg = OURS, ink = "#FFFFFF", lifted = 0, shown = 1 }) => <Bar x={p.x - 17} y={p.y - 16} w={34} h={32} pad={0} center size={18} weight={900} z={lifted ? 30 : 9} bg={bg} ink={ink} shown={shown} style={{ transform: `scale(${1 + 0.1 * lifted})` }}>{n}</Bar>
const Rows = ({ clues }) => clues.map((c, i) => <Layer key={i}><Bar y={122 + i * 42} w={46} h={38} pad={0} bg={T.wl} /><Bar y={122 + i * 42} x={L + 46} w={W - 46} h={38} bg="#FFFFFF" ink={T.ink} gap={0}>{c}</Bar></Layer>)
const Pool = ({ out = [], bg }) => [1, 2, 3, 4].filter(n => !out.includes(n)).map(n => <Num key={n} p={chip(n)} n={n} bg={bg} />)
const place = (who, code) => moves(who, [...code.map((n, i) => ({ from: chip(n), to: slot(i), at: 1300 + i * 1100, dur: 600 })), { tap: FOOT, at: 4800 }], GRAB)
const H4 = place("you", CODE), H6 = place(ALEX, CODE2)
const Placed = ({ t, hand, code, bg }) => code.map((n, i) => { const p = dragged(t, hand, i, chip(n), slot(i)); return <Num key={n} p={p} n={n} bg={bg} lifted={p.lifted} /> })
const Fixed = ({ code, bg = () => OURS, ink }) => code.map((n, i) => <Num key={i} p={slot(i)} n={n} bg={bg(i)} ink={ink} />)
const Code = ({ t, code, start }) => <><Small y={128}><Dim>The code, for the sender's eyes only</Dim></Small>{code.map((n, i) => <Bar key={n} x={L + i * 63} y={154} w={56} h={56} pad={0} center size={30} weight={900} bg={T.accent} ink="#000000" pop={bounce(t, start + i * 350)}>{n}</Bar>)}</>
// Their keywords are King, Boat, Cheese and Ghost; you never see them.
const CLUES3 = ["Mouse", "Crown", "Sail"], CODE3 = [3, 1, 2]
const H9 = place("you", CODE3)
const S3 = [600, 600 + 5 * TYPE + 500, 600 + 8 * TYPE + 1000]
const E3 = typedEnd("Keys", S3[2], TYPE) + 800
// What one side has heard of the other's clues, by number.
const Heard = ({ t = 99999, whose = "Boys", clues = ["Pie", "?", "Night", "Keys"] }) => (
  <><Small y={45} size={12}><Dim>{whose}' clues so far, by number</Dim></Small>
    {clues.map((c, i) => <Bar key={i} x={L + i * 63} y={64} w={61} h={48} pad={0} center bg={T.panel} ink={T.ink} pop={pops(t, 500, i, 150)}><span style={{ textAlign: "center", lineHeight: 1.25 }}><span style={{ display: "block", fontSize: 15, fontWeight: 900 }}>{i + 1}</span><span style={{ fontSize: 13 }}>{c}</span></span></Bar>)}</>
)
// One set of clues, two sides guessing: a column of guesses for each.
const COLS = [["Sam", OURS, 116], ["Girls", THEIRS, 186]]
const Both = ({ t }) => (
  <>
    <Small y={62} w={110}><Dim>Your clues</Dim></Small>
    {COLS.map(([who, c, x], k) => <Bar key={who} x={L + x} y={56} w={W - 186} h={30} pad={0} center size={14} weight={900} bg={c} ink="#FFFFFF" pop={pops(t, 500 + k * 1900)}>{who}</Bar>)}
    {CLUES2.map((c, i) => (
      <Layer key={c}>
        <Bar y={94 + i * 46} w={108} h={40} bg="#FFFFFF" ink={T.ink}>{c}</Bar>
        {COLS.map(([who, bg, x], k) => <Layer key={who}><Bar x={L + x} y={94 + i * 46} w={W - 186} h={40} pad={0} bg={T.wl} /><Bar x={L + x + (W - 186) / 2 - 17} y={98 + i * 46} w={34} h={32} pad={0} center size={18} weight={900} bg={bg} ink="#FFFFFF" pop={pops(t, 900 + k * 1900, i, 350)}>{k ? "?" : CODE2[i]}</Bar></Layer>)}
      </Layer>
    ))}
    <Bar y={244} h={40} center bg={T.dark} ink="#FFFFFF" shown={prog(t, 3900, 250)}>All at the same time</Bar>
  </>
)
const Token = ({ y, n, label, bg, pop }) => <Bar y={y} h={42} bg={bg} ink="#FFFFFF" size={13.5} pop={pop}><Strong>{n}</Strong><span>{label}</span></Bar>
// The one the Boys get wrong: "Scales" was Piano, not Shark.
const WRONG = [3, 1, 2], RIGHT = [3, 1, 4]

export default film(T, PEOPLE, [
  {
    text: "It's boys against girls, trying to crack each other's codes.", ms: 2400, faces: ALL,
    draw: t => ({ sides: <Sides t={t} members={[["You", "Sam"], ["Alex", "Jo"]]} /> }),
  },
  {
    text: "You and Sam share 4 secret keywords. The Girls have their own.", ms: 2600, faces: { you: "shush", [SAM]: "shush" },
    draw: t => ({ doing2: doing("Boys' keywords"), keys: <Keys t={t} /> }),
  },
  {
    text: "Sam gets a secret code to send you: three of those numbers.", ms: 3000, faces: { [SAM]: "shush" },
    draw: t => ({ doing3: doing("Sam sends you a code"), keys: <Keys />, code: <Code t={t} code={CODE} start={700} /> }),
  },
  {
    text: "Sam writes a clue for each number's keyword, in order.", ms: E3 + 1100, faces: { [SAM]: "think" }, hands: [tap(SAM, FOOT, E3)],
    draw: (t, h) => ({
      doing3: doing("Sam sends you a code"), keys: <Keys />, rows: <Rows clues={CLUES.map((c, i) => <span key={c}>{typed(c, t, S3[i], TYPE)}{t >= S3[i] && t < (S3[i + 1] ?? E3) - 100 && <Caret t={t} />}</span>)} />, nums: <Fixed code={CODE} bg={() => T.accent} ink="#000000" />,
      go: <Btn theme={T} label="Submit clues" on={t > E3 - 500} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Sam reads the clues out loud, and you work out the code.", faces: { ...ALL, you: "think", [ALEX]: "think", [JO]: "think" }, hands: [H4],
    draw: (t, h) => ({ doing4: doing("You decode Sam's clues"), keys: <Keys />, rows: <Rows clues={CLUES} />, pool: <Pool out={CODE} />, drag: <Placed t={t} hand={H4} code={CODE} />, go2: <Btn theme={T} label="Lock in decode" on={t > 4200} pressed={t > 4500 ? pressOf(h) : 0} /> }),
  },
  {
    text: "Got it!", ms: 2200, faces: { ...ALL, you: "laugh", [SAM]: "laugh" },
    draw: t => ({ doing4: doing("You decode Sam's clues"), keys: <Keys />, rows: <Rows clues={CLUES} />, drag: <Fixed code={CODE} bg={() => (t > 700 ? T.good : OURS)} />, yes: <Bar y={256} h={40} center bg={T.good} ink="#FFFFFF" pop={bounce(t, 700)}>You cracked Sam's code!</Bar> }),
  },
  {
    text: "But the Girls heard those clues too, and that matters…", ms: 2800, faces: { ...ALL, [ALEX]: "think", [JO]: "think" },
    draw: t => ({ doingG: doing("Alex and Jo were listening", THEIRS), heard: <Heard t={t} />, rows: <Rows clues={CLUES} />, drag: <Fixed code={CODE} bg={() => T.good} /> }),
  },
  {
    text: "Next round, you send Sam a code. New code, but the same keywords.", ms: 3000, faces: { you: "shush" },
    draw: t => ({ doing6: doing("You send Sam a code"), keys: <Keys />, code2: <Code t={t} code={CODE2} start={900} /> }),
  },
  {
    text: "Sam still has to guess your code. But from round 2, the Girls guess it too!", ms: 4600, faces: { ...ALL, [SAM]: "think", [ALEX]: "think", [JO]: "think" },
    draw: t => ({ doingB: doing("Both sides guess your code", T.dark), both: <Both t={t} /> }),
  },
  {
    text: "The Girls can't see your keywords, so they go by your old clues.", faces: { ...ALL, [ALEX]: "think", [JO]: "think" }, hands: [H6],
    draw: (t, h) => ({ doing7: doing("Alex and Jo try to crack your code", THEIRS), heard: <Heard t={t} />, rows2: <Rows clues={CLUES2} />, pool2: <Pool out={CODE2} bg={THEIRS} />, drag2: <Placed t={t} hand={H6} code={CODE2} bg={THEIRS} />, go3: <Btn theme={T} label="Lock in intercept" on={t > 4200} pressed={t > 4500 ? pressOf(h) : 0} /> }),
  },
  {
    text: "If they get it, the Girls earn an Interception. So don't be too obvious!", ms: 3000, faces: { you: "think", [SAM]: "think", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ doing7: doing("Alex and Jo try to crack your code", THEIRS), heard: <Heard />, rows2: <Rows clues={CLUES2} />, drag2: <Fixed code={CODE2} bg={() => (t > 700 ? T.good : THEIRS)} />, int: <Token y={256} n={1} label="Interception: Girls" bg={THEIRS} pop={bounce(t, 800)} /> }),
  },
  {
    text: "When the Girls send each other a code, you and Sam try to crack it.", faces: { ...ALL, you: "think", [SAM]: "think" }, hands: [H9], ms: 6400,
    draw: (t, h) => ({ doing9: doing("You and Sam try to crack their code"), heard2: <Heard t={t} whose="Girls" clues={["Throne", "Deck", "Holes", "Boo"]} />, rows4: <Rows clues={CLUES3} />, pool4: <Pool out={CODE3} />, drag4: <Placed t={t} hand={H9} code={CODE3} />, go4: <Btn theme={T} label="Lock in intercept" on={t > 4200} shown={1 - prog(t, 5050, 200)} pressed={t > 4500 ? pressOf(h) : 0} />, int2: <Token y={293} n={1} label="Interception: Boys" bg={OURS} pop={bounce(t, 5350)} /> }),
  },
  {
    text: "But get your own teammate's code wrong, and it's a Miscommunication.", ms: 4200, faces: { ...ALL, you: "think", [SAM]: "think" },
    draw: t => ({
      doing10: doing("You decode Sam's clues"), keys2: <Keys />, rows3: <Rows clues={["Dark", "Juice", "Scales"]} />,
      drag3: <Fixed code={WRONG} bg={i => (t < 1000 ? OURS : WRONG[i] === RIGHT[i] ? T.good : "#D0202A")} />,
      was: <Bar x={L + W - 76} y={210} w={70} h={30} pad={0} gap={5} center size={13} bg="#D0202A" ink="#FFFFFF" pop={bounce(t, 1300)}>It was 4</Bar>,
      mis: <Token y={264} n={1} label="Miscommunication: Boys" bg="#D0202A" pop={bounce(t, 2200)} />,
    }),
  },
  {
    text: "Two Interceptions and you win. Two Miscommunications and you lose!", ms: 3000, faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ end: <><Token y={92} n={2} label="Interceptions: you win" bg={T.good} pop={pops(t, 500)} /><Token y={146} n={2} label="Miscommunications: you lose" bg={T.bad} pop={pops(t, 1200)} /><Small y={206} shown={prog(t, 1900, 300)}><Dim>Neither after 8 rounds? The most</Dim> <Strong>Interceptions</Strong> <Dim>wins.</Dim></Small></> }),
  },
])
