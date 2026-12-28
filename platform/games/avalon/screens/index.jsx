import { Reveal, Propose, Vote, Mission, Result, Servants, Assassination } from "./Phases.jsx"
import End from "./End.jsx"
import { RolePanel } from "./parts.jsx"
import tutorial from "../tutorial.jsx"

export default {
  phases: { reveal: Reveal, propose: Propose, vote: Vote, mission: Mission, result: Result, servants: Servants, assassination: Assassination },
  screenKey: view => `${view.game.quest}:${view.game.rejects}`,
  menuTiles: [{ id: "role", icon: "🛡️", label: "My role", Panel: RolePanel, show: view => !!view.game?.myCard }],
  End,
  tutorial,
}
