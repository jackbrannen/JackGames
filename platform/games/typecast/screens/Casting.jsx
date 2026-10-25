// Everyone casts at once, each on their own board: one word onto each
// name, the extras left out.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import DragBoard from "../../../app/components/DragBoard.jsx"
import { Title, Lead, WaitingNote } from "../../../app/components/kit.jsx"
import { Page, CREAM, INK, chipsFor, chipOf, useNameFor } from "./parts.jsx"

export default function Casting() {
  const { view, act } = useRoomCtx()
  const nameFor = useNameFor()
  const mine = view.game.mine

  if (!mine) return <Page label="Casting" footer={null}><Lead>Everyone is casting their words.</Lead></Page>
  if (mine.submitted) {
    return (
      <Page label="Casting" footer={null}>
        <Title>Words cast</Title>
        <WaitingNote />
      </Page>
    )
  }
  const full = mine.cast.every(Boolean)
  const footer = <FooterButton onClick={() => act("submitCasting")} disabled={!full}>{full ? "Submit your casting" : "Place a word on each name"}</FooterButton>
  return (
    <Page label="Casting" footer={footer}>
      <Title note="Drag the word that fits each person best onto them. Leave the extras out.">Cast a word onto each name</Title>
      <DragBoard id="cast" shared={false} chips={chipsFor(mine.words)} slotBg={CREAM} slotInk={INK} emptyTray="Every word is placed"
        slots={mine.slots.map((id, i) => ({ key: id, label: nameFor(id), chip: chipOf(mine.cast[i]) }))}
        onMove={(chip, to, from) => act("castMove", { chip, to, from })} />
    </Page>
  )
}
