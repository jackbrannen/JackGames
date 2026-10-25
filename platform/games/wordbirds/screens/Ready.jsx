// Both players tap Ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Box, Label } from "../../../app/components/kit.jsx"
import { useMatchup, status, MatchupStrip, Versus } from "./parts.jsx"

export default function Ready() {
  const { view, act, theme } = useRoomCtx()
  const { g, competing, opponent, me, nameOf, boy, girl } = useMatchup()
  const iAmReady = g.ready.includes(me)
  const footer = competing
    ? iAmReady
      ? <FooterText>Waiting on {nameOf(opponent)}…</FooterText>
      : <FooterButton onClick={() => act("raceReady")} bg="#FFFFFF" textColor={theme.ink}>I'm ready</FooterButton>
    : <FooterText>Waiting on both {nameOf(boy)} and {nameOf(girl)}…</FooterText>
  return (
    <Screen status={status(view)} board={<MatchupStrip you="Tap I'm ready" judge="You're judging this round" />} footer={footer}>
      <Box kind="prompt" center>
        <Label mb={12}>Up next</Label>
        <Versus big />
      </Box>
    </Screen>
  )
}
