// The layout every in-game phase screen renders inside, top to bottom:
//   status bar   progress on the left, the score right-aligned
//   timer        the draining bar, when the phase has a visible timer
//   turn line    whose turn it is · what you do now (TurnLine)
//   board        a game's permanent board, full width (Word Birds' matchup)
//   content      the screen itself, with the shared 24px side margins
//   waiting list from the phase's waitingOn or ready gate
//   footer       the screen's action, or one status line; never empty
// A game can't forget the waiting list or the footer (SPEC 8.4).
import { FONT_SIZE, FONT_WEIGHT, OPACITY, FOOTER_H, SIDE } from "./styles.js"
import Footer, { FooterText } from "./Footer.jsx"
import WaitingList from "./WaitingList.jsx"
import TimerBar from "./TimerBar.jsx"
import { TurnLine } from "./kit.jsx"
import { useRoomCtx } from "../room/RoomContext.js"

export function StatusBar({ label, right }) {
  const { theme } = useRoomCtx()
  return (
    <div data-testid="status-bar" style={{ position: "sticky", top: 0, zIndex: 40, padding: `14px ${SIDE}px`, background: theme.status ?? theme.dark, display: "flex", alignItems: "center", gap: 12, color: theme.statusInk ?? "white" }}>
      <div style={{ flex: 1, minWidth: 0, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, textTransform: "uppercase", letterSpacing: "0.12em", opacity: OPACITY.normal, lineHeight: 1.4, overflowWrap: "anywhere" }}>{label}</div>
      {right && (
        <div data-testid="status-score" style={{ maxWidth: "60%", display: "flex", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center", gap: 6, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black }}>
          {right}
        </div>
      )}
    </div>
  )
}

// The footer's line when a screen has no action for you right now. (The
// page itself says "You're in. Waiting for the others." once you're done.)
export function idleLine(view) {
  return view.me ? "Waiting for the others." : "You're watching"
}

// `timer` is { name, graceMs } for the phase's visible timer; Pause shows
// next to the menu while it runs (or always, with `pausable`).
// `hideWaiting` is for full-screen moments that cover the phase (Mr. White's
// word card), not for leaving the list off a normal screen.
export default function Screen({ status, timer, turn, board, footer, footerH = FOOTER_H, pausable, hideWaiting = false, children }) {
  const { view, theme, barH } = useRoomCtx()
  const timerRunning = !!timer && !!view.timers?.[timer.name]
  const canPause = !!view.me && (pausable ?? timerRunning) && !view.pause
  return (
    <>
      <div style={{
        marginTop: barH,
        height: `calc(100dvh - ${footerH + barH}px - env(safe-area-inset-bottom, 0px))`,
        overflowY: "auto", overflowX: "hidden", WebkitOverflowScrolling: "touch", background: theme.bg, color: theme.ink,
      }}>
        {status && <StatusBar label={status.label} right={status.right} />}
        {timer && <TimerBar name={timer.name} graceMs={timer.graceMs} />}
        {turn && <TurnLine {...turn} />}
        {board}
        <div style={{ padding: `24px ${SIDE}px 8px` }}>{children}</div>
        {!hideWaiting && <WaitingList />}
      </div>
      <Footer height={footerH} pause={canPause}>{footer ?? <FooterText>{idleLine(view)}</FooterText>}</Footer>
    </>
  )
}
