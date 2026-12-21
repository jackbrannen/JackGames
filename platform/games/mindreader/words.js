// How Mind Reader compares words. Server only: it looks words up in the
// dictionary, which phones never download.
//
//   keyOf(text, base)    what a word is compared by. Capitals, spaces and the
//                        base word at the front are ignored, and plurals and
//                        verb endings come off: after "sand", "Castles",
//                        "sandcastle" and "sand castle" are all "castle".
//   nextBase(text, ...)  the base word a picked word turns into.
//   isGibberish(text)    obvious nonsense, never sent to Claude.
import { isWord } from "../bananawars/dictionary.js"

const IRREGULAR = {
  mice: "mouse", men: "man", women: "woman", children: "child", feet: "foot", teeth: "tooth", geese: "goose", people: "person", oxen: "ox",
  leaves: "leaf", knives: "knife", wives: "wife", lives: "life", wolves: "wolf", halves: "half", calves: "calf", shelves: "shelf",
  thieves: "thief", loaves: "loaf", scarves: "scarf", hooves: "hoof", elves: "elf",
}
// End in s without being a plural anyone would shorten.
const KEEP = new Set(("news lens series species pants jeans shorts scissors clothes glasses goggles pajamas overalls tights leggings trousers tongs pliers "
  + "always perhaps sometimes besides physics politics economics mathematics gymnastics athletics aerobics mechanics electronics genetics mars").split(" "))

// "Sand-castle!" → ["sand", "castle"]
const tokens = text => String(text).normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)

// "dogs" → "dog". Anything that isn't clearly a plural stays as it is.
export function singular(w) {
  if (IRREGULAR[w]) return IRREGULAR[w]
  if (KEEP.has(w) || w.length < 4) return w
  if (w.endsWith("men") && isWord(w.slice(0, -3) + "man")) return w.slice(0, -3) + "man"
  if (!w.endsWith("s") || /(ss|us|is)$/.test(w)) return w
  if (isWord(w.slice(0, -1))) return w.slice(0, -1)
  if (w.endsWith("ies") && isWord(w.slice(0, -3) + "y")) return w.slice(0, -3) + "y"
  if (w.endsWith("es") && isWord(w.slice(0, -2))) return w.slice(0, -2)
  return w
}

// Only ever for comparing: also takes off -ing and -ed, and the s of a
// compound the dictionary doesn't have ("sandcastles").
export function lemma(w) {
  const s = singular(w)
  if (s !== w || KEEP.has(w)) return s
  if (!isWord(w) && w.length > 4 && /[^sui]s$/.test(w)) return w.slice(0, -1)
  const stem = /^(.{3,})(?:ing|ed)$/.exec(w)?.[1]
  if (!stem) return w
  if (/(.)\1$/.test(stem) && isWord(stem.slice(0, -1)) && !isWord(stem)) return stem.slice(0, -1)
  const tries = /[^aeiou][aeiouy][^aeiouwxy]$/.test(stem) ? [stem + "e", stem] : [stem, stem + "e"]
  return tries.find(t => isWord(t)) ?? w
}

const same = (a, b) => a === b || lemma(a) === lemma(b)

// Where the base word ends at the front of these words:
// { rest: ["castle"], glued } or null when it isn't there.
function afterBase(words, base) {
  const b = tokens(base).join("")
  let seen = ""
  for (let i = 0; i < words.length; i++) {
    seen += words[i]
    if (same(seen, b)) return { rest: words.slice(i + 1), glued: false, at: i + 1 }
    if (seen.length > b.length) {
      const tail = seen.slice(b.length)
      if (b && seen.startsWith(b) && tail.length >= 3 && isWord(tail)) return { rest: [tail, ...words.slice(i + 1)], glued: true, at: i + 1 }
      return null
    }
  }
  return null
}

// "" when there's nothing but the base word.
export function keyOf(text, base) {
  const words = tokens(text)
  if (!words.length) return String(text).trim()
  const rest = afterBase(words, base)?.rest ?? words
  if (!rest.length) return ""
  return rest.slice(0, -1).join("") + lemma(rest[rest.length - 1])
}

// Claude sometimes calls unrelated words forms of one word (all of snow's
// phrases, once), so two words only merge when they start alike: "bedwetter"
// and "bedwetting", not "maid" and "man".
export function sameRoot(a, b) {
  let n = 0
  while (n < a.length && a[n] === b[n]) n++
  return n >= 3 && n >= (Math.min(a.length, b.length) * 2) / 3
}

// What a word says after the base word, for asking Claude once about "castle",
// "sandcastle" and "sand castle". Endings stay on: a plural can be a phrase
// when the singular isn't.
export function afterWord(text, base) {
  const words = tokens(text)
  const rest = afterBase(words, base)?.rest
  return (rest?.length ? rest : words).join("")
}

// "dogs" → "dog"; after "sand", "sand castles" → "castle". "carpet" after
// "car" isn't "pet": a joined word only comes apart when it's a phrase.
export function nextBase(text, base, isPhrase) {
  const typed = String(text).trim().replace(/\s+/g, " ")
  const words = tokens(typed)
  if (!words.length) return typed
  const raw = typed.split(/[\s-]+/)
  const found = afterBase(words, base)
  let out = raw.length === words.length ? raw : words
  let changed = false
  if (found?.rest.length && (!found.glued || isPhrase)) {
    out = found.glued ? found.rest : out.slice(found.at)
    changed = true
  }
  const last = out[out.length - 1]
  const one = singular(last.toLowerCase())
  if (one !== last.toLowerCase()) {
    // Keeps the capitals when only the ending comes off.
    out = [...out.slice(0, -1), last.toLowerCase().startsWith(one) ? last.slice(0, one.length) : one]
    changed = true
  }
  return changed ? out.join(" ") : typed
}

// Generous: a real word anywhere, or anything you could say out loud, is fine.
export function isGibberish(text) {
  const words = tokens(text)
  if (!words.length) return true
  return words.every(w => !isWord(w) && (/(.)\1{3,}/.test(w) || !/[aeiouy\d]/.test(w) || /[^aeiouy\d]{6,}/.test(w)))
}
