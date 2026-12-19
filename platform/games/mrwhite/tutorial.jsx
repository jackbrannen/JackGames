// Mr. White's How to Play: 16 tap-through screens. You have the odd word out
// and, as in the game, nobody tells you. 1-3 the words; 4-5 statements; 6-8
// talking, voting by raised hands, and Dan's voted out; 9-10 Dan was
// innocent, so there's a second round; 11 its clues; 12-14 you're caught and
// guess the real word; 15 you steal the win; 16 the three ways a game ends. You sit top
// right; Mia, Dan and Leo cluster bottom left. What's on one phone alone is
// shown with just that player, and you're hidden while the others' words
// show. Once out, Dan is faded.
// The look copies the real screens: the yellow word card, the round over each
// title, the outlined verdict and guess boxes, and the end's name-and-word grid.
import { at, Hand, Face, Bubble, bobAt, RaisedHand, Pulse, MockButton, Caret, PLAYER, ALONE, CREW, AREA, restOf } from "../../app/components/tutorial/pieces.jsx"
import { prog, glove, plan, doneBy, typed, typedEnd, easeBack, clamp01 } from "../../app/components/tutorial/motion.js"

const BG = "#2C2540"
const DARK = "#1F1829"
const MID = "#251E33"
const WL = "#464171"
const YELLOW = "#FBDF54"
const BLACK = "#000000"
const WHITE = "#FFFFFF"

const L = AREA.x
const W = AREA.w
const FOOT_Y = 312
const MINE = "Tea"
const REAL = "Coffee"

const CAST = [{ player: PLAYER.coral, label: "Mia" }, { player: PLAYER.blue, label: "Dan" }, { player: PLAYER.violet, label: "Leo" }]
const [MIA, DAN, LEO] = [0, 1, 2]
const YOU_REST = restOf(ALONE)
const DONE = 99999

// ─── Pieces ───────────────────────────────────────────────────────────────

const Dim = ({ children }) => <span style={{ opacity: 0.72, fontWeight: 600 }}>{children}</span>
const Put = ({ y, x = L, w = W, shown = 1, z = 7, style, children }) => shown > 0 && (
  <div style={{ position: "absolute", left: x, top: y, width: w, boxSizing: "border-box", color: WHITE, opacity: clamp01(shown), zIndex: z, ...style }}>{children}</div>
)
const Layer = ({ shown, children }) => shown > 0 && <div style={{ position: "absolute", inset: 0, opacity: clamp01(shown) }}>{children}</div>

const footer = (label, { shown = 1, pressed = 0, secondary = false } = {}) => (
  <MockButton x={AREA.cx} y={FOOT_Y} w={W} h={38} bg={secondary ? WL : YELLOW} ink={secondary ? WHITE : BLACK} label={label} size={15} shown={shown} pressed={pressed} />
)

// A page's heading: the round, then its title.
const Page = ({ round = 1, title, shown = 1 }) => (
  <>
    <Put y={18} shown={shown} style={{ fontSize: 11.5, fontWeight: 800, lineHeight: 1.3 }}><span style={{ opacity: 0.75 }}>Round {round}</span></Put>
    <Put y={34} shown={shown} style={{ fontSize: 23, fontWeight: 900, lineHeight: 1.2, letterSpacing: "-0.4px" }}>{title}</Put>
  </>
)

// Who's still in, and who's out.
const Chips = ({ y, names, out }) => (
  <Put y={y} style={{ display: "flex", gap: 6 }}>
    {names.map(n => <span key={n} style={{ background: MID, padding: "6px 10px", fontSize: 13.5, fontWeight: 700, lineHeight: 1.2, opacity: out ? 0.65 : 1, textDecoration: out ? "line-through" : "none" }}>{n}</span>)}
  </Put>
)
const Roster = ({ names, out = [] }) => (
  <>
    <Put y={80} style={{ fontSize: 13.5, fontWeight: 800, lineHeight: 1.2 }}>Still in · {names.length}</Put>
    <Chips y={102} names={names} />
    {out.length > 0 && <><Put y={146} style={{ fontSize: 13.5, fontWeight: 800, lineHeight: 1.2 }}>Out</Put><Chips y={168} names={out} out /></>}
  </>
)
const ALL = ["You", "Mia", "Dan", "Leo"]
const LEFT = ["You", "Mia", "Leo"]

