// Overboard's How to Play: 13 tap-through screens. Screens 1-4 are you
// writing a question; 5-10 are everyone handing the questions out on one
// shared board; 11-13 are answering out loud, reacting, and the end. You sit
// top right throughout; the others (Mia, Dan, Leo) cluster bottom left. You
// play on the board too, so your hand comes from the top right.
// The look copies the real screens: the question box tinted by its depth,
// the hint box and the five-stop depth slider over Lock it in; the board
// (depth legend, a tray of hint chips colored by depth, a 2×2 grid of player
// panels with dashed drop zones) over Ready; the answer cards with their
// emoji row; and the end cards with each answer's reaction tallies.
import { at, Hand, Face, Crew, Pulse, MockButton, Caret, PLAYER, ALONE, CREW, AREA, restOf } from "../../app/components/tutorial/pieces.jsx"
import { prog, glove, carried, plan, doneBy, dragTimes, typed, typedEnd, track, easeBack, easeOut, linear, clamp01 } from "../../app/components/tutorial/motion.js"
import { DEPTHS, REACTIONS } from "./game.js"

const BG = "#0D1621"
const DARK = "#131F2F"
const MID = "#1B293C"
const WL = "#2A3B51"
const BTN = "#25D1F4"
const BTN_INK = "#0A1729"
const WHITE = "#FFFFFF"

// The game's depth colors (screens/parts.jsx), shallow to deep.
const TIERS = [
  { bg: "hsl(205, 100%, 97%)", ink: "hsl(205, 85%, 30%)", border: "hsl(205, 60%, 80%)", onDark: "hsl(205, 100%, 90%)" },
  { bg: "hsl(205, 90%, 88%)", ink: "hsl(205, 80%, 30%)", border: "hsl(205, 70%, 72%)", onDark: "hsl(205, 90%, 80%)" },
  { bg: "hsl(207, 75%, 62%)", ink: "hsl(207, 90%, 18%)", border: "hsl(207, 75%, 74%)", onDark: "hsl(207, 85%, 70%)" },
  { bg: "hsl(210, 80%, 42%)", ink: "#FFFFFF", border: "hsl(210, 80%, 56%)", onDark: "hsl(210, 90%, 64%)" },
  { bg: "hsl(214, 85%, 22%)", ink: "#FFFFFF", border: "hsl(214, 80%, 40%)", onDark: "hsl(214, 90%, 66%)" },
].map((t, i) => ({ ...t, label: DEPTHS[i] }))

const L = AREA.x
const W = AREA.w
const FOOT_Y = 312
const TYPE = 50

// The four questions. Yours is house rules; nobody can be handed their own.
const Q = {
  "house rules": { depth: 2, text: "What's a rule you grew up with that you've dropped?" },
  "first jobs": { depth: 0, text: "What was the worst job you've ever had?" },
  regrets: { depth: 4, text: "What's something you'd do differently if you could?" },
  "comfort food": { depth: 1, text: "What do you eat after a really rough day?" },
}
const HINTS = ["house rules", "first jobs", "regrets", "comfort food"]
const MINE = "house rules"
const PLAYERS = ["You", "Mia", "Dan", "Leo"]
const FINAL = ["comfort food", "first jobs", "regrets", "house rules"]   // player by player

const TEAM = [{ player: PLAYER.coral, label: "Mia" }, { player: PLAYER.blue, label: "Dan" }, { player: PLAYER.violet, label: "Leo" }]
const REST = CREW.map(restOf)
const YOU_REST = restOf(ALONE)

const footer = (label, { shown = 1, pressed = 0, secondary = false } = {}) => (
  <MockButton x={AREA.cx} y={FOOT_Y} w={W} h={38} bg={secondary ? WL : BTN} ink={secondary ? WHITE : BTN_INK} label={label} size={15} shown={shown} pressed={pressed} />
)
const Label = ({ y, children, shown = 1 }) => (
  <div style={{ position: "absolute", left: L, top: y, fontSize: 11, fontWeight: 800, color: WHITE, opacity: 0.75 * shown, zIndex: 7 }}>{children}</div>
)

