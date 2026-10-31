// Decrypto's turn, one screen for all three steps: the Encryptor writes 3
// clues for the code; the sides decode and intercept on their shared
// boards; then the code comes out. Under it, the clues so far.
import { useEffect, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import DragBoard from "../../../app/components/DragBoard.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import { Lead, Note, Label, Section, ScoreChip } from "../../../app/components/kit.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE, fitFont } from "../../../app/components/styles.js"
import { SIDES, SIDE_NAME, ROUNDS, DIGITS, interceptOn } from "../game.js"

const otherSide = t => (t === "boys" ? "girls" : "boys")

// "Boys ✓1 ✕0": Interceptions and Miscommunications.
export function Tokens() {
  const { view, def, theme } = useRoomCtx()
  const g = view.game
  return SIDES.map(t => (
    <ScoreChip key={t} color={teamColor(def, theme, t)}>
      {SIDE_NAME[t]} ✓{g.intercepts[t]} ✕{g.miscomms[t]}
    </ScoreChip>
  ))
}

export const Digit = ({ d, bg, ink = "#000000" }) => (
  <div style={{ width: 52, height: 52, flexShrink: 0, background: bg, color: ink, display: "flex", alignItems: "center", justifyContent: "center", fontSize: FONT_SIZE.headingLg, fontWeight: FONT_WEIGHT.black }}>{d}</div>
)

function Keywords({ team, highlight = [] }) {
  const { view, theme, def } = useRoomCtx()
  const words = view.game.keywords[team]
  if (!words) return null
  return (
    <div data-testid="keywords" style={{ padding: `12px ${SIDE}px`, background: theme.panel }}>
      <Label>Your keywords</Label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
        {words.map((w, i) => {
          const on = highlight.includes(i + 1)
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", minWidth: 0, background: on ? theme.accent : theme.input, color: on ? "#000000" : theme.ink }}>
              <span style={{ width: 22, height: 22, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: teamColor(def, theme, team), color: "#FFFFFF", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black }}>{i + 1}</span>
              <span style={{ flex: 1, minWidth: 0, containerType: "inline-size" }}>
                <span style={{ display: "block", fontSize: fitFont(w, FONT_SIZE.small), fontWeight: FONT_WEIGHT.heavy, textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "clip" }}>{w}</span>
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// One side's clues so far, under the keyword number each one pointed to.
// Four columns during play; the end screen has room for two.
export function ClueSheet({ team, columns = 4 }) {
  const { view, theme, def } = useRoomCtx()
  const g = view.game
  const words = g.keywords[team]
  const cols = [1, 2, 3, 4].map(n => g.history.filter(h => h.team === team && h.clues).map(h => h.clues[h.code.indexOf(n)]).filter(Boolean))
  if (!g.history.some(h => h.team === team)) return null
  return (
    <div data-testid={`sheet-${team}`} style={{ marginTop: 24 }}>
      <Section>{SIDE_NAME[team]}' clues so far</Section>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 4 }}>
        {cols.map((list, i) => (
          <div key={i} style={{ background: theme.panel, minWidth: 0 }}>
            <div style={{ background: teamColor(def, theme, team), color: "#FFFFFF", padding: "6px 8px", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, overflowWrap: "break-word", hyphens: "auto" }}>
              {words ? <>{i + 1}<br />{words[i]}</> : i + 1}
            </div>
            {list.map((c, k) => <div key={k} style={{ padding: "6px 8px", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, overflowWrap: "anywhere", borderTop: k ? `2px solid rgba(${theme.inkRgb},0.3)` : "none" }}>{c}</div>)}
          </div>
        ))}
      </div>
    </div>
  )
}

function ClueForm({ clues, setClues }) {
  const { view, theme } = useRoomCtx()
  const code = view.game.code
  return (
    <>
      <Label>Your code</Label>
      {[0, 1, 2].map(i => (
        <div key={i} style={{ display: "flex", marginBottom: 8 }}>
          <Digit d={code[i]} bg={theme.accent} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <TextEntry value={clues[i]} onChange={v => setClues(c => c.map((x, j) => (j === i ? v : x)))} placeholder={`Clue for ${code[i]}`} maxLength={40} />
          </div>
        </div>
      ))}
      <Note mb={0}>Each clue hints at the keyword with that number. The other side hears every clue too.</Note>
    </>
  )
}

function useDummyClues(setClues, when) {
  const { view, act } = useRoomCtx()
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!view.isDummy || !view.me || !when || done) return
    setDone(true)
    Promise.all([0, 1, 2].map(() => act("idea").then(r => r.idea))).then(setClues).catch(() => {})
  }, [view.isDummy, view.me, when])
}

function GuessBoard({ team, editable }) {
  const { view, act, def, theme } = useRoomCtx()
  const g = view.game
  const color = teamColor(def, theme, team)
  const chips = DIGITS.map(d => ({ id: d, label: d, bg: color, ink: "#FFFFFF" }))
  const slots = g.clues.map((c, i) => ({ key: `s${i}`, label: c, chip: g.board?.[i] ?? null }))
  return (
    <DragBoard id={`guess-${team}`} chips={chips} slots={slots} columns={1} editable={editable}
      onMove={(chip, to, from) => act("move", { chip, to, from })} emptyTray="All 3 placed" trayLabel={editable ? "Drag the numbers onto the clues. Your side sees it live." : null} />
  )
}

function Reveal() {
  const { view, def, theme } = useRoomCtx()
  const g = view.game
  const o = g.outcome
  const team = SIDE_NAME[o.team]
  const foe = otherSide(o.team)
  const line = (ok, text, testId) => <div data-testid={testId} style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy, marginBottom: 6, color: ok ? theme.good : theme.bad }}>{text}</div>
  return (
    <div style={{ marginBottom: 8 }}>
      <Label>The code was</Label>
      <div data-testid="code" style={{ display: "flex", gap: 8, marginBottom: 16 }}>{o.code.map((d, i) => <Digit key={i} d={d} bg={theme.accent} />)}</div>
      {o.timedOut
        ? line(false, `Time ran out. ${team} miscommunicated. +1 Miscommunication`, "decode-line")
        : line(o.decoded, o.decoded ? `${team} decoded it.` : `${team} miscommunicated (guessed ${o.decode.join("")}). +1 Miscommunication`, "decode-line")}
      {interceptOn(g.turn) && !o.timedOut && (
        <div data-testid="intercept-line" style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy, color: o.intercepted ? teamColor(def, theme, foe) : theme.ink, opacity: o.intercepted ? 1 : OPACITY.moderate }}>
          {o.intercepted ? `${SIDE_NAME[foe]} intercepted! +1 Interception` : `${SIDE_NAME[foe]} didn't crack it (guessed ${o.intercept.join("")}).`}
        </div>
      )}
    </div>
  )
}