const You = ({ g, face, shown = 1, bob = 0 }) => (
  <>
    <Face {...ALONE} player={PLAYER.you} face={face} label="You" shown={shown} bob={bob} />
    {g && <Hand player={PLAYER.you} {...g} />}
  </>
)
// One of the others; `out` (0 to 1) fades someone who's been voted out.
const One = ({ i, face = "happy", shown = 1, out = 0, bob = 0 }) => (
  <div style={{ opacity: 1 - 0.6 * out }}><Face {...CREW[i]} player={CAST[i].player} label={CAST[i].label} face={face} shown={shown} bob={bob} /></div>
)
const Others = ({ t = 0, face, shown = 1, danOut = 0, talk = [] }) => CAST.map((c, i) => (
  <One key={c.label} i={i} face={face} shown={shown} out={i === DAN ? danOut : 0} bob={talk[i] ? bobAt(t, talk[i]) : 0} />
))

const spot = (dx, dy = 5) => ({ x: AREA.cx + dx, y: FOOT_Y + dy })
// Two players tap the button: half of them is enough to move on.
const pair = (a, b, start) => [
  plan(a, [{ tap: spot(-40), at: start }], undefined, 520),
  plan(b, [{ tap: spot(48, 2), at: start + 650 }], undefined, 520),
]

// ─── The words (screens 1-3) ──────────────────────────────────────────────

const CARD = { y: 46, h: 150 }
const cardStyle = { background: YELLOW, color: BLACK, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, letterSpacing: "-0.6px" }
const WordLabel = ({ shown }) => <Put y={24} shown={shown} style={{ fontSize: 12, fontWeight: 800, lineHeight: 1.3 }}><span style={{ opacity: 0.75 }}>Your word</span></Put>
const YourCard = ({ shown = 1, style }) => <Put y={CARD.y} z={12} shown={shown} style={{ height: CARD.h, ...cardStyle, fontSize: 40, ...style }}>{MINE}</Put>
const MenuNote = ({ shown }) => <Put y={212} shown={shown} style={{ fontSize: 13, lineHeight: 1.45 }}><Dim>Open the menu to see it again.</Dim></Put>

const S1_TAP = 2000
const S1P = plan(YOU_REST, [{ tap: spot(40), at: S1_TAP }])
const step1 = {
  text: "Everyone gets a secret word. Read it, then hide it.", ms: S1P.done + 400,
  scene: t => {
    const g = glove(t, { ...S1P, from: S1_TAP - 650 })
    const inn = prog(t, 350, 350, easeBack)
    const fly = prog(t, S1_TAP + 150, 450)
    return (
      <>
        <WordLabel shown={1 - fly} />
        {/* Hidden, it flies down to the menu's corner, as in the game. */}
        <YourCard shown={Math.min(prog(t, 350, 180), 1 - prog(t, S1_TAP + 400, 200))}
          style={{ transform: `translate(${-105 * fly}px, ${190 * fly}px) scale(${(0.85 + 0.15 * inn) * (1 - 0.85 * fly)})` }} />
        <MenuNote shown={1} />
        {footer("Hide my word", { shown: 1 - prog(t, S1_TAP + 200, 250), pressed: g.press })}
        <You g={g} />
      </>
    )
  },
}

