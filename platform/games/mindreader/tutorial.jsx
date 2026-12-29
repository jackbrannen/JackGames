// Mind Reader's How to Play: 8 tap-through screens. 1 everyone gets the same
// word; 2 everyone types until time runs out; 3-6 the reveal, one word a
// screen, scored in the game's own thread and rows: nothing, matches, a real
// term, and both; 7 Mia picks the next word; 8 the final scores.
import def from "./game.js"
import { film, cast, moves, pressOf, Dim, Strong, Bar, Btn, Put, Small, Clock, Final, FOOT_Y, L, W } from "../../app/components/tutorial/film.jsx"
import { Caret } from "../../app/components/tutorial/pieces.jsx"
import { typed, typedEnd, prog, clamp01, easeBack } from "../../app/components/tutorial/motion.js"
import { PANE } from "./screens/parts.jsx"

const T = def.theme
const PEOPLE = cast("Mia", "Dan", "Leo")
const [MIA, DAN, LEO] = [0, 1, 2]
const faces = (you, mia = you, dan = you, leo = you) => ({ you, [MIA]: mia, [DAN]: dan, [LEO]: leo })
const NAMES = ["You", "Mia", "Dan", "Leo"]

// ---- Typing: the same field for everyone, named the same way.
const LISTS = [
  { words: ["beach", "castle", "box"], start: 700 },
  { words: ["hot", "beach", "waves"], start: 1000 },
  { words: ["shells", "castle", "toes"], start: 850 },
  { words: ["sun", "beach", "feet"], start: 1200 },
]
const TYPES = LISTS.map(({ words, start }) => words.map(w => { const at = start; start = typedEnd(w, at, 65) + 500; return at }))
const TIME_UP = 4600
const Base = ({ label = "What goes with", word = "Sand", pop }) => (
  <Put y={14}><div style={{ fontSize: 13 }}><Dim>{label}</Dim></div><div style={{ fontSize: 34, fontWeight: 900, lineHeight: 1.1, transform: `scale(${pop ?? 1})`, transformOrigin: "0 50%" }}>{word}</div></Put>
)
const Typing = ({ t }) => LISTS.map(({ words }, i) => (
  <Bar key={i} y={92 + i * 49} h={43} bg={T.input} ink={T.onInput} size={14} weight={700} gap={5} pad={9}>
    <span style={{ width: 30, fontSize: 12.5, fontWeight: 900 }}>{NAMES[i]}</span>
    {words.map((w, k) => {
      const added = typedEnd(w, TYPES[i][k], 65) + 150
      return t > added ? <span key={w} style={{ background: T.wl, color: T.onWl ?? "#FFFFFF", fontSize: 13, fontWeight: 800, padding: "4px 7px" }}>{w}</span> : t >= TYPES[i][k] && <span key={w}>{typed(w, t, TYPES[i][k], 65)}</span>
    })}
    {t < TIME_UP && <Caret t={t + i * 200} color={T.onInput} h={16} />}
  </Bar>
))

