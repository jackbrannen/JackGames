// Hearing Voices' screens: "Get ready" (who does voices, who submits), the
// live board (8 cards around the emoji), and Time's up with the turn's
// recap. Under the end screen, every round's results and the high scores.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { useReveal, RevealCard, AfterReveal } from "../../../app/components/Reveal.jsx"
import Screen, { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Lead, Note, Section, ScoreChip, Name } from "../../../app/components/kit.jsx"
import { teamColor } from "../../../app/components/teams.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE } from "../../../app/components/styles.js"
import { SIDES, SIDE_NAME, CARD } from "../game.js"

const cardSrc = slug => `/hearingvoices/voices/${CARD[slug]?.file}`
const cardName = slug => CARD[slug]?.name ?? slug
const RING = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2]]
const FEEDBACK_MS = 900
const signed = n => (n >= 0 ? `+${n}` : `${n}`)

// Every card image, fetched once in the background as soon as a game is on
// screen, so a new board shows at once (they're small and cached for a year).
let preloaded = false
function usePreloadCards() {
  useEffect(() => {
    if (preloaded) return
    preloaded = true
    for (const slug of Object.keys(CARD)) { const img = new Image(); img.src = cardSrc(slug) }
  }, [])
}

const ANIM = `
  @keyframes hvPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.65; } }
  @keyframes hvIn { from { transform: translateY(-40%); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
  @keyframes hvRise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
`

export function Scores() {
  const { view, def, theme } = useRoomCtx()
  const g = view.game
  if (g.collab) return <ScoreChip color={theme.collab}>Score {g.score}</ScoreChip>
  return SIDES.map(t => <ScoreChip key={t} color={teamColor(def, theme, t)}>{SIDE_NAME[t]} {g.scores[t]}</ScoreChip>)
}

function useTurn() {
  const { view, def, theme, nameOf } = useRoomCtx()
  const g = view.game
  const me = view.players.find(p => p.id === view.me)
  const isGiver = !!view.me && view.me === g.giver
  const isSubmitter = !!view.me && view.me === g.submitter
  const onTeam = !!me && (g.collab || me.team === g.team)
  return {
    g, isGiver, isSubmitter, onTeam,
    canSelect: onTeam && !isGiver,
    color: g.collab ? theme.collab : teamColor(def, theme, g.team),
    who: g.collab ? `${nameOf(g.giver)}'s turn` : `${SIDE_NAME[g.team]}' turn`,
    giverName: nameOf(g.giver),
    submitterName: nameOf(g.submitter),
  }
}

function Page({ turn, footer, timer, pausable, board, children }) {
  const { view } = useRoomCtx()
  usePreloadCards()
  const g = view.game
  return (
    <Screen status={{ label: `Turn ${g.turnNo} of ${g.turnsTotal}`, right: <Scores /> }} turn={turn} timer={timer} pausable={pausable} board={board} footer={footer}>
      <style>{ANIM}</style>
      {children}
    </Screen>
  )
}

function RoleRow({ name, role, mine }) {
  const { theme } = useRoomCtx()
  return (
    <div style={{ display: "flex", flexDirection: "column", padding: "10px 14px", background: mine ? theme.accent : theme.mid, color: mine ? theme.onAccent : theme.onMid }}>
      <span style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black, overflowWrap: "anywhere" }}>{name}</span>
      <span style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.normal }}>{role}</span>
    </div>
  )
}

export function Reveal() {
  const { act, players } = useRoomCtx()
  const { g, isGiver, isSubmitter, onTeam, color, who, giverName, submitterName } = useTurn()
  // Anyone besides the voice and the submitter? With only those two, no
  // "the rest help" line.
  const helpers = players.filter(p => !p.left && (g.collab || p.team === g.team) && p.id !== g.giver && p.id !== g.submitter).length
  return (
    <Page turn={{ color, who, what: "Get ready" }} footer={isGiver ? <FooterButton onClick={() => act("begin")}>Start</FooterButton> : <FooterText>Waiting for {giverName} to start</FooterText>}>
      <Title testId="get-ready">Get ready for turn {g.turnNo} of {g.turnsTotal}</Title>
      <div style={{ background: color, padding: 14, marginBottom: 16, display: "flex", flexDirection: "column", gap: 6 }}>
        {!g.collab && <div style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, color: "#FFFFFF", marginBottom: 4 }}>{SIDE_NAME[g.team]} up next</div>}
        <RoleRow name={giverName} role="Doing voices" mine={isGiver} />
        <RoleRow name={submitterName} role="Submitting answers" mine={isSubmitter} />
        {helpers > 0 && (
          <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, color: onTeam && !isGiver && !isSubmitter ? "#FFF3B0" : "#FFFFFF", padding: "4px 2px" }}>
            {g.collab ? `Everyone else helps ${submitterName}` : `The rest of ${SIDE_NAME[g.team]} help ${submitterName}`}
          </div>
        )}
      </div>
      <Lead>{isGiver ? "When you start, you'll see which character to be. Say the emoji's name once, in their voice." : !onTeam ? "Don't guess this turn." : "Listen for the voice, then tap the character it was."}</Lead>
    </Page>
  )
}

