// Reverse Charades' screens: the turn about to start, then the turn from
// four seats: the guesser (no clue), the controller (the clue, Correct and
// Skip), the rest of the playing side (the clue, act it out), and the
// other side (watch).
import { TeamTally } from "../../../app/components/Recap.jsx"
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterRows } from "../../../app/components/Footer.jsx"
import { ConfirmModal } from "../../../app/components/Modal.jsx"
import ClueCard from "../../../app/components/ClueCard.jsx"
import { Lead, Note, Label, Big, Section, ScoreChip, Name } from "../../../app/components/kit.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, FOOTER_H } from "../../../app/components/styles.js"
import { SIDES, SIDE_NAME, STYLES } from "../game.js"

function Scores() {
  const { view, def, theme } = useRoomCtx()
  return SIDES.map(t => <ScoreChip key={t} color={teamColor(def, theme, t)}>{SIDE_NAME[t]} {view.game.scores[t]}</ScoreChip>)
}

function useTurn() {
  const { view, def, theme, nameOf } = useRoomCtx()
  const g = view.game
  return {
    g,
    amGuesser: !!view.me && view.me === g.guesser,
    amController: !!view.me && view.me === g.controller,
    onSide: !!view.me && g.side.includes(view.me),
    color: teamColor(def, theme, g.team),
    side: SIDE_NAME[g.team],
    guesser: nameOf(g.guesser),
    controller: nameOf(g.controller),
  }
}

function Page({ turn, footer, footerH, timer, pausable, children }) {
  const { view } = useRoomCtx()
  return (
    <Screen status={{ label: `Round ${view.game.round} of ${view.settings.rounds} · ${view.game.left} left`, right: <Scores /> }}
      turn={turn} timer={timer} pausable={pausable} footer={footer} footerH={footerH}>
      {children}
    </Screen>
  )
}

function Style() {
  const { view } = useRoomCtx()
  const s = STYLES[view.settings.style]
  return <Note>{s.name}: {s.about}</Note>
}

export function Start() {
  const { act } = useRoomCtx()
  const { g, amGuesser, amController, onSide, color, side, guesser, controller } = useTurn()
  const last = g.last
  return (
    <Page turn={{ color, who: `${side}' turn`, what: amGuesser ? "You're guessing" : amController ? "You control the clues" : onSide ? "Act it out" : "Watch" }}
      footer={amGuesser ? <FooterButton onClick={() => act("startTurn")}>Start turn</FooterButton> : null}>
      {last && <Note>{SIDE_NAME[last.team]} got {last.got} right last turn{last.skips ? ` (${last.skips} skipped)` : ""}.</Note>}
      {amGuesser
        ? <><Big testId="your-turn" mb={10}>You're guessing</Big><Lead>Your side acts out each clue; shout guesses until you get it. Tap Start turn when you're facing them.</Lead></>
        : (
          <>
            <Label>Guessing</Label>
            <Big testId="guesser" mb={14}>{guesser}</Big>
            <Lead>{amController ? "You control the clues: tap Correct or Skip as your side goes." : <><Name>{controller}</Name> controls the clues.</>}</Lead>
          </>
        )}
      <Style />
    </Page>
  )
}

export function Playing() {
  const { view, act, theme } = useRoomCtx()
  const { g, amGuesser, amController, onSide, color, side, guesser, controller } = useTurn()
  const [ending, setEnding] = useState(false)
  const c = useCountdown("turn")
  const limit = view.settings.skipLimit
  const canSkip = g.left > 1 && (limit === 0 || g.skips < limit)
  const skipLabel = `Skip${view.settings.skipPenalty ? " (−1)" : ""}${limit ? ` · ${g.skips}/${limit}` : ""}`
  const endBtn = <FooterButton small variant="secondary" onClick={async () => setEnding(true)}>End early</FooterButton>

  let footer = null
  let footerH = FOOTER_H
  if (amController && g.clue) {
    footer = (
      <FooterRows
        top={<FooterButton bg={theme.good} textColor="#FFFFFF" onClick={() => act("correct", { clue: g.clue.id })}>✓ Correct</FooterButton>}
        bottom={<div style={{ display: "flex", gap: 4, width: "100%" }}><FooterButton small variant="secondary" disabled={!canSkip} onClick={() => act("skip", { clue: g.clue.id })}>{skipLabel}</FooterButton>{endBtn}</div>} />
    )
    footerH = FOOTER_H * 2
  } else if (onSide) {
    footer = endBtn
  }
  const what = amGuesser ? "Guess the word!" : amController ? "Act it out!" : onSide ? `Act it out for ${guesser}!` : `Guessing: ${guesser}`

  return (
    <Page turn={{ color, who: `${side}' turn`, what }} timer={{ name: "turn" }} pausable={onSide} footer={footer} footerH={footerH}>
      {c && <div data-testid="seconds" style={{ fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, textAlign: "center", marginBottom: 12, opacity: OPACITY.normal }}>{Math.ceil(c.ms / 1000)}</div>}
      {amGuesser && (
        <>
          <Big testId="guess-it" mb={10}>Guess the word!</Big>
          <Lead>{g.got} correct so far.</Lead>
        </>
      )}
      {!amGuesser && onSide && g.clue && (
        <>
          <div data-testid="clue">
            <ClueCard clue={g.clue} last={g.left === 1} canSkip={canSkip} swipe={amController}
              onCorrect={() => act("correct", { clue: g.clue.id })} onSkip={() => act("skip", { clue: g.clue.id })} />
          </div>
          <Note>{amController ? `${g.left} left in the bowl · ${g.got} correct this turn.` : <><Name>{controller}</Name> has the controls.</>}</Note>
          <Style />
        </>
      )}
      {!onSide && (
        <>
          <Label>Guessing</Label>
          <Big testId="guesser" mb={10}>{guesser}</Big>
          <Lead>Don't give it away. Your turn is coming.</Lead>
          <Note>{g.got} correct so far this turn.</Note>
        </>
      )}
      {ending && (
        <ConfirmModal theme={theme} title="End this turn early?" body="The clock stops and the turn passes to the other side."
          confirmLabel="End turn" onCancel={() => setEnding(false)}
          onConfirm={async () => { await act("endEarly"); setEnding(false) }} />
      )}
    </Page>
  )
}

// Under the winner: a note when one side had an extra turn, then every clue.
export function EndExtra() {
  const { view, theme, nameOf } = useRoomCtx()
  const g = view.game
  if (!g?.clues) return null
  const [a, b] = SIDES
  const more = g.turns[a] > g.turns[b] ? a : g.turns[b] > g.turns[a] ? b : null
  const by = {}
  for (const c of g.clues) (by[c.by] ??= []).push(c)
  const rounds = Object.entries(g.tally ?? {}).map(([n, points]) => ({ label: `Round ${n}`, points }))
  return (
    <div style={{ marginTop: 20 }}>
      {more && <Note>Note: {SIDE_NAME[more]} had one more turn than {SIDE_NAME[more === a ? b : a]}.</Note>}
      <TeamTally rounds={rounds} />
      <div style={{ height: 28 }} />
      <Section>All clues</Section>
      {Object.entries(by).map(([id, list]) => (
        <div key={id} style={{ marginBottom: 14 }}>
          <Label>{nameOf(id)}</Label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {list.map((c, i) => <span key={i} style={{ background: theme.panel, padding: "6px 10px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold }}>{c.text}</span>)}
          </div>
        </div>
      ))}
    </div>
  )
}
