// Everyone writes one personal question for the next player round the ring.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { Note, Title, WaitingNote } from "../../../app/components/kit.jsx"
import { ANSWER_GRACE_MS } from "../game.js"
import { status, useDummyFill, useSendOnTimeUp } from "./parts.jsx"

export default function Writing() {
  const { view, act, me, nameOf, toast } = useRoomCtx()
  const g = view.game
  const [draft, setDraft] = useState("")
  const canWrite = !!me && !!g.myTarget && !g.myQuestion
  useDummyFill(setDraft, canWrite)
  const send = () => act("submitQuestion", { text: draft })
  useSendOnTimeUp(useCountdown("write", ANSWER_GRACE_MS), draft, () => send().catch(e => toast(e.message)), canWrite)

  const footer = canWrite
    ? <FooterButton onClick={send} disabled={!draft.trim()}>Submit question</FooterButton>
    : null
  return (
    <Screen status={status(view)} timer={{ name: "write", graceMs: ANSWER_GRACE_MS }} footer={footer}>
      {canWrite && (
        <>
          <Title note="Write a personal question for them, something with a specific answer. Everyone else will try to fake their response.">
            You're asking {nameOf(g.myTarget)}.
          </Title>
          <TextEntry value={draft} onChange={setDraft} placeholder={`Your question for ${nameOf(g.myTarget)}…`} maxLength={200} multiline />
          <div style={{ marginTop: 8 }}><RandomIdeas /></div>
        </>
      )}
      {me && g.myQuestion && <WaitingNote />}
      {me && !g.myTarget && !g.myQuestion && <Note>You've nobody to ask this game. Waiting for the others.</Note>}
      {!me && <Title note="Everyone is writing a question for someone else.">Write your questions</Title>}
    </Screen>
  )
}
