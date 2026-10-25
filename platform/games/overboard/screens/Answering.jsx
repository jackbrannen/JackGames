// A reference sheet and a reaction pad: everyone answers out loud, shallow
// to deep. Reactions float up on every phone (live messages, never saved)
// and the tallies are sent every few seconds for the end screen. The game
// ends once half the room taps End game.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { ConfirmModal } from "../../../app/components/Modal.jsx"
import { Title } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { REACTIONS } from "../game.js"
import { Page, DepthTag, tier, useCards } from "./parts.jsx"

const LIVE_EVERY_MS = 250      // this phone's presses, coalesced into one live message
const SAVE_EVERY_MS = 2500     // tallies sent to the room
const FLOAT_MS = 1000
const MAX_FLOATS = 40
const MAX_FLOATS_PER_MESSAGE = 6

const FLOAT_CSS = "@keyframes obFloatUp { 0% { opacity: 1; transform: translate(-50%, 0) scale(1); } 100% { opacity: 0; transform: translate(-50%, -90px) scale(1.3); } }"

function useReactions() {
  const { conn, act } = useRoomCtx()
  const [floats, setFloats] = useState([])
  const n = useRef(0)
  const toSend = useRef({})      // answerer -> emoji -> presses not yet live
  const toSave = useRef({})      // answerer -> emoji -> presses not yet saved
  const liveTimer = useRef(null)

  function spawn(target, emoji, count) {
    const items = Array.from({ length: Math.max(1, Math.min(count, MAX_FLOATS_PER_MESSAGE)) }, (_, i) => ({
      id: ++n.current, target, emoji, dx: Math.round(Math.random() * 36 - 18), delay: i * 60,
    }))
    setFloats(f => [...f, ...items].slice(-MAX_FLOATS))
    setTimeout(() => setFloats(f => f.filter(x => !items.includes(x))), FLOAT_MS + items.length * 60)
  }

  useEffect(() => conn.onEvent(msg => {
    if (msg.t !== "live" || !Array.isArray(msg.data?.react)) return
    for (const { t, e, c } of msg.data.react) spawn(t, e, c)
  }), [conn])

  function save() {
    const counts = toSave.current
    if (!Object.keys(counts).length) return Promise.resolve()
    toSave.current = {}
    return act("react", { counts }).catch(() => {
      for (const [t, row] of Object.entries(counts)) for (const [e, c] of Object.entries(row)) bump(toSave.current, t, e, c)
    })
  }
  useEffect(() => {
    const id = setInterval(save, SAVE_EVERY_MS)
    return () => clearInterval(id)
  }, [])

  function press(target, emoji) {
    spawn(target, emoji, 1)
    bump(toSave.current, target, emoji, 1)
    bump(toSend.current, target, emoji, 1)
    if (liveTimer.current) return
    liveTimer.current = setTimeout(() => {
      liveTimer.current = null
      const react = Object.entries(toSend.current).flatMap(([t, row]) => Object.entries(row).map(([e, c]) => ({ t, e, c })))
      toSend.current = {}
      if (react.length) conn.live({ react })
    }, LIVE_EVERY_MS)
  }
  return { floats, press, save }
}

function bump(obj, t, e, c) {
  const row = (obj[t] ??= {})
  row[e] = (row[e] ?? 0) + c
}

export default function Answering() {
  const { view, act, theme, nameOf } = useRoomCtx()
  const cards = useCards()
  const { floats, press, save } = useReactions()
  const [confirming, setConfirming] = useState(false)
  const voted = !!view.me && !!view.gate?.readyIds.includes(view.me)
  const left = view.gate ? Math.max(0, view.gate.needed - view.gate.done) : 0

  const footer = !view.me ? null : voted
    ? <FooterText>Ending once {left} more {left === 1 ? "taps" : "tap"} End game</FooterText>
    : <FooterButton variant="secondary" onClick={async () => setConfirming(true)}>End game</FooterButton>

  return (
    <Page label="Answer up" footer={footer}>
      <style>{FLOAT_CSS}</style>
      <Title note="Go around the room, shallow to deep. React as much as you want.">Answer up</Title>
      {cards.map((c, i) => {
        const t = tier(c.depth)
        const header = i === 0 || cards[i - 1].depth !== c.depth
        return (
          <div key={c.answerer}>
            {header && <div style={{ margin: i === 0 ? "0 0 12px" : "28px 0 12px" }}><DepthTag depth={c.depth} /></div>}
            <div data-testid="card" style={{ background: theme.mid, borderLeft: `5px solid ${t.onDark}`, padding: "18px 18px 10px", marginBottom: 10 }}>
              <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.black, color: t.onDark, marginBottom: 8 }}>
                {nameOf(c.answerer)}{c.answerer === view.me && <span style={{ opacity: OPACITY.moderate, fontWeight: FONT_WEIGHT.bold }}> · you</span>}
              </div>
              <div style={{ fontSize: FONT_SIZE.heading + 2, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.35, marginBottom: 14, overflowWrap: "anywhere" }}>{c.question}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {REACTIONS.map(e => (
                  <button key={e} data-testid="react" aria-label={`React ${e}`} onClick={() => press(c.answerer, e)}
                    style={{ position: "relative", background: "transparent", padding: "6px 8px", fontSize: FONT_SIZE.headingLg, lineHeight: 1, overflow: "visible" }}>
                    {e}
                    {floats.filter(f => f.target === c.answerer && f.emoji === e).map(f => (
                      <span key={f.id} aria-hidden="true" style={{ position: "absolute", left: `calc(50% + ${f.dx}px)`, bottom: "100%", fontSize: FONT_SIZE.headingLg, pointerEvents: "none", animation: `obFloatUp ${FLOAT_MS}ms ease-out ${f.delay}ms both` }}>{f.emoji}</span>
                    ))}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )
      })}
      {confirming && (
        <ConfirmModal theme={theme} title="End the game?" danger confirmLabel="Yes, end game"
          body="Has everyone answered? The game ends once half the room taps End game."
          onCancel={() => setConfirming(false)}
          onConfirm={async () => { await save(); await act("ready"); setConfirming(false) }} />
      )}
    </Page>
  )
}
