// Everything a screen or shared component needs about the room it's in.
//   view        the latest full view from the room (see worker/room/core.js viewFor)
//   me          my player, or null when watching
//   players     everyone in the room, with presence
//   act         (action, args) => Promise; rejects with the server's message
//   connected   false while reconnecting; action buttons disable themselves
import { createContext, useContext } from "react"

export const RoomContext = createContext(null)

export function useRoomCtx() {
  return useContext(RoomContext)
}
