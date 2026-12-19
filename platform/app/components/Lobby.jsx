// The shared lobby (SPEC 9.1): the same for every game. The header's buttons
// sit under the code, so nothing is pushed to the right edge but ✕ remove.
import { useEffect, useRef, useState } from "react"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, STYLE, SPACE, SIDE, GAP, BOTTOM_PAD, GREEN, sideX } from "./styles.js"
import { useRoomCtx } from "../room/RoomContext.js"
import { loadProfile, saveProfile } from "../lib/profile.js"
import { startProblem, teamsOf } from "../../worker/room/lobbyRules.js"
import { splitCode } from "../../worker/codes.js"
import { ConfirmModal, Modal, modalStyle } from "./Modal.jsx"
import Footer, { FooterText } from "./Footer.jsx"
import FooterButton from "./FooterButton.jsx"
import HowToPlay from "./HowToPlay.jsx"
import SettingsModal, { settingEntries } from "./SettingsForm.jsx"
import { teamColor, switchTeamLabel } from "./teams.js"
import { alpha, MUTED } from "../theme.js"
import { ON_TEAM } from "./styles.js"

const inputStyle = (theme) => ({
  background: theme.input, color: theme.onInput, fontSize: FONT_SIZE.heading, padding: "16px 18px",
  width: "100%", display: "block", marginBottom: 8,
})

// Dummy Game with no saved profile: random names to join with. They're never
// saved, so the profile rules (a username is never a fallback) still hold.
const FIRSTS = ["Ada", "Basil", "Cleo", "Dot", "Ezra", "Fern", "Gus", "Hazel", "Iris", "Jude", "Kit", "Lou", "Mabel", "Ned", "Opal", "Pip"]
const LASTS = ["Abbott", "Birch", "Crane", "Dale", "Ember", "Frost", "Grove", "Hale", "Ivers", "Jolly", "Knox", "Lark", "Moss", "Nash", "Oakes", "Pike"]
const pick = list => list[Math.floor(Math.random() * list.length)]
function randomProfile() {
  const firstName = pick(FIRSTS), lastName = pick(LASTS)
  return { firstName, lastName, username: `${firstName}${Math.floor(Math.random() * 90) + 10}` }
}

const headerButton = { fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, padding: "10px 14px" }

