// Telestrations' How to Play: 8 tap-through screens. 1 everyone writes a
// sentence; 2 they all pass on; 3 you draw the one you got; 4 you caption the
// drawing you got next; 5 round it goes; 6-7 your own sentence comes back,
// step by step; 8 no points, just pictures to save.
import def from "./game.js"
import { film, cast, tap, everyone, pressOf, pops, Title, Small, Dim, Strong, Bar, Btn, Input, Put, Layer, Sketch, drawing, circle, curve, PLAYER, FOOT, FOOT_Y, TYPE, L, W } from "../../app/components/tutorial/film.jsx"
import { typed, typedEnd, prog, mix, track } from "../../app/components/tutorial/motion.js"

const T = def.theme
const PEOPLE = cast("Mia", "Dan", "Leo")
const [MIA, DAN, LEO] = [0, 1, 2]
const ALL = { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" }
const MINE = "A dog stealing a sandwich"

// Your drawing of Leo's sentence, on a 250 × 170 canvas: a snowman on a bike.
const BIKE = [circle(82, 128, 26), circle(172, 128, 26), [[82, 128], [112, 92], [160, 92], [172, 128]], [[112, 92], [126, 128], [160, 92]], [[160, 92], [156, 76], [172, 74]], circle(118, 66, 22), circle(124, 28, 15), [[136, 60], [160, 76]], [[126, 27], [146, 31], [126, 33]]]
const BIKE_INK = BIKE.map((_, i) => (i === 8 ? "#FB8C00" : "#1A1A1A"))
// Dan's: a spider on a birthday cake.
const SPIDER = [[[70, 96], [180, 96], [180, 150], [70, 150], [70, 96]], [[70, 114], [88, 124], [106, 114], [125, 124], [144, 114], [162, 124], [180, 114]], circle(125, 66, 21), circle(118, 62, 2.5, 8), circle(132, 62, 2.5, 8), [[106, 58], [84, 44], [76, 62]], [[105, 66], [82, 60], [70, 82]], [[108, 76], [92, 78], [88, 94]], [[144, 58], [166, 44], [174, 62]], [[145, 66], [168, 60], [180, 82]], [[142, 76], [158, 78], [162, 94]]]
const SPIDER_INK = SPIDER.map((_, i) => (i < 2 ? "#D81B60" : "#1A1A1A"))
// Mia's dog and Leo's horse on a sofa, 250 × 80.
const DOG = [[[70, 38], [125, 38], [125, 56], [70, 56], [70, 38]], [[74, 56], [74, 74]], [[86, 56], [86, 74]], [[110, 56], [110, 74]], [[121, 56], [121, 74]], [[70, 40], [56, 26]], circle(138, 30, 13), [[131, 19], [126, 32]], circle(141, 27, 1.5, 6), [[152, 30], [190, 26], [190, 34], [152, 38], [152, 30]], curve([152, 30], [170, 12], [190, 26])]
const DOG_INK = DOG.map((_, i) => (i > 8 ? "#C77800" : "#1A1A1A"))
const HORSE = [[[60, 74], [60, 34], [76, 34], [76, 52], [174, 52], [174, 34], [190, 34], [190, 74], [60, 74]], [[96, 34], [142, 34], [142, 50], [96, 50], [96, 34]], [[142, 36], [154, 14], [172, 20], [170, 28], [156, 28], [142, 48]], [[154, 14], [156, 6], [160, 14]], [[96, 36], [84, 30], [82, 44]], circle(160, 19, 1.5, 6)]
const HORSE_INK = HORSE.map((_, i) => (i ? "#1A1A1A" : "#1E63C9"))

const CANVAS = { x: L, y: 84 }
const E1 = typedEnd(MINE, 500, TYPE) + 900
const S3 = drawing("you", BIKE, CANVAS, 900, { speed: 0.5, then: FOOT })
const GUESS = "A spider's birthday party"
const E4 = typedEnd(GUESS, 1000, TYPE) + 900
const Page_ = ({ y, h = 46, children, shown }) => <Bar y={y} h={h} bg="#FFFFFF" ink={T.ink} size={15} shown={shown}>{children}</Bar>
const Row = ({ t, y, who, n, start }) => <Bar y={y} h={38} bg={T.panel} ink={T.ink} size={14}>{who}<span style={{ fontSize: 17, letterSpacing: "1px", opacity: 0.75 }}>{typed("•".repeat(n), t, start, 70)}</span></Bar>

// Everyone's page goes to the next person: you → Mia → Dan → Leo → you.
const SPOTS = [{ x: 262, y: 92 }, { x: 72, y: 250 }, { x: 140, y: 200 }, { x: 208, y: 250 }]
const HUES = [PLAYER.you.hand, PLAYER.coral.hand, PLAYER.blue.hand, PLAYER.violet.hand]
const Pages = ({ t, hops, start = 900, every = 1100, from = 0, inn = -9999 }) => [0, 1, 2, 3].map(o => {
  const at = track(t, [[0, SPOTS[(o + from) % 4]], ...hops.flatMap((_, k) => [[start + k * every, SPOTS[(o + from + k) % 4]], [start + k * every + 750, SPOTS[(o + from + k + 1) % 4]]])])
  return (
    <Put key={o} x={at.x - 27} y={at.y - 33} w={54} shown={pops(t, inn, o, 90)} style={{ height: 66, background: "#FFFFFF", borderTop: `9px solid ${HUES[o]}`, boxShadow: "0 1px 4px rgba(30,27,46,0.25)", padding: "10px 8px" }}>
      {[1, 0.8, 0.55].map(w => <div key={w} style={{ height: 4, width: `${w * 100}%`, background: "#CFC8BA", marginBottom: 7 }} />)}
    </Put>
  )
})
const step = (y, who, verb, body, shown) => <Layer shown={shown}><Small y={y} size={12.5}><Strong color={T.nameInk}>{who}</Strong> <Dim>{verb}</Dim></Small>{body}</Layer>
const says = (y, s) => <Bar y={y} h={32} bg="#FFFFFF" ink={T.ink} size={14.5}>{s}</Bar>
const pic = (y, strokes, inks) => <Sketch x={L} y={y} w={W} h={78} strokes={strokes} inks={inks} line={2.4} />
const chain = [
  p => step(14, "You", "wrote", says(33, MINE), p), p => step(70, "Mia", "drew", pic(89, DOG, DOG_INK), p),
  p => step(172, "Dan", "wrote", says(191, "A horse eating a couch"), p), p => step(228, "Leo", "drew", pic(247, HORSE, HORSE_INK), p),
]

export default film(T, PEOPLE, [
  {
    text: "Everyone starts by writing a sentence.", faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" }, hands: everyone(["you", MIA, DAN, LEO], { x: 170, y: FOOT_Y }, E1),
    draw: (t, h) => ({
      write: <><Title>Write a sentence</Title><Input theme={T} y={78} h={46} t={t} size={15} text={typed(MINE, t, 500, TYPE)} live={t < E1} />
        <Row t={t} y={136} who="Mia" n={15} start={700} /><Row t={t} y={180} who="Dan" n={18} start={500} /><Row t={t} y={224} who="Leo" n={13} start={1000} /></>,
      go: <Btn theme={T} label="Lock it in" on={t > 700} pressed={pressOf(h)} />,
    }),
  },
  { text: "Then every sentence gets passed to the next person.", ms: 2500, faces: ALL, draw: t => ({ pages: <Pages t={t} hops={[1]} start={1200} inn={400} /> }) },
  {
    text: "Now everyone draws the sentence they got. It's all you see!", faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" }, hands: [S3, ...everyone([MIA, DAN, LEO], { x: 170, y: FOOT_Y }, S3.p.taps[0] - 300)],
    draw: (t, h) => ({
      draw: <><Small y={14} size={12.5}><Dim>Draw this</Dim></Small><Page_ y={33} h={40}>A snowman riding a bike</Page_><Sketch {...CANVAS} w={W} h={170} strokes={BIKE} inks={BIKE_INK} t={t} hand={S3} /></>,
      go: <Btn theme={T} label="Done drawing" on={t > 1000} pressed={t > S3.p.taps[0] - 450 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "Pass again! Now you get a drawing, so write what you think it is.", faces: { you: "think", [MIA]: "think", [DAN]: "think", [LEO]: "think" }, hands: everyone(["you", MIA, DAN, LEO], { x: 170, y: FOOT_Y }, E4),
    draw: (t, h) => ({
      what: <><Title>What is this?</Title><Sketch x={L} y={50} w={W} h={170} strokes={SPIDER} inks={SPIDER_INK} /><Input theme={T} y={232} h={44} t={t} size={15} text={typed(GUESS, t, 1000, TYPE)} live={t > 1000 && t < E4} /></>,
      go: <Btn theme={T} label="Lock it in" on={t > 1200} pressed={pressOf(h)} />,
    }),
  },
  { text: "Keep going, drawing then writing, until everyone's had every one.", ms: 3900, faces: ALL, draw: t => ({ pages2: <Pages t={t} hops={[1, 1]} from={2} start={900} every={1200} inn={300} /> }) },
  {
    text: "Then see how each one went. You reveal yours, one step at a time.", faces: { you: "happy", [MIA]: "happy", [DAN]: "happy", [LEO]: "happy" }, ms: 2700, hands: [tap("you", { x: 210, y: 319 }, 1400)],
    draw: (t, h) => ({ s0: chain[0](1), s1: chain[1](prog(t, 1550, 300)), next: <Btn theme={T} label="Reveal the next step" shown={1 - prog(t, 1550, 200)} pressed={pressOf(h)} /> }),
  },
  {
    text: "It never ends up where it started.", ms: 3400, faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" },
    draw: t => ({ s0: chain[0](1), s1: chain[1](1), s2: chain[2](prog(t, 700, 300)), s3: chain[3](prog(t, 1900, 300)) }),
  },
  {
    text: "There aren't any points. Save your favorites as pictures!", ms: 3000, faces: { you: "laugh", [MIA]: "laugh", [DAN]: "laugh", [LEO]: "laugh" }, hands: [tap("you", { x: 222, y: 90 }, 1600)],
    draw: (t, h) => ({ all: <><Title>All the telestrations</Title>{["Your", "Mia's", "Dan's", "Leo's"].map((n, i) => <Bar key={n} y={62 + i * 50} h={44} bg="#FFFFFF" ink={T.ink} pop={pops(t, 300, i)}><Strong>{n}</Strong><Dim>telestration</Dim>{!i && t > 1750 && <Strong color={T.nameInk}>Saved ✓</Strong>}</Bar>)}</> }),
  },
])
