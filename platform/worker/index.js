// One Worker for everything: the room API and the web app's static files.
//   POST /api/create            { gameId, isDummy } -> { code }
//   GET  /api/room/<CODE>/ws    the room's WebSocket
//   GET  /api/room/<CODE>/img/<ID>  a drawing (Drawful, Exquisite Corpse, Telestrations)
//   GET  /api/logs              the hub's game log -> { items }
//   POST /api/logs/import       copy in the Supabase games' history (at most every 10 minutes)
//   POST /api/logs/forget       { code } remove a room from the log (needs the LOG_ADMIN_KEY secret)
//   anything else               the app (index.html for every app path)
//
// The old games' subdomains (wordbirds.jackbrannen.com, …) point here too
// and send everyone to that game on games.jackbrannen.com (SPEC 2.4). Old
// room codes don't carry over, so every old path goes to the game's home.
// The bare address never reaches the Worker (index.html is a static file),
// so index.html makes the same jump.
import { GAMES } from "../games/index.js"
import { randomCode } from "./codes.js"
import { recordsCall } from "./Records.js"
import { importSupabaseLogs } from "./logImport.js"
import { oldGameRedirect } from "./redirect.js"

export { Room } from "./Room.js"
export { Records } from "./Records.js"

function room(env, code) {
  return env.ROOM.get(env.ROOM.idFromName(code))
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const moved = oldGameRedirect(url)
    if (moved) return Response.redirect(moved, 302)

    if (url.pathname === "/api/create" && request.method === "POST") {
      const body = await request.json().catch(() => ({}))
      if (!GAMES[body.gameId]) return Response.json({ ok: false, error: "Unknown game." }, { status: 400 })
      for (let attempt = 0; attempt < 20; attempt++) {
        const code = randomCode()
        const res = await room(env, code).fetch("https://room/init", {
          method: "POST",
          body: JSON.stringify({ code, gameId: body.gameId, isDummy: !!body.isDummy }),
        })
        if ((await res.json()).ok) return Response.json({ ok: true, code })
      }
      return Response.json({ ok: false, error: "Couldn't find a free game code. Try again." }, { status: 503 })
    }

    const ws = url.pathname.match(/^\/api\/room\/([A-Za-z]{2,40})\/ws$/)
    if (ws) return room(env, ws[1].toUpperCase()).fetch(new Request(`https://room/ws${url.search}`, request))

    const img = url.pathname.match(/^\/api\/room\/([A-Za-z]{2,40})\/img\/([A-Za-z0-9-]{1,64})$/)
    if (img && request.method === "GET") return room(env, img[1].toUpperCase()).fetch(`https://room/img/${img[2]}`)

    if (url.pathname === "/api/logs" && request.method === "GET") {
      return Response.json(await recordsCall(env, "/logs"))
    }

    if (url.pathname === "/api/logs/import" && request.method === "POST") {
      // Each run makes about 40 Supabase requests; the gap keeps reruns cheap.
      if (!(await recordsCall(env, "/importSlot")).ok) {
        return Response.json({ ok: false, error: "Imported less than 10 minutes ago." }, { status: 429 })
      }
      try {
        const entries = await importSupabaseLogs(env)
        return Response.json(await recordsCall(env, "/import", { entries }))
      } catch (e) {
        return Response.json({ ok: false, error: String(e.message ?? e) }, { status: 502 })
      }
    }

    if (url.pathname === "/api/logs/forget" && request.method === "POST") {
      if (!env.LOG_ADMIN_KEY || request.headers.get("Authorization") !== `Bearer ${env.LOG_ADMIN_KEY}`) {
        return Response.json({ ok: false, error: "Not allowed." }, { status: 403 })
      }
      const code = String((await request.json().catch(() => ({}))).code ?? "").toUpperCase()
      if (!/^[A-Z]{2,40}$/.test(code)) return Response.json({ ok: false, error: "Bad code." }, { status: 400 })
      return Response.json(await recordsCall(env, "/forget", { code }))
    }

    if (url.pathname.startsWith("/api/")) return new Response("not found", { status: 404 })

    // Static files are served before the Worker runs; anything that reaches
    // here is an app path like /wordbirds/ROBINMEADOW, so it gets the app.
    return env.ASSETS.fetch(new Request(new URL("/", url), request))
  },
}
