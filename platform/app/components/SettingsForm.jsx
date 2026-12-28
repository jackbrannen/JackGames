// Settings, generated from the game's `settings`: chips for choices, a
// stepper for numbers, a switch for on/off. They open in a pop-up (the
// lobby's Settings button, or the Menu's Settings tile mid-game) and change
// nothing until Save. Mid-game only the settings marked midGame show, and
// their changes start next round, except an `instant` one (players who need
// to be ready), which applies at once. Only joined players can save.
import { useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { settingRange, readyCount, readyNeeded, usualReady } from "../../worker/room/lobbyRules.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "./styles.js"
import { Modal, ModalButtons, modalStyle } from "./Modal.jsx"

export function settingEntries(def, midGame) {
  return Object.entries(def.settings ?? {}).filter(([, s]) => !midGame || s.midGame)
}

export const formatSetting = (s, v) => (s.format ? s.format(v) : s.type === "boolean" ? (v ? "On" : "Off") : String(v))

// The values the form starts from: what's staged for next round, else now.
const currentValues = (def, view, midGame) =>
  Object.fromEntries(settingEntries(def, midGame).map(([k]) => [k, midGame && k in view.staged ? view.staged[k] : view.settings[k]]))

function SettingsForm({ values, onChange, midGame, canEdit, only }) {
  const { def, view, theme } = useRoomCtx()
  const players = view.players.filter(p => !p.left).length
  const staysPut = !only && settingEntries(def, midGame).some(([, s]) => !s.instant)   // others wait for the next round
  const off = theme.dark
  const on = theme.accent

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {settingEntries(def, midGame).filter(([k]) => !only || k === only).map(([key, s]) => {
        const value = values[key]
        const chip = (selected, label, onClick, disabled = false) => (
          <button key={label} onClick={onClick} disabled={!canEdit || disabled} aria-pressed={selected}
            style={{ minWidth: 56, padding: "12px 10px", fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, background: selected ? on : off, color: selected ? theme.onAccent : theme.onDark }}>
            {label}
          </button>
        )
        const staged = midGame && key in view.staged
        return (
          <div key={key}>
            <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.normal, marginBottom: s.note ? 4 : 8 }}>{s.label}</div>
            {s.note && <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.muted, lineHeight: 1.4, marginBottom: 8 }}>{s.note}</div>}
            {s.type === "choice" && (
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {s.options.map(o => chip(value === o, formatSetting(s, o), () => onChange(key, o)))}
              </div>
            )}
            {s.type === "boolean" && (
              <button role="switch" aria-checked={!!value} aria-label={s.label} onClick={() => onChange(key, !value)} disabled={!canEdit}
                style={{ width: 56, height: 32, borderRadius: 16, background: value ? on : off, position: "relative", padding: 0 }}>
                <span style={{ position: "absolute", top: 4, left: value ? 28 : 4, width: 24, height: 24, borderRadius: "50%", background: value ? theme.onAccent : theme.onDark, transition: "left 150ms" }} />
              </button>
            )}
            {s.type === "ready" && (() => {
              const n = readyCount(value, players)
              const step = to => onChange(key, to === usualReady(players) ? null : to >= players ? 1 : to / players)
              const stepper = { width: 52, height: 52, background: off, color: theme.onDark, fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black }
              // Right now only some players are asked (not the one being guessed).
              const asked = midGame && view.quorum && view.quorum.of < players ? view.quorum.of : null
              return (
                <><div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <button onClick={() => step(n - 1)} disabled={!canEdit || n <= 1} aria-label={`${s.label}: fewer`} style={stepper}>−</button>
                  <div data-testid={`setting-${key}`} style={{ minWidth: 104, textAlign: "center", whiteSpace: "nowrap", fontSize: FONT_SIZE.big, fontWeight: FONT_WEIGHT.black }}>
                    {n} of {players}
                  </div>
                  <button onClick={() => step(n + 1)} disabled={!canEdit || n >= players} aria-label={`${s.label}: more`} style={stepper}>+</button>
                </div>
                {asked && <div data-testid="asked-now" style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.muted, marginTop: 8 }}>On this screen {asked} players are asked, so it takes {readyNeeded(value, players, asked)}.</div>}</>
              )
            })()}
            {s.type === "number" && (() => {
              const { min, max } = settingRange(s, players)
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <button onClick={() => onChange(key, value - 1)} disabled={!canEdit || value <= min} aria-label={`${s.label}: fewer`}
                    style={{ width: 52, height: 52, background: off, color: theme.onDark, fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black }}>−</button>
                  <div data-testid={`setting-${key}`} style={{ fontSize: FONT_SIZE.big, fontWeight: FONT_WEIGHT.black, minWidth: 48, textAlign: "center" }}>{value}</div>
                  <button onClick={() => onChange(key, value + 1)} disabled={!canEdit || value >= max} aria-label={`${s.label}: more`}
                    style={{ width: 52, height: 52, background: off, color: theme.onDark, fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black }}>+</button>
                </div>
              )
            })()}
            {midGame && s.instant && staysPut && (
              <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.muted, marginTop: 8 }}>This one changes right away.</div>
            )}
            {staged && (
              <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.muted, marginTop: 8 }}>
                Starts next {s.next ?? "round"} (now {formatSetting(s, view.settings[key])})
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// `only` shows a single setting (the waiting list's Change button).
export default function SettingsModal({ midGame = false, only = null, onClose }) {
  const { def, view, theme, act, me } = useRoomCtx()
  // Only the settings you touch are yours; the rest follow the room live, so
  // Save can't undo someone else's save made while this was open.
  const [edits, setEdits] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const live = currentValues(def, view, midGame)
  const values = { ...live, ...edits }
  const staged = settingEntries(def, true).find(([k, s]) => !s.instant && (!only || k === only))
  const changed = Object.keys(edits).filter(k => edits[k] !== live[k])

  async function save() {
    setBusy(true)
    setError("")
    try {
      for (const key of changed) await act("setSetting", { key, value: values[key] })
      onClose()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <Modal theme={theme} onClose={onClose} title="Settings" zIndex={200} testId="settings">
      {midGame && staged && <p style={modalStyle.body}>Changes start next {staged[1].next ?? "round"}.</p>}
      <SettingsForm values={values} onChange={(k, v) => setEdits(x => ({ ...x, [k]: v }))} midGame={midGame} canEdit={!!me} only={only} />
      {error && <p style={modalStyle.error}>{error}</p>}
      <ModalButtons theme={theme} onCancel={onClose} cancelLabel={me ? "Cancel" : "Close"}
        actions={me ? [{ label: busy ? "Saving…" : "Save", onClick: save, disabled: busy || !changed.length }] : []} />
    </Modal>
  )
}
