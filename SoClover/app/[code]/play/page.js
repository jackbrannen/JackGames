"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabase"
import Footer, { FOOTER_H } from "../../../components/Footer"
import { STYLE, FONT_SIZE, FONT_WEIGHT, OPACITY, SPACE, GAP, CARD as CARD_LAYOUT } from "../../../components/styles"
import FooterButton from "../../../components/FooterButton"
import WaitingList from "../../../components/WaitingList"
import Results from "../../../components/Results"
import TextEntry from "../../../components/TextEntry"
import RandomIdeas from "../../../components/RandomIdeas"
import StatusBar from "../../../components/StatusBar"
import Menu from "../../../components/Menu"
import Notifications from "../../../components/Notifications"
import CARDS from "../../../lib/cards_data.json"
import { useSubmitNudge } from "../../../lib/useSubmitNudge"
import { SLOT_NAMES, LEAF_NAMES, rotateCW } from "../../../lib/clover.js"
import IdleGateModal from "../../../components/IdleGateModal"
import PauseModal from "../../../components/PauseModal"
import { useIdleGate } from "../../../lib/useIdleGate"

const cap = s => s.charAt(0).toUpperCase() + s.slice(1)

const BG          = "#6B8C2A"
const COOL_DARK   = "#4C7523"
const MID_DARK    = "#5A8026"
const WARM_LIGHT  = "#90A331"
const ACCENT      = "#FBDF54"
const WHITE       = "white"
const MUTED       = "rgba(255,255,255,0.65)"
const ROTATE_GREEN = "#22c55e"

// ─── Card face ───────────────────────────────────────────────────────────────
// boardRotation (0–3): CSS counter-rotation applied to each word so text stays
// readable when the board container has been CSS-rotated by boardRotation*90°.
//
// Font size formula: unified for all 4 edges so equal-length words are equal
// size regardless of orientation. Vertical writing-mode constrains height to
// word.length * fontSize * 1.15, so we derive fontSize from that constraint and
// apply it to all four sides — horizontal words simply have room to spare.
// Cap at 12% of card size so short words aren't oversized.
// Factor 1.05 is a gentle slope — long words stay readable without overflowing.
// Minimum raised to 11px so 8-12 char words don't drop to near-illegible sizes.
function wordFontSize(word, size) {
  const maxFs = Math.floor(size * 0.12)
  return Math.max(11, Math.min(maxFs, Math.floor((size - 32) / (word.length * 1.05))))
}

function CardFace({ words, rotation = 0, boardRotation = 0, activeEdges = [], size = 100, dim = false }) {
  const wrapRef = useRef(null)
  const prevRot   = useRef(rotation)
  const prevWords = useRef(words)

  useEffect(() => {
    if (!wrapRef.current) return
    const wordsChanged = prevWords.current !== words
    const rotChanged   = prevRot.current !== rotation
    prevWords.current = words
    prevRot.current   = rotation
    // Only animate when the SAME card was explicitly rotated by the user.
    // If the words reference changed, a different card slotted in (board
    // rotation reshuffled the grid) — snap silently instead of animating.
    if (!rotChanged || wordsChanged) return
    const el = wrapRef.current
    el.style.transition = "none"
    el.style.transform = "rotate(-90deg)"   // start 90° back (CW direction)
    el.getBoundingClientRect()
    requestAnimationFrame(() => {
      el.style.transition = "transform 0.22s ease"
      el.style.transform = "rotate(0deg)"
    })
  }, [rotation, words])

  // canonP is the canonical display position (pre-board-rotation). At board
  // rotation R, visual slot p shows what would be at canonical slot (p-R+4)%4.
  // activeEdges are in canonical space (fixed per slot placement).
  const displayed = [0, 1, 2, 3].map(p => {
    const canonP = (p - boardRotation + 4) % 4
    return {
      word: cap(words[(canonP - rotation + 4) % 4]),
      active: activeEdges.length === 0 || activeEdges.includes(canonP),
    }
  })

  return (
    <div ref={wrapRef} style={{
      width: size, height: size, background: "white", position: "relative",
      flexShrink: 0, opacity: dim ? 0.5 : 1,
      boxShadow: "0 2px 8px rgba(0,0,0,0.28)",
      overflow: "hidden",
    }}>
      <div style={{
        position: "absolute", top: 5, left: 6, right: 6,
        textAlign: "center", fontSize: wordFontSize(displayed[0].word, size), fontWeight: 900,
        color: displayed[0].active ? "#2a1a0a" : "#ccc",
        overflow: "hidden", whiteSpace: "nowrap",
      }}>{displayed[0].word}</div>

      <div style={{
        position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
        display: "flex", alignItems: "center",
      }}>
        <span style={{
          fontSize: wordFontSize(displayed[1].word, size), fontWeight: 900,
          color: displayed[1].active ? "#2a1a0a" : "#ccc",
          writingMode: "vertical-rl",
        }}>{displayed[1].word}</span>
      </div>

      <div style={{
        position: "absolute", bottom: 5, left: 6, right: 6,
        textAlign: "center", fontSize: wordFontSize(displayed[2].word, size), fontWeight: 900,
        color: displayed[2].active ? "#2a1a0a" : "#ccc",
        overflow: "hidden", whiteSpace: "nowrap",
      }}>{displayed[2].word}</div>

      <div style={{
        position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)",
        display: "flex", alignItems: "center",
      }}>
        <span style={{
          fontSize: wordFontSize(displayed[3].word, size), fontWeight: 900,
          color: displayed[3].active ? "#2a1a0a" : "#ccc",
          writingMode: "vertical-rl", transform: "rotate(180deg)",
        }}>{displayed[3].word}</span>
      </div>
    </div>
  )
}

// Active canonical edges per slot (outer edges of 2×2 block, fixed regardless of board rotation)
const SLOT_ACTIVE_EDGES = { top: [0, 3], right: [0, 1], left: [2, 3], bottom: [1, 2] }

// Functional board rotation tables
const SLOT_AT_POS = [
  { TL: 'top',    TR: 'right',  BL: 'left',   BR: 'bottom' },
  { TL: 'left',   TR: 'top',    BL: 'bottom',  BR: 'right'  },
  { TL: 'bottom', TR: 'left',   BL: 'right',   BR: 'top'    },
  { TL: 'right',  TR: 'bottom', BL: 'top',     BR: 'left'   },
]
const LEAF_AT_STRIP = [
  { top: 'topRight',    right: 'bottomRight', bottom: 'bottomLeft', left: 'topLeft'     },
  { top: 'topLeft',     right: 'topRight',    bottom: 'bottomRight', left: 'bottomLeft'  },
  { top: 'bottomLeft',  right: 'topLeft',     bottom: 'topRight',   left: 'bottomRight' },
  { top: 'bottomRight', right: 'bottomLeft',  bottom: 'topLeft',    left: 'topRight'    },
]

