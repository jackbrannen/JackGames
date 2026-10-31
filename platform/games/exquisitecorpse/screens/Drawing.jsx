// Each round you add a layer to someone else's drawing, seeing only the
// strip below the last fold, and set your own fold for the next player.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import DrawingCanvas from "../../../app/components/DrawingCanvas.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { Note, Title, WaitingNote } from "../../../app/components/kit.jsx"
import { imageUrl } from "../../../app/lib/images.js"
import { DRAW_GRACE_MS } from "../game.js"

export default function Drawing() {
  const { view, act, me, toast } = useRoomCtx()
  const g = view.game
  const canvas = useRef(null)
  const [dirty, setDirty] = useState(false)
  const mine = g.mine
  const canDraw = !!me && !!mine && !mine.added
  const lastRound = g.round + 1 >= g.rounds
  const send = () => {
    const out = canvas.current.exportImage()
    return act("submitLayer", { image: out.image, strip: out.strip, fold: out.fold, round: g.round })
  }

  const countdown = useCountdown("draw", DRAW_GRACE_MS)
  const sent = useRef(false)
  useEffect(() => {
    if (!countdown || countdown.paused || countdown.ms > 0 || !canDraw || !canvas.current || sent.current) return
    sent.current = true
    toast("Time's up! Sending your layer…")
    send().catch(e => toast(e.message))
  }, [countdown?.ms])

  const note = !mine?.peek
    ? lastRound ? "Start something. Nobody adds to it after you." : "Start something and set your fold line. The next player only sees what's below it."
    : lastRound ? "Finish the drawing below the strip. You can draw over it, but you can't erase it." : "Add to the drawing below the strip. You can draw over it, but you can't erase it."
  const footer = canDraw
    ? <FooterButton onClick={send} disabled={!dirty && !view.isDummy}>{dirty || view.isDummy ? "Done drawing" : "Draw something first"}</FooterButton>
    : null
  return (
    <Screen status={{ label: `Round ${g.round + 1} of ${g.rounds}` }} timer={{ name: "draw", graceMs: DRAW_GRACE_MS }} footer={footer}>
      {canDraw && (
        <>
          <Note>{note}</Note>
          <DrawingCanvas
            peek={mine.peek ? { src: imageUrl(view.code, mine.peek.strip), ratio: mine.peek.ratio } : null}
            fold={!lastRound}
            onReady={api => { canvas.current = api }}
            onDirty={setDirty}
          />
          <div style={{ marginTop: 20 }}><RandomIdeas /></div>
        </>
      )}
      {me && mine?.added && <WaitingNote />}
      {!me && <Title note="Everyone is adding a layer to someone else's drawing.">Drawing time</Title>}
    </Screen>
  )
}
