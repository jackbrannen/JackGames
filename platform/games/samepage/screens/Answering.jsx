// Everyone privately answers the 3 prompts, or shrugs.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import { WaitingNote } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { SHRUG, ANSWER_GRACE_MS } from "../game.js"
import { status, PromptHeader, BankBanner } from "./parts.jsx"

export default function Answering() {
  const { view, act, theme, me, toast } = useRoomCtx()
  const g = view.game
  const mine = view.me ? g.answers[view.me] : null
  // Dummy Game: prefill each answer with its letter, so a solo tester
  // gets guaranteed matches (never submitted automatically).
  const [drafts, setDrafts] = useState(() => (view.isDummy ? g.prompts.map(p => p.letter) : ["", "", ""]))
  const [shrugs, setShrugs] = useState([false, false, false])
  const finals = drafts.map((d, i) => (shrugs[i] ? SHRUG : d.trim()))
  const allFilled = finals.every(Boolean)

  // My own countdown hitting zero sends what I've typed, blanks shrugged.
  // (The room shrugs anyone it hasn't heard from a moment later.)
  const countdown = useCountdown("answer", ANSWER_GRACE_MS)
  const sentAtZero = useRef(false)
  useEffect(() => {
    if (!countdown || countdown.paused || countdown.ms > 0 || mine || !me || sentAtZero.current) return
    sentAtZero.current = true
    act("submitAnswers", { texts: drafts.map((d, i) => (shrugs[i] ? SHRUG : d.trim() || SHRUG)) }).catch(e => toast(e.message))
  }, [countdown?.ms, mine])

  const footer = me && !mine ? (
    <FooterButton onClick={() => act("submitAnswers", { texts: finals })} disabled={!allFilled}>
      {allFilled ? "Submit answers" : "Fill in all 3"}
    </FooterButton>
  ) : null

  return (
    <Screen status={status(view, "Answer")} timer={{ name: "answer", graceMs: ANSWER_GRACE_MS }} board={<BankBanner />} footer={footer}>
      {me && mine ? (
        <WaitingNote />
      ) : (
        g.prompts.map((p, i) => (
          <div key={i} style={{ marginBottom: 18 }}>
            <PromptHeader prompt={p} />
            {me && (
              <div style={{ marginTop: 8 }}>
                <TextEntry value={shrugs[i] ? "" : drafts[i]} onChange={v => setDrafts(d => d.map((x, j) => (j === i ? v : x)))}
                  placeholder={shrugs[i] ? "Shrugging…" : `Answer starting with ${p.letter}…`} maxLength={60} disabled={shrugs[i]} />
                {/* Shrug sits under its box, not at the right edge */}
                <button aria-label="No idea, shrug" aria-pressed={shrugs[i]} onClick={() => setShrugs(s => s.map((x, j) => (j === i ? !x : x)))}
                  style={{ marginTop: 6, padding: "8px 12px", background: shrugs[i] ? theme.btn : theme.input, color: shrugs[i] ? theme.btnText : theme.onInput, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy }}>
                  {SHRUG} {shrugs[i] ? "Shrugging" : "No idea"}
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </Screen>
  )
}
