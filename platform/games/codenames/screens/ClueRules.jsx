// "What clues are allowed?", from the old Codenames clue-rules pop-up.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Modal, ModalButtons } from "../../../app/components/Modal.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, RED } from "../../../app/components/styles.js"

const OK = [
  ["Any one-word clue is allowed."],
  ["Compound words are okay:", ["Words that are always hyphenated (“mother-in-law”)", "Anything commonly treated as one word (“ice cream”)", "Names (“Ariana Grande”)"]],
]
const NO = [
  ["You can't use phrases, sayings or random combos:", ["“lake swimming”", "“chocolate ice cream”", "“under the weather”"], true],
  ["You can't use any words from the board."],
  ["Clues must relate to the meaning of the words on the board, not their position, spelling, etc."],
  ["You can't add commentary, like “Only Sarah will get this” or “this one is a stretch”."],
]

function Rule({ mark, color, text, list, struck }) {
  return (
    <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
      <span style={{ fontSize: FONT_SIZE.heading, color, fontWeight: FONT_WEIGHT.black, flexShrink: 0 }}>{mark}</span>
      <div>
        <div style={{ fontSize: FONT_SIZE.note, fontWeight: FONT_WEIGHT.bold, lineHeight: 1.5 }}>{text}</div>
        {list && (
          <ul style={{ paddingLeft: 18, marginTop: 4, fontSize: FONT_SIZE.small, lineHeight: 1.7, opacity: OPACITY.moderate }}>
            {list.map(l => <li key={l}>{struck ? <s>{l}</s> : l}</li>)}
          </ul>
        )}
      </div>
    </div>
  )
}

export default function ClueRules({ onClose }) {
  const { theme } = useRoomCtx()
  return (
    <Modal theme={theme} onClose={onClose} title="What clues are allowed?" zIndex={200} testId="clue-rules">
      {OK.map(([text, list]) => <Rule key={text} mark="✓" color="#1A6B1A" text={text} list={list} />)}
      {NO.map(([text, list, struck]) => <Rule key={text} mark="✗" color={RED} text={text} list={list} struck={struck} />)}
      <ModalButtons theme={theme} onCancel={onClose} cancelLabel="Got it" actions={[]} />
    </Modal>
  )
}
