// Everyone writes one question.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { Title, WaitingNote } from "../../../app/components/kit.jsx"
import { status, useDummyFill } from "./parts.jsx"

export default function Writing() {
  const { view, act, me } = useRoomCtx()
  const g = view.game
  const [draft, setDraft] = useState("")
  useDummyFill(setDraft, true)
  const footer = me && !g.myQuestion
    ? <FooterButton onClick={() => act("submitQuestion", { text: draft })} disabled={!draft.trim()}>Submit question</FooterButton>
    : null
  return (
    <Screen status={status(view)} footer={footer}>
      <Title note="Each question gets its own round, and everyone else answers it.">Write a question</Title>
      {me && !g.myQuestion && (
        <>
          <TextEntry value={draft} onChange={setDraft} placeholder="Write a question for everyone…" maxLength={200} />
          <div style={{ marginTop: 8 }}><RandomIdeas /></div>
        </>
      )}
      {me && g.myQuestion && <WaitingNote />}
    </Screen>
  )
}
