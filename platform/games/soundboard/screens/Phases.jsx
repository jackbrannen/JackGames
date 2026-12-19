// Sound Board's phase screens: writing words, the It's pick, the 3-2-1
// and Sounds!, the side's shared guess, the result, and the top-up.
import { Recap, RecapCard, Dim, Strong } from "../../../app/components/Recap.jsx"
import { useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { teamColor } from "../../../app/components/teams.js"
import { useCountdown } from "../../../app/room/useCountdown.js"
import Screen, { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Lead, Note, Label, Section, WaitingNote } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, RED } from "../../../app/components/styles.js"
import { HAND, TOPUP, MAX_PICKS, SIDE_NAME, COUNTDOWN_MS } from "../game.js"
import { Page, Board, WordBoxes, filled, hasDupes, useDummyFill } from "./parts.jsx"

function Writing({ n, done, action, title, note }) {
  const { view, act } = useRoomCtx()
  const [words, setWords] = useState(() => Array(n).fill(""))
  useDummyFill(n, setWords, !done)
  const footer = !view.me ? null
    : done ? <IdleFooter />
      : <FooterButton onClick={() => act(action, { words })} disabled={!filled(words) || hasDupes(words)}>Submit</FooterButton>
  return (
    <Page label={title} footer={footer}>
      {done ? <WaitingNote /> : view.me ? (
        <>
          <Title note={note}>{title}</Title>
          <WordBoxes words={words} setWords={setWords} />
        </>
      ) : <Lead>Everyone is writing words.</Lead>}
    </Page>
  )
}

export function Submit() {
  const { view } = useRoomCtx()
  return <Writing n={HAND} done={view.game.written.includes(view.me)} action="submitWords" title="Your 5 sounds"
    note="Write 5 words or phrases someone could make sound effects for. Anything goes: real sound effects, or something more abstract." />
}

export function Topup() {
  const { view } = useRoomCtx()
  return <Writing n={TOPUP} done={view.game.topped.includes(view.me)} action="submitTopup" title="More words needed"
    note="The word pool is almost empty. Write 3 more sounds." />
}

function useTurn() {
  const { view, def, theme, nameOf } = useRoomCtx()
  const g = view.game
  const me = view.players.find(p => p.id === view.me)
  return {
    g,
    isIt: !!view.me && view.me === g.it,
    onSide: me?.team === g.turn,
    color: teamColor(def, theme, g.turn),
    side: SIDE_NAME[g.turn],
    itName: nameOf(g.it),
  }
}

export function Pick() {
  const { act } = useRoomCtx()
  const { g, isIt, color, side, itName } = useTurn()
  const [picked, setPicked] = useState([])
  const toggle = id => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : p.length < MAX_PICKS ? [...p, id] : p))
  return (
    <Page turn={{ color, who: `${side}' turn`, what: isIt ? "Pick 1 to 3 words. Only you see your picks." : `${itName} is choosing` }}
      board={<Board selected={isIt ? picked : []} onTap={isIt ? toggle : null} />}
      footer={isIt ? <FooterButton onClick={() => act("lockIn", { ids: picked })} disabled={!picked.length}>Lock in</FooterButton> : null}>
      {isIt && <Note mb={0}>After a quick 3-2-1 you get {g.soundS} seconds to make sounds for them. No talking, no miming.</Note>}
    </Page>
  )
}

function ItWords({ caption }) {
  const { view } = useRoomCtx()
  const words = (view.game.picks ?? []).map(id => view.game.board.find(w => w?.id === id)?.text).filter(Boolean)
  return (
    <>
      <div style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.normal, marginBottom: 16 }}>{caption}</div>
      <div data-testid="it-words" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {words.map(t => <div key={t} style={{ fontSize: FONT_SIZE.word, fontWeight: FONT_WEIGHT.black, letterSpacing: "-1px", lineHeight: 1.05, overflowWrap: "anywhere" }}>{t}</div>)}
      </div>
    </>
  )
}

// 3, 2, 1, half a second each. The It sees their words already.
export function Countdown() {
  const { isIt, itName } = useTurn()
  const c = useCountdown("countdown")
  const secs = c ? Math.max(1, Math.min(3, Math.ceil(c.ms / (COUNTDOWN_MS / 3)))) : 3
  return (
    <Screen footer={<FooterText>Get ready</FooterText>} hideWaiting>
      <div style={{ minHeight: "60dvh", display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" }}>
        <div data-testid="countdown" style={{ fontSize: FONT_SIZE.huge * 2, fontWeight: FONT_WEIGHT.black, lineHeight: 1, marginBottom: 20 }}>{secs}</div>
        {isIt ? <ItWords caption="Get ready to make sounds" /> : <Lead>{itName} is about to make sounds…</Lead>}
      </div>
    </Screen>
  )
}

// The sound time (4, 7 or 10 s) on an inverted screen with a draining bar.
export function Sounds() {
  const { theme } = useRoomCtx()
  const { g, isIt } = useTurn()
  const c = useCountdown("sounds")
  const pct = c ? Math.max(0, Math.min(100, (c.ms / (g.soundS * 1000)) * 100)) : 100
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 30, background: "#FFFFFF", color: theme.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center" }}>
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: 10, background: "#E3F3EA" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: theme.bg, transition: "width 0.1s linear" }} />
      </div>
      {isIt ? <ItWords caption="Make sounds!" /> : <div data-testid="sounds" style={{ fontSize: FONT_SIZE.huge * 2, fontWeight: FONT_WEIGHT.black, letterSpacing: "-2px" }}>Sounds!</div>}
    </div>
  )
}

