// Copycats' How to Play: 14 tap-through screens. 1 you write a question for
// Mia; 2 who asks whom, a round each; 3-5 Mia answers truthfully, everyone
// else writes a fake at once, and Mia watches the fakes come in; 6-7 you vote and like; 8-9 the
// fakes turn over, then the real answer; 10 the next round; 11-13 you and Leo
// write the same fake about Dan; 14 the final scores. You sit top right; Mia,
// Dan and Leo cluster bottom left. What's on one phone alone is shown with
// just that player.
// The look copies the real screens: purple page, the question in a dark box,
// lighter writing boxes, pick rows with likes beside them, and the results'
// points with who wrote and chose each answer.
import { Hand, Face, MockButton, Caret, PLAYER, ALONE, CREW, AREA, restOf } from "../../app/components/tutorial/pieces.jsx"
import { prog, glove, plan, everyoneTaps, doneBy, typed, typedEnd, easeBack, linear, clamp01 } from "../../app/components/tutorial/motion.js"
import { ThumbsUpIcon } from "../../app/components/Selections.jsx"

const BG = "#5C2D8C"
const DARK = "#3D1A70"
const MID = "#4A228C"
const WL = "#7A3AAA"
const YELLOW = "#FBDF54"
const GOOD = "#12BAAA"
const BLACK = "#000000"
const WHITE = "#FFFFFF"

const L = AREA.x
const W = AREA.w
const FOOT_Y = 312
const TYPE = 60
const DONE = 99999

const CAST = [{ player: PLAYER.coral, label: "Mia" }, { player: PLAYER.blue, label: "Dan" }, { player: PLAYER.violet, label: "Leo" }]
const [MIA, DAN, LEO] = [0, 1, 2]
const YOU_REST = restOf(ALONE)
const spot = { x: AREA.cx + 40, y: FOOT_Y + 5 }

const Q1 = "What was your first job?"
const TRUTH = "Dog walker"
const FAKE = "Lifeguard"
const Q2 = "What can't you live without?"
const TWIN = "Coffee"

// ─── Pieces ───────────────────────────────────────────────────────────────

const Dim = ({ children }) => <span style={{ opacity: 0.75, fontWeight: 600 }}>{children}</span>
const Strong = ({ children }) => <span style={{ fontWeight: 900 }}>{children}</span>
const Put = ({ y, x = L, w = W, shown = 1, z = 7, style, children }) => shown > 0 && (
  <div style={{ position: "absolute", left: x, top: y, width: w, boxSizing: "border-box", color: WHITE, opacity: clamp01(shown), zIndex: z, ...style }}>{children}</div>
)
const Layer = ({ shown, children }) => shown > 0 && <div style={{ position: "absolute", inset: 0, opacity: clamp01(shown) }}>{children}</div>
const footer = (label, { shown = 1, pressed = 0 } = {}) => (
  <MockButton x={AREA.cx} y={FOOT_Y} w={W} h={38} bg={YELLOW} ink={BLACK} label={label} size={15} shown={shown} pressed={pressed} />
)
const Title = ({ children }) => <Put y={18} style={{ fontSize: 21, fontWeight: 900, lineHeight: 1.2, letterSpacing: "-0.4px" }}>{children}</Put>
const Small = ({ y, children }) => <Put y={y} style={{ fontSize: 13, lineHeight: 1.4 }}>{children}</Put>

const You = ({ g, face, shown = 1 }) => (
  <>
    <Face {...ALONE} player={PLAYER.you} face={face} label="You" shown={shown} />
    {g && <Hand player={PLAYER.you} {...g} />}
  </>
)
const One = ({ i, face = "happy", shown = 1 }) => <Face {...CREW[i]} player={CAST[i].player} label={CAST[i].label} face={face} shown={shown} />
const Others = ({ face, shown }) => CAST.map((c, i) => <One key={c.label} i={i} face={face} shown={shown} />)

// "You asked Mia", over the question: the same spot all round.
const Question = ({ from, to, text, shown = 1 }) => (
  <Layer shown={shown}>
    <Put y={18} style={{ fontSize: 12.5, lineHeight: 1.3 }}><Strong>{from}</Strong><Dim> asked </Dim><Strong>{to}</Strong></Put>
    <Put y={38} style={{ height: 42, background: DARK, display: "flex", alignItems: "center", padding: "0 14px", fontSize: 16, fontWeight: 800, whiteSpace: "nowrap" }}>{text}</Put>
  </Layer>
)
const First = ({ shown }) => <Question from="You" to="Mia" text={Q1} shown={shown} />
const Second = ({ shown }) => <Question from="Mia" to="Dan" text={Q2} shown={shown} />