// ---- The reveal, as the game shows it: a thread of bubbles with who typed
// each one, a label for each reason it scores, then the word drops into those
// players' rows. In a row, gray scored nothing, purple matched, pink is a term.
const REVEAL = [
  { word: "hot", by: [1], pts: 0 },
  { word: "beach", by: [0, 1, 3], match: "2 matches", plus: "+2", pts: 2 },
  { word: "box", by: [0], term: "+2", pts: 2 },
  { word: "castle", by: [0, 2], match: "1 match", plus: "+1", term: "×2", pts: 2 },
]
const INK = x => (x.term ? "#C4115F" : x.match ? "#4A2FA0" : "#6F658A")
const IN = 500, WHY = 1350, WHY_2 = 2250, FLIGHT = 560
const flyAt = x => (x.match && x.term ? 3300 : x.match || x.term ? 2500 : 1500)
const BLOCK = 50, PITCH = 56, PANE_Y = 48, PANE_H = 158, ROWS_Y = 214, ROW_H = 28, ROW_GAP = 31
const wide = w => w.length * 7.6 + 9
const Tag = ({ bg, ink, what, pts, t, at }) => t >= at && (
  <span style={{ display: "flex", gap: 6, background: bg, color: ink, padding: "4px 7px", fontSize: 12.5, fontWeight: 500, lineHeight: 1, transform: `scale(${0.3 + 0.7 * prog(t, at, 260, easeBack)})` }}>{what}<b style={{ fontWeight: 900 }}>{pts}</b></span>
)
// `n`: which word is landing now; the ones before it have settled.
const Thread = ({ t, n, h = PANE_H, all, picked }) => (
  <div data-clip style={{ position: "absolute", left: L, top: PANE_Y, width: W, height: h, background: PANE, overflow: "hidden" }}>
    {REVEAL.slice(0, n + 1).map((x, i) => {
      const now = i === n && !all
      const time = now ? t : 99999
      const back = n - i - (all ? 0 : 1 - prog(t, IN - 200, 400))
      const right = i % 2 === 1
      const on = time >= WHY, second = x.match && x.term ? WHY_2 : WHY
      const term = x.term && time >= second, match = x.match && on
      const bg = picked === x.word ? T.dark : term ? T.accent : match ? T.wl : "#FFFFFF"
      const ink = picked === x.word ? "#FFFFFF" : term ? T.onAccent : match ? "#FFFFFF" : T.ink
      return (
        <div key={x.word} style={{ position: "absolute", top: h - 9 - BLOCK - Math.max(0, back) * PITCH, [right ? "right" : "left"]: 14, opacity: (now ? prog(t, IN, 300) : 1) * (all ? 1 : clamp01(2 - back)), display: "flex", flexDirection: "column", alignItems: right ? "flex-end" : "flex-start", whiteSpace: "nowrap" }}>
          <div style={{ fontSize: 12, lineHeight: "14px", padding: "0 9px 3px", color: T.ink }}>{x.by.map(k => NAMES[k]).join(", ")}</div>
          <div style={{ display: "flex", flexDirection: right ? "row-reverse" : "row", alignItems: "center", gap: 10, height: 33 }}>
            <div style={{ position: "relative", background: bg, color: ink, borderRadius: 17, height: 33, padding: "0 14px", display: "flex", alignItems: "center", fontSize: 16, fontWeight: match || term ? 900 : 500 }}>
              <svg viewBox="0 0 20 20" style={{ position: "absolute", bottom: 0, width: 17, height: 17, [right ? "right" : "left"]: -5, transform: right ? "none" : "scaleX(-1)", fill: bg }}><path d="M14 0V7C14 13 16 17 20 19.6C14 20.6 8 19.5 4 15V0Z" /></svg>
              <span style={{ position: "relative" }}>{x.word}</span>
            </div>
            {!all && back < 1 && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: right ? "flex-end" : "flex-start", gap: 2, opacity: now ? 1 : 1 - prog(t, 80, 200) }}>
                {x.match && <Tag bg={T.wl} ink="#FFFFFF" what={x.match} pts={x.plus} t={time} at={WHY} />}
                {x.term && <Tag bg={T.accent} ink={T.onAccent} what="Real term" pts={x.term} t={time} at={second} />}
              </div>
            )}
          </div>
        </div>
      )
    })}
  </div>
)
const Rows = ({ t, n }) => {
  const landed = i => i < n || t >= flyAt(REVEAL[i]) + FLIGHT
  const pts = NAMES.map((_, who) => REVEAL.slice(0, n + 1).reduce((s, x, i) => s + (x.by.includes(who) && landed(i) ? x.pts : 0), 0))
  const top = Math.max(...pts)
  const x = REVEAL[n], go = flyAt(x), p = prog(t, go, FLIGHT)
  const slot = (who, i) => L + 76 + REVEAL.slice(0, i).reduce((s, y) => s + (y.by.includes(who) ? wide(y.word) : 0), 0)
  const from = { x: n % 2 ? L + W - 28 - x.word.length * 8.6 : L + 28, y: PANE_Y + PANE_H - 9 - 16 }
  return (
    <>
      {NAMES.map((name, who) => {
        const y = ROWS_Y + who * ROW_GAP
        const lead = top > 0 && pts[who] === top
        const mine = x.by.includes(who) && x.pts > 0
        return (
          <div key={name}>
            <Bar y={y} w={32} h={ROW_H} pad={0} center size={15} weight={900} bg={lead ? T.accent : T.wl} ink={lead ? T.onAccent : "#FFFFFF"} style={{ transform: mine ? `scale(${1 + 0.25 * Math.sin(Math.PI * prog(t, go + FLIGHT, 280))})` : undefined }}>{pts[who]}</Bar>
            <Bar y={y} x={L + 32} w={W - 32} h={ROW_H} pad={9} size={12.5} weight={900} bg={T.panel} ink={T.onPanel}>{name}</Bar>
            {REVEAL.slice(0, n + 1).map((r, i) => r.by.includes(who) && landed(i) && (
              <span key={r.word} style={{ position: "absolute", left: slot(who, i), top: y, lineHeight: `${ROW_H}px`, fontSize: 13.5, fontWeight: r.match ? 900 : r.term ? 700 : 500, color: INK(r), zIndex: 9 }}>{r.word}</span>
            ))}
            {x.by.includes(who) && t >= go && !landed(n) && (
              <span style={{ position: "absolute", left: from.x + (slot(who, n) - from.x) * p, top: from.y + (y + ROW_H / 2 - from.y) * p, transform: "translateY(-50%)", lineHeight: 1, fontSize: 16 - 2.5 * p, fontWeight: x.match ? 900 : 700, color: INK(x), zIndex: 20 }}>{x.word}</span>
            )}
          </div>
        )
      })}
    </>
  )
}
const Head = ({ children }) => <Put y={12} style={{ height: 30, display: "flex", alignItems: "center", gap: 10, whiteSpace: "nowrap" }}><span style={{ fontSize: 23, fontWeight: 900 }}>Sand</span>{children}</Put>
const reveal = n => t => ({ head: <Head />, thread: <Thread t={t} n={n} />, rows: <Rows t={t} n={n} /> })
const after = (n, more = 700) => flyAt(REVEAL[n]) + FLIGHT + more
const at = (n, before, then) => t => (t >= (n === 0 ? flyAt(REVEAL[0]) : WHY) ? then : before)
const FULL_H = 238

