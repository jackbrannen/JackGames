// Results after a vote (SPEC 9.5.4): answers with points, who wrote and
// chose them, matched bonuses, likes, None of the above, who skipped, then
// the scores so far. With `reveal` (see Reveal.jsx) the answers turn over
// one by one on the room's beat, from `first`, and the rest waits for them.
import { useRoomCtx } from "../room/RoomContext.js"
import { ThumbsUpIcon } from "./Selections.jsx"
import { Box, BoxText, Label, Section } from "./kit.jsx"
import { RevealCard, AfterReveal } from "./Reveal.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "./styles.js"
import { alpha, MUTED } from "../theme.js"

function LikeBadge({ count, size = 18 }) {
  const { theme } = useRoomCtx()
  return (
    <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, color: count > 0 ? theme.nameOnMid : alpha(theme.onMid, MUTED), minWidth: 24 }}>
      <ThumbsUpIcon filled={count > 0} size={size} />
      <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold }}>{count}</span>
    </div>
  )
}

const label = { fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, opacity: OPACITY.muted, flexShrink: 0 }

export default function Results({ question, items = [], notaCount = 0, skippedNames = [], scores = [], reveal, first = 0, after }) {
  const { theme } = useRoomCtx()
  const card = (key, i, node) => reveal ? <RevealCard key={key} reveal={reveal} i={first + i}>{node}</RevealCard> : <div key={key}>{node}</div>
  const later = node => reveal ? <AfterReveal reveal={reveal}>{node}</AfterReveal> : node
  return (
    <div>
      {question && (
        <>
          <Label>{question.authorName}'s question</Label>
          <Box kind="prompt" mb={28}><BoxText>{question.text}</BoxText></Box>
        </>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 28 }}>
        {items.map((item, i) => card(item.id, i, (
          <div data-testid="result" style={{ display: "flex", alignItems: "stretch", gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0, background: theme.mid, padding: "16px 20px", display: "flex", alignItems: "flex-start", gap: 14 }}>
              <div style={{ background: item.voteCount > 0 ? theme.accent : theme.wl, color: item.voteCount > 0 ? theme.onAccent : alpha(theme.onWl, 0.75), fontSize: 20, fontWeight: 900, minWidth: 44, textAlign: "center", padding: "6px 0", flexShrink: 0 }}>
                {item.voteCount > 0 ? `+${item.voteCount}` : "0"}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.3 }}>{item.text}</div>
                {/* Anonymous games pass no names; a match still shows its bonus. */}
                {(item.authorNames.length > 0 || item.isBonus) && (
                  <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 5, flexWrap: "wrap" }}>
                    {item.authorNames.length > 0 && <span style={label}>Written by</span>}
                    {item.authorNames.length > 0 && <span style={{ fontSize: 13, fontWeight: 700 }}>{item.authorNames.join(" & ")}</span>}
                    {item.isBonus && <span style={{ background: theme.accent, color: theme.onAccent, fontSize: 13, fontWeight: 900, padding: "1px 5px" }}>matched +1</span>}
                  </div>
                )}
                {item.voterNames.length > 0 && (
                  <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 3, flexWrap: "wrap" }}>
                    <span style={label}>Chosen by</span>
                    <span style={{ fontSize: 13, fontWeight: 600, opacity: 0.75 }}>{item.voterNames.join(", ")}</span>
                  </div>
                )}
              </div>
            </div>
            {item.likeCount !== undefined && <LikeBadge count={item.likeCount} />}
          </div>
        )))}
        {after}
        {later(<>
        {notaCount > 0 && (
          <div style={{ background: theme.mid, padding: "16px 20px", display: "flex", alignItems: "flex-start", gap: 14 }}>
            <div style={{ background: theme.wl, color: alpha(theme.onWl, 0.75), fontSize: 20, fontWeight: 900, minWidth: 44, textAlign: "center", padding: "6px 0" }}>{notaCount}</div>
            <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.3, opacity: 0.75 }}>None of the above</div>
          </div>
        )}
        {skippedNames.length > 0 && <div style={{ fontSize: 13, opacity: 0.65, fontWeight: 600, marginTop: 12 }}>Skipped: {skippedNames.join(", ")}</div>}
        </>)}
      </div>
      {later(<>
      {scores.length > 0 && (
        <div>
          <Section>Scores</Section>
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {scores.map((s, i) => (
              <div key={s.id} style={{ display: "flex" }}>
                <div style={{ background: s.rank === 1 ? theme.accent : theme.wl, color: s.rank === 1 ? theme.onAccent : alpha(theme.onWl, 0.85), fontSize: 20, fontWeight: 900, minWidth: 52, textAlign: "center", padding: "10px 0", flexShrink: 0 }}>{s.score}</div>
                <div style={{ background: theme.mid, padding: "10px 16px", flex: 1, display: "flex", alignItems: "center" }}>
                  <span style={{ fontSize: 17, fontWeight: 700 }}>{s.name}</span>
                </div>
                {s.likeCount !== undefined && <div style={{ marginLeft: 8, display: "flex", alignItems: "center" }}><LikeBadge count={s.likeCount} size={16} /></div>}
              </div>
            ))}
          </div>
        </div>
      )}
      </>)}
    </div>
  )
}
