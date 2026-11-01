// Sticky bar fixed to the bottom of every room screen: the hamburger (Menu)
// on the left, Pause next to it while a timer runs, then the screen's
// action. Any child that isn't a FooterButton needs flex: 1 to fill the bar
// (use FooterText). Turn controls use FooterRows: the big action on top,
// small actions under it.
import { useEffect } from "react"
import { FOOTER_H, FONT_SIZE, FONT_WEIGHT, OPACITY } from "./styles.js"
import { useRoomCtx } from "../room/RoomContext.js"

const DIVIDER = "1px solid rgba(255,255,255,0.09)"

export default function Footer({ height = FOOTER_H, pause = false, children }) {
  const { theme, menuOpen, setMenuOpen, setFooterH, act, toast, connected } = useRoomCtx()
  useEffect(() => { setFooterH(height) }, [height, setFooterH])
  return (
    <div style={{
      position: "fixed", bottom: 0, left: 0, right: 0,
      height: `calc(${height}px + env(safe-area-inset-bottom))`,
      paddingBottom: "env(safe-area-inset-bottom)",
      background: theme.dark, display: "flex", alignItems: "stretch",
      borderTop: DIVIDER, zIndex: 80,
    }}>
      <button
        onClick={() => setMenuOpen(o => !o)}
        aria-label="Menu"
        style={{
          width: FOOTER_H, flexShrink: 0, background: menuOpen ? theme.wl : "transparent",
          color: "white", fontSize: FONT_SIZE.bodyLg, display: "flex", alignItems: "center", justifyContent: "center",
          borderRight: DIVIDER, transition: "background 0.15s",
        }}
      >
        {menuOpen ? "✕" : "☰"}
      </button>
      {pause && (
        <button onClick={() => act("pause").catch(e => toast(e.message))} disabled={!connected}
          style={{ width: 76, flexShrink: 0, background: "transparent", color: "white", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, borderRight: DIVIDER }}>
          Pause
        </button>
      )}
      <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "stretch" }}>{children}</div>
    </div>
  )
}

export function FooterText({ children }) {
  return (
    <div data-testid="footer-text" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: `rgba(255,255,255,${OPACITY.moderate})`, fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.bold, padding: "0 12px", textAlign: "center", lineHeight: 1.3 }}>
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
