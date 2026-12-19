// Faker's How to Play: 14 tap-through screens following your own hot take.
// 1-2 you write it; 3-4 it comes up and you vote; 5-6 you learn, alone, that
// you're the faker; 7-8 everyone argues out loud; 9 Dan votes on who's faking;
// 10 you, the faker, don't: you tap Okay and wait; 11-13 the reveal and its
// points; 14 the final scores. You sit top right;
// Mia, Dan and Leo cluster bottom left, and only show while the whole room
// is involved: what's on one phone alone (your vote, the faker's news, Dan's
// vote) is shown with just that player.
// The look copies the real screens (screens/Phases.jsx): crimson page, the
// take in a dark box, the gold secret box, tap-to-pick rows with a ring that
// turns into a ✓, and the reveal's cards turning over.
import { at, Hand, Face, Pulse, MockButton, Caret, PLAYER, ALONE, CREW, AREA, restOf } from "../../app/components/tutorial/pieces.jsx"
import { prog, glove, plan, typed, typedEnd, easeBack, linear, clamp01 } from "../../app/components/tutorial/motion.js"

const BG = "#B3263A"
const DARK = "#6E1322"
const PANEL = "#9C1F31"
const WL = "#C23A4D"
const GOLD = "#F2C14E"
const GOLD_INK = "#2A1E05"
const WHITE = "#FFFFFF"
const RIGHT = "#8FE3A8"
const WRONG = "#FFC2C2"

const L = AREA.x
const W = AREA.w
const FOOT_Y = 312
const TYPE = 55
const TAKE = "A hot dog is a taco"

const CAST = [{ player: PLAYER.coral, label: "Mia" }, { player: PLAYER.blue, label: "Dan" }, { player: PLAYER.violet, label: "Leo" }]
const YOU_REST = restOf(ALONE)

// ─── Pieces ───────────────────────────────────────────────────────────────

const Dim = ({ children }) => <span style={{ opacity: 0.72, fontWeight: 600 }}>{children}</span>
const Strong = ({ children }) => <span style={{ fontWeight: 900 }}>{children}</span>

// Something on the page, from its top left corner.
const Put = ({ y, x = L, w = W, shown = 1, z = 7, style, children }) => shown > 0 && (
  <div style={{ position: "absolute", left: x, top: y, width: w, boxSizing: "border-box", color: WHITE, opacity: clamp01(shown), zIndex: z, ...style }}>{children}</div>
)
const Title = ({ y, shown, children }) => <Put y={y} shown={shown} style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.2, letterSpacing: "-0.3px" }}>{children}</Put>
const Note = ({ y, shown, children }) => <Put y={y} shown={shown} style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.45 }}>{children}</Put>

const footer = (label, { shown = 1, pressed = 0 } = {}) => (
  <MockButton x={AREA.cx} y={FOOT_Y} w={W} h={38} bg={GOLD} ink={GOLD_INK} label={label} size={15} shown={shown} pressed={pressed} />
)

// The take everyone's arguing about: the same spot on every screen.
const TAKE_Y = 20
const TAKE_H = 44
const takeStyle = { height: TAKE_H, background: DARK, display: "flex", alignItems: "center", padding: "0 14px", fontSize: 17, fontWeight: 800, whiteSpace: "nowrap" }
const Take = ({ shown = 1 }) => <Put y={TAKE_Y} shown={shown} z={9} style={takeStyle}>{TAKE}</Put>

const ROW_H = 36
const rowY = (top, i) => top + i * (ROW_H + 4)
const Rows = ({ top, options, pick, shown = 1 }) => options.map((o, i) => {
  const on = pick === o
  return (
    <Put key={o} y={rowY(top, i)} shown={shown} style={{ height: ROW_H, background: on ? GOLD : PANEL, color: on ? "#000000" : WHITE, display: "flex", alignItems: "center", gap: 10, padding: "0 12px", fontSize: 14.5, fontWeight: on ? 900 : 700 }}>
      <span style={{ width: 18, height: 18, boxSizing: "border-box", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900,
        background: on ? "#000000" : "transparent", color: GOLD, border: on ? "none" : "2px solid rgba(255,255,255,0.75)" }}>{on ? "✓" : ""}</span>
      {o}
    </Put>
  )
})

