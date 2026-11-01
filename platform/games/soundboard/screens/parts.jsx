// Pieces shared by the Sound Board screens: the 3×3 board, the word boxes,
// the page layout and the Menu's Scores tile.
import { useEffect, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { teamColor } from "../../../app/components/teams.js"
import Screen from "../../../app/components/Screen.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { ScoreChip } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE } from "../../../app/components/styles.js"
import { SIDES, SIDE_NAME } from "../game.js"

// A word's color warms from white to deep purple as its value climbs.
const VALUE_COLORS = ["#FFFFFF", "#FFE819", "#FFB920", "#FF8C37", "#F6604B", "#DA395A", "#B41A64", "#860B67", "#550D61"]
export const valueColor = v => VALUE_COLORS[Math.max(1, Math.min(9, v)) - 1]
export const valueInk = (v, theme) => (v >= 5 ? "#FFFFFF" : theme.cardInk)

export function Scores() {
  const { view, def, theme } = useRoomCtx()
  const s = view.game.scores
  return SIDES.map(t => <ScoreChip key={t} color={teamColor(def, theme, t)}>{SIDE_NAME[t]} {s[t]}</ScoreChip>)
}

export function Page({ label, turn, footer, board, children }) {
  const { view } = useRoomCtx()
  return (
    <Screen status={{ label: label ?? `First to ${view.game.win}`, right: <Scores /> }} turn={turn} board={board} footer={footer}>
      {children}
    </Screen>
  )
}

const CELL_CSS = "@keyframes sbIn { from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: scale(1); } }"

// The board. `selected` outlines words; `onTap` makes them tappable.
// A word on the side's shared guess shows who picked it.
export function Board({ selected = [], onTap }) {
  const { view, theme, nameOf } = useRoomCtx()
  return (
    <div data-testid="board" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, padding: `20px ${SIDE - 4}px 4px` }}>
      <style>{CELL_CSS}</style>
      {view.game.board.map((w, i) => {
        if (!w) return <div key={`empty${i}`} style={{ aspectRatio: "1", background: theme.mid }} />
        const on = selected.includes(w.id)
        return (
          <button key={w.id} data-testid="word" data-word={w.text} aria-pressed={on} aria-disabled={!onTap || undefined} onClick={onTap ? () => onTap(w.id) : undefined}
            style={{
              aspectRatio: "1", position: "relative", padding: 8, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "center",
              background: valueColor(w.value), color: valueInk(w.value, theme), border: `5px solid ${on ? theme.cardInk : "transparent"}`,
              animation: "sbIn 0.35s ease", cursor: onTap ? "pointer" : "default", pointerEvents: onTap ? undefined : "none", touchAction: "manipulation",
            }}>
            <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.2, textAlign: "center", overflowWrap: "anywhere" }}>{w.text}</span>
            <span style={{ position: "absolute", right: 6, bottom: 3, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, opacity: OPACITY.moderate }}>{w.value} {w.value === 1 ? "pt" : "pts"}</span>
            {on && w.by && (
              <span style={{ position: "absolute", left: 4, top: 3, right: 4, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "left" }}>
                {nameOf(w.by).split(" ")[0]}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

// The word boxes for writing words (5 at the start, 3 for a top-up).
export function WordBoxes({ words, setWords }) {
  const lower = words.map(w => w.trim().toLowerCase())
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
        {words.map((w, i) => (
          <TextEntry key={i} value={w} onChange={v => setWords(ws => ws.map((x, j) => (j === i ? v : x)))} placeholder={`Word ${i + 1}`} maxLength={40}
            tint={lower[i] && lower.indexOf(lower[i]) !== i ? { bg: "#5C1010", ink: "#FFFFFF" } : undefined} />
        ))}
      </div>
      <RandomIdeas />
    </>
  )
}

export const filled = words => words.every(w => w.trim())
export const hasDupes = words => new Set(words.map(w => w.trim().toLowerCase())).size < words.length

// Dummy Game: prefill the boxes with random ideas once (never submitted).
export function useDummyFill(n, setWords, when) {
  const { view, act } = useRoomCtx()
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!view.isDummy || !view.me || !when || done) return
    setDone(true)
    Promise.all(Array.from({ length: n }, () => act("idea").then(r => r.idea))).then(setWords).catch(() => {})
  }, [view.isDummy, view.me, when])
}
