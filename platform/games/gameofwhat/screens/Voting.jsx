// The author and everyone who answered vote for a favourite, or None of
// the above. Likes are separate from the vote.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import Selections from "../../../app/components/Selections.jsx"
import { PickRow, WaitingNote } from "../../../app/components/kit.jsx"
import { status, Question, Muted } from "./parts.jsx"

export default function Voting() {
  const { view, act, me, toast } = useRoomCtx()
  const g = view.game
  const [pending, setPending] = useState(null)
  const canVote = !!me && view.waiting.some(w => w.id === view.me) && !g.myVote
  const selected = g.myVote ?? pending
  const nota = selected === "nota"

  const footer = canVote
    ? <FooterButton onClick={() => act("vote", { choice: pending })} disabled={!pending}>{pending ? "Lock in vote" : "Pick your favorite"}</FooterButton>
    : null

  return (
    <Screen status={status(view)} footer={footer}>
      <Question />
      {g.myVote ? <WaitingNote /> : <Muted>{canVote ? "Vote for your favorite." : "The votes are coming in."}</Muted>}
      <Selections
        options={g.groups.map(gr => ({ id: gr.id, text: gr.text, isMine: gr.mine }))}
        selectedId={selected === "nota" ? null : selected}
        onSelect={id => setPending(id)}
        onDeselect={() => setPending(null)}
        disabled={!canVote}
        likes={me ? {
          counts: Object.fromEntries(g.groups.map(gr => [gr.id, gr.likes])),
          mine: new Set(g.myLikes),
          onToggle: id => act("like", { choice: id }).catch(e => toast(e.message)),
        } : null}
      />
      {/* Lines up with the answers above, which have a like button after them */}
      <div style={{ marginTop: 6, marginRight: me ? 36 : 0 }}>
        <PickRow selected={nota} onClick={() => setPending(nota ? null : "nota")} disabled={!canVote} testId="nota">None of the above</PickRow>
      </div>
    </Screen>
  )
}
