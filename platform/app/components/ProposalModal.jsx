// Start game (and a game's confirmable actions, like Same Page's Submit
// matches) asks on every phone at once: anyone can go ahead or cancel, and
// it closes for everyone (core.js do_requestConfirm).
import { useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { Modal, ModalButtons, modalStyle } from "./Modal.jsx"
import { Name } from "./kit.jsx"

export default function ProposalModal() {
  const { view, theme, act, toast, nameOf, screens } = useRoomCtx()
  const [busy, setBusy] = useState(null)
  const prop = view.proposal
  if (!prop) return null
  const mine = prop.by === view.me
  const custom = prop.kind === "action" ? screens.proposals?.[prop.action]?.(view) : null
  const title = custom?.title ?? "Start the game?"
  const confirmLabel = custom?.confirmLabel ?? "Start game"
  const asker = mine ? "You asked." : <><Name color={theme.nameOnMid}>{nameOf(prop.by)}</Name> asked.</>
  async function answer(yes) {
    setBusy(yes ? "yes" : "no")
    try { await act("answerConfirm", { yes }) } catch (e) { toast(e.message) }
    setBusy(null)
  }
  return (
    <Modal theme={theme} title={title} zIndex={225} testId="proposal">
      {custom?.body && <p style={modalStyle.body}>{custom.body}</p>}
      <p style={modalStyle.body}>{asker} Anyone can go ahead or cancel.</p>
      {view.me
        ? <ModalButtons theme={theme} cancelLabel={busy === "no" ? "Loading…" : "Not yet"} onCancel={() => !busy && answer(false)}
            actions={[{ label: busy === "yes" ? "Loading…" : confirmLabel, onClick: () => !busy && answer(true), disabled: !!busy }]} />
        : <p style={modalStyle.body}>Players are deciding.</p>}
    </Modal>
  )
}
