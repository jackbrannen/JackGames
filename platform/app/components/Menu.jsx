// Slide-up drawer from the footer's hamburger. Tiles: Players (presence,
// poke, remove), Message, Pause, How to Play, Back to lobby (opens the
// room vote), plus any tiles the game adds (e.g. Word Birds' Score).
import { useEffect, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { Modal, ConfirmModal, ModalButtons, modalStyle } from "./Modal.jsx"
import { usePoke } from "./usePoke.js"
import { stillWaitingOnMe } from "./WaitingList.jsx"
import HowToPlay from "./HowToPlay.jsx"
import { teamsOf } from "../../worker/room/lobbyRules.js"
import SettingsModal, { settingEntries } from "./SettingsForm.jsx"
import { teamColor } from "./teams.js"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, GREEN, GUTTER } from "./styles.js"
import { alpha, MUTED } from "../theme.js"
import { ON_TEAM } from "./styles.js"

// The Lobby tile (it ends the game for everyone) stands out in coral.
const LOBBY_TILE = "#FF8A75"

// After you send a message, the Message tile rests for 10 s: a ring fills
// up, then it opens again. Module-level so closing the menu doesn't reset it.
export const MESSAGE_COOLDOWN_MS = 10_000
let lastMessageAt = 0

function useMessageCooldown() {
  const [, tick] = useState(0)
  const left = Math.max(0, lastMessageAt + MESSAGE_COOLDOWN_MS - Date.now())
  useEffect(() => {
    if (!left) return
    const t = setTimeout(() => tick(n => n + 1), left)
    return () => clearTimeout(t)
  }, [left])
  return left
}

function CooldownRing({ leftMs, color }) {
  const r = 12, c = 2 * Math.PI * r
  const done = 1 - leftMs / MESSAGE_COOLDOWN_MS
  return (
    <svg width={28} height={28} viewBox="0 0 28 28" aria-label="Message again in a moment" style={{ display: "block" }}>
      <style>{`@keyframes msgRing { from { stroke-dashoffset: ${c * (1 - done)}; } to { stroke-dashoffset: 0; } }`}</style>
      <circle cx={14} cy={14} r={r} fill="none" stroke={color} strokeOpacity={0.25} strokeWidth={4} />
      <circle cx={14} cy={14} r={r} fill="none" stroke={color} strokeWidth={4} strokeDasharray={c} transform="rotate(-90 14 14)"
        style={{ animation: `msgRing ${leftMs}ms linear forwards` }} />
    </svg>
  )
}

