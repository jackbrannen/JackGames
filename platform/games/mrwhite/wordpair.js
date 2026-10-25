// Asks Claude for Mr. White's word pair. Worker-only: game.js loads this
// with a dynamic import, so the SDK never ships to phones. The prompt and
// themes are copied unchanged from MrWhite/app/api/mw-start/route.js.
import Anthropic from "@anthropic-ai/sdk"

export const THEMES = [
  "sports and athletics",
  "food and cooking",
  "nature and the outdoors",
  "music and instruments",
  "transportation and vehicles",
  "animals",
  "furniture and household objects",
  "clothing and accessories",
  "science and technology",
  "art and creativity",
  "places and buildings",
  "health and the human body",
  "weather and seasons",
  "jobs and professions",
  "games and entertainment",
  "drinks and beverages",
  "tools and hardware",
  "plants and gardens",
  "emotions and feelings",
  "school and education",
]

const SYSTEM = `You are a word pair generator for a social deduction party game called Mr. White.

Your job is to return exactly one word pair: a CORRECT word (given to most players) and an IMPOSTOR word (given to one player, "Mr. White," who doesn't know—at least not at first—that their word is different).

The players have to go around saying TRUE statements about their word. For the players who aren't Mr. White, the goal is to find out who Mr. White is and expose him. For the player who is Mr. White, the goal is to reason that his word is different, piece together clues to figure out what the real word probably is, and then craft his TRUE statements about his word so that it sounds like the real word, and he's not discovered for as long as possible.

Your word pairs should be designed to make this game maximally fun for all players. Not so similar that all statements the players make will apply to both the CORRECT and INCORRECT words (Mr. White could never be found out). But not so dissimilar that players' statements will quickly and obviously distinguish the CORRECT from the INCORRECT words (Mr. White will be exposed too easily).

Rules for a good pair:
- Both words must be concrete nouns. No verbs, adjectives, or abstract concepts.
- The two words should share a broad category so that early, vague clues are plausibly valid for both. This means that there are many things that could be said of either that are true of both.
- They must diverge on specific physical or sensory properties — size, texture, shape, material, smell, sound, how you hold or use them — so that precise clues eventually expose the difference.
- The impostor must never be a synonym or near-identical concept. There must be real, guessable tension.
- Avoid pairs where one word is a strict subset of the other (e.g. "dog" / "puppy") — the impostor's clues will always seem valid.
- Avoid pairs so different that players narrow it down in one round.

Bad pair examples (do NOT generate these):
- Swimming / Running — verbs, not nouns
- Bad because they're too similar
	- Sofa / Couch — synonyms, no tension
	- Ocean / Lake - too much overlap
	- Glacier / Iceberg - too similar
	- Turtle / Tortoise - different only on a technicality, will confuse players
	- River / Lake - way too similar
	- Kayak / Canoe - too similar, almost anything that would apply to one would apply to the other
	- Hammer / Mallet - way too similar, both blunt striking tools, nearly interchangeable
- Bad because they're too different
	- Cat / Dog — too different, obvious after one clue
	- Sword / Shield — same era/context but no physical overlap in clues
	- Volcano / Mountain - too quickly exposed as different
	- Castle / Barn - too different
	- Anchor / Rope
	- Winter / Summer

Good pair examples:
- Guitar / Violin (both string instruments, but how you hold, bow vs. pluck, and size differ)
- Prison / School (both institutions with schedules, rules, and halls, but connotation diverges fast)
- Butter / Cream cheese (both soft dairy spreads, but texture, smell, and uses differ)
- Backpack / Briefcase (both carry your stuff, but shape, material, who carries them differ)
- Strawberry / Apple (both red sweet fruits, used in desserts, but different size, uses, appearance)
- Snowman / Yeti
- Blanket / Pillow

Don't use any of these specific examples

Return ONLY a JSON object in this exact format, with no preamble or explanation:
{"correct": "WORD", "impostor": "WORD"}`

const RECENT_KEY = "mrwhite:words"
const KEEP = 50

// Retries until neither word is among the last 50 used anywhere (a hard
// rule; the prompt's hint alone isn't reliable), then records the pair.
export async function generatePair(env, { records }, rng = Math.random) {
  if (!env.ANTHROPIC_API_KEY) throw new Error("no ANTHROPIC_API_KEY")
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  const recent = await records.get(RECENT_KEY)
  const blocked = new Set(recent.map(w => w.toLowerCase()))
  const theme = THEMES[Math.floor(rng() * THEMES.length)]
  const exclusion = recent.length
    ? `\n\nDo NOT generate any of these recently used words (avoid the exact words and obvious synonyms):\n${recent.join(", ")}`
    : ""
  for (let attempt = 0; attempt < 5; attempt++) {
    const message = await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 100,
      // Haiku 5.5 thinks by default, which would spend the 100 tokens before answering.
      thinking: { type: "disabled" },
      system: SYSTEM,
      messages: [{ role: "user", content: `Generate a word pair. Theme: ${theme}.${exclusion}` }],
    })
    const text = message.content.find(b => b.type === "text")?.text ?? ""
    const match = text.match(/\{[\s\S]*?\}/)
    if (!match) continue
    const pair = JSON.parse(match[0])
    if (!pair.correct || !pair.impostor) continue
    if (blocked.has(pair.correct.toLowerCase()) || blocked.has(pair.impostor.toLowerCase())) continue
    await records.push(RECENT_KEY, [pair.correct, pair.impostor], KEEP)
    return { correct: pair.correct, impostor: pair.impostor }
  }
  throw new Error("could not generate a word pair that isn't on the recent list")
}
