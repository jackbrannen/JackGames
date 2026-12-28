// One room URL shows its lobby, the game and the end screen; there's no
// separate /play page, so a link can never point at the wrong one. This
// owns the socket and renders the shared chrome around the game's screens.
import { useEffect, useMemo, useReducer, useState } from "react"
import { RoomConnection } from "./connection.js"
import { RoomContext } from "./RoomContext.js"
import { useWakeLock } from "./useWakeLock.js"
import { useTurnAlert } from "./useTurnAlert.js"
import { SCREENS } from "../gameScreens.js"
import { navigate } from "../lib/nav.js"
import { loadSeat, saveSeat } from "../lib/profile.js"
import { FOOTER_H } from "../components/styles.js"
import Lobby from "../components/Lobby.jsx"
import EndScreen from "../components/EndScreen.jsx"
import Menu from "../components/Menu.jsx"
import Notifications from "../components/Notifications.jsx"
import RoomBars, { topBar, BAR_H } from "../components/RoomBars.jsx"
import VoteModal from "../components/VoteModal.jsx"
import ProposalModal from "../components/ProposalModal.jsx"
import PauseModal from "../components/PauseModal.jsx"
import Picker from "../components/Picker.jsx"
import LoadingScreen from "../components/LoadingScreen.jsx"

const RECONNECTING_AFTER_MS = 1500

export default function RoomShell({ def, code }) {
  const conn = useMemo(() => new RoomConnection(code), [code])
  const [, rerender] = useReducer(x => x + 1, 0)
  const [showDown, setShowDown] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [closedVote, setClosedVote] = useState(null)   // the room vote closed on this phone
  const [footerH, setFooterH] = useState(FOOTER_H)
  const view = conn.view
  const status = conn.status
  const screens = SCREENS[def.id]
  const next = view?.next

  useEffect(() => {
    const off = conn.onChange(rerender)
    conn.start()
    window.__jgRoom = conn
    return () => { off(); conn.stop() }
  }, [conn])

  // The screen stays on for as long as the room is open.
  useWakeLock(!!view)
  // A ping and a flash when it becomes your turn, and when your clock runs out.
  useTurnAlert(view, () => conn.serverNow(), !!def?.quiet)

  // "Reconnecting…" only once the socket has been down for 1.5 s.
  useEffect(() => {
    if (status === "open" || status === "notfound") { setShowDown(false); return }
    const t = setTimeout(() => setShowDown(true), Math.max(0, RECONNECTING_AFTER_MS - (Date.now() - conn.downSince)))
    return () => clearTimeout(t)
  }, [status, conn])

  // Play Again / Play something else: everyone follows the room to the new
  // code, carrying their seat over.
  useEffect(() => {
    if (!next) return
    const seat = loadSeat(code)
    if (seat && next.carriedIds.includes(seat.playerId) && !loadSeat(next.code)) saveSeat(next.code, seat)
    navigate(`/${next.gameId}/${next.code}`, { replace: true })
  }, [next?.code])

  useEffect(() => {
    if (view && view.gameId !== def.id) navigate(`/${view.gameId}/${code}`, { replace: true })
  }, [view?.gameId])

  useEffect(() => { setMenuOpen(false) }, [view?.phase])

  const theme = def.theme
  if (status === "notfound") {
    return (
      <div style={{ minHeight: "100dvh", background: theme.bg, color: theme.ink, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24, textAlign: "center" }}>
        <p data-testid="not-found" style={{ fontSize: 20, fontWeight: 700 }}>Room not found.</p>
        <button onClick={() => navigate(`/${def.id}`)} style={{ background: theme.btn, color: theme.btnText, fontSize: 16, fontWeight: 900, padding: "14px 24px" }}>
          Back to {def.name}
        </button>
      </div>
    )
  }

  const players = view?.players ?? []
  const ctx = {
    conn, view, def, theme, screens, showDown,
    connected: status === "open",
    me: players.find(p => p.id === view?.me && !p.left) ?? null,
    players,
    act: (action, args) => conn.act(action, args),
    toast: text => conn.localNotify(text),
    nameOf: id => players.find(p => p.id === id)?.name ?? "?",
    serverNow: () => conn.serverNow(),
    barH: topBar(view, showDown, closedVote) ? BAR_H : 0,
    closedVote, setClosedVote,
    menuOpen, setMenuOpen, footerH, setFooterH,
  }

  if (!view) {
    return (
      <RoomContext.Provider value={ctx}>
        <LoadingScreen theme={theme} />
        <RoomBars />
      </RoomContext.Provider>
    )
  }

  let body
  if (view.phase === "lobby") body = <Lobby />
  else if (view.phase === "ended") body = screens.End ? <screens.End /> : <EndScreen />
  else {
    const Phase = screens.phases[view.game.phase]
    body = <Phase key={`${view.game.phase}:${screens.screenKey?.(view) ?? ""}`} />
  }

  return (
    <RoomContext.Provider value={ctx}>
      {body}
      <Menu />
      <PauseModal />
      <VoteModal />
      <ProposalModal />
      {view.picking && <Picker midGame />}
      <RoomBars />
      <Notifications />
    </RoomContext.Provider>
  )
}
