"use client"
/*
  FooterButton — action button with auto-managed loading state
  ─────────────────────────────────────────────────────────────
  Drop inside <Footer> as children, or use in any action bar layout.

  KEY RULE: never reset loading on success. onClick should be async and
  throw (or return a rejected promise) on error. On success, the button
  stays "Loading…" until the component unmounts when the new phase arrives.

  Stuck-"Loading…" guards (so one bad handler can't trap a player):
    1. A handler that shows alert() or gets a declined confirm() counts as a
       failure, so the common `alert("…"); return` pattern resets at once.
    2. If the button is still mounted RESET_MS after a successful tap (an
       early return, a lost realtime update), it resets so the player can
       tap again, and logs which label was stuck.
    3. A label change while loading (same button, new job) resets it.

  Props:
    onClick    async function — called on tap; throw to reset loading
    variant    "primary" | "secondary" | "danger"  (default "primary")
    bg         hex — overrides the variant background color
    textColor  hex — overrides the variant text color
    disabled   bool
    loading    bool (optional) — parent-managed loading; the button then
               leaves its own loading state alone
    nudge      bool — pulse animation when player has input but hasn't submitted
    style      object — additional style overrides (fontSize, fontWeight, etc.)
    children   button label

  Layout:
    The button is display:block, width:100%, height:100% so it stretches
    to fill any flex or grid container (including Footer).

  For N buttons in a row, wrap in:
    <div style={{ flex: 1, display: "flex" }}>
      <FooterButton ...>A</FooterButton>
      <FooterButton ...>B</FooterButton>
    </div>

  For N buttons stacked (e.g. Start Turn + Pass Turn), pass height prop
  to Footer and use:
    <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <FooterButton primary ...>Start Turn</FooterButton>
      <FooterButton variant="secondary" ...>Pass Turn</FooterButton>
    </div>

  Nudge animation:
    Use with useSubmitNudge from lib/useSubmitNudge:
      const nudge = useSubmitNudge(inputValue, submitted)
      <FooterButton nudge={nudge} ...>Submit</FooterButton>
*/

import { useState, useEffect } from "react"

const VARIANTS = {
  primary:   { bg: "#283D3B", color: "#FFF1EA", fontWeight: 900 },
  secondary: { bg: "rgba(255,255,255,0.15)", color: "#fff", fontWeight: 700 },
  danger:    { bg: "#F04F52", color: "#fff",   fontWeight: 700 },
}

const RESET_MS = 6000

// Note when an alert shows or a confirm is declined, so a handler that reports
// its error that way (instead of throwing) still frees the button.
if (typeof window !== "undefined" && !window.__fbDialogsHooked) {
  window.__fbDialogsHooked = true
  window.__fbLastFailure = 0
  const alert = window.alert.bind(window)
  const confirm = window.confirm.bind(window)
  window.alert = (...a) => { window.__fbLastFailure = Date.now(); return alert(...a) }
  window.confirm = (...a) => { const ok = confirm(...a); if (!ok) window.__fbLastFailure = Date.now(); return ok }
}

const NUDGE_CSS = `@keyframes fbNudge{0%,100%{filter:brightness(1);transform:scale(1)}50%{filter:brightness(2.2);transform:scale(1.04)}}`

export default function FooterButton({
  onClick,
  variant = "primary",
  bg,
  textColor,
  disabled = false,
  loading: externalLoading,
  nudge = false,
  style,
  children,
}) {
  const [busy, setBusy] = useState(false)
  // With a parent-managed `loading`, several buttons often share one flag (Correct /
  // Skip / End early): all of them disable, but only the one tapped says "Loading…".
  const [tapped, setTapped] = useState(false)
  const loading = externalLoading ?? busy
  const showLoading = externalLoading !== undefined ? !!externalLoading && tapped : busy
  const v = VARIANTS[variant] ?? VARIANTS.primary
  const showNudge = nudge && !loading && !disabled
  const label = [].concat(children).filter(c => typeof c === "string" || typeof c === "number").join("")

  useEffect(() => {
    if (!busy) return
    const t = setTimeout(() => {
      console.warn(`[FooterButton] "${label}" still loading after ${RESET_MS / 1000}s; letting the player tap again`)
      setBusy(false)
    }, RESET_MS)
    return () => clearTimeout(t)
  }, [busy, label])

  useEffect(() => { setBusy(false) }, [label])

  async function handleClick() {
    if (loading || disabled) return
    if (externalLoading !== undefined) {
      setTapped(true)
      try { await onClick?.() } finally { setTapped(false) }
      return
    }
    setBusy(true)
    const started = Date.now()
    try {
      await onClick?.()
      if (window.__fbLastFailure >= started) setBusy(false)
    } catch {
      setBusy(false)
    }
  }

  return (
    <>
      <style>{NUDGE_CSS}</style>
      <button
        onClick={handleClick}
        disabled={disabled || loading}
        style={{
          display: "block",
          width: "100%",
          flex: 1,
          background: bg ?? v.bg,
          color: textColor ?? v.color,
          fontWeight: v.fontWeight,
          fontSize: 18,
          animation: showNudge ? "fbNudge 1.0s ease-in-out infinite" : "none",
          ...style,
        }}
      >
        {showLoading ? "Loading…" : children}
      </button>
    </>
  )
}
