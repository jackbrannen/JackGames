// The real ranking, ✓ or ✗ against the group's list, and who wrote each
// word. Moves on at 50%+ ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Note, PickList, PickRow, Title, Name } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, RED } from "../../../app/components/styles.js"
import { status, isWyr, RankList } from "./parts.jsx"

const ord = n => `${n}${["th", "st", "nd", "rd"][(n % 100 >> 3 ^ 1) && n % 10] || "th"}`

export default function Reveal() {
  const { view, act, me, nameOf, theme } = useRoomCtx()
  const g = view.game
  const last = g.last
  const wyr = isWyr(view)
  const name = nameOf(last.subject)
  const lastRound = g.ri + 1 >= g.total
  const ready = view.gate?.readyIds.includes(view.me)
  const footer = !me ? null : ready
    ? <FooterText>Waiting for the others.</FooterText>
    : <FooterButton onClick={() => act("ready")}>{lastRound ? "See final score" : "Next round"}</FooterButton>
  const sub = { fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate, marginTop: 2 }

  if (wyr) {
    const truth = last.truth[0]
    const correct = last.guess[0] === truth.id
    return (
      <Screen status={status(view)} footer={footer}>
        <Title note={correct ? null : "The group guessed differently."}>{correct ? "Correct!" : <><Name>{name}'s</Name> favorite</>}</Title>
        <PickList>
          {g.items.map(w => {
            const tags = [w.id === truth.id && `${name}'s pick`, !correct && last.guess[0] === w.id && "Group's guess"].filter(Boolean)
            return <PickRow key={w.id} selected={w.id === truth.id} harmful={!correct && last.guess[0] === w.id} disabled tag={tags.join(" · ") || null}
              sub={`By ${nameOf(last.truth.find(t => t.id === w.id).by)}`}>{w.text}</PickRow>
          })}
        </PickList>
      </Screen>
    )
  }

  const marks = Object.fromEntries(last.truth.map((w, i) => {
    const right = last.guess[i] === w.id
    return [w.id, (
      <div style={sub}>
        <span style={{ color: right ? theme.good : RED, fontWeight: FONT_WEIGHT.black, opacity: 1 }}>{right ? "✓ Right" : `✗ Group had it ${ord(last.guess.indexOf(w.id) + 1)}`}</span>
        {" · by "}{nameOf(w.by)}
      </div>
    )]
  }))
  return (
    <Screen status={status(view)} footer={footer}>
      <Title note={`${last.right} right, ${last.wrong} wrong this round.`}>{name}'s ranking</Title>
      <RankList items={last.truth} order={last.truth.map(w => w.id)} editable={false} marks={marks} />
      {last.right === last.truth.length && <Note>A perfect round!</Note>}
    </Screen>
  )
}
