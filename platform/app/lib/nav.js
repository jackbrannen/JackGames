// Tiny router: the app has three kinds of page (hub, game home, room), all
// driven by location.pathname.
import { useEffect, useState } from "react"

const listeners = new Set()

export function navigate(to, { replace = false } = {}) {
  if (to === location.pathname) return
  if (replace) history.replaceState(null, "", to)
  else history.pushState(null, "", to)
  for (const fn of listeners) fn(location.pathname)
}

export function usePath() {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    const onPop = () => setPath(location.pathname)
    listeners.add(setPath)
    window.addEventListener("popstate", onPop)
    return () => { listeners.delete(setPath); window.removeEventListener("popstate", onPop) }
  }, [])
  return path
}