const S2_AT = i => 700 + i * 350
const smallCard = i => ({ x: 14 + i * 106, y: 140, w: 100, h: 66 })
const TheirCards = ({ t, shown = 1 }) => CAST.map((c, i) => {
  const s = smallCard(i)
  const p = prog(t, S2_AT(i), 350, easeBack)
  const on = Math.min(prog(t, S2_AT(i), 180), shown)
  return (
    <div key={c.label}>
      <Put x={s.x} y={s.y - 22} w={s.w} shown={on} style={{ fontSize: 13, fontWeight: 900, lineHeight: 1.3 }}>{c.label}</Put>
      <Put x={s.x} y={s.y} w={s.w} shown={on} style={{ height: s.h, ...cardStyle, fontSize: 22, transform: `scale(${0.8 + 0.2 * p})` }}>{REAL}</Put>
    </div>
  )
})
const step2 = {
  text: "Everyone's word is the same, except one player's.", ms: 2600,
  scene: t => (
    <>
      <MenuNote shown={1 - prog(t, 100, 300)} />
      <TheirCards t={t} />
      <Others shown={prog(t, 300, 300)} />
      <You shown={1 - prog(t, 100, 300)} />
    </>
  ),
}
const step3 = {
  text: "The odd one out is Mr. White. The game never tells them!", ms: 2700,
  scene: t => {
    const gone = prog(t, 100, 300)
    const inn = prog(t, 500, 350)
    return (
      <>
        <TheirCards t={DONE} shown={1 - gone} />
        <WordLabel shown={inn} />
        <YourCard shown={inn} style={{ transform: `scale(${0.85 + 0.15 * prog(t, 500, 400, easeBack)})` }} />
        <Pulse x={AREA.cx} y={CARD.y + CARD.h / 2} w={W} h={CARD.h} t={t} start={1000} dur={1500} round={0} color={WHITE} />
        <Others shown={1 - gone} />
        <You shown={inn} face={t > 1300 ? "think" : "happy"} />
      </>
    )
  },
}

// ─── Statements (screens 4-5) ─────────────────────────────────────────────

// Each tail drops straight to its speaker, clear of the next bubble.
const bubbles = (you, mia, dan, leo) => [
  { x: 12, y: 174, tail: CREW[MIA].x, end: 334, says: mia[0], w: mia[1] },
  { x: 50, y: 219, tail: CREW[DAN].x, end: 328, says: dan[0], w: dan[1] },
  { x: 92, y: 264, tail: CREW[LEO].x, end: 337, says: leo[0], w: leo[1] },
  { x: 328 - you[1], y: 92, tail: 314, end: 72, says: you[0], w: you[1] },
]
const Talk = ({ t, says, at: times, gone = 0 }) => says.map((b, i) => <Bubble key={i} b={b} t={t} start={times[i]} gone={gone} />)
const SAID = [0, 0, 0, 0]

const CLUES = bubbles(["The British love it!", 160], ["It wakes me up.", 136], ["I like it black.", 130], ["I put milk in mine.", 154])
const S4_AT = [800, 1750, 3650, 2700]   // Mia, Dan, then you, then Leo
const step4 = {
  text: "Go around and say something true about your word, without saying it.", ms: 4800,
  scene: t => {
    const gone = prog(t, 100, 300)
    const inn = prog(t, 350, 300)
    return (
      <>
        <WordLabel shown={1 - gone} /><YourCard shown={1 - gone} />
        <Page title="Statements" shown={inn} />
        <Talk t={t} says={CLUES} at={S4_AT} />
        <Others t={t} shown={inn} talk={S4_AT} />
        <You face={t < 300 ? "think" : "happy"} bob={bobAt(t, S4_AT[3])} />
      </>
    )
  },
}

const S5 = pair(restOf(CREW[MIA]), YOU_REST, 1200)
const S5_GO = 2050
const step5 = {
  text: "When everyone has spoken, tap Finish statements.", ms: doneBy(...S5) + 200,
  scene: t => {
    const [a, b] = S5.map(p => glove(t, { ...p, from: p.taps[0] - 620 }))
    const go = prog(t, S5_GO, 250)
    return (
      <>
        <Page title="Statements" shown={1 - go} />
        <Page title="Discussion" shown={prog(t, S5_GO + 200, 300)} />
        <Talk t={DONE} says={CLUES} at={SAID} gone={prog(t, 100, 300)} />
        {footer("Finish statements", { shown: prog(t, 350, 300) * (1 - go), pressed: Math.max(a.press, b.press) })}
        <Others />
        <You g={b} />
        <Hand player={CAST[MIA].player} {...a} />
      </>
    )
  },
}

