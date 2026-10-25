// All the picking, in one sitting so nobody is called back later (being
// recalled would itself be a tell): role for your own superlative, your
// target if truth-teller, then your pick for your second superlative.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { Title, Note, Label, Lead, PickRow, PickList } from "../../../app/components/kit.jsx"
import { Page, Well } from "./parts.jsx"

const ROLES = [
  { key: "truthteller", title: "Truth-teller", sub: "You get to pick who you argue for." },
  { key: "bluffer", title: "Bluffer", sub: "The game picks who you argue for, but you get double points for each person you fool." },
]

export default function Assigning() {
  const { view, act, nameOf } = useRoomCtx()
  const g = view.game
  const [role, setRole] = useState(null)
  const [target, setTarget] = useState(null)
  const label = "Your assignment"
  const needsRole = g.own && !g.own.role
  const needsOwnPick = g.own?.role === "truthteller" && !g.own.pick
  const needsPartnerPick = g.partner && !g.partner.pick

  if (!view.me) return <Page label={label} footer={null}><Lead>Everyone is picking their roles.</Lead></Page>

  if (needsRole) {
    const chosen = ROLES.find(r => r.key === role)
    const footer = <FooterButton onClick={() => act("chooseRole", { role })} disabled={!role}>{chosen ? `Play as ${chosen.title.toLowerCase()}` : "Pick a role"}</FooterButton>
    return (
      <Page label={label} footer={footer}>
        <Well>{g.own.text}</Well>
        <Title note="You'll argue two superlatives this game. This is the one you get to choose how to play; someone else will argue it against you.">How do you want to play it?</Title>
        <PickList>
          {ROLES.map(r => <PickRow key={r.key} selected={role === r.key} sub={r.sub} onClick={() => setRole(role === r.key ? null : r.key)}>{r.title}</PickRow>)}
        </PickList>
      </Page>
    )
  }

  if (needsOwnPick || needsPartnerPick) {
    const own = needsOwnPick
    const which = own ? "own" : "partner"
    const footer = (
      <FooterButton key={which} onClick={async () => { await act("pickTarget", { which, target }); setTarget(null) }} disabled={!target}>
        {target ? `Pick ${nameOf(target)}` : "Pick someone"}
      </FooterButton>
    )
    return (
      <Page label={label} footer={footer}>
        <Label>Superlative {own ? 1 : 2} of 2</Label>
        <Well>{own ? g.own.text : g.partner.text}</Well>
        <Title note={own ? "Who does this fit best?" : "Who does this one fit best?"}>{own ? "You're the truth-teller" : "Your second superlative"}</Title>
        {!own && <Note>You'll argue this one too, but the other player decides whether you tell the truth on it or bluff, so you might not get to use this pick. If you end up telling the truth, this is your answer. If you end up bluffing, the game hands you someone else instead.</Note>}
        <PickList>
          {view.players.filter(p => !p.left && p.id !== view.me).map(p => (
            <PickRow key={p.id} selected={target === p.id} onClick={() => setTarget(target === p.id ? null : p.id)}>{p.name}</PickRow>
          ))}
        </PickList>
      </Page>
    )
  }

  return (
    <Page label={label} footer={null}>
      <Title note="Waiting on everyone else to finish picking. Round 1 starts on its own.">You're all set</Title>
    </Page>
  )
}
