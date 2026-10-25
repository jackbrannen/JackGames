// Everyone writes one question, a hint and how deep it goes.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import RandomIdeas from "../../../app/components/RandomIdeas.jsx"
import { Title, Note, Label, WaitingNote } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { Page, TIERS, tier } from "./parts.jsx"

// A native range thumb never reaches the track's ends: its travel is inset
// by its own radius. Ticks and labels use the same inset so they sit under
// the thumb at every stop.
const THUMB = 34
const stopLeft = i => `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${i / (TIERS.length - 1)})`

const SLIDER_CSS = `
input[type="range"].ob-depth { -webkit-appearance: none; appearance: none; width: 100%; height: ${THUMB}px; background: transparent; touch-action: none; }
input[type="range"].ob-depth::-webkit-slider-runnable-track { height: 10px; background: var(--ob-track); border-radius: 5px; }
input[type="range"].ob-depth::-webkit-slider-thumb { -webkit-appearance: none; box-sizing: border-box; width: ${THUMB}px; height: ${THUMB}px; margin-top: -12px; border-radius: 50%; background: var(--ob-depth); border: 3px solid #FFFFFF; }
input[type="range"].ob-depth::-moz-range-track { height: 10px; background: var(--ob-track); border-radius: 5px; }
input[type="range"].ob-depth::-moz-range-thumb { box-sizing: border-box; width: ${THUMB}px; height: ${THUMB}px; border-radius: 50%; background: var(--ob-depth); border: 3px solid #FFFFFF; }
`

function DepthSlider({ depth, onChange }) {
  const { theme } = useRoomCtx()
  return (
    <div style={{ padding: "0 8px" }}>
      <style>{SLIDER_CSS}</style>
      <input className="ob-depth" type="range" min={1} max={TIERS.length} step={1} value={depth} aria-label="How deep does it go?"
        onChange={e => onChange(parseInt(e.target.value, 10))}
        style={{ "--ob-depth": tier(depth).bg, "--ob-track": theme.wl }} />
      <div style={{ position: "relative", height: 10, marginTop: 2 }}>
        {TIERS.map((t, i) => (
          <div key={t.label} style={{ position: "absolute", left: stopLeft(i), transform: "translateX(-50%)", width: 3, height: 10, borderRadius: 2, background: depth === i + 1 ? t.onDark : theme.wl }} />
        ))}
      </div>
      <div style={{ position: "relative", height: 40, marginTop: 6 }}>
        {TIERS.map((t, i) => {
          const on = depth === i + 1
          return (
            <button key={t.label} onClick={() => onChange(i + 1)} data-testid="depth-stop"
              style={{ position: "absolute", left: stopLeft(i), transform: "translateX(-50%)", background: "transparent", color: on ? t.onDark : "#FFFFFF", opacity: on ? 1 : OPACITY.muted, fontSize: FONT_SIZE.min, fontWeight: on ? FONT_WEIGHT.black : FONT_WEIGHT.bold, lineHeight: 1.3, whiteSpace: "nowrap", padding: 0 }}>
              {t.label.split(" ").map(w => <div key={w}>{w}</div>)}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function Writing() {
  const { view, act, me } = useRoomCtx()
  const g = view.game
  const [question, setQuestion] = useState("")
  const [hint, setHint] = useState("")
  const [depth, setDepth] = useState(1)
  // Dummy Game: prefill with a random idea (never submitted).
  const filled = useRef(false)
  useEffect(() => {
    if (!view.isDummy || !me || filled.current) return
    filled.current = true
    act("idea").then(({ idea }) => { setQuestion(`What's your hottest take on ${idea}?`); setHint(idea) }).catch(() => {})
  }, [view.isDummy, me])

  if (me && g.mine) {
    return (
      <Page label="Write a question" footer={null}>
        <Title>Locked in</Title>
        <WaitingNote />
      </Page>
    )
  }
  const t = tier(depth)
  const footer = me
    ? <FooterButton onClick={() => act("submitQuestion", { question, hint, depth })} disabled={!question.trim() || !hint.trim()}>Lock it in</FooterButton>
    : null
  return (
    <Page label="Write a question" footer={footer}>
      <Title note="Someone else will answer it out loud. Authors are never revealed.">Write your question</Title>
      {me && (
        <>
          <Label>Your question</Label>
          <TextEntry value={question} onChange={setQuestion} multiline maxLength={280} placeholder="What's something you've changed your mind about?" tint={t} />
          <div style={{ marginTop: 8, marginBottom: 24 }}><RandomIdeas /></div>
          <Label>Hint</Label>
          <Note mb={8}>A word or two about the topic. This is all anyone sees when the questions get handed out, so don't give the answer away.</Note>
          <TextEntry value={hint} onChange={setHint} maxLength={40} placeholder="changing your mind" />
          <div style={{ marginTop: 24 }}><Label mb={12}>How deep does it go?</Label></div>
          <DepthSlider depth={depth} onChange={setDepth} />
        </>
      )}
    </Page>
  )
}