// ─── Writing (screens 1-4) ────────────────────────────────────────────────

const QBOX = { y: 36, h: 66 }
const HBOX = { y: 130, h: 32 }
const TRACK_Y = 208
const STOP0 = L + 14
const stopX = i => STOP0 + ((W - 28) * i) / 4

function Writing({ t, q = "", hint = "", caret = null, depth = 0, thumbX, shown = 1 }) {
  const d = TIERS[depth]
  const x = thumbX ?? stopX(depth)
  return (
    <div style={{ position: "absolute", inset: 0, opacity: clamp01(shown) }}>
      <Label y={20}>Your question</Label>
      <div style={{ position: "absolute", left: L, top: QBOX.y, width: W, height: QBOX.h, boxSizing: "border-box", background: d.bg, color: d.ink, border: `2px solid ${d.border}`,
        padding: "8px 10px", fontSize: 14, fontWeight: 700, lineHeight: 1.3, zIndex: 7, transition: "none" }}>
        {q}{caret === "q" && <Caret t={t} color={d.ink} h={15} />}
      </div>
      <Label y={114}>Hint</Label>
      <div style={{ position: "absolute", left: L, top: HBOX.y, width: W, height: HBOX.h, background: WL, color: WHITE, display: "flex", alignItems: "center", padding: "0 10px", boxSizing: "border-box", fontSize: 14, fontWeight: 700, zIndex: 7 }}>
        {hint}{caret === "h" && <Caret t={t} color={WHITE} h={15} />}
      </div>
      <Label y={178}>How deep does it go?</Label>
      <div style={{ position: "absolute", left: L + 4, top: TRACK_Y - 4, width: W - 8, height: 8, borderRadius: 4, background: WL, zIndex: 7 }} />
      {TIERS.map((tier, i) => (
        <div key={i}>
          <div style={{ position: "absolute", left: stopX(i) - 1.5, top: TRACK_Y + 12, width: 3, height: 7, borderRadius: 2, background: i === depth ? tier.onDark : WL, zIndex: 7 }} />
          <div style={{ position: "absolute", left: stopX(i) - 30, top: TRACK_Y + 22, width: 60, textAlign: "center", fontSize: 9.5, lineHeight: 1.25, zIndex: 7,
            color: i === depth ? tier.onDark : WHITE, opacity: i === depth ? 1 : 0.6, fontWeight: i === depth ? 900 : 700 }}>
            {tier.label.split(" ").map(w => <div key={w}>{w}</div>)}
          </div>
        </div>
      ))}
      <div style={{ ...at(x, TRACK_Y, 26, 26), borderRadius: "50%", boxSizing: "border-box", background: d.bg, border: `3px solid ${WHITE}`, zIndex: 9 }} />
    </div>
  )
}

function Solo({ children, foot, g }) {
  return (
    <>
      {children}
      {foot}
      <Face {...ALONE} player={PLAYER.you} label="You" />
      {g && <Hand player={PLAYER.you} {...g} />}
    </>
  )
}

const QTEXT = Q[MINE].text
const step1 = {
  text: "Write a question for someone else to answer out loud.", ms: typedEnd(QTEXT, 300, TYPE) + 700,
  scene: t => (
    <Solo foot={footer("Lock it in", { shown: 0.4 })}>
      <Writing t={t} q={typed(QTEXT, t, 300, TYPE)} caret="q" />
    </Solo>
  ),
}

const step2 = {
  text: "Add a hint: a word or two about the topic.", ms: typedEnd(MINE, 300, TYPE * 1.3) + 800,
  scene: t => {
    const hint = typed(MINE, t, 300, TYPE * 1.3)
    return (
      <Solo foot={footer("Lock it in", { shown: hint === MINE ? 1 : 0.4 })}>
        <Writing t={t} q={QTEXT} hint={hint} caret="h" />
      </Solo>
    )
  },
}

