// How to play: the game's animated walkthrough, full screen, when it has
// one. A game without one still gets its written rules in a pop-up.
import Tutorial from "./tutorial/Tutorial.jsx"
import RulesList from "./RulesList.jsx"
import { Modal, modalStyle } from "./Modal.jsx"

// `footer` replaces the pop-up's Got it; `onFinish` and `finishLabel` are
// the walkthrough's last button.
export default function HowToPlay({ gameId, tutorial, theme, title = "How to play", onClose, footer, onFinish, finishLabel, zIndex }) {
  if (tutorial) return <Tutorial tutorial={tutorial} onClose={onClose} onFinish={onFinish} finishLabel={finishLabel} />
  return (
    <Modal theme={theme} onClose={onClose} title={title} zIndex={zIndex} footer={footer ?? <button onClick={onClose} style={modalStyle.cancel}>Got it</button>}>
      <RulesList gameId={gameId} />
    </Modal>
  )
}
