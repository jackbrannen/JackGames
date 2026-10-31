// The non-targets vote for the real answer. The target stays quiet and
// watches the votes come in. Likes are separate from the vote.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import Selections from "../../../app/components/Selections.jsx"
import { Note, Title, WaitingNote } from "../../../app/components/kit.jsx"
import { status } from "./parts.jsx"

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`

export default function Voting() {
  const { view, act, me, nameOf, toast } = useRoomCtx()
  const g = view.game
  const [pending, setPending] = useState(null)
  const isTarget = view.me === g.target
  const canVote = !!me && !isTarget && !g.myVote
  const footer = canVote
    ? <FooterButton onClick={() => act("vote", { choice: pending })} disabled={!pending}>{pending ? "Lock in vote" : "Pick an answer"}</FooterButton>
    : null

  return (
    <Screen status={status(view)} footer={footer}>
      {isTarget
        ? <Title note="Everyone is deciding which answer is really yours.">Stay quiet!</Title>
        : <Title note={`“${g.question}”`}>Which answer is {nameOf(g.target)}'s?</Title>}
      {g.myVote && <WaitingNote />}
      {!me && <Note>The votes are coming in.</Note>}
      <Selections
        options={g.groups.map(gr => ({ id: gr.id, text: gr.text, isMine: gr.mine }))}
        selectedId={g.myVote ?? pending}
        onSelect={id => setPending(id)}
        onDeselect={() => setPending(null)}
        disabled={!canVote}
        mineLabel="Your answer: you can't vote for it"
        tags={isTarget ? Object.fromEntries(g.groups.filter(gr => gr.votes).map(gr => [gr.id, plural(gr.votes, "vote")])) : null}
        likes={me ? {
          counts: Object.fromEntries(g.groups.map(gr => [gr.id, gr.likes])),
          mine: new Set(g.myLikes),
          onToggle: id => act("like", { choice: id }).catch(e => toast(e.message)),
        } : null}
      />
    </Screen>
  )
}
