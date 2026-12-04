"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabase"
import Footer, { FOOTER_H } from "../../../components/Footer"
import WaitingList from "../../../components/WaitingList"
import Results from "../../../components/Results"
import TextEntry from "../../../components/TextEntry"
import RandomIdeas from "../../../components/RandomIdeas"
import FooterButton from "../../../components/FooterButton"
import StatusBar from "../../../components/StatusBar"
import { STYLE, FONT_SIZE, FONT_WEIGHT, OPACITY, SPACE, GAP, CARD as CARD_LAYOUT } from "../../../components/styles"
import Menu from "../../../components/Menu"
import Notifications from "../../../components/Notifications"
import EndGame from "../../../components/EndGame"
import IdleGateModal from "../../../components/IdleGateModal"
import PauseModal from "../../../components/PauseModal"
import { useIdleGate } from "../../../lib/useIdleGate"

const BG = "#C0B298"
const TAN = "#C4924A"
const RED_COLOR = "#CC2222"
const BLUE_COLOR = "#1E50B5"
const CARD_CREAM = "#F2EAD8"
const TEXT = "#1A1008"

// Full revealed colors
const RED_FULL   = "#CC2222"
const BLUE_FULL  = "#1E50B5"
const BLACK_FULL = "#111111"
const TAN_FULL   = "#C4924A"

// Darker versions for spy's revealed card background
const RED_SPY_DARK  = "#7A1010"
const BLUE_SPY_DARK = "#0E2560"
const TAN_SPY_DARK  = "#9A6E38"

function titleCase(word) {
  return word.split(" ").map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(" ")
}

function spyXColor(color) {
  if (color === "red")   return "#AA2020"
  if (color === "blue")  return "#1A3A88"
  if (color === "black") return "#383838"
  return "#C08848"
}

function cardBg(card, isCluegiver) {
  if (isCluegiver && card.revealed) {
    if (card.color === "red")   return RED_SPY_DARK
    if (card.color === "blue")  return BLUE_SPY_DARK
    if (card.color === "black") return "#0A0A0A"
    return TAN_SPY_DARK
  }
  if (isCluegiver || card.revealed) {
    if (card.color === "red")   return RED_FULL
    if (card.color === "blue")  return BLUE_FULL
    if (card.color === "black") return BLACK_FULL
    return TAN_FULL
  }
  return CARD_CREAM
}

function cardText(card, isCluegiver) {
  if (isCluegiver || card.revealed) {
    if (card.color === "black") return "rgba(255,255,255,0.85)"
    if (card.color === "tan") return TEXT
    return "white"
  }
  return TEXT
}

function teamColor(team) {
  return team === "red" ? RED_COLOR : BLUE_COLOR
}

function teamLabel(team) {
  return team === "red" ? "Red" : "Blue"
}


const POKE_COLORS = { dark: "#1A1008", mid: "#2E1E0F", wl: "#4A3015", yellow: "#FBDF54", notifBg: "#100C05" }
const BOTTOM_PAD = `calc(${FOOTER_H + 8}px + env(safe-area-inset-bottom))`

