// The word list, held apart from the game: it's 1.8 MB, and only the room
// server checks words, so phones never download it. worker/room/words.js
// fills it in.
let source = null
let words = null

export function useWords(load) {
  source = load
  words = null
}

export function isWord(w) {
  words ??= new Set(source().split(" "))
  return words.has(w.toLowerCase())
}
