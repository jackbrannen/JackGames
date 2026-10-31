// The one pop-up style: a dark panel, stacked full-width buttons, Cancel
// last. Plus an in-app confirm (never window.confirm, which blocks the page).
import { useState } from "react"
import { FONT_SIZE, FONT_WEIGHT, RED } from "./styles.js"

export const modalStyle = {
  backdrop: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.78)", zIndex: 95, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" },
  box: mid => ({ background: mid, color: "white", width: "100%", maxWidth: 400, padding: 24, display: "flex", flexDirection: "column", gap: 16, maxHeight: "85dvh", overflowY: "auto" }),
  title: { fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, color: "white", lineHeight: 1.25 },
  body: { fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.semibold, color: "rgba(255,255,255,0.85)", lineHeight: 1.5 },
  buttons: { display: "flex", flexDirection: "column", gap: 8 },
  action: (bg, ink) => ({ width: "100%", background: bg, color: ink, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, padding: 16, textAlign: "center" }),
  cancel: dark => ({ width: "100%", background: dark, color: "rgba(255,255,255,0.85)", fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, padding: 14 }),
}

// `footer` stays put at the bottom while the rest scrolls (How to play's
// Got it).
export function Modal({ theme, onClose, title, children, footer, zIndex = 95, testId }) {
  const box = modalStyle.box(theme.mid)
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
// disabled, color, ink }; Cancel (or `cancelLabel`) always comes last.
export function ModalButtons({ theme, actions = [], onCancel, cancelLabel = "Cancel" }) {
  return (
    <div style={modalStyle.buttons}>
      {actions.map(a => (
        <button key={a.label} onClick={a.onClick} disabled={a.disabled}
          style={modalStyle.action(a.color ?? (a.danger ? RED : theme.accent), a.ink ?? (a.danger || a.color ? "white" : "#000"))}>
          {a.label}
        </button>
      ))}
      {onCancel && <button onClick={onCancel} style={modalStyle.cancel(theme.dark)}>{cancelLabel}</button>}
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
      {error && <p style={{ ...modalStyle.body, color: theme.accent }}>{error}</p>}
      <ModalButtons theme={theme} onCancel={onCancel}
        actions={[{ label: busy ? "Loading…" : confirmLabel, onClick: confirm, disabled: busy, danger }]} />
    </Modal>
  )
}
