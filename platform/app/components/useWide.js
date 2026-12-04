// True while the window is wider than the content column (an iPad, a
// laptop): the column then has space either side of it, so a screen can
// show something whole instead of cropped to a phone's edges.
import { useEffect, useState } from "react"
import { COLUMN } from "./styles.js"

const QUERY = `(min-width: ${COLUMN + 1}px)`

export function useWide() {
  const [wide, setWide] = useState(() => typeof window !== "undefined" && window.matchMedia(QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia(QUERY)
    const on = () => setWide(mq.matches)
    on()
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])
  return wide
}
