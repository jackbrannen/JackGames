// Routes: /  the hub · /<game>  a game's home · /<game>/<CODE>  a room
import { useEffect } from "react"
import { usePath, navigate } from "./lib/nav.js"
import { GAMES } from "../games/index.js"
import Hub from "./components/Hub.jsx"
import HomeScreen from "./components/HomeScreen.jsx"
import RoomShell from "./room/RoomShell.jsx"

export default function App() {
  const path = usePath()
  const [gameId, rawCode, ...rest] = path.split("/").filter(Boolean)
  const def = gameId ? GAMES[gameId.toLowerCase()] : null
  const code = rawCode?.toUpperCase()

  useEffect(() => {
    if (gameId && !def) navigate("/", { replace: true })
    else if (def && (gameId !== def.id || (rawCode && rawCode !== code) || rest.length)) {
      navigate(code ? `/${def.id}/${code}` : `/${def.id}`, { replace: true })
    }
  }, [path])

  useEffect(() => {
    document.body.style.background = def?.theme.bg ?? "#111118"
    document.body.style.setProperty("--placeholder", def ? `rgba(${def.theme.inkRgb},0.65)` : "rgba(255,255,255,0.65)")
    document.title = def ? `${def.name}${code ? ` · ${code}` : ""}` : "Jack Games"
  }, [def, code])

  if (!def) return <Hub />
  if (!code) return <HomeScreen def={def} />
  return <RoomShell key={code} def={def} code={code} />
}
