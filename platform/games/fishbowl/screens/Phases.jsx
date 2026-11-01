// Fishbowl's two screens: waiting for the turn player to start (with the
// round's opening, and a carried-over clock), and the turn itself: the
// clue-giver's swipeable card, everyone else's "Playing now".
import { TeamTally } from "../../../app/components/Recap.jsx"
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText, FooterRows } from "../../../app/components/Footer.jsx"
import { ConfirmModal } from "../../../app/components/Modal.jsx"
import ClueCard from "../../../app/components/ClueCard.jsx"
import { Title, Lead, Note, Label, Big, Section, ScoreChip, Name } from "../../../app/components/kit.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, FOOTER_H } from "../../../app/components/styles.js"
import { SIDES, SIDE_NAME } from "../game.js"

export function Scores() {
  const { view, def, theme } = useRoomCtx()
  const g = view.game
  return SIDES.map(t => <ScoreChip key={t} color={teamColor(def, theme, t)} ink="#FFFFFF">{SIDE_NAME[t]} {g.scores[t]}</ScoreChip>)
}

function useTurn() {
  const { view, def, theme, nameOf } = useRoomCtx()
  const g = view.game
  const myTeam = view.players.find(p => p.id === view.me)?.team
  return {
    g,
    mine: !!view.me && view.me === g.turnPlayer,
    guessing: myTeam === g.turnTeam,
    color: teamColor(def, theme, g.turnTeam),
    side: SIDE_NAME[g.turnTeam],
    name: nameOf(g.turnPlayer),
  }
}

// Each round's rule, shown in the status bar and when the round opens.
export const ROUND_RULES = [
  { name: "Describe it", note: "Say anything but the clue itself." },
  { name: "One word", note: "Give a single word as your clue." },
  { name: "Act it out", note: "No words, no sounds." },
  { name: "Sound effects only", note: "Make sounds. No words." },
]
export const roundRule = round => ROUND_RULES[Math.min(round, ROUND_RULES.length) - 1]

function Page({ turn, footer, footerH, timer, pausable, children }) {
  const { view } = useRoomCtx()
  const g = view.game
  return (
    <Screen status={{ label: `Round ${g.round} of ${view.settings.rounds} · ${roundRule(g.round).name}${g.phase === "turn" ? ` · ${g.left} left` : ""}`, right: <Scores /> }}
      turn={turn} timer={timer} pausable={pausable} footer={footer} footerH={footerH}>
      {children}
    </Screen>
  )
}

