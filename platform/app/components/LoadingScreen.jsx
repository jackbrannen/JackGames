// The one loading screen: the game's background, and a small "Loading…"
// only after half a second, so a quick connect doesn't flash it.
import { useEffect, useState } from "react"
import { FONT_SIZE, FONT_WEIGHT } from "./styles.js"
import { alpha, MUTED } from "../theme.js"

export const LOADING_DELAY_MS = 500

export default function LoadingScreen({ theme }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShow(true), LOADING_DELAY_MS)
    return () => clearTimeout(t)
  }, [])
  return (
    <div data-testid="loading" style={{ minHeight: "100dvh", background: theme.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {show && <p style={{ color: alpha(theme.ink, MUTED), fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold }}>Loading…</p>}
    </div>
  )
}
