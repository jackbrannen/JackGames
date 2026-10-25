// Small data shared across rooms (SPEC 2.5.4): e.g. Mr. White's last 50
// words, so no game repeats a recent pair. One instance, keyed lists.
//   POST /get   { key }                 -> { items }
//   POST /push  { key, items, keep }    -> { items }   (newest last, trimmed to `keep`)
//
// It also holds the hub's game log, one key per game played:
//   POST /log    { entry }              a game started (never a Dummy Game)
//   POST /logs                          -> { items }   every entry, oldest first
//   POST /import { entries }            the Supabase games' history, one entry per room
//   POST /importSlot                    -> { ok }      false within 10 minutes of the last import
//   POST /forget { code }               -> { count }   removes a Cloudflare room's entries (e.g. a test game)
// An entry is { at, game, code, players: [{ firstName, lastName }], source, gameId? }.
// Imported entries are keyed by game and code, so importing again replaces
// them instead of adding copies.
import { DurableObject } from "cloudflare:workers"

const IMPORT_GAP_MS = 10 * 60_000

const logKey = e => e.source === "supabase"
  ? `log:sb:${e.game}:${e.code}`
  : `log:cf:${e.code}:${e.at}`

export class Records extends DurableObject {
  async fetch(request) {
    const url = new URL(request.url)
    const body = await request.json().catch(() => ({}))

    if (url.pathname === "/log") {
      await this.ctx.storage.put(logKey(body.entry), body.entry)
      return Response.json({ ok: true })
    }
    if (url.pathname === "/logs") {
      const items = [...(await this.ctx.storage.list({ prefix: "log:" })).values()]
      return Response.json({ items: items.sort((a, b) => a.at - b.at) })
    }
    if (url.pathname === "/import") {
      const entries = body.entries ?? []
      // put() takes at most 128 keys at a time.
      for (let i = 0; i < entries.length; i += 128) {
        await this.ctx.storage.put(Object.fromEntries(entries.slice(i, i + 128).map(e => [logKey(e), e])))
      }
      return Response.json({ ok: true, count: entries.length })
    }
    if (url.pathname === "/forget") {
      const keys = [...(await this.ctx.storage.list({ prefix: `log:cf:${body.code}:` })).keys()]
      if (keys.length) await this.ctx.storage.delete(keys)
      return Response.json({ ok: true, count: keys.length })
    }
    if (url.pathname === "/importSlot") {
      const last = (await this.ctx.storage.get("meta:lastImport")) ?? 0
      if (Date.now() - last < IMPORT_GAP_MS) return Response.json({ ok: false })
      await this.ctx.storage.put("meta:lastImport", Date.now())
      return Response.json({ ok: true })
    }

    const key = `list:${body.key}`
    let items = (await this.ctx.storage.get(key)) ?? []
    if (url.pathname === "/push") {
      items = [...items, ...(body.items ?? [])].slice(-(body.keep ?? 100))
      await this.ctx.storage.put(key, items)
    }
    return Response.json({ items })
  }
}

function recordsStub(env) {
  return env.RECORDS.get(env.RECORDS.idFromName("records"))
}

export async function recordsCall(env, path, body = {}) {
  return (await recordsStub(env).fetch(`https://records${path}`, { method: "POST", body: JSON.stringify(body) })).json()
}

// What a game's prepare step gets for reaching Records.
export function recordsFor(env) {
  return {
    get: async key => (await recordsCall(env, "/get", { key })).items,
    push: async (key, items, keep) => (await recordsCall(env, "/push", { key, items, keep })).items,
  }
}

export function logGame(env, entry) {
  return recordsCall(env, "/log", { entry: { ...entry, source: "cloudflare" } })
}