export function Guessing() {
  const { act, toast } = useRoomCtx()
  const { g, isIt, onSide, color, side, itName } = useTurn()
  const canGuess = onSide && !isIt
  const what = canGuess ? "Pick up to 3 words you think they meant" : isIt ? "Your side is guessing" : `${side} are guessing`
  return (
    <Page turn={{ color, who: `${side}' turn`, what }}
      board={<Board selected={g.guess} onTap={canGuess ? id => act("select", { id }).catch(e => toast(e.message)) : null} />}
      footer={canGuess ? <FooterButton onClick={() => act("submitGuess")} disabled={!g.guess.length}>Submit guess</FooterButton> : null}>
      {canGuess && <Note mb={0}>Your side shares one guess: anyone can tap, and anyone submits it.</Note>}
      {!canGuess && <Note mb={0}>{isIt ? "Watch your side pick." : `${itName} made the sounds.`}</Note>}
    </Page>
  )
}

// A missed word comes without its text: it's still on the board.
function Row({ w, sign, good }) {
  const secret = w.text === undefined
  return (
    <div data-testid="result-row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: good ? "#1F806C" : "#C44555", color: "#FFFFFF" }}>
      <div style={{ minWidth: 34, fontWeight: FONT_WEIGHT.black, fontSize: FONT_SIZE.body }}>{sign}{w.value}</div>
      <div style={{ flex: 1, minWidth: 0, fontWeight: secret ? FONT_WEIGHT.semibold : FONT_WEIGHT.bold, fontStyle: secret ? "italic" : undefined, opacity: secret ? OPACITY.moderate : 1, fontSize: FONT_SIZE.body, overflowWrap: "anywhere" }}>{secret ? "Secret word" : w.text}</div>
      <div aria-hidden="true" style={{ fontSize: FONT_SIZE.bodyLg }}>{good ? "✓" : "✗"}</div>
    </div>
  )
}

export function Results() {
  const { view, act, def, theme, nameOf } = useRoomCtx()
  const g = view.game
  const r = g.last
  const ready = view.gate?.readyIds.includes(view.me)
  const footer = !view.me ? null
    : ready ? <IdleFooter />
      : <FooterButton onClick={() => act("ready")}>{g.winner ? "See who won" : "Got it"}</FooterButton>
  const group = (label, list, sign, good, note) => list.length > 0 && (
    <div style={{ marginBottom: 16 }}>
      <Label>{label}</Label>
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>{list.map((w, i) => <Row key={w.id ?? i} w={w} sign={sign} good={good} />)}</div>
      {note && <Note mb={0}>{note}</Note>}
    </div>
  )
  return (
    <Page turn={{ color: teamColor(def, theme, r.team), who: `${SIDE_NAME[r.team]}' results`, what: `${nameOf(r.it)}'s sounds` }} footer={footer}>
      <Title testId="result-total">{r.total >= 0 ? `+${r.total}` : r.total} points</Title>
      {group("Correct", r.correct, "+", true)}
      {group("Guessed wrong", r.wrong, "-", false)}
      {group(r.missed.length === 1 ? "Missed a word" : `Missed ${r.missed.length} words`, r.missed, "-", false, r.missed.length === 1 ? "It's still on the board, so it stays secret." : "They're still on the board, so they stay secret.")}
    </Page>
  )
}

// Under the winner: every word this game, who wrote it and who scored it.
export function EndExtra() {
  const { view, theme, def, nameOf } = useRoomCtx()
  const words = view.game?.words
  if (!words) return null
  const first = id => nameOf(id).split(" ")[0]
  const past = view.game.past ?? []
  const chips = (list, bg, ink) => list.map(w => (
    <span key={w.id} style={{ background: bg, color: ink, padding: "4px 8px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, overflowWrap: "anywhere" }}>{w.text} <span style={{ fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate }}>{w.value}</span></span>
  ))
  return (
    <div>
      {past.length > 0 && (
        <Recap title="Turn by turn">
          {past.map((t, i) => (
            <RecapCard key={i} label={<>
              <Dim>Turn {i + 1} · </Dim><Strong>{nameOf(t.it)}</Strong><Dim> for </Dim><Strong>{SIDE_NAME[t.team]}</Strong><Dim> · </Dim><Strong>{t.total > 0 ? `+${t.total}` : t.total}</Strong>
            </>}>
              {t.correct.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4, fontSize: FONT_SIZE.min }}><Dim>Got</Dim>{chips(t.correct, theme.good ?? "#1F8A4C", "#FFFFFF")}</div>}
              {t.missed.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4, fontSize: FONT_SIZE.min }}><Dim>Missed</Dim>{chips(t.missed, theme.dark, theme.onDark)}</div>}
              {t.wrong.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4, fontSize: FONT_SIZE.min }}><Dim>Wrong</Dim>{chips(t.wrong, RED, "#FFFFFF")}</div>}
            </RecapCard>
          ))}
        </Recap>
      )}
      <div style={{ marginTop: 28 }} />
      <Section>Every word this game</Section>
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {words.map(w => (
          <div key={w.id} style={{ padding: "10px 14px", background: theme.panel, fontSize: FONT_SIZE.small, lineHeight: 1.45 }}>
            <span style={{ fontWeight: FONT_WEIGHT.black }}>{w.text}</span>
            <span style={{ opacity: OPACITY.moderate }}> · written by </span>
            <span style={{ fontWeight: FONT_WEIGHT.heavy }}>{first(w.by)}</span>
            {w.scoredBy.length > 0 && (
              <>
                <span style={{ opacity: OPACITY.moderate }}> · scored by </span>
                <span style={{ fontWeight: FONT_WEIGHT.heavy }}>{[...new Set(w.scoredBy)].map(first).join(", ")}</span>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

