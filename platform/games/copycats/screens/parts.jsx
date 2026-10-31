// Pieces shared by the Copycats screens.
import { useEffect, useRef } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Box, BoxText, Label } from "../../../app/components/kit.jsx"

export function status(view) {
  const g = view.game
  if (g.phase === "writing") return { label: "Write your questions" }
  return { label: `Round ${g.ri + 1} of ${g.total}${g.phase === "results" ? " · Results" : ""}` }
}

// "Bo asked you" / "Bo asked Cy", over the question.
export function Question() {
  const { view, nameOf } = useRoomCtx()
  const g = view.game
  const to = g.target === view.me ? "you" : nameOf(g.target)
  return (
    <>
      <Label>{nameOf(g.asker)} asked {to}</Label>
      <Box kind="prompt" mb={20}><BoxText testId="question">{g.question}</BoxText></Box>
    </>
  )
}

// Dummy Game: prefill a text box with a random idea once (never submitted).
export function useDummyFill(setDraft, when = true) {
  const { view, act } = useRoomCtx()
  const done = useRef(false)
  useEffect(() => {
    if (!view.isDummy || !view.me || !when || done.current) return
    done.current = true
    act("idea").then(({ idea }) => setDraft(idea)).catch(() => {})
  }, [view.isDummy, view.me, when])
}

// When the writing timer runs out, what you've typed still gets in.
export function useSendOnTimeUp(countdown, draft, send, when) {
  const sent = useRef(false)
  useEffect(() => {
    if (!countdown || countdown.paused || countdown.ms > 0 || !when || !draft.trim() || sent.current) return
    sent.current = true
    send()
  }, [countdown?.ms])
}
