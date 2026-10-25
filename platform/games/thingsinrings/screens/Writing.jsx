// Everyone on a team writes 5 words or phrases; the Knower waits. The board
// already shows the Knower's starter words, and its hints.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Note, WaitingNote, Label } from "../../../app/components/kit.jsx"
import { WORDS_EACH } from "../game.js"
import { Page, Board, RingList, TEAM_LABEL, WordChip } from "./parts.jsx"
import { useWords, WordInputs, SubmitWords } from "./WordsForm.jsx"

export default function Writing() {
  const { view } = useRoomCtx()
  const g = view.game
  const form = useWords(WORDS_EACH)
  const isKnower = view.me === g.knower
  const team = g.teams[view.me]

  if (isKnower) {
    return (
      <Page footer={<FooterText>Waiting for both teams</FooterText>}>
        <Title note="Both teams are writing their words. Here are your rules.">You're the Knower</Title>
        <RingList texts={g.rules} />
        <Board cards={g.cards} texts={g.rules} textLabel="Rules" full />
      </Page>
    )
  }
  if (!team || g.submitted[view.me]) {
    return (
      <Page footer={<FooterText>{team ? "Waiting for the others." : "You're watching"}</FooterText>}>
        {team ? <WaitingNote /> : <Title>Both teams are writing words</Title>}
        {g.mine?.length > 0 && (
          <>
            <Label>Your words</Label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 20 }}>{g.mine.map(w => <WordChip key={w}>{w}</WordChip>)}</div>
          </>
        )}
        <Board cards={g.cards} texts={g.hints} full />
      </Page>
    )
  }
  return (
    <Page footer={<SubmitWords form={form} action="submitWords" />}>
      <Title note={`They go into one pool that's dealt to both teams. You're on ${TEAM_LABEL[team]}.`}>Write {WORDS_EACH} words or phrases</Title>
      <WordInputs form={form} />
      <Note>The board so far. Tap a zone to see its hints.</Note>
      <Board cards={g.cards} texts={g.hints} full />
    </Page>
  )
}
