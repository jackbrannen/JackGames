// Arrange your own board: drag your 4 cards into the slots, turn them so
// the right words face each leaf, and write one clue per leaf. Nobody else
// sees any of it until it's being solved.
import { useEffect, useMemo, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import { Title, Note, Label, WaitingNote } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, RED } from "../../../app/components/styles.js"
import Clover from "../Clover.jsx"
import { CARDS, LEAF_EDGES, wordAt } from "../game.js"
import { Page } from "./parts.jsx"

const LEAF_NAMES = ["Top", "Right", "Bottom", "Left"]
const cap = w => w.charAt(0).toUpperCase() + w.slice(1)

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
  const { view, act, me } = useRoomCtx()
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
    return <Page footer={<FooterText>Waiting for the others.</FooterText>} timer={{ name: "clues" }}><WaitingNote /></Page>
  }

  const rotate = card => setDraft(d => ({
    ...d,
    slots: d.slots.map(s => (s?.card === card ? { ...s, rot: (s.rot + 1) % 4 } : s)),
    pool: d.pool.map(p => (p.card === card ? { ...p, rot: (p.rot + 1) % 4 } : p)),
  }))
  const leafWords = i => LEAF_EDGES[i].map(([pos, edge]) => draft.slots[pos] && cap(wordAt(draft.slots[pos].card, draft.slots[pos].rot, edge)))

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
      <Title note="Drag your cards onto the board and turn them with ↻. Each clue links the two words facing its leaf.">Arrange your board</Title>
      <Clover id="mine" slots={draft.slots} pool={draft.pool} clues={draft.clues.map(c => c.trim())} editable
        onMove={next => setDraft(d => ({ ...d, ...next }))} onRotate={rotate} />
      <Label mb={10}>Your clues</Label>
      {[0, 1, 2, 3].map(i => {
        const [a, b] = leafWords(i)
        const bad = keywords.has(draft.clues[i].trim().toLowerCase())
        return (
          <div key={i} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, marginBottom: 6 }}>
              {LEAF_NAMES[i]}: {a ?? "…"} × {b ?? "…"}
            </div>
            <TextEntry value={draft.clues[i]} maxLength={20} placeholder="One-word clue" label={`${LEAF_NAMES[i]} clue`}
              onChange={v => setDraft(d => ({ ...d, clues: d.clues.map((c, j) => (j === i ? v : c)) }))}
              tint={bad ? { bg: "#FFFFFF", ink: "#000000", border: RED } : undefined} />
          </div>
        )
      })}
      {clash && <Note>"{clash.trim()}" is one of your keywords. Pick a different clue.</Note>}
    </Page>
  )
}
