// Sticky bar fixed to the bottom of every room screen: the hamburger (Menu)
// on the left, Pause next to it while a timer runs, then the screen's
// action. Any child that isn't a FooterButton needs flex: 1 to fill the bar
// (use FooterText). Turn controls use FooterRows: the big action on top,
// small actions under it.
import { useEffect, useState } from "react"
import { FOOTER_H, FONT_SIZE, FONT_WEIGHT, OPACITY, GUTTER } from "./styles.js"
import { useRoomCtx } from "../room/RoomContext.js"
import { fade } from "../theme.js"

const DIVIDER = `1px solid ${fade("on-dark", 0.09)}`

// While the on-screen keyboard is up, iOS lets the visible part of the page
// pan around (and past) the page, carrying a bottom-pinned bar with it, so
// the footer could end up mid-screen. Then the footer is placed from the
// visible area instead: the y of its bottom edge, measured from the top the
// fixed bar is placed against. null when the keyboard is down, and the
// footer keeps its plain bottom: 0.
const KEYBOARD_MIN = 120
function useKeyboardBottom() {
  const [bottom, setBottom] = useState(null)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const el = document.activeElement
      const typing = !!el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["checkbox", "radio", "range", "button", "submit"].includes(el.type)) || el.isContentEditable)
      const up = typing && document.documentElement.clientHeight - vv.height > KEYBOARD_MIN
      setBottom(up ? Math.round(vv.offsetTop + vv.height) : null)
    }
    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    document.addEventListener("focusin", update)
    document.addEventListener("focusout", update)
    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      document.removeEventListener("focusin", update)
      document.removeEventListener("focusout", update)
    }
  }, [])
  return bottom
}

export default function Footer({ height = FOOTER_H, pause = false, children }) {
  const { theme, menuOpen, setMenuOpen, setFooterH, act, toast, connected } = useRoomCtx()
  useEffect(() => { setFooterH(height) }, [height, setFooterH])
  const kbBottom = useKeyboardBottom()
  // Above the keyboard there's no home indicator to keep clear of.
  const place = kbBottom == null
    ? { bottom: 0, height: `calc(${height}px + env(safe-area-inset-bottom))`, paddingBottom: "env(safe-area-inset-bottom)" }
    : { top: kbBottom - height, height }
  return (
    <div data-testid="footer" style={{
      position: "fixed", left: 0, right: 0, ...place,
      paddingLeft: GUTTER, paddingRight: GUTTER,
      background: theme.dark, display: "flex", alignItems: "stretch",
      borderTop: DIVIDER, zIndex: 80,
    }}>
      <button
        onClick={() => setMenuOpen(o => !o)}
        aria-label="Menu"
        style={{
          width: FOOTER_H, flexShrink: 0, background: menuOpen ? theme.wl : "transparent",
          color: menuOpen ? theme.onWl : theme.onDark, fontSize: FONT_SIZE.bodyLg, display: "flex", alignItems: "center", justifyContent: "center",
          borderRight: DIVIDER, transition: "background 0.15s",
        }}
      >
        {menuOpen ? "✕" : "☰"}
      </button>
      {pause && (
        <button onClick={() => act("pause").catch(e => toast(e.message))} disabled={!connected}
          style={{ width: 76, flexShrink: 0, background: "transparent", color: theme.onDark, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, borderRight: DIVIDER }}>
          Pause
        </button>
      )}
      <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "stretch" }}>{children}</div>
    </div>
  )
}

export function FooterText({ children }) {
  return (
    <div data-testid="footer-text" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: fade("on-dark", OPACITY.moderate), fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.bold, padding: "0 12px", textAlign: "center", lineHeight: 1.3 }}>
      {children}
    </div>
  )
}

// `even` gives both rows the same height (the end screen's two actions).
export function FooterRows({ top, bottom, even = false }) {
  return (
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ flex: even ? 1 : 3, display: "flex" }}>{top}</div>
      {bottom && <div style={{ flex: even ? 1 : 2, display: "flex", borderTop: DIVIDER }}>{bottom}</div>}
    </div>
  )
}
