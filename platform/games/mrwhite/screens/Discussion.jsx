// The room discusses and votes in person. Whoever is voted out reports it.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { ConfirmModal } from "../../../app/components/Modal.jsx"
import { Lead, Note, Section } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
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
      <Roster />
      {confirming && (
        <ConfirmModal theme={theme} title="Were you eliminated?"
          body="Were you eliminated with a 50% or more vote? If so, everyone will now find out whether or not you were Mr. White."
          confirmLabel="Yes, reveal me" onConfirm={() => act("eliminateMe")} onCancel={() => setConfirming(false)} />
      )}
    </Page>
  )
}

// Who's still in the running and who's already out, so the room can keep
// track while it talks.
function Roster() {
  const { view, nameOf, theme } = useRoomCtx()
  const g = view.game
  const out = [...g.eliminated, ...g.gone]
  const chip = (id, faded) => (
    <span key={id} style={{ background: theme.panel, padding: "8px 12px", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold, opacity: faded ? OPACITY.muted : 1, textDecoration: faded ? "line-through" : "none", overflowWrap: "anywhere" }}>
      {nameOf(id)}
    </span>
  )
  return (
    <div data-testid="roster" style={{ marginTop: 8 }}>
      <Section>Still in · {g.stillIn.length}</Section>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 20 }}>{g.stillIn.map(id => chip(id, false))}</div>
      {out.length > 0 && (
        <>
          <Section>Out</Section>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{out.map(id => chip(id, true))}</div>
        </>
      )}
    </div>
  )
}
