// The real ranking, turned over worst first on everyone's phone at once,
// each word with ✓ or ✗ against the group's list and who wrote it; then the
// round's score. Moves on at 50%+ ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen, { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { useReveal, RevealCard, AfterReveal } from "../../../app/components/Reveal.jsx"
import { Note, PickList, PickRow, Title, Name } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, RED } from "../../../app/components/styles.js"
import { status, isWyr, EndLabel } from "./parts.jsx"

const ord = n => `${n}${["th", "st", "nd", "rd"][(n % 100 >> 3 ^ 1) && n % 10] || "th"}`

export default function Reveal() {
  const { view, act, me, nameOf, theme } = useRoomCtx()
  const g = view.game
  const last = g.last
  const wyr = isWyr(view)
  const name = nameOf(last.subject)
  const n = wyr ? g.items.length : last.truth.length
  const reveal = useReveal(n)
  const lastRound = g.ri + 1 >= g.total
  const ready = view.gate?.readyIds.includes(view.me)
  const footer = !me ? null : ready
    ? <IdleFooter />
    : <FooterButton onClick={() => act("ready")} disabled={!reveal.done}>{lastRound ? "See final score" : "Next round"}</FooterButton>
  const st = status(view, reveal.done ? null : last)
  const sub = { fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate, marginTop: 2 }

  if (wyr) {
    const truth = last.truth[0]
    const correct = last.guess[0] === truth.id
    return (
      <Screen status={st} footer={footer}>
        <Title><Name>{name}'s</Name> favorite</Title>
        <PickList>
          {g.items.map((w, i) => {
            const tags = [w.id === truth.id && `${name}'s pick`, !correct && last.guess[0] === w.id && "Group's guess"].filter(Boolean)
            return (
              <RevealCard key={w.id} reveal={reveal} i={i}>
                <PickRow selected={w.id === truth.id} harmful={!correct && last.guess[0] === w.id} disabled tag={tags.join(" · ") || null}
                  sub={`By ${nameOf(last.truth.find(t => t.id === w.id).by)}`}>{w.text}</PickRow>
              </RevealCard>
            )
          })}
        </PickList>
        <AfterReveal reveal={reveal}><Note>{correct ? "The group got it!" : "The group guessed differently."}</Note></AfterReveal>
      </Screen>
    )
  }

  return (
    <Screen status={st} footer={footer}>
      <Title><Name>{name}'s</Name> ranking</Title>
      <EndLabel>First</EndLabel>
      <div data-testid="rank-list" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {last.truth.map((w, i) => {
          const right = last.guess[i] === w.id
          return (
            <RevealCard key={w.id} reveal={reveal} i={n - 1 - i}>
              <div data-testid="rank-row" data-word={w.id} style={{ display: "flex", gap: 4, alignItems: "stretch" }}>
                <div style={{ width: 36, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: theme.dark, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }}>{i + 1}</div>
                <div style={{ flex: 1, minWidth: 0, padding: "14px 16px", background: theme.panel }}>
                  <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, lineHeight: 1.35, overflowWrap: "anywhere" }}>{w.text}</div>
                  <div style={sub}>
                    <span style={{ color: right ? theme.good : RED, fontWeight: FONT_WEIGHT.black, opacity: 1 }}>{right ? "✓ Right" : `✗ Group had it ${ord(last.guess.indexOf(w.id) + 1)}`}</span>
                    {" · by "}{nameOf(w.by)}
                  </div>
                </div>
              </div>
            </RevealCard>
          )
        })}
      </div>
      <EndLabel>Worst</EndLabel>
      <AfterReveal reveal={reveal}>
        <Note>{last.right === last.truth.length ? `A perfect round! ${last.right} right.` : `${last.right} right, ${last.wrong} wrong this round.`}</Note>
      </AfterReveal>
    </Screen>
  )
}
