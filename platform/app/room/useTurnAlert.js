// A short ping, a buzz (Android; iPhones don't let websites vibrate) and a
// flash of the turn line when it becomes your turn, and again when your
// own clock runs out. "Your turn" is a phase that waits on you and at most
// one other (Word Birds' two competitors), not a step everyone does at once
// (those show the waiting list) or a whole side guessing together.
import { useEffect, useRef } from "react"
import { playPing } from "../components/Notifications.jsx"

function alertMe(quiet) {
  if (!quiet) playPing()
  if (navigator.vibrate) navigator.vibrate([60, 40, 60])
  const root = document.documentElement
  root.removeAttribute("data-jg-alert")
  void root.offsetWidth // restart the flash if one is still running
  root.setAttribute("data-jg-alert", "")
  setTimeout(() => root.removeAttribute("data-jg-alert"), 1000)
}

function myTurn(view) {
  if (!view?.me || view.phase !== "playing" || view.waitingShown || view.pause) return false
  const pending = (view.waiting ?? []).filter(w => !w.done)
  return pending.length <= 2 && pending.some(w => w.id === view.me)
}

// `quiet`: the game has asked for no sound (def.quiet).
export function useTurnAlert(view, serverNow, quiet = false) {
  const mine = myTurn(view)
  const was = useRef(mine)
  useEffect(() => {
    if (mine && !was.current) alertMe(quiet)
    was.current = mine
  }, [mine])

  // Time's up on a clock that's running while it's your turn.
  const due = mine ? Object.values(view.timers ?? {}).map(t => t.endsAt).filter(e => e != null).sort((a, b) => a - b)[0] : null
  useEffect(() => {
    if (due == null) return
    const t = setTimeout(() => alertMe(quiet), Math.max(0, due - serverNow()))
    return () => clearTimeout(t)
  }, [due])
}
