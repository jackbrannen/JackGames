// The shared pause, then "{name} was NOT Mr. White." Next round at 50%+.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Box, Big, Lead } from "../../../app/components/kit.jsx"
import { Page, isOut } from "./parts.jsx"

export function Revealing() {
  return (
    <Screen footer={<FooterText>The verdict is coming.</FooterText>}>
      <div style={{ minHeight: "60dvh", display: "flex", alignItems: "center" }}>
        <Big>Revealing…</Big>
      </div>
    </Screen>
  )
}

export function Reveal() {
  const { view, act, nameOf } = useRoomCtx()
  const ready = view.gate?.readyIds.includes(view.me)
  let footer = null
  if (view.me) {
    footer = isOut(view)
      ? <FooterText>Waiting for the group…</FooterText>
      : ready
        ? <FooterText>You're in. Waiting for the others.</FooterText>
        : <FooterButton onClick={() => act("ready")}>Next round</FooterButton>
  }
  return (
    <Page title="The verdict is in" footer={footer}>
      <Box kind="reveal">
        <Big mb={6}>{nameOf(view.game.lastOut)}</Big>
        <Lead mb={0}><span data-testid="verdict">was NOT Mr. White.</span></Lead>
      </Box>
    </Page>
  )
}