const You = ({ g, face }) => (
  <>
    <Face {...ALONE} player={PLAYER.you} face={face} label="You" />
    {g && <Hand player={PLAYER.you} {...g} />}
  </>
)
// The others. `talk[i]` is when that player starts talking: they bob a moment.
const bobAt = (t, start, dur = 900) => (t > start && t < start + dur ? -5 * Math.abs(Math.sin((t - start) / 130)) : 0)
const Others = ({ t, shown = 1, face = "happy", talk = [] }) => CAST.map((c, i) => (
  <Face key={c.label} {...CREW[i]} player={c.player} label={c.label} face={face} shown={shown} bob={talk[i] ? bobAt(t, talk[i]) : 0} />
))

// ─── Your hot take (screens 1-2) ──────────────────────────────────────────

const INPUT_Y = 80
const Writing = ({ t, text, caret, shown = 1 }) => (
  <>
    <Title y={20} shown={shown}>Write an opinion you think will split the room.</Title>
    <Put y={INPUT_Y} shown={shown} style={{ height: TAKE_H, background: PANEL, display: "flex", alignItems: "center", padding: "0 14px", fontSize: 16, fontWeight: 700, whiteSpace: "nowrap" }}>
      {text}{caret && <Caret t={t} color={WHITE} h={17} />}
    </Put>
  </>
)

const step1 = {
  text: "First, everyone writes a hot take.", ms: typedEnd(TAKE, 400, TYPE) + 700,
  scene: t => {
    const text = typed(TAKE, t, 400, TYPE)
    return (
      <>
        <Writing t={t} text={text} caret />
        {footer("Submit hot take", { shown: text ? 1 : 0.4 })}
        <You />
      </>
    )
  },
}

const TakeIn = ({ shown }) => (
  <>
    <Title y={20} shown={shown}>Hot take in</Title>
    <Note y={50} shown={shown}><Dim>Waiting for all players.</Dim></Note>
  </>
)
const S2_TAP = 700
const S2P = plan(YOU_REST, [{ tap: { x: AREA.cx + 40, y: FOOT_Y + 5 }, at: S2_TAP }])
const step2 = {
  text: "Submit it. Nobody sees who wrote it until the reveal.", ms: S2P.done + 300,
  scene: t => {
    const g = glove(t, { ...S2P, from: 150 })
    const sent = t >= S2_TAP + 150
    return (
      <>
        {sent ? <TakeIn shown={prog(t, S2_TAP + 150, 300)} /> : <><Writing t={t} text={TAKE} />{footer("Submit hot take", { pressed: g.press })}</>}
        <You g={g} />
      </>
    )
  },
}

// ─── The vote (screens 3-4) ───────────────────────────────────────────────

// Screen 3: the room's four takes in a pile; the top one goes up to its spot
// and turns over, and the rest wait their turn.
const PILE_Y = 150
const S3_GO = 1500
const step3 = {
  text: "Once everyone's in, the hot takes come up one at a time.", ms: 3300,
  scene: t => {
    const up = prog(t, S3_GO, 600)
    const turn = prog(t, S3_GO + 550, 360, linear)
    const rest = 1 - prog(t, 2750, 350)
    return (
      <>
        <TakeIn shown={1 - prog(t, 150, 300)} />
        {[3, 2, 1, 0].map(i => {
          const drop = prog(t, 500 + (3 - i) * 180, 350, easeBack)
          const top = i === 0
          const y = PILE_Y + i * 9 - 16 * (1 - drop)
          return (
            <Put key={i} y={top ? y + (TAKE_Y - y) * up : y} x={L + (top ? 0 : i * 5)} w={W - (top ? 0 : i * 10)} z={top ? 9 : 8 - i} shown={Math.min(prog(t, 500 + (3 - i) * 180, 180), top ? 1 : rest)}
              style={{ ...takeStyle, boxShadow: `0 0 0 1px ${BG}, 0 0 0 2px rgba(255,255,255,${top ? 0.3 * (1 - turn) : 0.3})`, transform: top && turn > 0 && turn < 1 ? `scaleY(${Math.abs(Math.cos(turn * Math.PI))})` : undefined }}>
              {top && turn >= 0.5 ? TAKE : ""}
            </Put>
          )
        })}
        <Others t={t} shown={prog(t, 250, 300)} />
        <You />
      </>
    )
  },
}

