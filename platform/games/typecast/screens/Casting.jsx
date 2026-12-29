// Everyone casts at once, each on their own board: one word onto each
// name, the extras left out. Once a game you can trade up to 4 of your
// words for new ones, on a screen of its own.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterRows } from "../../../app/components/Footer.jsx"
import DragBoard from "../../../app/components/DragBoard.jsx"
import { Title, Lead, Note, WaitingNote } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, FOOTER_H } from "../../../app/components/styles.js"
import { MAX_SWAP } from "../game.js"
import { Page, CREAM, INK, cap, chipsFor, chipOf, useNameFor } from "./parts.jsx"

export default function Casting() {
  const { view, act } = useRoomCtx()
  const nameFor = useNameFor()
  const [swapping, setSwapping] = useState(false)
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
  if (swapping && !mine.swapped) return <Swap words={mine.words} onClose={() => setSwapping(false)} />

  const full = mine.cast.every(Boolean)
  const submit = <FooterButton onClick={() => act("submitCasting")} disabled={!full}>{full ? "Submit your casting" : "Place a word on each name"}</FooterButton>
  return (
    <Page label="Casting" footerH={mine.swapped ? FOOTER_H : FOOTER_H * 2}
      footer={mine.swapped ? submit : <FooterRows top={submit} bottom={<FooterButton small variant="secondary" onClick={async () => setSwapping(true)}>Swap words</FooterButton>} />}>
      <Title note="Drag the word that fits each person best onto them. Leave the extras out.">Cast a word onto each name</Title>
      {mine.swapped
        ? <Note mb={16}>You used your one swap. New: <b data-testid="new-words">{mine.swapped.map(cap).join(", ")}</b></Note>
        : <Note mb={16}>Don't like some? You can swap up to {MAX_SWAP} words for new ones, one time only.</Note>}
      <DragBoard id="cast" shared={false} chips={chipsFor(mine.words)} slotBg={CREAM} slotInk={INK} emptyTray="Every word is placed"
        slots={mine.slots.map((id, i) => ({ key: id, label: nameFor(id), chip: chipOf(mine.cast[i]) }))}
        onMove={(chip, to, from) => act("castMove", { chip, to, from })} />
    </Page>
  )
}

// Tap the words to trade in, then swap them all at once.
function Swap({ words, onClose }) {
  const { act, theme, toast } = useRoomCtx()
  const [picked, setPicked] = useState([])
  const n = picked.length
  function toggle(w) {
    if (picked.includes(w)) setPicked(picked.filter(x => x !== w))
    else if (n >= MAX_SWAP) toast(`You can swap up to ${MAX_SWAP} words.`)
    else setPicked([...picked, w])
  }
  return (
    <Page label="Casting" footerH={FOOTER_H * 2} footer={
      <FooterRows
        top={<FooterButton disabled={!n} onClick={async () => { await act("swapWords", { words: picked }); onClose() }}>{n ? `Swap ${n} ${n === 1 ? "word" : "words"}` : "Tap words to swap"}</FooterButton>}
        bottom={<FooterButton small variant="secondary" onClick={async () => onClose()}>Keep them all</FooterButton>} />}>
      <Title note={<>Tap the ones you don't want, and you'll get new random words in their place. <b>You can only do this once</b>, so pick them all now.</>}>Swap up to {MAX_SWAP} words</Title>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: 8, background: theme.dark }}>
        {words.map(w => {
          const on = picked.includes(w)
          return (
            <button key={w} data-testid="swap-word" aria-pressed={on} onClick={() => toggle(w)}
              style={{ background: on ? CREAM : INK, color: on ? INK : CREAM, borderRadius: 10, padding: "10px 14px", fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.25, maxWidth: "100%", overflowWrap: "anywhere", textAlign: "left" }}>
              {cap(w)}
            </button>
          )
        })}
      </div>
    </Page>
  )
}
