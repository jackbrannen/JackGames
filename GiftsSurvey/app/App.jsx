// Code → name → the room. The chosen name is remembered on this device, so
// reopening the link (or the tab coming back) drops straight back in.
import { useEffect, useState, useSyncExternalStore } from "react"
import { RoomConnection, deviceId } from "./connection.js"
import { Page, Heading, Modal, ConfirmModal } from "./ui.jsx"
import Game from "./screens/Game.jsx"
import { THEME, FONT_SIZE, FONT_WEIGHT, OPACITY, SPACE, STYLE } from "./theme.js"
import { PARTICIPANTS, HOST_NAME } from "../shared/content.js"

const KEY = "gifts:session"

function loadSession() {
  try { return JSON.parse(localStorage.getItem(KEY) || "null") } catch { return null }
}
function saveSession(s) {
  try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY) } catch {}
}

// The bare address is the real night's room, so a plain link needs no code.
const DEFAULT_CODE = "GIFTS"

function codeFromPath() {
  if (location.pathname === "/") return DEFAULT_CODE
  const m = location.pathname.match(/^\/([A-Za-z]{1,40})\/?$/)
  return m ? m[1].toUpperCase() : null
}

async function checkCode(code) {
  const res = await fetch(`/api/room/${encodeURIComponent(code)}/check`)
  if (!res.ok) throw new Error("Couldn't reach the game. Check your connection.")
  return (await res.json()).ok
}

