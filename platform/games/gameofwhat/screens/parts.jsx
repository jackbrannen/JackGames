// Pieces shared by the Game of What screens.
import { useEffect, useRef } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Box, BoxText, Label, Note } from "../../../app/components/kit.jsx"

export function status(view) {
  const g = view.game
  if (g.phase === "writing") return { label: "Write a question" }
  return { label: `Question ${g.qi + 1} of ${g.total}` }
}

export function Question() {
  const { view, nameOf } = useRoomCtx()
  const q = view.game.question
  return (
    <>
      <Label>{nameOf(q.author)}'s question</Label>
      <Box kind="prompt" mb={24}><BoxText testId="question">{q.text}</BoxText></Box>
    </>
  )
}

export const Muted = Note

// Dummy Game: prefill a text box with a random idea once (never submitted).
const TEMPLATES = [
  w => `What would you do with ${w}?`,
  w => `What's the best thing about ${w}?`,
  w => `How would you explain ${w} to a five-year-old?`,
  w => `What's the worst way to handle ${w}?`,
  w => `What would ${w} say if it could talk?`,
]
export function useDummyFill(setDraft, asQuestion = false) {
  const { view, act } = useRoomCtx()
  const done = useRef(false)
  useEffect(() => {
    if (!view.isDummy || !view.me || done.current) return
    done.current = true
    act("idea").then(({ idea }) => {
      setDraft(asQuestion ? TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)](idea) : idea)
    }).catch(() => {})
  }, [view.isDummy, view.me])
}
