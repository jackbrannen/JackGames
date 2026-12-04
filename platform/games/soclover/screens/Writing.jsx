// Arrange your own board: drag your 4 cards into the slots, turn them so
// the right words face each leaf, and write one clue per leaf in the strip
// beside it, as in the old game. ↻ Turn board spins the whole board to read
// it from another side. Nobody else sees any of it until it's being solved.
import { useEffect, useMemo, useRef, useState } from "react"
import { IdleFooter } from "../../../app/components/Screen.jsx"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Note, WaitingNote } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, SIDE } from "../../../app/components/styles.js"
import Clover from "../Clover.jsx"
import { CARDS } from "../game.js"
import { Page } from "./parts.jsx"

// This phone's work in progress survives a reload.
const draftKey = code => `jackgames:soclover:${code}`
function loadDraft(code, dealt) {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(code)) ?? "null")
    const cards = d && [...d.slots.filter(Boolean), ...d.pool].map(e => e.card).sort().join()
    if (cards === dealt.slice().sort().join()) return d
  } catch {}
  return null
}

export default function Writing() {
  const { view, act, me, theme } = useRoomCtx()
  const [boardRot, setBoardRot] = useState(0)
  const g = view.game
  const dealt = g.mine?.dealt ?? []
  const [draft, setDraft] = useState(() => loadDraft(view.code, dealt) ?? {
    slots: [null, null, null, null], pool: dealt.map(card => ({ card, rot: 0 })), clues: ["", "", "", ""],
  })
  useEffect(() => {
    try { localStorage.setItem(draftKey(view.code), JSON.stringify(draft)) } catch {}
  }, [draft])

  // Dummy Game: prefill the clues with random ideas (never submitted).
  const prefilled = useRef(false)
  useEffect(() => {
    if (!view.isDummy || !me || prefilled.current || draft.clues.some(c => c)) return
    prefilled.current = true
    ;(async () => {
      const ideas = []
      for (let i = 0; i < 4; i++) ideas.push((await act("idea")).idea.split(" ")[0].slice(0, 20))
      setDraft(d => ({ ...d, clues: ideas }))
    })().catch(() => {})
  }, [view.isDummy, me])

  const keywords = useMemo(() => new Set(dealt.flatMap(c => CARDS[c].map(w => w.toLowerCase()))), [dealt.join()])
  const filled = draft.slots.every(Boolean)
  const cluesIn = draft.clues.every(c => c.trim())
  const clash = draft.clues.find(c => keywords.has(c.trim().toLowerCase()))

  if (!me || !g.mine) {
    return <Page footer={<FooterText>You're watching</FooterText>}><Title>Everyone's arranging their board</Title></Page>
  }
  if (g.mine.submitted) {
    return <Page footer={<IdleFooter />} timer={{ name: "clues" }}><WaitingNote /></Page>
  }

  const rotate = card => setDraft(d => ({
    ...d,
    slots: d.slots.map(s => (s?.card === card ? { ...s, rot: (s.rot + 1) % 4 } : s)),
    pool: d.pool.map(p => (p.card === card ? { ...p, rot: (p.rot + 1) % 4 } : p)),
  }))
  const bad = [0, 1, 2, 3].filter(i => keywords.has(draft.clues[i].trim().toLowerCase()))

  const label = !filled ? "Fill all 4 slots" : !cluesIn ? "Write all 4 clues" : "Submit my board"
  const footer = (
    <FooterButton disabled={!filled || !cluesIn || !!clash}
      onClick={async () => {
        await act("submitBoard", { key: draft.slots, clues: draft.clues })
        try { localStorage.removeItem(draftKey(view.code)) } catch {}
      }}>{label}</FooterButton>
  )
  return (
    <Page footer={footer} timer={{ name: "clues" }}>
      <Title note="Drag your cards onto the board and turn them with ↻. Each clue links the two words facing it.">Arrange your board</Title>
      {/* Edge to edge, as in the old game, so the strips have room for both words and the clue. */}
      <div style={{ margin: `0 -${SIDE}px` }}>
        <Clover id="mine" slots={draft.slots} pool={draft.pool} clues={draft.clues} editable boardRot={boardRot % 4}
          onMove={next => setDraft(d => ({ ...d, ...next }))} onRotate={rotate} badClues={bad}
          onClueChange={(i, v) => setDraft(d => ({ ...d, clues: d.clues.map((c, j) => (j === i ? v : c)) }))} />
      </div>
      <div style={{ display: "flex", justifyContent: "center", margin: "4px 0 12px" }}>
        <button data-testid="turn-board" onClick={() => setBoardRot(r => r + 1)}
          style={{ background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.heavy, padding: "10px 22px" }}>↻ Turn board</button>
      </div>
      {clash && <Note>"{clash.trim()}" is one of your keywords. Pick a different clue.</Note>}
    </Page>
  )
}
