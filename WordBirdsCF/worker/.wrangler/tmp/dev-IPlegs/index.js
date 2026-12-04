var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/bundle-h0eXJk/strip-cf-connecting-ip-header.js
function stripCfConnectingIPHeader(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader.apply(null, argArray)
    ]);
  }
});

// src/GameRoom.js
var RARE_LETTERS = ["Q", "Z", "X", "J", "K"];
function buildLetterPool() {
  const pool = [];
  for (const l of ["Q", "Z", "X", "J", "K"])
    pool.push(l);
  for (const l of ["E", "A", "R", "I", "O", "T", "N", "S"])
    for (let i = 0; i < 8; i++)
      pool.push(l);
  for (const l of ["B", "C", "D", "F", "G", "H", "L", "M", "P", "U", "V", "W", "Y"])
    for (let i = 0; i < 4; i++)
      pool.push(l);
  return pool;
}
__name(buildLetterPool, "buildLetterPool");
function generateCards(reverseChance, roundNumber = 8) {
  const pool = buildLetterPool();
  const t = Math.min(1, Math.max(0, (roundNumber - 1) / 7));
  const w3 = 10 - 9 * t, w4 = 6 - 5 * t, w5 = 3 - 2 * t, w6 = 1;
  const total = w3 + w4 + w5 + w6;
  const r = Math.random() * total;
  let count;
  if (r < w3)
    count = 3;
  else if (r < w3 + w4)
    count = 4;
  else if (r < w3 + w4 + w5)
    count = 5;
  else
    count = 6;
  let reverseSlot = null;
  if (Math.random() * 100 < reverseChance)
    reverseSlot = Math.floor(Math.random() * count);
  const needRed = reverseSlot !== null;
  const values = new Array(count).fill("");
  const reds = new Array(count).fill(false);
  const usedLetters = [];
  let requiredCount = 0;
  let requiredRareCount = 0;
  for (let i = 0; i < count; i++) {
    if (i === reverseSlot)
      continue;
    let letter, isRed;
    let tries = 0;
    for (; ; ) {
      letter = pool[Math.floor(Math.random() * pool.length)];
      isRed = requiredCount >= 3 ? !needRed : Math.random() < 0.3;
      tries++;
      const dup = usedLetters.includes(letter);
      const rareBlock = isRed === needRed && RARE_LETTERS.includes(letter) && requiredRareCount >= 1;
      if (tries > 20 || !dup && !rareBlock)
        break;
    }
    usedLetters.push(letter);
    values[i] = letter;
    reds[i] = isRed;
    if (isRed === needRed) {
      requiredCount++;
      if (RARE_LETTERS.includes(letter))
        requiredRareCount++;
    }
  }
  if (requiredCount === 0) {
    for (let i = 0; i < count; i++) {
      if (i !== reverseSlot) {
        reds[i] = needRed;
        break;
      }
    }
  }
  const cards = [];
  for (let i = 0; i < count; i++) {
    if (i === reverseSlot)
      cards.push({ type: "reverse" });
    else
      cards.push({ type: "letter", value: values[i], red: reds[i] });
  }
  return cards;
}
__name(generateCards, "generateCards");
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
__name(shuffle, "shuffle");
function uuid() {
  return crypto.randomUUID();
}
__name(uuid, "uuid");
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
__name(nowIso, "nowIso");
function defaultGame(code, isDummy, replayOf) {
  return {
    code,
    phase: "lobby",
    is_dummy: !!isDummy,
    round_number: 0,
    cards: [],
    cards_visible_at: null,
    reverse_chance: 10,
    paused: false,
    replay_code: null,
    replay_of: replayOf ?? null,
    created_at: nowIso(),
    boys_score: 0,
    girls_score: 0,
    matchup_boys: [],
    matchup_girls: [],
    redeal_pending_by: null,
    round_ready_ids: [],
    round_result_pending_by: null,
    round_result_pending_winner: null,
    redeal_countdown: false
  };
}
__name(defaultGame, "defaultGame");
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
}
__name(json, "json");
var GameRoom = class {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.sockets = /* @__PURE__ */ new Set();
    this.game = null;
    this.players = [];
    this.state.blockConcurrencyWhile(async () => {
      this.game = await this.state.storage.get("game") ?? null;
      this.players = await this.state.storage.get("players") ?? [];
    });
  }
  async persist() {
    await this.state.storage.put("game", this.game);
    await this.state.storage.put("players", this.players);
  }
  broadcast() {
    const payload = JSON.stringify({ type: "state", game: this.game, players: this.players });
    for (const ws of this.sockets) {
      try {
        ws.send(payload);
      } catch {
        this.sockets.delete(ws);
      }
    }
  }
  async mutate(fn) {
    fn();
    await this.persist();
    this.broadcast();
  }
  currentMatchup() {
    const idx = (this.game.round_number ?? 1) - 1;
    return { boy: this.game.matchup_boys[idx] ?? null, girl: this.game.matchup_girls[idx] ?? null };
  }
  applyRoundResult(winnerId, round) {
    const g = this.game;
    if (g.phase !== "playing")
      return;
    if (round !== g.round_number)
      return;
    const total = g.matchup_boys.length;
    if (total === 0 || g.round_number > total) {
      g.phase = "finished";
      g.cards_visible_at = null;
      g.round_result_pending_by = null;
      g.round_result_pending_winner = null;
      return;
    }
    const { boy, girl } = this.currentMatchup();
    let boysD = 0, girlsD = 0;
    if (winnerId === boy)
      boysD = 1;
    else if (winnerId === girl)
      girlsD = 1;
    else
      return;
    const next = g.round_number + 1;
    if (next > total) {
      g.boys_score += boysD;
      g.girls_score += girlsD;
      g.phase = "finished";
      g.cards_visible_at = null;
      g.paused = false;
      g.round_result_pending_by = null;
      g.round_result_pending_winner = null;
    } else {
      const reverse = Math.min(g.reverse_chance + 5, 30);
      g.boys_score += boysD;
      g.girls_score += girlsD;
      g.round_number = next;
      g.reverse_chance = reverse;
      g.cards = generateCards(reverse, next);
      g.cards_visible_at = null;
      g.round_ready_ids = [];
      g.redeal_pending_by = null;
      g.redeal_countdown = false;
      g.paused = false;
      g.round_result_pending_by = null;
      g.round_result_pending_winner = null;
    }
  }
  // ── HTTP / WS entry point ────────────────────────────────
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket")
        return new Response("expected websocket", { status: 426 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();
      this.sockets.add(server);
      server.send(JSON.stringify({ type: "state", game: this.game, players: this.players }));
      server.addEventListener("close", () => this.sockets.delete(server));
      server.addEventListener("error", () => this.sockets.delete(server));
      return new Response(null, { status: 101, webSocket: client });
    }
    let body = {};
    if (request.method === "POST") {
      try {
        body = await request.json();
      } catch {
        body = {};
      }
    }
    switch (path) {
      case "/create": {
        if (this.game && this.game.phase !== "finished")
          return json({ ok: false, reason: "taken" });
        this.game = defaultGame(body.code, body.isDummy, body.replayOf);
        this.players = [];
        await this.persist();
        return json({ ok: true, code: body.code });
      }
      case "/state": {
        if (!this.game)
          return json({ ok: false, reason: "not_found" }, 404);
        return json({ ok: true, game: this.game, players: this.players });
      }
      case "/join": {
        if (!this.game)
          return json({ ok: false, reason: "not_found" }, 404);
        const name = (body.name ?? "").trim();
        if (!name)
          return json({ ok: false, reason: "invalid" }, 400);
        const taken = this.players.some((p) => p.name.toLowerCase() === name.toLowerCase());
        if (taken)
          return json({ ok: false, reason: "name_taken" });
        const player = {
          id: uuid(),
          game_code: this.game.code,
          name,
          first_name: (body.firstName ?? "").trim(),
          last_name: (body.lastName ?? "").trim(),
          team: body.team ?? null,
          created_at: nowIso()
        };
        await this.mutate(() => {
          this.players.push(player);
        });
        return json({ ok: true, player });
      }
      case "/remove-player": {
        await this.mutate(() => {
          this.players = this.players.filter((p) => p.id !== body.id);
        });
        return json({ ok: true });
      }
      case "/set-team": {
        if (!this.game || this.game.phase !== "lobby")
          return json({ ok: true });
        if (body.team !== "boys" && body.team !== "girls")
          return json({ ok: true });
        await this.mutate(() => {
          const p = this.players.find((p2) => p2.id === body.playerId);
          if (p)
            p.team = body.team;
        });
        return json({ ok: true });
      }
      case "/start-game": {
        const g = this.game;
        if (!g || g.phase !== "lobby")
          return json({ ok: true });
        const boys = this.players.filter((p) => p.team === "boys").map((p) => p.id);
        const girls = this.players.filter((p) => p.team === "girls").map((p) => p.id);
        const unteamed = this.players.filter((p) => !p.team).length;
        const nb = boys.length, ng = girls.length;
        if (nb < 2 || ng < 2)
          return json({ ok: false, reason: `need at least 2 per team (boys=${nb}, girls=${ng})` }, 400);
        if (nb + ng < 4)
          return json({ ok: false, reason: `need at least 4 players, got ${nb + ng}` }, 400);
        if (unteamed > 0)
          return json({ ok: false, reason: `${unteamed} player(s) have no team` }, 400);
        const bigIsBoys = nb >= ng;
        const bigSrc = bigIsBoys ? boys : girls;
        const smallSrc = bigIsBoys ? girls : boys;
        const mSmall = Math.min(nb, ng);
        const passes = nb + ng <= 6 ? 2 : 1;
        const total = Math.max(nb, ng) * passes;
        let bigSeq = [];
        for (let i = 0; i < passes; i++)
          bigSeq = bigSeq.concat(shuffle(bigSrc));
        const smallShuffled = shuffle(smallSrc);
        const smallSeq = [];
        for (let j = 0; j < total; j++)
          smallSeq.push(smallShuffled[j % mSmall]);
        await this.mutate(() => {
          g.phase = "playing";
          g.round_number = 1;
          g.matchup_boys = bigIsBoys ? bigSeq : smallSeq;
          g.matchup_girls = bigIsBoys ? smallSeq : bigSeq;
          g.boys_score = 0;
          g.girls_score = 0;
          g.reverse_chance = 10;
          g.cards = generateCards(10, 1);
          g.cards_visible_at = null;
          g.round_ready_ids = [];
          g.redeal_pending_by = null;
          g.paused = false;
        });
        return json({ ok: true });
      }
      case "/mark-ready": {
        const g = this.game;
        if (!g || g.phase !== "playing" || g.cards_visible_at !== null)
          return json({ ok: true });
        const { boy, girl } = this.currentMatchup();
        const pid = body.playerId;
        if (pid !== boy && pid !== girl)
          return json({ ok: true });
        await this.mutate(() => {
          const ready = g.round_ready_ids.includes(pid) ? g.round_ready_ids : [...g.round_ready_ids, pid];
          g.round_ready_ids = ready;
          if (ready.includes(boy) && ready.includes(girl)) {
            g.cards_visible_at = new Date(Date.now() + 3e3).toISOString();
            g.redeal_countdown = false;
          }
        });
        return json({ ok: true });
      }
      case "/request-redeal": {
        const g = this.game;
        if (!g || g.phase !== "playing" || g.redeal_pending_by)
          return json({ ok: true });
        const { boy, girl } = this.currentMatchup();
        if (body.playerId !== boy && body.playerId !== girl)
          return json({ ok: true });
        await this.mutate(() => {
          g.redeal_pending_by = body.playerId;
        });
        return json({ ok: true });
      }
      case "/respond-redeal": {
        const g = this.game;
        if (!g || !g.redeal_pending_by)
          return json({ ok: true });
        const { boy, girl } = this.currentMatchup();
        if (body.playerId === g.redeal_pending_by)
          return json({ ok: true });
        if (body.playerId !== boy && body.playerId !== girl)
          return json({ ok: true });
        await this.mutate(() => {
          if (body.accept) {
            g.cards = generateCards(g.reverse_chance, g.round_number);
            g.cards_visible_at = new Date(Date.now() + 3e3).toISOString();
            g.redeal_pending_by = null;
            g.redeal_countdown = true;
          } else {
            g.redeal_pending_by = null;
          }
        });
        return json({ ok: true });
      }
      case "/redeal-cards": {
        const g = this.game;
        if (!g || g.phase !== "playing")
          return json({ ok: true });
        await this.mutate(() => {
          g.cards = generateCards(g.reverse_chance, g.round_number);
          g.cards_visible_at = new Date(Date.now() + 3e3).toISOString();
        });
        return json({ ok: true });
      }
      case "/propose-round-result": {
        const g = this.game;
        if (!g || g.phase !== "playing")
          return json({ ok: true });
        if (body.round !== g.round_number)
          return json({ ok: true });
        if (g.round_result_pending_by)
          return json({ ok: true });
        const { boy, girl } = this.currentMatchup();
        if (body.winnerId !== boy && body.winnerId !== girl)
          return json({ ok: true });
        await this.mutate(() => {
          g.round_result_pending_by = body.playerId;
          g.round_result_pending_winner = body.winnerId;
        });
        return json({ ok: true });
      }
      case "/respond-round-result": {
        const g = this.game;
        if (!g || !g.round_result_pending_by)
          return json({ ok: true });
        if (body.round !== g.round_number)
          return json({ ok: true });
        if (body.playerId === g.round_result_pending_by)
          return json({ ok: true });
        await this.mutate(() => {
          if (body.accept)
            this.applyRoundResult(g.round_result_pending_winner, body.round);
          else {
            g.round_result_pending_by = null;
            g.round_result_pending_winner = null;
          }
        });
        return json({ ok: true });
      }
      case "/adjust-team-score": {
        const g = this.game;
        if (!g || body.team !== "boys" && body.team !== "girls")
          return json({ ok: true });
        if (!["playing", "finished"].includes(g.phase))
          return json({ ok: true });
        await this.mutate(() => {
          if (body.team === "boys")
            g.boys_score = Math.max(g.boys_score + body.delta, 0);
          else
            g.girls_score = Math.max(g.girls_score + body.delta, 0);
        });
        return json({ ok: true });
      }
      case "/set-paused": {
        const g = this.game;
        if (!g || g.phase !== "playing")
          return json({ ok: true });
        await this.mutate(() => {
          g.paused = !!body.paused;
        });
        return json({ ok: true });
      }
      case "/reset-to-lobby": {
        const g = this.game;
        if (!g)
          return json({ ok: true });
        await this.mutate(() => {
          g.phase = "lobby";
          g.round_number = 0;
          g.cards = [];
          g.cards_visible_at = null;
          g.reverse_chance = 10;
          g.paused = false;
          g.boys_score = 0;
          g.girls_score = 0;
          g.matchup_boys = [];
          g.matchup_girls = [];
        });
        return json({ ok: true });
      }
      case "/set-replay-code": {
        const g = this.game;
        if (!g)
          return json({ ok: false }, 404);
        if (g.replay_code)
          return json({ ok: true, replayCode: g.replay_code });
        await this.mutate(() => {
          g.replay_code = body.replayCode;
        });
        return json({ ok: true, replayCode: g.replay_code });
      }
      default:
        return json({ ok: false, reason: "not_found" }, 404);
    }
  }
};
__name(GameRoom, "GameRoom");

