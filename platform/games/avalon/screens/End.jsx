// Game over: which side won and how, then every player's card, by side.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { EndActions, EndHeader, END_PAD } from "../../../app/components/EndScreen.jsx"
import { Section, Name } from "../../../app/components/kit.jsx"
import { SIDE, sideX } from "../../../app/components/styles.js"
import { GOOD, EVIL, ROLE_NAME, teamOfRole } from "../game.js"
import { Portrait, CardRow, FlipCard, ANIM } from "./parts.jsx"

const HOW = {
  quests: { good: "Good completed 3 quests and Merlin stayed hidden.", evil: "Evil sabotaged 3 quests." },
  rejects: { evil: "Five teams in a row were rejected." },
  merlin: { evil: "The Assassin found Merlin." },
}

export default function End() {
  const { view, theme, barH, nameOf } = useRoomCtx()
  const g = view.game
  const goodWon = g.winner === "good"
  const side = team => g.known.filter(c => teamOfRole(c.role) === team)
  const note = <>{HOW[g.how]?.[g.winner]}{g.target && <> The Assassin picked <Name>{nameOf(g.target)}.</Name></>}</>
  const order = [...side("good"), ...side("evil")].map(c => c.id)
  return (
    <div style={{ minHeight: "100dvh", background: theme.bg, color: theme.ink, padding: `32px ${sideX()}`, paddingTop: 32 + barH, paddingBottom: END_PAD, animation: "endGameIn 300ms ease-out both" }}>
      <style>{ANIM}</style>
      <EndActions>
        <EndHeader result={<span style={{ color: goodWon ? GOOD : EVIL }}>{goodWon ? "Long live King Arthur!" : "Mordred wins!"}</span>} note={note} />
        {[["good", "Loyal servants of King Arthur"], ["evil", "Minions of Mordred"]].map(([team, label]) => (
          <div key={team} data-testid={`side-${team}`}>
            <Section>{label}</Section>
            <CardRow>
              {side(team).map(c => (
                <FlipCard key={c.id} delay={0.2 + order.indexOf(c.id) * 0.06}>
                  <Portrait card={c} name={nameOf(c.id)} line={ROLE_NAME[c.role]} />
                </FlipCard>
              ))}
            </CardRow>
          </div>
        ))}
      </EndActions>
    </div>
  )
}
