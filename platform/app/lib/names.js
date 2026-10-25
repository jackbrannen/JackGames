// "Sam", "Sam and Alex", "Sam, Alex and Jo"
export function listNames(names) {
  if (names.length <= 1) return names[0] ?? ""
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
}
