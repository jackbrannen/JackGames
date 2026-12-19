// Builds Banana Wars' dictionary, platform/data/bananawars-words.json:
// ENABLE (public domain) plus Wiktionary's English slang and internet slang
// (CC BY-SA), without acronyms, initialisms or abbreviations, plus extra.txt:
// our own list of words too new for ENABLE.
//
//   node tools/banana-words/build.mjs <an empty folder for the downloads>
//
// Rerun it only to refresh the list; a download already there is reused.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const dir = process.argv[2]
if (!dir) throw new Error("Give a folder for the downloads.")
mkdirSync(dir, { recursive: true })
const UA = { "User-Agent": "word-list-builder/1.0" }

const wait = ms => new Promise(r => setTimeout(r, ms))

async function cached(name, get) {
  const file = join(dir, name)
  if (!existsSync(file)) writeFileSync(file, await get())
  return readFileSync(file, "utf8")
}

async function category(title) {
  const out = []
  let more = {}
  do {
    const q = new URLSearchParams({ action: "query", format: "json", list: "categorymembers", cmtitle: `Category:${title}`, cmlimit: "500", cmnamespace: "0", cmprop: "title", maxlag: "5", ...more })
    let data
    for (let tries = 0; ; tries++) {
      const res = await fetch(`https://en.wiktionary.org/w/api.php?${q}`, { headers: UA })
      data = res.ok ? await res.json() : null
      if (data && !data.error) break
      if (tries >= 6) throw new Error(`${title}: ${res.status} ${JSON.stringify(data?.error ?? "")}`)
      // Wiktionary says how long to hold off; give it at least that.
      await wait(Math.max(Number(res.headers.get("retry-after")) || 0, 10 * (tries + 1)) * 1000)
    }
    out.push(...data.query.categorymembers.map(m => m.title))
    more = data.continue
    await wait(1500)
  } while (more)
  return out.join("\n")
}

const lines = t => t.split(/\r?\n/).filter(Boolean)
const enable = lines(await cached("enable1.txt", async () => {
  const res = await fetch("https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt", { headers: UA })
  if (!res.ok) throw new Error(`enable1.txt: ${res.status}`)
  return res.text()
}))
const cat = async title => lines(await cached(`${title.replaceAll(" ", "-")}.txt`, () => category(title)))
const slang = [...await cat("English slang"), ...await cat("English internet slang")]
const short = new Set([...await cat("English initialisms"), ...await cat("English acronyms"), ...await cat("English abbreviations")].map(w => w.toLowerCase()))

const ok = w => /^[a-z]{2,21}$/.test(w)
const base = new Set(enable.filter(ok))
const extra = new Set(slang.filter(w => ok(w) && !short.has(w) && !base.has(w)))
const ours = lines(readFileSync(new URL("extra.txt", import.meta.url), "utf8")).filter(l => !l.startsWith("#")).flatMap(l => l.split(/\s+/)).filter(ok)
// The lists hold slang in the singular; be generous and take its -s form.
const s = [...extra, ...ours].filter(w => !base.has(w) && !/(s|x|z|ch|sh)$/.test(w)).map(w => `${w}s`).filter(w => ok(w) && !short.has(w))
const all = [...new Set([...base, ...extra, ...ours, ...s])].sort()
writeFileSync(new URL("../../platform/data/bananawars-words.json", import.meta.url), `${JSON.stringify({ words: all.join(" ") })}\n`)
console.log(`${base.size} from ENABLE, ${extra.size} slang, ${ours.length} of ours, ${all.length} in all`)
for (const w of ["lol", "brb", "aa", "qi", "za", "yeet", "selfie", "rizz", "noob", "cat"]) console.log(w, all.includes(w))
console.log([...extra].filter((_, i) => i % Math.ceil(extra.size / 60) === 0).join(" "))