// Screen 3: the thumb goes all the way down to Ocean floor, then back up to
// Diving team. The hand holds it just below and right of its middle.
const THUMB_GRAB = { x: 5, y: 6 }
const S3_MOVES = [
  { from: { x: stopX(0), y: TRACK_Y }, to: { x: stopX(4), y: TRACK_Y }, at: 700, dur: 1300 },
  { from: { x: stopX(4), y: TRACK_Y }, to: { x: stopX(2), y: TRACK_Y }, at: 2500, dur: 700 },
]
const S3P = plan(YOU_REST, S3_MOVES, THUMB_GRAB)
const nearest = x => Math.max(0, Math.min(4, Math.round(((x - STOP0) / (W - 28)) * 4)))
function thumbAt(t, g) {
  const held = S3P.holds.find(([down, up]) => t >= down && t <= up)
  if (held) return g.x - THUMB_GRAB.x
  // Between drags it rests on the stop it was let go at.
  const done = S3P.holds.filter(([, up]) => t > up).length
  return done === 0 ? stopX(0) : done === 1 ? stopX(4) : stopX(2)
}
const step3 = {
  text: "Choose how deep it goes, from Splash pad to Ocean floor.", ms: S3P.done,
  scene: t => {
    const g = glove(t, { ...S3P, from: 150 })
    const x = thumbAt(t, g)
    return (
      <Solo g={g} foot={footer("Lock it in")}>
        <Writing t={t} q={QTEXT} hint={MINE} depth={nearest(x)} thumbX={x} />
      </Solo>
    )
  },
}

const S4_TAP = 700
const S4P = plan(YOU_REST, [{ tap: { x: AREA.cx + 24, y: FOOT_Y + 5 }, at: S4_TAP }])
const lockedNote = shown => (
  <div style={{ position: "absolute", left: L, top: 26, width: W, color: WHITE, opacity: clamp01(shown), zIndex: 7 }}>
    <div style={{ fontSize: 22, fontWeight: 900, marginBottom: 8 }}>Locked in</div>
    <div style={{ fontSize: 14, fontWeight: 600, opacity: 0.75, lineHeight: 1.5 }}>Waiting for the others.</div>
  </div>
)
const step4 = {
  text: "Lock it in. Nobody ever finds out who wrote which question.", ms: S4P.done + 300,
  scene: t => {
    const g = glove(t, { ...S4P, from: 150 })
    const locked = t >= S4_TAP + 150
    return (
      <Solo g={g} foot={locked ? null : footer("Lock it in", { pressed: g.press })}>
        {!locked && <Writing t={t} q={QTEXT} hint={MINE} depth={2} />}
        {locked && lockedNote(prog(t, S4_TAP + 150, 300))}
      </Solo>
    )
  },
}

// ─── The board (screens 5-10) ─────────────────────────────────────────────

const CHIP_H = 26
const chipW = w => Math.round(w.length * 7.2 + 18)
const tagW = s => Math.round(s.length * 5.6 + 14)

// The board, the same on every screen: the legend, the tray (each hint
// keeps its own spot there, so nothing else moves when one leaves), and the
// four players' panels.
const B = (() => {
  const legend = []
  let x = L, y = 20
  for (const tier of TIERS) {
    const w = tagW(tier.label)
    if (x + w > L + W) { x = L; y += 24 }
    legend.push({ x, y, w })
    x += w + 4
  }
  const trayTop = y + 28
  const PAD = 6, GAP = 6
  const tray = {}
  x = L + PAD; y = trayTop + PAD
  for (const h of HINTS) {
    const cw = chipW(h)
    if (x + cw > L + W - PAD + 0.5) { x = L + PAD; y += CHIP_H + GAP }
    tray[h] = { x: x + cw / 2, y: y + CHIP_H / 2 }
    x += cw + GAP
  }
  const trayH = y + CHIP_H + PAD - trayTop
  const colW = (W - 8) / 2
  const pTop = trayTop + trayH + 8
  const PANEL_H = 64
  const panel = i => ({ x: L + (i % 2) * (colW + 8), y: pTop + Math.floor(i / 2) * (PANEL_H + 8), w: colW, h: PANEL_H })
  const zone = i => { const p = panel(i); return { x: p.x + 6, y: p.y + 24, w: p.w - 12, h: 34 } }
  const inSlot = i => { const z = zone(i); return { x: z.x + z.w / 2, y: z.y + z.h / 2 } }
  return { legend, trayTop, trayH, tray, panel, zone, inSlot }
})()

