// Under the final scores: the chain of base words, the best words of the
// game, and every round with every word each player typed.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { Recap, RecapCard, RecapBox, Dim, Strong, Names } from "../../../app/components/Recap.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"
import { Word } from "./parts.jsx"

export default function EndExtra() {
  const { view, theme, nameOf } = useRoomCtx()
  const { past, chain, most, best } = view.game ?? {}
  if (!past?.length) return null
  return (
    <>
      <Recap title="Highlights">
        <RecapCard label={<Dim>The chain</Dim>}>
          <div data-testid="chain" style={{ fontSize: FONT_SIZE.bodyLg, lineHeight: 1.5 }}>
            {chain.map((w, i) => <span key={i}>{i > 0 && <Dim> → </Dim>}<Strong>{w}</Strong></span>)}
          </div>
        </RecapCard>
        {most && (
          <RecapCard label={<Dim>Most matched</Dim>}>
            <RecapBox big text={most.text} ink={theme.onDark} sub={<><Dim>after </Dim><Strong>{most.base}</Strong><Dim> · typed by </Dim><Strong>{most.count}</Strong><Dim> players</Dim></>} />
          </RecapCard>
        )}
        {best && (
          <RecapCard label={<Dim>Best word</Dim>}>
            <RecapBox big text={best.text} ink={theme.onDark} sub={<><Dim>after </Dim><Strong>{best.base}</Strong><Dim> · </Dim><Strong>{best.pts}</Strong><Dim>{best.pts === 1 ? " point for " : " points for "}</Dim><Names ids={best.by} nameOf={nameOf} /></>} />
          </RecapCard>
        )}
      </Recap>
      <Recap>
        {past.map((r, i) => {
          const rows = Object.entries(r.scores).sort((a, b) => b[1] - a[1])
          const top = rows[0]?.[1] ?? 0
          return (
            <RecapCard key={i} label={<><Dim>Round {i + 1} · </Dim>{r.pickedBy ? <><Dim>picked by </Dim><Strong>{nameOf(r.pickedBy)}</Strong></> : <Dim>random word</Dim>}</>}>
              <RecapBox big text={r.base} ink={theme.onDark} />
              {rows.map(([id, pts]) => {
                const best = top > 0 && pts === top
                const words = r.words.filter(w => w.by === id)
                return (
                  <div key={id} data-testid="recap-player" style={{ marginTop: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: FONT_SIZE.small, marginBottom: 10 }}>
                      <span style={{ minWidth: 34, textAlign: "center", padding: "4px 0", fontWeight: FONT_WEIGHT.black, background: best ? theme.accent : theme.wl, color: best ? theme.onAccent : theme.onWl }}>{pts}</span>
                      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><Strong>{nameOf(id)}</Strong>{best && <Dim> · top scorer</Dim>}{!words.length && <Dim> · no words</Dim>}</span>
                    </div>
                    {words.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 14px", marginTop: 20, marginBottom: 4 }}>
                        {words.map((w, k) => <Word key={k} small text={w.text} n={w.n} phrase={w.phrase} zero={w.pts === 0} />)}
                      </div>
                    )}
                  </div>
                )
              })}
            </RecapCard>
          )
        })}
      </Recap>
    </>
  )
}
