// One chain at a time, step by step. Its owner shows it; anyone can once
// they've stepped away.
import { useEffect, useRef } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Note, Title, Name } from "../../../app/components/kit.jsx"
import { Step } from "./parts.jsx"

export default function Reveal() {
  const { view, act, me, nameOf } = useRoomCtx()
  const g = view.game
  const owner = view.players.find(p => p.id === g.presenter)
  const mineToShow = view.me === g.presenter
  const canShow = !!me && (mineToShow || !owner || owner.left || owner.presence === "away")
  const bottom = useRef(null)
  useEffect(() => { if (g.steps.length) bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }) }, [g.steps.length])

  const label = !g.steps.length ? "Reveal the first step" : !g.allShown ? "Reveal the next step" : g.lastChain ? "Finish" : "Next telestration"
  const name = nameOf(g.presenter)
  const footer = canShow
    ? <FooterButton onClick={() => act("showNext", { at: g.at })}>{label}</FooterButton>
    : <FooterText>{!g.steps.length ? `Waiting for ${name} to start…` : `Waiting for ${name}…`}</FooterText>
  return (
    <Screen status={{ label: `Telestration ${g.ci + 1} of ${g.chains}` }} footer={footer}>
      <Title note={mineToShow ? "It's your turn to share. Reveal each step to the group, one at a time." : `${g.total} steps`}>
        {mineToShow ? "Your telestration" : <><Name>{name}'s</Name> telestration</>}
      </Title>
      {!mineToShow && canShow && <Note>{name} has stepped away, so anyone can show it.</Note>}
      {g.steps.map((s, i) => <Step key={i} step={s} />)}
      <div ref={bottom} />
    </Screen>
  )
}
