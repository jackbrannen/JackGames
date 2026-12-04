// Pieces shared by the Avalon screens: the quest track, the role art, the
// role card (also the Menu's My role tile) and the page layout.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import { Label, Lead, Note, ScoreChip } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE } from "../../../app/components/styles.js"
import { GOOD, EVIL, ROLE_NAME, teamOfRole, doubleFail } from "../game.js"

export const roleSrc = c => `/avalon/roles/${c.role}${c.art ? `-${c.art}` : ""}.webp`
export const questSrc = c => `/avalon/quests/${c.type === "success" ? "succeed" : "fail"}-${c.art}.webp`
export const sideColor = role => (teamOfRole(role) === "evil" ? EVIL : GOOD)

export const ANIM = `
  @keyframes avFlip { 0% { transform: perspective(600px) rotateY(180deg); } 100% { transform: perspective(600px) rotateY(0deg); } }
  @keyframes avFlipIn { 0% { transform: perspective(700px) rotateY(-80deg) scale(0.85); opacity: 0; } 100% { transform: perspective(700px) rotateY(0deg) scale(1); opacity: 1; } }
  @keyframes avRise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes avPop { 0% { transform: scale(1); } 45% { transform: scale(1.25); } 100% { transform: scale(1); } }
`

// The five quests: size (with † when it needs two fails), filled in blue or
// red once decided. `hide` keeps the newest result back while its cards flip.
export function QuestTrack({ hide = false }) {
  const { view, theme } = useRoomCtx()
  const g = view.game
  return (
    <div data-testid="quest-track" style={{ background: theme.dark, padding: `14px ${SIDE}px 16px`, display: "flex", gap: 8, justifyContent: "center" }}>
      {g.sizes.map((size, i) => {
        const q = i + 1
        const result = hide && q === g.results.length ? undefined : g.results[i]
        const current = !result && q === g.quest
        return (
          <div key={q} style={{ flex: 1, maxWidth: 60, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <div data-testid="quest" data-result={result ?? ""} style={{
              width: "100%", aspectRatio: "1", borderRadius: "50%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              background: result === "success" ? GOOD : result === "fail" ? EVIL : theme.mid,
              border: `2px solid ${current ? theme.nameOnMid : "transparent"}`,
              color: result ? "#FFFFFF" : current ? theme.nameOnMid : theme.onMid,
              animation: result && q === g.results.length && view.game.phase === "result" ? "avPop 0.45s ease" : "none",
            }}>
              <span style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, lineHeight: 1 }}>{size}</span>
              {doubleFail(g.seats.length, q) && <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy }}>†</span>}
            </div>
            <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.muted }}>{q}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Score({ hide = false }) {
  const { view } = useRoomCtx()
  const r = hide ? view.game.results.slice(0, -1) : view.game.results
  return (
    <>
      <ScoreChip color={GOOD}>Good {r.filter(x => x === "success").length}</ScoreChip>
      <ScoreChip color={EVIL}>Evil {r.filter(x => x === "fail").length}</ScoreChip>
    </>
  )
}

export function Page({ footer, track = true, hideResult = false, children }) {
  const { view } = useRoomCtx()
  const g = view.game
  return (
    <Screen status={{ label: `Quest ${g.quest} of 5`, right: <Score hide={hideResult} /> }} board={track ? <QuestTrack hide={hideResult} /> : null} footer={footer}>
      <style>{ANIM}</style>
      {children}
    </Screen>
  )
}

// A portrait card: the art, with a name and a line over the bottom.
export function Portrait({ card, name, line, style }) {
  return (
    <div style={{ position: "relative", overflow: "hidden", background: sideColor(card.role), aspectRatio: "2 / 3", ...style }}>
      <img src={roleSrc(card)} alt={ROLE_NAME[card.role]} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "55%", background: "linear-gradient(to top, #000000E6, #00000000)" }} />
      <div style={{ position: "absolute", left: 8, right: 8, bottom: 8, color: "#FFFFFF" }}>
        <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.black, lineHeight: 1.2, overflowWrap: "anywhere" }}>{name}</div>
        {line && <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.normal, marginTop: 3, lineHeight: 1.3 }}>{line}</div>}
      </div>
    </div>
  )
}