// ─── SlotCell — module-level so React never remounts it on re-render ──────────
function SlotCell({ slotName, cs, placement, locked, highlight, interactive, activeEdges, boardRotation, onSlotPointerDown, onSlotRotate, hidingSlots }) {
  const boxShadow = highlight === "correct"
    ? "inset 0 0 0 5px #22c55e, 0 0 0 4px #22c55e"
    : highlight === "wrong"
    ? "inset 0 0 0 5px #ef4444, 0 0 0 4px #ef4444"
    : "none"
  return (
    <div
      data-slot={slotName}
      style={{
        width: cs, height: cs, position: "relative",
        boxShadow,
        background: "transparent",
        transition: "box-shadow 0.2s",
        touchAction: "none",
      }}
    >
      {!placement && (
        <div style={{
          position: "absolute", inset: 14,
          border: "1.5px dashed rgba(255,255,255,0.35)",
          pointerEvents: "none",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <span style={{ fontSize: 11, color: "rgba(255,255,255,0.32)", fontWeight: 600, textAlign: "center", lineHeight: 1.3 }}>
            Drag card here
          </span>
        </div>
      )}
      {placement ? (
        <div
          onPointerDown={interactive && !locked ? e => onSlotPointerDown?.(e, slotName) : undefined}
          style={{
            cursor: interactive && !locked ? "grab" : "default",
            width: cs, height: cs, touchAction: "none",
            visibility: hidingSlots?.has(slotName) ? "hidden" : "visible",
          }}
        >
          <CardFace
            words={CARDS[placement.cardIndex]}
            rotation={placement.rotation}
            boardRotation={boardRotation ?? 0}
            activeEdges={activeEdges ?? []}
            size={cs}
          />
          {locked && (
            <div style={{
              position: "absolute", inset: 0, background: "rgba(34,197,94,0.18)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 22,
            }}>✓</div>
          )}
          {interactive && !locked && onSlotRotate && (
            <button
              onPointerDown={e => e.stopPropagation()}
              onClick={e => { e.stopPropagation(); onSlotRotate(slotName) }}
              style={{
                position: "absolute", top: "50%", left: "50%",
                transform: "translate(-50%, -50%)",
                background: "none", color: ROTATE_GREEN,
                fontSize: 28, padding: "4px", lineHeight: 1,
              }}
            >↻</button>
          )}
        </div>
      ) : (
        <div style={{ width: cs, height: cs }} />
      )}
    </div>
  )
}

// ─── StripCell — clue strip for one leaf zone ────────────────────────────────
// wordA and wordB are the visually-adjacent outer edge words of the two cards
// touching this strip (computed by getVisualEdgeWord in CloverBoard).
function stripWordFs(word) {
  if (!word) return 14
  return Math.max(13, Math.min(20, Math.floor(72 / (word.length * 0.60))))
}

function StripCell({ leafName, side, ls, cs, wordA, wordB, clue, showClues, onClueChange }) {
  const dA = wordA ? cap(wordA) : "·"
  const dB = wordB ? cap(wordB) : "·"
  const fsA = stripWordFs(dA)
  const fsB = stripWordFs(dB)

  const innerContent = (
    <>
      <span style={{ fontSize: fsA, fontWeight: 700, color: WHITE, overflow: "hidden", whiteSpace: "nowrap" }}>{dA}</span>
      <span style={{ fontSize: 12, color: WHITE, opacity: 0.65, flexShrink: 0 }}>×</span>
      <span style={{ fontSize: fsB, fontWeight: 700, color: WHITE, overflow: "hidden", whiteSpace: "nowrap" }}>{dB}</span>
      <span style={{ fontSize: 12, color: WHITE, opacity: 0.65, flexShrink: 0 }}>=</span>
      {showClues && onClueChange ? (
        <input
          className="sc-clue-input"
          type="text" placeholder="clue" value={clue}
          onChange={e => onClueChange(leafName, e.target.value)}
          style={{ flex: 1, minWidth: 0, maxWidth: 140, background: WHITE, color: "#1a1a1a", fontSize: 15, fontWeight: 800, padding: "6px 8px", textAlign: "center" }}
          maxLength={20}
        />
      ) : clue ? (
        <span style={{ fontSize: 15, fontWeight: 900, color: ACCENT, whiteSpace: "nowrap" }}>{clue}</span>
      ) : null}
    </>
  )

  if (side === "top" || side === "bottom") {
    return (
      <div style={{ width: 2 * cs, height: ls, background: COOL_DARK, display: "flex", alignItems: "center", justifyContent: "center", gap: GAP.selection, padding: "0 10px" }}>
        {innerContent}
      </div>
    )
  }

  const rotDeg = side === "left" ? -90 : 90
  return (
    <div style={{ width: ls, height: 2 * cs, background: COOL_DARK, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <div style={{ width: 2 * cs, height: ls, flexShrink: 0, transform: `rotate(${rotDeg}deg)`, display: "flex", alignItems: "center", justifyContent: "center", gap: GAP.selection, padding: "0 10px" }}>
        {innerContent}
      </div>
    </div>
  )
}

// Returns the word displayed on visual edge edgeP of the card in visual position
// visualPos, accounting for board rotation and the card's own rotation.
// This is used to show the words adjacent to each border strip.
function getVisualEdgeWord(slots, cards, boardRotation, visualPos, edgeP) {
  const sn = SLOT_AT_POS[boardRotation][visualPos]
  const pl = slots[sn]
  if (!pl) return null
  const canonP = (edgeP - boardRotation + 4) % 4
  return cards[pl.cardIndex][(canonP - pl.rotation + 4) % 4]
}

// ─── Clover board — functional rotation with animate-then-swap ────────────────
// boardRotation (0–3): remaps which slot/leaf appears at each visual position.
// boardRef: attach to the outer div for the CSS rotation animation in PlayPage.
function CloverBoard({
  slots, clues, interactive, boardRotation, boardRef,
  onSlotPointerDown, onSlotRotate, onClueChange,
  showClues, lockedSlots, highlightSlots, CARD_SIZE, LEAF_SIZE, hidingSlots,
}) {
  const cs   = CARD_SIZE
  const ls   = LEAF_SIZE
  const r    = boardRotation ?? 0
  const pos  = SLOT_AT_POS[r]
  const leaf = LEAF_AT_STRIP[r]

  function slotCell(visualPos) {
    const sn = pos[visualPos]
    return (
      <SlotCell
        slotName={sn} cs={cs}
        placement={slots[sn]}
        locked={lockedSlots?.has(sn)}
        highlight={highlightSlots?.[sn]}
        interactive={interactive}
        activeEdges={SLOT_ACTIVE_EDGES[sn]}
        boardRotation={r}
        onSlotPointerDown={onSlotPointerDown}
        onSlotRotate={onSlotRotate}
        hidingSlots={hidingSlots}
      />
    )
  }

  // Strip words are computed from the outer visual edges of the two cards
  // adjacent to each border, so the displayed words match what the player
  // actually sees on the card face nearest to the strip.
  const STRIP_EDGES = {
    top:    [['TL', 0], ['TR', 0]],
    right:  [['TR', 1], ['BR', 1]],
    bottom: [['BL', 2], ['BR', 2]],
    left:   [['TL', 3], ['BL', 3]],
  }

  function stripCell(side) {
    const ln = leaf[side]
    const [[vp1, e1], [vp2, e2]] = STRIP_EDGES[side]
    const wordA = getVisualEdgeWord(slots, CARDS, r, vp1, e1)
    const wordB = getVisualEdgeWord(slots, CARDS, r, vp2, e2)
    return (
      <StripCell
        leafName={ln} side={side} ls={ls} cs={cs}
        wordA={wordA} wordB={wordB}
        clue={clues?.[ln] ?? ""}
        showClues={showClues} onClueChange={onClueChange}
      />
    )
  }

  return (
    <>
      <style>{`.sc-clue-input::placeholder{color:#bbb!important}`}</style>
      <div ref={boardRef} style={{ flexShrink: 0 }}>
        <div style={{
          display: "grid",
          gridTemplateColumns: `${ls}px ${cs}px ${cs}px ${ls}px`,
          gridTemplateRows:    `${ls}px ${cs}px ${cs}px ${ls}px`,
        }}>
          <div style={{ gridColumn: 1, gridRow: 1, background: COOL_DARK }} />
          <div style={{ gridColumn: "2 / 4", gridRow: 1 }}>{stripCell("top")}</div>
          <div style={{ gridColumn: 4, gridRow: 1, background: COOL_DARK }} />

          <div style={{ gridColumn: 1, gridRow: "2 / 4" }}>{stripCell("left")}</div>
          <div style={{ gridColumn: 2, gridRow: 2 }}>{slotCell("TL")}</div>
          <div style={{ gridColumn: 3, gridRow: 2 }}>{slotCell("TR")}</div>
          <div style={{ gridColumn: 4, gridRow: "2 / 4" }}>{stripCell("right")}</div>
          <div style={{ gridColumn: 2, gridRow: 3 }}>{slotCell("BL")}</div>
          <div style={{ gridColumn: 3, gridRow: 3 }}>{slotCell("BR")}</div>

          <div style={{ gridColumn: 1, gridRow: 4, background: COOL_DARK }} />
          <div style={{ gridColumn: "2 / 4", gridRow: 4 }}>{stripCell("bottom")}</div>
          <div style={{ gridColumn: 4, gridRow: 4, background: COOL_DARK }} />
        </div>
      </div>
    </>
  )
}

// A card goes back into a pool at most once. Appending blindly let one card show
// up two or three times (React runs state updaters twice in development, and a
// cancelled drag and a drop can both return the same card).
function addToPool(setPool, cardIndex) {
  setPool(p => (p.includes(cardIndex) ? p : [...p, cardIndex]))
}

// ─── Pool card ────────────────────────────────────────────────────────────────
function PoolCard({ cardIndex, rotation = 0, onPointerDown, onRotate, size = 90 }) {
  return (
    <div style={{ position: "relative", flexShrink: 0, touchAction: "none" }}>
      <div
        onPointerDown={e => onPointerDown?.(e, cardIndex)}
        style={{ cursor: onPointerDown ? "grab" : "default", touchAction: "none" }}
      >
        <CardFace words={CARDS[cardIndex]} rotation={rotation} size={size} />
      </div>
      {onRotate && (
        <button
          onPointerDown={e => e.stopPropagation()}
          onClick={() => onRotate(cardIndex)}
          style={{
            position: "absolute", top: "50%", left: "50%",
            transform: "translate(-50%, -50%)",
            background: "none", color: ROTATE_GREEN,
            fontSize: 28, padding: "4px", lineHeight: 1,
          }}
        >↻</button>
      )}
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

const POKE_COLORS = { dark: "#4C7523", mid: "#5A8026", wl: "#90A331", yellow: "#FBDF54", notifBg: "#2E4510" }
const BOTTOM_PAD = `calc(${FOOTER_H + 8}px + env(safe-area-inset-bottom))`

export default function PlayPage({ params }) {
  const router = useRouter()
  const code = useMemo(() => params.code.toUpperCase(), [params.code])

  const [game, setGame]             = useState(null)
  const [players, setPlayers]       = useState([])
  const [boards, setBoards]         = useState([])
  const [myPlayerId, setMyPlayerId] = useState(null)
  const isIdle = useIdleGate(3 * 60 * 1000)
  const [loading, setLoading]       = useState(true)
  const [now, setNow] = useState(() => Date.now())
  const [resuming, setResuming] = useState(false)

  const [localSlots, setLocalSlots] = useState({ top: null, right: null, bottom: null, left: null })
  const [localPool, setLocalPool]   = useState([])
  const [localClues, setLocalClues] = useState({ topLeft: "", topRight: "", bottomRight: "", bottomLeft: "" })
  const [submitting, setSubmitting] = useState(false)
  const [clueError, setClueError]   = useState("")

  const [guessSlots, setGuessSlots] = useState({ top: null, right: null, bottom: null, left: null })
  const [guessPool, setGuessPool]   = useState([])
  const [guessResult, setGuessResult] = useState(null)
  const [submittingGuess, setSubmittingGuess] = useState(false)
  const [readying, setReadying]     = useState(false)

  const dragRef = useRef(null)
  const boardRef = useRef(null)
  const boardAnimating = useRef(false)
  const [dragCard, setDragCard] = useState(null)
  const [dragPos, setDragPos]   = useState(null)

  const [swapAnim, setSwapAnim]       = useState(null)
  const [hidingSlots, setHidingSlots] = useState(new Set())
  const [localPoolRotations, setLocalPoolRotations] = useState({})
  const [guessPoolRotations, setGuessPoolRotations] = useState({})
  const [boardRotation, setBoardRotation] = useState(0)
  const channelRef = useRef(null)
  const syncKeyRef = useRef(null)
  const typingTimerRef = useRef(null)
  const [presenceState, setPresenceState] = useState({})

  const me        = players.find(p => p.id === myPlayerId)
  const myBoard   = boards.find(b => b.player_id === myPlayerId)
  const playerMap = useMemo(() => Object.fromEntries(players.map(p => [p.id, p])), [players])

  const [pokeCooldownActive, setPokeCooldownActive] = useState(false)
  const [pokeJustSent, setPokeJustSent] = useState(null)
  const [instructions, setInstructions] = useState("")
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    supabase.from("game_instructions").select("body").eq("game_key", "soclover").single()
      .then(({ data }) => { if (data?.body) setInstructions(data.body) })
  }, [])

  async function sendInlinePoke(targetName) {
    if (!me || pokeCooldownActive) return
    setPokeCooldownActive(true)
    setPokeJustSent(targetName)
    await supabase.from("pokes").insert({ room_code: code, from_player: me.name, to_player: targetName, message: "👉" })
    setTimeout(() => setPokeJustSent(null), 2000)
    setTimeout(() => setPokeCooldownActive(false), 10000)
  }
  const pokeSystemNode = (footer = null) => me ? (
    <>
      <Notifications supabase={supabase} colors={POKE_COLORS} roomCode={code} currentPlayer={me.name} />
      <Menu
        supabase={supabase}
        colors={POKE_COLORS}
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        roomCode={code}
        currentPlayer={me.name}
        playerDetails={players.map(p => ({ name: p.name, firstName: p.first_name, lastName: p.last_name }))}
        gamePhase={game?.phase}
        rules={instructions ? [["How to Play", instructions]] : null}
        onPause={async () => { await supabase.rpc("soclover_pause_game", { p_code: code, p_player_id: myPlayerId }) }}
        onResetToLobby={async () => { await rpc("soclover_reset_to_lobby", { p_code: code }) }}
      />
      {game?.paused && (
        <PauseModal
          colors={POKE_COLORS}
          pausedByName={game.paused_by_name}
          resuming={resuming}
          onResume={async () => {
            setResuming(true)
            await supabase.rpc("soclover_resume_game", { p_code: code })
            setResuming(false)
          }}
        />
      )}
      <Footer colors={POKE_COLORS} isOpen={menuOpen} onToggle={() => setMenuOpen(o => !o)}>
        {footer}
      </Footer>
    </>
  ) : null

  const currentBoard = useMemo(() => {
    if (!game || game.phase !== "guessing") return null
    const ownerId = game.player_order?.[game.current_board_index]
    return boards.find(b => b.player_id === ownerId) ?? null
  }, [game, boards])

  const [vw, setVw] = useState(375)
  useEffect(() => {
    setVw(window.innerWidth)
    const h = () => setVw(window.innerWidth)
    window.addEventListener("resize", h)
    return () => window.removeEventListener("resize", h)
  }, [])

  const LEAF_SIZE = 64
  const CARD_SIZE = Math.floor((vw - 2 * LEAF_SIZE) / 2)

  async function rpc(fn, args = {}) {
    const { error } = await supabase.rpc(fn, args)
    if (error) throw error
    // Refresh immediately so the acting client's own button resolves right
    // away instead of waiting on its own realtime round-trip or another
    // peer's gossip nudge (both of which can take a few seconds).
    await loadState()
  }

  const loadSeqRef = useRef(0)
  const loadState = useCallback(async () => {
    // Guard against out-of-order responses: loadState can be triggered
    // concurrently from multiple sources (the poll, several realtime
    // callbacks firing close together, visibilitychange). Network requests
    // don't necessarily resolve in the order they were sent -- e.g. a poll
    // request sent just before a card move can resolve *after* the realtime-
    // triggered fetch for that same move, and its now-stale response would
    // otherwise overwrite fresher state with older data. Only the response
    // from the most recently *initiated* call is ever allowed to apply.
    const seq = ++loadSeqRef.current
    try {
      const [{ data: gameData, error: gameError }, { data: playerData }, { data: boardData }] = await Promise.all([
        supabase.from("soclover_games").select("*").eq("code", code).single(),
        supabase.from("soclover_players").select("*").eq("game_code", code).order("created_at"),
        supabase.from("soclover_boards").select("*").eq("game_code", code),
      ])
      if (seq !== loadSeqRef.current) return
      if (!gameData) {
        // Only "no rows" (PGRST116) means the game is genuinely gone — bail out
        // and retry on the next poll/reconnect otherwise, so a transient
        // network blip doesn't bounce a mid-turn player to the lobby (which
        // immediately redirects back into /play with fresh, blank state).
        if (gameError?.code !== "PGRST116") return
        router.push(`/${code}`); return
      }
      if (gameData.replay_code) { router.push(`/${gameData.replay_code}`); return }
      if (gameData.phase === "lobby") { router.push(`/${code}`); return }
      // Removed noisy polling log
      setGame(gameData)
      setPlayers(playerData ?? [])
      setBoards(boardData ?? [])
      setLoading(false)
      // Gossip: re-broadcast on a state change so peers that missed the realtime push catch up fast.
      const key = `${gameData.phase}:${gameData.current_board_index}:${(boardData ?? []).map(b => `${b.id}${b.status}${b.attempt ?? ""}`).sort().join("|")}`
      if (syncKeyRef.current !== null && syncKeyRef.current !== key) nudgeSync()
      syncKeyRef.current = key
    } catch (err) {
      console.error('[LOAD STATE ERROR]', err)
      // Don't throw - allow component to continue functioning
    }
  }, [code, router])

  // soclover_games/soclover_players changes: apply the row directly from the
  // realtime payload instead of a full loadState() refetch. Each change
  // independently reaches every subscribed client already, so there's no
  // need to also nudge — nudge() exists for cases where a client's own
  // realtime might be lagging, which doesn't apply to the client that just
  // received this exact event.
  function applyGameRow(newRow, eventType) {
    if (eventType === "DELETE" || !newRow) { loadState(); return }
    if (newRow.replay_code) { router.push(`/${newRow.replay_code}`); return }
    if (newRow.phase === "lobby") { router.push(`/${code}`); return }
    setGame(newRow)
    setLoading(false)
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

  // soclover_boards changes on every drag/rotate while a guesser is building
  // their board (guess_slots/board_rotation), far more often than real state
  // changes. Applying the row straight from the realtime payload — which
  // always carries the complete new row — instead of triggering a full
  // loadState() avoids a 3-table refetch (games + players + every board)
  // fanned out to every connected client on every single drag.
  function applyBoardRow(newRow, eventType) {
    if (eventType === "DELETE" || !newRow) { loadState(); return }
    setBoards(prev => {
      const idx = prev.findIndex(b => b.id === newRow.id)
      const next = idx === -1 ? [...prev, newRow] : prev.map(b => b.id === newRow.id ? newRow : b)
      const key = `${game?.phase}:${game?.current_board_index}:${next.map(b => `${b.id}${b.status}${b.attempt ?? ""}`).sort().join("|")}`
      if (syncKeyRef.current !== null && syncKeyRef.current !== key) nudgeSync()
      syncKeyRef.current = key
      return next
    })
  }

  // Reset submitting state when board status or attempt changes
  useEffect(() => {
    setSubmittingGuess(false)
  }, [currentBoard?.status, currentBoard?.attempt])

  const clueInitRef = useRef(false)
  useEffect(() => {
    if (!myBoard || clueInitRef.current) return
    if (myBoard.status === "writing") {
      setLocalPool([...myBoard.dealt_card_indices])
      setLocalSlots({ top: null, right: null, bottom: null, left: null })
      setLocalClues({ topLeft: "", topRight: "", bottomRight: "", bottomLeft: "" })
      clueInitRef.current = true
    } else if (myBoard.status === "submitted") {
      clueInitRef.current = true
    }
  }, [myBoard])

  // Optional clue-writing timer (off by default, timer_seconds = 0). Ticks
  // locally for the bar; the auto-advance is server-enforced (any client can
  // trigger it, the RPC re-checks the deadline), so it's not reliant on any
  // one specific client staying connected.
  // Stops ticking entirely while paused — that's what freezes the bar
  // animation. soclover_pause_game/_resume_game shift clue_writing_started_at
  // forward on resume to absorb the paused duration, so both the bar and the
  // auto-advance deadline resume exactly where they left off.
  // Stops entirely once idle-gated — same as the main realtime connection —
  // so an AFK tab with a round timer still running can't keep silently
  // driving auto-submits/force-advances in the background while the "Still
  // there?" modal is blocking the screen.
  useEffect(() => {
    if (!game?.timer_seconds || game.phase !== "clue_writing" || game.paused || isIdle) return
    setNow(Date.now()) // correct immediately on resume instead of waiting for the first tick
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [game?.timer_seconds, game?.phase, game?.clue_writing_started_at, game?.paused, isIdle])

  // Primary auto-advance mechanism: each player's own device submits its
  // own board the moment ITS local clock crosses the deadline, rather than
  // depending on some other player's tab noticing everyone else is late —
  // that dependency is what made the old "any client can trigger it" design
  // fragile against backgrounded/closed tabs.
  //
  // autoSubmittedRoundRef guards against firing more than once per board:
  // this effect re-runs on every `now` tick (every 250ms) until `myBoard`'s
  // realtime/poll refresh confirms status === "submitted" locally, which can
  // take a moment — without this guard, every intervening tick re-sends the
  // RPC. That's wasteful on its own, but here it was actively harmful:
  // soclover_next_board() advances the board index unconditionally whenever
  // phase === "guessing", so a redundant submit_clues call landing after the
  // real one raced the game through several boards with nobody ever
  // actually guessing (see BUGS.md).
  const autoSubmittedRoundRef = useRef(null)
  useEffect(() => {
    if (!game?.timer_seconds || game.phase !== "clue_writing" || !game.clue_writing_started_at || game.paused || !myPlayerId || !myBoard || isIdle) return
    const deadline = new Date(game.clue_writing_started_at).getTime() + game.timer_seconds * 1000
    if (now < deadline) return
    if (myBoard.status === "submitted") return
    // Don't auto-submit blank until at least 1 OTHER player has a real
    // (non-blank) board in — if literally nobody has written real clues
    // yet, everyone timing out simultaneously would blank-fill the whole
    // game with nothing real in it. Matches the same threshold enforced
    // server-side in soclover_force_advance_clues for the closed-tab
    // fallback path.
    const blankClues = { topLeft: "(no clue)", topRight: "(no clue)", bottomLeft: "(no clue)", bottomRight: "(no clue)" }
    const isBlank = b => LEAF_NAMES.every(l => b.clues?.[l] === blankClues[l])
    const realOthersCount = boards.filter(b => b.player_id !== myPlayerId && b.status !== "writing" && !isBlank(b)).length
    if (realOthersCount < 1) return
    if (autoSubmittedRoundRef.current === game.clue_writing_started_at) return
    autoSubmittedRoundRef.current = game.clue_writing_started_at
    const dealt = myBoard.dealt_card_indices
    const fallbackSlots = {
      top:    { cardIndex: dealt[0], rotation: 0 },
      right:  { cardIndex: dealt[1], rotation: 0 },
      bottom: { cardIndex: dealt[2], rotation: 0 },
      left:   { cardIndex: dealt[3], rotation: 0 },
    }
    // Discard any partially-written clues — a force-submit on timeout is
    // always a blank entry, never "whatever they'd typed so far."
    //
    // NOTE: .rpc() returns a lazy thenable, not a promise — the HTTP request
    // is only sent once it's awaited or .then()'d. A bare `supabase.rpc(...)`
    // statement silently never fires. Always consume the result.
    const cluesToSubmit = Object.fromEntries(LEAF_NAMES.map(l => [l, "(no clue)"]))
    supabase.rpc("soclover_submit_clues", { p_code: code, p_player_id: myPlayerId, p_slots: fallbackSlots, p_clues: cluesToSubmit })
      .then(({ error }) => { if (error) console.error("[soclover] auto-submit failed", error) })
  }, [now, game?.timer_seconds, game?.phase, game?.clue_writing_started_at, game?.paused, code, myPlayerId, myBoard, boards, localSlots, localClues, isIdle])

  // Fallback safety net: if a player's own tab is fully closed (not just
  // backgrounded), nobody submits on their behalf via the effect above, so
  // once at least one real submission exists past the deadline, any other
  // connected client force-fills the rest and advances. No-ops if zero
  // players have submitted yet.
  useEffect(() => {
    if (!game?.timer_seconds || game.phase !== "clue_writing" || !game.clue_writing_started_at || game.paused || isIdle) return
    const deadline = new Date(game.clue_writing_started_at).getTime() + game.timer_seconds * 1000
    if (now < deadline) return
    supabase.rpc("soclover_force_advance_clues", { p_code: code }).then(() => {})
  }, [now, game?.timer_seconds, game?.phase, game?.clue_writing_started_at, game?.paused, code, isIdle])

  const guessInitRef = useRef(null)
  useEffect(() => {
    if (!currentBoard) return
    const key = `${currentBoard.id}-${currentBoard.attempt ?? 1}`
    if (guessInitRef.current === key) return

    if (currentBoard.status === "guessing" && currentBoard.guesser_id === myPlayerId) {
      guessInitRef.current = key
      setBoardRotation(0)
      const attempt = currentBoard.attempt ?? 1
      const fifthCardOn = game?.fifth_card_enabled ?? false
      const baseCards = fifthCardOn
        ? [...currentBoard.dealt_card_indices, currentBoard.decoy_card_index]
        : [...currentBoard.dealt_card_indices]
      if (attempt === 1) {
        const pool = shuffleArr(baseCards)
        setGuessPool(pool)
        setGuessSlots({ top: null, right: null, bottom: null, left: null })
        setGuessResult(null)
        const rots = {}
        pool.forEach(idx => { rots[idx] = Math.floor(Math.random() * 4) })
        setGuessPoolRotations(rots)
      } else {
        const locked = new Set(currentBoard.correct_slots_attempt1 ?? [])
        const lockedSlotMap = {}
        SLOT_NAMES.forEach(s => {
          if (locked.has(s)) lockedSlotMap[s] = currentBoard.guess_slots?.[s] ?? null
          else lockedSlotMap[s] = null
        })
        const placedIndices = new Set(SLOT_NAMES.map(s => lockedSlotMap[s]?.cardIndex).filter(x => x != null))
        const pool = shuffleArr(baseCards.filter(i => !placedIndices.has(i)))
        setGuessPool(pool)
        setGuessSlots(lockedSlotMap)
        setGuessResult(null)
        setGuessPoolRotations(prev => {
          const rots = { ...prev }
          pool.forEach(idx => { rots[idx] = Math.floor(Math.random() * 4) })
          return rots
        })
        // Write initial attempt 2 state to database so viewers see locked slots
        persistBoard({ guess_slots: lockedSlotMap })
      }
    }
  }, [currentBoard, myPlayerId, game?.fifth_card_enabled])

  // Reset board rotation for viewers when board or attempt changes
  useEffect(() => {
    if (!currentBoard || !game || game.phase !== "guessing") return
    const isGuesser = currentBoard.guesser_id === myPlayerId
    if (!isGuesser) {
      setBoardRotation(0)
    }
  }, [currentBoard?.id, currentBoard?.attempt, myPlayerId, game?.phase])

  // Sync guess_slots for viewers (non-guessers) during guessing phase
  const prevGuessSlots = useRef(null)
  useEffect(() => {
    if (!currentBoard || !game || game.phase !== "guessing") return
    const isGuesser = currentBoard.guesser_id === myPlayerId
    if (isGuesser) return // Guesser manages their own state

    // Viewer: sync from database (serialize to detect deep changes)
    const dbSlots = currentBoard.guess_slots ?? {}

    // Detect swaps for animation
    if (prevGuessSlots.current) {
      const prev = prevGuessSlots.current
      // Check if exactly two slots changed (a swap)
      const changedSlots = SLOT_NAMES.filter(s => {
        const prevCard = prev[s]?.cardIndex
        const newCard = dbSlots[s]?.cardIndex
        return prevCard !== newCard
      })

      if (changedSlots.length === 2) {
        const [slotA, slotB] = changedSlots
        const cardA = prev[slotA]  // Use the OLD card that was in slotA
        const cardB = prev[slotB]  // Use the OLD card that was in slotB
        if (cardA && cardB) {
          // Trigger swap animation
          const elA = document.querySelector(`[data-slot="${slotA}"]`)
          const elB = document.querySelector(`[data-slot="${slotB}"]`)
          const rectA = elA?.getBoundingClientRect()
          const rectB = elB?.getBoundingClientRect()
          if (rectA && rectB) {
            setSwapAnim([
              { cardIndex: cardA.cardIndex, rotation: cardA.rotation, fromX: rectA.left, fromY: rectA.top, toX: rectB.left, toY: rectB.top, slotName: slotA },
              { cardIndex: cardB.cardIndex, rotation: cardB.rotation, fromX: rectB.left, fromY: rectB.top, toX: rectA.left, toY: rectA.top, slotName: slotB },
            ])
            setHidingSlots(new Set([slotA, slotB]))
            setTimeout(() => { setSwapAnim(null); setHidingSlots(new Set()) }, 420)
          }
        }
      }
    }

    prevGuessSlots.current = dbSlots
    setGuessSlots(dbSlots)

    // Update pool to exclude placed cards
    const fifthCardOn = game?.fifth_card_enabled ?? false
    const baseCards = fifthCardOn
      ? [...currentBoard.dealt_card_indices, currentBoard.decoy_card_index]
      : [...currentBoard.dealt_card_indices]
    const placedIndices = new Set(
      SLOT_NAMES.map(s => dbSlots[s]?.cardIndex).filter(x => x != null)
    )
    const pool = baseCards.filter(i => !placedIndices.has(i))
    setGuessPool(pool)
  }, [JSON.stringify(currentBoard?.guess_slots), currentBoard?.player_id, myPlayerId, game?.phase, game?.fifth_card_enabled])

  useEffect(() => {
    if (isIdle) return
    const pid = localStorage.getItem(`soclover:${code}:playerId`)
    if (pid) setMyPlayerId(pid)
    loadState()
    // Poll as a rare-case fallback in case a Realtime connection genuinely
    // drops (not a normal occurrence -- Realtime subscribes to all three
    // tables below and picks up RPC-driven changes the same way it picks up
    // direct writes). Previously this was an aggressive 1.5s poll working
    // around a stale-response race in loadState() itself: a slow poll
    // request sent before a move could resolve after the realtime-triggered
    // fetch for that same move and overwrite fresher state with older data.
    // That race is now fixed with the loadSeqRef guard above, so this can be
    // the same 60s interval every other game uses.
    const poll = setInterval(loadState, 60000)
    function handleVisibility() { if (!document.hidden) loadState() }
    document.addEventListener("visibilitychange", handleVisibility)

    let cancelled = false
    let ch = null
    let reconnectTimer = null
    let reconnectAttempt = 0
    // Only reset reconnectAttempt after the connection has stayed up for a
    // while — resetting on every bare SUBSCRIBED lets a flapping connection
    // (briefly connects, drops, repeat) reconnect+loadState() unthrottled,
    // since each brief success zeroes the backoff right before the next
    // drop. See BUGS.md (found in Copycats, 2026-08-24).
    let stableTimer = null

    function connect() {
      ch = supabase.channel(`soclover-play-${code}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "soclover_games", filter: `code=eq.${code}` }, payload => applyGameRow(payload.new, payload.eventType))
        .on("postgres_changes", { event: "*", schema: "public", table: "soclover_players", filter: `game_code=eq.${code}` }, applyRowChange(setPlayers))
        .on("postgres_changes", { event: "*", schema: "public", table: "soclover_boards", filter: `game_code=eq.${code}` }, payload => applyBoardRow(payload.new, payload.eventType))
        // Fast path: peers reload instantly on a broadcast nudge (skips the
        // slower DB-replication path that postgres_changes rides on).
        .on("broadcast", { event: "sync" }, () => loadState())
        .on("presence", { event: "sync" }, () => setPresenceState({ ...ch.presenceState() }))
        .subscribe(async status => {
          if (cancelled) return
          if (status === "SUBSCRIBED") {
            clearTimeout(stableTimer)
            stableTimer = setTimeout(() => { reconnectAttempt = 0 }, 10000)
            // Catch up immediately on (re)connect in case events were missed while disconnected.
            loadState()
            if (myPlayerId) await ch.track({ playerId: myPlayerId, typing: false })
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
              supabase.removeChannel(ch)
              connect()
            }, delay)
          }
        })
      channelRef.current = ch
    }
    connect()

    return () => {
      cancelled = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      clearTimeout(stableTimer)
      clearInterval(poll)
      document.removeEventListener("visibilitychange", handleVisibility)
      supabase.removeChannel(ch)
    }
  }, [code, loadState, myPlayerId, isIdle])

  useEffect(() => {
    function onMove(e) {
      if (!dragRef.current) return
      const pt = e.touches?.[0] ?? e
      setDragPos({ x: pt.clientX, y: pt.clientY })
    }
    function onUp(e) {
      if (!dragRef.current) return
      const pt = e.changedTouches?.[0] ?? e
      handleDrop(pt.clientX, pt.clientY)
      dragRef.current = null
      setDragCard(null)
      setDragPos(null)
    }
    // A drag can be interrupted without ever firing pointerup — a system
    // gesture taking over, losing pointer capture, a touchmove the browser
    // decided was a scroll instead. startDrag() already optimistically
    // removed the card from its origin (slot or pool) the moment the drag
    // began; if only pointerup restores it, a cancelled drag makes that
    // card disappear from the board permanently (or, if some other write
    // races in during the same gap, the origin can end up filled by a
    // *different* card while this one is stranded nowhere — the "wrong
    // count" symptom). Treat cancel as "drop it right back where it came
    // from" so the card is never left unaccounted for.
    function onCancel() {
      const drag = dragRef.current
      dragRef.current = null
      setDragCard(null)
      setDragPos(null)
      if (!drag) return
      const { cardIndex, sourceType, slotName } = drag
      if (game?.phase === "clue_writing") {
        if (sourceType === "pool") addToPool(setLocalPool, cardIndex)
        else if (sourceType === "slot") setLocalSlots(p => ({ ...p, [slotName]: { cardIndex, rotation: drag.rotation ?? 0 } }))
      } else if (game?.phase === "guessing") {
        if (sourceType === "pool") addToPool(setGuessPool, cardIndex)
        else if (sourceType === "slot") {
          const next = { ...guessSlots, [slotName]: { cardIndex, rotation: drag.rotation ?? 0 } }
          setGuessSlots(next)
          persistBoard({ guess_slots: next })
        }
      }
    }
    document.addEventListener("pointermove", onMove)
    document.addEventListener("pointerup", onUp)
    document.addEventListener("pointercancel", onCancel)
    return () => {
      document.removeEventListener("pointermove", onMove)
      document.removeEventListener("pointerup", onUp)
      document.removeEventListener("pointercancel", onCancel)
    }
  }, [localSlots, localPool, guessSlots, guessPool, game])

  function triggerSwapAnim(srcSlot, targetSlot, cardA, rotA, cardB, rotB, x, y) {
    const elSrc = document.querySelector(`[data-slot="${srcSlot}"]`)
    const elTgt = document.querySelector(`[data-slot="${targetSlot}"]`)
    const rectSrc = elSrc?.getBoundingClientRect()
    const rectTgt = elTgt?.getBoundingClientRect()
    if (!rectSrc || !rectTgt) return
    setSwapAnim([
      { cardIndex: cardA, rotation: rotA, fromX: x - CARD_SIZE / 2, fromY: y - CARD_SIZE / 2, toX: rectTgt.left, toY: rectTgt.top, slotName: srcSlot },
      { cardIndex: cardB, rotation: rotB, fromX: rectTgt.left, fromY: rectTgt.top, toX: rectSrc.left, toY: rectSrc.top, slotName: targetSlot },
    ])
    setHidingSlots(new Set([srcSlot, targetSlot]))
    setTimeout(() => { setSwapAnim(null); setHidingSlots(new Set()) }, 420)
  }

  // Tell peers to reload immediately (fast broadcast path). Send only after the
  // DB write has committed so peers don't read stale data.
  function nudgeSync() {
    channelRef.current?.send({ type: "broadcast", event: "sync" })
  }

  // Persist a board patch from the client (the guesser's live placements /
  // rotation). Queued onto persistQueueRef so rapid successive drags can't
  // have their writes land out of order (an older write resolving after a
  // newer one would otherwise silently revert the newer placement). On
  // failure we log and resync so a dropped write doesn't silently diverge
  // from what other players see.
  const persistQueueRef = useRef(Promise.resolve())
  function persistBoard(patch) {
    if (!currentBoard) return
    const boardId = currentBoard.id
    // No nudgeSync() on success: this fires on every drag/rotate, and the
    // write already propagates cheaply via the payload-patched
    // postgres_changes handler. A broadcast nudge would still force every
    // peer through the full loadState() reload the broadcast handler falls
    // back to. Still resync on failure, since a dropped write needs it.
    persistQueueRef.current = persistQueueRef.current.then(() =>
      supabase.from("soclover_boards").update(patch).eq("id", boardId)
        .then(({ error }) => { if (error) { console.error("[soclover] board write failed", error); loadState() } })
    )
  }

  function handleDrop(x, y) {
    if (!dragRef.current) return
    const { cardIndex, sourceType, slotName: srcSlot, rotation: srcRot } = dragRef.current
    const el = document.elementFromPoint(x, y)
    const slotEl = el?.closest("[data-slot]")
    const targetSlot = slotEl?.dataset?.slot

    const isGuessing = game?.phase === "guessing"
    const isWriting  = game?.phase === "clue_writing"

    if (targetSlot) {
      if (isWriting) {
        const existing = localSlots[targetSlot]
        if (existing && sourceType === "slot" && srcSlot) {
          triggerSwapAnim(srcSlot, targetSlot, cardIndex, srcRot ?? 0, existing.cardIndex, existing.rotation, x, y)
          setLocalSlots(prev => ({
            ...prev,
            [srcSlot]: { cardIndex: existing.cardIndex, rotation: existing.rotation },
            [targetSlot]: { cardIndex, rotation: srcRot ?? 0 },
          }))
        } else {
          if (existing) addToPool(setLocalPool, existing.cardIndex)
          setLocalSlots(prev => ({ ...prev, [targetSlot]: { cardIndex, rotation: srcRot ?? 0 } }))
        }
      } else if (isGuessing) {
        const locked = new Set(currentBoard?.correct_slots_attempt1 ?? [])
        if (locked.has(targetSlot)) { addToPool(setGuessPool, cardIndex); return }
        const existing = guessSlots[targetSlot]
        if (existing && sourceType === "slot" && srcSlot) {
          triggerSwapAnim(srcSlot, targetSlot, cardIndex, srcRot ?? 0, existing.cardIndex, existing.rotation, x, y)
          const next = {
            ...guessSlots,
            [srcSlot]: { cardIndex: existing.cardIndex, rotation: existing.rotation },
            [targetSlot]: { cardIndex, rotation: srcRot ?? 0 },
          }
          setGuessSlots(next)
          persistBoard({ guess_slots: next })
        } else {
          if (existing) addToPool(setGuessPool, existing.cardIndex)
          const next = { ...guessSlots, [targetSlot]: { cardIndex, rotation: srcRot ?? 0 } }
          setGuessSlots(next)
          persistBoard({ guess_slots: next })
        }
      }
    } else {
      if (isWriting) addToPool(setLocalPool, cardIndex)
      else if (isGuessing) {
        addToPool(setGuessPool, cardIndex)
        if (sourceType === "slot" && srcSlot && currentBoard) {
          const next = { ...guessSlots, [srcSlot]: null }
          persistBoard({ guess_slots: next })
        }
      }
    }
  }

  function startDrag(e, cardIndex, sourceType, slotName, rotation) {
    e.preventDefault()
    const pt = e.touches?.[0] ?? e
    dragRef.current = { cardIndex, sourceType, slotName, rotation: rotation ?? 0 }
    setDragCard({ cardIndex, rotation: rotation ?? 0 })
    setDragPos({ x: pt.clientX, y: pt.clientY })

    if (sourceType === "pool") {
      if (game?.phase === "clue_writing") setLocalPool(p => p.filter(i => i !== cardIndex))
      else setGuessPool(p => p.filter(i => i !== cardIndex))
    } else if (sourceType === "slot") {
      if (game?.phase === "clue_writing") setLocalSlots(p => ({ ...p, [slotName]: null }))
      else setGuessSlots(p => ({ ...p, [slotName]: null }))
    }
  }

  function onWritingSlotRotate(slotName) {
    setLocalSlots(prev => {
      if (!prev[slotName]) return prev
      return { ...prev, [slotName]: { ...prev[slotName], rotation: rotateCW(prev[slotName].rotation) } }
    })
  }

  function trackTyping() {
    if (!channelRef.current || !myPlayerId) return
    channelRef.current.track({ playerId: myPlayerId, typing: true })
    clearTimeout(typingTimerRef.current)
    typingTimerRef.current = setTimeout(() => {
      if (channelRef.current) channelRef.current.track({ playerId: myPlayerId, typing: false })
    }, 3000)
  }

  const typingPlayerIds = new Set(
    Object.values(presenceState).flatMap(presences =>
      presences.filter(p => p.typing && p.playerId !== myPlayerId).map(p => p.playerId)
    )
  )

  function onClueChange(leafName, value) {
    setClueError("")
    setLocalClues(prev => ({ ...prev, [leafName]: value }))
    trackTyping()
  }

  const allSlotsFilled = SLOT_NAMES.every(s => localSlots[s] != null)
  // Pre-fill clue fields (dummy games only)
  useEffect(() => {
    const isDummy = localStorage.getItem(`soclover:${code}:isDummy`) === "true"
    if (!isDummy) return
    if (game?.phase !== "clue_writing" || myBoard?.status === "submitted") return
    if (Object.values(localClues).some(c => c.trim())) return
    supabase.rpc("get_random_ideas", { p_count: 4, p_exclude: [] }).then(({ data }) => {
      if (!data || data.length < 4) return
      setLocalClues({ topLeft: data[0], topRight: data[1], bottomRight: data[2], bottomLeft: data[3] })
    })
  }, [game?.phase, myPlayerId, myBoard?.status, code])

  const allCluesFilled = LEAF_NAMES.every(l => localClues[l].trim().length > 0)
  const nudgeClues = useSubmitNudge(Object.values(localClues).join(""), myBoard?.status === "submitted")
  const clueWordsOnBoard = useMemo(() => {
    const words = new Set()
    SLOT_NAMES.forEach(s => {
      if (localSlots[s]) CARDS[localSlots[s].cardIndex].forEach(w => words.add(w.toLowerCase()))
    })
    return words
  }, [localSlots])

  function validateClues() {
    for (const l of LEAF_NAMES) {
      const clue = localClues[l].trim().toLowerCase()
      if (!clue) return "Fill in all 4 clue words"
      if (clueWordsOnBoard.has(clue)) return `"${clue}" is one of your keywords — pick a different clue`
    }
    return null
  }

  async function onSubmitClues() {
    if (submitting) return
    const validationError = validateClues()
    if (validationError) { setClueError(validationError); return }
    setClueError("")
    setSubmitting(true)
    const { error } = await supabase.rpc("soclover_submit_clues", {
      p_code: code, p_player_id: myPlayerId,
      p_slots: localSlots, p_clues: localClues,
    })
    if (error) {
      setClueError(error.message)
      setSubmitting(false)
      throw new Error(error.message) // Let FooterButton reset loading
    }
    nudgeSync()
    await loadState()
    // Don't reset submitting - component will unmount when phase changes
  }

  function onGuessSlotRotate(slotName) {
    const locked = new Set(currentBoard?.correct_slots_attempt1 ?? [])
    if (locked.has(slotName)) return
    if (!guessSlots[slotName]) return
    const next = { ...guessSlots, [slotName]: { ...guessSlots[slotName], rotation: rotateCW(guessSlots[slotName].rotation) } }
    setGuessSlots(next)
    persistBoard({ guess_slots: next })
  }

  const allGuessFilled = SLOT_NAMES.every(s => guessSlots[s] != null)

  async function onSubmitGuess() {
    if (submittingGuess || !allGuessFilled || !currentBoard) return
    setSubmittingGuess(true)
    try {
      const { data, error } = await supabase.rpc("soclover_submit_guess", {
        p_code: code, p_board_id: currentBoard.id,
        p_player_id: myPlayerId, p_guess: guessSlots,
      })
      if (error) throw new Error(error.message)
      nudgeSync()
      setGuessResult(data)
      await loadState()
      // Don't reset loading - component will unmount or useEffect will reset it
    } catch (e) {
      console.error('[SUBMIT GUESS] Error:', e)
      setSubmittingGuess(false)
      throw e
    }
  }

  async function onContinueAttempt2() {
    if (!currentBoard) return
    const { error } = await supabase.rpc("soclover_start_attempt2", { p_code: code, p_board_id: currentBoard.id })
    if (error) throw new Error(error.message)
    nudgeSync()
    await loadState()
  }

  async function onReadyNextBoard() {
    if (readying) return
    setReadying(true)

    // Safety timeout: if button is still loading after 2 seconds, force update
    const timeoutId = setTimeout(() => {
      setGame(prev => ({
        ...prev,
        ready_player_ids: [...new Set([...(prev.ready_player_ids || []), myPlayerId])]
      }))
      setReadying(false)
    }, 2000)

    try {
      const { error } = await supabase.rpc("soclover_mark_ready", { p_code: code, p_player_id: myPlayerId })

      clearTimeout(timeoutId)

      if (error) throw new Error(error.message)
      nudgeSync()

      // Optimistically update local state
      setGame(prev => ({
        ...prev,
        ready_player_ids: [...new Set([...(prev.ready_player_ids || []), myPlayerId])],
      }))

      // Reset readying so the guard doesn't block future clicks
      setReadying(false)
    } catch (err) {
      clearTimeout(timeoutId)
      console.error('[READY NEXT BOARD ERROR]', err)
      setReadying(false)
      throw err
    }
  }

  function rotateBoardCW() {
    if (boardAnimating.current) return
    const el = boardRef.current
    if (!el) return
    boardAnimating.current = true
    el.style.transition = "transform 0.4s ease"
    el.style.transform = "rotate(90deg)"
    setTimeout(() => {
      el.style.transition = "none"
      el.style.transform = "rotate(0deg)"
      setBoardRotation(r => {
        const next = (r + 1) % 4
        // Update ref immediately so sync effect won't double-rotate
        prevRemoteRotationRef.current = next
        persistBoard({ board_rotation: next })
        return next
      })
      requestAnimationFrame(() => { boardAnimating.current = false })
    }, 400)
  }

  // Sync rotation animation from database changes (when other players rotate)
  const prevRemoteRotationRef = useRef(null)
  useEffect(() => {
    if (!currentBoard) { prevRemoteRotationRef.current = null; return }
    const remoteRot = currentBoard.board_rotation ?? 0

    // First load - just set it without animation
    if (prevRemoteRotationRef.current === null) {
      prevRemoteRotationRef.current = remoteRot
      setBoardRotation(remoteRot)
      return
    }

    // If remote rotation changed and is different from local, animate
    if (remoteRot !== prevRemoteRotationRef.current) {
      prevRemoteRotationRef.current = remoteRot

      if (boardAnimating.current) return
      const el = boardRef.current
      if (!el) { setBoardRotation(remoteRot); return }

      boardAnimating.current = true
      el.style.transition = "transform 0.4s ease"
      el.style.transform = "rotate(90deg)"
      setTimeout(() => {
        el.style.transition = "none"
        el.style.transform = "rotate(0deg)"
        setBoardRotation(remoteRot)
        requestAnimationFrame(() => { boardAnimating.current = false })
      }, 400)
    }
  }, [currentBoard?.board_rotation])

  async function onPlayAgain() {
    await supabase.rpc("soclover_play_again", { p_code: code })
    clueInitRef.current = false
    guessInitRef.current = null
    setGuessResult(null)
    setReadying(false)
    await loadState()
  }


  if (isIdle) {
    return <IdleGateModal colors={POKE_COLORS} />
  }
  if (loading) {
    return (
      <>
      <div style={{ minHeight: "100dvh", background: BG, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: WHITE, fontSize: 18, fontWeight: 700 }}>Loading…</div>
      </div>
        {pokeSystemNode()}
      </>
    )
  }

  if (!me) {
    return (
      <>
      <div style={{ minHeight: "100dvh", background: BG, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: WHITE, fontSize: 18, fontWeight: 700, textAlign: "center", padding: 24 }}>
          You haven&apos;t joined this game.<br />
          <a href={`/${code}`} style={{ color: ACCENT }}>Back to lobby</a>
        </div>
      </div>
        {pokeSystemNode()}
      </>
    )
  }

  // Optional clue-writing timer — edge-to-edge depleting bar, same pattern as HearingVoices
  function clueTimerBar() {
    if (!game.timer_seconds || game.phase !== "clue_writing" || !game.clue_writing_started_at) return null
    const clockMs = game.paused && game.paused_at ? new Date(game.paused_at).getTime() : now
    const elapsedSec = (clockMs - new Date(game.clue_writing_started_at).getTime()) / 1000
    const barFrac = Math.max(0, Math.min(1, 1 - elapsedSec / game.timer_seconds))
    return (
      <div style={{ flexShrink: 0, height: 10, background: barFrac > 0.3 ? "rgba(251, 223, 84, 0.15)" : "hsla(0, 80%, 55%, 0.15)" }}>
        <div style={{
          height: "100%",
          width: `${barFrac * 100}%`,
          background: barFrac > 0.3 ? "#FBDF54" : "hsl(0, 80%, 55%)",
          transition: "width 0.2s linear, background 300ms ease",
        }} />
      </div>
    )
  }

  // ── PHASE: clue_writing ──────────────────────────────────────────────────
  if (game.phase === "clue_writing") {
    const submitted = myBoard?.status === "submitted"
    const submittedCount = players.filter(p => p.clues_submitted).length
    const totalCount = players.length

    if (submitted) {
      return (
        <div style={{ height: "100dvh", overflow: "hidden", background: BG, display: "flex", flexDirection: "column" }}>
          <StatusBar dark={COOL_DARK} label="WRITING CLUES" />
          {clueTimerBar()}
          <div style={{ flex: 1, minHeight: 0, overflow: "auto", WebkitOverflowScrolling: "touch", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: `24px 24px ${BOTTOM_PAD}`, gap: SPACE.md, color: WHITE }}>
            <div style={{ fontSize: 40 }}>⏳</div>
            <div style={{ fontSize: 22, fontWeight: 900 }}>
              {submittedCount} / {totalCount} ready
            </div>
            <div style={{ fontSize: 16, color: MUTED }}>Waiting for everyone to submit their clues…</div>
            <WaitingList
              players={players.map(p => {
                const onlinePlayerIds = new Set(
                  Object.values(presenceState).flatMap(presences => presences.map(pr => pr.playerId))
                )
                const presenceReady = Object.keys(presenceState).length > 0
                return {
                  name: p.name,
                  done: !!p.clues_submitted,
                  typing: typingPlayerIds.has(p.id),
                  away: presenceReady && p.id !== myPlayerId && !onlinePlayerIds.has(p.id),
                }
              })}
              myName={me?.name}
              colors={{ mid: MID_DARK }}
              onPoke={sendInlinePoke}
              cooldownActive={pokeCooldownActive}
              pokeJustSent={pokeJustSent}
            />
          </div>
        </div>
      )
    }

    return (
      <>
      <div style={{ height: "100dvh", overflow: "hidden", background: BG, display: "flex", flexDirection: "column" }}>
        <StatusBar dark={COOL_DARK} label="ARRANGE YOUR BOARD" />
        {clueTimerBar()}

        <div style={{ flex: 1, minHeight: 0, overflow: "auto", WebkitOverflowScrolling: "touch", padding: `0 0 ${BOTTOM_PAD}`, display: "flex", flexDirection: "column", alignItems: "center", gap: GAP.result }}>
          <CloverBoard
            slots={localSlots}
            clues={localClues}
            interactive
            boardRotation={boardRotation}
            boardRef={boardRef}
            onSlotPointerDown={(e, slotName) => {
              if (!localSlots[slotName]) return
              startDrag(e, localSlots[slotName].cardIndex, "slot", slotName, localSlots[slotName].rotation)
            }}
            onSlotRotate={onWritingSlotRotate}
            showClues={true}
            onClueChange={onClueChange}
            lockedSlots={new Set()}
            highlightSlots={{}}
            CARD_SIZE={CARD_SIZE}
            LEAF_SIZE={LEAF_SIZE}
            hidingSlots={hidingSlots}
          />
          <button
            onClick={rotateBoardCW}
            style={{ background: COOL_DARK, color: WHITE, fontSize: 18, fontWeight: 700, padding: "8px 20px" }}
          >↻ Rotate</button>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            {localPool.map(idx => (
              <PoolCard
                key={idx}
                cardIndex={idx}
                rotation={localPoolRotations[idx] ?? 0}
                size={CARD_SIZE}
                onPointerDown={(e, ci) => startDrag(e, ci, "pool", null, localPoolRotations[ci] ?? 0)}
                onRotate={ci => setLocalPoolRotations(prev => ({ ...prev, [ci]: rotateCW(prev[ci] ?? 0) }))}
              />
            ))}
            {localPool.length === 0 && (
              <div style={{ fontSize: 13, color: MUTED }}>All cards placed</div>
            )}
          </div>

          {!!clueError && (
            <div style={{ background: "#ef4444", color: WHITE, padding: "10px 16px", fontSize: 14, fontWeight: 700, width: "100%", maxWidth: 400, textAlign: "center" }}>
              {clueError}
            </div>
          )}
        </div>

        <DragOverlay dragCard={dragCard} dragPos={dragPos} cs={CARD_SIZE} boardRotation={boardRotation} />
        {swapAnim && swapAnim.map((s, i) => <SwapCard key={i} cs={CARD_SIZE} {...s} boardRotation={boardRotation} />)}
      </div>
        {pokeSystemNode(
          <FooterButton key="submit-clues" onClick={onSubmitClues} disabled={!allSlotsFilled || !allCluesFilled} nudge={nudgeClues} bg={ACCENT} textColor="#000">
            {!allSlotsFilled ? "Fill all 4 slots" : !allCluesFilled ? "Write all 4 clues" : "Submit My Board"}
          </FooterButton>
        )}
      </>
    )
  }

  // ── PHASE: guessing ──────────────────────────────────────────────────────
  if (game.phase === "guessing" && currentBoard) {
    const boardOwner  = playerMap[currentBoard.player_id]
    const guesser     = playerMap[currentBoard.guesser_id]
    const amGuesser   = myPlayerId === currentBoard.guesser_id
    const amOwner     = myPlayerId === currentBoard.player_id
    const boardNum    = (game.current_board_index ?? 0) + 1
    const totalBoards = game.player_order?.length ?? 0
    const attempt     = currentBoard.attempt ?? 1
    const lockedSlots = new Set(currentBoard.correct_slots_attempt1 ?? [])
    const readyCount  = (game.ready_player_ids ?? []).length
    const alreadyReady = (game.ready_player_ids ?? []).includes(myPlayerId)

    if (currentBoard.status === "scoring1") {
      const highlightSlots = {}
      SLOT_NAMES.forEach(s => { highlightSlots[s] = lockedSlots.has(s) ? "correct" : "wrong" })

      return (
        <>
        <div style={{ height: "100dvh", overflow: "hidden", background: BG, display: "flex", flexDirection: "column" }}>
          <StatusBar
            dark={COOL_DARK}
            label={`Round ${boardNum} / ${totalBoards} — ${boardOwner?.name ?? ""}'s board`}
          />
          <div style={{ flex: 1, minHeight: 0, overflow: "auto", WebkitOverflowScrolling: "touch", padding: `16px 16px ${BOTTOM_PAD}`, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: WHITE, textAlign: "center" }}>
              {amGuesser ? (
                <>
                  <span style={{ background: ACCENT, color: "#000", padding: "3px 8px", fontWeight: 900 }}>
                    You
                  </span>
                  {" are placing cards"}
                </>
              ) : (
                <>
                  <span style={{ background: ACCENT, color: "#000", padding: "3px 8px", fontWeight: 900 }}>
                    {guesser?.name ?? "Guesser"}
                  </span>
                  {" is placing cards"}
                </>
              )}
            </div>
            <div style={{ fontSize: 17, fontWeight: 900, color: WHITE }}>
              {lockedSlots.size} / 4 correct — attempt 2 coming up
            </div>
            <CloverBoard slots={currentBoard.guess_slots ?? {}} clues={currentBoard.clues ?? {}} interactive={false} boardRotation={boardRotation} showClues={false} lockedSlots={lockedSlots} highlightSlots={highlightSlots} CARD_SIZE={CARD_SIZE} LEAF_SIZE={LEAF_SIZE} hidingSlots={new Set()} />
          </div>
        </div>
          {pokeSystemNode(amGuesser ? (
            <FooterButton key="continue-attempt2" onClick={onContinueAttempt2} bg={ACCENT} textColor="#000">
              Continue to Attempt 2 →
            </FooterButton>
          ) : null)}
        </>
      )
    }

    if (currentBoard.status === "complete") {
      const pts     = currentBoard.points_earned ?? 0
      const perfect = pts === 5
      const highlightSlots = {}
      SLOT_NAMES.forEach(s => {
        const g = currentBoard.guess_slots?.[s]
        const a = currentBoard.slots?.[s]
        highlightSlots[s] = (g && a && g.cardIndex === a.cardIndex && g.rotation === a.rotation) ? "correct" : "wrong"
      })

      return (
        <>
        <div style={{ height: "100dvh", overflow: "hidden", background: BG, display: "flex", flexDirection: "column" }}>
          <StatusBar dark={COOL_DARK} label={`Round ${boardNum} / ${totalBoards} — ${boardOwner?.name ?? ""}'s board`} />
          <div style={{ flex: 1, minHeight: 0, overflow: "auto", WebkitOverflowScrolling: "touch", padding: `16px 16px ${BOTTOM_PAD}`, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 48, marginBottom: 4 }}>{perfect ? "🎉" : pts >= 3 ? "✨" : "💪"}</div>
              <div style={{ fontSize: 28, fontWeight: 900, color: ACCENT }}>{pts} point{pts !== 1 ? "s" : ""}</div>
              {perfect && <div style={{ fontSize: 14, fontWeight: 700, color: WHITE, marginTop: 4 }}>Perfect round! +1 bonus</div>}
            </div>
            <CloverBoard slots={currentBoard.slots ?? {}} clues={currentBoard.clues ?? {}} interactive={false} boardRotation={boardRotation} showClues={false} lockedSlots={new Set(SLOT_NAMES)} highlightSlots={highlightSlots} CARD_SIZE={CARD_SIZE} LEAF_SIZE={LEAF_SIZE} hidingSlots={new Set()} />
            <div style={{ fontSize: 14, color: MUTED }}>Correct board — owned by {boardOwner?.name}</div>
            <div style={{ fontSize: 14, color: MUTED, textAlign: "center" }}>{readyCount} / {players.length} ready to continue</div>
          </div>
        </div>
          {pokeSystemNode(
            <FooterButton onClick={onReadyNextBoard} disabled={alreadyReady} loading={alreadyReady ? false : undefined} bg={alreadyReady ? MID_DARK : ACCENT} textColor={alreadyReady ? WHITE : "#000"}>
              {alreadyReady ? "Waiting for others…" : "Next Board →"}
            </FooterButton>
          )}
        </>
      )
    }

    // Active guessing
    const fifthCardOn = game?.fifth_card_enabled ?? false
    const spectatorSlots = amGuesser ? guessSlots : (currentBoard.guess_slots ?? {})
    const displayBoardRotation = boardRotation
    // Spectator pool: cards from dealt set (+ decoy if fifth card on) that aren't placed
    const spectatorPlacedIndices = new Set(
      Object.values(currentBoard.guess_slots ?? {}).map(s => s?.cardIndex).filter(x => x != null)
    )
    const baseCardPool = fifthCardOn
      ? [...currentBoard.dealt_card_indices, currentBoard.decoy_card_index]
      : [...currentBoard.dealt_card_indices]
    const spectatorPool = baseCardPool.filter(i => !spectatorPlacedIndices.has(i))
    const poolToShow = amGuesser ? guessPool : spectatorPool
    const totalCards = fifthCardOn ? 5 : 4

    return (
      <>
      <div style={{ height: "100dvh", overflow: "hidden", background: BG, display: "flex", flexDirection: "column" }}>
        <StatusBar
          dark={COOL_DARK}
          label={`Round ${boardNum} / ${totalBoards} — ${boardOwner?.name ?? ""}'s board`}
        />

        <div style={{ flex: 1, minHeight: 0, overflow: "auto", WebkitOverflowScrolling: "touch", padding: `12px 0 ${BOTTOM_PAD}`, display: "flex", flexDirection: "column", alignItems: "center", gap: GAP.result }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: WHITE, textAlign: "center" }}>
            {amGuesser ? (
              <>
                <span style={{ background: ACCENT, color: "#000", padding: "3px 8px", fontWeight: 900 }}>
                  You
                </span>
                {" are placing cards"}
              </>
            ) : (
              <>
                <span style={{ background: ACCENT, color: "#000", padding: "3px 8px", fontWeight: 900 }}>
                  {guesser?.name ?? "Guesser"}
                </span>
                {" is placing cards"}
              </>
            )}
          </div>

          <CloverBoard
            slots={spectatorSlots}
            clues={currentBoard.clues ?? {}}
            interactive={amGuesser}
            boardRotation={displayBoardRotation}
            boardRef={boardRef}
            onSlotPointerDown={amGuesser ? (e, slotName) => {
              if (lockedSlots.has(slotName) || !guessSlots[slotName]) return
              startDrag(e, guessSlots[slotName].cardIndex, "slot", slotName, guessSlots[slotName].rotation)
            } : undefined}
            onSlotRotate={amGuesser ? onGuessSlotRotate : undefined}
            showClues={false}
            lockedSlots={lockedSlots}
            highlightSlots={{}}
            CARD_SIZE={CARD_SIZE}
            LEAF_SIZE={LEAF_SIZE}
            hidingSlots={hidingSlots}
          />
          {amGuesser && (
            <button
              onClick={rotateBoardCW}
              style={{ background: COOL_DARK, color: WHITE, fontSize: 18, fontWeight: 700, padding: "8px 20px" }}
            >↻ Rotate</button>
          )}

          {poolToShow.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {poolToShow.map(idx => (
                <PoolCard
                  key={idx} cardIndex={idx} size={CARD_SIZE}
                  rotation={amGuesser ? (guessPoolRotations[idx] ?? 0) : 0}
                  onPointerDown={amGuesser ? (e, ci) => startDrag(e, ci, "pool", null, guessPoolRotations[ci] ?? 0) : undefined}
                  onRotate={amGuesser ? (ci => setGuessPoolRotations(prev => ({ ...prev, [ci]: rotateCW(prev[ci] ?? 0) }))) : undefined}
                />
              ))}
            </div>
          )}
        </div>

        <DragOverlay dragCard={dragCard} dragPos={dragPos} cs={CARD_SIZE} boardRotation={displayBoardRotation} />
        {swapAnim && swapAnim.map((s, i) => <SwapCard key={i} cs={CARD_SIZE} {...s} boardRotation={displayBoardRotation} />)}
      </div>
        {pokeSystemNode(amGuesser ? (
          <FooterButton key={`submit-guess-${attempt}`} onClick={onSubmitGuess} disabled={!allGuessFilled} bg={ACCENT} textColor="#000">
            {!allGuessFilled ? `Place all ${4 - SLOT_NAMES.filter(s => guessSlots[s]).length} remaining` : `Submit Guess${attempt === 2 ? " (2)" : ""}`}
          </FooterButton>
        ) : null)}
      </>
    )
  }

  // ── PHASE: finished ──────────────────────────────────────────────────────
  if (game.phase === "finished") {
    const totalPts = boards.reduce((sum, b) => sum + (b.points_earned ?? 0), 0)
    const maxPts   = (game.player_order?.length ?? 0) * 5

    return (
      <>
      <div style={{ height: "100dvh", overflow: "hidden", background: BG, display: "flex", flexDirection: "column", animation: "endGameIn 300ms ease-out both" }}>
        <StatusBar dark={COOL_DARK} label="FINAL SCORE" />
        <div style={{ flex: 1, minHeight: 0, overflow: "auto", WebkitOverflowScrolling: "touch", padding: `24px 16px ${BOTTOM_PAD}`, display: "flex", flexDirection: "column", alignItems: "center", gap: GAP.section, width: "100%" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 56, marginBottom: 8 }}>🍀</div>
            <div style={{ fontSize: 48, fontWeight: 900, color: ACCENT }}>{totalPts}</div>
            <div style={{ fontSize: 18, color: MUTED }}>out of {maxPts} possible points</div>
          </div>

          <div style={{ width: "100%", maxWidth: 360 }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: "rgba(255,255,255,0.85)", marginBottom: 8 }}>Board Results</div>
            <div style={{ display: "flex", flexDirection: "column", gap: GAP.card }}>
              {(game.player_order ?? []).map((pid, i) => {
                const board = boards.find(b => b.player_id === pid)
                const owner = playerMap[pid]
                const pts   = board?.points_earned ?? 0
                const guesserP = playerMap[board?.guesser_id]
                return (
                  <div key={pid} style={{ display: "flex" }}>
                    <div style={{ width: 48, background: COOL_DARK, display: "flex", alignItems: "center", justifyContent: "center", padding: "12px 0", fontSize: 16, fontWeight: 900, color: WHITE }}>{i + 1}</div>
                    <div style={{ flex: 1, background: MID_DARK, padding: "12px 14px" }}>
                      <div style={{ fontSize: 16, fontWeight: 700, color: WHITE }}>{owner?.name ?? "?"}</div>
                      <div style={{ fontSize: 12, color: MUTED }}>Guessed by {guesserP?.name ?? "?"} · <span style={{ color: pts === 5 ? "#22c55e" : pts >= 3 ? ACCENT : WHITE, fontWeight: 700 }}>{pts} pt{pts !== 1 ? "s" : ""}</span></div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div style={{ width: "100%", maxWidth: 360, marginTop: 8, display: "flex", flexDirection: "column", gap: 10 }}>
            <button
              onClick={async () => {
                if (game.replay_code) { router.push(`/${game.replay_code}`); return }
                const { data, error } = await supabase.rpc("soclover_create_replay", { p_code: code })
                if (error) { alert(error.message); return }
                nudgeSync()
                router.push(`/${data}`)
              }}
              style={{ background: ACCENT, color: "#000", fontSize: 16, fontWeight: 900, padding: "14px 24px", width: "100%", border: "none", cursor: "pointer" }}>
              Play Again
            </button>
            <a href="https://games.jackbrannen.com"
              style={{ display: "block", background: "rgba(255,255,255,0.15)", color: "white", fontSize: 16, fontWeight: 700, padding: "14px 24px", width: "100%", textAlign: "center", textDecoration: "none" }}>
              Play Another Game
            </a>
          </div>
        </div>
      </div>
        {pokeSystemNode()}
      </>
    )
  }

  return (
    <>
    <div style={{ minHeight: "100dvh", background: BG, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ color: WHITE, fontSize: 16, fontWeight: 700 }}>Setting up…</div>
    </div>
      {pokeSystemNode()}
    </>
  )
}

// ─── Shared components ────────────────────────────────────────────────────────
// StatusBar removed - now using shared StatusBar component

function DragOverlay({ dragCard, dragPos, cs, boardRotation = 0 }) {
  if (!dragCard || !dragPos) return null
  const size = cs ?? 100
  return (
    <div style={{
      position: "fixed",
      left: dragPos.x - size / 2,
      top: dragPos.y - size / 2,
      width: size, height: size,
      zIndex: 9999, pointerEvents: "none",
      transform: "scale(1.08) rotate(2deg)",
      boxShadow: "0 10px 32px rgba(0,0,0,0.45)",
    }}>
      <CardFace words={CARDS[dragCard.cardIndex]} rotation={dragCard.rotation} boardRotation={boardRotation} size={size} />
    </div>
  )
}

function SwapCard({ cardIndex, rotation, fromX, fromY, toX, toY, cs, boardRotation = 0, slotName }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.transition = "none"
    el.style.transform = `translate(${fromX}px, ${fromY}px)`
    el.getBoundingClientRect()
    requestAnimationFrame(() => {
      el.style.transition = "transform 0.32s cubic-bezier(0.34, 1.5, 0.64, 1)"
      el.style.transform = `translate(${toX}px, ${toY}px)`
    })
  }, [])
  const activeEdges = slotName ? (SLOT_ACTIVE_EDGES[slotName] || []) : []
  return (
    <div ref={ref} style={{ position: "fixed", top: 0, left: 0, width: cs, height: cs, zIndex: 9998, pointerEvents: "none", boxShadow: "0 8px 28px rgba(0,0,0,0.45)", willChange: "transform" }}>
      <CardFace words={CARDS[cardIndex]} rotation={rotation} boardRotation={boardRotation} size={cs} activeEdges={activeEdges} />
    </div>
  )
}

function shuffleArr(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
