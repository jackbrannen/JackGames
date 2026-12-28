// The layout every in-game phase screen renders inside, top to bottom:
//   status bar   progress on the left, the score right-aligned
//   timer        the draining bar, when the phase has a visible timer; it and
//                the status bar stay at the top while the rest scrolls
//   turn line    whose turn it is · what you do now (TurnLine)
//   board        a game's permanent board, column width (Word Birds' matchup)
//   content      the screen itself, with the shared 24px side margins
//   waiting list from the phase's waitingOn or ready gate
//   footer       the screen's action, or one status line; never empty
// A game can't forget the waiting list or the footer (SPEC 8.4).
import { useEffect, useRef, useState } from "react"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, FOOTER_H, SIDE, COL, sideX } from "./styles.js"
import Footer, { FooterText, useKeyboardUp } from "./Footer.jsx"
import WaitingList from "./WaitingList.jsx"
import TimerBar from "./TimerBar.jsx"
import { TurnLine } from "./kit.jsx"
import { useRoomCtx } from "../room/RoomContext.js"

export function StatusBar({ label, right }) {
  const { theme } = useRoomCtx()
  return (
    <div data-testid="status-bar" style={{ position: "sticky", top: 0, zIndex: 40, padding: `14px ${sideX()}`, background: theme.status, display: "flex", alignItems: "center", gap: 12, color: theme.statusInk }}>
      <div style={{ flex: 1, minWidth: 0, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, textTransform: "uppercase", letterSpacing: "0.12em", opacity: OPACITY.normal, lineHeight: 1.4, overflowWrap: "anywhere" }}>{label}</div>
      {right && (
        <div data-testid="status-score" style={{ maxWidth: "60%", display: "flex", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center", gap: 6, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black }}>
          {right}
        </div>
      )}
    </div>
  )
}

// The status bar and timer, pinned to the top of the scrolling page. With the
// keyboard up, iOS slides the whole page up under it, pinned bars included,
// so then they follow the top of the part you can see.
function PinnedTop({ children }) {
  const ref = useRef(null)
  const keyboardUp = useKeyboardUp()
  const [top, setTop] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv || !keyboardUp) return setTop(0)
    const update = () => setTop(Math.max(0, Math.round(vv.offsetTop - ref.current.parentElement.getBoundingClientRect().top)))
    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    window.addEventListener("scroll", update)
    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      window.removeEventListener("scroll", update)
    }
  }, [keyboardUp])
  return <div ref={ref} style={{ position: "sticky", top, zIndex: 40 }}>{children}</div>
}

// The footer's line when a screen has no action for you right now. (The
// page itself says "You're in. Waiting for the others." once you're done.)
// Names the people the phase is waiting on when there are one or two of
// them ("Waiting for Ana", "Waiting for Ana and Bo"), the count for a
// majority gate ("Waiting for 2 more"), otherwise "Waiting for the others."
export function idleLine(view, nameOf) {
  if (!view.me) return "You're watching"
  const pending = (view.waiting ?? []).filter(w => !w.done && w.counted && w.id !== view.me)
  // Some Ready screens move on without everyone: a count, unless it takes all of them.
  const short = view.quorum && Math.max(0, view.quorum.needed - view.quorum.done)
  if (short && short < pending.length) return <span>Waiting for <FooterName>{short} more</FooterName></span>
  const gate = view.quorum ? null : view.gate
  const left = gate ? Math.max(0, gate.needed - gate.done) : pending.length
  if (!nameOf || !left || pending.length > 2 || (gate && left !== pending.length)) {
    return gate && left && pending.length > 2 ? <span>Waiting for <FooterName>{left} more</FooterName></span> : "Waiting for the others."
  }
  return (
    <span>
      Waiting for <FooterName>{nameOf(pending[0].id)}</FooterName>
      {pending[1] && <> and <FooterName>{nameOf(pending[1].id)}</FooterName></>}
    </span>
  )
}

// A name in a footer line: brighter and heavier than the words around it,
// clipped with an ellipsis so a long name can't push the line past two rows.
export function FooterName({ children }) {
  return (
    <span style={{ display: "inline-block", maxWidth: "45vw", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", verticalAlign: "bottom", fontWeight: FONT_WEIGHT.black, color: "var(--on-dark)" }}>
      {children}
    </span>
  )
}

// The idle footer itself, for screens that pick between an action and idling.
export function IdleFooter() {
  const { view, nameOf } = useRoomCtx()
  return <FooterText>{idleLine(view, nameOf)}</FooterText>
}

// `timer` is { name, graceMs } for the phase's visible timer; Pause shows
// next to the menu while it runs (or always, with `pausable`).
// `hideWaiting` is for full-screen moments that cover the phase (Mr. White's
// word card), not for leaving the list off a normal screen.
export default function Screen({ status, timer, turn, board, footer, footerH = FOOTER_H, pausable, hideWaiting = false, children }) {
  const { view, theme, barH, nameOf } = useRoomCtx()
  const timerRunning = !!timer && !!view.timers?.[timer.name]
  const canPause = !!view.me && (pausable ?? timerRunning) && !view.pause
  return (
    <>
      <div style={{
        marginTop: barH,
        height: `calc(100dvh - ${footerH + barH}px - env(safe-area-inset-bottom, 0px))`,
        overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch", background: theme.bg, color: theme.ink,
      }}>
        <PinnedTop>
          {status && <StatusBar label={status.label} right={status.right} />}
          {timer && <TimerBar name={timer.name} graceMs={timer.graceMs} />}
        </PinnedTop>
        {turn && <TurnLine {...turn} />}
        <div style={COL}>
          {board}
          <div style={{ padding: `24px ${SIDE}px 8px` }}>{children}</div>
          {!hideWaiting && <WaitingList />}
        </div>
      </div>
      <Footer height={footerH} pause={canPause}>{footer ?? <FooterText>{idleLine(view, nameOf)}</FooterText>}</Footer>
    </>
  )
}
