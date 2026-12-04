// The one pop-up style: the theme's mid panel, stacked full-width buttons,
// Cancel last. Plus an in-app confirm (never window.confirm, which blocks the
// page). Colors come from the theme's CSS variables (app/theme.js), so the
// static styles here work in every game and on the hub.
import { useState } from "react"
import { FONT_SIZE, FONT_WEIGHT, RED, ON_RED } from "./styles.js"
import { fade } from "../theme.js"

export const modalStyle = {
  backdrop: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.78)", zIndex: 95, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" },
  box: { background: "var(--mid)", color: "var(--on-mid)", width: "100%", maxWidth: 400, padding: 24, display: "flex", flexDirection: "column", gap: 16, maxHeight: "85dvh", overflowY: "auto" },
  title: { fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, color: "var(--on-mid)", lineHeight: 1.25 },
  body: { fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.semibold, color: fade("on-mid", 0.85), lineHeight: 1.5 },
  error: { fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, color: "var(--name-on-mid)", lineHeight: 1.5 },
  buttons: { display: "flex", flexDirection: "column", gap: 8 },
  action: (bg, ink) => ({ width: "100%", background: bg, color: ink, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, padding: 16, textAlign: "center" }),
  cancel: { width: "100%", background: "var(--dark)", color: fade("on-dark", 0.85), fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, padding: 14 },
}

// `footer` stays put at the bottom while the rest scrolls (How to play's
// Got it).
export function Modal({ onClose, title, children, footer, zIndex = 95, testId }) {
  const box = modalStyle.box
  return (
    <div onClick={onClose} style={{ ...modalStyle.backdrop, zIndex }}>
      <div data-testid={testId} onClick={e => e.stopPropagation()} style={footer ? { ...box, overflowY: "hidden", padding: 0, gap: 0 } : box}>
        {footer
          ? (
            <>
              <div style={{ overflowY: "auto", minHeight: 0, padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
                {title && <div style={modalStyle.title}>{title}</div>}
                {children}
              </div>
              <div style={{ flexShrink: 0, padding: "0 24px 24px" }}>{footer}</div>
            </>
          )
          : (
            <>
              {title && <div style={modalStyle.title}>{title}</div>}
              {children}
            </>
          )}
      </div>
    </div>
  )
}

// A pop-up's buttons, stacked. `actions` are { label, onClick, danger,
// disabled, color, ink }; a custom `color` needs its `ink`. Cancel (or
// `cancelLabel`) always comes last.
export function ModalButtons({ theme, actions = [], onCancel, cancelLabel = "Cancel" }) {
  return (
    <div style={modalStyle.buttons}>
      {actions.map(a => (
        <button key={a.label} onClick={a.onClick} disabled={a.disabled}
          style={modalStyle.action(a.color ?? (a.danger ? RED : theme.accent), a.color ? a.ink : a.danger ? ON_RED : theme.onAccent)}>
          {a.label}
        </button>
      ))}
      {onCancel && <button onClick={onCancel} style={modalStyle.cancel}>{cancelLabel}</button>}
    </div>
  )
}

export function ConfirmModal({ theme, title, body, confirmLabel, onConfirm, onCancel, danger = false }) {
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
    <Modal theme={theme} onClose={onCancel} title={title} zIndex={220} testId="confirm">
      {body && <p style={modalStyle.body}>{body}</p>}
      {error && <p style={modalStyle.error}>{error}</p>}
      <ModalButtons theme={theme} onCancel={onCancel}
        actions={[{ label: busy ? "Loading…" : confirmLabel, onClick: confirm, disabled: busy, danger }]} />
    </Modal>
  )
}