export default function Menu() {
  const { view, theme, def, screens, menuOpen, setMenuOpen, footerH, act, me, toast } = useRoomCtx()
  const [panel, setPanel] = useState(null)
  const close = () => { setPanel(null); setMenuOpen(false) }
  const gamePhase = view.game?.phase ?? view.phase

  useEffect(() => { setPanel(null) }, [gamePhase, view.phase])
  useEffect(() => { if (!menuOpen) setPanel(null) }, [menuOpen])

  const msgLeft = useMessageCooldown()
  const playing = view.phase === "playing"
  const tiles = [
    { id: "players", icon: "👥", label: "Players" },
    me && { id: "message", icon: msgLeft ? <CooldownRing key={lastMessageAt} leftMs={msgLeft} color={theme.onMid} /> : "💬", label: "Message", disabled: !!msgLeft },
    me && playing && !view.pause && { id: "pause", icon: "⏸️", label: "Pause", run: () => act("pause").catch(e => toast(e.message)) },
    { id: "rules", icon: "📋", label: "How to play" },
    me && playing && settingEntries(def, true).length > 0 && { id: "settings", icon: "⚙️", label: "Settings" },
    ...(me && (view.phase !== "lobby") ? (screens.menuTiles ?? []).filter(t => !t.show || t.show(view)) : []),
    me && playing && { id: "lobby", icon: "🏠", label: "Lobby" },
  ].filter(Boolean)

  if (!menuOpen) return null
  const gameTile = (screens.menuTiles ?? []).find(t => t.id === panel)

  return (
    <>
      <style>{"@keyframes drawerUp { from { transform: translateY(100%); } to { transform: translateY(0); } }"}</style>
      {!panel && <div onClick={close} style={{ position: "fixed", inset: 0, zIndex: 71 }} />}
      {!panel && (
        <div data-testid="menu" style={{
          position: "fixed", bottom: `calc(${footerH}px + env(safe-area-inset-bottom))`, left: GUTTER, right: GUTTER,
          background: theme.mid, borderTop: `1px solid ${alpha(theme.onMid, 0.1)}`, zIndex: 78, animation: "drawerUp 0.22s ease",
        }}>
          <div onClick={close} style={{ padding: "10px 0 4px", display: "flex", justifyContent: "center", cursor: "pointer" }}>
            <div style={{ width: 36, height: 4, background: alpha(theme.onMid, 0.22), borderRadius: 2 }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", paddingBottom: 12 }}>
            {tiles.map(t => (
              <button key={t.id} aria-disabled={t.disabled || undefined} onClick={() => { if (t.disabled) return; if (t.run) { t.run(); close() } else setPanel(t.id) }}
                style={{ background: "transparent", color: t.id === "lobby" ? LOBBY_TILE : theme.onMid, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "14px 8px", gap: 6 }}>
                <span style={{ fontSize: FONT_SIZE.title, height: 34, display: "flex", alignItems: "center" }}>{t.icon}</span>
                <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.normal }}>{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {panel === "players" && <PlayersPanel onClose={close} />}
      {panel === "message" && <MessagePanel onClose={close} />}
      {panel === "rules" && (
        <Modal theme={theme} onClose={close} title="How to play" footer={<button onClick={close} style={modalStyle.cancel}>Got it</button>}>
          <HowToPlay gameId={def.id} tutorial={screens.tutorial} />
        </Modal>
      )}
      {panel === "settings" && <SettingsModal midGame onClose={close} />}
      {panel === "lobby" && (
        <ConfirmModal theme={theme} title="Back to the lobby?"
          body="This asks everyone. If half of the players who are here agree, the game ends and everyone goes back to the lobby, still joined."
          confirmLabel="Ask everyone"
          onConfirm={async () => { await act("openVote", { kind: "menu" }); close() }}
          onCancel={close} />
      )}
      {gameTile && (
        <Modal theme={theme} onClose={close} title={gameTile.label}>
          <gameTile.Panel />
          <button onClick={close} style={modalStyle.cancel}>Done</button>
        </Modal>
      )}
    </>
  )
}

function PlayersPanel({ onClose }) {
  const { view, theme, def, act, me } = useRoomCtx()
  const { poke, justSent, cooling } = usePoke()
  const [removing, setRemoving] = useState(null)
  const active = view.players.filter(p => !p.left)
  const teams = teamsOf(def, view.settings)
  const groups = teams.length
    ? teams.map(t => ({ key: t.key, label: t.label, color: teamColor(def, theme, t.key), players: active.filter(p => p.team === t.key) }))
        .concat([{ key: "none", label: "No side yet", color: theme.wl, players: active.filter(p => !teams.some(t => t.key === p.team)) }])
        .filter(g => g.players.length)
    : [{ key: "all", players: active }]
  const removeBody = p => {
    if (view.phase !== "playing") return "They can rejoin from the link."
    const can = view.canContinue?.[p.id]
    return can === true ? "The game carries on without them." : `${can} Everyone goes back to the lobby.`
  }

  return (
    <>
      <Modal theme={theme} onClose={onClose} title="Players">
        {groups.map(g => (
          <div key={g.key}>
            {g.label && <div style={{ background: g.color, color: g.key === "none" ? theme.onWl : ON_TEAM, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, padding: "4px 12px", marginBottom: 3 }}>{g.label}</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {g.players.map(p => (
                <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, background: theme.dark, padding: "10px 12px" }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", flexShrink: 0, background: p.presence === "here" ? GREEN : alpha(theme.onDark, 0.3) }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold, color: theme.onDark }}>
                      <span>{p.name}</span>
                      {me && p.id !== view.me && !stillWaitingOnMe(view) && (
                        <button onClick={() => poke(p.id)} disabled={cooling && justSent !== p.id} aria-label={`Poke ${p.name}`}
                          style={{ background: "transparent", color: justSent === p.id ? GREEN : theme.onDark, fontSize: FONT_SIZE.heading, padding: "0 4px", lineHeight: 1 }}>
                          {justSent === p.id ? "✓" : "👉"}
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: FONT_SIZE.min, color: alpha(theme.onDark, MUTED) }}>
                      {[p.firstName, p.lastName].filter(Boolean).join(" ")}{p.presence === "away" && " · stepped away"}
                    </div>
                  </div>
                  {me && p.id !== view.me && (
                    <button onClick={() => setRemoving(p)} aria-label={`Remove ${p.name}`}
                      style={{ background: "transparent", color: alpha(theme.onDark, MUTED), fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.heavy, padding: "0 4px" }}>✕</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {view.watchers.length > 0 && (
          <div style={{ fontSize: FONT_SIZE.min, color: alpha(theme.onMid, MUTED) }}>Watching: {view.watchers.join(", ")}</div>
        )}
        <button onClick={onClose} style={modalStyle.cancel}>Done</button>
      </Modal>
      {removing && (
        <ConfirmModal theme={theme} danger title={`Remove ${removing.name}?`} body={removeBody(removing)} confirmLabel="Remove player"
          onConfirm={async () => { await act("remove", { playerId: removing.id }); setRemoving(null) }}
          onCancel={() => setRemoving(null)} />
      )}
    </>
  )
}

function MessagePanel({ onClose }) {
  const { theme, act } = useRoomCtx()
  const [text, setText] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function send() {
    setBusy(true)
    setError("")
    try { await act("message", { text }); lastMessageAt = Date.now(); onClose() } catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <Modal theme={theme} onClose={onClose} title="Message everyone">
      <input value={text} onChange={e => setText(e.target.value)} maxLength={140} placeholder="Type a message" autoFocus
        onKeyDown={e => { if (e.key === "Enter" && text.trim()) send() }}
        style={{ background: theme.input, color: theme.onInput, border: `2px solid ${theme.wl}`, fontSize: FONT_SIZE.bodyLg, padding: "14px 16px", width: "100%" }} />
      {error && <p style={modalStyle.error}>{error}</p>}
      <ModalButtons theme={theme} onCancel={onClose}
        actions={[{ label: busy ? "Sending…" : "Send message", onClick: send, disabled: busy || !text.trim() }]} />
    </Modal>
  )
}
