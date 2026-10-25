// Profile, device and seat storage. Everything is on one domain now, so
// localStorage is enough; the old .jackbrannen.com cookie is read once so
// nobody has to type their name again after the switchover.
//
// Rules (CLAUDE.md "Profile rules"): a profile is only ever saved with a
// username, a username is never filled in as a fallback, and with no saved
// username all three fields start blank.

const PROFILE = "jackgames:profile"
const DEVICE = "jackgames:deviceId"
const seatKey = code => `jackgames:seat:${code}`

function read(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null") } catch { return null }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}

export function loadProfile() {
  let p = read(PROFILE)
  if (!p?.username) {
    try {
      const m = document.cookie.match(/(?:^|;\s*)jackgames_profile=([^;]*)/)
      const cookie = m ? JSON.parse(decodeURIComponent(m[1])) : null
      if (cookie?.username) { p = cookie; saveProfile(cookie) }
    } catch {}
  }
  if (!p?.username) return null
  return { username: p.username, firstName: p.firstName ?? "", lastName: p.lastName ?? "" }
}

export function saveProfile(p) {
  if (!p?.username) return
  write(PROFILE, { username: p.username, firstName: p.firstName, lastName: p.lastName })
}

export function deviceId() {
  let id = read(DEVICE)
  if (!id) { id = crypto.randomUUID(); write(DEVICE, id) }
  return id
}

export function loadSeat(code) {
  return read(seatKey(code))
}

export function saveSeat(code, seat) {
  if (seat?.playerId) write(seatKey(code), { playerId: seat.playerId, seatKey: seat.seatKey })
  else try { localStorage.removeItem(seatKey(code)) } catch {}
}
