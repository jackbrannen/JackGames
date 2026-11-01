// Solving one board together. Everyone but its author moves the cards on
// the same live board and taps Ready when they like it; any change
// un-readies everyone, and it's scored once every solver is ready. After a
// first try that isn't perfect, the right cards lock and there's one more
// try. Each try is marked a card at a time on every phone at once; then the
// answer, and the next board once half the room is ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Lead, Note } from "../../../app/components/kit.jsx"
import { useReveal } from "../../../app/components/Reveal.jsx"
import Clover from "../Clover.jsx"
import { Page } from "./parts.jsx"

export default function Solving() {
  const { view, act, toast, nameOf } = useRoomCtx()
  const g = view.game
  const b = g.board
  const mine = view.me === b.owner
  const solver = !!view.me && !mine
  const placed = b.slots.filter(Boolean).length
  const last = g.bi + 1 >= g.order.length
  const reveal = useReveal(4, { step: 900 })
  const marks = (b.correct ?? []).map((c, i) => (reveal.isShown(i) ? (c ? "right" : "wrong") : null))
  const hold = reveal.done || b.points == null ? 0 : b.points - (b.attempt === 2 ? b.locked.filter(Boolean).length : 0)
  const checking = <Title note="One card at a time.">Checking…</Title>

  if (g.phase === "complete") {
    const ready = view.gate?.readyIds.includes(view.me)
    const footer = !view.me ? null : ready
      ? <IdleFooter />
      : <FooterButton onClick={() => act("ready")} disabled={!reveal.done}>{last ? "See the final score" : "Next board"}</FooterButton>
    const emoji = b.points === 5 ? "🎉" : b.points >= 3 ? "✨" : "💪"
    return (
      <Page footer={footer} hold={hold}>
        {reveal.done
          ? <Title testId="points" note={b.points === 5 ? "Perfect round! +1 bonus" : `${nameOf(b.owner)}'s board, solved`}>{emoji} {b.points} {b.points === 1 ? "point" : "points"}</Title>
          : checking}
        <Note>The right answer:</Note>
        <Clover id="answer" slots={b.key} pool={[]} clues={b.clues} showPool={false} marks={marks} />
      </Page>
    )
  }

  if (g.phase === "scored") {
    const n = b.correct.filter(Boolean).length
    const footer = solver ? <FooterButton onClick={() => act("secondAttempt")} disabled={!reveal.done}>Try again</FooterButton> : null
    return (
      <Page footer={footer} hold={hold}>
        {reveal.done ? <Title testId="points" note="The right ones lock in. One more try for the rest.">{n} of 4 right</Title> : checking}
        <Clover id="scored" slots={b.slots} pool={[]} clues={b.clues} showPool={false} marks={marks} />
      </Page>
    )
  }

  const ready = b.ready.includes(view.me)
  let footer = null
  if (solver) {
    footer = placed < 4
      ? <FooterText>Place all {4 - placed} remaining</FooterText>
      : ready
        ? <FooterButton variant="secondary" onClick={() => act("setReady", { ready: false })}>Not ready</FooterButton>
        : <FooterButton onClick={() => act("setReady", { ready: true })}>{b.attempt === 2 ? "Ready (second try)" : "Ready"}</FooterButton>
  }
  return (
    <Page footer={footer}>
      {mine
        ? <Lead>Your board. Watch the others solve it.</Lead>
        : <Lead>{b.attempt === 2 ? "Second try. " : ""}Everyone moves the cards on this board together. Tap Ready when you like it; any change un-readies everyone.</Lead>}
      <Clover id="solve" shared slots={b.slots} pool={b.pool} clues={b.clues} editable={solver} locked={b.locked}
        marks={b.locked.map(l => (l ? "right" : null))}
        onMove={(card, to, from) => act("moveCard", { card, to, from })}
        onRotate={card => act("rotateCard", { card }).catch(e => toast(e.message))} />
    </Page>
  )
}
