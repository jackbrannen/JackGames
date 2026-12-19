// The whole game is one screen: whose turn it is, the clue, the board, and
// what you do now. The cluegiver types the clue and a number; the side
// picks a card on its shared selection, then submits it or ends the turn.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import useDummyFill from "../../../app/room/useDummyFill.js"
import { ScoreChip } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE } from "../../../app/components/styles.js"
import { SIDE_NAME } from "../game.js"
import Board from "./Board.jsx"
import ClueRules from "./ClueRules.jsx"

function NeededToWin() {
  const { view, def } = useRoomCtx()
  const left = view.game.left
  return (
    <>
      <span style={{ opacity: OPACITY.moderate, fontWeight: FONT_WEIGHT.bold }}>Needed to win</span>
      <ScoreChip color={def.teamColors.red}>Red {left.red}</ScoreChip>
      <ScoreChip color={def.teamColors.blue}>Blue {left.blue}</ScoreChip>
    </>
  )
}

function ClueForm({ draft, setDraft, number, setNumber, color }) {
  const { theme } = useRoomCtx()
  const [rules, setRules] = useState(false)
  return (
    <div style={{ padding: `4px ${SIDE}px 12px` }}>
      <div style={{ display: "flex", gap: 4, marginBottom: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <TextEntry value={draft} onChange={v => setDraft(v.replace(/[^a-zA-Z\s]/g, ""))} placeholder="Your clue" maxLength={30} label="Your clue" />
        </div>
        <button onClick={() => setRules(true)} aria-label="What clues are allowed?"
          style={{ width: 52, flexShrink: 0, background: theme.panel, color: theme.onPanel, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black }}>?</button>
      </div>
      <div style={{ display: "flex", gap: 4 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
          <button key={n} onClick={() => setNumber(n)} aria-pressed={number === n} aria-label={`Number ${n}`}
            style={{ flex: 1, minWidth: 0, aspectRatio: "1", padding: 0, background: number === n ? color : theme.panel, color: number === n ? "#FFFFFF" : theme.onPanel, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }}>
            {n}
          </button>
        ))}
      </div>
      {rules && <ClueRules onClose={() => setRules(false)} />}
    </div>
  )
}

// The old game's result banner, on every phone, for 3 s after a guess:
// green Correct!, or red Incorrect! and who plays next.
const BANNER_MS = 3000
function RevealBanner() {
  const { view, def } = useRoomCtx()
  const r = view.game.lastReveal
  const seen = useRef(r?.n ?? 0)
  const [shown, setShown] = useState(null)
  useEffect(() => {
    if (!r || r.n === seen.current) return
    seen.current = r.n
    setShown(r)
    const t = setTimeout(() => setShown(null), BANNER_MS)
    return () => clearTimeout(t)
  }, [r?.n])
  if (!shown) return null
  const right = shown.color === shown.team
  const other = shown.team === "red" ? "blue" : "red"
  const sub = right ? `${shown.word} is one of ${SIDE_NAME[shown.team]}'s agents.`
    : `${shown.word} is ${shown.color === "tan" ? "a bystander" : `one of ${SIDE_NAME[other]}'s agents`}. Play passes to ${SIDE_NAME[other]}.`
  return (
    <div data-testid="reveal-banner" style={{ margin: `8px ${SIDE}px 0`, padding: "10px 14px", textAlign: "center", background: right ? def.goodBanner : def.badBanner, color: "#FFFFFF", animation: "cnBanner 0.25s ease-out" }}>
      <style>{"@keyframes cnBanner { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }"}</style>
      <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black }}>{right ? "Correct!" : "Incorrect!"}</div>
      <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.normal, marginTop: 2 }}>{sub}</div>
    </div>
  )
}

