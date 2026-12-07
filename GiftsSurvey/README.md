# Spiritual Gifts Survey

One-time affirmation exercise for Jack's community group. A standalone Cloudflare Worker with one Durable Object per room code. Phones connect over a WebSocket; the room keeps the votes and only ever sends who has finished and, once revealed, the totals.

| Path | What it is |
|---|---|
| `shared/content.js` | Gift list, participant list, host name (used by both Worker and app) |
| `worker/core.js` | All the rules: picking, voting, reveal, ending. No Cloudflare APIs |
| `worker/Room.js` | Durable Object: sockets (hibernating), storage |
| `worker/index.js` | Router: `/api/room/<CODE>/check`, `/ws`, `/reset`, then the app |
| `app/` | React app: `App.jsx` (code → name → room), `screens/Game.jsx` (every phase), `ui.jsx`, `connection.js` |

Room codes are fixed in `wrangler.toml` (`ROOM_CODES = "GIFTS,PRACTICE"`): `GIFTS` for the real night, `PRACTICE` to try it out. The bare address opens `GIFTS` directly; `https://<host>/PRACTICE` opens the practice room.

## Running locally

`node_modules`, `dist` and `.wrangler` are symlinks into `/tmp/giftsbuild/` (keeps build churn out of Dropbox). After a reboot:

```bash
rm -f node_modules dist .wrangler
mkdir -p /tmp/giftsbuild/dist /tmp/giftsbuild/wrangler
npm install && mv node_modules /tmp/giftsbuild/node_modules
ln -s /tmp/giftsbuild/node_modules node_modules
ln -s /tmp/giftsbuild/dist dist
ln -s /tmp/giftsbuild/wrangler .wrangler
```

1. `npx vite build`, then `npx wrangler dev --port 3434` (Worker + rooms, serves the built app).
2. `npx vite` serves the app with hot reload on **http://localhost:3424**, forwarding `/api` to 3434.

## Tests

1. `npx vitest run`: rules tests (`tests/core.test.js`).
2. `npm run e2e`: four phone-sized browsers play a full session in `PRACTICE` against 3434. Screenshots in `/tmp/giftsbuild/shots`.

## Resetting a room

`curl -X POST -H "x-reset-key: $KEY" https://<host>/api/room/PRACTICE/reset`. Add `?release=1` to also clear every claimed name: open phones show "Couldn't join" with a Pick your name button. Locally the key is `dev` (`.dev.vars`). In production the key is in `.reset-key` (gitignored; set with `npx wrangler secret put RESET_KEY`).

## Deploying

`npx wrangler deploy` (after `npx vite build`). Needs Jack's go-ahead in the same message, like every deploy.