function Chip({ h, x, y, lifted = 0, shown = 1, dx = 0 }) {
  if (shown <= 0) return null
  const tier = TIERS[Q[h].depth]
  return (
    <div style={{ ...at(x + dx, y, chipW(h), CHIP_H), boxSizing: "border-box", background: tier.bg, color: tier.ink, border: `2px solid ${tier.border}`, borderRadius: 10,
      display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", opacity: clamp01(shown), zIndex: lifted > 0 ? 25 : 12,
      boxShadow: lifted > 0 ? `0 ${6 * lifted}px ${16 * lifted}px rgba(0,0,0,0.45)` : "none", transform: `scale(${1 + 0.06 * lifted})` }}>
      {h}
    </div>
  )
}

function Board({ shown = 1, refused = 0 }) {
  return (
    <div style={{ position: "absolute", inset: 0, opacity: clamp01(shown) }}>
      {TIERS.map((tier, i) => {
        const p = B.legend[i]
        return (
          <div key={i} style={{ position: "absolute", left: p.x, top: p.y, width: p.w, height: 20, boxSizing: "border-box", background: tier.bg, color: tier.ink, border: `1px solid ${tier.border}`,
            fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", zIndex: 6 }}>{tier.label}</div>
        )
      })}
      <div style={{ position: "absolute", left: L, top: B.trayTop, width: W, height: B.trayH, background: DARK, zIndex: 6 }} />
      {PLAYERS.map((name, i) => {
        const p = B.panel(i), z = B.zone(i)
        const red = i === 0 ? refused : 0
        return (
          <div key={name} style={{ position: "absolute", left: p.x, top: p.y, width: p.w, height: p.h, background: MID, zIndex: 6 }}>
            <div style={{ position: "absolute", left: 8, top: 6, fontSize: 12, fontWeight: 800, color: WHITE }}>{name}</div>
            <div style={{ position: "absolute", left: z.x - p.x, top: z.y - p.y, width: z.w, height: z.h, boxSizing: "border-box",
              border: `2px dashed ${red ? `rgba(255,107,107,${0.4 + 0.6 * red})` : WL}` }} />
          </div>
        )
      })}
    </div>
  )
}

// Who holds what: in the tray, seated on a player, or in someone's hand.
const trayChips = list => list.map(h => <Chip key={h} h={h} {...B.tray[h]} />)
const seated = byPlayer => byPlayer.map((h, i) => h && <Chip key={h} h={h} {...B.inSlot(i)} />)

function Group({ t, youFace = "happy", children, youHand, ...crew }) {
  return (
    <>
      {children}
      <Crew t={t} players={TEAM} {...crew} />
      <Face {...ALONE} player={PLAYER.you} face={youFace} label="You" />
      {youHand && <Hand player={PLAYER.you} {...youHand} />}
    </>
  )
}
const readyBtn = (o = {}) => footer("Fill every slot first", { shown: 0.4, ...o })

const step5 = {
  text: "Then everyone shares one board that shows only the hints.", ms: 2200,
  scene: t => {
    const p = prog(t, 500, 450)
    return (
      <Group t={t} shown={[0, 1, 2].map(i => prog(t, 1100 + i * 160, 300, easeBack))}>
        {lockedNote(1 - prog(t, 150, 300))}
        <Board shown={p} />
        {p > 0 && HINTS.map((h, i) => {
          const q = prog(t, 650 + i * 90, 380, easeBack)
          return <Chip key={h} h={h} x={B.tray[h].x} y={B.tray[h].y - 12 * (1 - q)} shown={prog(t, 650 + i * 90, 160)} />
        })}
        {readyBtn({ shown: 0.4 * p })}
      </Group>
    )
  },
}

const step6 = {
  text: "A hint's color shows how deep its question goes.", ms: 2600,
  scene: t => (
    <Group t={t}>
      <Board />
      {B.legend.map((p, i) => <Pulse key={i} x={p.x + p.w / 2} y={p.y + 10} w={p.w + 4} h={24} t={t} start={300} dur={2200} />)}
      {HINTS.map(h => <Pulse key={h} {...B.tray[h]} w={chipW(h) + 4} h={CHIP_H + 4} t={t} start={300} dur={2200} round={12} />)}
      {trayChips(HINTS)}
      {readyBtn()}
    </Group>
  ),
}

// A hand drags a hint by a spot between its middle and its bottom right.
const GRAB = { x: 12, y: 6 }
const dragChip = (t, p, m) => <Chip key={m.h} h={m.h} {...carried(t, p, ...dragTimes(m), m.from, m.to)} />

// Screen 7: everyone at once. Dan puts first jobs on Mia, Leo puts regrets
// on Dan, and you put comfort food on Leo.
const S7 = [
  { who: 1, h: "first jobs", from: B.tray["first jobs"], to: B.inSlot(1), at: 700 },
  { who: 2, h: "regrets", from: B.tray.regrets, to: B.inSlot(2), at: 1250 },
  { who: "you", h: "comfort food", from: B.tray["comfort food"], to: B.inSlot(3), at: 1900, dur: 800 },
]
const planFor = (moves, who) => plan(who === "you" ? YOU_REST : REST[who], moves.filter(m => m.who === who), GRAB)
const handsFor = (moves, t) => {
  const crew = [0, 1, 2].map(i => moves.some(m => m.who === i) ? glove(t, { ...planFor(moves, i), from: 150 }) : null)
  const you = moves.some(m => m.who === "you") ? glove(t, { ...planFor(moves, "you"), from: 150 }) : null
  return { crew, you }
}
const plansDone = moves => doneBy(...[0, 1, 2, "you"].filter(w => moves.some(m => m.who === w)).map(w => planFor(moves, w)))
const step7 = {
  text: "Together, drag a hint onto each player.", ms: plansDone(S7),
  scene: t => {
    const h = handsFor(S7, t)
    return (
      <Group t={t} hands={h.crew} youHand={h.you}>
        <Board />
        {trayChips([MINE])}
        {S7.map(m => dragChip(t, planFor(S7, m.who), m))}
        {readyBtn()}
      </Group>
    )
  },
}

// Screen 8: Mia drops your house rules on you. It won't stay.
const S8 = [{ who: 0, h: MINE, from: B.tray[MINE], to: B.inSlot(0), at: 700, dur: 900 }]
const S8_UP = dragTimes(S8[0])[1]
const AFTER7 = [null, "first jobs", "regrets", "comfort food"]
const step8 = {
  text: "Nobody can get their own question.", ms: plansDone(S8) + 300,
  scene: t => {
    const h = handsFor(S8, t)
    const p = planFor(S8, 0)
    const c = carried(t, p, ...dragTimes(S8[0]), S8[0].from, S8[0].from)
    const shake = t > S8_UP + 220 && t < S8_UP + 620 ? 4 * Math.sin(((t - S8_UP - 220) / 400) * Math.PI * 6) * (1 - (t - S8_UP - 220) / 400) : 0
    const refused = t > S8_UP - 100 ? 1 - prog(t, S8_UP + 200, 700, linear) : 0
    return (
      <Group t={t} hands={h.crew}>
        <Board refused={refused} />
        {seated(AFTER7)}
        <Chip h={MINE} {...c} dx={shake} />
        {readyBtn()}
      </Group>
    )
  },
}

// Screen 9: you move comfort food from Leo to yourself, and Mia puts house
// rules on Leo.
const S9 = [
  { who: "you", h: "comfort food", from: B.inSlot(3), to: B.inSlot(0), at: 700, dur: 900 },
  { who: 0, h: MINE, from: B.tray[MINE], to: B.inSlot(3), at: 2000, dur: 900 },
]
const step9 = {
  text: "Keep moving them until every player has one.", ms: plansDone(S9),
  scene: t => {
    const h = handsFor(S9, t)
    const full = t >= dragTimes(S9[1])[1] + 220
    return (
      <Group t={t} hands={h.crew} youHand={h.you}>
        <Board />
        {seated([null, "first jobs", "regrets", null])}
        {S9.map(m => dragChip(t, planFor(S9, m.who), m))}
        {full ? footer("Ready") : readyBtn()}
      </Group>
    )
  },
}

// Screen 10: all four tap Ready, each at their own spot and time.
const S10_TAPS = [
  { who: 0, at: 700, dx: -34, dy: 5 },
  { who: 2, at: 1050, dx: 38, dy: 7 },
  { who: "you", at: 1350, dx: 70, dy: -4 },
  { who: 1, at: 1700, dx: 2, dy: -5 },
]
const S10P = S10_TAPS.map(s => ({ s, p: plan(s.who === "you" ? YOU_REST : REST[s.who], [{ tap: { x: AREA.cx + s.dx, y: FOOT_Y + s.dy }, at: s.at }], undefined, 520) }))
const step10 = {
  text: "When the board's full, everyone taps Ready.", ms: doneBy(...S10P.map(x => x.p)),
  scene: t => {
    const gl = S10P.map(({ s, p }) => ({ who: s.who, g: glove(t, { ...p, from: 150 }) }))
    const crew = [0, 1, 2].map(i => gl.find(x => x.who === i).g)
    const you = gl.find(x => x.who === "you").g
    return (
      <Group t={t} hands={crew} youHand={you}>
        <Board />
        {seated(FINAL)}
        {footer("Ready", { pressed: Math.max(...gl.map(x => x.g.press)) })}
      </Group>
    )
  },
}

// ─── Answering (screens 11-13) ────────────────────────────────────────────

// Shallow to deep: Mia, you, Leo (Dan's Ocean floor question is further down).
const ORDER = [1, 0, 3]
const CARD_H = 86
const CARD_Y = i => 20 + i * (CARD_H + 6)

function Card({ i, children, emoji = true }) {
  const p = ORDER[i]
  const q = Q[FINAL[p]]
  const tier = TIERS[q.depth]
  return (
    <div style={{ position: "absolute", left: L, top: CARD_Y(i), width: W, height: CARD_H, boxSizing: "border-box", background: MID, borderLeft: `4px solid ${tier.onDark}`, padding: "7px 10px", zIndex: 7 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 3 }}>
        <span style={{ fontSize: 11, fontWeight: 900, color: tier.onDark }}>{PLAYERS[p]}</span>
        <span style={{ background: tier.bg, color: tier.ink, border: `1px solid ${tier.border}`, fontSize: 9, fontWeight: 900, padding: "1px 5px" }}>{tier.label}</span>
      </div>
      <div style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.3, color: WHITE, height: 33 }}>{q.text}</div>
      {emoji && (
        <div style={{ display: "flex", gap: 0, marginTop: 4 }}>
          {REACTIONS.map(e => <div key={e} style={{ width: 30, fontSize: 16, lineHeight: "20px", textAlign: "center" }}>{e}</div>)}
        </div>
      )}
      {children}
    </div>
  )
}
const emojiAt = (i, k) => ({ x: L + 4 + 10 + k * 30 + 15, y: CARD_Y(i) + CARD_H - 7 - 10 })

