export { GameRoom } from "./GameRoom.js"

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
}

function withCors(res) {
  const headers = new Headers(res.headers)
  for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v)
  return new Response(res.body, { status: res.status, headers })
}

const WORDS_A = [
  "ROBIN", "SPARROW", "FALCON", "PARROT", "TOUCAN", "MAGPIE", "HERON", "CONDOR", "OSPREY", "PUFFIN",
  "RAVEN", "SWALLOW", "STARLING", "PELICAN", "KESTREL", "ORIOLE", "THRUSH", "WARBLER", "PHOENIX", "EAGLE",
]
const WORDS_B = [
  "WHISTLE", "FEATHER", "BRANCH", "NEST", "MEADOW", "THICKET", "CANYON", "HARBOR", "PRAIRIE", "ORCHARD",
  "MARSH", "TREETOP", "HOLLOW", "GARDEN", "VALLEY", "RIDGE", "GROVE", "SHORELINE", "CLIFFSIDE", "WOODLAND",
]
function randomCode() {
  const a = WORDS_A[Math.floor(Math.random() * WORDS_A.length)]
  const b = WORDS_B[Math.floor(Math.random() * WORDS_B.length)]
  return `${a}${b}`
}
function randomReplayCode() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()
}

function roomStub(env, code) {
  const id = env.GAME_ROOM.idFromName(code.toUpperCase())
  return env.GAME_ROOM.get(id)
}

async function callRoom(env, code, path, init) {
  return roomStub(env, code).fetch(`https://room${path}`, init)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS })

    if (!url.pathname.startsWith("/api/")) return new Response("not found", { status: 404 })
    const rest = url.pathname.slice("/api/".length) // "create" | ":code" | ":code/..."

    if (rest === "create") {
      const body = await request.json().catch(() => ({}))
      for (let attempt = 0; attempt < 10; attempt++) {
        const code = randomCode()
        const res = await callRoom(env, code, "/create", {
          method: "POST",
          body: JSON.stringify({ code, isDummy: !!body.isDummy }),
        })
        const data = await res.json()
        if (data.ok) return withCors(new Response(JSON.stringify({ ok: true, code }), { headers: { "content-type": "application/json" } }))
      }
      return withCors(new Response(JSON.stringify({ ok: false, reason: "unable_to_allocate_game_code" }), { status: 500, headers: { "content-type": "application/json" } }))
    }

    const slash = rest.indexOf("/")
    const code = (slash === -1 ? rest : rest.slice(0, slash)).toUpperCase()
    const subpath = slash === -1 ? "" : rest.slice(slash) // "/state", "/ws", "/join", ...
    if (!code) return new Response("not found", { status: 404 })

    if (subpath === "/ws") {
      // WebSocket upgrade responses can't be CORS-wrapped (no body) — pass through directly.
      return roomStub(env, code).fetch(`https://room/ws`, request)
    }

    if (subpath === "/create-replay") {
      const stateRes = await callRoom(env, code, "/state")
      const state = await stateRes.json()
      if (!state.ok) return withCors(new Response(JSON.stringify({ ok: false }), { status: 404 }))
      if (state.game.replay_code) {
        return withCors(new Response(JSON.stringify({ ok: true, code: state.game.replay_code }), { headers: { "content-type": "application/json" } }))
      }
      let newCode = null
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = randomReplayCode()
        const res = await callRoom(env, candidate, "/create", {
          method: "POST",
          body: JSON.stringify({ code: candidate, isDummy: false, replayOf: code }),
        })
        const data = await res.json()
        if (data.ok) { newCode = candidate; break }
      }
      if (!newCode) return withCors(new Response(JSON.stringify({ ok: false }), { status: 500 }))
      const claimRes = await callRoom(env, code, "/set-replay-code", { method: "POST", body: JSON.stringify({ replayCode: newCode }) })
      const claim = await claimRes.json()
      return withCors(new Response(JSON.stringify({ ok: true, code: claim.replayCode }), { headers: { "content-type": "application/json" } }))
    }

    const init = request.method === "GET"
      ? undefined
      : { method: request.method, body: await request.text(), headers: { "content-type": "application/json" } }
    const res = await callRoom(env, code, subpath, init)
    return withCors(res)
  },
}
