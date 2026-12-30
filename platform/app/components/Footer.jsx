// Sticky bar fixed to the bottom of every room screen: the hamburger (Menu)
// on the left, Pause next to it while a timer runs, then the screen's
// action. Any child that isn't a FooterButton needs flex: 1 to fill the bar
// (use FooterText). Turn controls use FooterRows: the big action on top,
// small actions under it.
import { useEffect, useState } from "react"
import { FOOTER_H, FONT_SIZE, FONT_WEIGHT, OPACITY, GUTTER } from "./styles.js"
import { useRoomCtx } from "../room/RoomContext.js"
import { fade } from "../theme.js"
import { keyboardSlide } from "../lib/keyboard.js"

const DIVIDER = `1px solid ${fade("on-dark", 0.09)}`

// While the on-screen keyboard is up, the footer steps aside. iOS lets the
// visible part of the page pan around a bottom-pinned bar, and placing the
// bar from visualViewport still left it mid-screen on iOS 26 Safari (its
// floating address bar), so it isn't placed at all: it comes back when the
// keyboard goes down (tap ✓ or outside the field).
const KEYBOARD_MIN = 120
export function useKeyboardUp() {
  const [up, setUp] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const el = document.activeElement
      const typing = !!el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["checkbox", "radio", "range", "button", "submit"].includes(el.type)) || el.isContentEditable)
      setUp(typing && document.documentElement.clientHeight - vv.height > KEYBOARD_MIN)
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
  return up
}

// How far down anything pinned to the top has to move to stay in view while
// the keyboard is up (0 otherwise): iOS slides pinned things away with the page.
export function useKeyboardSlide() {
  const keyboardUp = useKeyboardUp()
  const [slide, setSlide] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv || !keyboardUp) return setSlide(0)
    const probe = document.createElement("div")
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;pointer-events:none"
    document.body.append(probe)
    const update = () => setSlide(keyboardSlide({ pageTop: vv.pageTop, scrollY: window.scrollY, fixedTop: probe.getBoundingClientRect().top }))
    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    window.addEventListener("scroll", update)
    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      window.removeEventListener("scroll", update)
      probe.remove()
    }
  }, [keyboardUp])
  return slide
}

export default function Footer({ height = FOOTER_H, pause = false, children }) {
  const { theme, menuOpen, setMenuOpen, setFooterH, act, toast, connected } = useRoomCtx()
  useEffect(() => { setFooterH(height) }, [height, setFooterH])
  const keyboardUp = useKeyboardUp()
  return (
    <div data-testid="footer" style={{
      position: "fixed", left: 0, right: 0, bottom: 0,
      height: `calc(${height}px + env(safe-area-inset-bottom))`, paddingBottom: "env(safe-area-inset-bottom)",
      display: keyboardUp ? "none" : "flex",
      paddingLeft: GUTTER, paddingRight: GUTTER,
      background: theme.dark, alignItems: "stretch",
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
