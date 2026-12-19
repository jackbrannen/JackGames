// Dummy Game (SPEC 10.3): pre-fill a form with random ideas from the room.
// Never submits. `key` says which form is showing: null while there's nothing
// to fill, and a new value each time a fresh, empty form appears (a new round,
// the next clue), so it fills once per form. `apply` gets `n` ideas.
// Every text field in every game needs this: tests/crossgame.test.js fails a
// screen that has a TextEntry and no Dummy Game fill.
import { useEffect, useRef } from "react"
import { useRoomCtx } from "./RoomContext.js"

export default function useDummyFill(key, apply, n = 1) {
  const { view, act } = useRoomCtx()
  const filled = useRef(undefined)
  useEffect(() => {
    if (!view.isDummy || !view.me || key == null || filled.current === key) return
    filled.current = key
    Promise.all(Array.from({ length: n }, () => act("idea").then(r => r.idea)))
      .then(ideas => apply(n === 1 ? ideas[0] : ideas))
      .catch(() => {})
  }, [view.isDummy, view.me, key])
}

// A random pick for a choice on a Dummy Game screen (preselected, never sent).
export const dummyPick = (view, options) =>
  view.isDummy && view.me && options.length ? options[Math.floor(Math.random() * options.length)] : null