const step11 = {
  text: "Then go around the room, shallowest first, and answer out loud.", ms: 3700,
  scene: t => {
    const shown = prog(t, 150, 400)
    return (
      <Group t={t}>
        <div style={{ opacity: 1 - shown }}><Board />{seated(FINAL)}{footer("Ready")}</div>
        <div style={{ position: "absolute", inset: 0, opacity: shown }}>
          {ORDER.map((_, i) => <Card key={i} i={i} />)}
          {footer("End game", { secondary: true })}
        </div>
        {ORDER.map((_, i) => <Pulse key={i} x={AREA.cx} y={CARD_Y(i) + CARD_H / 2} w={W + 6} h={CARD_H + 6} t={t} start={700 + i * 1000} dur={950} round={2} />)}
      </Group>
    )
  },
}

// Screen 12: Mia answers; you, Dan and Leo react, each tapping a few times.
const S12_TAPS = [
  { who: "you", k: 1, at: [700, 950, 1200] },
  { who: 1, k: 2, at: [1000, 1300] },
  { who: 2, k: 0, at: [1500, 1750, 2000] },
]
const S12P = S12_TAPS.map(s => {
  const spot = emojiAt(0, s.k)
  const tap = { x: spot.x + 4, y: spot.y + 5 }
  return { s, p: plan(s.who === "you" ? YOU_REST : REST[s.who], s.at.map(a => ({ tap, at: a })), undefined, 520) }
})
const FLOAT = 1000
const step12 = {
  text: "Tap the emoji to react while they answer. Everyone sees them float up.", ms: doneBy(...S12P.map(x => x.p)) + 200,
  scene: t => {
    const gl = S12P.map(({ s, p }) => ({ who: s.who, g: glove(t, { ...p, from: 150 }) }))
    const crew = [0, 1, 2].map(i => gl.find(x => x.who === i)?.g ?? null)
    const you = gl.find(x => x.who === "you").g
    const floats = S12_TAPS.flatMap(s => s.at.map((a, n) => ({ e: REACTIONS[s.k], k: s.k, a, dx: [-6, 7, 0][n % 3] })))
    return (
      <Group t={t} hands={crew} youHand={you}>
        {ORDER.map((_, i) => <Card key={i} i={i} />)}
        <Pulse x={AREA.cx} y={CARD_Y(0) + CARD_H / 2} w={W + 6} h={CARD_H + 6} t={t} start={0} dur={99999} round={2} />
        {floats.map((f, n) => {
          const p = (t - f.a) / FLOAT
          if (p < 0 || p > 1) return null
          const s = emojiAt(0, f.k)
          const e = easeOut(p)
          return <div key={n} style={{ ...at(s.x + f.dx, s.y - 70 * e, 24, 24), fontSize: 16 * (1 + 0.3 * e), lineHeight: "24px", textAlign: "center", opacity: 1 - p, zIndex: 30 }}>{f.e}</div>
        })}
        {footer("End game", { secondary: true })}
      </Group>
    )
  },
}