const VOTE_TOP = 112
const SIDES = ["Agree", "Disagree"]
const S4_PICK = 900, S4_SEND = 1900
const S4P = plan(YOU_REST, [
  { tap: { x: AREA.cx + 30, y: rowY(VOTE_TOP, 0) + ROW_H / 2 + 5 }, at: S4_PICK },
  { tap: { x: AREA.cx + 40, y: FOOT_Y + 5 }, at: S4_SEND },
])
const Voted = ({ children, shown }) => (
  <>
    <Note y={78} shown={shown}><Dim>You voted </Dim>{children}<Dim>.</Dim></Note>
    <Note y={100} shown={shown}><Dim>Waiting for all players.</Dim></Note>
  </>
)
const step4 = {
  text: "Secretly vote what you really think.", ms: S4P.done + 300,
  scene: t => {
    const g = glove(t, { ...S4P, from: 300 })
    const pick = t >= S4_PICK ? "Agree" : null
    const sent = t >= S4_SEND + 150
    const inn = prog(t, 150, 300)
    return (
      <>
        <Take />
        {sent
          ? <Voted shown={prog(t, S4_SEND + 150, 300)}><Strong>Agree</Strong></Voted>
          : (
            <>
              <Title y={78} shown={inn}>Agree or disagree?</Title>
              <Rows top={VOTE_TOP} options={SIDES} pick={pick} shown={inn} />
              {footer(pick ? "Vote Agree" : "Agree or disagree?", { shown: (pick ? 1 : 0.4) * inn, pressed: t > S4_SEND - 200 ? g.press : 0 })}
            </>
          )}
        <Others t={t} shown={1 - prog(t, 0, 250)} />
        <You g={g} />
      </>
    )
  },
}

// ─── The faker (screens 5-6) ──────────────────────────────────────────────

const GOLD_Y = 74
const News = ({ shown = 1, pop = 1 }) => (
  <>
    <Put y={GOLD_Y} shown={shown} style={{ height: 88, background: GOLD, color: "#000000", display: "flex", alignItems: "center", padding: "0 14px", transform: `scale(${0.92 + 0.08 * pop})` }}>
      <div style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.35 }}>You are the faker. You will be arguing <b style={{ fontWeight: 900 }}>Disagree</b>, against what you actually voted.</div>
    </Put>
    <Note y={GOLD_Y + 98} shown={shown}><Dim>Only you can see this.</Dim></Note>
  </>
)
const MINE_H = 58
const Mine = ({ shown = 1, label = "You're the faker. Argue" }) => (
  <Put y={GOLD_Y} shown={shown} style={{ height: MINE_H, background: GOLD, color: "#000000", padding: "8px 14px" }}>
    <div style={{ fontSize: 11.5, fontWeight: 800, opacity: 0.75, lineHeight: 1.3 }}>{label}</div>
    <div style={{ fontSize: 22, fontWeight: 900, lineHeight: 1.2, letterSpacing: "-0.3px" }}>Disagree</div>
  </Put>
)

const step5 = {
  text: "Now the game secretly picks one faker. This time, it's you!", ms: 2300,
  scene: t => {
    const p = prog(t, 600, 350)
    return (
      <>
        <Take />
        <Voted shown={1 - prog(t, 250, 300)}><Strong>Agree</Strong></Voted>
        <News shown={p} pop={prog(t, 600, 400, easeBack)} />
        {footer("Got it", { shown: p })}
        <You face={t > 900 ? "shush" : "happy"} />
      </>
    )
  },
}

const S6_TAP = 2300
const S6P = plan(YOU_REST, [{ tap: { x: AREA.cx + 40, y: FOOT_Y + 5 }, at: S6_TAP }])
const step6 = {
  text: "The faker has to argue against what they really voted.", ms: S6P.done + 400,
  scene: t => {
    const g = glove(t, { ...S6P, from: S6_TAP - 600 })
    const seen = t >= S6_TAP + 150
    return (
      <>
        <Take />
        {seen ? <Mine shown={prog(t, S6_TAP + 150, 300)} /> : <><News />{footer("Got it", { pressed: g.press })}</>}
        <Pulse x={AREA.cx} y={GOLD_Y + 44} w={W} h={88} t={t} start={250} dur={1500} round={0} color={WHITE} />
        <You g={g} face="shush" />
      </>
    )
  },
}

