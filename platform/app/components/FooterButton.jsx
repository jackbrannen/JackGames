// Action button whose loading state is tied to the room's reply: it shows
// "Loading…" until the reply arrives, then resets either way, so it can
// never stay stuck (the socket gives up on a reply after 10 s). On an error
// the server's message shows as a toast. Disabled while reconnecting.
// Primary uses the game's button colors; `small` is for a two-row footer's
// lower row.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { FONT_SIZE, FONT_WEIGHT } from "./styles.js"

export default function FooterButton({ onClick, variant = "primary", small = false, bg, textColor, disabled = false, style, children }) {
  const { connected, toast, theme } = useRoomCtx()
  const [loading, setLoading] = useState(false)
  const mounted = useRef(true)
  useEffect(() => () => { mounted.current = false }, [])
  const v = variant === "secondary"
    ? { bg: theme.wl, color: theme.onWl, fontWeight: FONT_WEIGHT.bold }
    : { bg: theme.btn, color: theme.btnText, fontWeight: FONT_WEIGHT.black }

  async function handleClick() {
    if (loading || disabled || !connected) return
    setLoading(true)
    try {
      await onClick?.()
    } catch (e) {
      if (mounted.current) toast(e.message)
    }
    if (mounted.current) setLoading(false)
  }

  return (
    <button
      onClick={handleClick}
      disabled={disabled || loading || !connected}
      style={{
        display: "block", width: "100%", flex: 1, minWidth: 0,
        background: bg ?? v.bg, color: textColor ?? v.color,
        fontWeight: v.fontWeight, fontSize: small ? FONT_SIZE.note : FONT_SIZE.bodyLg, padding: "0 8px",
        ...style,
      }}
    >
      {loading ? "Loading…" : children}
    </button>
  )
}
