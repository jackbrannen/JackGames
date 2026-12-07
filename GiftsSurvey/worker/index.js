// One Worker for everything: the room API and the web app's static files.
//   GET  /api/room/<CODE>/check   { ok } — is this a real room code?
//   GET  /api/room/<CODE>/taken   { taken: [name] } — names other connected phones hold (?device=<id>)
//   GET  /api/room/<CODE>/ws      the room's WebSocket (?name=<participant>&device=<id>)
//   POST /api/room/<CODE>/reset   wipe the room (header x-reset-key = RESET_KEY); ?release=1 also clears every name
//   anything else                 the app
//
// Room codes are fixed in wrangler.toml (ROOM_CODES), so a typo can never
// quietly start a second, empty room.
export { Room } from "./Room.js"

function validCodes(env) {
  return (env.ROOM_CODES || "GIFTS").split(",").map(c => c.trim().toUpperCase()).filter(Boolean)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const m = url.pathname.match(/^\/api\/room\/([A-Za-z]{1,40})\/(check|taken|ws|reset)$/)

    if (m) {
      const code = m[1].toUpperCase()
      const ok = validCodes(env).includes(code)
      if (m[2] === "check") return Response.json({ ok })
      if (!ok) return new Response("no such room", { status: 404 })
      const stub = env.ROOM.get(env.ROOM.idFromName(code))
      if (m[2] === "reset") {
        if (request.method !== "POST" || !env.RESET_KEY || request.headers.get("x-reset-key") !== env.RESET_KEY) {
          return new Response("forbidden", { status: 403 })
        }
        return stub.fetch(`https://room/reset?code=${code}${url.searchParams.get("release") === "1" ? "&release=1" : ""}`, { method: "POST" })
      }
      const q = new URLSearchParams(url.search)
      q.set("code", code)
      return stub.fetch(new Request(`https://room/${m[2]}?${q}`, request))
    }

    if (url.pathname.startsWith("/api/")) return new Response("not found", { status: 404 })

    // Static files are served before the Worker runs; anything that reaches
    // here is an app path like /GIFTS, so it gets the app.
    return env.ASSETS.fetch(new Request(new URL("/", url), request))
  },
}