const Input = ({ y, t, text, hint, live }) => (
  <Put y={y} style={{ height: 46, background: WL, display: "flex", alignItems: "center", padding: "0 14px", fontSize: 16, fontWeight: 700, whiteSpace: "nowrap" }}>
    {text || <span style={{ opacity: 0.65 }}>{hint}</span>}{live && <Caret t={t} color={WHITE} h={17} />}
  </Put>
)
const Answered = ({ text, shown = 1 }) => (
  <Layer shown={shown}>
    <Small y={96}><Dim>Your answer</Dim></Small>
    <Put y={115} style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.3 }}>{text}</Put>
  </Layer>
)

// Someone types an answer and submits it: the note, the box and the button.
const answering = (text, rest, start = 900) => {
  const tap = typedEnd(text, start, TYPE) + 900
  return { text, start, tap, p: plan(rest, [{ tap: spot, at: tap }]) }
}
const handOf = (a, t) => glove(t, { ...a.p, from: a.tap - 620 })
const Answering = ({ t, a, note, hint, g }) => {
  const text = typed(a.text, t, a.start, TYPE)
  return (
    <>
      <Layer shown={prog(t, 400, 300) * (1 - prog(t, a.tap + 150, 200))}>
        <Small y={92}><Dim>{note}</Dim></Small>
        <Input y={118} t={t} text={text} hint={hint} live={t >= a.start} />
        {footer("Submit answer", { shown: text ? 1 : 0.4, pressed: g.press })}
      </Layer>
      <Answered text={a.text} shown={prog(t, a.tap + 350, 250)} />
    </>
  )
}

// ─── The questions (screens 1-2) ──────────────────────────────────────────

const S1_TAP = typedEnd(Q1, 500, TYPE) + 900
const S1P = plan(YOU_REST, [{ tap: spot, at: S1_TAP }])
const QuestionIn = ({ shown }) => <Layer shown={shown}><Title>Question in</Title><Small y={48}><Dim>Waiting for all players.</Dim></Small></Layer>
const step1 = {
  text: "First, everyone writes a personal question for someone.", ms: S1P.done + 300,
  scene: t => {
    const g = glove(t, { ...S1P, from: S1_TAP - 620 })
    const text = typed(Q1, t, 500, TYPE)
    return (
      <>
        <Layer shown={1 - prog(t, S1_TAP + 150, 200)}>
          <Title>You're asking Mia.</Title>
          <Input y={58} t={t} text={text} hint="Your question for Mia…" live={t >= 500} />
          {footer("Submit question", { shown: text ? 1 : 0.4, pressed: g.press })}
        </Layer>
        <QuestionIn shown={prog(t, S1_TAP + 350, 250)} />
        <You g={g} />
      </>
    )
  },
}

// Who asks whom, a round each. `now` is how far the highlight has moved down.
const RING = [["You", "ask", "Mia"], ["Mia", "asks", "Dan"], ["Dan", "asks", "Leo"], ["Leo", "asks", "you"]]
const Rounds = ({ t = DONE, now, shown = 1 }) => (
  <Layer shown={shown}>
    {RING.map(([a, verb, b], i) => {
      const p = prog(t, 400 + i * 300, 320)
      const lit = clamp01(1 - Math.abs(now - i))
      return (
        <div key={i}>
          <Put y={24 + i * 50} z={6} shown={p} style={{ height: 44, background: MID }} />
          <Put y={24 + i * 50} shown={lit} style={{ height: 44, background: YELLOW }} />
          <Put y={24 + i * 50} z={8} shown={p} style={{ height: 44, display: "flex", alignItems: "center", gap: 14, padding: "0 14px", color: lit > 0.5 ? BLACK : WHITE, fontSize: 16 }}>
            <span style={{ fontSize: 12.5 }}><Dim>Round {i + 1}</Dim></span>
            <span><Strong>{a}</Strong><Dim> {verb} </Dim><Strong>{b}</Strong></span>
          </Put>
        </div>
      )
    })}
  </Layer>
)
const step2 = {
  text: "Everyone asks one question and is asked one, a round each.", ms: 3000,
  scene: t => (
    <>
      <QuestionIn shown={1 - prog(t, 100, 250)} />
      <Rounds t={t} now={prog(t, 2000, 350) - 1} />
      <Others shown={prog(t, 300, 300)} />
      <You />
    </>
  ),
}