export default function Lobby() {
  const { view, def, theme, act, toast, me, connected, barH, screens } = useRoomCtx()
  const [profile, setProfile] = useState(() => loadProfile())
  const [filler] = useState(() => (view.isDummy && !profile?.username ? randomProfile() : null))
  const [first, setFirst] = useState(profile?.firstName || filler?.firstName || "")
  const [last, setLast] = useState(profile?.lastName || filler?.lastName || "")
  const [name, setName] = useState(profile?.username ?? filler?.username ?? "")
  const [joining, setJoining] = useState(false)
  const joiningRef = useRef(false)
  const [error, setError] = useState("")
  const [takeover, setTakeover] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [panel, setPanel] = useState(null)
  const autoJoined = useRef(false)

  const teams = teamsOf(def, view.settings)
  const active = view.players.filter(p => !p.left)
  const problem = startProblem(def, active, view.lobby, view.settings)
  const LobbySlot = screens.LobbySlot
  const needNames = !profile?.firstName || !profile?.lastName || !!filler
  const canJoin = !!name.trim() && !!first.trim() && !!last.trim() && !joining && connected
  const colorOf = key => teamColor(def, theme, key)
  const hasSettings = settingEntries(def, false).length > 0

  function smallerTeam() {
    if (!teams.length) return null
    const counts = teams.map(t => active.filter(p => p.team === t.key).length)
    const min = Math.min(...counts)
    const options = teams.filter((t, i) => counts[i] === min)
    return options[Math.floor(Math.random() * options.length)].key
  }

  async function join(team, opts = {}) {
    // A ref, not just state: two taps in the same tick both see joining=false.
    if (joiningRef.current) return
    joiningRef.current = true
    const p = { username: name.trim(), firstName: first.trim(), lastName: last.trim() }
    setJoining(true)
    setError("")
    try {
      await act("join", { ...p, team, takeover: !!opts.takeover })
      // Random Dummy Game names are never saved; a profile is saved only
      // once the tester has replaced all three.
      if (!filler || Object.keys(p).every(k => p[k] !== filler[k])) {
        saveProfile(p)
        setProfile(p)
      }
      setTakeover(null)
    } catch (e) {
      if (e.code === "seat_taken") setTakeover({ team, message: e.message })
      else setError(e.message)
    }
    joiningRef.current = false
    setJoining(false)
  }

  // Dummy Game: join from the saved profile, only if there is one (SPEC 10.2).
  useEffect(() => {
    if (!view.isDummy || me || autoJoined.current || !profile?.username || !connected) return
    autoJoined.current = true
    act("join", { ...profile, team: smallerTeam() }).catch(e => toast(e.message))
  }, [view.isDummy, me, profile, connected])

  async function invite() {
    const url = location.href
    try {
      if (navigator.share) await navigator.share({ title: `Join ${def.name}: ${view.code}`, url })
      else { await navigator.clipboard.writeText(url); toast("Link copied") }
    } catch {}
  }

  const playerRow = p => (
    <div key={p.id} data-testid="lobby-player" style={{ padding: "13px 16px", background: theme.panel, color: theme.onPanel, display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, background: p.presence === "here" ? GREEN : alpha(theme.onPanel, 0.25) }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: FONT_SIZE.sectionHeader, fontWeight: FONT_WEIGHT.bold, overflow: "hidden", textOverflow: "ellipsis" }}>
          {p.name}
        </div>
        {screens.lobbyTag?.(view, p) && <div data-testid="lobby-tag" style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy }}>{screens.lobbyTag(view, p)}</div>}
        {p.presence === "away" && <div style={{ fontSize: FONT_SIZE.min, fontStyle: "italic", opacity: OPACITY.muted }}>stepped away</div>}
      </div>
      {me && p.id !== view.me && (
        <button onClick={() => setRemoving(p)} aria-label={`Remove ${p.name}`}
          style={{ background: "transparent", color: alpha(theme.onPanel, MUTED), fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.heavy, padding: "2px 4px", lineHeight: 1 }}>✕</button>
      )}
    </div>
  )

  const myTeam = me && teams.find(t => t.key === me.team)
  // Outside the sides (the Things in Rings Knower): no side to pick.
  const exempt = new Set(def.teamExempt?.(view.lobby) ?? [])
  const meExempt = !!me && exempt.has(me.id)
  const codeWords = splitCode(view.code)

  return (
    <>
      <div style={{ paddingTop: barH, paddingBottom: BOTTOM_PAD, background: theme.bg, minHeight: "100dvh", color: theme.ink, overflowX: "hidden" }}>
        {/* Header */}
        <div style={{ padding: `${SPACE.xl}px ${sideX()} ${SPACE.lg}px`, background: theme.dark, color: theme.onDark }}>
          <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.moderate, marginBottom: 4 }}>
            {def.name}{view.isDummy && " · Dummy game"}
          </div>
          <div data-testid="room-code" style={{ fontSize: "clamp(28px, 9vw, 40px)", fontWeight: FONT_WEIGHT.black, letterSpacing: "-1px", lineHeight: 1.05, overflowWrap: "anywhere" }}>
            {codeWords[0]}{codeWords[1] && <><wbr />{codeWords[1]}</>}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: SPACE.xs, marginTop: SPACE.sm }}>
            <button onClick={invite} style={{ ...headerButton, background: theme.wl, color: theme.onWl }}>Invite</button>
            <button onClick={() => setPanel("rules")} style={{ ...headerButton, background: theme.mid, color: theme.onMid }}>How to play</button>
            {hasSettings && <button onClick={() => setPanel("settings")} style={{ ...headerButton, background: theme.mid, color: theme.onMid }}>⚙ Settings</button>}
          </div>
        </div>

        {view.notice && (
          <div data-testid="notice" style={{ margin: `${SPACE.lg}px ${sideX()} 0`, padding: "14px 16px", background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold }}>
            {view.notice}
          </div>
        )}

        {/* Join */}
        {!me && (
          <div style={{ padding: `${SPACE.xl}px ${sideX()} 0` }}>
            <div style={{ ...STYLE.sectionHeader, marginBottom: 12 }}>Join game</div>
            {needNames && (
              <>
                <input value={first} onChange={e => setFirst(e.target.value)} placeholder="First name" maxLength={40} style={inputStyle(theme)} />
                <input value={last} onChange={e => setLast(e.target.value)} placeholder="Last name" maxLength={40} style={inputStyle(theme)} />
              </>
            )}
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Display name" maxLength={40} style={{ ...inputStyle(theme), marginBottom: 0 }}
              onKeyDown={e => { if (e.key === "Enter" && canJoin && !teams.length) join(null) }} />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              {teams.length
                ? teams.map(t => (
                  <button key={t.key} onClick={() => join(t.key)} disabled={!canJoin}
                    style={{ background: colorOf(t.key), color: ON_TEAM, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, padding: 16, flex: 1, minWidth: 0 }}>
                    {joining ? "…" : `Join ${t.label}`}
                  </button>
                ))
                : (
                  <button onClick={() => join(null)} disabled={!canJoin}
                    style={{ background: theme.btn, color: theme.btnText, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, padding: 16, flex: 1 }}>
                    {joining ? "…" : "Join"}
                  </button>
                )}
            </div>
            {error && <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, color: "#B03030", marginTop: 10 }}>{error}</div>}
          </div>
        )}

        {/* Players */}
        <div style={{ padding: `${SPACE.xl}px ${sideX()} 0` }}>
          <div style={{ ...STYLE.sectionHeader, marginBottom: 4 }}>Players</div>
          <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.muted, marginBottom: 12 }}>
            {active.length} {active.length === 1 ? "player" : "players"}
          </div>
          {teams.length ? (
            <div style={{ display: "flex", gap: 8 }}>
              {teams.map(t => (
                <div key={t.key} style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ background: colorOf(t.key), color: ON_TEAM, padding: 8, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy }}>{t.label}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: GAP.card, marginTop: GAP.card }}>
                    {active.filter(p => p.team === t.key && !exempt.has(p.id)).map(playerRow)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: GAP.card }}>{active.map(playerRow)}</div>
          )}
          {teams.length > 0 && active.some(p => exempt.has(p.id) || !teams.some(t => t.key === p.team)) && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.muted, marginBottom: 6 }}>{active.some(p => !exempt.has(p.id) && !teams.some(t => t.key === p.team)) ? "No side yet" : "Not on a side"}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: GAP.card }}>
                {active.filter(p => exempt.has(p.id) || !teams.some(t => t.key === p.team)).map(playerRow)}
              </div>
            </div>
          )}
          {active.length === 0 && <div style={{ fontSize: FONT_SIZE.small, opacity: OPACITY.muted, fontStyle: "italic", padding: "12px 0" }}>No players yet</div>}
        </div>

        {/* A game's own lobby step (the Things in Rings Knower) */}
        {LobbySlot && <LobbySlot />}

        <div style={{ padding: `${SPACE.xl}px ${sideX()} 0`, display: "flex", flexDirection: "column", gap: 8 }}>
          {/* Your side: a full-width bar in its color, and one switch button */}
          {me && teams.length > 0 && !meExempt && (myTeam
            ? (
              <>
                <div data-testid="my-team" style={{ background: colorOf(myTeam.key), color: ON_TEAM, padding: "14px 16px", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }}>
                  You're on {myTeam.label}
                </div>
                <button onClick={() => act("setTeam", { team: teams.find(t => t.key !== me.team).key }).catch(e => toast(e.message))}
                  style={{ background: theme.panel, color: theme.ink, fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, padding: "14px 18px", width: "100%" }}>
                  {switchTeamLabel(def)}
                </button>
              </>
            )
            : (
              <div style={{ display: "flex", gap: 8 }}>
                {teams.map(t => (
                  <button key={t.key} onClick={() => act("setTeam", { team: t.key }).catch(e => toast(e.message))}
                    style={{ background: colorOf(t.key), color: ON_TEAM, fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.black, padding: 14, flex: 1 }}>
                    Join {t.label}
                  </button>
                ))}
              </div>
            ))}
          <p data-testid="start-status" style={{ fontSize: FONT_SIZE.min, opacity: OPACITY.muted, fontWeight: FONT_WEIGHT.semibold, lineHeight: 1.5 }}>
            {problem ?? def.lobbyInfo?.(active, view.settings) ?? "Ready to start."}
          </p>
          {me && (
            <button onClick={() => setLeaving(true)}
              style={{ alignSelf: "flex-start", background: "transparent", color: theme.ink, border: `2px solid ${alpha(theme.ink, MUTED)}`, fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.heavy, padding: "12px 18px" }}>
              Leave game
            </button>
          )}
        </div>
      </div>

      {/* No footer (and no menu) until you've joined. */}
      {me && (
        <Footer>
          {/* A lobby step's own action (I'm ready) comes first: never a grayed-out Start beside it. */}
          {view.preparing
            ? <FooterText>Setting up the game…</FooterText>
            : screens.lobbyFooter?.(view, me) ?? (def.autoStart
              ? <FooterText>{problem ? "Starts as soon as everything's set" : "Starting…"}</FooterText>
              : <FooterButton onClick={() => act("requestConfirm", { kind: "start" })} disabled={!!problem}>Start game</FooterButton>)}
        </Footer>
      )}

      {panel === "rules" && (
        <Modal theme={theme} onClose={() => setPanel(null)} title="How to play" zIndex={200} footer={<button onClick={() => setPanel(null)} style={modalStyle.cancel}>Got it</button>}>
          <HowToPlay gameId={def.id} tutorial={screens.tutorial} />
        </Modal>
      )}
      {panel === "settings" && <SettingsModal onClose={() => setPanel(null)} />}
      {takeover && (
        <ConfirmModal theme={theme} title="Take over this seat?" body={`${takeover.message.replace(" Take over this seat?", "")} If that's you on another device, this one takes over and the other one starts watching.`}
          confirmLabel="Take over" onConfirm={() => join(takeover.team, { takeover: true })} onCancel={() => setTakeover(null)} />
      )}
      {removing && (
        <ConfirmModal theme={theme} danger title={`Remove ${removing.name}?`} body="They can rejoin from the link." confirmLabel="Remove player"
          onConfirm={async () => { await act("remove", { playerId: removing.id }); setRemoving(null) }} onCancel={() => setRemoving(null)} />
      )}
      {leaving && (
        <ConfirmModal theme={theme} title="Leave this game?" body="Your seat is freed. You can join again from the link." confirmLabel="Leave game"
          onConfirm={async () => { await act("leave"); setLeaving(false) }} onCancel={() => setLeaving(false)} />
      )}
    </>
  )
}
