// The pool ran dry: everyone on a team writes 3 more, then play picks up
// where it left off.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { IdleFooter } from "../../../app/components/Screen.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, WaitingNote } from "../../../app/components/kit.jsx"
import { MORE_WORDS } from "../game.js"
import { Page } from "./parts.jsx"
import { useWords, WordInputs, SubmitWords } from "./WordsForm.jsx"

export default function Replenish() {
  const { view } = useRoomCtx()
  const g = view.game
  const form = useWords(MORE_WORDS)
  const team = g.teams[view.me]
  if (!team || g.more[view.me]) {
    return (
      <Page footer={<IdleFooter />}>
        <Title note="Once everyone's in, play picks up right where it left off.">The word pool ran out</Title>
        {team && <WaitingNote />}
      </Page>
    )
  }
  return (
    <Page footer={<SubmitWords form={form} action="submitMore" />}>
      <Title note="Once everyone's in, play picks up right where it left off.">The word pool ran out. Write {MORE_WORDS} more.</Title>
      <WordInputs form={form} />
    </Page>
  )
}
