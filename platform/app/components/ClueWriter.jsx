// The clue-writing lobby step (worker/room/clueBowl.js), shared by Fishbowl
// and Reverse Charades: your clues (remove one with ✕), a box to add more,
// Random ideas, and I'm ready in the footer, which locks them; Start game
// takes its place once you're ready. The lobby's player list shows
// everyone's count and who's ready (clueLobbyTag).
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import FooterButton from "./FooterButton.jsx"
import { FooterText } from "./Footer.jsx"
import { startProblem } from "../../worker/room/lobbyRules.js"
import TextEntry from "./TextEntry.jsx"
import RandomIdeas from "./RandomIdeas.jsx"
import { Note, Section } from "./kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SPACE, SIDE, sideX } from "./styles.js"

export const clueLobbyTag = (view, p) => {
  const L = view.lobby
  if (!L) return null
  const n = L.counts[p.id] ?? 0
  return `${n} clue${n === 1 ? "" : "s"}${L.ready.includes(p.id) ? " · Ready" : ""}`
}

// An added clue is fixed text: remove it with ✕ and add it again to change
// it. Locked (you're ready) hides the ✕.
function ClueRow({ clue, locked }) {
  const { act, toast, theme } = useRoomCtx()
  return (
    <div data-testid="my-clue" style={{ display: "flex", gap: 4 }}>
      <div style={{ flex: 1, minWidth: 0, background: theme.panel, padding: "14px 16px", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold, overflowWrap: "anywhere" }}>{clue.text}</div>
      {!locked && (
        <button aria-label={`Remove ${clue.text}`} onClick={() => act("removeClue", { id: clue.id }).catch(e => toast(e.message))}
          style={{ width: 48, flexShrink: 0, background: theme.panel, color: theme.ink, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }}>✕</button>
      )}
    </div>
  )
}

// The lobby footer while clues are being written: I'm ready (once you
// have enough), then Start game when everyone is.
export function ClueLobbyFooter() {
  const { view, act, def, me } = useRoomCtx()
  const L = view.lobby
  if (!L || !me) return null
  if (!L.ready.includes(me.id)) {
    const need = Math.max(0, L.minClues - L.mine.length)
    return need > 0
      ? <FooterText>Add {need} more clue{need === 1 ? "" : "s"}, then you're ready</FooterText>
      : <FooterButton onClick={() => act("setClueReady", { ready: true })}>I'm ready</FooterButton>
  }
  const problem = startProblem(def, view.players.filter(p => !p.left), L, view.settings)
  return problem
    ? <FooterText>{problem}</FooterText>
    : <FooterButton onClick={() => act("requestConfirm", { kind: "start" })}>Start game</FooterButton>
}

export default function ClueWriter() {
  const { view, act, toast, theme, me } = useRoomCtx()
  const L = view.lobby
  const [draft, setDraft] = useState("")
  const filled = useRef(false)
  // Dummy Game: keep a random idea in the box, a fresh one after each add
  // (never added for you).
  const refill = () => act("idea").then(r => setDraft(d => d || r.idea)).catch(() => {})
  useEffect(() => {
    if (!view.isDummy || !me || filled.current) return
    filled.current = true
    refill()
  }, [view.isDummy, me])
  if (!L || !me) return null
  const ready = L.ready.includes(me.id)
  const n = L.mine.length
  const need = Math.max(0, L.minClues - n)
  const full = L.maxClues > 0 && n >= L.maxClues
  const add = () => act("addClue", { text: draft }).then(() => { setDraft(""); if (view.isDummy) refill() }).catch(e => toast(e.message))
  const big = { fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, padding: 16, width: "100%" }

  return (
    <div data-testid="clue-writer" style={{ padding: `${SPACE.xl}px ${sideX()} 0` }}>
      <Section>My clues</Section>
      <Note>People, places, things, phrases: anything your friends could guess. Only you see them until the game.</Note>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
        {L.mine.map(c => <ClueRow key={c.id} clue={c} locked={ready} />)}
      </div>
      {ready
        ? <Note>Your clues are locked. Un-ready to edit them.</Note>
        : full
          ? <Note>Maximum of {L.maxClues} clues reached.</Note>
          : (
            <>
              <div style={{ display: "flex", gap: 4, marginBottom: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}><TextEntry value={draft} onChange={setDraft} placeholder="Type a clue…" maxLength={150} onEnter={() => draft.trim() && add()} label="New clue" /></div>
                <button onClick={add} disabled={!draft.trim()} style={{ background: theme.btn, color: theme.btnText, fontWeight: FONT_WEIGHT.black, fontSize: FONT_SIZE.body, padding: "0 18px" }}>Add clue</button>
              </div>
              <div style={{ marginBottom: 12 }}><RandomIdeas /></div>
            </>
          )}
      <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.normal, marginBottom: 10 }}>
        {need > 0 ? `${need} more needed` : `${n} clue${n === 1 ? "" : "s"} in`}
      </div>
      {ready && (
        <button data-testid="unready" onClick={() => act("setClueReady", { ready: false }).catch(e => toast(e.message))} style={{ ...big, background: theme.panel, color: theme.ink }}>✓ Ready · tap to undo</button>
      )}
    </div>
  )
}