// ─── Discussion and the vote (screens 6-8) ────────────────────────────────

const TALK = bubbles(["It has to be Dan.", 144], ["Who drinks it black?", 164], ["Lots of people do!", 152], ["Dan's hiding something.", 184])
const S6_AT = [400, 1350, 3250, 2300]
const step6 = {
  text: "Now discuss who might be Mr. White.", ms: 4400,
  scene: t => (
    <>
      <Page title="Discussion" />
      <Talk t={t} says={TALK} at={S6_AT} />
      <Others t={t} talk={S6_AT} face={t > 400 ? "think" : "happy"} />
      <You bob={bobAt(t, S6_AT[3])} />
    </>
  ),
}

// Raised hands sit just above each face, yours just below your name.
const HAND_AT = [{ x: CREW[MIA].x, y: CREW[MIA].y - 42 }, null, { x: CREW[LEO].x, y: CREW[LEO].y - 42 }]
const Raised = ({ t, start, who, gone = 0 }) => who.map((w, k) => {
  const p = Math.min(prog(t, start + k * 260, 320, easeBack), 1 - gone)
  return w === "you"
    ? <RaisedHand key="you" x={ALONE.x} y={94} player={PLAYER.you} shown={p} />
    : <RaisedHand key={w} {...HAND_AT[w]} player={CAST[w].player} shown={p} />
})
const step7 = {
  text: "Accuse someone, then vote by raising your hands.", ms: 3400,
  scene: t => (
    <>
      <Page title="Discussion" />
      <Talk t={DONE} says={TALK} at={SAID} gone={prog(t, 100, 300)} />
      <Layer shown={prog(t, 350, 300)}><Roster names={ALL} /></Layer>
      <Pulse {...CREW[DAN]} w={38} h={38} t={t} start={700} dur={2500} round={99} />
      <Raised t={t} start={1400} who={[LEO, "you", MIA]} />
      <Others face="think" />
      <You />
    </>
  ),
}

// Screen 8: Dan's phone.
const YES_Y = 206
const S8_OUT = 1200, S8_YES = 2700
const S8P = plan(restOf(CREW[DAN]), [{ tap: spot(40), at: S8_OUT }, { tap: { x: AREA.cx + 44, y: YES_Y + 5 }, at: S8_YES }])
const Confirm = ({ shown, pressed }) => (
  <Layer shown={shown}>
    <Put y={84} z={30} style={{ height: 184, background: MID, boxShadow: "0 8px 30px rgba(0,0,0,0.5)", padding: "14px 16px" }}>
      <div style={{ fontSize: 17, fontWeight: 900, lineHeight: 1.25, marginBottom: 8 }}>Were you eliminated?</div>
      <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.45, opacity: 0.85 }}>If so, everyone will now find out whether or not you were Mr. White.</div>
    </Put>
    <div style={{ position: "absolute", inset: 0, zIndex: 31 }}>
      <MockButton x={AREA.cx} y={YES_Y} w={W - 32} h={34} bg={YELLOW} ink={BLACK} label="Yes, reveal me" size={14} pressed={pressed} />
      <MockButton x={AREA.cx} y={YES_Y + 38} w={W - 32} h={30} bg={DARK} ink={WHITE} label="Cancel" size={13} />
    </div>
  </Layer>
)
const Revealing = ({ shown }) => <Put y={130} shown={shown} style={{ fontSize: 28, fontWeight: 900, letterSpacing: "-0.5px", lineHeight: 1.2 }}>Revealing…</Put>
const step8 = {
  text: "Half or more? They're out, and tap I've been eliminated.", ms: S8P.done + 400,
  scene: t => {
    const g = glove(t, { ...S8P, from: 600 })
    const gone = prog(t, 100, 300)
    const ask = prog(t, S8_OUT + 150, 250)
    const sent = prog(t, S8_YES + 150, 250)
    return (
      <>
        <Layer shown={(1 - 0.75 * ask) * (1 - sent)}>
          <Page title="Discussion" /><Roster names={ALL} />
          {footer("I've been eliminated", { secondary: true, shown: prog(t, 350, 300), pressed: t < S8_OUT + 400 ? g.press : 0 })}
        </Layer>
        <Confirm shown={ask * (1 - sent)} pressed={t > S8_YES - 200 ? g.press : 0} />
        <Revealing shown={prog(t, S8_YES + 350, 300)} />
        <Raised t={DONE} start={0} who={[LEO, "you", MIA]} gone={gone} />
        <One i={MIA} face="think" shown={1 - gone} /><One i={DAN} face="think" /><One i={LEO} face="think" shown={1 - gone} />
        <You shown={1 - gone} />
        <Hand player={CAST[DAN].player} {...g} />
      </>
    )
  },
}

