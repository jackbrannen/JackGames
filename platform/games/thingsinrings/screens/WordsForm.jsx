// Write n words or phrases (5 to start, 3 when the pool runs out). A word
// someone already used comes back as an error naming it; that box turns red.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { Note } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, RED } from "../../../app/components/styles.js"

export function useWords(n) {
  const { view, act, me } = useRoomCtx()
  const [words, setWords] = useState(() => Array(n).fill(""))
  const [bad, setBad] = useState(null)
  // Dummy Game: prefill with random ideas (never submitted).
  const filled = useRef(false)
  useEffect(() => {
    if (!view.isDummy || !me || filled.current) return
    filled.current = true
    ;(async () => {
      const out = []
      for (let i = 0; i < n; i++) out.push((await act("idea")).idea)
      setWords(out)
    })().catch(() => {})
  }, [view.isDummy, me])
  const set = (i, v) => { setWords(w => w.map((x, j) => (j === i ? v : x))); if (bad?.i === i) setBad(null) }
  const dupes = new Set(words.map(w => w.trim().toLowerCase()).filter((w, i, all) => w && all.indexOf(w) !== i))
  const ready = words.every(w => w.trim()) && !dupes.size
  async function submit(action) {
    try {
      await act(action, { words: words.map(w => w.trim()) })
    } catch (e) {
      const m = e.message.match(/^"(.+)" was already submitted/)
      if (m) setBad({ i: words.findIndex(w => w.trim().toLowerCase() === m[1].toLowerCase()), text: e.message })
      throw e
    }
  }
  return { words, set, bad, dupes, ready, submit }
}

export function WordInputs({ form }) {
  const { theme } = useRoomCtx()
  const { words, set, bad, dupes } = form
  const firstEmpty = words.findIndex(w => !w.trim())
  return (
    <div style={{ marginBottom: 16 }}>
      {words.map((w, i) => {
        const red = bad?.i === i || dupes.has(w.trim().toLowerCase())
        return (
          <div key={i} style={{ marginBottom: 8 }}>
            <TextEntry value={w} onChange={v => set(i, v)} placeholder={`Word ${i + 1}`} maxLength={40}
              tint={red ? { bg: "#FFFFFF", ink: theme.ink, border: RED } : undefined} />
            {bad?.i === i && <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, color: RED, marginTop: 4 }}>{bad.text}</div>}
          </div>
        )
      })}
      {dupes.size > 0 && <Note>Two of your words are the same.</Note>}
      {firstEmpty !== -1 && <RandomIdeas />}
    </div>
  )
}

export function SubmitWords({ form, action }) {
  return <FooterButton disabled={!form.ready} onClick={() => form.submit(action)}>Submit words</FooterButton>
}
