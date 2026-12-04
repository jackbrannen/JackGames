// Game over: who won and everyone's word, Mr. White highlighted.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { EndActions, EndHeader, END_PAD } from "../../../app/components/EndScreen.jsx"
import { FONT_SIZE, FONT_WEIGHT, SIDE, sideX } from "../../../app/components/styles.js"

const HEADLINES = {
  caught: "Mr. White was caught!",
  left: "Mr. White left the game.",
  guessed: "Mr. White guessed the word!",
  survived: "Mr. White wins!",
}

export default function End() {
  const { view, theme, barH } = useRoomCtx()
  const g = view.game
  const note = g.how === "guessed" ? `They guessed “${g.guess}”.`
    : g.how === "caught" && g.guess ? `Their guess, “${g.guess}”, didn't count.` : null
  return (
    <div style={{ minHeight: "100dvh", background: theme.bg, color: theme.ink, padding: `32px ${sideX()}`, paddingTop: 32 + barH, paddingBottom: END_PAD, animation: "endGameIn 300ms ease-out both" }}>
      <EndActions>
        <EndHeader result={HEADLINES[g.how] ?? "Game over"} note={note} />
        {/* One grid so every name cell shares the width of the longest name. */}
        <div style={{ display: "grid", gridTemplateColumns: "fit-content(50%) 1fr", rowGap: 3 }}>
          {view.players.map(p => {
            const isMW = p.id === g.mrWhite
            return (
              <div key={p.id} style={{ display: "contents" }}>
                <div style={{ padding: "16px 18px", background: isMW ? theme.accent : theme.dark, color: isMW ? theme.onAccent : theme.onDark, fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.black, display: "flex", alignItems: "center", overflowWrap: "anywhere" }}>
                  {p.name}
                </div>
                <div style={{ padding: "16px 18px", background: theme.mid, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, letterSpacing: "-0.5px", overflowWrap: "anywhere" }}>
                  {isMW ? g.impostor : g.correct}
                </div>
              </div>
            )
          })}
        </div>
      </EndActions>
    </div>
  )
}