// Screen 13: the end cards, each answer's reactions biggest first.
const TALLIES = [
  [["❤️", 2], ["💀", 2], ["👍", 3]],
  [["🤮", 4], ["💀", 2], ["👍", 1]],
  [["❤️", 5], ["👍", 2]],
]
const step13 = {
  text: "At the end, see how many reactions each answer got.", ms: 2400,
  scene: t => (
    <Group t={t} youFace="happy" face="happy">
      {ORDER.map((p, i) => {
        const tier = TIERS[Q[FINAL[p]].depth]
        const tallies = TALLIES[i].slice().sort((a, b) => b[1] - a[1])
        return (
          <Card key={i} i={i} emoji={false}>
            <div style={{ display: "flex", gap: 5, marginTop: 4 }}>
              {tallies.map(([e, n], j) => {
                const q = prog(t, 400 + i * 350 + j * 120, 300, easeBack)
                return (
                  <div key={e} style={{ display: "flex", alignItems: "center", gap: 3, borderRadius: 999, background: tier.bg, color: tier.ink, padding: j === 0 ? "2px 9px" : "1px 7px",
                    opacity: clamp01(q), transform: `scale(${0.6 + 0.4 * q})` }}>
                    <span style={{ fontSize: j === 0 ? 15 : 13, lineHeight: 1.2 }}>{e}</span>
                    <span style={{ fontSize: j === 0 ? 12 : 11, fontWeight: 900 }}>×{n}</span>
                  </div>
                )
              })}
            </div>
          </Card>
        )
      })}
    </Group>
  ),
}

export default {
  bg: BG, dark: DARK, btn: BTN, btnInk: BTN_INK,
  steps: [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10, step11, step12, step13],
}