// ─── Not Mr. White (screens 9-10) ─────────────────────────────────────────

const Verdict = ({ shown, pop = 1 }) => (
  <Put y={80} shown={shown} style={{ height: 82, border: `3px solid ${WHITE}`, padding: "10px 14px", transform: `scale(${0.9 + 0.1 * pop})` }}>
    <div style={{ fontSize: 24, fontWeight: 900, lineHeight: 1.2, letterSpacing: "-0.4px" }}>Dan</div>
    <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.4 }}>was NOT Mr. White.</div>
  </Put>
)
const S9_AT = 1300
const step9 = {
  text: "Then everyone finds out if that was Mr. White.", ms: 2900,
  scene: t => {
    const inn = prog(t, 200, 300)
    const face = t > S9_AT + 250 ? "laugh" : "think"
    return (
      <>
        <Revealing shown={1 - prog(t, S9_AT - 250, 250)} />
        <Page title="The verdict is in" shown={prog(t, S9_AT, 300)} />
        <Verdict shown={prog(t, S9_AT, 250)} pop={prog(t, S9_AT, 400, easeBack)} />
        <One i={MIA} face="think" shown={inn} /><One i={DAN} face={face} /><One i={LEO} face="think" shown={inn} />
        <You shown={inn} />
      </>
    )
  },
}

const S10 = pair(restOf(CREW[LEO]), YOU_REST, 1100)
const S10_GO = 1950
const step10 = {
  text: "If it wasn't, play another round without them.", ms: doneBy(...S10) + 300,
  scene: t => {
    const [a, b] = S10.map(p => glove(t, { ...p, from: p.taps[0] - 620 }))
    const go = prog(t, S10_GO, 250)
    return (
      <>
        <Page title="The verdict is in" shown={1 - go} /><Verdict shown={1 - go} />
        <Page round={2} title="Statements" shown={prog(t, S10_GO + 200, 300)} />
        {footer("Next round", { shown: prog(t, 100, 300) * (1 - go), pressed: Math.max(a.press, b.press) })}
        <One i={MIA} face={go > 0.5 ? "happy" : "think"} /><One i={DAN} face="laugh" out={prog(t, S10_GO, 400)} /><One i={LEO} face={go > 0.5 ? "happy" : "think"} />
        <You g={b} />
        <Hand player={CAST[LEO].player} {...a} />
      </>
    )
  },
}

// ─── Round 2 (screen 11) ──────────────────────────────────────────────────

// New clues from everyone but Dan. Yours gives you away.
const CLUES_2 = bubbles(["You dunk the bag in it.", 182], ["It's my morning fix.", 154], ["", 0], ["I order mine iced.", 148]).filter(b => b.says)
const S11_AT = [600, 1550, 2500]   // Mia, Leo, then you
const step11 = {
  text: "Everyone who's still in gives a new clue.", ms: 4100,
  scene: t => {
    const face = t > 3000 ? "think" : "happy"
    return (
      <>
        <Page round={2} title="Statements" />
        <Talk t={t} says={CLUES_2} at={S11_AT} />
        <One i={MIA} face={face} bob={bobAt(t, S11_AT[0])} /><One i={DAN} face="laugh" out={1} /><One i={LEO} face={face} bob={bobAt(t, S11_AT[1])} />
        <You bob={bobAt(t, S11_AT[2])} />
      </>
    )
  },
}

