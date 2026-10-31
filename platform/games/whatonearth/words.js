// Asks Claude for a game's words. Worker-only: game.js loads this with a
// dynamic import, so the SDK never ships to phones. The prompt is copied
// from WhatOnEarth/app/api/generate-words/route.js, plus a rule against
// two-noun descriptions like "pickle juice" (Jack, 2026-10-30); instead of a
// shared pool, each game gets its own batch, and the last 300 words used
// anywhere are excluded.
import Anthropic from "@anthropic-ai/sdk"

export const BATCH_SIZE = 50
const RECENT_KEY = "whatonearth:words"
const KEEP = 300

const prompt = `Generate ${BATCH_SIZE} words/phrases for a translation party game where players communicate using limited letters.

Rules:
- MOST should be 1-2 words. A few can be 3 words MAX.
- Must be guessable from creative letter usage - avoid obscure multi-word phrases
- Appropriate for 11-year-olds, can have slight edge
- Mix of: compound words, iconic terms, actions, cultural references, body parts, food items
- Should be "a thing" everyone knows, not generic descriptions
- NO generic adjective+noun (like "big sandwich" or "ugly sweater")
- Every multi-word entry must be ONE established thing with its own name, the kind of term a dictionary or everyday speech treats as a unit (cold shower, swear jar, belly button). Never two ordinary nouns stuck together that just describe something (pickle juice, dog bed, apple slice, cat hair)

Good examples (mostly 1-2 words):
- spooning
- flat earthers
- swear jar
- whipped cream
- area 51
- nude beach
- crop circles
- belly button
- speed dating
- trust fall

Bad examples (too long/obscure):
- middle school dance
- hot lava floor
- competitive eating contest

Bad examples (two things, not one term):
- pickle juice
- dog bed
- cat hair

Format: one per line, no numbering, no quotes, no punctuation.`

export async function generateWords(env, { records }) {
  if (!env.ANTHROPIC_API_KEY) throw new Error("no ANTHROPIC_API_KEY")
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  const recent = await records.get(RECENT_KEY)
  const blocked = new Set(recent.map(w => w.toLowerCase()))
  const message = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 2048,
    // Haiku 5.5 thinks by default; this is a plain list.
    thinking: { type: "disabled" },
    messages: [{ role: "user", content: prompt }],
  })
  const text = message.content.find(b => b.type === "text")?.text ?? ""
  const words = [...new Set(text.split("\n").map(l => l.trim()).filter(Boolean).map(l => l.charAt(0).toUpperCase() + l.slice(1)))]
    .filter(w => !blocked.has(w.toLowerCase()))
  if (words.length < 12) throw new Error(`only ${words.length} new words`)
  await records.push(RECENT_KEY, words, KEEP)
  return { words }
}