// ─── The answers (screens 3-5) ────────────────────────────────────────────

const S3 = answering(TRUTH, restOf(CREW[MIA]))
const step3 = {
  text: "The person being asked answers truthfully.", ms: S3.p.done + 300,
  scene: t => {
    const g = handOf(S3, t)
    const out = 1 - prog(t, 100, 250)
    return (
      <>
        <Rounds now={0} shown={out} />
        <First shown={prog(t, 400, 300)} />
        <Answering t={t} a={S3} g={g} note="You must answer truthfully." hint="Your answer…" />
        <One i={MIA} /><One i={DAN} shown={out} /><One i={LEO} shown={out} />
        <You shown={out} />
        <Hand player={CAST[MIA].player} {...g} />
      </>
    )
  },
}

// Screen 4: you, Dan and Leo all write at once. Theirs show as dots, since you
// can't read them, and all three hands submit.
const THEIRS = [{ i: DAN, n: 11, start: 1150, per: 85 }, { i: LEO, n: 14, start: 1000, per: 80 }]
const S4_START = 900
const S4_TAP = 2900
const S4 = everyoneTaps([YOU_REST, restOf(CREW[DAN]), restOf(CREW[LEO])], { x: AREA.cx, y: FOOT_Y }, S4_TAP)
const S4_SENT = Math.max(...S4.map(p => p.taps[0])) + 150
const step4 = {
  text: "Everyone else secretly writes a fake that sounds like Mia.", ms: doneBy(...S4) + 400,
  scene: t => {
    const [a, b, c] = S4.map(p => glove(t, { ...p, from: p.taps[0] - 620 }))
    const out = 1 - prog(t, 100, 250)
    const inn = prog(t, 250, 250)
    const text = typed(FAKE, t, S4_START, TYPE)
    return (
      <>
        <First />
        <Answered text={TRUTH} shown={out} />
        <Layer shown={prog(t, 400, 300) * (1 - prog(t, S4_SENT, 200))}>
          <Small y={92}><Dim>Write something that sounds like Mia.</Dim></Small>
          <Input y={118} t={t} text={text} hint="Fake Mia's answer…" live={t >= S4_START && t < S4_TAP} />
          {THEIRS.map((w, row) => (
            <Put key={w.i} y={172 + row * 46} style={{ height: 40, background: MID, display: "flex", alignItems: "center", gap: 12, padding: "0 14px", fontSize: 14, whiteSpace: "nowrap" }}>
              <Strong>{CAST[w.i].label}</Strong>
              <span style={{ fontSize: 17, letterSpacing: "1px", opacity: 0.75 }}>{typed("•".repeat(w.n), t, w.start, w.per)}{t >= w.start && t < S4_TAP && <Caret t={t} color={WHITE} h={16} />}</span>
            </Put>
          ))}
          {footer("Submit answer", { shown: text ? 1 : 0.4, pressed: Math.max(a.press, b.press, c.press) })}
        </Layer>
        <Answered text={FAKE} shown={prog(t, S4_SENT + 200, 250)} />
        <One i={MIA} shown={out} /><One i={DAN} face="think" shown={inn} /><One i={LEO} face="think" shown={inn} />
        <You g={a} shown={inn} />
        <Hand player={CAST[DAN].player} {...b} />
        <Hand player={CAST[LEO].player} {...c} />
      </>
    )
  },
}

const COMING = [FAKE, "Paper route", "Ice cream shop"]
const S5_AT = i => 900 + i * 750
const Incoming = ({ t = DONE, shown }) => (
  <Layer shown={shown}>
    <Put y={94} style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.35 }}>Watch the answers come in. Stay quiet for now!</Put>
    {COMING.map((c, i) => {
      const p = prog(t, S5_AT(i), 320)
      return <Put key={c} y={148 + i * 42 + 12 * (1 - p)} shown={p} style={{ height: 38, background: MID, display: "flex", alignItems: "center", padding: "0 14px", fontSize: 15, fontWeight: 700 }}>{c}</Put>
    })}
  </Layer>
)
const step5 = {
  text: "Mia watches the fakes come in, but has to stay quiet.", ms: 3200,
  scene: t => {
    const out = 1 - prog(t, 100, 250)
    return (
      <>
        <First />
        <Answered text={FAKE} shown={out} />
        <Incoming t={t} shown={prog(t, 400, 300)} />
        <One i={MIA} face="shush" shown={prog(t, 250, 250)} /><One i={DAN} face="think" shown={out} /><One i={LEO} face="think" shown={out} />
        <You shown={out} />
      </>
    )
  },
}