// ─── Caught (screens 12-14) ───────────────────────────────────────────────

const step12 = {
  text: "This time, they vote you out!", ms: 3000,
  scene: t => (
    <>
      <Page round={2} title="Statements" shown={1 - prog(t, 100, 250)} />
      <Talk t={DONE} says={CLUES_2} at={SAID} gone={prog(t, 100, 300)} />
      <Layer shown={prog(t, 350, 300)}><Page round={2} title="Discussion" /><Roster names={LEFT} out={["Dan"]} /></Layer>
      <Pulse {...ALONE} w={38} h={38} t={t} start={700} dur={2100} round={99} />
      <Raised t={t} start={1300} who={[MIA, LEO]} />
      <One i={MIA} face="think" /><One i={DAN} face="laugh" out={1} /><One i={LEO} face="think" />
      <You face={t > 1300 ? "think" : "happy"} />
    </>
  ),
}

const S13_TYPE = 1500
const S13_TAP = typedEnd(REAL, S13_TYPE, 65) + 900
const S13P = plan(YOU_REST, [{ tap: spot(40), at: S13_TAP }])
const GuessBox = ({ shown = 1 }) => (
  <Layer shown={shown}>
    <Page round={2} title="Does the guess count?" />
    <Put y={80} style={{ height: 132, border: `3px solid ${WHITE}`, padding: "10px 14px" }}>
      {[["You guessed", 8], ["The real word", 0]].map(([label, mb]) => (
        <div key={label} style={{ marginBottom: mb }}>
          <div style={{ fontSize: 12, fontWeight: 800, opacity: 0.75, lineHeight: 1.3 }}>{label}</div>
          <div style={{ fontSize: 25, fontWeight: 900, lineHeight: 1.25, letterSpacing: "-0.4px" }}>{REAL}</div>
        </div>
      ))}
    </Put>
  </Layer>
)
const step13 = {
  text: "Caught, Mr. White gets one guess at everyone else's word.", ms: S13P.done + 500,
  scene: t => {
    const g = glove(t, { ...S13P, from: S13_TAP - 650 })
    const gone = prog(t, 100, 300)
    const inn = prog(t, 450, 300)
    const sent = prog(t, S13_TAP + 150, 250)
    const text = typed(REAL, t, S13_TYPE, 65)
    return (
      <>
        <Layer shown={1 - gone}><Page round={2} title="Discussion" /><Roster names={LEFT} out={["Dan"]} /></Layer>
        <Layer shown={inn * (1 - sent)}>
          <Page round={2} title="You were Mr. White!" />
          <Put y={76} style={{ fontSize: 14, lineHeight: 1.45 }}><Dim>Your word was </Dim><b style={{ fontWeight: 900 }}>{MINE}</b><Dim>. Everyone else had a different word.</Dim></Put>
          <Put y={132} style={{ height: 42, background: WL, display: "flex", alignItems: "center", padding: "0 14px", fontSize: 16, fontWeight: 700 }}>
            {text || <span style={{ opacity: 0.65 }}>Their word…</span>}{t >= S13_TYPE && <Caret t={t} color={WHITE} h={17} />}
          </Put>
          {footer("Submit guess", { shown: text ? 1 : 0.4, pressed: g.press })}
        </Layer>
        <GuessBox shown={prog(t, S13_TAP + 400, 300)} />
        <Raised t={DONE} start={0} who={[MIA, LEO]} gone={gone} />
        <One i={MIA} face="think" shown={1 - gone} /><One i={DAN} face="laugh" out={1} shown={1 - gone} /><One i={LEO} face="think" shown={1 - gone} />
        <You g={g} face="think" />
      </>
    )
  },
}