// A card that starts face down and flips over after `delay` seconds (the
// end screen deals everyone's card this way, as the old game did).
export function FlipCard({ delay = 0, children }) {
  const { theme } = useRoomCtx()
  return (
    <div style={{ position: "relative", transformStyle: "preserve-3d", animation: `avFlip 0.32s ease ${delay}s both` }}>
      <div style={{ backfaceVisibility: "hidden" }}>{children}</div>
      <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: "rotateY(180deg)", background: theme.cardBack, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontSize: FONT_SIZE.big, fontWeight: FONT_WEIGHT.black, opacity: OPACITY.muted }}>?</span>
      </div>
    </div>
  )
}

export const CardRow = ({ children }) => (
  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginBottom: 12 }}>{children}</div>
)

// Your role: the art, what side you're on, and what you know.
export function RoleCard() {
  const { view, nameOf } = useRoomCtx()
  const g = view.game
  const me = g.myCard
  if (!me) return <Lead mb={0}>You're watching.</Lead>
  const evil = teamOfRole(me.role) === "evil"
  const color = sideColor(me.role)
  const sideLine = evil ? "Evil · Minion of Mordred" : "Good · Loyal to King Arthur"
  return (
    <div data-testid="role-card">
      <div style={{ position: "relative", overflow: "hidden", aspectRatio: "866 / 1082", marginBottom: 16, background: color }}>
        <img src={roleSrc(me)} alt={ROLE_NAME[me.role]} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "50%", background: "linear-gradient(to top, #000000E6, #00000000)" }} />
        <div style={{ position: "absolute", left: 16, right: 16, bottom: 14, color: "#FFFFFF" }}>
          <div data-testid="role-name" style={{ fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, lineHeight: 1.05 }}>{ROLE_NAME[me.role]}</div>
          <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, marginTop: 6, color: evil ? "#FF8A8A" : "#9CC7F2" }}>{sideLine}</div>
        </div>
      </div>
      {me.role === "merlin" && (
        <>
          <Label>The evil players</Label>
          <CardRow>{g.known.map(c => <Portrait key={c.id} card={c} name={nameOf(c.id)} />)}</CardRow>
          <Note mb={0}>You're the only good player who knows who's evil. Keep it hidden: if good wins, the Assassin gets one guess at who you are.</Note>
        </>
      )}
      {evil && (
        g.known.length
          ? (
            <>
              <Label>Your fellow minions</Label>
              <CardRow>{g.known.map(c => <Portrait key={c.id} card={c} name={nameOf(c.id)} />)}</CardRow>
              <Note mb={me.role === "assassin" ? 8 : 0}>You all know each other.</Note>
            </>
          )
          : <Note mb={me.role === "assassin" ? 8 : 0}>You act alone.</Note>
      )}
      {me.role === "assassin" && <Note mb={0}>Your job: work out who Merlin is.</Note>}
      {me.role === "loyal" && <Note mb={0}>You know nothing beyond your own side.</Note>}
    </div>
  )
}

// Menu tile: your card again, any time after the reveal.
export function RolePanel() {
  return <RoleCard />
}

export function Players({ ids, picked, onTap, max }) {
  const { view, theme, nameOf } = useRoomCtx()
  const g = view.game
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3, marginBottom: 16 }}>
      {ids.map(id => {
        const on = picked?.includes(id)
        const full = picked && !on && picked.length >= max
        return (
          <button key={id} data-testid="player" disabled={!onTap || full} onClick={onTap ? () => onTap(id) : undefined} aria-pressed={picked ? on : undefined}
            style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", padding: "14px 16px", background: on ? theme.accent : theme.panel, color: on ? theme.onAccent : theme.onPanel, cursor: onTap ? "pointer" : "default" }}>
            {picked && (
              <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: "50%", flexShrink: 0, border: on ? "none" : `2px solid ${theme.onPanel}`, background: on ? theme.onAccent : "transparent", color: theme.accent, display: "flex", alignItems: "center", justifyContent: "center", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black }}>{on ? "✓" : ""}</span>
            )}
            <span style={{ flex: 1, minWidth: 0, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold, overflowWrap: "anywhere" }}>
              {nameOf(id)}
            </span>
            {id === g.leader && <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.moderate }}>Proposer</span>}
          </button>
        )
      })}
    </div>
  )
}

export function Rejects() {
  const { view } = useRoomCtx()
  const r = view.game.rejects
  if (!r) return null
  return <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, color: "#FF8A8A", marginBottom: 12 }}>{r} of 5 teams rejected in a row. Five and evil wins.</div>
}
