// One drawing at a time: everyone but the artist writes a fake title.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import { listNames } from "../../../app/lib/names.js"
import { Box, Label, Lead, Note, Title, WaitingNote, Name } from "../../../app/components/kit.jsx"
import { Picture, status, useDummyFill } from "./parts.jsx"

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`

export default function Guessing() {
  const { view, act, me, nameOf } = useRoomCtx()
  const g = view.game
  const [draft, setDraft] = useState("")
  const isArtist = view.me === g.artist
  const canWrite = !!me && !isArtist && !g.myAnswer
  useDummyFill(setDraft, canWrite)

  const footer = canWrite
    ? <FooterButton onClick={() => act("submitAnswer", { text: draft })} disabled={!draft.trim()}>Submit</FooterButton>
    : null
  return (
    <Screen status={status(view)} footer={footer}>
      <Title>{isArtist ? "Your drawing" : <><Name>{nameOf(g.artist)}'s</Name> drawing</>}</Title>
      <Picture id={g.image} />
      {canWrite && (
        <>
          <Note>Write a fake title, something that sounds like the real prompt.</Note>
          <TextEntry value={draft} onChange={setDraft} placeholder="Your fake title…" maxLength={120} />
        </>
      )}
      {isArtist && (
        <>
          <Lead>Watch the fake titles come in.</Lead>
          <Note>{plural(g.answered.length, "answer")} in so far.</Note>
        </>
      )}
      {g.myAnswer && (
        <>
          <WaitingNote />
          <Label>Your answer</Label>
          <Lead>{g.myAnswer}</Lead>
          {g.sameAs?.length > 0 && <Box kind="secret" testId="bonus">Same answer as {listNames(g.sameAs.map(nameOf))} · +1 bonus</Box>}
        </>
      )}
      {!me && <Note>Everyone except {nameOf(g.artist)} is writing a fake title.</Note>}
    </Screen>
  )
}
