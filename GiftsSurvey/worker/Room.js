// The Durable Object: one per room code. Owns the sockets and storage and
// hands everything else to core.js. Uses WebSocket hibernation, so an idle
// room costs nothing; heartbeats ("ping" -> "pong") are answered by
// Cloudflare without waking the room.
import { DurableObject } from "cloudflare:workers"
import { newState, join, act, publicView, takenNames, GameError } from "./core.js"

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.s = null
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"))
    ctx.blockConcurrencyWhile(async () => {
      this.s = (await ctx.storage.get("state")) ?? null
    })
  }

  async fetch(request) {
    const url = new URL(request.url)
    const code = url.searchParams.get("code")
    if (!this.s) this.s = newState(code)

    if (url.pathname === "/reset") {
      // Keep counting up from the old seq: open phones ignore any view older
      // than the last one they saw, so restarting at 0 would freeze them.
      const seq = this.s.seq
      this.s = newState(code)
      this.s.seq = seq
      // ?release=1 also clears every name: open phones are told so and stop
      // reconnecting, showing "Couldn't join" with a "Pick your name" button.
      if (url.searchParams.get("release") === "1") {
        const msg = JSON.stringify({ t: "error", error: "Names were cleared. Tap below to pick your name again." })
        for (const ws of this.ctx.getWebSockets()) {
          try { ws.send(msg); ws.close(4400, "names cleared") } catch {}
        }
        await this.save()
        return Response.json({ ok: true, released: true })
      }
      // Phones still connected stay joined: they won't reconnect on their
      // own, so dropping them would leave rounds that don't wait for them.
      for (const ws of this.ctx.getWebSockets()) {
        const { name, device } = ws.deserializeAttachment() ?? {}
        try { join(this.s, name, device, this.online()) } catch {}
      }
      await this.save()
      this.broadcast()
      return Response.json({ ok: true })
    }

    if (url.pathname === "/taken") {
      return Response.json({ taken: takenNames(this.s, url.searchParams.get("device"), this.online()) })
    }

    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 })
      const [client, server] = Object.values(new WebSocketPair())
      this.ctx.acceptWebSocket(server)
      const name = url.searchParams.get("name")
      const device = url.searchParams.get("device")
      try {
        const changed = join(this.s, name, device, this.online())
        server.serializeAttachment({ name, device })
        if (changed) {
          await this.save()
          this.broadcast()
        } else {
          server.send(JSON.stringify({ t: "view", ...publicView(this.s) }))
        }
      } catch (e) {
        server.send(JSON.stringify({ t: "error", error: e.message }))
        server.close(4400, "bad name")
      }
      return new Response(null, { status: 101, webSocket: client })
    }

    return new Response("not found", { status: 404 })
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== "string") return
    let msg
    try { msg = JSON.parse(data) } catch { return }
    const { name, device } = ws.deserializeAttachment() ?? {}

    // A connected phone always counts as joined, even if the room lost
    // track of it (a reset). Not an old socket from a phone that has since
    // switched names: that one stays released.
    const moved = device && this.s.devices?.[device] && this.s.devices[device] !== name
    if (name && !moved && !this.s.attending.includes(name)) {
      try {
        join(this.s, name, device, this.online())
      } catch (e) {
        ws.send(JSON.stringify({ t: "error", error: e.message }))
        ws.close(4400, "bad name")
        return
      }
      await this.save()
      this.broadcast()
    }

    if (msg.t === "sync") {
      ws.send(JSON.stringify({ t: "view", ...publicView(this.s) }))
      return
    }
    if (msg.t !== "act") return

    try {
      act(this.s, name, msg.action, msg.args, this.online())
      // Starting over keeps only the people who have the game open; a name
      // left over from a phone that's gone drops off (and comes back by
      // itself if that phone reconnects).
      if (msg.action === "restart") {
        const live = this.liveNames()
        this.s.attending = this.s.attending.filter(n => live.has(n))
      }
    } catch (e) {
      if (!(e instanceof GameError)) console.error(e)
      ws.send(JSON.stringify({ t: "reply", id: msg.id, ok: false, error: e instanceof GameError ? e.message : "Something went wrong. Try again." }))
      return
    }
    // Saved before anything goes out, so a deploy or eviction never loses a vote.
    await this.save()
    this.broadcast()
    ws.send(JSON.stringify({ t: "reply", id: msg.id, ok: true }))
  }

  async webSocketClose(ws, code, reason) {
    try { ws.close(code, reason) } catch {}
  }

  // Device ids with an open socket in this room.
  online() {
    const ids = new Set()
    for (const ws of this.ctx.getWebSockets()) {
      const device = ws.deserializeAttachment()?.device
      if (device) ids.add(device)
    }
    return ids
  }

  // Names with an open socket, leaving out old sockets from phones that
  // have since switched to another name.
  liveNames() {
    const names = new Set()
    for (const ws of this.ctx.getWebSockets()) {
      const { name, device } = ws.deserializeAttachment() ?? {}
      const moved = device && this.s.devices?.[device] && this.s.devices[device] !== name
      if (name && !moved) names.add(name)
    }
    return names
  }

  async save() {
    this.s.seq++
    await this.ctx.storage.put("state", this.s)
  }

  broadcast() {
    const msg = JSON.stringify({ t: "view", ...publicView(this.s) })
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(msg) } catch {}
    }
  }
}
