// A team's turn: anyone on the team picks a word from the hand and a zone
// (everyone sees the pick live, in a header that stays at the top while
// you scroll), then Place it. The Knower taps where it really goes. Right:
// keep going or stop. Wrong: a penalty word and the turn passes.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText, FooterRows } from "../../../app/components/Footer.jsx"
import { Modal, modalStyle } from "../../../app/components/Modal.jsx"
import { Lead, Note, Label, Section, Name } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, FOOTER_H, SIDE, RED, GREEN } from "../../../app/components/styles.js"
import { Page, Board, ZoneChip, WordChip, CHIP, TEAM_LABEL, useTeamColor } from "./parts.jsx"
import { alpha, MUTED } from "../../../app/theme.js"

// The word and the zone in play, pinned under the status bar.
function SelectionBar({ label, word, zone, note, testId = "selection-bar" }) {
  const { theme } = useRoomCtx()
  const ref = useRef(null)
  const [top, setTop] = useState(0)
  useLayoutEffect(() => {
    const bar = ref.current?.parentElement?.querySelector('[data-testid="status-bar"]')
    if (bar) setTop(bar.offsetHeight)
  })
  const empty = text => <span style={{ ...CHIP, border: `2px dashed ${alpha(theme.ink, MUTED)}`, padding: "4px 8px", fontWeight: FONT_WEIGHT.bold }}>{text}</span>
  return (
    <div ref={ref} data-testid={testId} style={{ position: "sticky", top, zIndex: 30, background: theme.bg, borderBottom: `2px solid ${alpha(theme.ink, 0.15)}`, padding: `12px ${SIDE}px` }}>
      <Label>{label}</Label>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        {word ? <WordChip>{word}</WordChip> : empty("Pick a word")}
        <span style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.moderate }}>in the</span>
        {zone ? <ZoneChip zone={zone} /> : empty("Pick a zone")}
      </div>
      {note && <div style={{ marginTop: 8 }}><Note mb={0}>{note}</Note></div>}
    </div>
  )
}

function Result({ last, onClose }) {
  const { theme, nameOf } = useRoomCtx()
  const title = last.correct ? "Correct!" : "Incorrect"
  return (
    <Modal theme={theme} onClose={onClose} testId="result">
      <div data-testid="result-title" style={{ background: last.correct ? GREEN : RED, color: "#FFFFFF", margin: "-24px -24px 0", padding: "18px 24px", fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black }}>{title}</div>
      <p style={modalStyle.body}><Name color={theme.nameOnMid}>{nameOf(last.by)}</Name> ({TEAM_LABEL[last.team]}) {last.correct ? "got it:" : "guessed:"}</p>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold }}>
        <WordChip>{last.text}</WordChip> {last.correct ? "belongs in the" : "in the"} <ZoneChip zone={last.guessed} />
      </div>
      {!last.correct && (
        <>
          <p style={modalStyle.body}>But the Knower moved it:</p>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold }}><WordChip>{last.text}</WordChip> → <ZoneChip zone={last.actual} /></div>
          <p style={modalStyle.body}>{TEAM_LABEL[last.team]} take {last.penalty === 2 ? "2 new words" : "a new word"} as a penalty.</p>
        </>
      )}
      <button onClick={onClose} style={modalStyle.action(theme.accent, theme.onAccent)}>Continue</button>
    </Modal>
  )
}

