// Things in Rings' How to Play: 12 tap-through screens. Mia is the Knower; you
// and Sam play Alex's side. 1 the sides; 2 Mia's rules and hints; 3 everyone
// writes words; 4 the hints and your hand; 5 overlaps and outside the rings;
// 6-7 you place a word and Mia says where it goes; 8 right, so you risk
// another; 9-10 it's wrong, so it moves and you draw two; 11 the other side's
// turn; 12 the first empty hand wins.
import def from "./game.js"
import VennDiagram, { ZONE_COLORS, ZONE_CENTERS } from "./Venn.jsx"
import { film, squad, tap, moves, everyone, pressOf, pops, bounce, Title, Small, Dim, Strong, Bar, Btn, Put, Layer, Final, OURS, THEIRS, FOOT, FOOT_Y, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { Caret, Pulse } from "../../app/components/tutorial/pieces.jsx"
import { typed, typedEnd, prog, mix } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = Object.assign(squad(["Mia", "Sam", "Alex"], [1]))
PEOPLE[0] = { ...PEOPLE[0], label: "Mia" }
const [MIA, SAM, ALEX] = [0, 1, 2]
const RINGS = [["A", "In a kitchen", "At home"], ["B", "Green things", "A color"], ["C", "Animals", "Alive"]]
const WORDS = ["Shark", "Lava", "Toaster", "Pickle", "Tuba"]
const HAND = ["Pickle", "Grandpa", "Yoda"]   // one of yours, two of other people's

const V = 212, VX = 64, VY = 12
const zone = z => ({ x: VX + ((ZONE_CENTERS[z][0] + 65) * V) / 450, y: VY + ((ZONE_CENTERS[z][1] + 65) * V) / 450 })
const Tag = ({ at, children, shown = 1 }) => {
  const w = children.length * 7.4 + 14
  return <Bar x={at.x - w / 2} y={at.y - 12} w={w} h={24} pad={0} center size={12.5} weight={900} z={9} bg="#FFFFFF" ink={T.ink} shown={shown}>{children}</Bar>
}
const Board = ({ on }) => <Put x={VX} y={VY} w={V} style={{ height: V }}><VennDiagram full selectedZone={on ?? null} /></Put>
const Hints = ({ p = () => 1 }) => RINGS.map(([z, , hint], i) => <Bar key={z} x={L + i * 84.5} y={228} w={81} h={26} pad={0} center size={11.5} weight={900} bg={ZONE_COLORS[z]} ink="#FFFFFF" pop={p(i)}>{hint}</Bar>)
const HX = [L, L + 84.5, L + 169]
const Hand3 = ({ words, on, p = () => 1 }) => words.map((w, i) => w && <Bar key={w} x={HX[i]} y={259} w={81} h={28} pad={0} center size={13} bg={on === w ? T.accent : "#FFFFFF"} ink={T.ink} pop={p(i, w)}>{w}</Bar>)
const word = i => ({ x: HX[i] + 52, y: 278 })
const in_ = z => ({ x: zone(z).x + 6, y: zone(z).y + 8 })

const R1 = 500, H1 = r => 500 + r * 2000
const T3 = WORDS.map((_, i) => 400 + WORDS.slice(0, i).reduce((s, w) => s + w.length * TYPE + 160, 0))
const END3 = typedEnd(WORDS[4], T3[4], TYPE)

export default film(T, PEOPLE, [
  {
    text: "It's boys against girls, plus one person who's the Knower.", ms: 2600, faces: { you: "happy", [MIA]: "happy", [SAM]: "happy", [ALEX]: "happy" },
    draw: t => ({
      jobs: [["The Knower", "Mia", T.dark, 0], ["Your side", "You & Sam", OURS, 1], ["Their side", "Alex & Jo", THEIRS, 2]].map(([a, b, bg, i]) => (
        <Bar key={a} y={92 + i * 56} h={48} bg={bg} ink="#FFFFFF" pop={pops(t, 400, i, 450)}><Dim>{a}</Dim><Strong>{b}</Strong></Bar>
      )),
    }),
  },
  {
    text: "The Knower writes a secret rule for each ring, plus a vague hint.", ms: H1(2) + 1900, faces: { [MIA]: "think" },
    draw: t => ({
      rules: RINGS.map(([z, rule, hint], i) => {
        const s = H1(i), e = typedEnd(rule, s, 55) + 150
        return (
          <Put key={z} y={18 + i * 90} style={{ height: 82, background: ZONE_COLORS[z], color: "#FFFFFF", padding: "9px 12px" }}>
            {[["Rule", rule, s], ["Hint", hint, e]].map(([k, v, at]) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 10, height: 30, marginBottom: 4 }}>
                <span style={{ width: 32, fontSize: 13 }}><Dim>{k}</Dim></span>
                <span style={{ flex: 1, height: 30, lineHeight: "30px", background: "#FFFFFF", color: T.ink, padding: "0 9px", fontSize: 14, fontWeight: 800 }}>{typed(v, t, at, 55)}{t > at && t < typedEnd(v, at, 55) + 140 && <Caret t={t} />}</span>
              </div>
            ))}
          </Put>
        )
      }),
    }),
  },
  {
    text: "Everyone else writes 5 words, which get mixed up and dealt out.", ms: END3 + 2300,
    faces: { you: "think", [SAM]: "think", [ALEX]: "think" }, hands: everyone(["you", SAM, ALEX], { x: 170, y: FOOT_Y }, END3 + 800),
    draw: (t, h) => ({
      write: <><Title>Your 5 words</Title>{WORDS.map((w, i) => <Bar key={w} y={56 + i * 46} h={40} bg={T.input} ink={T.onInput} gap={0}>{typed(w, t, T3[i], TYPE)}{t >= T3[i] && t < (T3[i + 1] ?? END3 + 700) && <Caret t={t} h={16} />}</Bar>)}</>,
      go: <Btn theme={T} label="Submit" on={t > END3} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Your side gets a hand of words, and only sees the hints.", ms: 3000, faces: { you: "think", [SAM]: "think" },
    draw: t => ({ board: <Board />, hints: <Hints p={i => pops(t, 700, i)} />, hand: <Hand3 words={HAND} p={i => pops(t, 1600, i, 250)} /> }),
  },
  {
    text: "Where rings overlap, every rule fits. If none do, it goes outside.", ms: 4500, faces: { you: "think", [SAM]: "think" },
    draw: t => ({
      board: <><Board /><Pulse {...zone("AB")} w={34} h={34} round={17} t={t} start={600} dur={1800} /><Pulse {...zone("OUTSIDE")} w={150} h={28} round={14} t={t} start={2500} dur={1800} /></>,
      hints: <Hints />, hand: <Hand3 words={HAND} />,
    }),
  },
  {
    text: "On your turn, pick a word from your hand and where it goes.", faces: { you: "happy", [SAM]: "happy" },
    hands: [moves("you", [{ tap: word(0), at: 1100 }, { tap: in_("AB"), at: 2100 }, { tap: FOOT, at: 3200 }])],
    draw: (t, h) => ({
      board: <Board on={t >= 2100 ? "AB" : null} />, hints: <Hints />,
      hand: <Hand3 words={HAND} on={t >= 1100 ? "Pickle" : null} />,
      w1: t >= 2100 && <Tag at={zone("AB")}>Pickle</Tag>,
      go: <Btn theme={T} label="Place it" on={t >= 2100} pressed={t > 2900 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "The Knower taps where it really belongs.", faces: { [MIA]: "happy" }, ms: 3700,
    hands: [moves(MIA, [{ tap: in_("AB"), at: 1200 }, { tap: { x: 200, y: 318 }, at: 2300 }])],
    draw: (t, h) => ({
      board: <Board on="AB" />, hints: <Hints />, w1: <Tag at={zone("AB")}>Pickle</Tag>,
      ok: <Btn theme={T} label="Confirm" on={t >= 1200} shown={1 - prog(t, 2450, 200)} pressed={t > 2000 ? pressOf(h) : 0} />,
      yes: <Bar y={256} h={34} center bg={T.dark} ink="#FFFFFF" pop={bounce(t, 2600)}>Correct!</Bar>,
    }),
  },
  {
    text: "Right! The word stays. You can stop there, or risk another.", faces: { you: "laugh", [SAM]: "laugh" }, hands: [tap("you", { x: 262, y: 284 }, 1500)],
    draw: (t, h) => ({
      board: <Board />, hints: <Hints />, w1: <Tag at={zone("AB")}>Pickle</Tag>,
      choice: <><Btn theme={T} label="Try another word" y={277} h={36} pressed={pressOf(h)} /><Btn theme={T} bg={T.wl} ink="#FFFFFF" label="Stop here" y={318} h={34} /></>,
    }),
  },
  {
    text: "Risk it! The hint says At home, so Grandpa might go there.", faces: { you: "happy", [SAM]: "happy" },
    hands: [moves("you", [{ tap: word(1), at: 1300 }, { tap: in_("A"), at: 2300 }, { tap: FOOT, at: 3400 }])],
    draw: (t, h) => ({
      board: <Board on={t >= 2300 ? "A" : null} />, hints: <Hints />, w1: <Tag at={zone("AB")}>Pickle</Tag>,
      hand2: <Hand3 words={["", "Grandpa", "Yoda"]} on={t >= 1300 ? "Grandpa" : null} />,
      w2: t >= 2300 && <Tag at={zone("A")}>Grandpa</Tag>,
      go: <Btn theme={T} label="Place it" on={t >= 2300} pressed={t > 3100 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "Wrong! It moves, and you draw a new word. Two, since you risked it.", ms: 5200,
    faces: { you: "think", [MIA]: "happy", [SAM]: "think" }, hands: [tap(MIA, in_("OUTSIDE"), 1200)],
    draw: t => {
      const p = prog(t, 1400, 700)
      return {
        board: <Board on={t > 2300 ? null : t >= 1200 ? "OUTSIDE" : "A"} />, hints: <Hints />, w1: <Tag at={zone("AB")}>Pickle</Tag>,
        w2: <Tag at={mix(zone("A"), zone("OUTSIDE"), p)}>Grandpa</Tag>,
        hand3: <Hand3 words={["Slime", "Pizza", "Yoda"]} p={(i, w) => (w === "Yoda" ? 1 : pops(t, 3300, i, 450))} />,
        no: <Bar y={296} h={32} center bg="#A8322B" ink="#FFFFFF" shown={prog(t, 2200, 200)}>Incorrect</Bar>,
      }
    },
  },
  {
    text: "Miss, or stop, and it's the other side's turn.", faces: { [ALEX]: "happy" },
    hands: [moves(ALEX, [{ tap: word(0), at: 1200 }, { tap: in_("BC"), at: 2200 }, { tap: FOOT, at: 3200 }])],
    draw: (t, h) => ({
      board: <Board on={t >= 2200 ? "BC" : null} />, hints: <Hints />, w1: <Tag at={zone("AB")}>Pickle</Tag>, w2: <Tag at={zone("OUTSIDE")}>Grandpa</Tag>,
      hand4: <Hand3 words={["Kermit", "Lettuce", "Volcano"]} on={t >= 1200 ? "Kermit" : null} />,
      w3: t >= 2200 && <Tag at={zone("BC")}>Kermit</Tag>,
      go: <Btn theme={T} label="Place it" on={t >= 2200} pressed={t > 2900 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "The first side to get rid of all its words wins!", ms: 2000,
    faces: { you: "laugh", [MIA]: "laugh", [SAM]: "laugh", [ALEX]: "laugh" },
    draw: t => ({ final: <><Final t={t} theme={T} title="Your side wins!" rows={[["Your side", 0], ["Their side", 2]]} colors={[OURS, THEIRS]} /><Small y={168} shown={prog(t, 900, 300)}><Dim>words left</Dim></Small></> }),
  },
])