// ─── Arguing (screens 7-8) ────────────────────────────────────────────────

// What each of them says, and where: every bubble's tail drops straight to
// its speaker, clear of the next bubble.
const SAYS = [
  { says: "It's meat in a folded shell!", x: 12, y: 174, w: 206, tail: CREW[0].x, end: 334 },
  { says: "Nobody orders a ballpark taco.", x: 50, y: 219, w: 226, tail: CREW[1].x, end: 328 },
  { says: "Open top. Fillings. Taco!", x: 92, y: 264, w: 192, tail: CREW[2].x, end: 337 },
]
const MY_SAYS = { says: "No tortilla, no taco!", x: 162, y: 92, w: 166, tail: 314, end: 72 }
const BUB_H = 36

function Bubble({ b, t, start, gone = 0 }) {
  const p = prog(t, start, 320, easeBack)
  const shown = Math.min(prog(t, start, 160), 1 - gone)
  if (shown <= 0) return null
  const up = b.end < b.y
  const base = up ? b.y + 2 : b.y + BUB_H - 2
  return (
    <div style={{ position: "absolute", inset: 0, opacity: shown, zIndex: 15, transformOrigin: `${b.tail}px ${b.end}px`, transform: `scale(${0.8 + 0.2 * p})` }}>
      <svg width="340" height="400" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <path d={`M${b.tail - 6} ${base}L${b.tail} ${b.end}L${b.tail + 6} ${base}Z`} fill={WHITE} />
      </svg>
      <div style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: BUB_H, borderRadius: 14, background: WHITE, color: "#2A0A10", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13.5, fontWeight: 800, whiteSpace: "nowrap" }}>{b.says}</div>
    </div>
  )
}

const S7_AT = [700, 1700, 2700]
const step7 = {
  text: "Everyone else argues the side they voted for, out loud.", ms: 3900,
  scene: t => (
    <>
      <Take />
      <Mine shown={1 - prog(t, 100, 300)} />
      {SAYS.map((b, i) => <Bubble key={i} b={b} t={t} start={S7_AT[i]} />)}
      <Others t={t} shown={prog(t, 200, 300)} talk={S7_AT} />
      <You face={t < 300 ? "shush" : "happy"} />
    </>
  ),
}

const step8 = {
  text: "Argue your fake side like you mean it, so nobody suspects you.", ms: 2600,
  scene: t => (
    <>
      <Take />
      {SAYS.map((b, i) => <Bubble key={i} b={b} t={t + 9999} start={0} />)}
      <Bubble b={MY_SAYS} t={t} start={500} />
      <Others t={t} face={t > 1500 ? "think" : "happy"} />
      <Face {...ALONE} player={PLAYER.you} label="You" bob={bobAt(t, 500)} />
    </>
  ),
}

// ─── Who's the faker? (screens 9-10) ──────────────────────────────────────

// Screen 9 is Dan's phone, so only Dan is there: he suspects you.
const WHO_TOP = 170
const DAN = 1
const DAN_STANCE = "You're arguing"
const S9_PICK = 1500, S9_SEND = 2500
const S9P = plan(restOf(CREW[DAN]), [
  { tap: { x: AREA.cx + 30, y: rowY(WHO_TOP, 0) + ROW_H / 2 + 5 }, at: S9_PICK },
  { tap: { x: AREA.cx + 40, y: FOOT_Y + 5 }, at: S9_SEND },
])
const NOTE_Y = GOLD_Y + MINE_H + 12
const Waiting = ({ shown = 1 }) => <Note y={NOTE_Y} shown={shown}><Dim>Waiting for all players.</Dim></Note>
const Dan = ({ shown = 1 }) => <Face {...CREW[DAN]} player={CAST[DAN].player} label="Dan" face="think" shown={shown} />
const step9 = {
  text: "Heard enough? Vote on who you think the faker is.", ms: S9P.done + 300,
  scene: t => {
    const g = glove(t, { ...S9P, from: 850 })
    const gone = prog(t, 100, 300)
    const inn = prog(t, 450, 300)
    const pick = t >= S9_PICK ? "You" : null
    const sent = t >= S9_SEND + 150
    return (
      <>
        <Take />
        {[...SAYS, MY_SAYS].map((b, i) => <Bubble key={i} b={b} t={t + 9999} start={0} gone={gone} />)}
        <Mine shown={inn} label={DAN_STANCE} />
        {sent
          ? <Waiting shown={prog(t, S9_SEND + 150, 300)} />
          : (
            <>
              <Title y={141} shown={inn}>Who's the faker?</Title>
              <Rows top={WHO_TOP} options={["You", "Mia", "Leo"]} pick={pick} shown={inn} />
              {footer(pick ? "Vote for You" : "Who's the faker?", { shown: (pick ? 1 : 0.4) * inn, pressed: t > S9_SEND - 200 ? g.press : 0 })}
            </>
          )}
        {CAST.map((c, i) => i !== DAN && <Face key={c.label} {...CREW[i]} player={c.player} label={c.label} face="think" shown={1 - gone} />)}
        <Dan />
        <Face {...ALONE} player={PLAYER.you} label="You" shown={1 - gone} />
        <Hand player={CAST[DAN].player} {...g} />
      </>
    )
  },
}

