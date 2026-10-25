// Text box that tells the room you're typing (💬 in the waiting list).
// `tint` recolors it ({ bg, ink, placeholder, border }), e.g. Overboard's
// question box taking on the depth color.
import { useReportTyping } from "../room/typing.js"
import { useRoomCtx } from "../room/RoomContext.js"

export default function TextEntry({ value, onChange, placeholder, maxLength = 200, multiline = false, disabled = false, bg, fontSize = 18, onEnter, label, tint }) {
  const { theme } = useRoomCtx()
  const typing = useReportTyping()
  const style = {
    width: "100%", display: "block", background: tint?.bg ?? bg ?? theme.input ?? "#FFFFFF", color: tint?.ink ?? theme.ink,
    fontSize, fontWeight: 600, padding: "14px 16px", resize: "none", opacity: disabled ? 0.65 : 1,
    ...(tint && { border: `2px solid ${tint.border ?? tint.bg}`, "--placeholder": tint.placeholder, transition: "background 200ms ease, color 200ms ease, border-color 200ms ease" }),
  }
  const props = {
    value, placeholder, maxLength, disabled, style, "aria-label": label ?? placeholder,
    onChange: e => { onChange(e.target.value); typing() },
    onKeyDown: e => { if (e.key === "Enter" && !multiline && onEnter) onEnter() },
  }
  return multiline ? <textarea rows={3} {...props} /> : <input type="text" {...props} />
}
