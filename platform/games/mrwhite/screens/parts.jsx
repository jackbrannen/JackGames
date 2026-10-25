// Pieces shared by the Mr. White screens.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { Title, Box, Lead, Note, Label } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"

export function Page({ title, note, footer, children }) {
  const { view } = useRoomCtx()
  return (
    <Screen status={{ label: `Round ${view.game.round}` }} footer={footer}>
      {title && <Title note={note}>{title}</Title>}
      {children}
    </Screen>
  )
}

export const isOut = view => !!view.me && !view.game.stillIn.includes(view.me)

export function EliminatedNote() {
  return (
    <Box kind="prompt">
      <Lead mb={6}>You've been eliminated.</Lead>
      <Note mb={0}>You can offer advice but can't vote on eliminations.</Note>
    </Box>
  )
}

// Your word: the one secret on the screen.
export function WordCard({ word }) {
  return (
    <Box kind="secret" center mb={0}>
      <div style={{ aspectRatio: "3/2", maxWidth: 340, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div data-testid="my-word" style={{ fontSize: FONT_SIZE.word, fontWeight: FONT_WEIGHT.black, letterSpacing: "-1px", overflowWrap: "anywhere" }}>{word}</div>
      </div>
    </Box>
  )
}

// Menu tile: your word again, any time.
export function MyWordPanel() {
  const { view } = useRoomCtx()
  return view.game?.myWord
    ? <><Label>Your word</Label><WordCard word={view.game.myWord} /></>
    : <Lead mb={0}>You're watching.</Lead>
}
