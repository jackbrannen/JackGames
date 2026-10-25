// The 3-second countdown before the cards show. The server owns the timer;
// this only displays it, corrected for the phone's clock.
import { useEffect, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Box, Label } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { status, MatchupStrip } from "./parts.jsx"

export default function Countdown() {
  const { view, serverNow } = useRoomCtx()
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick(n => n + 1), 200)
    return () => clearInterval(id)
  }, [])
  const t = view.timers.countdown
  const ms = t ? (t.endsAt != null ? t.endsAt - serverNow() : t.remainingMs) : 0
  return (
    <Screen status={status(view)} board={<MatchupStrip you="Get ready to shout" judge="Get ready to judge" />} pausable footer={<FooterText>Get ready…</FooterText>}>
      <Box kind="prompt" center>
        <Label mb={12}>{view.game.redeal ? "New letters…" : "Get ready…"}</Label>
        <div data-testid="countdown" style={{ fontSize: FONT_SIZE.huge, fontWeight: FONT_WEIGHT.black }}>{Math.max(1, Math.ceil(ms / 1000))}</div>
      </Box>
    </Screen>
  )
}
