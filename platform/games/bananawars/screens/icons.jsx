// The undo and turn buttons' icons, shared with the How to Play screens.

export function UndoIcon({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4L3 9l5 5" />
      <path d="M3 9h11a6 6 0 0 1 0 12H8" />
    </svg>
  )
}

// The strip as it lies now (solid), and an arrow round to where it will go.
export function TurnIcon({ across, size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x={2} y={2} width={20} height={6} rx={1.5} fill={across ? "currentColor" : "none"} strokeDasharray={across ? undefined : "2.5 3"} strokeWidth={1.6} />
      <rect x={2} y={2} width={6} height={20} rx={1.5} fill={across ? "none" : "currentColor"} strokeDasharray={across ? "2.5 3" : undefined} strokeWidth={1.6} />
      <path d="M19 12a8 8 0 0 1-7 7" />
      <path d={across ? "M14.5 16L11.5 19l3 3" : "M16 14.5L19 11.5l3 3"} />
    </svg>
  )
}
