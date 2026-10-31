// The target answers truthfully; everyone else fakes the target's answer.
// Once the target has answered, they watch the fakes come in.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { listNames } from "../../../app/lib/names.js"
import { Box, Label, Lead, Note, PickList, Section, WaitingNote } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { ANSWER_GRACE_MS } from "../game.js"
import { status, Question, useDummyFill, useSendOnTimeUp } from "./parts.jsx"

export default function Answering() {
  const { view, act, me, nameOf, theme, toast } = useRoomCtx()
  const g = view.game
  const [draft, setDraft] = useState("")
  const isTarget = view.me === g.target
  const canWrite = !!me && !g.myAnswer
  useDummyFill(setDraft, canWrite)
  const send = () => act("submitAnswer", { text: draft })
  // The target is never timed.
  useSendOnTimeUp(useCountdown("answer", ANSWER_GRACE_MS), draft, () => send().catch(e => toast(e.message)), canWrite && !isTarget)

  const footer = canWrite
    ? <FooterButton onClick={send} disabled={!draft.trim()}>Submit answer</FooterButton>
    : null
  const targetName = nameOf(g.target)

  return (
    <Screen status={status(view)} timer={{ name: "answer", graceMs: ANSWER_GRACE_MS }} footer={footer}>
      <Question />
      {canWrite && (
        <>
          <Note>{isTarget
            ? "You must answer truthfully. Everyone else will try to fool the group by writing something that sounds like you."
            : `Write something that sounds like ${targetName} wrote it.`}</Note>
          <TextEntry value={draft} onChange={setDraft} placeholder={isTarget ? "Your answer…" : `Fake ${targetName}'s answer…`} maxLength={300} multiline />
          <div style={{ marginTop: 8 }}><RandomIdeas /></div>
        </>
      )}
      {isTarget && g.myAnswer && (
        <>
          <Lead>Watch the answers come in. Stay quiet for now!</Lead>
          {g.incoming.length > 0 && (
            <>
              <Section>Answers so far ({g.incoming.length})</Section>
              <PickList>
                {g.incoming.map((text, i) => (
                  <div key={i} data-testid="incoming" style={{ background: theme.panel, padding: "12px 16px", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.semibold, overflowWrap: "anywhere" }}>{text}</div>
                ))}
              </PickList>
            </>
          )}
        </>
      )}
      {!isTarget && g.myAnswer && (
        <>
          <WaitingNote />
          <Label>Your answer</Label>
          <Lead>{g.myAnswer.skipped ? "(skipped)" : g.myAnswer.text}</Lead>
          {g.sameAs?.length > 0 && <Box kind="secret" testId="bonus">Same answer as {listNames(g.sameAs.map(nameOf))} · +1 bonus</Box>}
          <Note>Answers stay hidden until everyone is done.</Note>
        </>
      )}
      {!me && <Note>{targetName} answers truthfully while everyone else fakes it.</Note>}
    </Screen>
  )
}
