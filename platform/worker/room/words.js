// Gives Banana Wars its dictionary. Imported by the room server only: the app
// shares the game's rules but never bundles the list (see
// games/bananawars/dictionary.js). Built by tools/banana-words/build.mjs.
import LIST from "../../data/bananawars-words.json"
import { useWords } from "../../games/bananawars/dictionary.js"

useWords(() => LIST.words)
