// The end screen's gallery: every finished drawing. Tap one to see it
// full size and save it.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Modal, ModalButtons } from "../../../app/components/Modal.jsx"
import { Section } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { Stitched, saveChain } from "./parts.jsx"

export default function AllChains() {
  const { view, theme, nameOf, toast } = useRoomCtx()
  const chains = view.result?.chains ?? []
  const [open, setOpen] = useState(null)
  const [saving, setSaving] = useState(false)
  if (!chains.length) return null
  const chain = chains.find(c => c.owner === open)

  async function save() {
    setSaving(true)
    try {
      await saveChain(view.code, chain.layers, nameOf(chain.owner))
    } catch {
      toast("Couldn't save the image. Try again.")
    }
    setSaving(false)
  }

  return (
    <div style={{ marginTop: 28 }}>
      <Section>All drawings</Section>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {chains.map(c => (
          <button key={c.owner} data-testid="chain-thumb" onClick={() => setOpen(c.owner)} style={{ background: theme.panel, color: theme.onPanel, padding: 8, textAlign: "left", minWidth: 0 }}>
            <div style={{ maxHeight: 220, overflow: "hidden" }}><Stitched layers={c.layers} labels={false} /></div>
            <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, marginTop: 6 }}>{nameOf(c.owner)}'s drawing</div>
          </button>
        ))}
      </div>
      {chain && (
        <Modal theme={theme} onClose={() => setOpen(null)} title={`${nameOf(chain.owner)}'s drawing`} testId="chain-modal">
          <Stitched layers={chain.layers} />
          <ModalButtons theme={theme} onCancel={() => setOpen(null)} cancelLabel="Close"
            actions={[{ label: saving ? "Saving…" : "Save image", onClick: save, disabled: saving }]} />
        </Modal>
      )}
    </div>
  )
}