// Screen 14: No and It counts. Dan's out, but still gets a say here.
const COUNTS_X = L + W * 0.75 + 1
const S14 = [
  plan(restOf(CREW[LEO]), [{ tap: { x: COUNTS_X - 26, y: FOOT_Y + 6 }, at: 1400 }], undefined, 520),
  plan(restOf(CREW[DAN]), [{ tap: { x: COUNTS_X + 30, y: FOOT_Y + 2 }, at: 2100 }], undefined, 520),
]
const step14 = {
  text: "The others decide if the guess counts.", ms: doneBy(...S14) + 300,
  scene: t => {
    const [a, b] = S14.map(p => glove(t, { ...p, from: p.taps[0] - 620 }))
    const shown = prog(t, 350, 300) * (1 - prog(t, 2300, 250))
    return (
      <>
        <GuessBox />
        <MockButton x={L + W * 0.25 - 1} y={FOOT_Y} w={W / 2 - 2} bg={WL} ink={WHITE} label="No" size={15} shown={shown} />
        <MockButton x={COUNTS_X} y={FOOT_Y} w={W / 2 - 2} bg={YELLOW} ink={BLACK} label="It counts" size={15} shown={shown} pressed={Math.max(a.press, b.press)} />
        <Others shown={prog(t, 150, 300)} face="think" />
        <You face="think" />
        <Hand player={CAST[LEO].player} {...a} />
        <Hand player={CAST[DAN].player} {...b} />
      </>
    )
  },
}

// ─── The end (screens 15-16) ──────────────────────────────────────────────

const WORDS = [["You", MINE], ["Mia", REAL], ["Dan", REAL], ["Leo", REAL]]
const GameOver = ({ t }) => (
  <>
    <Put y={20} shown={prog(t, 450, 300)} style={{ fontSize: 25, fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.6px" }}>Mr. White guessed the word!</Put>
    {WORDS.map(([who, word], i) => {
      const p = prog(t, 750 + i * 160, 320)
      const mw = i === 0
      return (
        <Put key={who} y={92 + i * 42 + 10 * (1 - p)} shown={p} style={{ height: 39, display: "flex", alignItems: "stretch", fontWeight: 900 }}>
          <span style={{ width: 58, boxSizing: "border-box", paddingLeft: 12, display: "flex", alignItems: "center", fontSize: 13.5, background: mw ? YELLOW : DARK, color: mw ? BLACK : WHITE }}>{who}</span>
          <span style={{ flex: 1, paddingLeft: 14, display: "flex", alignItems: "center", fontSize: 18, letterSpacing: "-0.3px", background: MID }}>{word}</span>
        </Put>
      )
    })}
  </>
)
const step15 = {
  text: "If it does, Mr. White steals the win!", ms: 2400,
  scene: t => (
    <>
      <GuessBox shown={1 - prog(t, 100, 300)} />
      <GameOver t={t} />
      <Others face={t > 500 ? "laugh" : "think"} />
      <You face={t > 500 ? "laugh" : "think"} />
    </>
  ),
}

const ENDINGS = [
  ["Caught, and guesses wrong", "Everyone else wins"],
  ["Caught, and guesses right", "Mr. White wins"],
  ["Uncaught with only 2 players left", "Mr. White wins"],
]
const step16 = {
  text: "So there are three ways the game can end.", ms: 3200,
  scene: t => (
    <>
      <Layer shown={1 - prog(t, 100, 300)}><GameOver t={DONE} /></Layer>
      {ENDINGS.map(([when, who], i) => {
        const p = prog(t, 500 + i * 650, 350)
        const mw = i > 0
        return (
          <Put key={i} y={24 + i * 74 + 10 * (1 - p)} shown={p} style={{ height: 66, background: MID, padding: "11px 14px" }}>
            <div style={{ fontSize: 12, lineHeight: 1.35 }}><Dim>{when}</Dim></div>
            <div style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.3, letterSpacing: "-0.3px", color: mw ? YELLOW : WHITE }}>{who}</div>
          </Put>
        )
      })}
      <Others face={t > 400 ? "happy" : "laugh"} />
      <You face={t > 400 ? "happy" : "laugh"} />
    </>
  ),
}

export default {
  bg: BG, dark: DARK, btn: YELLOW, btnInk: BLACK,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10, step11, step12, step13, step14, step15, step16],
}
