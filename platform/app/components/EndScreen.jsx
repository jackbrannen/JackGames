// The shared end screen (SPEC 9.3): a small "Game over" label, then the
// result as the big line, the scores (ties share a rank), and Play again
// over Play something else in the footer (a new room, everyone moved there
// already joined; switching games asks the others first).
import { useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { teamsOf } from "../../worker/room/lobbyRules.js"
import Footer, { FooterText, FooterRows } from "./Footer.jsx"
import FooterButton from "./FooterButton.jsx"
import Picker from "./Picker.jsx"
import { ThumbsUpIcon } from "./Selections.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SIDE, FOOTER_H, sideX, ON_TEAM } from "./styles.js"
import { teamColor } from "./teams.js"
import { listNames } from "../lib/names.js"

// Equal scores share a rank: 1, 1, 3.
export function rankRows(rows) {
  const sorted = [...rows].sort((a, b) => b.score - a.score)
  return sorted.map((r, i) => ({ ...r, rank: sorted.findIndex(x => x.score === r.score) + 1, tied: sorted.filter(x => x.score === r.score).length > 1, index: i }))
}

// "Ana wins!", "Ana and Cy tie!", "It's a tie!" (everyone level).
export function resultLine(rows, plural = false) {
  const top = rows.filter(r => r.rank === 1)
  if (!top.length) return "Game over"
  if (top.length === 1) return `${top[0].label} ${plural ? "win" : "wins"}!`
  if (top.length === rows.length) return "It's a tie!"
  return `${listNames(top.map(r => r.label))} tie!`
}

export function EndHeader({ result, note }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, textTransform: "uppercase", letterSpacing: "0.12em", opacity: OPACITY.moderate, marginBottom: 8 }}>Game over</div>
      <div data-testid="headline" style={{ fontSize: FONT_SIZE.headline, fontWeight: FONT_WEIGHT.black, lineHeight: 1.05, letterSpacing: "-1px", overflowWrap: "anywhere" }}>{result}</div>
      {note && <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.normal, marginTop: 10, lineHeight: 1.45 }}>{note}</div>}
    </div>
  )
}

// Two full rows: Play again, then Play something else.
export const END_FOOTER_H = FOOTER_H * 2
export const END_PAD = `calc(${END_FOOTER_H + 24}px + env(safe-area-inset-bottom))`

const pageStyle = (theme, barH) => ({ minHeight: "100dvh", background: theme.bg, color: theme.ink, padding: `32px ${sideX()}`, paddingTop: 32 + barH, paddingBottom: END_PAD, overflowX: "hidden" })

export default function EndScreen() {
  const { view, def, theme, barH, screens } = useRoomCtx()
  const result = view.result ?? {}
  const Extra = screens.EndExtra
  const active = view.players.filter(p => !p.left)

  if (result.coop) return <CoopEnd coop={result.coop} Extra={Extra} />

  let line = "Game over"
  let rows = []
  if (result.teams) {
    const teams = teamsOf(def)
    rows = rankRows(teams.map(t => ({
      id: t.key, label: t.label, score: result.teams[t.key] ?? 0, color: teamColor(def, theme, t.key),
      sub: active.filter(p => p.team === t.key).map(p => p.name).join(", "),
    })))
    line = resultLine(rows, true)
  } else if (result.players) {
    rows = rankRows(result.players.map(r => {
      const p = view.players.find(q => q.id === r.id)
      return { id: r.id, label: p?.name ?? "?", score: r.score, likes: r.likes, you: r.id === view.me }
    })).map(r => ({ ...r, color: r.rank === 1 ? theme.accent : theme.wl, badgeInk: r.rank === 1 ? theme.onAccent : theme.onWl }))
    line = resultLine(rows)
  }

  return (
    <div style={pageStyle(theme, barH)}>
      <EndActions>
        <EndHeader result={line} />
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {rows.map(r => (
            <div key={r.id} data-testid="end-row" style={{ display: "flex" }}>
              <div style={{ padding: "13px 0", minWidth: 48, flexShrink: 0, background: r.color, fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black, color: r.badgeInk ?? ON_TEAM, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {r.score}
              </div>
              <div style={{ padding: "13px 16px", flex: 1, minWidth: 0, background: theme.panel, color: theme.onPanel }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: FONT_SIZE.sectionHeader, fontWeight: FONT_WEIGHT.bold }}>{r.label}</span>
                  {r.rank === 1 && <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy }}>{r.tied ? "Tied" : "Winner"}</span>}
                </div>
                {r.sub && <div style={{ fontSize: FONT_SIZE.min, opacity: OPACITY.muted, marginTop: 2 }}>{r.sub}</div>}
              </div>
              {r.likes !== undefined && (
                <div aria-label={`${r.likes} likes`} style={{ marginLeft: 8, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, color: theme.onPanel, opacity: r.likes > 0 ? 1 : OPACITY.muted, minWidth: 24 }}>
                  <ThumbsUpIcon filled={r.likes > 0} size={16} />
                  <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold }}>{r.likes}</span>
                </div>
              )}
            </div>
          ))}
        </div>
        {Extra && <Extra />}
      </EndActions>
    </div>
  )
}

// Co-op games (Same Page): the whole room wins or loses together.
function CoopEnd({ coop, Extra }) {
  const { theme, barH } = useRoomCtx()
  return (
    <div style={pageStyle(theme, barH)}>
      <EndActions>
        <EndHeader result={coop.title} />
        {coop.lines.map((l, i) => (
          <div key={i} style={{ fontSize: i ? FONT_SIZE.note : FONT_SIZE.bodyLg, fontWeight: i ? FONT_WEIGHT.semibold : FONT_WEIGHT.bold, opacity: i ? OPACITY.moderate : 1, marginBottom: 8, lineHeight: 1.45 }}>{l}</div>
        ))}
        {Extra && <Extra />}
      </EndActions>
    </div>
  )
}

// Play again and Play something else, one row each in the sticky footer.
// Games that draw their own end screen (Mr. White) wrap it in this. Only the
// contents zoom in: an animated parent would un-stick the fixed footer, so
// never put endGameIn on the page itself. `still` skips it.
export function EndActions({ children, still = false }) {
  const { view, theme, act, me } = useRoomCtx()
  const [picking, setPicking] = useState(false)
  const busy = view.spawning || view.next
  return (
    <>
      <div style={{ animation: still ? "none" : "endGameIn 300ms ease-out both" }}>{children}</div>
      <Footer height={me && !busy ? END_FOOTER_H : FOOTER_H}>
        {busy
          ? <FooterText>Setting up the next game…</FooterText>
          : me
            ? <FooterRows
                top={<FooterButton onClick={() => act("playAgain")}>Play again</FooterButton>}
                bottom={<FooterButton variant="secondary" onClick={async () => setPicking(true)}>Play something else</FooterButton>}
                even />
            : <FooterText>You'll join the next game</FooterText>}
      </Footer>
      {picking && <Picker onClose={() => setPicking(false)} />}
    </>
  )
}
