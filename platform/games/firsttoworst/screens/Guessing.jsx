// One shared list: everyone but the subject moves the words (or picks the
// favorite). Any change clears everyone's Ready; it reveals once enough of
// them are ready.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Label, PickList, PickRow, Title, Name } from "../../../app/components/kit.jsx"
import { status, isWyr, RankList } from "./parts.jsx"

export default function Guessing() {
  const { view, act, me, nameOf, toast } = useRoomCtx()
  const g = view.game
  const wyr = isWyr(view)
  const name = nameOf(g.subject)
  const isSubject = view.me === g.subject
  const canMove = !!me && !isSubject
  const ready = g.ready.includes(view.me)
  const moved = g.lastMove && g.lastMove.by !== view.me ? { word: g.lastMove.word, name: nameOf(g.lastMove.by) } : null
  const onMove = (word, to, at) => act("move", { word, to, at }).catch(e => { toast(e.message); throw e })

  let footer = null
  if (canMove) {
    footer = ready
      ? <FooterButton variant="secondary" onClick={() => act("setReady", { ready: false })}>Not ready</FooterButton>
      : <FooterButton onClick={() => act("setReady", { ready: true })} disabled={wyr && !g.pick}>Ready</FooterButton>
  } else if (me) {
    footer = <FooterText>{g.ready.length} of {view.quorum?.needed ?? view.waiting.length} ready</FooterText>
  }

  return (
    <Screen status={status(view)} footer={footer}>
      {isSubject
        ? <Title note="No hints. Wait and see what everyone decides.">Stay quiet!</Title>
        : <Title note={wyr ? <>Which one did <Name>{name}</Name> pick?</> : <>Drag them into <Name>{name}'s</Name> order, first to worst.</>}><Name>{name}'s</Name> {wyr ? "favorite" : "ranking"}</Title>}
      {isSubject && <Label>{wyr ? "Group's current pick" : "Group's current order"}</Label>}
      {wyr
        ? (
          <PickList>
            {g.items.map(w => (
              <PickRow key={w.id} selected={g.pick === w.id} disabled={!canMove}
                sub={moved?.word === w.id && g.pick === w.id ? `Picked by ${moved.name}` : null}
                onClick={() => act("pick", { word: w.id }).catch(e => toast(e.message))}>{w.text}</PickRow>
            ))}
          </PickList>
        )
        : <RankList items={g.items} order={g.guess} onMove={onMove} editable={canMove} shared moved={moved} />}
    </Screen>
  )
}
