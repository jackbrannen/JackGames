// Under the co-op result: every round's prompts with everyone's answers.
// Answers several people gave are one dark chip with how many; the rest
// are light chips with who gave them.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, Dim, Strong } from "../../../app/components/Recap.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { PromptHeader } from "./parts.jsx"

const norm = t => t.trim().toLowerCase()

function outcome(r) {
  const short = r.target - r.achieved
  if (short <= 0) return [["needed", r.target], ["got", r.achieved], ...(short < 0 ? [["banked", -short]] : [])]
  if (short > r.bank) return [["needed", r.target], ["got", r.achieved], ["the bank ran out"]]
  return [["needed", r.target], ["got", r.achieved], ["used", short, "banked"]]
}

export default function EndExtra() {
  const { view, theme, nameOf } = useRoomCtx()
  const past = view.game?.past ?? []
  if (!past.length) return null
  return (
    <Recap>
      {past.map((r, ri) => {
        const ok = r.achieved >= r.target
        const parts = outcome(r)
        return (
          <RecapCard key={ri} bg={theme.panel} label={<>
            <Strong>Round {ri + 1}</Strong>
            <span style={{ color: ok ? theme.dark : theme.nameInk }}>
              {parts.map(([w, n, after], k) => <span key={k}><Dim>{k ? " · " : "  "}{w}</Dim>{n != null && <Strong> {n}</Strong>}{after && <Dim> {after}</Dim>}</span>)}
            </span>
          </>}>
            {r.prompts.map((p, i) => {
              const groups = []
              for (const [id, texts] of Object.entries(r.answers)) {
                const t = texts[i]
                const gr = groups.find(x => norm(x.text) === norm(t))
                if (gr) gr.ids.push(id)
                else groups.push({ text: t, ids: [id] })
              }
              groups.sort((a, b) => b.ids.length - a.ids.length)
              return (
                <div key={i} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <PromptHeader prompt={p} />
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {groups.map((gr, k) => {
                      const many = gr.ids.length > 1 && gr.text !== "🤷"
                      return (
                        <span key={k} style={{ background: many ? theme.dark : "#FFFFFF", color: many ? theme.onDark : theme.ink, padding: "6px 10px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, overflowWrap: "anywhere", maxWidth: "100%" }}>
                          {gr.text}{" "}
                          <span style={{ fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.moderate }}>{many ? `×${gr.ids.length}` : gr.ids.map(nameOf).join(", ")}</span>
                        </span>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </RecapCard>
        )
      })}
    </Recap>
  )
}