export default function Play() {
  const { view, act, def, theme, nameOf } = useRoomCtx()
  const g = view.game
  const me = view.me
  const myTeam = g.myTeam
  const amEncryptor = !!me && me === g.encryptor
  const myTurn = myTeam === g.turnTeam
  const guessing = g.phase === "guess" && !!myTeam && (myTurn || interceptOn(g.turn)) && !amEncryptor
  const locked = myTeam && g.locked[myTeam]
  const [clues, setClues] = useState(["", "", ""])
  useDummyClues(setClues, g.phase === "clue" && amEncryptor)
  const color = teamColor(def, theme, g.turnTeam)
  const side = SIDE_NAME[g.turnTeam]

  let what
  if (g.phase === "clue") what = amEncryptor ? "You're the Encryptor" : `${nameOf(g.encryptor)} is writing clues`
  else if (g.phase === "guess") what = guessing ? (locked ? "Locked in" : myTurn ? "Decode your side's code" : "Intercept their code") : amEncryptor ? "Your side is decoding" : myTeam && !myTurn ? "Just listen this round" : "Guessing"
  else what = "The code"

  let footer = null
  if (g.phase === "clue" && amEncryptor) {
    const missing = clues.some(c => !c.trim())
    footer = <FooterButton onClick={() => act("submitClues", { clues }).then(() => setClues(["", "", ""]))} disabled={missing}>{missing ? "Write all 3 clues" : "Submit clues"}</FooterButton>
  } else if (guessing && !locked) {
    const full = (g.board ?? []).every(d => d != null)
    footer = <FooterButton onClick={() => act("lockIn")} disabled={!full}>{full ? (myTurn ? "Lock in decode" : "Lock in intercept") : "Pick all 3 digits"}</FooterButton>
  } else if (g.phase === "reveal" && me) {
    footer = view.gate?.readyIds.includes(me)
      ? <FooterText>Waiting for the others.</FooterText>
      : <FooterButton onClick={() => act("ready")}>{g.winner ? "See who won" : "Next round"}</FooterButton>
  }

  return (
    <Screen status={{ label: `Round ${Math.ceil(g.turn / 2)} of ${ROUNDS}`, right: <Tokens /> }} timer={{ name: "clue" }}
      turn={{ color, who: `${side}' turn`, what }} pausable footer={footer}
      board={<>{myTurn && <Keywords team={myTeam} highlight={amEncryptor && g.code ? g.code : []} />}</>}>
      {g.phase === "clue" && (amEncryptor ? <ClueForm clues={clues} setClues={setClues} /> : <Lead>{nameOf(g.encryptor)} is writing 3 clues for {myTurn ? "your" : `${side}'`} code.</Lead>)}
      {g.phase === "guess" && (
        <>
          {guessing && !locked && <GuessBoard team={myTeam} editable />}
          {guessing && locked && <><Lead>Locked in. Waiting for the other side.</Lead><GuessBoard team={myTeam} editable={false} /></>}
          {amEncryptor && <><Lead>Your side is decoding your clues.</Lead><GuessBoard team={myTeam} editable={false} /></>}
          {!guessing && !amEncryptor && (
            <>
              <Lead>{myTeam ? "No intercepting in round 1. Just listen." : `${side} are decoding.`}</Lead>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {g.clues.map((c, i) => <div key={i} style={{ background: theme.panel, padding: "12px 16px", fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, overflowWrap: "anywhere" }}>{c}</div>)}
              </div>
            </>
          )}
        </>
      )}
      {g.phase === "reveal" && <Reveal />}
      <ClueSheet team={g.turnTeam} />
    </Screen>
  )
}