// ─── The vote (screens 6-7) ───────────────────────────────────────────────

const OPTIONS = ["Paper route", TRUTH, "Ice cream shop", FAKE]   // yours sits last
const ROW_W = 220
const rowY = i => 78 + i * 45
const LIKED = 2
const LIKE_X = L + ROW_W + 20
const Like = ({ y, h, n, on }) => (
  <Put x={L + ROW_W + 6} y={y} w={28} style={{ height: h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, color: on ? YELLOW : WHITE }}>
    <span style={{ display: "flex", opacity: on ? 1 : 0.65 }}><ThumbsUpIcon filled={on} size={19} /></span>
    {n > 0 && <span style={{ fontSize: 12, fontWeight: 800, lineHeight: 1 }}>{n}</span>}
  </Put>
)
const VOTE_1 = { who: "Mia", q: Q1, options: OPTIONS }
const VOTE_2 = { who: "Dan", q: Q2, options: ["Naps", "Cheese", TWIN] }
const Ballot = ({ v = VOTE_1, pick, liked = false, shown = 1 }) => (
  <Layer shown={shown}>
    <Title>Which answer is {v.who}'s?</Title>
    <Small y={46}><Dim>“{v.q}”</Dim></Small>
    {v.options.map((o, i) => {
      const on = pick === o
      const mine = i === v.options.length - 1
      return (
        <Layer key={o} shown={mine ? 0.65 : 1}>
          <Put y={rowY(i)} w={ROW_W} style={{ height: 40, background: on ? YELLOW : MID, color: on ? BLACK : WHITE, display: "flex", alignItems: "center", gap: 10, padding: "0 12px", fontSize: 15, fontWeight: on ? 900 : 700, whiteSpace: "nowrap" }}>
            <span style={{ width: 18, height: 18, boxSizing: "border-box", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900, flexShrink: 0,
              background: on ? BLACK : "transparent", color: YELLOW, border: on ? "none" : "2px solid rgba(255,255,255,0.75)" }}>{on ? "✓" : ""}</span>
            {o}{mine && <span style={{ fontSize: 12 }}><Dim>your answer</Dim></span>}
          </Put>
          <Like y={rowY(i)} h={40} on={liked && i === LIKED} n={liked && i === LIKED ? 1 : 0} />
        </Layer>
      )
    })}
  </Layer>
)
const S6_PICK = 1500, S6_SEND = 2600
const S6P = plan(YOU_REST, [{ tap: { x: L + 130, y: rowY(1) + 24 }, at: S6_PICK }, { tap: spot, at: S6_SEND }])
const step6 = {
  text: "Then everyone else votes for the answer they think is real.", ms: S6P.done + 300,
  scene: t => {
    const g = glove(t, { ...S6P, from: S6_PICK - 620 })
    const out = 1 - prog(t, 100, 250)
    const inn = prog(t, 400, 300)
    const pick = t >= S6_PICK ? TRUTH : null
    return (
      <>
        <First shown={out} /><Incoming shown={out} />
        <Ballot pick={pick} shown={inn} />
        {footer(pick ? "Lock in vote" : "Pick an answer", { shown: inn * (pick ? 1 : 0.4) * (1 - prog(t, S6_SEND + 150, 250)), pressed: t > S6_SEND - 200 ? g.press : 0 })}
        <One i={MIA} face="shush" shown={out} />
        <You g={g} shown={prog(t, 250, 250)} />
      </>
    )
  },
}

const S7_TAP = 1000
const S7P = plan(YOU_REST, [{ tap: { x: LIKE_X, y: rowY(LIKED) + 20 }, at: S7_TAP }])
const step7 = {
  text: "Like any answers you enjoy. It's just for fun!", ms: S7P.done + 300,
  scene: t => {
    const g = glove(t, { ...S7P, from: S7_TAP - 620 })
    return <><Ballot pick={TRUTH} liked={t >= S7_TAP} /><You g={g} /></>
  },
}

