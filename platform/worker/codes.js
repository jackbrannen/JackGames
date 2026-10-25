// Game codes are always two words (AUDIT section 9, item 7), e.g. ROBINMEADOW.
const FIRST = [
  "ROBIN", "SPARROW", "FALCON", "PARROT", "TOUCAN", "MAGPIE", "HERON", "CONDOR", "OSPREY", "PUFFIN",
  "RAVEN", "SWALLOW", "STARLING", "PELICAN", "KESTREL", "ORIOLE", "THRUSH", "WARBLER", "PHOENIX", "EAGLE",
  "FINCH", "WREN", "LARK", "PLOVER", "EGRET", "IBIS", "CRANE", "GOOSE", "OWL", "HAWK",
  "MAPLE", "CEDAR", "WILLOW", "BIRCH", "ASPEN", "HAZEL", "ACORN", "CLOVER", "THISTLE", "FERN",
]
const SECOND = [
  "WHISTLE", "FEATHER", "BRANCH", "NEST", "MEADOW", "THICKET", "CANYON", "HARBOR", "PRAIRIE", "ORCHARD",
  "MARSH", "TREETOP", "HOLLOW", "GARDEN", "VALLEY", "RIDGE", "GROVE", "SHORE", "CLIFF", "WOODLAND",
  "RIVER", "BROOK", "LAKE", "FIELD", "HILL", "MOOR", "GLEN", "DUNE", "BAY", "PEAK",
  "STONE", "CREEK", "SPRING", "FOREST", "ISLAND", "LAGOON", "PASTURE", "SUMMIT", "CAVE", "BRIDGE",
]

export function randomCode() {
  const a = FIRST[Math.floor(Math.random() * FIRST.length)]
  const b = SECOND[Math.floor(Math.random() * SECOND.length)]
  return a + b
}

// The two words of a code, so a lobby can wrap between them.
export function splitCode(code) {
  const a = FIRST.find(w => code.startsWith(w) && SECOND.includes(code.slice(w.length)))
  return a ? [a, code.slice(a.length)] : [code]
}
