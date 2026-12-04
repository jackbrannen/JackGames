"use client"
/*
  EndGame — post-game final scores screen
  ─────────────────────────────────────────
  Shows "Game Over", final player scores sorted with winner(s) highlighted,
  Play Again and Play Another Game buttons. Accepts optional slots for
  content above the score list (e.g. team winner banner) and below the
  buttons (e.g. Fishbowl's full clue list).

  Props:
    players        { id, name, score, likeCount? }[]
                     — sorted descending by score; winner = max score; likeCount
                     (omit to hide) shows a thumbs-up count outside each row
    myPlayerId     string | null           — highlights "you" label on the player's own row
    onPlayAgain    fn                      — called when Play Again is tapped
    onPlayAnotherGame fn                   — called when Play Another Game is tapped
    result         string                  — the big result line under "Game Over" ("Girls win!").
                                             Omit it and a scored game derives one from players
                                             ("Ana wins!", "Ana and Bo tie!"); team games pass it.
    aboveScores    ReactNode               — optional content between "Game Over" and the score list
    belowButtons   ReactNode               — optional content below the two action buttons
    bottomPad      string                  — paddingBottom for the scrollable area (e.g. BOTTOM_PAD)
    colors         {
                     yellow,  // winner badge + accent
                     wl,      // non-winner score badge + secondary button bg
                   }

  Usage (GameOfWhat):
    <EndGame
      players={finalPlayers}
      myPlayerId={myPlayerId}
      onPlayAgain={resetGame}
      onPlayAnotherGame={() => setShowGameModal(true)}
      bottomPad={BOTTOM_PAD}
      colors={{ yellow: YELLOW, wl: WARM_LIGHT }}
    />
*/

import { ThumbsUpIcon } from "./Selections"

function LikeBadge({ count }) {
  const liked = count > 0
  return (
    <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, color: liked ? "#FBDF54" : "rgba(255,255,255,0.4)" }}>
      <ThumbsUpIcon filled={liked} size={16} />
      <span style={{ fontSize: 13, fontWeight: 700 }}>{count}</span>
    </div>
  )
}

export default function EndGame({
  result,
  players = [],
  myPlayerId = null,
  onPlayAgain,
  onPlayAnotherGame,
  aboveScores,
  belowButtons,
  bottomPad = "40px",
  colors = {},
  scoreTextColor = "white",  // non-winner score badge number — override when wl isn't dark enough for white
  linkBg = "rgba(255,255,255,0.15)",   // "Play Another Game" link background
  linkTextColor = "white",             // "Play Another Game" link text — override alongside linkBg
}) {
  const { yellow = "#FBDF54", wl = "rgba(255,255,255,0.15)" } = colors

  const topScore = players[0]?.score ?? 0
  const isTie = players.filter(p => p.score === topScore).length > 1
  const winners = players.filter(p => p.score === topScore)
  const names = winners.map(p => p.name)
  const autoResult = !players.length ? null
    : winners.length === 1 ? `${names[0]} wins!`
    : winners.length === players.length ? "It's a tie!"
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} tie!`
  const resultLine = result ?? autoResult

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "40px 24px", paddingBottom: bottomPad, animation: "endGameIn 300ms ease-out both" }}>
      <div style={{ fontSize: "clamp(56px, 16vw, 88px)", fontWeight: 900, lineHeight: 0.9, marginBottom: 32 }}>
        Game<br />Over
      </div>
      {resultLine && (
        <div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1.15, marginTop: -12, marginBottom: 28 }}>{resultLine}</div>
      )}

      {aboveScores}

      {players.length > 0 && (<>
      <div style={{ fontSize: 17, fontWeight: 800, color: "rgba(255,255,255,0.85)", marginBottom: 16 }}>
        Final Scores
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {players.map(p => {
          const isWinner = p.score === topScore
          return (
            <div key={p.id} style={{ display: "flex" }}>
              <div style={{
                padding: "13px 0", minWidth: 48, flexShrink: 0,
                background: isWinner ? yellow : wl,
                fontSize: 18, fontWeight: 900, color: isWinner ? "#000" : scoreTextColor,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                {p.score}
              </div>
              <div style={{
                padding: "13px 16px", flex: 1,
                background: isWinner ? "rgba(251, 223, 84, 0.15)" : "rgba(255,255,255,0.08)",
                display: "flex", alignItems: "center", justifyContent: "space-between",
              }}>
                <div style={{ fontSize: 17, fontWeight: 700 }}>
                  {p.name}
                  {myPlayerId === p.id && <span style={{ fontSize: 12, opacity: 0.65, marginLeft: 6 }}>you</span>}
                </div>
                {isWinner && (
                  <span style={{ fontSize: 11, fontWeight: 800, color: yellow, textTransform: "uppercase", letterSpacing: "0.1em" }}>
                    {isTie ? "Tied" : "Winner"}
                  </span>
                )}
              </div>
              {p.likeCount !== undefined && <div style={{ marginLeft: 8, display: "flex", alignItems: "center" }}><LikeBadge count={p.likeCount} /></div>}
            </div>
          )
        })}
      </div>
      </>)}

      <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 10 }}>
        {onPlayAgain && (
          <button
            onClick={onPlayAgain}
            style={{ background: yellow, color: "#000", fontSize: 16, fontWeight: 900, padding: "14px 24px", width: "100%" }}
          >
            Play Again
          </button>
        )}
        <a
          href="https://games.jackbrannen.com"
          style={{ background: linkBg, color: linkTextColor, fontSize: 16, fontWeight: 700, padding: "14px 24px", width: "100%", display: "block", textAlign: "center", textDecoration: "none" }}
        >
          Play Another Game
        </a>
      </div>

      {belowButtons}
    </div>
  )
}
