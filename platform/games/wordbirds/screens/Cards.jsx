// The race: cards on the table. Anyone calls Round done and picks the
// winner. Either player can ask for new letters; the other has to agree.
import { useState } from "react"
import { Name } from "../../../app/components/kit.jsx"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterRows } from "../../../app/components/Footer.jsx"
import { FOOTER_H, ON_TEAM } from "../../../app/components/styles.js"
import { Modal, ModalButtons } from "../../../app/components/Modal.jsx"
import { useMatchup, status, MatchupStrip, CardGrid, BOYS, GIRLS } from "./parts.jsx"

export default function Cards() {
  const { view, act, toast, theme } = useRoomCtx()
  const { g, competing, opponent, me, nameOf, boy, girl } = useMatchup()
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const theyAsked = competing && g.redealBy && g.redealBy !== me
  const iAsked = g.redealBy === me

  async function run(action, args) {
    setBusy(true)
    try { await act(action, args) } catch (e) { toast(e.message) }
    setBusy(false)
  }

  // Turn controls: the big action on top, small actions under it.
  const footer = me ? (
    <FooterRows
      top={<FooterButton onClick={async () => setPicking(true)} bg={theme.accent} textColor={theme.onAccent}>Round done</FooterButton>}
      bottom={competing ? <FooterButton onClick={() => act("requestNewLetters")} disabled={!!g.redealBy} variant="secondary" small>New letters</FooterButton> : null}
    />
  ) : null

  return (
    <Screen status={status(view)} board={<MatchupStrip />} pausable footer={footer} footerH={me && competing ? FOOTER_H * 2 : FOOTER_H}>
      <CardGrid cards={g.cards} />

      {picking && (
        <Modal theme={theme} onClose={() => setPicking(false)} title="Who won the round?" zIndex={150}>
          <ModalButtons theme={theme} onCancel={() => setPicking(false)}
            actions={[[boy, BOYS], [girl, GIRLS]].map(([id, color]) => ({
              label: nameOf(id), color, ink: ON_TEAM, disabled: busy,
              onClick: async () => { await run("proposeWinner", { winner: id }); setPicking(false) },
            }))} />
        </Modal>
      )}
      {theyAsked && (
        <Modal theme={theme} title={<><Name color={theme.nameOnMid}>{nameOf(g.redealBy)}</Name> wants new letters. Agree?</>} zIndex={150}>
          <ModalButtons theme={theme} cancelLabel="Keep these letters" onCancel={() => run("answerNewLetters", { accept: false })}
            actions={[{ label: "Agree to new letters", disabled: busy, onClick: () => run("answerNewLetters", { accept: true }) }]} />
        </Modal>
      )}
      {iAsked && (
        <Modal theme={theme} title={`Asking ${nameOf(opponent)} to agree to new letters…`} zIndex={150} />
      )}
    </Screen>
  )
}
