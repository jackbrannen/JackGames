// Mr. White was caught: one guess at the real word (decision 17.8), then
// everyone else decides whether it counts.
import { useState } from "react"
import { IdleFooter } from "../../../app/components/Screen.jsx"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import useDummyFill from "../../../app/room/useDummyFill.js"
import { Box, Big, Label, Lead, Note, Name } from "../../../app/components/kit.jsx"
import { Page } from "./parts.jsx"

export function Guess() {
  const { view, act, nameOf } = useRoomCtx()
  const g = view.game
  const [text, setText] = useState("")
  const mine = view.me === g.mrWhite
  useDummyFill(mine ? "guess" : null, setText)
  const footer = mine
    ? <FooterButton onClick={() => act("guessWord", { text })} disabled={!text.trim()}>Submit guess</FooterButton>
    : view.me ? <FooterText>Waiting for {nameOf(g.mrWhite)} to guess…</FooterText> : null
  return (
    <Page title={mine ? "You were Mr. White!" : <><Name>{nameOf(g.mrWhite)}</Name> was Mr. White!</>} footer={footer}>
      {mine ? (
        <>
          <Lead>Your word was {g.myWord}. Everyone else had a different word.</Lead>
          <Note mb={20}>You get one guess at their word. Get it right and you win.</Note>
          <TextEntry value={text} onChange={setText} placeholder="Their word…" maxLength={60} />
        </>
      ) : (
        <Box kind="prompt">
          <Lead mb={0}>They get one guess at the real word. Get it right and they steal the win.</Lead>
        </Box>
      )}
    </Page>
  )
}

export function Judge() {
  const { view, act, nameOf } = useRoomCtx()
  const g = view.game
  const voted = !!view.gate?.readyIds.includes(view.me) || !!view.gate?.noIds.includes(view.me)
  let footer = null
  if (view.me === g.mrWhite) footer = <FooterText>The others are deciding…</FooterText>
  else if (view.me && !voted) {
    footer = (
      <div style={{ flex: 1, display: "flex" }}>
        <FooterButton onClick={() => act("decline")} variant="secondary">No</FooterButton>
        <FooterButton onClick={() => act("ready")}>It counts</FooterButton>
      </div>
    )
  } else if (view.me) footer = <IdleFooter />
  return (
    <Page title="Does the guess count?" footer={footer}>
      <Box kind="reveal">
        <Label>{nameOf(g.mrWhite)} guessed</Label>
        <Big testId="guess" mb={20}>{g.guess}</Big>
        <Label>The real word</Label>
        <Big>{g.correct}</Big>
      </Box>
    </Page>
  )
}
