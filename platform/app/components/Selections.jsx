// Tap-to-vote list (SPEC 9.5.2), built from the shared pick rows: tap to
// pick (✓ at the start, accent color), tap again to undo. Your own item
// sits last and can't be picked (a tap flashes "you can't vote for
// yourself"). Optional thumbs-up likes at the right edge, separate from
// the vote.
import { useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { PickRow } from "./kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, RED } from "./styles.js"

export function ThumbsUpIcon({ filled, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} aria-hidden="true">
      <path
        d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3v11z"
        stroke="currentColor" strokeWidth={filled ? 0 : 1.75} strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  )
}

export default function Selections({
  options = [], selectedId = null, onSelect, onDeselect, disabled = false,
  mineLabel = "Your answer: you can't vote for yourself",
  likes = null, // { counts: { [id]: n }, mine: Set, onToggle(id) }
  tags = null,  // { [id]: "2 votes" }, a small note after an option's text
}) {
  const { theme } = useRoomCtx()
  const [flashId, setFlashId] = useState(null)
  const sorted = [...options].sort((a, b) => (a.isMine ? 1 : 0) - (b.isMine ? 1 : 0))

  function tap(opt) {
    if (opt.isMine) {
      setFlashId(opt.id)
      setTimeout(() => setFlashId(null), 1200)
      return
    }
    if (disabled) return
    if (selectedId === opt.id) onDeselect?.()
    else onSelect?.(opt.id)
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {sorted.map(opt => {
        const liked = likes?.mine.has(opt.id)
        const likeCount = likes?.counts[opt.id] ?? 0
        return (
          <div key={opt.id}>
            <div style={{ display: "flex", alignItems: "stretch", gap: 8 }}>
              <div style={{ flex: 1, minWidth: 0, display: "flex", opacity: opt.isMine ? OPACITY.muted : 1 }}>
                <PickRow selected={selectedId === opt.id} onClick={() => tap(opt)} disabled={disabled && !opt.isMine} tag={[opt.isMine && "your answer", tags?.[opt.id]].filter(Boolean).join(" · ") || null}>
                  {opt.text}
                </PickRow>
              </div>
              {likes && (
                <button onClick={() => !opt.isMine && likes.onToggle(opt.id)} disabled={opt.isMine} aria-label={opt.isMine ? "Likes on your answer" : liked ? "Unlike" : "Like"}
                  style={{ background: "transparent", color: liked ? theme.nameInk : theme.ink, opacity: liked ? 1 : OPACITY.muted, padding: "0 2px", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, minWidth: 28 }}>
                  <ThumbsUpIcon filled={liked} size={22} />
                  {likeCount > 0 && <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold }}>{likeCount}</span>}
                </button>
              )}
            </div>
            {opt.isMine && flashId === opt.id && (
              <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, color: RED, marginTop: 4 }}>{mineLabel}</div>
            )}
          </div>
        )
      })}
    </div>
  )
}
