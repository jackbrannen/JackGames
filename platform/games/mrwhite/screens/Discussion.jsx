// The room discusses and votes in person. Whoever is voted out reports it.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { ConfirmModal } from "../../../app/components/Modal.jsx"
import { Lead, Note } from "../../../app/components/kit.jsx"
import { Page, EliminatedNote, isOut } from "./parts.jsx"

export default function Discussion() {
  const { view, act, theme } = useRoomCtx()
  const [confirming, setConfirming] = useState(false)
  const footer = view.me && !isOut(view)
    ? <FooterButton onClick={async () => setConfirming(true)} variant="secondary">I've been eliminated</FooterButton>
    : null
  return (
    <Page title="Discussion" footer={footer}>
      {isOut(view) ? <EliminatedNote /> : (
        <>
          <Lead>Players discuss who to accuse of being Mr. White.</Lead>
          <Note>When a player is officially accused, everyone raises their hand to vote to eliminate them. A vote of 50% or more eliminates them.</Note>
          <Note>When you're eliminated, tap the button below.</Note>
        </>
      )}
      {confirming && (
        <ConfirmModal theme={theme} title="Were you eliminated?"
          body="Were you eliminated with a 50% or more vote? If so, everyone will now find out whether or not you were Mr. White."
          confirmLabel="Yes, reveal me" onConfirm={() => act("eliminateMe")} onCancel={() => setConfirming(false)} />
      )}
    </Page>
  )
}
