// The end screen's gallery: every telestration. Tap one to see it whole
// and save it as an image.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Modal, ModalButtons } from "../../../app/components/Modal.jsx"
import { Section } from "../../../app/components/kit.jsx"
import { imageUrl } from "../../../app/lib/images.js"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { Step, saveChain } from "./parts.jsx"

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
      await saveChain(view.code, chain, nameOf, theme)
    } catch {
      toast("Couldn't save the image. Try again.")
    }
    setSaving(false)
  }

  return (
    <div style={{ marginTop: 28 }}>
      <Section>All telestrations</Section>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {chains.map(c => {
          const first = c.steps[0]
          const pic = c.steps.find(s => s.type === "drawing")
          return (
            <button key={c.owner} data-testid="chain-thumb" onClick={() => setOpen(c.owner)} style={{ background: theme.panel, color: theme.onPanel, padding: 8, textAlign: "left", minWidth: 0 }}>
              {pic && <img src={imageUrl(view.code, pic.image)} alt="" style={{ width: "100%", aspectRatio: "1", display: "block", background: "#FFFFFF" }} />}
              <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, marginTop: 6, overflowWrap: "anywhere" }}>{first?.type === "text" ? `“${first.text}”` : `${nameOf(c.owner)}'s telestration`}</div>
            </button>
          )
        })}
      </div>
      {chain && (
        <Modal theme={theme} onClose={() => setOpen(null)} title={`${nameOf(chain.owner)}'s telestration`} testId="chain-modal">
          {chain.steps.map((s, i) => <Step key={i} step={s} />)}
          <ModalButtons theme={theme} onCancel={() => setOpen(null)} cancelLabel="Close"
            actions={[{ label: saving ? "Saving…" : "Save image", onClick: save, disabled: saving }]} />
        </Modal>
      )}
    </div>
  )
}
