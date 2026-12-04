// The lobby step: each side picks its cluegiver. Anyone on a side can make
// any teammate (or themselves) the cluegiver; tap again to undo.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Note, PickList, PickRow, Section } from "../../../app/components/kit.jsx"
import { SPACE, SIDE, sideX } from "../../../app/components/styles.js"
import { SIDE_NAME } from "../game.js"

export default function LobbySlot() {
  const { view, act, me, toast } = useRoomCtx()
  const team = me?.team
  if (!team) return null
  const mates = view.players.filter(p => !p.left && p.team === team)
  const current = view.lobby?.cluegivers?.[team]
  return (
    <div style={{ padding: `${SPACE.xl}px ${sideX()} 0` }}>
      <Section>{SIDE_NAME[team]} cluegiver</Section>
      <Note>One player on each side gives the clues and sees which cards are whose. Tap who it'll be.</Note>
      <PickList>
        {mates.map(p => (
          <PickRow key={p.id} testId="cluegiver-pick" selected={current === p.id} onClick={() => act("setCluegiver", { playerId: p.id }).catch(e => toast(e.message))}>
            {p.name}
          </PickRow>
        ))}
      </PickList>
    </div>
  )
}
