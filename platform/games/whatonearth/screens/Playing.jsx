// An attempt. The Earthlings see the word and the translator card and say
// a phrase as a clue, each word beginning with the card's next letter, in
// order;
// the Aliens see the card and guess out
// loud. Got it! (or the clock running out) asks the Earthlings who figured
// it out.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText, FooterRows } from "../../../app/components/Footer.jsx"
import { Modal, ConfirmModal, ModalButtons, modalStyle } from "../../../app/components/Modal.jsx"
import { Title, Lead, Label, Big, Note, PickRow, PickList } from "../../../app/components/kit.jsx"
import { listNames } from "../../../app/lib/names.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, FOOTER_H } from "../../../app/components/styles.js"
import { Page, Letters, useRoles } from "./parts.jsx"
import { pointsFor } from "../game.js"

// Pick who figured it out, then confirm what that's worth.
function WhoGotIt({ title, onClose, onDone }) {
  const { view, act, theme, nameOf } = useRoomCtx()
  const { aliens, earthlings } = useRoles()
  const [pick, setPick] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const g = view.game
  const pts = pointsFor(g.attempt)

  async function confirm() {
    setBusy(true)
    setError("")
    try {
      await act("award", { alien: pick })
      onDone?.()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  if (pick === undefined) {
    return (
      <PickList mb={0}>
        <Lead mb={4}>{title}</Lead>
        {aliens.map(id => <PickRow key={id} testId="alien" onClick={() => setPick(id)}>{nameOf(id)}</PickRow>)}
        <PickRow testId="no-one" onClick={() => setPick(null)}>No one</PickRow>
        {onClose && <button onClick={onClose} style={modalStyle.cancel}>Cancel</button>}
      </PickList>
    )
  }
  const next = g.attempt < 3 ? `On to attempt ${g.attempt + 1}.` : "On to the next round."
  return (
    <div data-testid="award-confirm" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <Lead mb={0}>{pick ? "Award points?" : "No one guessed correctly?"}</Lead>
      {pick
        ? <PickList mb={0}>{[...earthlings, pick].map(id => <PickRow key={id} selected disabled tag={`+${pts}`}>{nameOf(id)}</PickRow>)}</PickList>
        : <Note mb={0}>No points this attempt. {next}</Note>}
      {error && <Note mb={0}>{error}</Note>}
      <ModalButtons theme={theme} onCancel={() => setPick(undefined)} cancelLabel="Back"
        actions={[{ label: busy ? "Loading…" : "Confirm", onClick: confirm, disabled: busy }]} />
    </div>
  )
}

export default function Playing() {
  const { view, act, theme, nameOf } = useRoomCtx()
  const g = view.game
  const { isEarthling, earthlingNames } = useRoles()
  const [gotIt, setGotIt] = useState(false)
  const [ending, setEnding] = useState(false)
  const [swapping, setSwapping] = useState(false)
  const c = useCountdown("attempt")
  const timed = view.settings.turnSeconds > 0 || !!view.timers.attempt

  const turn = isEarthling
    ? { color: theme.accent, ink: theme.onAccent, who: "Earthling", what: "Say a phrase as a clue. Each word begins with the card's next letter, in order." }
    : { color: theme.panel, who: "Alien", what: view.me ? "Guess the word or phrase out loud" : `${earthlingNames} are giving clues` }

  let footer = null
  if (isEarthling && !g.timeUp) {
    footer = (
      <FooterRows
        top={<FooterButton onClick={async () => setGotIt(true)}>Got it!</FooterButton>}
        bottom={<FooterButton small variant="secondary" onClick={async () => setEnding(true)}>End early</FooterButton>} />
    )
  } else if (isEarthling) {
    footer = <FooterText>Pick who figured it out</FooterText>
  } else if (g.timeUp) {
    footer = <FooterText>Waiting for the Earthlings</FooterText>
  }

  return (
    <Page footer={footer} footerH={isEarthling && !g.timeUp ? FOOTER_H * 2 : FOOTER_H} turn={turn} timer={{ name: "attempt" }} pausable={isEarthling && !!view.timers.attempt}>
      <Label>Attempt {g.attempt} of 3 · {earthlingNames}</Label>
      {isEarthling && g.word && (
        <div style={{ marginBottom: 20 }}>
          <Big testId="word">{g.word}</Big>
          {g.attempt === 1 && !g.swapUsed && !g.timeUp && (
            <button data-testid="new-word" onClick={() => setSwapping(true)}
              style={{ marginTop: 10, background: theme.panel, color: theme.onPanel, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, padding: "8px 14px" }}>
              New word
            </button>
          )}
        </div>
      )}
      {g.letters && <Letters letters={g.letters} />}
      {timed && c && !g.timeUp && (
        <div data-testid="seconds" style={{ fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, opacity: OPACITY.moderate, textAlign: "center", marginBottom: 16 }}>{Math.ceil(c.ms / 1000)}</div>
      )}
      {g.timeUp && (isEarthling
        ? <WhoGotIt title={timed ? "Time's up! Did anyone figure it out?" : "Did anyone figure it out?"} />
        : <Title testId="time-up" note={`${earthlingNames} are saying who got it.`}>{timed ? "Time's up!" : "Attempt over"}</Title>)}

      {gotIt && !g.timeUp && (
        <Modal theme={theme} onClose={() => setGotIt(false)} testId="got-it">
          <WhoGotIt title="Who figured it out?" onClose={() => setGotIt(false)} onDone={() => setGotIt(false)} />
        </Modal>
      )}
      {ending && (
        <ConfirmModal theme={theme} title="End this attempt early?" body="The clock stops, then you say whether anyone figured it out."
          confirmLabel="End early" onCancel={() => setEnding(false)}
          onConfirm={async () => { await act("endEarly"); setEnding(false) }} />
      )}
      {swapping && (
        <ConfirmModal theme={theme} title="Get a new word?" body="You can only do this once per round, on the first attempt. The clock starts again."
          confirmLabel="Get new word" onCancel={() => setSwapping(false)}
          onConfirm={async () => { await act("newWord"); setSwapping(false) }} />
      )}
    </Page>
  )
}
