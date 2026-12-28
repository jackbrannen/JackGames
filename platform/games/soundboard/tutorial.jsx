// Sound Board's How to Play: 9 tap-through screens. You're It: 1 everyone
// writes sounds; 2 the board; 3 you secretly pick words; 4 you make the
// noises; 5-6 Sam guesses and your side scores; 7 the other side misses; 8
// the words left gain a point; 9 the target.
import def from "./game.js"
import { film, squad, moves, everyone, pressOf, pops, Say, Title, Small, Dim, Bar, Btn, Put, Layer, Final, OURS, THEIRS, FOOT, FOOT_Y, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { Caret } from "../../app/components/tutorial/pieces.jsx"
import { typed, typedEnd, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad(["Sam", "Alex", "Jo"], [0])
const [SAM, ALEX, JO] = [0, 1, 2]
const ALL = { you: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy" }

const MINE = ["Popcorn", "Angry goose", "Old car", "Zipper", "Hiccups"]
const WORDS = ["Popcorn", "Vacuum", "Thunder", "Zipper", "Angry goose", "Robot", "Old car", "Kissing", "Blender"]
const CW = 80, CH = 66
const cell = i => ({ x: L + (i % 3) * 85, y: 58 + Math.floor(i / 3) * 72 })
const mid = i => ({ x: cell(i).x + 52, y: cell(i).y + 46 })
const Grid = ({ t = 9999, at = 0, words = WORDS, on = [], pts = () => 1, fresh = [] }) => words.map((w, i) => {
  const p = pops(t, at, i, 90)
  const { x, y } = cell(i)
  return (
    <Put key={i} x={x} y={y + 8 * (1 - p)} w={CW} shown={p} style={{ height: CH, background: "#FFFFFF", color: T.cardInk, boxShadow: on.includes(i) ? `inset 0 0 0 4px ${T.cardInk}` : fresh.includes(i) ? `inset 0 0 0 3px ${T.accent}` : "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, textAlign: "center" }}>
      {w}<span style={{ position: "absolute", right: 7, bottom: 5, fontSize: 11, fontWeight: pts(i) > 1 ? 900 : 700, opacity: pts(i) > 1 ? 1 : 0.75 }}>{pts(i)} pt{pts(i) > 1 ? "s" : ""}</span>
    </Put>
  )
})
const turn = (who, what, color = OURS) => <Bar y={18} w={W - 6} h={30} bg={color} ink="#FFFFFF" size={12.5} gap={6} weight={600}><b style={{ fontWeight: 900 }}>{who}</b>·<span>{what}</span></Bar>
const Result = ({ y, sign, text, good, pop }) => <Bar y={y} h={40} bg={good ? "#1F806C" : "#C44555"} ink="#FFFFFF" pop={pop}><span style={{ width: 24, fontWeight: 900 }}>{sign}</span><span style={{ flex: 1 }}>{text}</span>{good ? "✓" : "✗"}</Bar>

const PICK = [0, 4]
const shownPicks = t => PICK.filter((_, k) => t >= [1100, 2000][k])
const T1 = MINE.map((w, i) => 400 + MINE.slice(0, i).reduce((s, x) => s + x.length * TYPE + 160, 0))
const END1 = typedEnd(MINE[4], T1[4], TYPE)

export default film(T, PEOPLE, [
  {
    text: "Everyone writes 5 things you could make sound effects for.", ms: END1 + 2300,
    faces: { you: "think", [SAM]: "think", [ALEX]: "think", [JO]: "think" }, hands: everyone(["you", SAM, ALEX, JO], { x: 170, y: FOOT_Y }, END1 + 900),
    draw: (t, h) => ({
      write: <><Title>Your 5 sounds</Title>{MINE.map((w, i) => <Bar key={w} y={56 + i * 46} h={40} bg={T.input} ink={T.onInput} gap={0}>{typed(w, t, T1[i], TYPE)}{t >= T1[i] && t < (T1[i + 1] ?? END1 + 800) && <Caret t={t} color="#FFFFFF" h={16} />}</Bar>)}</>,
      go: <Btn theme={T} label="Submit" on={t > END1} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Nine of everyone's sounds go on the board, worth 1 point each.", ms: 2400, faces: ALL,
    draw: t => ({ grid: <Grid t={t} at={700} /> }),
  },
  {
    text: "Boys and girls take turns. When you're It, secretly pick up to 3.",
    faces: { you: "shush" }, hands: [moves("you", [{ tap: mid(0), at: 1100 }, { tap: mid(4), at: 2000 }, { tap: FOOT, at: 3000 }])],
    draw: (t, h) => ({ turn: turn("Your turn", "Only you see your picks."), grid: <Grid on={shownPicks(t)} />, go: <Btn theme={T} label="Lock in" on={t >= 1100} pressed={t > 2700 ? pressOf(h) : 0} /> }),
  },
  {
    text: "Then you get a few seconds to make the sounds. No talking or miming!", ms: 6000,
    faces: { you: t => (t > 2200 ? "laugh" : "happy"), [SAM]: "think" },
    draw: t => {
      const n = Math.max(1, 3 - Math.floor(Math.max(0, t - 500) / 500))
      return {
        make: <Put y={128} style={{ height: 150, background: t > 2000 ? "#FFFFFF" : T.dark, color: t > 2000 ? T.bg : "#FFFFFF", textAlign: "center", paddingTop: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 800 }}>{t > 2000 ? "Make sounds!" : "Get ready to make sounds"}</div>
          {t > 2000 ? <div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1.2, marginTop: 10, letterSpacing: "-1px" }}>Popcorn<br />Angry goose</div> : <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1.3 }}>{n}</div>}
          {t > 2000 && <div style={{ position: "absolute", left: 0, top: 0, height: 7, width: `${100 - 100 * prog(t, 2000, 3800, x => x)}%`, background: T.accent }} />}
        </Put>,
        pop: <Say who="you" says="Pop! P-pop! Pop!" t={t} start={2300} end={3800} />,
        honk: <Say who="you" says="HOOONK! HONK!" t={t} start={4000} />,
      }
    },
  },
  {
    text: "Your side picks the words they think you meant.",
    faces: { you: "shush", [SAM]: "happy" }, hands: [moves(SAM, [{ tap: mid(0), at: 1200 }, { tap: mid(4), at: 2300 }, { tap: { x: 200, y: 317 }, at: 3300 }])],
    draw: (t, h) => ({ turn: turn("Your side", "Guessing"), grid: <Grid on={PICK.filter((_, k) => t >= [1200, 2300][k])} />, go: <Btn theme={T} label="Submit guess" on={t >= 1200} pressed={t > 3000 ? pressOf(h) : 0} /> }),
  },
  {
    text: "Every word they find scores its points for your side.", ms: 2800,
    faces: { you: "laugh", [SAM]: "laugh" },
    draw: t => ({ turn: turn("Your side", "Results"), res: <><Title y={64} shown={prog(t, 500, 250)}>+{t > 1600 ? 2 : t > 900 ? 1 : 0} points</Title><Result y={102} sign="+1" text="Popcorn" good pop={pops(t, 800)} /><Result y={148} sign="+1" text="Angry goose" good pop={pops(t, 1500)} /></> }),
  },
  {
    text: "Careful: a word they miss or get wrong loses its points.", ms: 3600,
    faces: { [ALEX]: t => (t > 2000 ? "think" : "happy"), [JO]: t => (t > 2000 ? "think" : "happy") },
    draw: t => ({ turn2: turn("Their side", "Results", THEIRS), res2: <>
      <Title y={64} shown={prog(t, 500, 250)}>{t > 2500 ? -1 : t > 1700 ? "+0" : t > 900 ? "+1" : "+0"} points</Title>
      <Result y={102} sign="+1" text="Thunder" good pop={pops(t, 800)} />
      <Small y={152} shown={prog(t, 1600, 200)}><Dim>Guessed wrong</Dim></Small><Result y={172} sign="−1" text="Vacuum" pop={pops(t, 1600)} />
      <Small y={222} shown={prog(t, 2400, 200)}><Dim>Missed a word</Dim></Small><Result y={242} sign="−1" text="Still a secret" pop={pops(t, 2400)} />
    </> }),
  },
  {
    text: "Found words get replaced. The rest gain a point, up to 9.", ms: 3300, faces: ALL,
    draw: t => {
      const words = t > 1000 ? WORDS.map((w, i) => ({ 0: "Hiccups", 2: "Horse", 4: "Drill" })[i] ?? w) : WORDS
      return { grid2: <Grid words={words} fresh={t > 1000 ? [0, 2, 4] : []} pts={i => (t > 2100 && ![0, 2, 4].includes(i) ? 2 : 1)} /> }
    },
  },
  {
    text: "The first side to reach the target score wins!", ms: 2000,
    faces: { you: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={T} title="Your side wins!" rows={[["Your side", 16], ["Their side", 11]]} colors={[OURS, THEIRS]} /> }),
  },
])
