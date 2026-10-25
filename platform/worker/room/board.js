// The shared drag board's one move (SPEC 8.7): a chip goes from the tray or
// a slot onto a slot, or back to the tray. Dropping on a filled slot swaps:
// the chip already there goes where the dragged one came from. `from` is
// where the phone saw the chip when the drag started; if it has moved since,
// someone else dropped first and this drop is refused (first drop wins).
//
// Returns the new board, or throws a message. `refuse(chip, slot)` is the
// game's rule for a chip that may not sit in a slot (Overboard: your own
// question); it returns a message or null.

export const where = (board, chip) => {
  const i = board.indexOf(chip)
  return i === -1 ? null : i
}

export function moveChip(board, { chip, to, from }, { chips, refuse = () => null }) {
  if (!chips.includes(chip)) throw new Error("That card isn't on this board.")
  if (to !== null && !(Number.isInteger(to) && to >= 0 && to < board.length)) throw new Error("That's not a spot on the board.")
  const at = where(board, chip)
  if (from !== undefined && from !== at) throw new Error("Someone else just moved that one.")
  if (to === at) return board
  const next = board.slice()
  if (to === null) {
    next[at] = null
    return next
  }
  const no = refuse(chip, to)
  if (no) throw new Error(no)
  const displaced = next[to]
  if (displaced != null && at !== null) {
    const back = refuse(displaced, at)
    if (back) throw new Error(back)
  }
  if (at !== null) next[at] = displaced ?? null
  next[to] = chip
  return next
}
