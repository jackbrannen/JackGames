// Every fake with who wrote and chose it, then the real answer and who
// found it, turned over one by one on every phone at once; then the scores.
// Moves on at 50%+ ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen, { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import Results from "../../../app/components/Results.jsx"
import { useReveal, RevealCard } from "../../../app/components/Reveal.jsx"
import { ThumbsUpIcon } from "../../../app/components/Selections.jsx"
import { rankRows } from "../../../app/components/EndScreen.jsx"
import { Label, Section } from "../../../app/components/kit.jsx"
import { listNames } from "../../../app/lib/names.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { status } from "./parts.jsx"

const small = { fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.moderate }

function RealAnswer({ last, reveal, i }) {
  const { nameOf, theme } = useRoomCtx()
  const real = last.real
  const matched = real.matchCount > 0
    ? (real.matchers.length ? `Also written by ${listNames(real.matchers.map(nameOf))}` : `Also written by ${real.matchCount === 1 ? "one player" : `${real.matchCount} players`}`)
    : null
  return (
    <div>
      <Section>{nameOf(last.target)}'s real answer</Section>
      <RevealCard reveal={reveal} i={i}>
      <div style={{ display: "flex", alignItems: "stretch", gap: 8 }}>
        <div data-testid="real-answer" style={{ flex: 1, minWidth: 0, background: theme.good, padding: "16px 20px", display: "flex", alignItems: "flex-start", gap: 14 }}>
          {real.voters.length > 0 && (
            <div style={{ background: theme.accent, color: theme.onAccent, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, minWidth: 44, textAlign: "center", padding: "6px 0", flexShrink: 0 }}>+2</div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, lineHeight: 1.4, overflowWrap: "anywhere" }}>{real.text}</div>
            {real.voters.length > 0 && (
              <div style={{ marginTop: 8 }}><span style={small}>Chosen by </span><span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold }}>{listNames(real.voters.map(nameOf))}</span></div>
            )}
            {matched && (
              <div style={{ marginTop: 4, display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
                <span style={small}>{matched}</span>
                <span style={{ background: theme.accent, color: theme.onAccent, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, padding: "1px 5px" }}>matched +2</span>
              </div>
            )}
          </div>
        </div>
        <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, minWidth: 24, color: real.likes > 0 ? theme.accent : theme.ink, opacity: real.likes > 0 ? 1 : OPACITY.muted }}>
          <ThumbsUpIcon filled={real.likes > 0} size={18} />
          <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold }}>{real.likes}</span>
        </div>
      </div>
      </RevealCard>
    </div>
  )
}

export default function ResultsScreen() {
  const { view, act, me, nameOf } = useRoomCtx()
  const g = view.game
  const last = g.last
  const names = ids => ids.map(nameOf)
  const lastRound = g.ri + 1 >= g.total
  const fakes = [...last.fakes].sort((a, b) => a.voters.length - b.voters.length)
  const reveal = useReveal(fakes.length + 1)
  const ready = view.gate?.readyIds.includes(view.me)
  const footer = !me ? null : ready
    ? <IdleFooter />
    : <FooterButton onClick={() => act("ready")} disabled={!reveal.done}>{lastRound ? "See final scores" : "Next round"}</FooterButton>
  const scores = rankRows(view.players.filter(p => !p.left).map(p => ({ id: p.id, name: p.name, score: g.scores[p.id] ?? 0, likeCount: g.likeTotals[p.id] ?? 0 })))

  return (
    <Screen status={status(view)} footer={footer}>
      <Label>{nameOf(last.asker)} asked {nameOf(last.target)}</Label>
      <div style={{ marginBottom: 24, fontWeight: FONT_WEIGHT.bold, fontSize: FONT_SIZE.bodyLg, lineHeight: 1.4, overflowWrap: "anywhere" }}>“{last.question}”</div>
      {fakes.length > 0 && <Section>The fakes</Section>}
      <Results
        reveal={reveal}
        after={<RealAnswer last={last} reveal={reveal} i={fakes.length} />}
        items={fakes.map(f => ({
          id: f.id, text: f.text, authorNames: names(f.authors), voteCount: f.voters.length,
          voterNames: names(f.voters), isBonus: f.bonus, likeCount: f.likes,
        }))}
        skippedNames={names(last.skipped)}
        scores={scores}
      />
    </Screen>
  )
}
