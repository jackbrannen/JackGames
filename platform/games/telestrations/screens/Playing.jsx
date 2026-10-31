// Each round you add one step to someone else's chain: a sentence to start
// it, a drawing of the last sentence, or a sentence saying what the last
// drawing shows.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import DrawingCanvas from "../../../app/components/DrawingCanvas.jsx"
import { Label, Title, WaitingNote } from "../../../app/components/kit.jsx"
import { STEP_GRACE_MS } from "../game.js"
import { Bubble, Picture, useDummyFill } from "./parts.jsx"

export default function Playing() {
  const { view, act, me, toast } = useRoomCtx()
  const g = view.game
  const mine = g.mine
  const canAdd = !!me && !!mine && !mine.added
  const drawing = mine?.type === "drawing"
  const [draft, setDraft] = useState("")
  const [dirty, setDirty] = useState(false)
  const canvas = useRef(null)
  useDummyFill(setDraft, canAdd && !drawing)

  const send = () => (drawing
    ? act("submitDrawing", { image: canvas.current.exportImage().image, round: g.round })
    : act("submitText", { text: draft, round: g.round }))

  // Time's up: send what's there. An empty sentence can't be sent, so that
  // step is skipped and the next player does it.
  const countdown = useCountdown("step", STEP_GRACE_MS)
  const sent = useRef(false)
  useEffect(() => {
    if (!countdown || countdown.paused || countdown.ms > 0 || !canAdd || sent.current) return
    if (drawing ? !canvas.current : !draft.trim()) return
    sent.current = true
    send().catch(e => toast(e.message))
  }, [countdown?.ms])

  const footer = !canAdd ? null : drawing
    ? <FooterButton onClick={send} disabled={!dirty && !view.isDummy}>{dirty || view.isDummy ? "Done drawing" : "Draw something first"}</FooterButton>
    : <FooterButton onClick={send} disabled={!draft.trim()}>Lock it in</FooterButton>

  let body = null
  if (canAdd && drawing) {
    body = (
      <>
        <Label>Draw this</Label>
        <Bubble testId="sentence">{mine.prev.text}</Bubble>
        <DrawingCanvas onReady={api => { canvas.current = api }} onDirty={setDirty} />
      </>
    )
  } else if (canAdd && mine.prev) {
    body = (
      <>
        <Title note="Write a sentence saying what this drawing shows.">What is this?</Title>
        <Picture id={mine.prev.image} />
        <TextEntry value={draft} onChange={setDraft} placeholder="This is…" maxLength={150} />
      </>
    )
  } else if (canAdd) {
    body = (
      <>
        <Title note="The next person will draw this. Keep it simple, or not.">Write a sentence</Title>
        <TextEntry value={draft} onChange={setDraft} placeholder="Your sentence…" maxLength={150} multiline />
        <div style={{ marginTop: 8 }}><RandomIdeas /></div>
      </>
    )
  }
  return (
    <Screen status={{ label: `Round ${g.round + 1} of ${g.rounds}` }} timer={{ name: "step", graceMs: STEP_GRACE_MS }} footer={footer}>
      {body}
      {me && mine?.added && <WaitingNote />}
      {!me && <Title note="Everyone is adding a step to someone else's chain.">Telestrations in progress</Title>}
    </Screen>
  )
}