export default function Play() {
  const { view, act, me, def, theme, nameOf, toast } = useRoomCtx()
  const g = view.game
  const [draft, setDraft] = useState("")
  const [number, setNumber] = useState(null)
  const [showColors, setShowColors] = useState(true)
  const myTeam = me?.team
  const amCluegiver = !!me && g.cluegivers[myTeam] === view.me
  const myTurn = !!me && myTeam === g.turn
  const canGuess = myTurn && !amCluegiver && g.phase === "guess"
  const allUsed = g.phase === "guess" && g.guesses >= g.clue.number + 1
  // Dummy Game: a random clue and number, fresh for each of your clues.
  useDummyFill(g.phase === "clue" && myTurn && amCluegiver ? g.history.length : null, idea => {
    setDraft(idea.replace(/[^a-zA-Z\s]/g, "").slice(0, 30))
    setNumber(1 + Math.floor(Math.random() * 3))
  })
  const color = def.teamColors[g.turn]
  const turnName = SIDE_NAME[g.turn]
  const cluegiverName = nameOf(g.cluegivers[g.turn])

  let what
  if (g.phase === "clue") what = myTurn && amCluegiver ? "Give a clue" : `Waiting for ${cluegiverName}'s clue`
  else if (canGuess) what = allUsed ? "All guesses used. End the turn." : "Pick a card"
  else what = myTurn ? "Your side is guessing" : `${turnName} is guessing`

  let footer = null
  if (g.phase === "clue" && myTurn && amCluegiver) {
    footer = <FooterButton bg={color} textColor="#FFFFFF" onClick={() => act("giveClue", { word: draft, number }).then(() => { setDraft(""); setNumber(null) })} disabled={!draft.trim() || !number}>Give clue</FooterButton>
  } else if (canGuess) {
    footer = (
      <>
        <FooterButton small bg={color} textColor="#FFFFFF" onClick={() => act("submitGuess", { card: g.selected })} disabled={g.selected == null || allUsed}>Submit guess</FooterButton>
        <FooterButton small variant="secondary" onClick={() => act("endTurn")}>End turn</FooterButton>
      </>
    )
  }

  const status = { label: me ? `You're ${SIDE_NAME[myTeam]}${amCluegiver ? " · cluegiver" : ""}` : "Watching", right: <NeededToWin /> }
  const seesColors = g.cards.some(c => !c.revealed && c.color)

  return (
    <Screen status={status} timer={{ name: "clue" }} turn={{ color, who: `${turnName}'s turn`, what }} pausable footer={footer}
      board={
        <>
          <RevealBanner />
          {g.phase === "guess" && (
            <div data-testid="clue" style={{ padding: `12px ${SIDE}px 4px`, textAlign: "center" }}>
              <span style={{ fontSize: FONT_SIZE.headingLg, fontWeight: FONT_WEIGHT.black, color, letterSpacing: "0.03em", overflowWrap: "anywhere" }}>{g.clue.word}</span>
              <span style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, opacity: OPACITY.muted, marginLeft: 10 }}>{g.clue.number}</span>
              <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.muted, marginTop: 2 }}>
                {allUsed ? "All guesses used" : `Guesses used: ${g.guesses} of ${g.clue.number + 1}`}
              </div>
            </div>
          )}
          <Board cards={g.cards} selected={g.selected} showColors={seesColors && showColors}
            onTap={canGuess && !allUsed ? id => act("select", { card: id }).catch(e => toast(e.message)) : null} />
          {seesColors && (
            <div style={{ padding: `0 ${SIDE}px`, textAlign: "right" }}>
              <button onClick={() => setShowColors(v => !v)}
                style={{ background: "transparent", color: theme.ink, opacity: OPACITY.moderate, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, textDecoration: "underline", textUnderlineOffset: 3, padding: "4px 0" }}>
                {showColors ? "Hide colors" : "Show colors"}
              </button>
            </div>
          )}
          {g.phase === "clue" && myTurn && amCluegiver && <ClueForm draft={draft} setDraft={setDraft} number={number} setNumber={setNumber} color={color} />}
        </>
      }
    />
  )
}
