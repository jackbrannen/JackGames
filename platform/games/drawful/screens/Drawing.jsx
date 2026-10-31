// Everyone draws their own secret prompt at once. When the timer runs out,
// whatever is on the canvas is sent.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import DrawingCanvas from "../../../app/components/DrawingCanvas.jsx"
import { Box, BoxText, Label, Note, Title, WaitingNote } from "../../../app/components/kit.jsx"
import { DRAW_GRACE_MS } from "../game.js"
import { status } from "./parts.jsx"

export default function Drawing() {
  const { view, act, me, toast } = useRoomCtx()
  const g = view.game
  const canvas = useRef(null)
  const [dirty, setDirty] = useState(false)
  const canDraw = !!me && !g.myDrawing
  const send = () => act("submitDrawing", { image: canvas.current.exportImage().image })

  // Time's up: send what's there, drawn or not.
  const countdown = useCountdown("draw", DRAW_GRACE_MS)
  const sent = useRef(false)
  useEffect(() => {
    if (!countdown || countdown.paused || countdown.ms > 0 || !canDraw || !canvas.current || sent.current) return
    sent.current = true
    toast("Time's up! Sending your drawing…")
    send().catch(e => toast(e.message))
  }, [countdown?.ms])

  const footer = canDraw
    ? <FooterButton onClick={send} disabled={!dirty && !view.isDummy}>{dirty || view.isDummy ? "Done drawing" : "Draw something first"}</FooterButton>
    : null
  return (
    <Screen status={status(view)} timer={{ name: "draw", graceMs: DRAW_GRACE_MS }} footer={footer}>
      {canDraw && (
        <>
          <Label>Your prompt</Label>
          <Box kind="secret" mb={8}><BoxText testId="prompt">{g.myPrompt}</BoxText></Box>
          <Note>Draw this. No letters or numbers!</Note>
          <DrawingCanvas onReady={api => { canvas.current = api }} onDirty={setDirty} />
        </>
      )}
      {me && g.myDrawing && <WaitingNote />}
      {!me && <Title note="Everyone is drawing their own secret prompt.">Drawing time</Title>}
    </Screen>
  )
}