// ─── The results (screens 8-9, 13) ────────────────────────────────────────

const CARD_H = 50
const cardY = i => 92 + i * 55
// An answer turning over at `start`: its points, who wrote it, who chose it.
const Card = ({ t, i, start, c }) => {
  const turn = prog(t, start, 360, linear)
  const up = turn >= 0.5
  return (
    <>
      <Put y={cardY(i)} w={ROW_W} style={{ height: CARD_H, background: !up ? DARK : c.real ? GOOD : MID, display: "flex", alignItems: "center", gap: 10, padding: "0 9px", whiteSpace: "nowrap",
        transform: turn > 0 && turn < 1 ? `scaleY(${Math.abs(Math.cos(turn * Math.PI))})` : undefined }}>
        {up && (
          <>
            <span style={{ width: 34, flexShrink: 0, textAlign: "center", padding: "5px 0", fontSize: 16, fontWeight: 900, lineHeight: 1.2, background: c.pts ? YELLOW : WL, color: c.pts ? BLACK : WHITE }}>{c.pts ? `+${c.pts}` : "0"}</span>
            <span>
              <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 15.5, fontWeight: 800, lineHeight: 1.3 }}>
                {c.text}{c.twin && <span style={{ background: YELLOW, color: BLACK, fontSize: 12, fontWeight: 900, padding: "0 5px" }}>matched +1</span>}
              </span>
              <span style={{ display: "block", fontSize: 11.5, lineHeight: 1.35 }}>
                {c.real ? <Dim>The truth</Dim> : <><Dim>by </Dim><Strong>{c.by}</Strong></>}
                {c.chose && <><Dim> · chosen by </Dim><Strong>{c.chose}</Strong></>}
              </span>
            </span>
          </>
        )}
      </Put>
      {up && <Like y={cardY(i)} h={CARD_H} n={c.likes ?? 0} on={!!c.likes} />}
    </>
  )
}
const CARDS_1 = [
  { text: "Ice cream shop", by: "Leo", pts: 0, likes: 1 },
  { text: "Paper route", by: "Dan", pts: 1, chose: "Leo" },
  { text: FAKE, by: "You", pts: 1, chose: "Dan" },
  { text: TRUTH, real: true, pts: 2, chose: "You" },
]
const Cards = ({ t = DONE, cards, starts, shown = 1 }) => <Layer shown={shown}>{cards.map((c, i) => <Card key={c.text} t={t} i={i} start={starts[i]} c={c} />)}</Layer>
const FAKES_AT = [900, 1600, 2300, Infinity]

const step8 = {
  text: "The fakes turn over first. Each vote yours gets is 1 point.", ms: 3400,
  scene: t => {
    const inn = prog(t, 400, 300)
    return (
      <>
        <Ballot pick={TRUTH} liked shown={1 - prog(t, 100, 250)} />
        <First shown={inn} />
        <Cards t={t} cards={CARDS_1} starts={FAKES_AT} shown={inn} />
        <Others shown={prog(t, 300, 300)} />
        <You />
      </>
    )
  },
}
const step9 = {
  text: "Then the real answer. If you found it, you get 2 points!", ms: 2400,
  scene: t => {
    const face = t > 950 ? "laugh" : "happy"
    return (
      <>
        <First />
        <Cards t={t} cards={CARDS_1} starts={[0, 0, 0, 600].map(x => x || -9999)} />
        <Others face={face} />
        <You face={face} />
      </>
    )
  },
}

// ─── Round 2 (screens 10-13) ──────────────────────────────────────────────

const step10 = {
  text: "Next round, it's someone else's turn to be asked.", ms: 2400,
  scene: t => {
    const out = 1 - prog(t, 100, 250)
    const face = t > 350 ? "happy" : "laugh"
    return (
      <>
        <First shown={out} /><Cards cards={CARDS_1} starts={[0, 0, 0, 0]} shown={out} />
        <Rounds now={prog(t, 1100, 450)} shown={prog(t, 400, 300)} />
        <Others face={face} />
        <You face={face} />
      </>
    )
  },
}

