// Pieces shared by the Drawful screens.
import { useEffect, useRef } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { imageUrl } from "../../../app/lib/images.js"

export function status(view) {
  const g = view.game
  if (g.phase === "drawing") return { label: "Draw your prompt" }
  return { label: `Drawing ${g.di + 1} of ${g.total}${g.phase === "results" ? " · Results" : ""}` }
}

// The drawing being judged, full width on white.
export function Picture({ id, mb = 20 }) {
  const { view } = useRoomCtx()
  return (
    <div style={{ background: "#FFFFFF", marginBottom: mb, aspectRatio: "1" }}>
      <img data-testid="drawing" src={imageUrl(view.code, id)} alt="The drawing" style={{ width: "100%", height: "100%", display: "block", objectFit: "contain" }} />
    </div>
  )
}

// Dummy Game: prefill a text box with a random idea once (never submitted).
export function useDummyFill(setDraft, when = true) {
  const { view, act } = useRoomCtx()
  const done = useRef(false)
  useEffect(() => {
    if (!view.isDummy || !view.me || !when || done.current) return
    done.current = true
    act("idea").then(({ idea }) => setDraft(idea)).catch(() => {})
  }, [view.isDummy, view.me, when])
}
