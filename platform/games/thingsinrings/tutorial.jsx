// Things in Rings' How to Play: 14 tap-through screens. Mia is the Knower; you
// and Sam play Alex and Jo. 1 the sides; 2-4 the rings on their own: what
// they are, overlaps, and the outside; 5 Mia's rules and hints; 6 everyone
// writes words; 7 your hand; 8-9 you place a word and Mia says where it goes;
// 10 right, so you can go on; 11-12 a second word is wrong, so it moves and
// you draw two; 13 the Girls' turn; 14 the first empty hand wins.
import def from "./game.js"
import VennDiagram, { ZONE_COLORS, ZONE_CENTERS, PATHS, OUTSIDE_RING } from "./Venn.jsx"
import { film, squad, US, APART, tap, moves, everyone, pressOf, pops, bounce, Say, Title, Small, Dim, Strong, Bar, Btn, Put, Layer, Final, Sides, OURS, THEIRS, FOOT, FOOT_Y, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { Caret } from "../../app/components/tutorial/pieces.jsx"
import { typed, typedEnd, prog, mix } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = squad({ us: ["Sam"], them: ["Alex", "Jo"], apart: "Mia" })
const [MIA, SAM, ALEX, JO] = [APART, US[0], 0, 1]
const ALL = { you: "happy", [MIA]: "happy", [SAM]: "happy", [ALEX]: "happy", [JO]: "happy" }
const RINGS = [["A", "In a kitchen", "At home"], ["B", "Green things", "A color"], ["C", "Animals", "Alive"]]
const WORDS = ["Shark", "Lava", "Toaster", "Pickle", "Tuba"]
const HAND = ["Pickle", "Grandpa", "Yoda"]   // one of yours, two of other people's

const V = 200, VX = 70, VY = 12
const zone = z => ({ x: VX + ((ZONE_CENTERS[z][0] + 65) * V) / 450, y: VY + ((ZONE_CENTERS[z][1] + 65) * V) / 450 })
// A word on the rings: big while it's being decided, small once it's placed.
const Tag = ({ at, children, small = 0 }) => {
  const size = 12.5 - 3 * small, w = children.length * size * 0.6 + 14 - 6 * small, h = 24 - 9 * small
  return <Bar x={at.x - w / 2} y={at.y - h / 2} w={w} h={h} pad={0} center size={size} weight={900} z={9} bg="#FFFFFF" ink={T.ink}>{children}</Bar>
}
const Board = ({ on }) => <Put x={VX} y={VY} w={V} style={{ height: V }}><VennDiagram full selectedZone={on ?? null} /></Put>
// Lights up zones, whole rings ("ringA") or everything outside them.
const CENTER = { ringA: [160, 110], ringB: [203.3, 185], ringC: [116.7, 185] }
const Glow = ({ on, t, start, dur }) => {
  const d = t - start
  if (d < 0 || d > dur) return null
  const o = Math.min(1, d / 180, (dur - d) / 180) * (0.75 + 0.25 * Math.sin((d / 650) * Math.PI * 2 - Math.PI / 2))
  return (
    <svg viewBox="-65 -65 450 450" width={V} height={V} style={{ position: "absolute", left: VX, top: VY, zIndex: 8, opacity: o }}>
      {on === "OUTSIDE" ? (
        <>
          <mask id="tir-out"><path d={OUTSIDE_RING} fill="#FFFFFF" />{Object.values(CENTER).map(([x, y]) => <circle key={x} cx={x} cy={y} r="100" fill="#000000" />)}</mask>
          <path d={OUTSIDE_RING} fill="#FFE98A" mask="url(#tir-out)" />
          <path d={OUTSIDE_RING} fill="none" stroke="#FFFFFF" strokeWidth="7" />
        </>
      ) : CENTER[on] ? <circle cx={CENTER[on][0]} cy={CENTER[on][1]} r="100" fill="rgba(255,255,255,0.25)" stroke="#FFFFFF" strokeWidth="9" />
        : <path d={PATHS[on]} fill="rgba(255,255,255,0.45)" stroke="#FFFFFF" strokeWidth="9" strokeLinejoin="round" />}
    </svg>
  )
}
// Each ring's label sits beside its own ring, clear of your hand below.
const LABEL = [[218, 16], [226, 184], [L, 184]]
const Labels = ({ list, p = () => 1 }) => list.map((l, i) => <Bar key={i} x={LABEL[i][0]} y={LABEL[i][1]} w={69} h={26} pad={0} center size={12} weight={900} z={9} bg={ZONE_COLORS[RINGS[i][0]]} ink="#FFFFFF" pop={p(i)}>{l}</Bar>)
const Hints = ({ p }) => <Labels list={RINGS.map(r => r[2])} p={p} />
const Rules = ({ p }) => <Labels list={["Rule 1", "Rule 2", "Rule 3"]} p={p} />
const HX = i => L + 9 + i * 78.5
const Hand = ({ side = "Boys", words, on, shown = 1, p = () => 1 }) => (
  <Layer shown={shown}>
    <Put y={218} style={{ height: 66, background: T.dark, color: "#FFFFFF" }} />
    <Bar x={L + 9} y={223} w={90} h={20} pad={0} center size={11.5} weight={900} bg={side === "Boys" ? OURS : THEIRS} ink="#FFFFFF">{side}' words</Bar>
    {words.map((w, i) => w && <Bar key={w} x={HX(i)} y={249} w={75} h={28} pad={0} center size={13} bg={on === w ? T.accent : "#FFFFFF"} ink={T.ink} pop={p(i, w)}>{w}</Bar>)}
  </Layer>
)
const word = i => ({ x: HX(i) + 48, y: 268 })
const in_ = z => ({ x: zone(z).x + 6, y: zone(z).y + 8 })

const H1 = r => 500 + r * 2000
const T3 = WORDS.map((_, i) => 400 + WORDS.slice(0, i).reduce((s, w) => s + w.length * TYPE + 160, 0))
const END3 = typedEnd(WORDS[4], T3[4], TYPE)

export default film(T, PEOPLE, [
  {
    text: "It's boys against girls, plus one person who's the Knower.", ms: 2600, faces: ALL,
    draw: t => ({ knower: <Bar y={30} h={46} bg={T.dark} ink="#FFFFFF" pop={pops(t, 1600)}><Dim>The Knower</Dim><Strong>Mia</Strong></Bar>, sides: <Sides t={t} y={92} members={[["You", "Sam"], ["Alex", "Jo"]]} /> }),
  },
  {
    text: "There are three rings, and each one has its own secret rule.", ms: 5200, faces: ALL,
    draw: t => ({ board: <><Board />{["ringA", "ringB", "ringC"].map((r, i) => <Glow key={r} on={r} t={t} start={600 + i * 1450} dur={1350} />)}</>, rules2: <Rules p={i => pops(t, 700 + i * 1450)} /> }),
  },
  {
    text: "Where rings overlap, all of those rings' rules have to fit.", ms: 6400, faces: ALL,
    draw: t => ({ board: <><Board />{["AB", "BC", "AC", "ABC"].map((z, i) => <Glow key={z} on={z} t={t} start={600 + i * 1400} dur={1300} />)}</>, rules2: <Rules />,
      say: [["Rules 1 and 2", 600, "AB"], ["Rules 2 and 3", 2000, "BC"], ["Rules 1 and 3", 3400, "AC"], ["All three rules", 4800, "ABC"]].map(([s, a, z], i) => <Bar key={s} y={236} h={40} center weight={900} bg={ZONE_COLORS[z]} ink={z === "AC" ? "#FFFFFF" : T.ink} shown={prog(t, a, 200) * (i < 3 ? 1 - prog(t, a + 1250, 150) : 1)}>{s}</Bar>) }),
  },
  {
    text: "The big dark area around the rings is for words that fit none of the rules.", ms: 4200, faces: ALL,
    draw: t => ({ board: <><Board /><Glow on="OUTSIDE" t={t} start={600} dur={3300} /></>, rules2: <Rules />, out: <Bar y={236} h={40} center bg={ZONE_COLORS.OUTSIDE} ink="#FFFFFF" shown={prog(t, 700, 200)}>No rules fit</Bar> }),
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
    faces: { you: "think", [SAM]: "think", [ALEX]: "think", [JO]: "think" }, hands: everyone(["you", SAM, ALEX, JO], { x: 170, y: FOOT_Y }, END3 + 800),
    draw: (t, h) => ({
      write: <><Title>Your 5 words</Title>{WORDS.map((w, i) => <Bar key={w} y={56 + i * 46} h={40} bg={T.input} ink={T.onInput} gap={0}>{typed(w, t, T3[i], TYPE)}{t >= T3[i] && t < (T3[i + 1] ?? END3 + 700) && <Caret t={t} h={16} />}</Bar>)}</>,
      go: <Btn theme={T} label="Submit" on={t > END3} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "Each side gets a hand of words, and only sees the hints.", ms: 3400, faces: { ...ALL, you: "think", [SAM]: "think", [ALEX]: "think", [JO]: "think" },
    draw: t => ({ board: <Board />, hints: <Hints p={i => pops(t, 600, i, 250)} />, hand: <Hand words={HAND} shown={prog(t, 1600, 250)} p={i => pops(t, 1900, i, 250)} /> }),
  },
  {
    text: "On your turn, pick a word from your hand and where it goes.", faces: ALL,
    hands: [moves("you", [{ tap: word(0), at: 1100 }, { tap: in_("AB"), at: 2100 }, { tap: FOOT, at: 3200 }])],
    draw: (t, h) => ({
      board: <Board on={t >= 2100 ? "AB" : null} />, hints: <Hints />,
      hand: <Hand words={HAND} on={t >= 1100 ? "Pickle" : null} />,
      w1: t >= 2100 && <Tag at={zone("AB")}>Pickle</Tag>,
      go: <Btn theme={T} label="Place it" on={t >= 2100} pressed={t > 2900 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "The Knower taps where it really belongs.", faces: ALL, ms: 4200,
    hands: [moves(MIA, [{ tap: in_("AB"), at: 1200 }, { tap: { x: 200, y: 318 }, at: 2300 }])],
    draw: (t, h) => ({
      board: <Board on={t < 2600 ? "AB" : null} />, hints: <Hints />, w1: <Tag at={zone("AB")} small={prog(t, 3100, 450)}>Pickle</Tag>,
      ok: <Btn theme={T} label="Confirm" on={t >= 1200} shown={1 - prog(t, 2450, 200)} pressed={t > 2000 ? pressOf(h) : 0} />,
      yes: <Bar y={236} h={40} center bg={T.good ?? T.dark} ink="#FFFFFF" pop={bounce(t, 2600)}>Correct!</Bar>,
    }),
  },
  {
    text: "Right! The word stays. You can stop there, or try another.", faces: { ...ALL, you: "laugh", [SAM]: "laugh" }, hands: [tap("you", { x: 262, y: 284 }, 1500)],
    draw: (t, h) => ({
      board: <Board />, hints: <Hints />, w1: <Tag at={zone("AB")} small={1}>Pickle</Tag>,
      choice: <><Btn theme={T} label="Try another word" y={277} h={36} pressed={pressOf(h)} /><Btn theme={T} bg={T.wl} ink="#FFFFFF" label="Stop here" y={318} h={34} /></>,
    }),
  },
  {
    text: "If you miss on an extra word, you'll draw two new ones instead of one.", faces: { ...ALL, you: "think", [SAM]: "happy" },
    hands: [moves("you", [{ tap: word(1), at: 3300 }, { tap: in_("A"), at: 4300 }, { tap: FOOT, at: 5400 }])],
    draw: (t, h) => ({
      board: <Board on={t >= 4300 ? "A" : null} />, hints: <Hints />, w1: <Tag at={zone("AB")} small={1}>Pickle</Tag>,
      hand2: <Hand words={["", "Grandpa", "Yoda"]} on={t >= 3300 ? "Grandpa" : null} />,
      w2: t >= 4300 && <Tag at={zone("A")}>Grandpa</Tag>,
      sam: <Say who={SAM} says="At home… that could be Grandpa!" t={t} start={600} end={2700} />,
      go: <Btn theme={T} label="Place it" on={t >= 4300} shown={prog(t, 2900, 200)} pressed={t > 5100 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "Wrong! The Knower moves it, and you draw your two new words.", ms: 5400,
    faces: { ...ALL, you: "think", [SAM]: "think" }, hands: [tap(MIA, in_("OUTSIDE"), 1200)],
    draw: t => {
      const p = prog(t, 1400, 700)
      return {
        board: <Board on={t > 2600 ? null : t >= 1200 ? "OUTSIDE" : "A"} />, hints: <Hints />, w1: <Tag at={zone("AB")} small={1}>Pickle</Tag>,
        w2: <Tag at={mix(zone("A"), zone("OUTSIDE"), p)} small={prog(t, 2600, 400)}>Grandpa</Tag>,
        hand3: <Hand words={["Slime", "Pizza", "Yoda"]} p={(i, w) => (w === "Yoda" ? 1 : pops(t, 3300, i, 500))} />,
        no: <Bar y={292} h={38} center bg="#A8322B" ink="#FFFFFF" shown={prog(t, 2200, 200)}>Incorrect</Bar>,
      }
    },
  },
  {
    text: "Miss, or stop, and it's the Girls' turn.", faces: ALL,
    hands: [moves(ALEX, [{ tap: word(0), at: 1200 }, { tap: in_("BC"), at: 2200 }, { tap: FOOT, at: 3200 }])],
    draw: (t, h) => ({
      board: <Board on={t >= 2200 ? "BC" : null} />, hints: <Hints />, w1: <Tag at={zone("AB")} small={1}>Pickle</Tag>, w2: <Tag at={zone("OUTSIDE")} small={1}>Grandpa</Tag>,
      hand4: <Hand side="Girls" words={["Kermit", "Lettuce", "Volcano"]} on={t >= 1200 ? "Kermit" : null} />,
      w3: t >= 2200 && <Tag at={zone("BC")}>Kermit</Tag>,
      go: <Btn theme={T} label="Place it" on={t >= 2200} pressed={t > 2900 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "The first side to get rid of all its words wins!", ms: 2000,
    faces: { you: "laugh", [MIA]: "laugh", [SAM]: "laugh", [ALEX]: "laugh", [JO]: "laugh" },
    draw: t => ({ final: <><Final t={t} theme={T} title="Boys win!" rows={[["Boys", 0], ["Girls", 2]]} colors={[OURS, THEIRS]} /><Small y={168} shown={prog(t, 900, 300)}><Dim>words left</Dim></Small></> }),
  },
])
