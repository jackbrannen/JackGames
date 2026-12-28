// Codenames' How to Play: 10 tap-through screens. You and Dan guess for Mia, on
// Red. 1 the jobs; 2-4 what only the cluegivers see; 5 Mia's clue; 6-7 two
// right guesses; 8 a bystander ends the turn; 9 the other side; 10 the end.
import def from "./game.js"
import { film, squad, moves, tap, pressOf, pops, Say, Title, Small, Dim, Strong, Bar, Btn, Put, Layer, FOOT, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { Caret, Pulse } from "../../app/components/tutorial/pieces.jsx"
import { typed, typedEnd, prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const [RED, BLUE] = ["#CC2222", "#1E50B5"]
const PEOPLE = squad(["Mia", "Dan", "Leo"], [0, 1], [RED, BLUE])
const [MIA, DAN, LEO] = [0, 1, 2]
const COLOR = { R: [RED, "#FFFFFF"], B: [BLUE, "#FFFFFF"], T: [T.tan, T.ink], K: [T.black, "#FFFFFF"] }
const WORDS = "Egg Moon Pirate Bank Toast Fan Bacon Robot Lion Ring Spy Pool Web Nurse Boot Key Hawk Rose Drum Mole Time Ice Jet Pipe Sock".split(" ")
const KEY = "RBTRR" + "BTRBT" + "BRKBR" + "TBRTB" + "RTBRT"
const [EGG, TOAST, BACON, BLACK] = [0, 4, 6, 12]
const CW = 48, CH = 36
const cell = i => ({ x: L + (i % 5) * 50.5, y: 68 + Math.floor(i / 5) * 39 })
const spot = i => ({ x: cell(i).x + 32, y: cell(i).y + 27 })
const mid = i => ({ x: cell(i).x + CW / 2, y: cell(i).y + CH / 2, w: CW, h: CH })
const Grid = ({ t = 99999, at = -9999, show = [], all = 0, on }) => WORDS.map((w, i) => {
  const { x, y } = cell(i)
  const p = pops(t, at, i, 35)
  const [bg, ink] = show.includes(i) || all > i / 25 ? COLOR[KEY[i]] : [T.card, T.ink]
  return <Bar key={w} x={x} y={y} w={CW} h={CH} pad={0} center size={12} weight={900} bg={bg} ink={ink} pop={p} style={{ boxShadow: on === i ? `inset 0 0 0 3px ${T.ink}, 0 0 0 2px ${T.accent}` : "none" }}>{w}</Bar>
})
const ClueBar = ({ word = "Breakfast", n = 2, color = RED, shown }) => <Bar y={18} w={W - 8} h={40} bg={color} ink="#FFFFFF" size={17} shown={shown}><Dim>Clue</Dim><Strong>{word}</Strong><Strong>{n}</Strong></Bar>
const pick = (who, i, face) => ({ faces: { you: face, [DAN]: face }, hands: [moves(who, [{ tap: spot(i), at: 1200 }, { tap: FOOT, at: 2300 }])], ms: 3500 })
const guess = (t, h, i, before) => ({ clue: <ClueBar />, grid2: <Grid show={t > 2500 ? [...before, i] : before} on={t >= 1200 && t < 2500 ? i : null} />, go: <Btn theme={T} label="Submit guess" on={t >= 1200 && t < 2500} pressed={t > 2000 ? pressOf(h) : 0} /> })
const S4 = 700, E4 = typedEnd("Breakfast", S4, TYPE) + 500

export default film(T, PEOPLE, [
  {
    text: "It's Red against Blue. Each side picks one person to give clues.", ms: 3300, faces: { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" },
    draw: t => ({ jobs: [["Red cluegiver", "Mia", RED], ["Red guessers", "You & Dan", RED], ["Blue cluegiver", "Leo", BLUE], ["Blue guessers", "Ava & Sam", BLUE]].map(([a, b, bg], i) => <Bar key={a} y={80 + i * 54} h={48} bg={bg} ink="#FFFFFF" pop={pops(t, 400, i, 500)}><Dim>{a}</Dim><Strong>{b}</Strong></Bar>) }),
  },
  {
    text: "Only the cluegivers know which words belong to which side.", ms: 3700, faces: { [MIA]: "happy", [LEO]: "happy" },
    draw: t => ({ grid: <Grid t={t} at={300} all={prog(t, 1800, 1100, x => x)} /> }),
  },
  {
    text: "The tan ones are bystanders. They don't belong to anyone.", ms: 3000, faces: { [MIA]: "happy", [LEO]: "happy" },
    draw: t => ({ grid: <><Grid all={1} />{[...KEY].map((c, i) => c === "T" && <Pulse key={i} {...mid(i)} t={t} start={600} dur={2100} />)}</> }),
  },
  {
    text: "Find all your side's words. But touch the black one, and you lose!", ms: 3400, faces: { [MIA]: "shush", [LEO]: "shush" },
    draw: t => ({ grid: <><Grid all={1} /><Pulse {...mid(BLACK)} t={t} start={900} dur={2300} /></> }),
  },
  {
    text: "Your cluegiver gives one word, and how many cards it points to.", ms: E4 + 2700, faces: { [MIA]: t => (t > E4 ? "happy" : "think") }, hands: [tap(MIA, FOOT, E4 + 1700)],
    draw: (t, h) => ({
      grid: <><Grid all={1} /><Pulse {...mid(EGG)} t={t} start={400} dur={E4 + 1100} /><Pulse {...mid(TOAST)} t={t} start={400} dur={E4 + 1100} /></>,
      write: <><Bar y={18} w={186} h={40} bg={T.input} ink={T.ink} size={16} gap={0}>{typed("Breakfast", t, S4, TYPE)}{t < E4 && <Caret t={t} />}</Bar><Bar y={18} x={L + 190} w={54} h={40} pad={0} center size={18} weight={900} bg={T.input} ink={T.ink}>{t > E4 ? 2 : ""}</Bar></>,
      rule: <Small y={270} size={12.5} shown={prog(t, E4, 250)}><Dim>It can't be a word that's on the board.</Dim></Small>,
      give: <Btn theme={T} label="Give clue" on={t > E4} pressed={pressOf(h)} />,
    }),
  },
  { text: "Everyone else on your side picks a card together.", ...pick("you", EGG, "happy"), draw: (t, h) => guess(t, h, EGG, []) },
  { text: "Yours? Keep going! You get up to one more guess than the number.", ...pick(DAN, TOAST, "laugh"), draw: (t, h) => guess(t, h, TOAST, [EGG]) },
  { text: "Hit a bystander or a Blue word, and your turn's over.", ...pick("you", BACON, "think"), draw: (t, h) => guess(t, h, BACON, [EGG, TOAST]) },
  {
    text: "Then it's the other side's turn. You can also stop early to be safe.", ms: 3600, faces: { you: "think", [DAN]: "think", [LEO]: "happy" },
    draw: t => ({ clue2: <ClueBar word="Animal" n={3} color={BLUE} shown={prog(t, 1100, 250)} />, grid2: <Grid show={[EGG, TOAST, BACON, ...[8, 16, 19].filter((_, k) => t > 1900 + k * 450)]} /> }),
  },
  {
    text: "The first side to find all of its words wins!", ms: 3000, faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => {
      const reds = [...KEY].flatMap((c, i) => (c === "R" && i !== EGG && i !== TOAST ? [i] : []))
      return { win: <Title shown={prog(t, 1900, 300)}>Red wins!</Title>, grid2: <Grid show={[EGG, TOAST, BACON, 8, 16, 19, 1, 22, ...reds.filter((_, k) => t > 500 + k * 180)]} /> }
    },
  },
])