// Screen 10: back to your phone, which has nobody to vote for.
const S10_TAP = 2100
const S10P = plan(YOU_REST, [{ tap: { x: AREA.cx + 40, y: FOOT_Y + 5 }, at: S10_TAP }])
const step10 = {
  text: "The faker doesn't vote. Just wait for the others.", ms: S10P.done + 300,
  scene: t => {
    const g = glove(t, { ...S10P, from: S10_TAP - 650 })
    const gone = prog(t, 100, 300)
    const inn = prog(t, 450, 300)
    const sent = t >= S10_TAP + 150
    return (
      <>
        <Take />
        {gone < 1 && <><Mine shown={1 - gone} label={DAN_STANCE} /><Waiting shown={1 - gone} /></>}
        <Mine shown={inn} />
        {sent
          ? <Waiting shown={prog(t, S10_TAP + 150, 300)} />
          : <><Title y={144} shown={inn}>Wait for the other players to vote.</Title>{footer("Okay", { shown: inn, pressed: g.press })}</>}
        <Dan shown={1 - gone} />
        <Face {...ALONE} player={PLAYER.you} label="You" shown={inn} />
        <Hand player={PLAYER.you} {...g} />
      </>
    )
  },
}

// ─── The reveal (screens 11-13) ───────────────────────────────────────────

// A card turning over: its dark back, then its face.
function Flip({ t, start, y, h, bg = PANEL, ink = WHITE, style, children }) {
  const p = prog(t, start, 360, linear)
  const open = p >= 0.5
  return (
    <Put y={y} style={{ height: h, background: open ? bg : DARK, color: ink, display: "flex", alignItems: "center", padding: "0 10px", whiteSpace: "nowrap", transform: p > 0 && p < 1 ? `scaleY(${Math.abs(Math.cos(p * Math.PI))})` : undefined, ...style }}>
      {open && children}
    </Put>
  )
}
const VOTES = [
  { who: "You", side: "Agree", faker: true },
  { who: "Mia", side: "Agree", picked: "Dan" },
  { who: "Dan", side: "Disagree", picked: "You", ok: true },
  { who: "Leo", side: "Agree", picked: "Dan" },
]
const VOTE_H = 27
const voteY = i => 166 + i * (VOTE_H + 3)
const FLIP_AT = i => 800 + i * 400
const FLIPPED = 99999
const Reveal = ({ t }) => (
  <>
    <Flip t={t} start={FLIP_AT(0)} y={GOLD_Y} h={38} bg={GOLD} ink={GOLD_INK} style={{ fontSize: 18, fontWeight: 900 }}>You were the faker</Flip>
    <Flip t={t} start={FLIP_AT(1)} y={115} h={24} style={{ fontSize: 12 }}><span><Dim>Written by </Dim><Strong>You</Strong></span></Flip>
    <Put y={146} style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.2 }}>Everyone's real answer</Put>
    {VOTES.map((v, i) => (
      <Flip key={v.who} t={t} start={FLIP_AT(2 + i)} y={voteY(i)} h={VOTE_H} style={{ fontSize: 12 }}>
        <span style={{ width: 18, fontWeight: 900, color: v.ok ? RIGHT : WRONG }}>{v.faker ? "" : v.ok ? "✓" : "✗"}</span>
        <span><Strong>{v.who}</Strong><Dim> voted </Dim><Strong>{v.side}</Strong>{v.faker ? <Dim> · faking</Dim> : <><Dim> · picked </Dim><Strong>{v.picked}</Strong></>}</span>
      </Flip>
    ))}
  </>
)
const Points = ({ dan = 0, you = 0 }) => (
  <>
    <Put y={292} shown={dan} style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.2 }}>Points</Put>
    <Put y={309} style={{ fontSize: 15, lineHeight: 1.3 }}>
      <span style={{ opacity: clamp01(dan) }}><Strong>Dan</Strong> <span style={{ color: GOLD, fontWeight: 900 }}>+1</span></span>
      <span style={{ opacity: clamp01(you) }}><Dim> · </Dim><Strong>You</Strong> <span style={{ color: GOLD, fontWeight: 900 }}>+2</span></span>
    </Put>
  </>
)

