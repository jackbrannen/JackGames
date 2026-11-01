// Between rounds: how the last word went, who's up, the scores. Either
// Earthling taps Ready.
import { Fragment } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Lead, Label, Big, Box, Note, Name } from "../../../app/components/kit.jsx"
import { listNames } from "../../../app/lib/names.js"
import { Page, Scores, useRoles } from "./parts.jsx"

export default function Ready() {
  const { view, act, nameOf } = useRoomCtx()
  const g = view.game
  const { aliens, isEarthling, earthlingNames } = useRoles()
  const last = g.last
  const partner = g.earthlings.find(id => id !== view.me)

  const footer = isEarthling
    ? <FooterButton onClick={() => act("begin")}>Ready</FooterButton>
    : <FooterText>Waiting for the Earthlings</FooterText>

  return (
    <Page footer={footer}>
      {last && (
        <Title testId="last-result" note={`Last word: ${last.word}`}>
          {last.alien ? <>{[...last.earthlings, last.alien].map((id, i, all) => <Fragment key={id}>{i === 0 ? "" : i === all.length - 1 ? " and " : ", "}<Name>{nameOf(id)}</Name></Fragment>)} got it!</> : "No one got it!"}
        </Title>
      )}
      {isEarthling
        ? <Lead>{partner ? <>You and <Name>{nameOf(partner)}</Name> are the Earthlings this round.</> : "You're the Earthling this round."} Tap Ready when you're set.</Lead>
        : <Lead>You're an Alien this round. Guess the word out loud.</Lead>}
      <Box kind="prompt">
        <Label>Earthlings</Label>
        <Big testId="earthlings" mb={14}>{earthlingNames}</Big>
        <Label>Aliens</Label>
        <Note mb={0}>{listNames(aliens.map(nameOf))}</Note>
      </Box>
      <Scores />
    </Page>
  )
}