// The 3×3 board: 8 cards around the emoji. The clue-giver's secret card has
// a green ring; the side's pick has a yellow border and who picked it.
function Board({ canSelect, onSelect, badges }) {
  const { view, theme, nameOf } = useRoomCtx()
  const g = view.game
  const [flash, setFlash] = useState(null)
  const seen = useRef(g.last?.n ?? 0)
  useEffect(() => {
    if (!g.last || g.last.n === seen.current) return
    seen.current = g.last.n
    setFlash(g.last)
    const t = setTimeout(() => setFlash(null), FEEDBACK_MS)
    return () => clearTimeout(t)
  }, [g.last?.n, g.entries.length])
  const initials = id => nameOf(id).split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase()
  return (
    <div style={{ padding: `8px ${SIDE - 12}px 4px` }}>
      <div data-testid="feedback" style={{ height: 32, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 6, background: flash ? (flash.right ? theme.good : theme.bad) : "transparent", color: "#FFFFFF", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, transition: "background 0.2s" }}>
        {flash ? (flash.right ? `Correct ${signed(flash.points)}` : `Incorrect ${signed(flash.points)}`) : ""}
      </div>
      <div data-testid="hv-board" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4 }}>
        {RING.map(([row, col], i) => {
          const slug = g.cards[i]
          const picked = g.selected === slug
          const secret = g.correct === slug
          return (
            <div key={slug} style={{ gridRow: row + 1, gridColumn: col + 1, position: "relative", aspectRatio: "3 / 4" }}>
              <button data-testid="voice-card" data-slug={slug} aria-label={cardName(slug)} aria-pressed={picked}
                onClick={canSelect ? () => onSelect(slug) : undefined} aria-disabled={!canSelect || undefined}
                style={{ width: "100%", height: "100%", padding: 0, overflow: "hidden", background: theme.dark, border: `3px solid ${picked ? theme.accent : "transparent"}`, cursor: canSelect ? "pointer" : "default", pointerEvents: canSelect ? undefined : "none" }}>
                <img src={cardSrc(slug)} alt={cardName(slug)} draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              </button>
              {secret && <div data-testid="secret-ring" style={{ position: "absolute", inset: -5, border: `5px solid ${theme.good}`, pointerEvents: "none", animation: "hvPulse 1.8s ease-in-out infinite" }} />}
              {picked && g.selectedBy && (
                <div style={{ position: "absolute", top: -6, [col === 2 ? "left" : "right"]: -6, width: 28, height: 28, borderRadius: "50%", background: theme.accent, color: theme.onAccent, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {initials(g.selectedBy)}
                </div>
              )}
              {badges?.[slug] != null && (
                <div style={{ position: "absolute", bottom: 6, left: "50%", transform: "translateX(-50%)", minWidth: 44, padding: "6px 10px", borderRadius: 22, background: badges[slug] >= 0 ? theme.good : theme.bad, color: "#FFFFFF", fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, textAlign: "center" }}>
                  {signed(badges[slug])}
                </div>
              )}
            </div>
          )
        })}
        <div style={{ gridRow: 2, gridColumn: 2, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          <span key={g.emoji} data-testid="emoji" style={{ fontSize: FONT_SIZE.huge + 16, lineHeight: 1, animation: "hvIn 0.26s cubic-bezier(.2,.85,.35,1) both" }}>{g.emoji}</span>
        </div>
      </div>
    </div>
  )
}

export function Live() {
  const { view, act, toast } = useRoomCtx()
  const { g, isGiver, isSubmitter, onTeam, canSelect, color, who, giverName, submitterName } = useTurn()
  let what
  if (isGiver) what = "You're doing voices"
  else if (isSubmitter) what = "You're submitting answers"
  else if (!onTeam) what = "Don't guess"
  else what = `Help ${submitterName} decide`
  const footer = isSubmitter
    ? <FooterButton onClick={() => act("submit", { nonce: g.nonce })} disabled={!g.selected}>Submit</FooterButton>
    : null
  return (
    <Page turn={{ color, who, what }} timer={{ name: "turn" }} pausable={!!view.me} footer={footer}
      board={<Board canSelect={canSelect} onSelect={slug => act("select", { slug }).catch(e => toast(e.message))} />}>
      {isGiver
        ? <Note mb={0}>Be the character with the green ring: say the emoji's name once, in their voice.</Note>
        : <Note mb={0}><Name>{giverName}</Name> is doing voices.{onTeam && <> Anyone can tap a card; {isSubmitter ? "you lock it in" : <><Name>{submitterName}</Name> locks it in</>}.</>}</Note>}
    </Page>
  )
}

// One guess: the emoji, the right character (and the guess if wrong), who
// submitted, and the points.
function ResultRow({ e }) {
  const { theme, nameOf } = useRoomCtx()
  return (
    <div data-testid="result-row" style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 10px", background: theme.mid }}>
      <span style={{ fontSize: FONT_SIZE.heading + 4, flexShrink: 0 }}>{e.emoji}</span>
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <span style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, overflowWrap: "anywhere" }}>{cardName(e.correct)}</span>
        {e.slug && !e.right && <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.muted }}>Guess: {cardName(e.slug)}</span>}
      </span>
      <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate, flexShrink: 0 }}>{e.by ? nameOf(e.by).split(" ")[0] : "Not guessed"}</span>
      {e.points != null && <span style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.black, minWidth: 26, textAlign: "right", color: e.points >= 0 ? theme.good : theme.bad }}>{signed(e.points)}</span>}
    </div>
  )
}