export default film(T, PEOPLE, [
  {
    text: "Everyone gets the same word at the same time.", ms: 2700, faces: faces("happy"),
    draw: t => ({ base: t < 1800 ? <Base label="Get ready…" word={3 - Math.floor(t / 600)} /> : <Base pop={0.7 + 0.3 * prog(t, 1800, 300, easeBack)} /> }),
  },
  {
    text: "Type words that go with it. Try to match what the others type!", ms: TIME_UP + 700, faces: faces("think"),
    draw: t => ({
      base: <Base />,
      type: <><Clock y={72} left={1 - clamp01((t - 300) / (TIME_UP - 300))} bg={T.panel} color={T.dark} /><Typing t={t} /></>,
      up: <Small y={308} size={15} shown={prog(t, TIME_UP, 200)} style={{ textAlign: "center" }}><Strong>Time's up!</Strong></Small>,
    }),
  },
  {
    text: "Then the words are revealed. A word only one person typed gets 0.", ms: after(0),
    faces: faces("happy", at(0, "happy", "think"), "happy", "happy"), draw: reveal(0),
  },
  {
    text: "If it matches, you get 1 point for each other person who typed it.", ms: after(1),
    faces: faces(at(1, "happy", "laugh"), at(1, "happy", "laugh"), "happy", at(1, "happy", "laugh")), draw: reveal(1),
  },
  {
    text: "But a real term, like sandbox, gets 2 even if only you typed it.", ms: after(2),
    faces: faces(at(2, "happy", "laugh"), "happy", "happy", "happy"), draw: reveal(2),
  },
  {
    text: "If a real term also matches, like sandcastle, its points double.", ms: after(3),
    faces: faces(at(3, "happy", "laugh"), "happy", at(3, "happy", "laugh"), "happy"), draw: reveal(3),
  },
  {
    text: "Then someone picks the next word from everything you all typed.", faces: { [MIA]: "happy" },
    hands: [moves(MIA, [{ tap: { x: L + 44, y: PANE_Y + FULL_H - 9 - 14 - PITCH }, at: 1500 }, { tap: { x: 205, y: FOOT_Y + 5 }, at: 2700 }])],
    draw: (t, h) => ({
      head: <Head><span style={{ fontSize: 15, fontWeight: 700 }}>Pick the next word</span></Head>,
      thread: <Thread t={t} n={3} all h={PANE_H + (FULL_H - PANE_H) * prog(t, 150, 350)} picked={t >= 1500 ? "box" : null} />,
      use: <Btn theme={T} label={t >= 1500 ? "Use box" : "Tap any word"} on={t >= 1500} pressed={t > 2300 ? pressOf(h) : 0} />,
    }),
  },
  {
    text: "Everyone gets a turn to pick. Then the highest score wins!", ms: 2200, faces: faces("laugh"),
    draw: t => ({ final: <Final t={t} theme={T} rows={[["You", 23], ["Mia", 19], ["Leo", 15], ["Dan", 12]]} /> }),
  },
])