export default function Play({ params }) {
  const router = useRouter()
  const code = useMemo(() => params.code.toUpperCase(), [params.code])

  const [game, setGame] = useState(null)
  const [players, setPlayers] = useState([])
  const [cards, setCards] = useState([])
  const [myPlayerId, setMyPlayerId] = useState(null)
  const isIdle = useIdleGate()
  const [clueWord, setClueWord] = useState("")
  const [clueNum, setClueNum] = useState(null)
  const [submittingClue, setSubmittingClue] = useState(false)
  const [submittingGuess, setSubmittingGuess] = useState(false)
  const [revealFeedback, setRevealFeedback] = useState(null)
  const [showClueRules, setShowClueRules] = useState(false)
  const [showColors, setShowColors] = useState(true)
  const [instructions, setInstructions] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const [resuming, setResuming] = useState(false)
  const [draftTimerSeconds, setDraftTimerSeconds] = useState(0)
  const [savingTimer, setSavingTimer] = useState(false)
  const loadEpochRef = useRef(0)
  const syncChRef = useRef(null)
  const syncKeyRef = useRef(null)

  // Reset loading states when turn changes
  useEffect(() => {
    setSubmittingClue(false)
    setSubmittingGuess(false)
  }, [game?.turn_team, game?.turn_phase])

  // Optional clue timer (off by default, timer_seconds = 0). Ticks locally
  // for the bar; the actual auto-advance is server-enforced (any client can
  // trigger it, the RPC itself re-checks the deadline) so it's not reliant
  // on any one specific client staying connected. Stops ticking entirely
  // while paused — that's what actually freezes the bar animation, not just
  // the deadline check below (see codenames_pause_game/_resume_game, which
  // shift clue_started_at forward on resume to absorb the paused duration,
  // so the bar and the auto-advance both resume exactly where they left off).
  // Stops entirely once idle-gated — same as the main realtime connection —
  // so an AFK tab with a round timer still running can't keep silently
  // driving auto-advance in the background while the "Still there?" modal
  // is blocking the screen.
  useEffect(() => {
    if (!game?.timer_seconds || game.turn_phase !== "clue" || game.paused || isIdle) return
    setNow(Date.now()) // correct immediately on resume instead of waiting for the first tick
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [game?.timer_seconds, game?.turn_phase, game?.clue_started_at, game?.paused, isIdle])

  useEffect(() => {
    if (!game?.timer_seconds || game.turn_phase !== "clue" || !game.clue_started_at || game.paused || isIdle) return
    const deadline = new Date(game.clue_started_at).getTime() + game.timer_seconds * 1000
    if (now < deadline) return
    supabase.rpc("codenames_force_end_clue_phase", { p_code: code }).then(() => loadState())
  }, [now, game?.timer_seconds, game?.turn_phase, game?.clue_started_at, game?.paused, code, isIdle])

  // Keep the settings-panel dropdown in sync with the actually-active timer
  // length (not any staged next_timer_seconds — that only takes effect once
  // the next turn actually starts, per codenames_stage_timer_seconds).
  useEffect(() => {
    if (game?.timer_seconds != null) setDraftTimerSeconds(game.timer_seconds)
  }, [game?.timer_seconds])

  async function saveTimerSettings() {
    setSavingTimer(true)
    await supabase.rpc("codenames_stage_timer_seconds", { p_code: code, p_timer_seconds: draftTimerSeconds })
    setSavingTimer(false)
  }

  async function rpc(fn, args = {}) {
    const { error } = await supabase.rpc(fn, args)
    if (error) throw error
    // Refresh immediately so the acting client's own button resolves right
    // away instead of waiting on its own realtime round-trip or another
    // peer's gossip nudge (both of which can take a few seconds).
    await loadState()
  }

  async function loadState() {
    const epoch = ++loadEpochRef.current

    const [{ data: gameData }, { data: playerData }, { data: cardData }] = await Promise.all([
      supabase.from("codenames_games")
        .select("code,phase,turn_team,turn_phase,current_clue_word,current_clue_number,guesses_used,first_turn_team,winning_team,turn_selected_card_id,timer_seconds,next_timer_seconds,clue_started_at,paused,paused_at,paused_by_name,pause_elapsed_seconds,next_game,next_game_picker_name,replay_code")
        .eq("code", code)
        .single(),
      supabase.from("codenames_players")
        .select("id,name,team,is_cluegiver,ready")
        .eq("game_code", code)
        .order("created_at", { ascending: true }),
      supabase.from("codenames_cards")
        .select("id,word,position,color,revealed,revealed_order,revealed_turn,revealed_team")
        .eq("game_code", code)
        .order("position", { ascending: true }),
    ])

    if (epoch !== loadEpochRef.current) return
    if (gameData?.replay_code) { redirectToReplay(gameData.replay_code); return }
    if (gameData) setGame(gameData)
    if (playerData) setPlayers(playerData)
    if (cardData) setCards(cardData)
    // Gossip: re-broadcast on a state change so a peer that missed the realtime push catches up fast.
    if (gameData) {
      const syncKey = `${gameData.phase}:${gameData.turn_phase ?? ""}:${gameData.turn_team ?? ""}:${gameData.turn_selected_card_id ?? ""}`
      if (syncKeyRef.current !== null && syncKeyRef.current !== syncKey) syncChRef.current?.send({ type: "broadcast", event: "sync" })
      syncKeyRef.current = syncKey
    }
  }

  // codenames_games/players/cards changes: apply the row directly from the
  // realtime payload instead of a full loadState() refetch. Each change
  // independently reaches every subscribed client already, so there's no
  // need to also nudge — nudge() exists for cases where a client's own
  // realtime might be lagging, which doesn't apply to the client that just
  // received this exact event.
  const gamesSyncKeyRef = useRef(null)
  function applyGameRow(newRow) {
    if (!newRow) return
    if (newRow.replay_code) { redirectToReplay(newRow.replay_code); return }
    setGame(newRow)
    const key = `${newRow.phase}:${newRow.turn_phase ?? ""}:${newRow.turn_team ?? ""}:${newRow.turn_selected_card_id ?? ""}`
    if (gamesSyncKeyRef.current !== null && gamesSyncKeyRef.current !== key) syncChRef.current?.send({ type: "broadcast", event: "sync" })
    gamesSyncKeyRef.current = key
  }
  function applyRowChange(setList) {
    return (payload) => {
      const { eventType, new: newRow, old: oldRow } = payload
      if (eventType === "DELETE") {
        setList(prev => prev.filter(r => r.id !== oldRow?.id))
        return
      }
      if (!newRow) return
      setList(prev => {
        const idx = prev.findIndex(r => r.id === newRow.id)
        return idx === -1 ? [...prev, newRow] : prev.map(r => r.id === newRow.id ? newRow : r)
      })
    }
  }

  useEffect(() => {
    const existing = localStorage.getItem(`codenames:${code}:playerId`)
    if (existing) setMyPlayerId(existing)
  }, [code])

  // create_codenames_replay now copies every player's name/team into the fresh lobby —
  // before following everyone there, look up which row is ours in the new game (matched by
  // name, already unique per game) and pre-seed localStorage with it, so this player lands
  // back on their team instead of needing to rejoin from scratch. Looks up its own name
  // fresh by id rather than trusting `players` state, since this can fire before that's
  // populated (e.g. a fresh page load straight into a finished+replayed game).
  async function redirectToReplay(newCode) {
    if (myPlayerId) {
      const { data: mine } = await supabase.from("codenames_players").select("name").eq("id", myPlayerId).single()
      if (mine?.name) {
        const { data } = await supabase.from("codenames_players").select("id").eq("game_code", newCode).ilike("name", mine.name).limit(1)
        if (data?.[0]) localStorage.setItem(`codenames:${newCode}:playerId`, data[0].id)
      }
    }
    router.replace(`/${newCode}`)
  }

  useEffect(() => {
    if (isIdle) return
    supabase.from("game_instructions").select("body").eq("game_key", "codenames").single()
      .then(({ data }) => { if (data?.body) setInstructions(data.body) })
    loadState()
    // Short poll as a fallback in case a realtime event is missed.
    const poll = setInterval(loadState, 60000)
    function handleVisibility() { if (!document.hidden) loadState() }
    document.addEventListener("visibilitychange", handleVisibility)
    // Realtime so clues, card reveals, and turn changes reach every player
    // immediately instead of only on the next poll.
    let cancelled = false
    let channel = null
    let reconnectTimer = null
    let reconnectAttempt = 0
    // Only reset reconnectAttempt after the connection has stayed up for a
    // while — resetting on every bare SUBSCRIBED lets a flapping connection
    // (briefly connects, drops, repeat) reconnect+loadState() unthrottled,
    // since each brief success zeroes the backoff right before the next
    // drop. See BUGS.md (found in Copycats, 2026-08-24).
    let stableTimer = null

    function connect() {
      channel = supabase.channel(`codenames-play-${code}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "codenames_games", filter: `code=eq.${code}` }, payload => {
          if (payload.eventType === "DELETE") { loadState(); return }
          applyGameRow(payload.new)
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "codenames_players", filter: `game_code=eq.${code}` }, applyRowChange(setPlayers))
        .on("postgres_changes", { event: "*", schema: "public", table: "codenames_cards", filter: `game_code=eq.${code}` }, applyRowChange(setCards))
        .on("broadcast", { event: "sync" }, loadState)
        .subscribe(status => {
          if (cancelled) return
          if (status === "SUBSCRIBED") {
            clearTimeout(stableTimer)
            stableTimer = setTimeout(() => { reconnectAttempt = 0 }, 10000)
            // Catch up immediately on (re)connect in case events were missed while disconnected.
            loadState()
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            // A dropped websocket otherwise leaves this client stuck until the 60s poll fires.
            // Recreate the channel instead of waiting on it, backing off if it keeps failing
            // so a persistent outage doesn't turn into a reconnect storm across many clients.
            clearTimeout(stableTimer)
            if (reconnectTimer) return
            const delay = Math.min(2000 * 2 ** reconnectAttempt, 30000)
            reconnectAttempt++
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null
              if (cancelled) return
              supabase.removeChannel(channel)
              connect()
            }, delay)
          }
        })
      syncChRef.current = channel
    }
    connect()

    return () => {
      cancelled = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      clearTimeout(stableTimer)
      clearInterval(poll)
      document.removeEventListener("visibilitychange", handleVisibility)
      supabase.removeChannel(channel)
    }
  }, [code, isIdle])

  useEffect(() => {
    if (game?.phase === "lobby") router.replace(`/${code}`)
  }, [game?.phase])


  const me = players.find(p => p.id === myPlayerId)

  const [menuOpen, setMenuOpen] = useState(false)

  const turnCluegiver = players.find(p => p.team === game?.turn_team && p.is_cluegiver)

  // Counts of un-revealed cards per team
  const redLeft  = cards.filter(c => c.color === "red"  && !c.revealed).length
  const blueLeft = cards.filter(c => c.color === "blue" && !c.revealed).length

  async function selectCard(cardId) {
    if (!isMyTurn || isCluegiver || game?.turn_phase !== "guess" || allGuessesUsed) return
    await supabase
      .from("codenames_games")
      .update({ turn_selected_card_id: cardId })
      .eq("code", code)
    setGame(g => g ? { ...g, turn_selected_card_id: cardId } : g)
  }

  async function submitClue() {
    const word = clueWord.trim()
    if (!word || !clueNum || submittingClue) return
    setSubmittingClue(true)
    await supabase.rpc("submit_codenames_clue", {
      p_code: code,
      p_player_id: myPlayerId,
      p_word: word.toUpperCase(),
      p_number: clueNum,
    })
    setClueWord("")
    setClueNum(null)
    setSubmittingClue(false)
    await loadState()
  }

  async function submitGuess() {
    if (!game?.turn_selected_card_id || submittingGuess) return
    const revealingCard = cards.find(c => c.id === game.turn_selected_card_id)
    setSubmittingGuess(true)
    await supabase.rpc("submit_codenames_guess", {
      p_code: code,
      p_player_id: myPlayerId,
    })
    setSubmittingGuess(false)
    await loadState()
    if (revealingCard) {
      const correct = revealingCard.color === game.turn_team
      const black = revealingCard.color === "black"
      setRevealFeedback(black ? "black" : correct ? "correct" : "incorrect")
      setTimeout(() => setRevealFeedback(null), 3000)
    }
  }

  async function endTurn() {
    await supabase.rpc("end_codenames_turn", {
      p_code: code,
      p_player_id: myPlayerId,
    })
    await loadState()
  }

  async function playAgain() {
    if (game.replay_code) { redirectToReplay(game.replay_code); return }
    const { data, error } = await supabase.rpc("create_codenames_replay", { p_code: code })
    if (error) { alert(error.message); return }
    syncChRef.current?.send({ type: "broadcast", event: "sync" })
    redirectToReplay(data)
  }


  if (isIdle) {
    return <IdleGateModal colors={POKE_COLORS} />
  }
  if (!game) {
    return (
      <>
      <div style={{ minHeight: "100dvh", background: BG, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 18, fontWeight: 700 }}>Loading…</p>
      </div>
        {me && (
          <>
            <Notifications supabase={supabase} colors={POKE_COLORS} roomCode={code} currentPlayer={me.name} />
            <Menu
              supabase={supabase}
              colors={POKE_COLORS}
              isOpen={menuOpen}
              onClose={() => setMenuOpen(false)}
              roomCode={code}
              currentPlayer={me.name}
              playerDetails={players.map(p => ({ name: p.name, firstName: p.first_name, lastName: p.last_name, teamColor: p.team === "red" ? RED_COLOR : p.team === "blue" ? BLUE_COLOR : undefined, teamLabel: p.team === "red" ? "Red" : p.team === "blue" ? "Blue" : undefined }))}
              gamePhase={game?.phase}
              rules={instructions ? [["How to Play", instructions]] : null}
              onResetToLobby={async () => { await rpc("reset_codenames_game", { p_code: code }) }}
            />
            <Footer colors={POKE_COLORS} isOpen={menuOpen} onToggle={() => setMenuOpen(o => !o)} />
          </>
        )}
      </>
    )
  }

  const isCluegiver = !!me?.is_cluegiver
  const myTeam = me?.team
  const isMyTurn = !!myTeam && game?.turn_team === myTeam
  const allGuessesUsed = game?.turn_phase === "guess" &&
    game?.current_clue_number != null &&
    (game?.guesses_used ?? 0) >= game.current_clue_number + 1
  const turnColor = teamColor(game.turn_team)
  const winnerColor = game.winning_team === "red" ? RED_COLOR : BLUE_COLOR

  const pokeSystemNode = me ? (
    <>
      <Notifications supabase={supabase} colors={POKE_COLORS} roomCode={code} currentPlayer={me.name} />
      <Menu
        supabase={supabase}
        colors={POKE_COLORS}
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        roomCode={code}
        currentPlayer={me.name}
        playerDetails={players.map(p => ({ name: p.name, firstName: p.first_name, lastName: p.last_name, teamColor: p.team === "red" ? RED_COLOR : p.team === "blue" ? BLUE_COLOR : undefined, teamLabel: p.team === "red" ? "Red" : p.team === "blue" ? "Blue" : undefined }))}
        gamePhase={game?.phase}
        rules={instructions ? [["How to Play", instructions]] : null}
        onPause={async () => { await supabase.rpc("codenames_pause_game", { p_code: code, p_player_id: myPlayerId }) }}
        onResetToLobby={async () => { await rpc("reset_codenames_game", { p_code: code }) }}
        settingsContent={<>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 0" }}>
            <span style={{ fontSize: 16, fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>Clue timer</span>
            <select
              value={String(draftTimerSeconds)}
              onChange={e => setDraftTimerSeconds(Number(e.target.value))}
              style={{ background: POKE_COLORS.wl, color: "white", fontSize: 16, padding: "8px 12px" }}
            >
              <option value="0">Off</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(m => (
                <option key={m} value={String(m * 60)}>{m} min</option>
              ))}
            </select>
          </div>
          {game?.next_timer_seconds != null && game.next_timer_seconds !== game.timer_seconds && (
            <div style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.6)", paddingBottom: 10 }}>
              Starts next turn: {game.next_timer_seconds === 0 ? "Off" : `${game.next_timer_seconds / 60} min`}
            </div>
          )}
          <button onClick={saveTimerSettings} disabled={savingTimer}
            style={{ background: TAN, color: "#000", fontSize: 15, fontWeight: 900, padding: "12px 16px", width: "100%", marginTop: 6 }}>
            Save
          </button>
        </>}
      />
      {game?.paused && (
        <PauseModal
          colors={POKE_COLORS}
          pausedByName={game.paused_by_name}
          resuming={resuming}
          onResume={async () => {
            setResuming(true)
            await supabase.rpc("codenames_resume_game", { p_code: code })
            setResuming(false)
          }}
        />
      )}
      <Footer colors={POKE_COLORS} isOpen={menuOpen} onToggle={() => setMenuOpen(o => !o)}>
        {game?.phase === "play" && game.turn_phase === "clue" && isMyTurn && isCluegiver && (
          <FooterButton
            onClick={submitClue}
            disabled={!clueWord.trim() || !clueNum}
            loading={submittingClue}
            bg={turnColor}
            textColor="white"
          >
            Give Clue
          </FooterButton>
        )}
        {game?.phase === "play" && game.turn_phase === "guess" && isMyTurn && !isCluegiver && (
          <>
            {!allGuessesUsed && (
              <FooterButton
                onClick={submitGuess}
                disabled={!game.turn_selected_card_id}
                loading={submittingGuess}
                bg={turnColor}
                textColor="white"
              >
                Submit Guess
              </FooterButton>
            )}
            <FooterButton
              onClick={endTurn}
              variant="secondary"
            >
              End Turn
            </FooterButton>
          </>
        )}
      </Footer>
    </>
  ) : null

  if (game.phase === "finished") {
    const redPlayers = players.filter(p => p.team === "red")
    const bluePlayers = players.filter(p => p.team === "blue")
    const redWins = game.winning_team === "red"
    const blueWins = game.winning_team === "blue"

    const teamAbove = (
      <div style={{ display: "flex", flexDirection: "column", gap: GAP.card, marginBottom: 32 }}>
        {[
          { label: "Red", color: RED_COLOR, teamPlayers: redPlayers, winner: redWins },
          { label: "Blue", color: BLUE_COLOR, teamPlayers: bluePlayers, winner: blueWins },
        ].map(team => (
          <div key={team.label} style={{ display: "flex" }}>
            <div style={{ padding: "13px 0", minWidth: 48, flexShrink: 0, background: team.color, fontSize: 13, fontWeight: 900, color: "white", display: "flex", alignItems: "center", justifyContent: "center", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              {team.label}
            </div>
            <div style={{ padding: "13px 16px", flex: 1, background: "rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 17, fontWeight: 700 }}>{team.label} Team</div>
                {team.teamPlayers.length > 0 && <div style={{ fontSize: 12, opacity: 0.65, marginTop: 2 }}>{team.teamPlayers.map(p => p.name).join(", ")}</div>}
              </div>
              {team.winner && <span style={{ fontSize: 11, fontWeight: 800, color: team.color, textTransform: "uppercase", letterSpacing: "0.1em" }}>Winner</span>}
            </div>
          </div>
        ))}
      </div>
    )

    const boardReveal = (
      <div style={{ marginTop: 32 }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: "rgba(255,255,255,0.85)", marginBottom: 16 }}>
          The Board
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5 }}>
          {[...cards].sort((a, b) => a.position - b.position).map(card => (
            <div
              key={card.id}
              style={{
                aspectRatio: "1",
                minWidth: 0,
                overflow: "hidden",
                position: "relative",
                background: cardBg(card, true),
                color: cardText(card, true),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 4,
                textAlign: "center",
                fontSize: card.word.length <= 4 ? 15 : card.word.length <= 6 ? 13 : 11,
                fontWeight: 800,
                lineHeight: 1.15,
                overflowWrap: "break-word",
              }}
            >
              <span style={{ position: "relative", zIndex: 1, opacity: card.revealed ? 0.55 : 1 }}>{titleCase(card.word)}</span>
              {card.revealed && (
                <svg
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  <line x1="0" y1="0" x2="100" y2="100" stroke={spyXColor(card.color)} strokeWidth="18" strokeLinecap="square" />
                  <line x1="100" y1="0" x2="0" y2="100" stroke={spyXColor(card.color)} strokeWidth="18" strokeLinecap="square" />
                </svg>
              )}
            </div>
          ))}
        </div>
      </div>
    )

    const turnHistory = (() => {
      const guessed = cards.filter(c => c.revealed_order != null).sort((a, b) => a.revealed_order - b.revealed_order)
      const turnsMap = new Map()
      for (const c of guessed) {
        if (!turnsMap.has(c.revealed_turn)) turnsMap.set(c.revealed_turn, { team: c.revealed_team, cards: [] })
        turnsMap.get(c.revealed_turn).cards.push(c)
      }
      return [...turnsMap.entries()].sort((a, b) => a[0] - b[0]).map(([turnNum, data]) => ({ turnNum, ...data }))
    })()

    const turnHistoryTable = turnHistory.length > 0 && (
      <div style={{ marginTop: 32 }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: "rgba(255,255,255,0.85)", marginBottom: 16 }}>
          Turn History
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {turnHistory.map(turn => (
            <div key={turn.turnNum} style={{ display: "flex" }}>
              <div style={{
                padding: "10px 0", minWidth: 40, flexShrink: 0,
                background: teamColor(turn.team),
                fontSize: 15, fontWeight: 900, color: "white",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                {turn.turnNum}
              </div>
              <div style={{ padding: "10px 12px", flex: 1, background: "rgba(255,255,255,0.08)", display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                {turn.cards.map(c => (
                  <span
                    key={c.id}
                    style={{
                      background: cardBg({ ...c, revealed: false }, true),
                      color: cardText({ ...c, revealed: false }, true),
                      padding: "5px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700,
                    }}
                  >
                    {titleCase(c.word)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    )

    return (
      <>
      <div style={{ minHeight: "100dvh", background: "#1A1008", color: "white", display: "flex", flexDirection: "column" }}>
        <EndGame
          players={[]}
          result={game.winning_team ? `${teamLabel(game.winning_team)} wins!` : undefined}
          onPlayAgain={playAgain}
          bottomPad={BOTTOM_PAD}
          colors={{ yellow: TAN, wl: "#2E1E0F" }}
          aboveScores={teamAbove}
          belowButtons={<>{boardReveal}{turnHistoryTable}</>}
        />
      </div>
      {pokeSystemNode}
      </>
    )
  }

  return (
    <>
    <div style={{ height: "100dvh", background: BG, color: TEXT, display: "flex", flexDirection: "column", overflow: "hidden" }}>

      {/* Team bar */}
      {myTeam && (
        <div style={{
          background: myTeam === "red" ? RED_COLOR : BLUE_COLOR,
          color: "white",
          fontSize: 11,
          fontWeight: 900,
          textTransform: "uppercase",
          letterSpacing: "0.14em",
          textAlign: "center",
          padding: "5px 0",
          flexShrink: 0,
        }}>
          {myTeam === "red" ? "Red Team" : "Blue Team"}
        </div>
      )}

      {/* Optional clue timer — edge-to-edge depleting bar, same pattern as HearingVoices */}
      {!!game.timer_seconds && game.turn_phase === "clue" && game.clue_started_at && (() => {
        // While paused, use paused_at (a fixed point) instead of the live
        // `now` tick as the clock — the ticking effect above already stops
        // updating `now` while paused, but anchoring on paused_at here too
        // means the bar renders at the exact fraction it was at when paused
        // hit, not whatever `now` happened to be mid-way through a 250ms tick.
        const clockMs = game.paused && game.paused_at ? new Date(game.paused_at).getTime() : now
        const elapsedSec = (clockMs - new Date(game.clue_started_at).getTime()) / 1000
        const barFrac = Math.max(0, Math.min(1, 1 - elapsedSec / game.timer_seconds))
        return (
          <div style={{ flexShrink: 0, height: 10, background: barFrac > 0.3 ? "rgba(0, 0, 0, 0.15)" : "rgba(251, 223, 84, 0.15)" }}>
            <div style={{
              height: "100%",
              width: `${barFrac * 100}%`,
              background: barFrac > 0.3 ? "#000000" : "#FBDF54",
              transition: "width 0.2s linear, background 300ms ease",
            }} />
          </div>
        )
      })()}

      {/* Header bar */}
      <div style={{ background: "rgba(0,0,0,0.18)", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: GAP.result, flexShrink: 0 }}>
        {game.phase === "finished" ? (
          <div style={{ fontSize: 22, fontWeight: 900, color: winnerColor, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            {teamLabel(game.winning_team)} Wins!
          </div>
        ) : (
          <>
            <div style={{ background: turnColor, color: "white", fontSize: 13, fontWeight: 900, padding: "4px 10px", textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>
              {teamLabel(game.turn_team)}'s Turn
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: GAP.selection, flexShrink: 0 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: TEXT, opacity: 0.55, whiteSpace: "nowrap" }}>Needed to win:</span>
              <span style={{ background: RED_COLOR, color: "white", fontSize: 12, fontWeight: 800, padding: "3px 7px" }}>Red {redLeft}</span>
              <span style={{ background: BLUE_COLOR, color: "white", fontSize: 12, fontWeight: 800, padding: "3px 7px" }}>Blue {blueLeft}</span>
            </div>
          </>
        )}
      </div>

      {/* Active clue display (during guess phase) */}
      {game.phase === "play" && game.turn_phase === "guess" && (
        <div style={{ padding: "14px 16px", background: "rgba(0,0,0,0.12)", textAlign: "center", borderBottom: "1px solid rgba(0,0,0,0.1)", flexShrink: 0 }}>
          <span style={{ fontSize: 28, fontWeight: 900, letterSpacing: "0.05em", color: turnColor }}>
            {game.current_clue_word}
          </span>
          <span style={{ fontSize: 22, fontWeight: 900, color: "rgba(0,0,0,0.4)", marginLeft: 10 }}>
            {game.current_clue_number}
          </span>
          <div style={{ fontSize: 12, fontWeight: 700, color: "rgba(0,0,0,0.4)", marginTop: 4 }}>
            {allGuessesUsed
              ? "All guesses used"
              : `Guesses used: ${game.guesses_used} / ${game.current_clue_number + 1}`}
          </div>
        </div>
      )}

      {/* Game board */}
      <div style={{ padding: "10px", flex: 1, width: "100%", boxSizing: "border-box", overflowY: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5, width: "100%" }}>
          {cards.map(card => {
            const isSelected = card.id === game.turn_selected_card_id
            const canTap = !card.revealed &&
              game.phase === "play" &&
              game.turn_phase === "guess" &&
              isMyTurn &&
              !isCluegiver &&
              !allGuessesUsed
            const bg = cardBg(card, isCluegiver && showColors)
            const textColor = cardText(card, isCluegiver && showColors)
            const wordLen = card.word.length
            const fontSize = wordLen <= 4 ? 20 : wordLen <= 6 ? 17 : wordLen <= 8 ? 14 : 12
            const display = titleCase(card.word)
            const selectionColor = isCluegiver ? "rgba(255,255,255,0.65)" : TEXT
            const outline = isSelected ? `3px dashed ${selectionColor}` : "none"

            return (
              <div
                key={card.id}
                onClick={() => canTap && selectCard(card.id)}
                style={{
                  aspectRatio: "1",
                  minWidth: 0,
                  overflow: "hidden",
                  position: "relative",
                  background: bg,
                  color: textColor,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 4,
                  textAlign: "center",
                  fontSize,
                  fontWeight: 800,
                  lineHeight: 1.15,
                  overflowWrap: "break-word",
                  hyphens: "auto",
                  WebkitHyphens: "auto",
                  cursor: canTap ? "pointer" : "default",
                  outline,
                  outlineOffset: "-3px",
                  userSelect: "none",
                  WebkitUserSelect: "none",
                }}
              >
                <span style={{ position: "relative", zIndex: 1, opacity: card.revealed ? 0.55 : 1 }}>{display}</span>
                {isCluegiver && showColors && card.revealed && (
                  <svg
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    <line x1="0" y1="0" x2="100" y2="100" stroke={spyXColor(card.color)} strokeWidth="26" strokeLinecap="square" />
                    <line x1="100" y1="0" x2="0" y2="100" stroke={spyXColor(card.color)} strokeWidth="26" strokeLinecap="square" />
                  </svg>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Color toggle for cluegiver */}
      {isCluegiver && (
        <div style={{ padding: "4px 16px 0", textAlign: "right" }}>
          <button
            onClick={() => setShowColors(v => !v)}
            style={{
              background: "transparent",
              color: showColors ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0.25)",
              fontSize: 12,
              fontWeight: 700,
              padding: "4px 0",
              textDecoration: "underline",
              textUnderlineOffset: 3,
            }}
          >
            {showColors ? "Hide colors" : "Show colors"}
          </button>
        </div>
      )}

      {/* Action area */}
      <div style={{ padding: "0 16px", paddingBottom: BOTTOM_PAD, flexShrink: 0 }}>

        {/* Reveal feedback */}
        {revealFeedback && (
          <div style={{
            marginBottom: 8, padding: "10px 14px", textAlign: "center",
            background: revealFeedback === "correct" ? "#1A6B1A" : "#7A1A1A",
            color: "white",
          }}>
            <div style={{ fontSize: 18, fontWeight: 900 }}>
              {revealFeedback === "correct" ? "Correct!" : revealFeedback === "black" ? "Black card!" : "Incorrect!"}
            </div>
            {revealFeedback === "incorrect" && (
              <div style={{ fontSize: 13, opacity: 0.8, marginTop: 2 }}>Play passes to the other team.</div>
            )}
          </div>
        )}

        {/* ---- GAME OVER ---- */}

        {/* ---- CLUE PHASE ---- */}
        {game.phase === "play" && game.turn_phase === "clue" && (
          <>
            {isMyTurn && isCluegiver ? (
              <div>
                <div style={{ position: "relative", marginBottom: 10 }}>
                  <input
                    value={clueWord}
                    onChange={e => setClueWord(e.target.value.replace(/[^a-zA-Z\s]/g, ""))}
                    onKeyDown={e => e.key === "Enter" && clueNum && submitClue()}
                    placeholder="Your clue"
                    maxLength={30}
                    style={{
                      background: "rgba(0,0,0,0.12)",
                      color: TEXT,
                      fontSize: 22,
                      fontWeight: 800,
                      padding: "14px 52px 14px 16px",
                      width: "100%",
                      display: "block",
                      boxSizing: "border-box",
                    }}
                  />
                  <button
                    onClick={() => setShowClueRules(true)}
                    style={{
                      position: "absolute", right: 0, top: 0, bottom: 0, width: 48,
                      background: "rgba(0,0,0,0.08)", color: "rgba(0,0,0,0.45)",
                      fontSize: 18, fontWeight: 900,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    ?
                  </button>
                </div>
                <div style={{ display: "flex", gap: GAP.selection, marginBottom: 10, justifyContent: "space-between" }}>
                  {[1,2,3,4,5,6,7,8,9].map(n => (
                    <button
                      key={n}
                      onClick={() => setClueNum(n)}
                      style={{
                        flex: 1,
                        aspectRatio: "1",
                        background: clueNum === n ? turnColor : "rgba(0,0,0,0.12)",
                        color: clueNum === n ? "white" : TEXT,
                        fontSize: 16,
                        fontWeight: 900,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        padding: 0,
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "20px 0" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "rgba(0,0,0,0.4)", letterSpacing: "0.06em" }}>
                  Waiting for{" "}
                  <span style={{ color: turnColor, fontWeight: 900 }}>
                    {turnCluegiver?.name ?? teamLabel(game.turn_team)}
                  </span>
                  {"'s clue…"}
                </div>
              </div>
            )}
          </>
        )}

        {/* ---- GUESS PHASE ---- */}
        {game.phase === "play" && game.turn_phase === "guess" && (!isMyTurn || isCluegiver) && (
          <div style={{ textAlign: "center", padding: "16px 0" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "rgba(0,0,0,0.4)", letterSpacing: "0.06em" }}>
              {isMyTurn && isCluegiver
                ? <><span style={{ color: turnColor, fontWeight: 900 }}>Your team</span> is guessing…</>
                : <>Waiting for <span style={{ color: turnColor, fontWeight: 900 }}>{teamLabel(game.turn_team)}</span> to guess…</>
              }
            </div>
          </div>
        )}

      </div>

      {/* Clue Rules Popup */}
      {showClueRules && (
        <div
          onClick={() => setShowClueRules(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 100, display: "flex", alignItems: "flex-end" }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ background: BG, width: "100%", maxHeight: "80vh", borderRadius: "12px 12px 0 0", display: "flex", flexDirection: "column" }}
          >
            <div style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(0,0,0,0.1)", flexShrink: 0 }}>
              <span style={{ fontSize: 17, fontWeight: 900, color: TEXT }}>What clues are allowed?</span>
              <button onClick={() => setShowClueRules(false)} style={{ background: "none", color: TEXT, fontSize: 22, fontWeight: 700, padding: "4px 8px", lineHeight: 1 }}>✕</button>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "20px" }}>
              <div style={{ display: "flex", gap: GAP.result, marginBottom: 16 }}>
                <span style={{ fontSize: 20, color: "#1A6B1A", flexShrink: 0, marginTop: 1 }}>✓</span>
                <div style={{ fontSize: 15, fontWeight: 700, color: TEXT, lineHeight: 1.5 }}>Any one-word clue is allowed.</div>
              </div>
              <div style={{ display: "flex", gap: GAP.result, marginBottom: 20 }}>
                <span style={{ fontSize: 20, color: "#1A6B1A", flexShrink: 0, marginTop: 1 }}>✓</span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: TEXT, lineHeight: 1.5, marginBottom: 6 }}>Compound words are okay:</div>
                  <ul style={{ paddingLeft: 18, fontSize: 14, lineHeight: 1.7, color: TEXT, opacity: 0.7 }}>
                    <li style={{ marginBottom: 2 }}>Words that are always hyphenated ("mother-in-law")</li>
                    <li style={{ marginBottom: 2 }}>Anything commonly treated as one word ("ice cream")</li>
                    <li>Names ("Ariana Grande")</li>
                  </ul>
                </div>
              </div>
              <div style={{ display: "flex", gap: GAP.result, marginBottom: 16 }}>
                <span style={{ fontSize: 20, color: RED_COLOR, flexShrink: 0, marginTop: 1 }}>✗</span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: TEXT, lineHeight: 1.5, marginBottom: 6 }}>You can't use phrases, sayings, or random combos:</div>
                  <ul style={{ paddingLeft: 18, fontSize: 14, lineHeight: 1.7, color: TEXT, opacity: 0.7 }}>
                    <li style={{ marginBottom: 2 }}><s>"lake swimming"</s></li>
                    <li style={{ marginBottom: 2 }}><s>"chocolate ice cream"</s></li>
                    <li><s>"under the weather"</s></li>
                  </ul>
                </div>
              </div>
              <div style={{ display: "flex", gap: GAP.result, marginBottom: 16 }}>
                <span style={{ fontSize: 20, color: RED_COLOR, flexShrink: 0, marginTop: 1 }}>✗</span>
                <div style={{ fontSize: 15, fontWeight: 700, color: TEXT, lineHeight: 1.5 }}>You can't use any words from the board.</div>
              </div>
              <div style={{ display: "flex", gap: GAP.result, marginBottom: 16 }}>
                <span style={{ fontSize: 20, color: RED_COLOR, flexShrink: 0, marginTop: 1 }}>✗</span>
                <div style={{ fontSize: 15, fontWeight: 700, color: TEXT, lineHeight: 1.5 }}>Clues must relate to the meaning of the words on the board, not their position, spelling, etc.</div>
              </div>
              <div style={{ display: "flex", gap: GAP.result }}>
                <span style={{ fontSize: 20, color: RED_COLOR, flexShrink: 0, marginTop: 1 }}>✗</span>
                <div style={{ fontSize: 15, fontWeight: 700, color: TEXT, lineHeight: 1.5 }}>You can't add additional commentary, like "Only Sarah will get this" or "this one is a stretch."</div>
              </div>
            </div>
            <div style={{ padding: "12px 20px 28px", flexShrink: 0 }}>
              <button
                onClick={() => setShowClueRules(false)}
                style={{ background: TEXT, color: "white", fontSize: 17, fontWeight: 900, padding: "16px", width: "100%", display: "block" }}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
      {pokeSystemNode}
    </>
  )
}
