// Everyone writes 5 things (or 5 would-you-rathers). With Personal words,
// each box says who it's for.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { Label, Note, Title, WaitingNote } from "../../../app/components/kit.jsx"
import { HAND, thingWord } from "../game.js"
import { status, isWyr, useDummyFill } from "./parts.jsx"

const cap = s => s.charAt(0).toUpperCase() + s.slice(1)

function instruction(g, wyr) {
  if (wyr) return g.dist === "personal" ? "Write would-you-rathers for each player below. They'll pick their favorite." : "Write five would-you-rathers. Other players will pick their favorite."
  if (g.dist === "personal") return `Name ${thingWord(g.theme, 2)} for each player below. They'll rank all the words they receive, first to worst.`
  if (g.theme === "random") return "Name five things: good, bad, weird, boring. Other players will rank these."
  return `Name five ${thingWord(g.theme, 2)}. Other players will rank your list.`
}

export default function Writing() {
  const { view, act, me, nameOf } = useRoomCtx()
  const g = view.game
  const wyr = isWyr(view)
  const [words, setWords] = useState(Array(HAND).fill(""))
  const canWrite = !!me && !g.myWords?.length
  useDummyFill(setWords, canWrite)
  const set = (i, v) => setWords(w => w.map((x, k) => (k === i ? v : x)))
  const placeholder = i => (wyr ? `Would you rather… ${i + 1}` : `${cap(thingWord(g.theme))} ${i + 1}`)

  // Personal: the boxes grouped by who they're for.
  const groups = []
  if (g.myPlan) g.myPlan.forEach((to, i) => {
    const found = groups.find(gr => gr.to === to)
    if (found) found.idx.push(i)
    else groups.push({ to, idx: [i] })
  })
  const box = i => (
    <div key={i} style={{ marginBottom: 6 }}>
      <TextEntry value={words[i]} onChange={v => set(i, v)} placeholder={placeholder(i)} maxLength={wyr ? 140 : 60} multiline={wyr} label={placeholder(i)} />
    </div>
  )

  const footer = canWrite
    ? <FooterButton onClick={() => act("submitWords", { words })} disabled={words.some(w => !w.trim())}>Submit</FooterButton>
    : null
  return (
    <Screen status={status(view)} footer={footer}>
      {canWrite && (
        <>
          <Title note={instruction(g, wyr)}>{wyr ? "Your 5 would-you-rathers" : `Your 5 ${thingWord(g.theme, 2)}`}</Title>
          {groups.length
            ? groups.map(gr => (
                <div key={gr.idx[0]} style={{ marginBottom: 14 }}>
                  <Label>For {nameOf(gr.to)} · {gr.idx.length} {wyr ? (gr.idx.length === 1 ? "would-you-rather" : "would-you-rathers") : thingWord(g.theme, gr.idx.length)}</Label>
                  {gr.idx.map(box)}
                </div>
              ))
            : words.map((_, i) => box(i))}
          {!wyr && <div style={{ marginTop: 10 }}><RandomIdeas /></div>}
        </>
      )}
      {me && !canWrite && <WaitingNote />}
      {!me && <Note>Everyone is writing their words.</Note>}
    </Screen>
  )
}
