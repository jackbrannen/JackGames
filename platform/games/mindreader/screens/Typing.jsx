// The countdown, then the race: the base word, a text box that stays open so
// words go in one after another, and your own list. The countdown is the same
// screen, so an iPhone keyboard opened during it stays up when the word lands
// (iPhones only open a keyboard on a tap).
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import { useReportTyping } from "../../../app/room/typing.js"
import useDummyFill from "../../../app/room/useDummyFill.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText, useKeyboardUp } from "../../../app/components/Footer.jsx"
import { Label, Note, Section, WaitingNote, Name } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { status, BaseWord, bigLine, Word } from "./parts.jsx"

const AUTOCORRECT_KEY = "mindreader:autocorrect"
const loadAutocorrect = () => { try { return localStorage.getItem(AUTOCORRECT_KEY) !== "off" } catch { return true } }

function AutocorrectSwitch({ on, onChange }) {
  const { theme } = useRoomCtx()
  return (
    <button role="switch" aria-checked={on} onPointerDown={e => e.preventDefault()} onClick={() => onChange(!on)}
      style={{ display: "flex", alignItems: "center", gap: 8, background: "transparent", color: theme.ink, padding: "4px 0", marginBottom: 12, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold }}>
      <span style={{ width: 34, height: 20, borderRadius: 10, background: on ? theme.dark : theme.panel, position: "relative", flexShrink: 0 }}>
        <span style={{ position: "absolute", top: 3, left: on ? 17 : 3, width: 14, height: 14, borderRadius: "50%", background: on ? theme.accent : theme.dark, transition: "left 150ms" }} />
      </span>
      Autocorrect
    </button>
  )
}

export default function Typing() {
  const { view, act, me, nameOf, theme, toast } = useRoomCtx()
  const g = view.game
  const typing = useReportTyping()
  const keyboardUp = useKeyboardUp()
  const [draft, setDraft] = useState("")
  const [autocorrect, setAutocorrect] = useState(loadAutocorrect)
  const input = useRef(null)
  const ready = useCountdown("countdown")
  const clock = useCountdown("type")
  const timeUp = !!clock && clock.ms <= 0
  const over = useRef(false)   // a word that crossed the buzzer is dropped without a fuss
  over.current = timeUp
  const isDone = g.done.includes(view.me)
  const canType = !!me && !isDone && !timeUp
  useDummyFill(me && !isDone ? g.ri : null, setDraft)

  useEffect(() => { input.current?.focus({ preventScroll: true }) }, [])

  // The box clears at once, so the next word never waits for the last one.
  // Only words you send count: whatever is in the box at time up stays there.
  async function add() {
    const text = draft.trim()
    if (!text || !g.open || !canType) return
    setDraft("")
    try { await act("addWord", { text }) } catch (e) { if (!over.current) toast(e.message) }
  }
  async function done() {
    await add()
    await act("finishTyping")
  }
  function setAuto(on) {
    setAutocorrect(on)
    try { localStorage.setItem(AUTOCORRECT_KEY, on ? "on" : "off") } catch {}
  }

  const doneButton = <FooterButton onClick={done} disabled={!g.open}>Done</FooterButton>
  const footer = !canType ? (timeUp && me && !isDone ? <FooterText>Time's up</FooterText> : null) : doneButton

  return (
    <Screen status={status(view)} timer={g.open ? { name: "type" } : undefined} pausable footer={footer} hideWaiting={!!me && !isDone}>
      {/* The timer bar's height, so nothing moves when it appears. */}
      {!g.open && <div style={{ height: 8 }} />}
      {canType && <AutocorrectSwitch on={autocorrect} onChange={setAuto} />}
      {g.open
        ? <BaseWord label="What goes with" word={g.base} mb={12} />
        : (
          <div style={{ marginBottom: 12 }}>
            <Label>{g.pickedBy ? <><Name>{nameOf(g.pickedBy)}</Name> picked the next word</> : "Get ready…"}</Label>
            <div data-testid="countdown" style={{ ...bigLine, fontSize: FONT_SIZE.card, fontWeight: FONT_WEIGHT.black, lineHeight: 1.1 }}>{Math.max(1, Math.ceil((ready?.ms ?? 0) / 1000))}</div>
          </div>
        )}
      {!me && <Note>Everyone is typing words that go with this one.</Note>}
      {isDone && <WaitingNote />}
      {me && !isDone && (
        <>
          <form onSubmit={e => { e.preventDefault(); add() }} style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            <input ref={input} type="text" value={draft} maxLength={40} placeholder="Type a word…" aria-label="Type a word" enterKeyHint="send"
              autoCapitalize="none" autoComplete="off" autoCorrect={autocorrect ? "on" : "off"} spellCheck={autocorrect} readOnly={timeUp}
              onChange={e => { setDraft(e.target.value); typing() }}
              style={{ flex: 1, minWidth: 0, background: theme.input, color: theme.onInput, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.bold, padding: "14px 16px" }} />
            {/* Keeping the press off the button keeps the keyboard open. */}
            <button type="submit" onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()} disabled={!g.open || !draft.trim() || timeUp}
              style={{ background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, padding: "0 20px", flexShrink: 0 }}>Add</button>
          </form>
          {/* Under the box, so the box stays put when the word lands. */}
          {!g.open && <Note>Tap the box now to open your keyboard.</Note>}
          {/* The footer steps aside for the keyboard, so Done comes up here. */}
          {keyboardUp && canType && <div style={{ display: "flex", height: 44, marginBottom: 8 }}>{doneButton}</div>}
        </>
      )}
      {g.mine.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <Section>Your words ({g.mine.length})</Section>
          <div data-testid="my-words" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {[...g.mine].reverse().map((w, i) => (
              <Word key={g.mine.length - i} small text={w} n={0} />
            ))}
          </div>
        </div>
      )}
    </Screen>
  )
}
