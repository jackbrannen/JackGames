// Round start: first your word card (Hide sends it to the Menu), then
// statements. Moves on at 50%+ of the players still in.
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Label, Lead, Note } from "../../../app/components/kit.jsx"
import { Page, WordCard, EliminatedNote, isOut } from "./parts.jsx"

const seenKey = code => `jackgames:mrwhite:seen:${code}`

export default function Statements() {
  const { view, act } = useRoomCtx()
  const g = view.game
  const [seen, setSeen] = useState(() => { try { return localStorage.getItem(seenKey(view.code)) === "1" } catch { return false } })
  const [flying, setFlying] = useState(false)

  function hide() {
    if (flying) return
    setFlying(true)
    setTimeout(() => { try { localStorage.setItem(seenKey(view.code), "1") } catch {} setSeen(true) }, 650)
  }

  if (g.myWord && !seen) {
    return (
      <Screen footer={<FooterButton onClick={hide} disabled={flying}>Hide my word</FooterButton>} hideWaiting>
        <style>{"@keyframes cardFly { from { transform: translate(0, 0) scale(1); } to { transform: translate(calc(28px - 50vw), calc(50vh + 25px)) scale(0.15); } }"}</style>
        <div style={{ minHeight: "60dvh", display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <Label mb={12}>Your word</Label>
          <div style={{ animation: flying ? "cardFly 0.75s ease-out forwards" : "none", marginBottom: 20 }}>
            <WordCard word={g.myWord} />
          </div>
          <div style={{ opacity: flying ? 0 : 1, transition: "opacity 0.2s" }}>
            <Note>Hide it before anyone sees. Open the menu to see it again.</Note>
          </div>
        </div>
      </Screen>
    )
  }

  const ready = view.gate?.readyIds.includes(view.me)
  let footer = null
  if (view.me && !isOut(view)) {
    footer = ready
      ? <FooterText>You're in. Waiting for the others.</FooterText>
      : <FooterButton onClick={() => act("ready")}>Finish statements</FooterButton>
  }
  return (
    <Page title="Statements" footer={footer}>
      {isOut(view) ? <EliminatedNote /> : (
        <>
          <Lead>All players go around and make a <strong>true statement</strong> about their word.</Lead>
          <Note>Tap the button below when all statements are made.</Note>
        </>
      )}
    </Page>
  )
}
