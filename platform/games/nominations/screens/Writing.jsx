// Everyone writes a superlative.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { Title, WaitingNote } from "../../../app/components/kit.jsx"
import { Page } from "./parts.jsx"

export default function Writing() {
  const { view, act, me } = useRoomCtx()
  const g = view.game
  const [draft, setDraft] = useState("")
  // Dummy Game: prefill with a random idea (never submitted).
  const filled = useRef(false)
  useEffect(() => {
    if (!view.isDummy || !me || filled.current) return
    filled.current = true
    act("idea").then(({ idea }) => setDraft(`Most likely to ${idea}`)).catch(() => {})
  }, [view.isDummy, me])

  if (me && g.mySuperlative) {
    return (
      <Page label="Write a superlative" footer={null}>
        <Title>Superlative in</Title>
        <WaitingNote />
      </Page>
    )
  }
  const footer = me
    ? <FooterButton onClick={() => act("submitSuperlative", { text: draft })} disabled={!draft.trim()}>Submit superlative</FooterButton>
    : null
  return (
    <Page label="Write a superlative" footer={footer}>
      <Title note={<>Something like "Most likely to…" or "Best…". <b>Don't pick one with an obvious answer</b> for this group; the fun is in the surprise.</>}>
        Write your superlative
      </Title>
      {me && (
        <>
          <TextEntry value={draft} onChange={setDraft} placeholder="Most likely to…" maxLength={140} />
          <div style={{ marginTop: 8 }}><RandomIdeas /></div>
        </>
      )}
    </Page>
  )
}
