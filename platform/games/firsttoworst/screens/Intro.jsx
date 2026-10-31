// Two seconds to say whose words are up, then the guessing starts.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Name } from "../../../app/components/kit.jsx"
import { status, isWyr } from "./parts.jsx"

export default function Intro() {
  const { view, nameOf } = useRoomCtx()
  const g = view.game
  const wyr = isWyr(view)
  const name = nameOf(g.subject)
  return (
    <Screen status={status(view)} footer={<FooterText>Starting…</FooterText>} hideWaiting>
      {view.me === g.subject
        ? <Title note={`Shh! Everyone is guessing your ${wyr ? "favorite" : "ranking"}. No talking.`}>Your words are up!</Title>
        : <Title note={wyr ? <>Work together to guess which one is <Name>{name}'s</Name> favorite.</> : <>Work together to figure out the order <Name>{name}</Name> ranked them, from their first to their worst.</>}><Name>{name}'s</Name> words</Title>}
    </Screen>
  )
}