const S11 = answering(TWIN, YOU_REST)
const Bonus = ({ shown = 1, pop = 1 }) => (
  <Put y={156} shown={shown} style={{ height: 40, background: YELLOW, color: BLACK, display: "flex", alignItems: "center", padding: "0 14px", fontSize: 14, whiteSpace: "pre", transform: `scale(${0.9 + 0.1 * pop})` }}>
    <Dim>Same answer as </Dim><Strong>Leo</Strong><Dim> · </Dim><Strong>+1 bonus</Strong>
  </Put>
)
const step11 = {
  text: "Write the same fake as someone else for a bonus point.", ms: S11.p.done + 1300,
  scene: t => {
    const g = handOf(S11, t)
    const out = 1 - prog(t, 100, 250)
    return (
      <>
        <Rounds now={1} shown={out} />
        <Second shown={prog(t, 400, 300)} />
        <Answering t={t} a={S11} g={g} note="Write something that sounds like Dan." hint="Fake Dan's answer…" />
        <Bonus shown={prog(t, S11.tap + 700, 200)} pop={prog(t, S11.tap + 700, 350, easeBack)} />
        <Others shown={out} />
        <You g={g} />
      </>
    )
  },
}

const CARDS_2 = [
  { text: TWIN, by: "You & Leo", pts: 1, chose: "Mia", twin: true },
  { text: "Naps", by: "Mia", pts: 1, chose: "Leo" },
  { text: "Cheese", real: true, pts: 2, chose: "You" },
]
// Screen 12: the vote again, so round 2 doesn't skip it.
const step12 = {
  text: "Everyone votes again, except Dan this time.", ms: S6P.done + 300,
  scene: t => {
    const g = glove(t, { ...S6P, from: S6_PICK - 620 })
    const out = 1 - prog(t, 100, 250)
    const inn = prog(t, 400, 300)
    const pick = t >= S6_PICK ? "Cheese" : null
    return (
      <>
        <Second shown={out} /><Answered text={TWIN} shown={out} /><Bonus shown={out} />
        <Ballot v={VOTE_2} pick={pick} shown={inn} />
        {footer(pick ? "Lock in vote" : "Pick an answer", { shown: inn * (pick ? 1 : 0.4) * (1 - prog(t, S6_SEND + 150, 250)), pressed: t > S6_SEND - 200 ? g.press : 0 })}
        <You g={g} />
      </>
    )
  },
}
const step13 = {
  text: "You and Leo both get the points for your matching fake.", ms: 3600,
  scene: t => {
    const out = 1 - prog(t, 100, 250)
    const inn = prog(t, 400, 300)
    const face = t > 2700 ? "laugh" : "happy"
    return (
      <>
        <Ballot v={VOTE_2} pick="Cheese" shown={out} />
        <Second shown={inn} />
        <Cards t={t} cards={CARDS_2} starts={[900, 1700, 2400]} shown={inn} />
        <Others shown={prog(t, 300, 300)} face={face} />
        <You face={face} />
      </>
    )
  },
}

// ─── The end (screen 14) ──────────────────────────────────────────────────

const SCORES = [["You", 11], ["Leo", 9], ["Mia", 7], ["Dan", 6]]
const step14 = {
  text: "Once everyone's been asked, the highest score wins!", ms: 2400,
  scene: t => {
    const out = 1 - prog(t, 100, 250)
    return (
      <>
        <Second shown={out} /><Cards cards={CARDS_2} starts={[0, 0, 0]} shown={out} />
        <Put y={20} shown={prog(t, 450, 300)} style={{ fontSize: 28, fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.6px" }}>You win!</Put>
        {SCORES.map(([who, n], i) => {
          const p = prog(t, 750 + i * 160, 320)
          return (
            <Put key={who} y={70 + i * 46 + 10 * (1 - p)} shown={p} style={{ height: 42, display: "flex", alignItems: "stretch" }}>
              <span style={{ width: 48, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 900, background: i ? WL : YELLOW, color: i ? WHITE : BLACK }}>{n}</span>
              <span style={{ flex: 1, paddingLeft: 14, display: "flex", alignItems: "center", fontSize: 16, fontWeight: 800, background: MID }}>{who}</span>
            </Put>
          )
        })}
        <Others face="laugh" />
        <You face="laugh" />
      </>
    )
  },
}

export default {
  bg: BG, dark: DARK, btn: YELLOW, btnInk: BLACK,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10, step11, step12, step13, step14],
}
