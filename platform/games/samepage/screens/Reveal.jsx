// Every answer, per prompt. The room counts matches aloud on the shared
// steppers, then anyone submits.
import { useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { ConfirmModal } from "../../../app/components/Modal.jsx"
import { maxMatch } from "../game.js"
import { status, PromptHeader, BankBanner } from "./parts.jsx"
import { Note } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"

const plural = n => `${n} match${n === 1 ? "" : "es"}`

export default function Reveal() {
  const { view, act, theme, me, toast, nameOf } = useRoomCtx()
  const [confirming, setConfirming] = useState(false)
  const g = view.game
  // A tap counts from the value you last tapped until the room answers, so a
  // quick double tap on + goes 0 → 2 → 3, not 2 twice. (The room's new view
  // arrives before its reply, so dropping the tapped value then is safe.)
  const [tapped, setTapped] = useState({})
  const taps = useRef({})
  const countOf = i => tapped[i] ?? g.counts[i]
  const counts = g.counts.map((_, i) => countOf(i))
  const total = counts.reduce((a, b) => a + b, 0)
  const shortfall = Math.max(0, g.target - total)
  function step(i, next) {
    const n = (taps.current[i] ?? 0) + 1
    taps.current[i] = n
    setTapped(t => ({ ...t, [i]: next }))
    act("setMatchCount", { index: i, value: next })
      .catch(e => toast(e.message))
      .finally(() => { if (taps.current[i] === n) setTapped(({ [i]: _, ...rest }) => rest) })
  }

  const footer = me ? (
    <FooterButton onClick={async () => setConfirming(true)}>
      {total > 0 ? `Submit ${plural(total)}` : "Submit no matches"}
    </FooterButton>
  ) : null

  return (
    <Screen status={status(view, "Reveal")} board={<BankBanner />} footer={footer}>
      <Note>For each prompt, count how many answers matched each other, then submit.</Note>
      {g.prompts.map((p, i) => {
        const count = counts[i]
        const max = maxMatch(g, i)
        const on = count > 0
        const btn = { width: 40, height: 40, background: "#FFFFFF", color: theme.ink, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }
        return (
          <div key={i} data-testid="prompt" style={{ background: theme.panel, marginBottom: 14 }}>
            <PromptHeader prompt={p} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "12px 14px" }}>
              {Object.entries(g.answers).map(([id, texts]) => (
                <div key={id} style={{ background: "#fff", borderRadius: 14, padding: "8px 14px" }}>
                  <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, color: theme.ink, lineHeight: 1.15 }}>{texts[i]}</div>
                  <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, color: theme.ink, opacity: OPACITY.muted, marginTop: 1 }}>{nameOf(id)}</div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, padding: "10px 14px", background: on ? theme.btn : theme.input }}>
              <button onClick={() => step(i, count <= 2 ? 0 : count - 1)} disabled={!me || count === 0} aria-label={`Fewer matches for ${p.text}`} style={btn}>−</button>
              <div data-testid="match-count" style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.black, color: on ? theme.btnText : theme.ink, minWidth: 100, textAlign: "center" }}>
                {count === 0 ? (max === 0 ? "No answers to match" : "None") : `${count} matched`}
              </div>
              <button onClick={() => step(i, count === 0 ? 2 : count + 1)} disabled={!me || (count === 0 ? 2 : count + 1) > max} aria-label={`More matches for ${p.text}`} style={btn}>+</button>
            </div>
          </div>
        )
      })}
      {confirming && (
        <ConfirmModal theme={theme}
          title={total > 0 ? `Confirm ${plural(total)}?` : "No matches this round?"}
          body={shortfall > 0 ? `You'll spend ${shortfall} banked match${shortfall === 1 ? "" : "es"} to continue, and if the bank runs out, the game ends.` : null}
          confirmLabel="Confirm matches"
          onConfirm={() => act("resolveRound")}
          onCancel={() => setConfirming(false)} />
      )}
    </Screen>
  )
}
