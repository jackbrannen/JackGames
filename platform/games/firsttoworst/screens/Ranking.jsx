// Everyone privately ranks the words they were dealt, or picks a favorite.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { Note, PickList, PickRow, Title, WaitingNote } from "../../../app/components/kit.jsx"
import { status, isWyr, RankList } from "./parts.jsx"

export default function Ranking() {
  const { view, act, me } = useRoomCtx()
  const g = view.game
  const wyr = isWyr(view)
  const hand = g.myHand ?? []
  const [order, setOrder] = useState(() => hand.map(w => w.id))
  const [fav, setFav] = useState(null)
  const canRank = !!me && hand.length >= 2 && !g.myRanking

  const lock = () => act("lockRanking", { order: wyr ? [fav, ...hand.map(w => w.id).filter(id => id !== fav)] : order })
  const footer = canRank ? <FooterButton onClick={lock} disabled={wyr && !fav}>Lock it in</FooterButton> : null

  return (
    <Screen status={status(view)} footer={footer}>
      {canRank && !wyr && (
        <>
          <Title note="Drag them into order, first to worst. Only you can see this.">Rank these</Title>
          <RankList items={hand} order={order} onMove={(word, to) => {
            const next = order.filter(w => w !== word)
            next.splice(to, 0, word)
            setOrder(next)
          }} />
        </>
      )}
      {canRank && wyr && (
        <>
          <Title note="Which would-you-rather do you like best? Only you can see this.">Pick your favorite</Title>
          <PickList>
            {hand.map(w => <PickRow key={w.id} selected={fav === w.id} onClick={() => setFav(fav === w.id ? null : w.id)}>{w.text}</PickRow>)}
          </PickList>
        </>
      )}
      {me && g.myRanking && (
        <>
          <WaitingNote />
          <Note>No peeking at anyone else's phone!</Note>
        </>
      )}
      {me && hand.length < 2 && !g.myRanking && <Note>You've nothing to rank this game. Waiting for the others.</Note>}
      {!me && <Note>Everyone is ranking the words they were given.</Note>}
    </Screen>
  )
}
