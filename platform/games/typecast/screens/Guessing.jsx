// One shared board: the group rebuilds a caster's picks while the caster
// watches. Any change un-readies everyone; it's revealed once enough
// guessers are ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import DragBoard from "../../../app/components/DragBoard.jsx"
import { Title, Box, Name } from "../../../app/components/kit.jsx"
import { Page, CREAM, INK, chipsFor, chipOf, useNameFor, guessLabel } from "./parts.jsx"

export default function Guessing() {
  const { view, act, theme, nameOf } = useRoomCtx()
  const nameFor = useNameFor()
  const g = view.game
  const me = view.me
  const isCaster = me === g.caster
  const ready = !!me && g.ready.includes(me)
  const full = g.guess.every(Boolean)

  let footer = null
  if (me && !isCaster) {
    footer = ready
      ? <FooterButton variant="secondary" onClick={() => act("setReady", { ready: false })}>Ready ✓ · tap to undo</FooterButton>
      : <FooterButton onClick={() => act("setReady", { ready: true })} disabled={!full}>{full ? "Ready" : "Place every word"}</FooterButton>
  }
  return (
    <Page label={guessLabel(g)} footer={footer}>
      <Title note={isCaster ? "Your picks stay hidden until the group is ready." : "Work together: everyone moves the same words."}>
        {isCaster ? "Your words: watch the group guess" : <>Match the words the way <Name>{nameOf(g.caster)}</Name> did</>}
      </Title>
      {g.changed && <Box kind="secret" mb={16}><b>The board changed.</b> Take another look.</Box>}
      <DragBoard id={`guess${g.gi}`} chips={chipsFor(g.pool)} slotBg={CREAM} slotInk={INK} editable={!!me && !isCaster} emptyTray="Every word is placed"
        slots={g.slots.map((id, i) => ({ key: id, label: nameFor(id), chip: chipOf(g.guess[i]) }))}
        onMove={(chip, to, from) => act("guessMove", { chip, to, from })} />
    </Page>
  )
}