function UpNext() {
  const { view, nameOf, def, theme } = useRoomCtx()
  const ids = view.game.upNext
  if (!ids.length) return null
  return (
    <div style={{ marginTop: 20 }}>
      <Label>Up next</Label>
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {ids.map((id, i) => {
          const team = view.players.find(p => p.id === id)?.team
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, background: theme.panel, padding: "10px 14px" }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: teamColor(def, theme, team), flexShrink: 0 }} />
              <span style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold, overflowWrap: "anywhere" }}>{nameOf(id)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function Ready() {
  const { view, act } = useRoomCtx()
  const { g, mine, guessing, color, side, name } = useTurn()
  const carry = g.bank != null
  const secs = carry ? Math.ceil(g.bank / 1000) : null
  const mates = view.players.filter(p => !p.left && p.team === g.turnTeam).length
  let footer = null
  if (mine) {
    const start = <FooterButton onClick={() => act("startTurn")}>{carry ? "Continue turn" : "Start turn"}</FooterButton>
    footer = !carry && mates > 1
      ? <FooterRows top={start} bottom={<FooterButton small variant="secondary" onClick={() => act("passTurn")}>Pass turn to a teammate</FooterButton>} />
      : start
  }
  return (
    <Page turn={{ color, who: `${side}' turn`, what: mine ? "You're up" : guessing ? "Guess!" : "Don't guess!" }}
      footer={footer} footerH={footer && !carry && mates > 1 ? FOOTER_H * 2 : FOOTER_H}>
      {g.roundStart && <Title testId="new-round" note={`${roundRule(g.round).note} Every clue is back in the bowl.`}>Round {g.round}: {roundRule(g.round).name}</Title>}
      {mine
        ? (
          <>
            <Big testId="your-turn" mb={10}>Your turn</Big>
            <Lead>{carry ? `Your turn carries on: ${secs}s left on your clock.` : "Ready? Tap Start turn and the clock starts."}</Lead>
            <Note>{roundRule(g.round).name}: {roundRule(g.round).note} Swipe a clue right when your side gets it, left to skip it.</Note>
          </>
        )
        : (
          <>
            <Label>Up now</Label>
            <Big testId="turn-player" mb={10}>{name}</Big>
            <Lead>{carry ? `Their turn carries on: ${secs}s left on their clock.` : <>Waiting for <Name>{name}</Name> to start.</>}</Lead>
          </>
        )}
      <UpNext />
    </Page>
  )
}

export function Turn() {
  const { view, act, theme } = useRoomCtx()
  const { g, mine, guessing, color, side, name } = useTurn()
  const [ending, setEnding] = useState(false)
  const c = useCountdown("turn")
  const limit = view.settings.skipLimit
  const canSkip = g.left > 1 && (limit === 0 || g.skips < limit)
  const penalty = view.settings.skipPenalty
  const skipLabel = `Skip${penalty ? " (−1)" : ""}${limit ? ` · ${g.skips}/${limit}` : ""}`

  let footer = null
  if (mine && g.clue) {
    footer = (
      <FooterRows
        top={<FooterButton bg={theme.good} textColor="#FFFFFF" onClick={() => act("correct", { clue: g.clue.id })}>Correct</FooterButton>}
        bottom={
          <div style={{ display: "flex", gap: 4, width: "100%" }}>
            <FooterButton small variant="secondary" disabled={!canSkip} onClick={() => act("skip", { clue: g.clue.id })}>{skipLabel}</FooterButton>
            <FooterButton small variant="secondary" onClick={async () => setEnding(true)}>End early</FooterButton>
          </div>
        } />
    )
  }
  return (
    <Page turn={{ color, who: `${side}' turn`, what: mine ? "Give clues!" : guessing ? "Guess!" : "Don't guess!" }}
      timer={{ name: "turn" }} pausable={mine} footer={footer} footerH={footer ? FOOTER_H * 2 : FOOTER_H}>
      {c && <div data-testid="seconds" style={{ fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, textAlign: "center", marginBottom: 12, opacity: OPACITY.normal }}>{Math.ceil(c.ms / 1000)}</div>}
      {mine && g.clue
        ? <ClueCard clue={g.clue} last={g.left === 1} canSkip={canSkip}
          onCorrect={() => act("correct", { clue: g.clue.id })} onSkip={() => act("skip", { clue: g.clue.id })} />
        : (
          <>
            <Label>Playing now</Label>
            <Big testId="playing-now" mb={10}>{name}</Big>
            <Lead>{guessing ? "Shout out your guesses!" : "Don't give it away. Your turn is coming."}</Lead>
            <Note>{g.got} so far this turn · {g.left} clue{g.left === 1 ? "" : "s"} left in the bowl</Note>
            <UpNext />
          </>
        )}
      {ending && (
        <ConfirmModal theme={theme} title="End your turn early?" body="Your clock stops and the turn passes to the other side."
          confirmLabel="End turn" onCancel={() => setEnding(false)}
          onConfirm={async () => { await act("endEarly"); setEnding(false) }} />
      )}
    </Page>
  )
}

// Under the winner: every clue, by who wrote it.
export function EndExtra() {
  const { view, theme, nameOf } = useRoomCtx()
  const clues = view.game?.clues
  if (!clues) return null
  const by = {}
  for (const c of clues) (by[c.by] ??= []).push(c.text)
  const rounds = Object.entries(view.game.tally ?? {}).map(([n, points]) => ({ label: `Round ${n} · ${roundRule(Number(n)).name}`, points }))
  return (
    <div>
      <TeamTally rounds={rounds} />
      <div style={{ height: 28 }} />
      <Section>All clues</Section>
      {Object.entries(by).map(([id, list]) => (
        <div key={id} style={{ marginBottom: 14 }}>
          <Label>{nameOf(id)}</Label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {list.map((t, i) => <span key={i} style={{ background: theme.panel, padding: "6px 10px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold }}>{t}</span>)}
          </div>
        </div>
      ))}
    </div>
  )
}
