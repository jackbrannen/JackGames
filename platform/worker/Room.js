// The Durable Object: one per game code. A thin adapter around RoomCore
// (room/core.js) that owns the sockets, storage and alarm. Uses WebSocket
// hibernation, so an idle room costs nothing; heartbeats ("ping" -> "pong")
// are answered by Cloudflare without waking the room.
import { DurableObject } from "cloudflare:workers"
import { RoomCore, newRoomState, STALE_MS } from "./room/core.js"
import { GAMES } from "../games/index.js"
import { randomCode } from "./codes.js"
import { recordsFor, logGame } from "./Records.js"

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.core = null
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"))
    ctx.blockConcurrencyWhile(async () => {
      const s = await ctx.storage.get("room")
      if (!s) return
      this.core = new RoomCore(s)
      // Waking from hibernation: rebuild the socket list from what each
      // socket carries with it.
      for (const ws of ctx.getWebSockets()) {
        const conn = ws.deserializeAttachment()
        if (conn) this.core.conns.set(conn.connId, conn)
      }
    })
  }

  async fetch(request) {
    const url = new URL(request.url)

    if (url.pathname === "/init") {
      if (this.core) return Response.json({ ok: false, reason: "taken" })
      const body = await request.json()
      if (!GAMES[body.gameId]) return Response.json({ ok: false, reason: "unknown game" }, { status: 400 })
      this.core = new RoomCore(newRoomState({ ...body, now: Date.now() }))
      await this.ctx.storage.put("room", this.core.s)
      await this.scheduleAlarm()
      return Response.json({ ok: true })
    }

    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 })
      const [client, server] = Object.values(new WebSocketPair())
      if (!this.core) {
        // The only way a phone ever shows "Room not found".
        server.accept()
        server.send(JSON.stringify({ t: "notfound" }))
        server.close(4404, "not found")
        return new Response(null, { status: 101, webSocket: client })
      }
      this.ctx.acceptWebSocket(server)
      const connId = crypto.randomUUID()
      let profile = null
      try { profile = JSON.parse(url.searchParams.get("p") || "null") } catch {}
      const fx = this.core.connect(connId, {
        deviceId: url.searchParams.get("d"),
        seatKey: url.searchParams.get("k"),
        profile,
      })
      server.serializeAttachment(this.core.conns.get(connId))
      await this.apply(fx)
      return new Response(null, { status: 101, webSocket: client })
    }

    // A drawing, by the id a view gave out. Ids are random, so only phones
    // whose view named one can fetch it.
    const img = url.pathname.match(/^\/img\/([A-Za-z0-9-]{1,64})$/)
    if (img && this.core) {
      const dataUrl = await this.ctx.storage.get(`img:${img[1]}`)
      if (!dataUrl) return new Response("not found", { status: 404 })
      const [head, b64] = dataUrl.split(",")
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0))
      return new Response(bytes, {
        headers: { "Content-Type": head.slice(5, head.indexOf(";")), "Cache-Control": "private, max-age=86400, immutable" },
      })
    }

    return new Response("not found", { status: 404 })
  }

  async webSocketMessage(ws, data) {
    if (!this.core || typeof data !== "string") return
    const conn = ws.deserializeAttachment()
    if (!conn) return
    let msg
    try { msg = JSON.parse(data) } catch { return }
    await this.apply(this.core.message(conn.connId, msg))
  }

  async webSocketClose(ws, code, reason) {
    try { ws.close(code, reason) } catch {}
    await this.closed(ws)
  }

  async webSocketError(ws) {
    await this.closed(ws)
  }

  async closed(ws) {
    if (!this.core) return
    const conn = ws.deserializeAttachment()
    if (conn) await this.apply(this.core.disconnect(conn.connId))
  }

  async alarm() {
    if (!this.core) return
    // Sockets that stopped sending heartbeats (a phone locked without the
    // socket closing) count as gone from their last sign of life.
    const now = Date.now()
    for (const ws of this.ctx.getWebSockets()) {
      const conn = ws.deserializeAttachment()
      if (!conn || !this.core.conns.has(conn.connId)) continue
      const last = Math.max(this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0, conn.at)
      if (now - last > STALE_MS) {
        try { ws.close(4000, "no heartbeat") } catch {}
        await this.apply(this.core.dropStale(conn.connId, last))
      }
    }
    await this.apply(this.core.alarm())
  }

  socketsById() {
    const map = new Map()
    for (const ws of this.ctx.getWebSockets()) {
      const conn = ws.deserializeAttachment()
      if (conn) map.set(conn.connId, ws)
    }
    return map
  }

  async apply(fx) {
    if (fx.destroy) {
      for (const [connId, msg] of fx.sends) this.socketsById().get(connId)?.send(JSON.stringify(msg))
      for (const ws of this.ctx.getWebSockets()) try { ws.close(4404, "room deleted") } catch {}
      await this.ctx.storage.deleteAlarm()
      await this.ctx.storage.deleteAll()
      this.core = null
      return
    }
    if (fx.clearImages) {
      const old = [...(await this.ctx.storage.list({ prefix: "img:" })).keys()]
      for (let i = 0; i < old.length; i += 128) await this.ctx.storage.delete(old.slice(i, i + 128))
    }
    if (fx.images.length) await this.ctx.storage.put(Object.fromEntries(fx.images.map(([id, data]) => [`img:${id}`, data])))
    // Saved before anything goes out, so a deploy or eviction never loses a move.
    if (fx.persist) await this.ctx.storage.put("room", this.core.s)
    const sockets = this.socketsById()
    for (const [connId, ws] of sockets) {
      const conn = this.core.conns.get(connId)
      if (conn) ws.serializeAttachment(conn)
    }
    for (const [connId, msg] of fx.sends) {
      try { sockets.get(connId)?.send(JSON.stringify(msg)) } catch {}
    }
    await this.scheduleAlarm()
    if (fx.log) await logGame(this.env, fx.log).catch(e => console.error("couldn't log the game", e))
    for (const r of fx.records) await recordsFor(this.env).push(r.key, r.items, r.keep).catch(e => console.error("couldn't save a record", e))
    if (fx.spawn) await this.spawn(fx.spawn)
    if (fx.prepare) await this.prepare()
    // Not awaited: an alarm can start one, and the room's next alarm would
    // wait for it.
    for (const t of fx.tasks) this.ctx.waitUntil(this.runTask(t))
  }

  // A game's slow work mid-game (Mind Reader's phrase check). The game gets
  // null when it fails, and carries on without it.
  async runTask({ id, name, input }) {
    let data = null
    try {
      data = await GAMES[this.core.s.gameId].tasks[name](this.env, input)
    } catch (e) {
      console.error(`task ${name} failed`, e)
    }
    if (this.core) await this.apply(this.core.taskDone(id, data))
  }

  // A game's async setup (Mr. White asks Claude for a word pair). Falls back
  // to the game's offline version if the outside call fails.
  async prepare() {
    const def = GAMES[this.core.s.gameId]
    let data
    try {
      data = await def.prepare(this.env, { records: recordsFor(this.env) })
    } catch (e) {
      console.error("prepare failed, using the offline fallback", e)
      try {
        data = def.prepareOffline(Math.random)
      } catch (e2) {
        await this.apply(this.core.prepareFailed())
        return
      }
    }
    await this.apply(this.core.prepared(data))
  }

  async scheduleAlarm() {
    const at = this.core?.nextAlarmAt()
    if (at == null) await this.ctx.storage.deleteAlarm()
    else await this.ctx.storage.setAlarm(Math.max(at, Date.now() + 10))
  }

  // Play Again / Play something else: make the new room, then point this
  // room at it. Codes are always two words and must be unused.
  async spawn(sp) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const code = randomCode()
      const stub = this.env.ROOM.get(this.env.ROOM.idFromName(code))
      const res = await stub.fetch("https://room/init", {
        method: "POST",
        body: JSON.stringify({ code, gameId: sp.gameId, isDummy: sp.isDummy, players: sp.players, settings: sp.settings, from: sp.from }),
      })
      const data = await res.json()
      if (data.ok) {
        await this.apply(this.core.spawned({ code, gameId: sp.gameId, carriedIds: sp.players.map(p => p.id), seats: sp.seats }))
        return
      }
    }
    await this.apply(this.core.spawnFailed())
  }
}