const step11 = {
  text: "Then the truth comes out: the faker, the writer and everyone's real vote.", ms: FLIP_AT(5) + 1000,
  scene: t => {
    const gone = prog(t, 100, 250)
    const inn = prog(t, 350, 250)
    return (
      <>
        <Take />
        {gone < 1 && <><Mine shown={1 - gone} /><Waiting shown={1 - gone} /></>}
        {inn > 0 && <div style={{ position: "absolute", inset: 0, opacity: inn }}><Reveal t={t} /></div>}
        <Others t={t} shown={prog(t, 250, 300)} face={t > FLIP_AT(0) + 300 ? "laugh" : "think"} />
        <You face={t > FLIP_AT(0) + 300 ? "laugh" : "happy"} />
      </>
    )
  },
}

const rowPulse = (t, i, dur = 1500) => <Pulse key={i} x={AREA.cx} y={voteY(i) + VOTE_H / 2} w={W} h={VOTE_H} t={t} start={300} dur={dur} round={0} />
const step12 = {
  text: "Spot the faker and you get a point.", ms: 2200,
  scene: t => (
    <>
      <Take /><Reveal t={FLIPPED} />
      {rowPulse(t, 2)}
      <Points dan={prog(t, 900, 300)} />
      <Others t={t} face="laugh" />
      <You face="laugh" />
    </>
  ),
}
const step13 = {
  text: "The faker gets a point for each player they fooled.", ms: 2200,
  scene: t => (
    <>
      <Take /><Reveal t={FLIPPED} />
      {rowPulse(t, 1)}{rowPulse(t, 3)}
      <Points dan={1} you={prog(t, 900, 300)} />
      <Others t={t} face="laugh" />
      <You face="laugh" />
    </>
  ),
}

// ─── The end (screen 14) ──────────────────────────────────────────────────

const FINAL = [["You", 4], ["Dan", 3], ["Mia", 2], ["Leo", 1]]
const step14 = {
  text: "After every hot take has had its round, the highest score wins.", ms: 2200,
  scene: t => {
    const gone = prog(t, 150, 300)
    return (
      <>
        {gone < 1 && <div style={{ position: "absolute", inset: 0, opacity: 1 - gone }}><Take /><Reveal t={FLIPPED} /><Points dan={1} you={1} /></div>}
        <Put y={24} shown={prog(t, 500, 300)} style={{ fontSize: 28, fontWeight: 900, lineHeight: 1.15, letterSpacing: "-0.5px" }}>You win!</Put>
        {FINAL.map(([who, n], i) => {
          const p = prog(t, 750 + i * 160, 320)
          return (
            <Put key={who} y={76 + i * 42 + 10 * (1 - p)} shown={p} style={{ height: 38, background: PANEL, display: "flex", alignItems: "center", gap: 12, fontSize: 15, fontWeight: 800 }}>
              <span style={{ width: 38, height: 38, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, background: i === 0 ? GOLD : WL, color: i === 0 ? GOLD_INK : WHITE }}>{n}</span>
              {who}
            </Put>
          )
        })}
        <Others t={t} face={t > 500 ? "happy" : "laugh"} />
        <You face={t > 500 ? "happy" : "laugh"} />
      </>
    )
  },
}

export default {
  bg: BG, dark: DARK, btn: GOLD, btnInk: GOLD_INK,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10, step11, step12, step13, step14],
}
