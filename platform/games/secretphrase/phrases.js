// Asks Claude for a game's secret phrases. Worker-only: game.js loads this
// with a dynamic import, so the SDK never ships to phones. The prompt is
// copied unchanged from SecretPhrase/app/api/generate-phrases/route.js;
// instead of a shared pool, each game gets its own batch, and the last 200
// phrases used anywhere are excluded.
import Anthropic from "@anthropic-ai/sdk"

export const BATCH_SIZE = 24
const RECENT_KEY = "secretphrase:phrases"
const KEEP = 200

const prompt = exclusionList => `Generate ${BATCH_SIZE} short phrases for a party game called Secret Phrase. One team secretly knows the phrase; their player must weave it naturally into a spoken answer to a random question, without the other team noticing.

Each phrase must:

Sound like something a real person might casually say as part of an answer to almost any question
Be 3–7 words, a complete fragment (not a single word or generic noun phrase)
Be genuinely odd, specific, or memorable — noticeable once you know to listen for it, but still plausible, not absurd
Work as a general-purpose fragment, not tied to one narrow topic
Have the oddity built into the phrase itself — not a generic clause with one weird word stapled onto the end

To keep the full set from feeling repetitive or pattern-matchable, distribute phrases across:

Sentence position/function — mix openers ("honestly, it still bugs me"), mid-sentence interruptions ("which, in hindsight, was a mistake"), standalone asides ("not that anyone asked"), and trailing clauses ("right before the power went out")

Grammatical shape — mix flat statements, questions ("who even does that anymore"), commands ("don't tell my mom"), and comparisons ("worse than it sounds")

Emotional register — mix wistful/mysterious, blunt/defensive, boastful, and dismissive tones

Oddity mechanism — mix specificity of timing, understatement, overstatement, non sequitur logic, and implied backstory as the source of the "odd" factor

Avoid leaning on any single template (e.g. don't let most phrases be "[preposition] + clause" or all end the same grammatical way).

Avoid these already-used phrases: ${exclusionList.length > 0 ? exclusionList.join("; ") : "(none yet)"}

Return exactly ${BATCH_SIZE} phrases as a JSON array of strings, no other text, no markdown formatting.`

export async function generatePhrases(env, { records }) {
  if (!env.ANTHROPIC_API_KEY) throw new Error("no ANTHROPIC_API_KEY")
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  const recent = await records.get(RECENT_KEY)
  const blocked = new Set(recent.map(p => p.toLowerCase()))
  const message = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 2048,
    // Haiku 5.5 thinks by default; this is a plain list.
    thinking: { type: "disabled" },
    messages: [{ role: "user", content: prompt(recent) }],
  })
  const text = message.content.find(b => b.type === "text")?.text ?? ""
  let phrases
  try {
    phrases = JSON.parse(text)
  } catch {
    const match = text.match(/\[[\s\S]*\]/)
    phrases = match ? JSON.parse(match[0]) : []
  }
  phrases = [...new Set((phrases ?? []).filter(p => typeof p === "string").map(p => p.trim()).filter(Boolean))]
    .filter(p => !blocked.has(p.toLowerCase()))
    .slice(0, BATCH_SIZE)
  if (phrases.length < BATCH_SIZE / 2) throw new Error(`only ${phrases.length} new phrases`)
  await records.push(RECENT_KEY, phrases, KEEP)
  return { phrases }
}
