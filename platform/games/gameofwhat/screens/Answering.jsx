// Everyone but the question's author answers.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { listNames } from "../../../app/lib/names.js"
import { ANSWER_GRACE_MS } from "../game.js"
import { Box, Label, Lead, WaitingNote } from "../../../app/components/kit.jsx"
import { status, Question, Muted, useDummyFill } from "./parts.jsx"

export default function Answering() {
  const { view, act, me, nameOf, toast } = useRoomCtx()
  const g = view.game
  const [draft, setDraft] = useState("")
  const isAuthor = view.me === g.question.author
  useDummyFill(v => { if (!isAuthor) setDraft(v) })

  // When my countdown runs out, what I've typed still gets in.
  const countdown = useCountdown("answer", ANSWER_GRACE_MS)
  const sent = useRef(false)
  useEffect(() => {
    if (!countdown || countdown.paused || countdown.ms > 0 || isAuthor || g.myAnswer || !me || !draft.trim() || sent.current) return
    sent.current = true
    act("submitAnswer", { text: draft }).catch(e => toast(e.message))
  }, [countdown?.ms])

  const footer = me && !isAuthor && !g.myAnswer
    ? <FooterButton onClick={() => act("submitAnswer", { text: draft })} disabled={!draft.trim()}>Submit answer</FooterButton>
    : null

  return (
    <Screen status={status(view)} timer={{ name: "answer", graceMs: ANSWER_GRACE_MS }} footer={footer}>
      <Question />
      {isAuthor && <Muted>This is your question. Sit back while the others answer.</Muted>}
      {!isAuthor && g.myAnswer && (
        <>
          <WaitingNote />
          <Label>Your answer</Label>
          <Lead>{g.myAnswer.skipped ? "(skipped)" : g.myAnswer.text}</Lead>
          {g.sameAs?.length > 0 && (
            <Box kind="secret" testId="bonus">Same answer as {listNames(g.sameAs.map(nameOf))} · +1 bonus</Box>
          )}
        </>
      )}
      {me && !isAuthor && !g.myAnswer && (
        <>
          <TextEntry value={draft} onChange={setDraft} placeholder="Your answer…" maxLength={300} multiline />
          <div style={{ marginTop: 8 }}><RandomIdeas /></div>
        </>
      )}
    </Screen>
  )
}
