// Avalon's How to Play: 11 tap-through screens. You're a loyal servant, Mia is
// Merlin, Dan the Assassin, Leo a minion and Ava another servant. 1 your
// role; 2 evil knows evil; 3 Merlin knows too; 4 the quests; 5 you pick a
// team; 6 the vote; 7 the quest cards; 8 a failed quest; 9 what wins; 10 the
// Assassin's guess; 11 the end.
import def, { GOOD, EVIL } from "./game.js"
import { film, cast, moves, tap, everyone, pressOf, pops, bounce, Say, Title, Small, Dim, Strong, Bar, Btn, Put, Layer, FOOT, L, W } from "../../app/components/tutorial/film.jsx"
import { prog, linear } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = cast("Mia", "Dan", "Leo", "Ava")
const [MIA, DAN, LEO, AVA] = [0, 1, 2, 3]
const ALL = { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy", [AVA]: "happy" }
const NAMES = ["You", "Mia", "Dan", "Leo", "Ava"]

// A card, face down until `turn` passes halfway.
const Card = ({ x, y, w, src, turn = 1, shown = 1, ring }) => (
  <Put x={x} y={y} w={w} shown={shown} style={{ height: w * 1.25, background: T.cardBack, border: `3px solid ${ring ?? T.accent}`, overflow: "hidden", transform: turn > 0 && turn < 1 ? `scaleX(${Math.abs(Math.cos(turn * Math.PI))})` : undefined }}>
    {turn >= 0.5 && <img src={`/avalon/${src}.webp`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
  </Put>
)
// Which quests are done, and how many people each needs.
const Track = ({ done = "", now, pop = 1 }) => [2, 3, 2, 3, 3].map((n, i) => (
  <Bar key={i} x={L + i * 49} y={18} w={42} h={42} pad={0} center size={18} weight={900} bg={done[i] === "g" ? GOOD : done[i] === "f" ? EVIL : T.panel} ink="#FFFFFF" pop={typeof pop === "function" ? pop(i) : 1} style={{ borderRadius: "50%", boxShadow: now === i ? `0 0 0 3px ${T.accent}` : "none" }}>{done[i] === "g" ? "✓" : done[i] === "f" ? "✕" : n}</Bar>
))
const Names = ({ on = [], y = 78, list = NAMES, gap = 42, h = 37, color = T.accent, ink = "#000000" }) => list.map((n, i) => <Bar key={n} y={y + i * gap} h={h} bg={on.includes(n) ? color : T.panel} ink={on.includes(n) ? ink : T.ink}>{n}</Bar>)
const name = i => ({ x: L + 160, y: 78 + i * 42 + 26 })
const Who = ({ y, n, role, evil, pop }) => <Bar y={y} h={42} bg={evil ? EVIL : GOOD} ink="#FFFFFF" pop={pop}><Strong>{n}</Strong><Dim>{role}</Dim></Bar>
const QX = i => L + i * 86

export default film(T, PEOPLE, [
  {
    text: "Everyone's secretly good or evil. Look at your role, then hide it.", faces: { you: "shush" }, ms: 3800, hands: [tap("you", FOOT, 1100)],
    draw: (t, h) => ({
      role: <><Card x={108} y={30} w={124} src="roles/loyal-1" turn={prog(t, 1250, 450, linear)} ring={t > 1500 ? GOOD : T.accent} /><Put y={196} shown={prog(t, 1800, 300)} style={{ textAlign: "center" }}><div style={{ fontSize: 19, fontWeight: 900, color: "#8DBBE8" }}>You're good</div><div style={{ fontSize: 14 }}><Dim>A loyal servant of Arthur</Dim></div></Put></>,
      see: <Btn theme={T} label={t > 1400 ? "Hide my role" : "Reveal my role"} pressed={pressOf(h)} />,
    }),
  },
  {
    text: "The evil players know who each other are.", faces: { [DAN]: "happy", [LEO]: "happy" }, ms: 3000,
    draw: t => ({ evil: [["assassin", "Dan", "Assassin"], ["minion-1", "Leo", "Minion"]].map(([src, n, r], i) => <Layer key={n} shown={pops(t, 600, i, 500)}><Card x={L + i * 130} y={40} w={120} src={`roles/${src}`} ring={EVIL} /><Put x={L + i * 130} y={198} w={120} style={{ textAlign: "center", fontSize: 16 }}><Strong>{n}</Strong> <div style={{ fontSize: 13.5 }}><Dim>{r}</Dim></div></Put></Layer>) }),
  },
  {
    text: "Merlin is good, and knows who's evil too, but can't let on!", faces: { [MIA]: "shush" }, ms: 3500,
    draw: t => ({ merlin: <><Card x={L} y={20} w={96} src="roles/merlin" ring={GOOD} shown={prog(t, 500, 300)} /><Small y={152} shown={prog(t, 1200, 250)}><Strong>Mia</Strong> <Dim>is Merlin, and sees them</Dim></Small><Small y={184} shown={prog(t, 1200, 250)} size={12.5}><Dim>The evil players</Dim></Small>{[["assassin", "Dan"], ["minion-1", "Leo"]].map(([src, n], i) => <Layer key={n} shown={pops(t, 1500, i, 400)}><Card x={L + i * 84} y={206} w={76} src={`roles/${src}`} ring={EVIL} /><Put x={L + i * 84} y={305} w={76} style={{ textAlign: "center", fontSize: 14 }}><Strong>{n}</Strong></Put></Layer>)}</> }),
  },
  {
    text: "There are 5 quests, and each needs a certain number of people.", ms: 3000, faces: ALL,
    draw: t => ({ track: <Track pop={i => pops(t, 300, i, 200)} />, list: [2, 3, 2, 3, 3].map((n, i) => <Bar key={i} y={78 + i * 42} h={37} bg={T.panel} ink={T.ink} pop={pops(t, 500, i, 200)}><Dim>Quest {i + 1}</Dim><Strong>{n} people</Strong></Bar>) }),
  },
  {
    text: "Someone picks the team for each one. This time, it's you.", faces: ALL, hands: [moves("you", [{ tap: name(0), at: 1700 }, { tap: name(1), at: 2600 }, { tap: FOOT, at: 3600 }])],
    draw: (t, h) => ({ track: <Track now={0} />, names: <Names on={["You", "Mia"].filter((_, k) => t >= [1700, 2600][k])} />, go: <Btn theme={T} label="Propose team" on={t >= 2600} pressed={t > 3300 ? pressOf(h) : 0} /> }),
  },
  {
    text: "Vote on it out loud. If it's voted down, the next person picks.", faces: { you: "happy", [MIA]: "happy", [DAN]: "think", [LEO]: "happy", [AVA]: "happy" }, ms: 5800, hands: [tap("you", { x: 220, y: 186 }, 4600)],
    draw: (t, h) => ({
      track: <Track now={0} />,
      vote: <><Small y={80}><Dim>Proposed team</Dim></Small><Bar y={102} h={40} bg={T.accent} ink="#000000">You & Mia</Bar>
        <Btn theme={T} bg={t > 4600 ? GOOD : T.panel} ink="#FFFFFF" label="Approved" y={176} pressed={pressOf(h)} /><Btn theme={T} bg={T.panel} ink="#FFFFFF" label="Rejected or tie" y={220} />
        <Small y={246} size={12.5}><Dim>Five rejected in a row, and</Dim> <Strong color="#F08A8A">evil wins</Strong></Small></>,
      mia: <Say who={MIA} says="Yes!" t={t} start={700} end={1500} />, dan: <Say who={DAN} says="No!" t={t} start={1600} end={2400} />, leo: <Say who={LEO} says="Sure…" t={t} start={2500} end={3300} />, ava: <Say who={AVA} says="Okay!" t={t} start={3400} end={4200} />,
    }),
  },
  {
    text: "Only you and Mia go on this quest. Good players always play Success.", faces: { ...ALL, you: "shush", [MIA]: "shush" }, ms: 6400, hands: [tap("you", FOOT, 1500)],
    draw: (t, h) => ({
      track: <Track now={0} done={t > 5200 ? "g" : ""} />,
      play: <><Title y={74}>Team approved</Title><Small y={100}><Dim>{(t > 1600) + (t > 2700)} of 2 cards played</Dim></Small>
        {[["You", 1600, 3500, 1], ["Mia", 2700, 4200, 2]].map(([n, at, flip, k], i) => (
          <Layer key={n}>
            <Put x={L + 24 + i * 110} y={128} w={92} style={{ height: 115, border: `2px dashed ${T.accent}`, opacity: 0.5 }} />
            <Card x={L + 24 + i * 110} y={128} w={92} src={`quests/succeed-${k}`} shown={prog(t, at, 250)} turn={prog(t, flip, 450, linear)} ring={t > flip + 225 ? GOOD : T.accent} />
            <Put x={L + 24 + i * 110} y={248} w={92} shown={1 - prog(t, 3200, 200)} style={{ textAlign: "center", fontSize: 14 }}><Strong>{n}</Strong></Put>
          </Layer>
        ))}</>,
      go: <Btn theme={T} bg={GOOD} ink="#FFFFFF" label="Success" shown={1 - prog(t, 1650, 200)} pressed={pressOf(h)} />,
      won: <Bar y={270} h={40} center bg={GOOD} ink="#FFFFFF" pop={bounce(t, 4900)}>Quest 1 succeeds!</Bar>,
    }),
  },
  {
    text: "Evil players can play Fail, and one Fail usually sinks the quest!", faces: { ...ALL, you: "think", [MIA]: "think", [DAN]: "shush" }, ms: 5000,
    draw: t => ({ track: <Track now={1} done={t > 4100 ? "gf" : "g"} />, flip: <><Small y={76}><Dim>Next, Mia picks</Dim> <Strong>You, Mia & Dan</Strong></Small>{["succeed-2", "fail-2", "succeed-3"].map((s, i) => { const u = prog(t, [1000, 3000, 1900][i], 450, linear); return <Card key={s} x={QX(i)} y={104} w={78} src={`quests/${s}`} turn={u} ring={u < 0.5 ? T.accent : i === 1 ? EVIL : GOOD} /> })}<Small y={210} size={12.5}><Dim>Shuffled, so nobody knows who did it</Dim></Small><Bar y={250} h={36} center bg={EVIL} ink="#FFFFFF" pop={bounce(t, 3700)}>Quest 2 fails!</Bar></> }),
  },
  {
    text: "Three fails and evil wins. Three successes, and good's nearly won…", faces: ALL, ms: 3600,
    draw: t => ({ track: <Track done={"gfgfg".slice(0, 2 + (t > 800) + (t > 1500) + (t > 2200))} now={t > 2200 ? null : t > 1500 ? 4 : t > 800 ? 3 : 2} />, tally: <Bar y={120} h={48} center bg={GOOD} ink="#FFFFFF" pop={bounce(t, 2700)} size={17}>3 successes!</Bar> }),
  },
  {
    text: "The Assassin gets one last shot: guess who Merlin is.", faces: { you: "shush", [MIA]: "shush", [DAN]: "think", [LEO]: "think", [AVA]: "shush" }, ms: 4000,
    hands: [moves(DAN, [{ tap: { x: L + 160, y: 126 }, at: 1500 }, { tap: FOOT, at: 2900 }])],
    draw: (t, h) => ({ track: <Track done="gfgfg" />, kill: <><Small y={76}><Dim>Who's Merlin?</Dim></Small><Names y={100} gap={48} h={42} list={["You", "Mia", "Ava"]} on={t >= 1500 ? ["You"] : []} color={EVIL} ink="#FFFFFF" /></>, go: <Btn theme={T} bg={EVIL} ink="#FFFFFF" label="Assassinate" on={t >= 1500} pressed={t > 2600 ? pressOf(h) : 0} /> }),
  },
  {
    text: "Find Merlin, and evil steals the win. Miss, and good wins!", faces: { you: "laugh", [MIA]: "laugh", [DAN]: "think", [LEO]: "think", [AVA]: "laugh" }, ms: 3600,
    draw: t => ({ end: <><Put y={20} w={W - 8} shown={prog(t, 400, 300)} style={{ fontSize: 28, fontWeight: 900 }}>Good wins!</Put>{[["Mia", "Merlin"], ["You", "Loyal servant"], ["Ava", "Loyal servant"], ["Dan", "Assassin"], ["Leo", "Minion"]].map(([n, r], i) => <Who key={n} y={70 + i * 47} n={n} role={r} evil={i > 2} pop={pops(t, 700, i, 220)} />)}</> }),
  },
])