export function TimeUp() {
  const { view, act } = useRoomCtx()
  const { g, color, who } = useTurn()
  const total = g.entries.reduce((n, e) => n + e.points, 0)
  // The turn's guesses turn over one by one on every phone at once, then the total.
  const reveal = useReveal(g.entries.length + (g.pending ? 1 : 0), { step: 375 })
  const badges = {}
  for (const e of g.entries) badges[e.slug] = (badges[e.slug] ?? 0) + e.points
  const ready = view.gate?.readyIds.includes(view.me)
  const footer = !view.me ? null
    : ready ? <IdleFooter />
      : <FooterButton onClick={() => act("ready")} disabled={!reveal.done}>Next turn ({view.gate?.done ?? 0}/{view.gate?.needed ?? 1})</FooterButton>
  return (
    <Page turn={{ color, who, what: "Time's up" }} footer={footer} board={<Board canSelect={false} badges={badges} />}>
      <div style={{ animation: "hvRise 0.3s ease-out both" }}>
        <Title testId="time-up">Time's up!</Title>
      </div>
      <AfterReveal reveal={reveal}>
        <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black, color: total >= 0 ? "#4ADE80" : "#F87171", marginTop: -12, marginBottom: 16 }}>{signed(total)} {Math.abs(total) === 1 ? "point" : "points"} this turn</div>
      </AfterReveal>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {g.entries.map((e, i) => <RevealCard key={i} reveal={reveal} i={i}><ResultRow e={e} /></RevealCard>)}
        {g.pending && <RevealCard reveal={reveal} i={g.entries.length}><div style={{ opacity: OPACITY.muted }}><ResultRow e={{ emoji: g.emoji, correct: g.pending }} /></div></RevealCard>}
      </div>
    </Page>
  )
}

// Under the result: every turn's guesses, then (Collaborative) the high
// scores for this many players.
export function EndExtra() {
  const { view, def, theme, nameOf } = useRoomCtx()
  const g = view.game
  if (!g) return null
  return (
    <div style={{ marginTop: 28 }}>
      {g.collab && (
        <div data-testid="high-scores" style={{ marginBottom: 28 }}>
          <Section>High scores · {g.playerCount} players</Section>
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {g.highScores.map((h, i) => {
              const mine = h.at === g.myEntryAt
              return (
                <div key={i} style={{ display: "flex" }}>
                  <div style={{ minWidth: 48, padding: "10px 0", textAlign: "center", background: mine ? theme.accent : theme.dark, color: mine ? theme.onAccent : theme.onDark, fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black }}>{h.score}</div>
                  <div style={{ flex: 1, minWidth: 0, padding: "10px 14px", background: theme.panel, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, overflowWrap: "anywhere" }}>
                    {h.names.join(", ")}{mine && <span style={{ fontWeight: FONT_WEIGHT.heavy }}> · this game</span>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
      {g.history.length > 0 && <Section>Turn by turn</Section>}
      {g.history.map((r, i) => (
        <div key={i} style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ background: r.team ? teamColor(def, theme, r.team) : theme.collab, color: "#FFFFFF", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.black, padding: "4px 8px" }}>Turn {r.n}</span>
            <span style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal }}>{nameOf(r.giver)}'s voices</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>{r.entries.map((e, k) => <ResultRow key={k} e={e} />)}</div>
        </div>
      ))}
    </div>
  )
}