// src/index.js
var CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "content-type"
};
function withCors(res) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS))
    headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}
__name(withCors, "withCors");
var WORDS_A = [
  "ROBIN",
  "SPARROW",
  "FALCON",
  "PARROT",
  "TOUCAN",
  "MAGPIE",
  "HERON",
  "CONDOR",
  "OSPREY",
  "PUFFIN",
  "RAVEN",
  "SWALLOW",
  "STARLING",
  "PELICAN",
  "KESTREL",
  "ORIOLE",
  "THRUSH",
  "WARBLER",
  "PHOENIX",
  "EAGLE"
];
var WORDS_B = [
  "WHISTLE",
  "FEATHER",
  "BRANCH",
  "NEST",
  "MEADOW",
  "THICKET",
  "CANYON",
  "HARBOR",
  "PRAIRIE",
  "ORCHARD",
  "MARSH",
  "TREETOP",
  "HOLLOW",
  "GARDEN",
  "VALLEY",
  "RIDGE",
  "GROVE",
  "SHORELINE",
  "CLIFFSIDE",
  "WOODLAND"
];
function randomCode() {
  const a = WORDS_A[Math.floor(Math.random() * WORDS_A.length)];
  const b = WORDS_B[Math.floor(Math.random() * WORDS_B.length)];
  return `${a}${b}`;
}
__name(randomCode, "randomCode");
function randomReplayCode() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
}
__name(randomReplayCode, "randomReplayCode");
function roomStub(env, code) {
  const id = env.GAME_ROOM.idFromName(code.toUpperCase());
  return env.GAME_ROOM.get(id);
}
__name(roomStub, "roomStub");
async function callRoom(env, code, path, init) {
  return roomStub(env, code).fetch(`https://room${path}`, init);
}
__name(callRoom, "callRoom");
var src_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS")
      return new Response(null, { headers: CORS_HEADERS });
    if (!url.pathname.startsWith("/api/"))
      return new Response("not found", { status: 404 });
    const rest = url.pathname.slice("/api/".length);
    if (rest === "create") {
      const body = await request.json().catch(() => ({}));
      for (let attempt = 0; attempt < 10; attempt++) {
        const code2 = randomCode();
        const res2 = await callRoom(env, code2, "/create", {
          method: "POST",
          body: JSON.stringify({ code: code2, isDummy: !!body.isDummy })
        });
        const data = await res2.json();
        if (data.ok)
          return withCors(new Response(JSON.stringify({ ok: true, code: code2 }), { headers: { "content-type": "application/json" } }));
      }
      return withCors(new Response(JSON.stringify({ ok: false, reason: "unable_to_allocate_game_code" }), { status: 500, headers: { "content-type": "application/json" } }));
    }
    const slash = rest.indexOf("/");
    const code = (slash === -1 ? rest : rest.slice(0, slash)).toUpperCase();
    const subpath = slash === -1 ? "" : rest.slice(slash);
    if (!code)
      return new Response("not found", { status: 404 });
    if (subpath === "/ws") {
      return roomStub(env, code).fetch(`https://room/ws`, request);
    }
    if (subpath === "/create-replay") {
      const stateRes = await callRoom(env, code, "/state");
      const state = await stateRes.json();
      if (!state.ok)
        return withCors(new Response(JSON.stringify({ ok: false }), { status: 404 }));
      if (state.game.replay_code) {
        return withCors(new Response(JSON.stringify({ ok: true, code: state.game.replay_code }), { headers: { "content-type": "application/json" } }));
      }
      let newCode = null;
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = randomReplayCode();
        const res2 = await callRoom(env, candidate, "/create", {
          method: "POST",
          body: JSON.stringify({ code: candidate, isDummy: false, replayOf: code })
        });
        const data = await res2.json();
        if (data.ok) {
          newCode = candidate;
          break;
        }
      }
      if (!newCode)
        return withCors(new Response(JSON.stringify({ ok: false }), { status: 500 }));
      const claimRes = await callRoom(env, code, "/set-replay-code", { method: "POST", body: JSON.stringify({ replayCode: newCode }) });
      const claim = await claimRes.json();
      return withCors(new Response(JSON.stringify({ ok: true, code: claim.replayCode }), { headers: { "content-type": "application/json" } }));
    }
    const init = request.method === "GET" ? void 0 : { method: request.method, body: await request.text(), headers: { "content-type": "application/json" } };
    const res = await callRoom(env, code, subpath, init);
    return withCors(res);
  }
};

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-h0eXJk/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-h0eXJk/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
__name(__Facade_ScheduledController__, "__Facade_ScheduledController__");
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  GameRoom,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
