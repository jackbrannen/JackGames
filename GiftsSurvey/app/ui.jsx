// Shared building blocks, modelled on the platform's components
// (Screen, StatusBar, Footer, FooterButton, Modal, WaitingList, Results).
import { useEffect, useRef, useState } from "react"
import { THEME, FONT_SIZE, FONT_WEIGHT, OPACITY, SPACE, GAP, FOOTER_H, STYLE } from "./theme.js"
import { GIFT_BY_ID } from "../shared/content.js"

const BOTTOM_PAD = `calc(${FOOTER_H + SPACE.lg}px + env(safe-area-inset-bottom))`

// A screen: sticky status bar, content, and an optional footer fixed to the
// bottom (so its button is always one tap away, whatever the scroll).
export function Page({ status, right, banner, footer, children }) {
  return (
    <div style={{ minHeight: "100dvh", background: THEME.bg }}>
      <div style={{ position: "sticky", top: 0, zIndex: 40 }}>
        <div style={{ padding: "14px 16px", background: THEME.deep, display: "flex", alignItems: "center", gap: 12 }}>
          <div data-testid="status" style={{ flex: 1, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, textTransform: "uppercase", letterSpacing: "0.12em", opacity: OPACITY.normal }}>{status}</div>
          {right}
        </div>
        {banner && (
          <div style={{ background: THEME.accent, color: "#000", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, padding: "6px 16px" }}>{banner}</div>
        )}
      </div>
      <div style={{ padding: `${SPACE.lg}px 16px`, paddingBottom: footer ? BOTTOM_PAD : SPACE.xxxl, maxWidth: 560, margin: "0 auto" }}>
        {children}
      </div>
      {footer && (
        <div style={{
          position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 80,
          height: `calc(${FOOTER_H}px + env(safe-area-inset-bottom))`,
          paddingBottom: "env(safe-area-inset-bottom)",
          background: THEME.deep, display: "flex", alignItems: "stretch",
        }}>
          {footer}
        </div>
      )}
    </div>
  )
}

export function Heading({ children, sub }) {
  return (
    <div style={{ marginBottom: SPACE.lg }}>
      <h1 data-testid="heading" style={STYLE.heading}>{children}</h1>
      {sub && <p style={{ ...STYLE.body, marginTop: SPACE.xs }}>{sub}</p>}
    </div>
  )
}

export function SectionHeader({ children }) {
  return <div style={{ ...STYLE.sectionHeader, marginBottom: SPACE.xs }}>{children}</div>
}

// Footer action. Shows "Loading…" until the action settles, then resets on
// success and error alike, so it can never stay stuck.
export function FooterButton({ onClick, variant = "primary", disabled = false, children, testId }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const mounted = useRef(true)
  useEffect(() => () => { mounted.current = false }, [])
  async function handle() {
    if (loading || disabled) return
    setLoading(true)
    setError("")
    try {
      await onClick?.()
    } catch (e) {
      if (mounted.current) setError(e.message)
    }
    if (mounted.current) setLoading(false)
  }
  const primary = variant === "primary"
  return (
    <>
      {error && <Toast text={error} onDone={() => setError("")} />}
      <button data-testid={testId} onClick={handle} disabled={disabled || loading}
        style={{
          flex: 1, background: primary ? THEME.accent : THEME.deep, color: primary ? "#000" : "#fff",
          fontSize: FONT_SIZE.bodyLg, fontWeight: primary ? FONT_WEIGHT.black : FONT_WEIGHT.bold,
          borderLeft: primary ? "none" : `1px solid ${THEME.mid}`,
        }}>
        {loading ? "Loading…" : children}
      </button>
    </>
  )
}

export function FooterText({ children }) {
  return (
    <div data-testid="footer-text" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.moderate, padding: "0 12px", textAlign: "center" }}>
      {children}
    </div>
  )
}

export function Toast({ text, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 4000)
    return () => clearTimeout(t)
  }, [text, onDone])
  return (
    <div role="alert" style={{
      position: "fixed", left: 16, right: 16, zIndex: 300, bottom: `calc(${FOOTER_H + SPACE.sm}px + env(safe-area-inset-bottom))`,
      background: THEME.deep, border: `2px solid ${THEME.accent}`, padding: "12px 16px", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold,
    }}>{text}</div>
  )
}

