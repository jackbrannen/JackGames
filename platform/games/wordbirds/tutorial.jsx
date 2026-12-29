// Word Birds' How to Play: 9 tap-through screens. Dan and Mia race while you
// and Leo judge: 1 the matchup; 2 ready, then the cards; 3 what the colors
// mean; 4 a shout that breaks the rules; 5 one that wins; 6 you call it and
// everyone agrees; 7 a reverse card; 8 new letters; 9 the final score.
import def from "./game.js"
import { film, squad, tap, moves, everyone, pressOf, pops, Say, Title, Dim, Strong, Bar, Btn, Put, Layer, Teams, Final, OURS, THEIRS, FOOT_Y, L, W } from "../../app/components/tutorial/film.jsx"
import { Pulse } from "../../app/components/tutorial/pieces.jsx"
import { prog } from "../../app/components/tutorial/motion.js"

const T = def.theme
const [BOYS, GIRLS] = [OURS, THEIRS]
const PEOPLE = squad(["Mia", "Dan", "Leo"], [1])   // you and Dan are Boys
const [MIA, DAN, LEO] = [0, 1, 2]
const ALL = { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" }

const CW = 84, CH = 92
const cx = i => 170 + (i % 2 ? 47 : -47)
const cy = i => 100 + Math.floor(i / 2) * 100
const Cards = ({ list, t = 9999 }) => list.map(([v, red], i) => {
  const p = pops(t, 0, i, 120)
  return (
    <Put key={i} x={cx(i) - CW / 2} y={cy(i) - CH / 2 + 8 * (1 - p)} w={CW} shown={p} style={{ height: CH, background: red ? "#7D2B5B" : "#FFFFFF", color: red ? "#FFFFFF" : "#000000", border: red ? "none" : "1px solid rgba(34,26,18,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 50, fontWeight: 900 }}>{v}</Put>
  )
})
const ONE = [["P"], ["T"], ["S", true]]
const TWO = [["⤾", true], ["B", true], ["N", true], ["A"]]
const Glow = ({ i, t, start, dur }) => <Pulse x={cx(i)} y={cy(i)} w={CW} h={CH} t={t} start={start} dur={dur} />
const score = (boys, girls) => <Teams boys={boys} girls={girls} />
const Versus = ({ y = 100 }) => (
  <Put y={y} style={{ height: 84, background: T.dark, color: "#FFFFFF", textAlign: "center", paddingTop: 14 }}>
    <div style={{ fontSize: 12.5 }}><Dim>Up next</Dim></div>
    <div style={{ fontSize: 26, fontWeight: 900 }}><span style={{ color: "#8FB6DE" }}>Dan</span> vs <span style={{ color: "#E58FD6" }}>Mia</span></div>
  </Put>
)
const READY = 900
const GO = 2100   // the countdown starts

export default film(T, PEOPLE, [
  {
    text: "It's boys against girls. Each round, one from each side races.", ms: 2200, faces: ALL,
    draw: t => ({ score: score(0, 0), versus: <Layer shown={pops(t, 500)}><Versus /></Layer> }),
  },
  {
    text: "When both of them are ready, the cards appear.", ms: 5200, faces: ALL,
    hands: everyone([DAN, MIA], { x: 170, y: FOOT_Y }, READY),
    draw: (t, h) => ({
      score: score(0, 0),
      versus: <Layer shown={1 - prog(t, GO, 200)}><Versus /></Layer>,
      ready: <Btn theme={T} bg="#FFFFFF" ink={T.ink} label="I'm ready" shown={1 - prog(t, GO, 200)} pressed={pressOf(h)} />,
      count: t > GO + 200 && t < GO + 1900 && <Put y={100} style={{ height: 84, background: T.dark, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, fontWeight: 900 }}>{3 - Math.floor((t - GO - 200) / 570)}</Put>,
      cards: t > GO + 1900 && <Cards list={ONE} t={t - GO - 1900} />,
    }),
  },
  {
    text: "Find a word that uses every white letter and no purple ones.", ms: 4000, faces: ALL,
    draw: t => ({ score: score(0, 0), cards: <><Cards list={ONE} /><Glow i={0} t={t} start={500} dur={1500} /><Glow i={1} t={t} start={500} dur={1500} /><Glow i={2} t={t} start={2200} dur={1500} /></> }),
  },
  {
    text: "Shout it out! Everyone else judges. This one has the purple S.", ms: 4300,
    faces: { you: "think", [MIA]: "happy", [DAN]: "think", [LEO]: "think" },
    draw: t => ({ score: score(0, 0), cards: <><Cards list={ONE} /><Glow i={2} t={t} start={1500} dur={1600} /></>, mia: <Say who={MIA} says="Stamp!" t={t} start={600} end={2000} />, leo: <Say who={LEO} says="Nope, there's an S!" t={t} start={2300} /> }),
  },
  {
    text: "The first word that works wins the round.", ms: 2600,
    faces: { you: "happy", [MIA]: "think", [DAN]: "laugh", [LEO]: "happy" },
    draw: t => ({ score: score(0, 0), cards: <Cards list={ONE} />, dan: <Say who={DAN} says="Potato!" t={t} start={600} /> }),
  },
  {
    text: "Anyone can call it. If half the room agrees, that side scores.", ms: 6300, faces: ALL,
    hands: [
      moves("you", [{ tap: { x: 215, y: FOOT_Y + 4 }, at: 1100 }, { tap: { x: 200, y: 134 }, at: 2300 }]),
      ...everyone([MIA, DAN, LEO], { x: 232, y: 190 }, 3700),
    ],
    draw: (t, h) => ({
      score: score(t > 5200 ? 1 : 0, 0),
      cards: <Layer shown={1 - prog(t, 1250, 200)}><Cards list={ONE} /></Layer>,
      done: <Btn theme={T} label="Round done" shown={1 - prog(t, 1250, 200)} pressed={h[0].press} />,
      who: <Layer shown={prog(t, 1400, 200) * (1 - prog(t, 2450, 200))}>
        <Title y={72}>Who won the round?</Title>
        <Bar y={112} h={44} bg={BOYS} ink="#FFFFFF" center>Dan</Bar><Bar y={162} h={44} bg={GIRLS} ink="#FFFFFF" center>Mia</Bar>
      </Layer>,
      agree: <Layer shown={prog(t, 2650, 250)}>
        <Put y={88} style={{ border: `3px solid ${T.ink}`, padding: "12px 14px", fontSize: 16, fontWeight: 900 }}><div style={{ fontSize: 12.5 }}><Dim>Your call</Dim></div><span style={{ color: "#4E79A6" }}>Dan</span> won the round for Boys</Put>
        <Btn theme={T} bg={T.wl} ink="#FFFFFF" label="No" x={L + 60} w={120} y={190} h={44} /><Btn theme={T} label="Agree" x={L + 188} w={124} y={190} h={44} pressed={Math.max(...h.slice(1).map(x => x.press))} />
      </Layer>,
    }),
  },
  {
    text: "A reverse card flips it: use the purple letters, not the white ones.", ms: 4600,
    faces: { you: "happy", [MIA]: t => (t > 3000 ? "laugh" : "think"), [DAN]: "think", [LEO]: "happy" },
    draw: t => ({
      score: score(1, 0),
      cards2: <><Cards list={TWO} t={t - 300} /><Glow i={0} t={t} start={900} dur={900} /><Glow i={1} t={t} start={1900} dur={1100} /><Glow i={2} t={t} start={1900} dur={1100} /></>,
      mia: <Say who={MIA} says="Bingo!" t={t} start={3000} />,
    }),
  },
  {
    text: "Both stuck? Either racer can ask the other for new letters.",
    faces: { you: "happy", [MIA]: "think", [DAN]: "think", [LEO]: "happy" }, ms: 5000,
    hands: [tap(MIA, { x: 200, y: FOOT_Y + 5 }, 1300), tap(DAN, { x: 200, y: 160 }, 3000)],
    draw: (t, h) => ({
      score: score(1, 1),
      cards3: t < 3300 ? <Layer shown={1 - prog(t, 3100, 200) - 0.6 * prog(t, 1450, 200) * (t < 3100)}><Cards list={[["V"], ["U"], ["W"], ["C", true]]} t={t - 300} /></Layer> : <Cards list={[["R"], ["E"], ["L"], ["C", true]]} t={t - 3400} />,
      ask: <Btn theme={T} bg={T.wl} ink="#FFFFFF" label="New letters" shown={1 - prog(t, 3150, 200)} pressed={h[0].press} />,
      modal: <Layer shown={prog(t, 1500, 200) * (1 - prog(t, 3150, 200))}>
        <Put y={90} style={{ height: 110, background: T.mid, color: "#FFFFFF", padding: 14, fontSize: 15, fontWeight: 800 }}><Strong color={T.nameOnMid}>Mia</Strong> wants new letters.</Put>
        <Btn theme={T} bg={T.accent} ink="#000000" label="Agree to new letters" y={160} w={W - 28} pressed={h[1].press} />
      </Layer>,
    }),
  },
  {
    text: "After the last matchup, the side with more points wins!", ms: 2000,
    faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => ({ final: <Final t={t} theme={{ ...T, accent: T.dark, onAccent: "#FFFFFF" }} title="Girls win!" rows={[["Girls", 4], ["Boys", 3]]} colors={[GIRLS, BOYS]} /> }),
  },
])
