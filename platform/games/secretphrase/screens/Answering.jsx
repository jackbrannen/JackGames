// A turn: the first answerer, then the second, each slip the phrase into
// their spoken answer against their own timer; then the official guesser
// makes their guess out loud and reveals the phrase.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { ConfirmModal } from "../../../app/components/Modal.jsx"
import { Lead, Label, Big, Note, Name } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, RED, ON_RED } from "../../../app/components/styles.js"
import { Page, Phrase, useTeam } from "./parts.jsx"

function Answerers() {
  const { view, theme, nameOf } = useRoomCtx()
  const g = view.game
  const firstUp = g.step === "primaryWait" || g.step === "primary"
  const secondUp = g.step === "primaryDone" || g.step === "secondary"
  const cell = (label, id, on) => (
    <div style={{ background: on ? theme.accent : theme.mid, color: on ? theme.onAccent : theme.onMid, padding: "12px 14px", minWidth: 0 }}>
      <Label mb={4}>{label}</Label>
      <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black, overflowWrap: "anywhere" }}>{nameOf(id)}</div>
    </div>
  )
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 20 }}>
      {cell("First answerer", g.turn.primary, firstUp)}
      {cell("Second answerer", g.turn.secondary, secondUp)}
    </div>
  )
}

function Guesser() {
  const { view, theme, nameOf } = useRoomCtx()
  return (
    <div data-testid="guesser" style={{ background: theme.dark, padding: "14px 16px", marginBottom: 6 }}>
      <Label mb={4}>Official guesser</Label>
      <Big>{nameOf(view.game.turn.guesser)}</Big>
      <Note mb={0}>Can consult their team.</Note>
    </div>
  )
}

export default function Answering() {
  const { view, act, theme, nameOf } = useRoomCtx()
  const { label, color } = useTeam()
  const [guessing, setGuessing] = useState(false)
  const g = view.game
  const t = g.turn
  const me = view.me
  const secs = view.settings.answerSeconds
  const myTeam = view.players.find(p => p.id === me)?.team
  const phraseTeam = myTeam === t.team
  const timesUp = g.step === "primaryDone" || g.step === "secondaryDone"
  const running = g.step === "primary" || g.step === "secondary"
  const current = g.step === "primaryWait" || g.step === "primary" ? t.primary : t.secondary

  const turnLine = myTeam
    ? { color: color(myTeam), who: `${label(myTeam)}`, what: phraseTeam ? "You know the secret phrase" : "You're guessing the secret phrase" }
    : { color: color(t.team), who: `${label(t.team)}' phrase`, what: `${label(t.team === "boys" ? "girls" : "boys")} are guessing` }

  // What this phone is told to do right now (SecretPhrase/ui-text.md).
  let line = null
  if (me === t.primary) {
    line = g.step === "primaryWait" ? "Tap Start when you're ready to answer using the secret phrase."
      : g.step === "primary" ? "You have to use this secret phrase in your answer."
      : g.step === "secondaryDone" ? "Nice work!" : <>Nice work! Waiting for <Name>{nameOf(t.secondary)}</Name> now.</>
  } else if (me === t.secondary) {
    line = g.step === "primaryWait" || g.step === "primary" ? <>Waiting for <Name>{nameOf(t.primary)}</Name> to answer…</>
      : g.step === "primaryDone" ? "Tap Start when you're ready to answer using the secret phrase."
      : g.step === "secondary" ? "You have to use this secret phrase in your answer." : "Nice work!"
  } else if (me === t.guesser) {
    line = g.step === "primaryWait" ? <>Come up with a question <Name>{nameOf(t.primary)}</Name> has to answer using the secret phrase.</>
      : g.step === "primaryDone" ? <>Get ready to ask <Name>{nameOf(t.secondary)}</Name> the same question.</>
      : g.step === "secondaryDone" ? (g.guessOpen ? "Make your official guess out loud." : "Get ready to make your guess.") : null
  } else if (phraseTeam) {
    line = g.step === "secondaryDone" ? <><Name>{nameOf(t.guesser)}</Name> is about to guess.</> : <>Waiting for <Name>{nameOf(current)}</Name> to answer…</>
  } else if (me) {
    line = <><Name>{nameOf(t.guesser)}</Name> is asking the questions this turn.</>
  }

  let footer = null
  const startable = (g.step === "primaryWait" && me === t.primary) || (g.step === "primaryDone" && me === t.secondary)
  if (startable) footer = <FooterButton onClick={() => act("startAnswer")}>Start my answer ({secs} seconds)</FooterButton>
  else if (running && (me === t.primary || me === t.secondary)) footer = <FooterButton variant="secondary" onClick={() => act("endAnswer")}>Done answering</FooterButton>
  else if (me === t.guesser && g.guessOpen) footer = <FooterButton onClick={async () => setGuessing(true)}>Guess the phrase</FooterButton>

  return (
    <Page turn={turnLine} timer={{ name: "answer" }} footer={footer}>
      {timesUp && (
        <div data-testid="times-up" style={{ background: RED, color: ON_RED, margin: "-24px -24px 20px", padding: "12px 24px", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }}>⏰ Time's up!</div>
      )}
      {g.phrase && <Phrase />}
      {line && <Lead>{line}</Lead>}
      <Guesser />
      <Answerers />
      {guessing && (
        <ConfirmModal theme={theme} title="Make your official guess" confirmLabel="Reveal secret phrase"
          body="This is the moment to say your final guess out loud. Don't reveal the phrase until your guess is official."
          onCancel={() => setGuessing(false)}
          onConfirm={async () => { await act("revealPhrase"); setGuessing(false) }} />
      )}
    </Page>
  )
}
