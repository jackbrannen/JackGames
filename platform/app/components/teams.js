// Team colors and wording, shared by the lobby, the Menu and the end screen.
// Boys/Girls use one pair everywhere unless a game's colors are part of it.
import { TEAM } from "./styles.js"

export const teamColor = (def, theme, key) => def.teamColors?.[key] ?? TEAM[key] ?? theme.wl

export const switchTeamLabel = def => (def.teams === "boysGirls" ? "Change genders" : "Switch teams")
