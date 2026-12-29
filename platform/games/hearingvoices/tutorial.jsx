// Hearing Voices' How to Play: 8 tap-through screens. You do the voices for
// Sam. 1 the sides; 2 your secret character; 3 you say the emoji in its
// voice; 4 Sam picks; 5 right, and a new one; 6 wrong; 7 the other side; 8
// the end.
import def from "./game.js"
import { film, squad, US, tap, moves, pressOf, pops, Say, Bar, Btn, Put, Layer, Clock, Sides, Teams, Final, OURS, THEIRS, FOOT, L, W } from "../../app/components/tutorial/film.jsx"
import { prog, easeOut } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad({ us: ["Sam"], them: ["Alex", "Jo"] })
const [SAM, ALEX, JO] = [US[0], 0, 1]
const ALL = { you: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy" }
const VOICES = ["goblin", "opera_singer", "nerd", "surfer", null, "robot", "santa_claus", "witch", "bored"]
const CW = 79, CH = 79
const cell = i => ({ x: L + (i % 3) * 85.5, y: 40 + Math.floor(i / 3) * 83 })
const spot = i => ({ x: cell(i).x + 52, y: cell(i).y + 54 })
const [ROBOT, OPERA, WITCH, SURFER] = [5, 1, 7, 3]

const Ring = ({ i, color }) => <Put x={cell(i).x - 4} y={cell(i).y - 4} w={CW + 8} z={9} style={{ height: CH + 8, border: `4px solid ${color}` }} />
// A new emoji drops in like a slot machine's reel, pushing the `was` one out.
const Reel = ({ emoji, was, t, spin }) => {
  const p = was && spin != null ? prog(t, spin, 340, easeOut) : 1
  const face = (e, y) => <div key={e} style={{ position: "absolute", left: 0, top: y, width: CW, height: CH, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 42 }}>{e}</div>
  return <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>{p < 1 && face(was, p * CH)}{(p > 0 || !was) && face(emoji, (p - 1) * CH)}</div>
}
const Grid = ({ emoji, was, spin, t = 99999, at = 0, secret, pick }) => (
  <>
    {VOICES.map((v, i) => {
      const { x, y } = cell(i)
      return v
        ? <Put key={v} x={x} y={y} w={CW} shown={pops(t, at, i, 70)} style={{ height: CH }}><img src={`/hearingvoices/voices/${v}.webp`} alt="" style={{ width: CW, height: CH, objectFit: "cover", objectPosition: "50% 20%", display: "block" }} /></Put>
        : <Put key="emoji" x={x} y={y} w={CW} shown={pops(t, at, i, 70)} style={{ height: CH }}><Reel emoji={emoji} was={was} t={t} spin={spin} /></Put>
    })}
    {secret != null && <Ring i={secret} color={T.good} />}
    {pick != null && <Ring i={pick} color="#FFD23F" />}
  </>
)
const clock = left => <Clock y={18} left={left} bg={T.mid} color={T.accent} />
const Flash = ({ t, start, right }) => <Bar x={L + 40} y={294} w={W - 80} h={36} center bg={right ? T.good : T.bad} ink="#FFFFFF" shown={prog(t, start, 150)}>{right ? "Correct +2" : "Wrong −1"}</Bar>
const EMOJI = ["🍌", "🍕", "🐙"]
const submit = { x: 205, y: 317 }

export default film(T, PEOPLE, [
  { text: "It's boys against girls. Each turn, one person does the voices.", ms: 2000, faces: ALL, draw: t => ({ sides: <Sides t={t} members={[["You", "Sam"], ["Alex", "Jo"]]} /> }) },
  {
    text: "When it's you, tap Start to see which character to be. It's a secret!", faces: { ...ALL, you: "shush" }, ms: 3100, hands: [tap("you", FOOT, 1300)],
    draw: (t, h) => ({ clock: t > 1500 && clock(1), grid: <Grid emoji="🍌" t={t} at={300} secret={t > 1700 ? ROBOT : null} />, start: <Btn theme={T} label="Start" shown={1 - prog(t, 1450, 200)} pressed={pressOf(h)} /> }),
  },
  {
    text: "Say the emoji's name, just once, in that character's voice.", ms: 2800, faces: { ...ALL, [SAM]: "think" },
    draw: t => ({ clock: clock(1 - 0.1 * (t / 2800)), grid: <Grid emoji="🍌" secret={ROBOT} />, say: <Say who="you" says="BA. NA. NA." w={104} t={t} start={800} /> }),
  },
  {
    text: "The Boys pick who they think you were, and one of them submits it.", faces: { ...ALL, you: "shush" }, hands: [moves(SAM, [{ tap: spot(ROBOT), at: 1200 }, { tap: submit, at: 2300 }])],
    draw: (t, h) => ({ clock: clock(0.9 - 0.1 * (t / 2700)), grid2: <Grid emoji="🍌" pick={t >= 1200 ? ROBOT : null} />, go: <Btn theme={T} label="Submit" on={t >= 1200} pressed={t > 2000 ? pressOf(h) : 0} /> }),
  },
  {
    text: "Right! You score, and there's a new emoji and a new voice right away.", ms: 4300, faces: { ...ALL, you: "laugh", [SAM]: "laugh" },
    draw: t => ({
      clock: clock(0.8 - 0.1 * (t / 4300)), grid3: <Grid emoji={EMOJI[t > 1900 ? 1 : 0]} was={t > 1900 ? EMOJI[0] : null} spin={1900} t={t} at={-9999} secret={t > 1900 ? OPERA : ROBOT} />,
      flash: t < 2100 && <Flash t={t} start={500} right />, say: <Say who="you" says="PEEETZAAA!" w={104} t={t} start={2700} />,
    }),
  },
  {
    text: "A wrong answer can cost you a point. Keep going till time's up!", ms: 5000, faces: { ...ALL, you: t => (t > 2700 ? "think" : "shush"), [SAM]: t => (t > 2700 ? "think" : "happy") },
    hands: [moves(SAM, [{ tap: spot(WITCH), at: 1100 }, { tap: submit, at: 2200 }])],
    draw: (t, h) => ({
      clock: clock(0.7 - 0.7 * prog(t, 2600, 2300, x => x)), grid4: <Grid emoji={EMOJI[t > 3900 ? 2 : 1]} was={t > 3900 ? EMOJI[1] : null} spin={3900} t={t} at={-9999} secret={t > 3900 ? SURFER : OPERA} pick={t >= 1100 && t < 3900 ? WITCH : null} />,
      go: <Btn theme={T} label="Submit" on={t >= 1100} shown={1 - prog(t, 2350, 150)} pressed={t > 1900 ? pressOf(h) : 0} />, flash2: <Flash t={t} start={2600} />,
    }),
  },
  {
    text: "Then the Girls go. Don't guess, just laugh!", ms: 3000, faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "happy", [JO]: "think" },
    draw: t => ({ clock2: clock(1 - 0.2 * (t / 3000)), grid5: <Grid emoji="🐙" />, alex: <Say who={ALEX} says="Ooooctopuuus…" t={t} start={900} /> }),
  },
  {
    text: "After everyone's done voices, the side with more points wins!", ms: 2000, faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} title="Boys win!" rows={[["Boys", 17], ["Girls", 12]]} colors={[OURS, THEIRS]} /> }),
  },
])