const modal = {
  backdrop: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.78)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 20px" },
  box: { background: THEME.dark, width: "100%", maxWidth: 420, padding: SPACE.lg, display: "flex", flexDirection: "column", gap: SPACE.sm, maxHeight: "85dvh", overflowY: "auto" },
  title: { fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black },
}

export function Modal({ title, onClose, children }) {
  return (
    <div onClick={onClose} style={modal.backdrop}>
      <div data-testid="modal" onClick={e => e.stopPropagation()} style={modal.box}>
        {title && <div style={modal.title}>{title}</div>}
        {children}
      </div>
    </div>
  )
}

// Cancel + confirm. The confirm button shows Loading… while it runs and
// shows the server's message if it fails.
export function ConfirmModal({ title, body, children, cancelLabel = "Cancel", confirmLabel, onConfirm, onCancel }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function confirm() {
    setBusy(true)
    setError("")
    try {
      await onConfirm()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Modal title={title} onClose={onCancel}>
      {body && <p style={STYLE.body}>{body}</p>}
      {children}
      {error && <p style={{ ...STYLE.body, color: THEME.accent }}>{error}</p>}
      <div style={{ display: "flex", gap: SPACE.xs }}>
        <button onClick={onCancel} style={{ flex: 1, whiteSpace: "nowrap", background: THEME.deep, color: "#fff", fontSize: 15, fontWeight: FONT_WEIGHT.heavy, padding: 14 }}>{cancelLabel}</button>
        <button data-testid="confirm" onClick={confirm} disabled={busy}
          style={{ flex: 1.4, whiteSpace: "nowrap", background: THEME.accent, color: "#000", fontSize: 15, fontWeight: FONT_WEIGHT.black, padding: 14 }}>
          {busy ? "Loading…" : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

// Live list of this round's voters: Finished or Still voting.
export function FinishedList({ round, me }) {
  const done = round.voters.filter(v => round.done.includes(v)).length
  return (
    <div data-testid="finished-list" style={{ marginTop: SPACE.xl }}>
      <SectionHeader>Who's finished ({done} of {round.voters.length})</SectionHeader>
      {round.voters.length === 0 && <p style={STYLE.body}>No one else has joined yet.</p>}
      {round.voters.map(v => {
        const finished = round.done.includes(v)
        return (
          <div key={v} data-testid="finished-row" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 4px", borderBottom: `1px solid ${THEME.mid}` }}>
            <div style={{ width: 12, height: 12, borderRadius: "50%", flexShrink: 0, background: finished ? THEME.done : "transparent", border: finished ? "none" : "2px solid #fff", opacity: finished ? OPACITY.full : OPACITY.muted }} />
            <div style={{ flex: 1, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.semibold }}>
              {v}{v === me && <span style={{ fontSize: FONT_SIZE.min, opacity: OPACITY.muted, marginLeft: 6 }}>you</span>}
            </div>
            <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, color: "#fff", opacity: finished ? OPACITY.full : OPACITY.muted }}>
              {finished ? "Finished" : "Still voting"}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Ranked gifts for one person. Ties share a rank.
export function GiftResults({ results }) {
  const gifts = results?.gifts ?? []
  if (gifts.length === 0) {
    return <p data-testid="no-results" style={STYLE.body}>No gifts were marked this time.</p>
  }
  let rank = 0
  let prev = null
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: GAP.result }}>
      {gifts.map((g, i) => {
        if (g.count !== prev) { rank = i + 1; prev = g.count }
        const gift = GIFT_BY_ID[g.id]
        return (
          <div key={g.id} data-testid="result-row" style={{ display: "flex", alignItems: "stretch" }}>
            <div style={{ minWidth: 48, flexShrink: 0, background: rank === 1 ? THEME.accent : THEME.deep, color: rank === 1 ? "#000" : "#fff", fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {rank}
            </div>
            <div style={{ flex: 1, background: THEME.dark, padding: "14px 16px" }}>
              <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.heavy }}>{gift.name}</div>
              <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.medium, lineHeight: 1.45, opacity: OPACITY.normal, marginTop: 4 }}>{gift.definition}</div>
              <div data-testid="vote-count" style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, color: THEME.accent, marginTop: 6 }}>
                {g.count} {g.count === 1 ? "vote" : "votes"}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
