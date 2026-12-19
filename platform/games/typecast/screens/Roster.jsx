// With exactly 3 players: who gets words this game? The room can add one
// name that isn't playing, up to 4 in all.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import useDummyFill from "../../../app/room/useDummyFill.js"
import { ConfirmModal } from "../../../app/components/Modal.jsx"
import { Title, Section, Note } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { MAX_NAMES } from "../game.js"
import { Page, INK, WARM, CREAM } from "./parts.jsx"

const row = { padding: "12px 14px", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold, display: "flex", alignItems: "center", gap: 8 }

// Dummy Game: someone to add, like the absent friends and characters the note suggests.
const DUMMY_NAMES = ["Grandma Rose", "Uncle Dave", "Sherlock Holmes", "Mary Poppins", "Coach Taylor", "Aunt Linda", "Gandalf", "Mr. Rogers", "Cousin Ben", "Wonder Woman"]

export default function Roster() {
  const { view, act, theme, toast } = useRoomCtx()
  const g = view.game
  const [name, setName] = useState("")
  const [confirming, setConfirming] = useState(false)
  const players = view.players.filter(p => !p.left)
  const total = players.length + g.names.length
  const room = total < MAX_NAMES
  useDummyFill(room ? g.names.length : null, () => {
    const taken = new Set(g.names.map(n => n.name))
    const free = DUMMY_NAMES.filter(n => !taken.has(n))
    if (free.length) setName(free[Math.floor(Math.random() * free.length)])
  })

  async function add() {
    if (!name.trim()) return
    try {
      await act("addName", { name })
      setName("")
    } catch (e) {
      toast(e.message)
    }
  }

  const footer = view.me ? <FooterButton onClick={async () => setConfirming(true)}>Lock in {total} names</FooterButton> : null
  return (
    <Page label="Who gets words" footer={footer}>
      <Title note={room ? "Everyone here gets words cast onto them. Add someone else, like an absent friend or a fictional character, to pad out a small group." : "Everyone here gets words cast onto them."}>
        Who gets words this game?
      </Title>
      <Section>Players</Section>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 20 }}>
        {players.map(p => (
          <div key={p.id} style={{ ...row, background: CREAM, color: INK }}>
            {p.name}
          </div>
        ))}
      </div>
      <Section>Other names</Section>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 12 }}>
        {g.names.length === 0 && <Note mb={4}>None added</Note>}
        {g.names.map(n => (
          <div key={n.id} data-testid="custom-name" style={{ ...row, background: WARM, color: INK }}>
            {view.me && (
              <button onClick={() => act("removeName", { id: n.id }).catch(e => toast(e.message))} aria-label={`Remove ${n.name}`}
                style={{ background: "transparent", color: INK, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy, padding: "0 4px" }}>✕</button>
            )}
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{n.name}</span>
          </div>
        ))}
      </div>
      {view.me && (room
        ? (
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0 }}><TextEntry value={name} onChange={setName} onEnter={add} placeholder="Add a name" maxLength={40} tint={{ bg: WARM, ink: INK, placeholder: "rgba(42,45,52,0.65)" }} /></div>
            <button onClick={add} disabled={!name.trim()} style={{ background: theme.btn, color: theme.btnText, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, padding: "0 20px" }}>Add</button>
          </div>
        )
        : <Note>That's the {MAX_NAMES}-name limit for this game.</Note>)}
      {confirming && (
        <ConfirmModal theme={theme} title="Lock in this list?" confirmLabel="Start"
          body={`${total} names will get words cast onto them this game. Nobody can add or remove names after this.`}
          onCancel={() => setConfirming(false)}
          onConfirm={async () => { await act("lockRoster"); setConfirming(false) }} />
      )}
    </Page>
  )
}
