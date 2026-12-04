// Every fake with who wrote and chose it, then the real title and who
// found it, turned over one by one on every phone at once; then the scores
// so far. Moves on at 50%+ ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen, { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import Results from "../../../app/components/Results.jsx"
import { useReveal, RevealCard } from "../../../app/components/Reveal.jsx"
import { ThumbsUpIcon } from "../../../app/components/Selections.jsx"
import { rankRows } from "../../../app/components/EndScreen.jsx"
import { Section, Title, Name } from "../../../app/components/kit.jsx"
import { listNames } from "../../../app/lib/names.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { Picture, status } from "./parts.jsx"

const small = { fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.moderate }

function RealTitle({ last, reveal, i }) {
  const { nameOf, theme } = useRoomCtx()
  const real = last.real
  const found = real.voters.length + real.matchers.length
  return (
    <div>
      <Section>The real title</Section>
      <RevealCard reveal={reveal} i={i}>
      <div style={{ display: "flex", alignItems: "stretch", gap: 8 }}>
        <div data-testid="real-answer" style={{ flex: 1, minWidth: 0, background: theme.good, padding: "16px 20px", display: "flex", alignItems: "flex-start", gap: 14 }}>
          {found > 0 && (
            <div style={{ background: theme.accent, color: theme.onAccent, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, minWidth: 44, textAlign: "center", padding: "6px 0", flexShrink: 0 }}>+1</div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, lineHeight: 1.4, overflowWrap: "anywhere" }}>{real.text}</div>
            <div style={{ marginTop: 8 }}>
              {real.voters.length > 0
                ? <><span style={small}>Found by </span><span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold }}>{listNames(real.voters.map(nameOf))}</span></>
                : <span style={small}>Nobody voted for it!</span>}
            </div>
            {real.matchers.length > 0 && (
              <div style={{ marginTop: 4 }}><span style={small}>Written as a fake by {listNames(real.matchers.map(nameOf))}</span></div>
            )}
            {found > 0 && (
              <div style={{ marginTop: 4 }}><span style={small}>{nameOf(last.artist)} gets +{found}</span></div>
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
  const lastOne = g.di + 1 >= g.total
  const fakes = [...last.fakes].sort((a, b) => a.voters.length - b.voters.length)
  const reveal = useReveal(fakes.length + 1)
  const ready = view.gate?.readyIds.includes(view.me)
  const footer = !me ? null : ready
    ? <IdleFooter />
    : <FooterButton onClick={() => act("ready")} disabled={!reveal.done}>{lastOne ? "See final scores" : "Next drawing"}</FooterButton>
  const scores = rankRows(view.players.filter(p => !p.left).map(p => ({ id: p.id, name: p.name, score: g.scores[p.id] ?? 0, likeCount: g.likeTotals[p.id] ?? 0 })))

  return (
    <Screen status={status(view)} footer={footer}>
      <Title>{last.artist === view.me ? "Your drawing" : <><Name>{nameOf(last.artist)}'s</Name> drawing</>}</Title>
      <Picture id={last.image} />
      {fakes.length > 0 && <Section>The fakes</Section>}
      <Results
        reveal={reveal}
        after={<RealTitle last={last} reveal={reveal} i={fakes.length} />}
        items={fakes.map(f => ({
          id: f.id, text: f.text, authorNames: names(f.authors), voteCount: f.voters.length,
          voterNames: names(f.voters), isBonus: f.bonus, likeCount: f.likes,
        }))}
        scores={scores}
      />
    </Screen>
  )
}