export default function App() {
  const [session, setSession] = useState(() => {
    const saved = loadSession()
    const pathCode = codeFromPath()
    if (saved?.code && saved?.name && (!pathCode || pathCode === saved.code)) return saved
    return pathCode ? { code: pathCode, name: null, unchecked: true } : null
  })

  // Another tab on this phone changed the name (or room): follow it, so this
  // tab doesn't keep rejoining as the old name.
  useEffect(() => {
    function onStorage(e) {
      if (e.key !== KEY) return
      const saved = loadSession()
      setSession(s => saved?.code && saved?.name ? saved : s?.code ? { code: s.code, name: null } : null)
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  useEffect(() => {
    const path = session?.code ? `/${session.code}` : "/"
    if (location.pathname !== path) history.replaceState(null, "", path)
  }, [session?.code])

  function update(s) {
    setSession(s)
    saveSession(s?.code && s?.name ? { code: s.code, name: s.name } : null)
  }

  if (!session?.code || session.unchecked) {
    return <CodeScreen initial={session?.code ?? ""} autoCheck={!!session?.unchecked} onCode={code => update({ code, name: null })} />
  }
  if (!session.name) {
    return <NameScreen code={session.code} onName={name => update({ code: session.code, name })} onBack={() => update(null)} />
  }
  return <Room key={`${session.code}:${session.name}`} code={session.code} name={session.name}
    onSwitchName={() => update({ code: session.code, name: null })} />
}

function CodeScreen({ initial, autoCheck, onCode }) {
  const [code, setCode] = useState(initial)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(value = code) {
    const c = value.trim().toUpperCase()
    if (!c) return
    setBusy(true)
    setError("")
    try {
      if (await checkCode(c)) { onCode(c); return }
      setError("No room with that code. Check it and try again.")
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  // Opened from a link with the code in it: check it and go straight on.
  useEffect(() => { if (autoCheck && initial) submit(initial) }, [])

  return (
    <Page status="Spiritual gifts">
      <Heading sub="Enter the room code to join.">Spiritual gifts</Heading>
      <form onSubmit={e => { e.preventDefault(); submit() }} style={{ display: "flex", flexDirection: "column", gap: SPACE.xs }}>
        <input data-testid="code-input" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="Room code"
          autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false}
          style={{ background: THEME.wl, color: "#fff", fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.heavy, padding: "14px 16px", letterSpacing: "0.08em", "--placeholder": "rgba(255,255,255,0.65)" }} />
        <button data-testid="code-submit" type="submit" disabled={busy || !code.trim()}
          style={{ background: THEME.accent, color: "#000", fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black, padding: 16 }}>
          {busy ? "Loading…" : "Join"}
        </button>
      </form>
      {error && <p data-testid="code-error" style={{ ...STYLE.body, color: THEME.accent, marginTop: SPACE.sm }}>{error}</p>}
    </Page>
  )
}

// Names someone else is joined as right now. Checked on open and whenever
// the screen comes back into view; the room also refuses a taken name, so
// a stale list can't let two phones share one.
function useTakenNames(code) {
  const [taken, setTaken] = useState(() => new Set())
  useEffect(() => {
    let live = true
    async function load() {
      try {
        const q = new URLSearchParams({ device: deviceId() ?? "" })
        const res = await fetch(`/api/room/${encodeURIComponent(code)}/taken?${q}`)
        if (res.ok && live) setTaken(new Set((await res.json()).taken))
      } catch {}
    }
    load()
    const onShow = () => { if (document.visibilityState === "visible") load() }
    document.addEventListener("visibilitychange", onShow)
    window.addEventListener("focus", load)
    return () => {
      live = false
      document.removeEventListener("visibilitychange", onShow)
      window.removeEventListener("focus", load)
    }
  }, [code])
  return taken
}

function NameScreen({ code, onName, onBack }) {
  const taken = useTakenNames(code)
  return (
    <Page status={`Room ${code}`}>
      <Heading sub="Tap your name to join.">Who are you?</Heading>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {PARTICIPANTS.map(n => (
          <button key={n} data-testid="name-option" disabled={taken.has(n)} onClick={() => onName(n)}
            style={{ display: "flex", alignItems: "center", gap: 12, background: THEME.dark, color: "#fff", padding: "16px", textAlign: "left" }}>
            <span style={{ flex: 1, fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold }}>{n}</span>
            {taken.has(n) && <span data-testid="name-taken" style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold }}>already joined</span>}
          </button>
        ))}
      </div>
      <button onClick={onBack} style={{ marginTop: SPACE.lg, background: "transparent", color: "#fff", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.moderate, textDecoration: "underline" }}>
        Use a different room code
      </button>
    </Page>
  )
}

function useConnection(code, name) {
  const [conn] = useState(() => new RoomConnection(code, name))
  useEffect(() => {
    conn.start()
    return () => conn.stop()
  }, [conn])
  const snap = useSyncExternalStore(
    fn => conn.onChange(fn),
    () => `${conn.status}:${conn.view?.seq ?? -1}`,
  )
  return { conn, snap }
}

function Room({ code, name, onSwitchName }) {
  const { conn } = useConnection(code, name)
  const [switching, setSwitching] = useState(false)
  const [restarting, setRestarting] = useState(false)
  // Tell the room this name is gone before switching, so it doesn't linger
  // as joined (or hold up a round). Switch anyway if that fails: joining
  // under the new name releases this one too.
  async function switchName() {
    try { await conn.act("leave", { device: deviceId() }) } catch {}
    onSwitchName()
  }
  const view = conn.view

  if (conn.status === "rejected") {
    return (
      <Page status={`Room ${code}`}>
        <Heading sub={conn.error}>Couldn't join</Heading>
        <button onClick={onSwitchName} style={{ background: THEME.accent, color: "#000", fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black, padding: 16, width: "100%" }}>Pick your name</button>
      </Page>
    )
  }
  if (!view) {
    return <Page status={`Room ${code}`}><Heading sub="Joining the room.">Connecting…</Heading></Page>
  }

  const nameButton = (
    <button data-testid="me" onClick={() => setSwitching(true)}
      style={{ background: "transparent", color: "#fff", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.black, padding: 0 }}>
      {name} ▾
    </button>
  )
  const banner = conn.status === "open" ? null : "Reconnecting…"

  return (
    <>
      <Game view={view} me={name} act={(a, args) => conn.act(a, args)} chrome={{ right: nameButton, banner }} />
      {switching && (
        <Modal title={`You're joined as ${name}`} onClose={() => setSwitching(false)}>
          <p style={STYLE.body}>Not {name}? Pick a different name.</p>
          <div style={{ display: "flex", gap: SPACE.xs }}>
            <button onClick={() => setSwitching(false)} style={{ flex: 1, background: THEME.deep, color: "#fff", fontSize: 15, fontWeight: FONT_WEIGHT.heavy, padding: 14 }}>Cancel</button>
            <button data-testid="change-name" onClick={switchName} style={{ flex: 2, background: THEME.accent, color: "#000", fontSize: 15, fontWeight: FONT_WEIGHT.black, padding: 14 }}>Change name</button>
          </div>
          {name === HOST_NAME && (
            <div style={{ borderTop: `1px solid ${THEME.mid}`, paddingTop: SPACE.sm, display: "flex", flexDirection: "column", gap: SPACE.xs }}>
              <p style={STYLE.body}>Host only: wipe every turn and result and start the survey over.</p>
              <button data-testid="restart" onClick={() => { setSwitching(false); setRestarting(true) }}
                style={{ background: THEME.deep, color: "#fff", fontSize: 15, fontWeight: FONT_WEIGHT.heavy, padding: 14 }}>Start over</button>
            </div>
          )}
        </Modal>
      )}
      {restarting && (
        <ConfirmModal
          title="Start over for everyone?"
          body="Every turn, vote and result so far is erased for good, and everyone goes back to waiting for you to pick. Anyone with the game open stays joined."
          confirmLabel="Erase and start over"
          cancelLabel="Keep everything"
          onConfirm={async () => { await conn.act("restart"); setRestarting(false) }}
          onCancel={() => setRestarting(false)} />
      )}
    </>
  )
}
