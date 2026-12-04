// Someone called Round Done. Agree and No are both counted by the
// platform's ready gate; whichever gets 50%+ of the players here first wins.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Box, Label } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { useMatchup, status, MatchupStrip, CardGrid, BOYS, GIRLS } from "./parts.jsx"

export default function Confirm() {
  const { view, act, theme } = useRoomCtx()
  const { g, me, nameOf } = useMatchup()
  const p = g.proposal
  const voted = !!view.gate?.readyIds.includes(me) || !!view.gate?.noIds.includes(me)
  let footer = null
  if (me && !voted) {
    footer = (
      <div style={{ flex: 1, display: "flex" }}>
        <FooterButton onClick={() => act("decline")} variant="secondary">No</FooterButton>
        <FooterButton onClick={() => act("ready")} bg={theme.accent} textColor={theme.onAccent}>Agree</FooterButton>
      </div>
    )
  } else if (me) {
    footer = <FooterText>You said {view.gate?.noIds.includes(me) ? "No" : "Agree"}. Waiting for the others.</FooterText>
  }
  return (
    <Screen status={status(view)} board={<MatchupStrip you="Agree or say no" judge="Agree or say no" />} footer={footer}>
      <Box kind="reveal">
        <Label>{nameOf(p.by)}'s call</Label>
        <div data-testid="proposal" style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, lineHeight: 1.3 }}>
          <span style={{ color: p.team === "boys" ? BOYS : GIRLS }}>{nameOf(p.winner)}</span> won the round for {p.team === "boys" ? "Boys" : "Girls"}
        </div>
      </Box>
      <div style={{ opacity: OPACITY.muted }}>
        <CardGrid cards={g.cards} />
      </div>
    </Screen>
  )
}
