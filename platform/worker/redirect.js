// Where an old game subdomain sends people (see worker/index.js): that game
// on games.jackbrannen.com, or the hub. Null for every other address.
import { GAMES } from "../games/index.js"

export const HOME = "games.jackbrannen.com"

// Games that took over a retired game's address.
export const RENAMED = { nominations: "faker" }

export function oldGameRedirect(url) {
  const sub = url.hostname.match(/^([a-z]+)\.jackbrannen\.com$/)?.[1]
  if (!sub || `${sub}.jackbrannen.com` === HOME) return null
  const id = RENAMED[sub] ?? sub
  return `https://${HOME}/${GAMES[id] ? id : ""}`
}
