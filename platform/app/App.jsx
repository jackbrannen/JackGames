// Routes: /  the hub · /<game>  a game's home · /<game>/<CODE>  a room
import { useEffect } from "react"
import { RENAMED } from "../worker/redirect.js"
import { usePath, navigate } from "./lib/nav.js"
import { GAMES } from "../games/index.js"
import Hub from "./components/Hub.jsx"
import HomeScreen from "./components/HomeScreen.jsx"
import RoomShell from "./room/RoomShell.jsx"
import { HUB_THEME, themeVars } from "./theme.js"

export default function App() {
  const path = usePath()
  const [gameId, rawCode, ...rest] = path.split("/").filter(Boolean)
  // A retired game's address opens the game that replaced it (Nominations → Faker).
  const def = gameId ? GAMES[gameId.toLowerCase()] ?? GAMES[RENAMED[gameId.toLowerCase()]] : null
  const code = rawCode?.toUpperCase()

  useEffect(() => {
    if (gameId && !def) navigate("/", { replace: true })
    else if (def && (gameId !== def.id || (rawCode && rawCode !== code) || rest.length)) {
      navigate(code ? `/${def.id}/${code}` : `/${def.id}`, { replace: true })
    }
  }, [path])

  useEffect(() => {
    const theme = def?.theme ?? HUB_THEME
    document.body.style.background = theme.bg
    for (const [k, v] of Object.entries(themeVars(theme))) document.body.style.setProperty(k, v)
    document.title = def ? `${def.name}${code ? ` · ${code}` : ""}` : "Jack Games"
  }, [def, code])

  if (!def) return <Hub />
  if (!code) return <HomeScreen def={def} />
  return <RoomShell key={code} def={def} code={code} />
}
