// Three seconds before each attempt: who's giving clues, who's guessing.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Label, Big, Box, Note } from "../../../app/components/kit.jsx"
import { listNames } from "../../../app/lib/names.js"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { Page, useRoles } from "./parts.jsx"

export default function Intro() {
  const { view, nameOf } = useRoomCtx()
  const { aliens, earthlingNames } = useRoles()
  const c = useCountdown("intro")
  const g = view.game
  return (
    <Page footer={<FooterText>Get ready…</FooterText>}>
      <Title testId="attempt-title" note={`${g.attempt === 1 ? "1 blank" : g.attempt === 2 ? "2 blanks" : "4 blanks"} · ${4 - g.attempt} ${g.attempt === 3 ? "point" : "points"} each`}>Attempt {g.attempt} of 3</Title>
      <Box kind="prompt">
        <Label>Earthlings giving clues</Label>
        <Big mb={14}>{earthlingNames}</Big>
        <Label>Aliens guessing</Label>
        <Note mb={0}>{listNames(aliens.map(nameOf))}</Note>
      </Box>
      <div data-testid="countdown" style={{ fontSize: FONT_SIZE.huge, fontWeight: FONT_WEIGHT.black, textAlign: "center" }}>{c ? Math.max(1, Math.ceil(c.ms / 1000)) : ""}</div>
    </Page>
  )
}