function Hand({ team, interactive, selected, onPick }) {
  const { view, theme } = useRoomCtx()
  const color = useTeamColor()
  const g = view.game
  const cards = g.cards.filter(c => c.owner === team && !c.zone)
  const active = team === g.active
  return (
    <div data-testid={`hand-${team}`} style={{ background: active ? theme.panel : theme.mid, color: active ? theme.onPanel : theme.onMid, padding: "10px 14px", marginBottom: 4 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ background: color(team), color: "#FFFFFF", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, padding: "3px 9px" }}>{TEAM_LABEL[team]}</span>
        <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy }}>{cards.length} {cards.length === 1 ? "word" : "words"}</span>
      </div>
      {cards.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {cards.map(c => (
            <WordChip key={c.id} testId="hand-word" muted={!active} selected={selected === c.id} onClick={interactive ? () => onPick(c.id) : undefined}>{c.text}</WordChip>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Playing() {
  const { view, act, toast, nameOf } = useRoomCtx()
  const color = useTeamColor()
  const g = view.game
  const me = view.me
  const isKnower = me === g.knower
  const myTeam = g.teams[me]
  const myTurn = !!myTeam && myTeam === g.active
  const picking = myTurn && !g.pending && !g.decision
  const judging = isKnower && !!g.pending
  const [inspect, setInspect] = useState(null)
  const [choice, setChoice] = useState(null)
  const [seen, setSeen] = useState(g.last?.n ?? 0)
  useEffect(() => { setChoice(null) }, [g.pending?.card])

  const textOf = id => g.cards.find(c => c.id === id)?.text ?? ""
  const sel = g.sel ?? { card: null, zone: null }
  // Taps build on this phone's latest pick, not the last view: a word then a
  // zone in quick succession must not undo the word.
  const pick = useRef(sel)
  useEffect(() => { pick.current = sel }, [g.sel])
  const select = (card, zone) => {
    pick.current = { card, zone }
    act("select", { card, zone }).catch(e => toast(e.message))
  }

  let zone, onTap
  if (judging) {
    zone = choice
    onTap = z => setChoice(prev => (prev === z ? null : z))
  } else if (picking) {
    zone = inspect ?? sel.zone
    onTap = z => {
      setInspect(null)
      select(pick.current.card, pick.current.zone === z ? null : z)
    }
  } else {
    zone = inspect ?? (g.pending ? null : sel.zone)
    onTap = z => setInspect(prev => (prev === z ? null : z))
  }

  const team = TEAM_LABEL[g.active]
  let turn
  if (judging) turn = { color: color(g.active), who: "Your turn", what: `Where does "${textOf(g.pending.card)}" really go?` }
  else if (g.pending) turn = { color: color(g.active), who: `${team}' guess`, what: "Waiting for the Knower" }
  else if (myTurn && g.decision) turn = { color: color(g.active), who: "Nice!", what: "Keep going?" }
  else if (myTurn) turn = { color: color(g.active), who: "Your team's turn", what: "Pick a word and a zone" }
  else turn = { color: color(g.active), who: `${team}' turn`, what: isKnower ? "Waiting for their guess" : "Watch where things go" }

  let footer = null
  let footerH = FOOTER_H
  if (picking) {
    footer = <FooterButton disabled={!sel.card || !sel.zone} onClick={() => act("guess", { card: sel.card, zone: sel.zone })}>Place it</FooterButton>
  } else if (myTurn && g.decision) {
    footerH = FOOTER_H * 2
    footer = (
      <FooterRows
        top={<FooterButton onClick={() => act("keepGoing", { go: true })}>Try another word</FooterButton>}
        bottom={<FooterButton small variant="secondary" onClick={() => act("keepGoing", { go: false })}>Stop here</FooterButton>} />
    )
  } else if (judging) {
    footer = <FooterButton disabled={!choice} onClick={() => act("resolve", { zone: choice })}>Confirm</FooterButton>
  } else if (me) {
    footer = <FooterText>{g.pending ? "Waiting for the Knower" : `Waiting for ${team}`}</FooterText>
  }

  // The pinned header: the Knower's call to make, or the pick being built.
  let bar = null
  if (g.pending) {
    bar = (
      <SelectionBar testId="pending" label={<><Name>{nameOf(g.pending.by)}</Name> ({team}) placed</>} word={textOf(g.pending.card)} zone={g.pending.zone}
        note={judging ? "Tap the zone where it really belongs, then Confirm." : null} />
    )
  } else if ((sel.card || sel.zone || picking) && !g.decision) {
    bar = <SelectionBar label={myTurn ? "Your pick" : `${team}' pick`} word={sel.card ? textOf(sel.card) : null} zone={sel.zone} />
  }

  return (
    <Page footer={footer} footerH={footerH} turn={turn} board={bar}>
      {g.firstEmpty && (
        <Lead>🎉 {TEAM_LABEL[g.firstEmpty]} emptied their hand! {TEAM_LABEL[g.firstEmpty === "boys" ? "girls" : "boys"]} get one more turn to tie.</Lead>
      )}
      {myTurn && g.decision && <Lead>Keep going? A miss now costs you 2 words instead of 1.</Lead>}
      <Board cards={g.cards} texts={isKnower ? g.rules : g.hints} textLabel={isKnower ? "Rules" : "Hints"} selected={zone} onTap={onTap} />
      <Section>Hands</Section>
      <Hand team={g.active} interactive={picking} selected={sel.card} onPick={id => select(pick.current.card === id ? null : id, pick.current.zone)} />
      <Hand team={g.active === "boys" ? "girls" : "boys"} />
      {g.last && g.last.n > seen && <Result last={g.last} onClose={() => setSeen(g.last.n)} />}
    </Page>
  )
}
