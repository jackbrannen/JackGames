// Where an old game subdomain sends people (see worker/index.js): that game
// on games.jackbrannen.com, or the hub. Null for every other address.
import { GAMES } from "../games/index.js"

export const HOME = "games.jackbrannen.com"

export function oldGameRedirect(url) {
  const sub = url.hostname.match(/^([a-z]+)\.jackbrannen\.com$/)?.[1]
  if (!sub || `${sub}.jackbrannen.com` === HOME) return null
  return `https://${HOME}/${GAMES[sub] ? sub : ""}`
}
