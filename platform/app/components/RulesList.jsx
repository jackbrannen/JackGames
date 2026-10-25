// How to Play, from each game's rules.md ("## Title" then the paragraph).
const RAW = import.meta.glob("../../games/*/rules.md", { query: "?raw", import: "default", eager: true })

export function rulesFor(gameId) {
  const raw = RAW[`../../games/${gameId}/rules.md`] ?? ""
  return raw.split(/^## /m).map(s => s.trim()).filter(Boolean).map(section => {
    const [title, ...body] = section.split("\n")
    return [title.trim(), body.join("\n").trim()]
  })
}

export default function RulesList({ gameId, titleColor = "#FBDF54" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {rulesFor(gameId).map(([title, body]) => (
        <div key={title}>
          <div style={{ fontSize: 14, fontWeight: 800, color: titleColor, marginBottom: 4 }}>{title}</div>
          <div style={{ fontSize: 15, fontWeight: 500, color: "rgba(255,255,255,0.85)", lineHeight: 1.6 }}>{body}</div>
        </div>
      ))}
    </div>
  )
}
