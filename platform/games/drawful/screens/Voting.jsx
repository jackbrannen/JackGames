// Everyone but the artist votes for the title they think is real. Likes
// are separate from the vote.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import Selections from "../../../app/components/Selections.jsx"
import { Note, Title, WaitingNote, Name } from "../../../app/components/kit.jsx"
import { Picture, status } from "./parts.jsx"

export default function Voting() {
  const { view, act, me, nameOf, toast } = useRoomCtx()
  const g = view.game
  const [pending, setPending] = useState(null)
  const isArtist = view.me === g.artist
  const canVote = !!me && !isArtist && !g.myVote
  const footer = canVote
    ? <FooterButton onClick={() => act("vote", { choice: pending })} disabled={!pending}>{pending ? "Lock in vote" : "Pick a title"}</FooterButton>
    : null

  return (
    <Screen status={status(view)} footer={footer}>
      <Title note={isArtist ? "Watch everyone vote." : "Pick what you think is the real title."}>
        {isArtist ? "Your drawing" : <><Name>{nameOf(g.artist)}'s</Name> drawing</>}
      </Title>
      <Picture id={g.image} />
      {g.myVote && <WaitingNote />}
      {!me && <Note>The votes are coming in.</Note>}
      <Selections
        options={g.groups.map(gr => ({ id: gr.id, text: gr.text, isMine: gr.mine }))}
        selectedId={g.myVote ?? pending}
        onSelect={id => setPending(id)}
        onDeselect={() => setPending(null)}
        disabled={!canVote}
        mineLabel="Your answer: you can't vote for it"
        likes={me ? {
          counts: Object.fromEntries(g.groups.map(gr => [gr.id, gr.likes])),
          mine: new Set(g.myLikes),
          onToggle: id => act("like", { choice: id }).catch(e => toast(e.message)),
        } : null}
      />
    </Screen>
  )
}
