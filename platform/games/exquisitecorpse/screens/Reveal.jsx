// One chain at a time, layer by layer. Its owner shows it; anyone can once
// they've stepped away.
import { useEffect, useRef } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Lead, Note, Title, Name } from "../../../app/components/kit.jsx"
import { Stitched } from "./parts.jsx"

export default function Reveal() {
  const { view, act, me, nameOf } = useRoomCtx()
  const g = view.game
  const owner = view.players.find(p => p.id === g.presenter)
  const mineToShow = view.me === g.presenter
  const canShow = !!me && (mineToShow || !owner || owner.left || owner.presence === "away")
  const bottom = useRef(null)
  useEffect(() => { if (g.layers.length) bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }) }, [g.layers.length])

  const label = !g.layers.length ? "Reveal the first layer" : !g.allShown ? "Reveal the next layer" : g.lastChain ? "Finish" : "Next drawing"
  const name = nameOf(g.presenter)
  const footer = canShow
    ? <FooterButton onClick={() => act("showNext", { at: g.at })}>{label}</FooterButton>
    : <FooterText>{!g.layers.length ? `Waiting for ${name} to start…` : `Waiting for ${name}…`}</FooterText>
  return (
    <Screen status={{ label: `Drawing ${g.ci + 1} of ${g.chains}` }} footer={footer}>
      <Title note={mineToShow ? "It's your turn to share. Reveal each layer to the group, one at a time." : `${g.total} layers`}>
        {mineToShow ? "Your drawing" : <><Name>{name}'s</Name> drawing</>}
      </Title>
      {!mineToShow && canShow && <Note>{name} has stepped away, so anyone can show it.</Note>}
      <Stitched layers={g.layers} onLoad={() => bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" })} />
      {g.allShown && <div style={{ marginTop: 16 }}><Lead>That's the whole exquisite corpse!</Lead></div>}
      <div ref={bottom} />
    </Screen>
  )
}
