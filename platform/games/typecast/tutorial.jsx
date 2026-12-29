// Typecast's How to Play: 11 tap-through screens. Screens 1-7 are you
// casting (3 is your one swap); 8-11 are the group guessing your casting on the same board while
// you keep quiet. The look copies the real casting board (DragBoard): the
// orange page, a dark tray of dark word chips with cream text above a
// two-column grid of cream panels, each a name over a dashed drop zone; and
// the real reveal, each panel turning over in turn and then its ✓ or ✗.
import { at, Hand, Face, Crew, Pulse, MockButton, PLAYER, ALONE, CREW, AREA, restOf } from "../../app/components/tutorial/pieces.jsx"
import { prog, glove, carried, plan, everyoneTaps, doneBy, dragTimes, easeBack, linear, mix, clamp01 } from "../../app/components/tutorial/motion.js"

const BG = "#D24E35"
const DARK = "#B83A22"
const WL = "#8E2D1B"
const CREAM = "#FFF1EA"
const INK = "#2A2D34"
const GREEN = "#1F8A4C"

const NAMES = ["Mom", "Dave", "Sarah", "Grandpa"]
const WORDS = ["Coffee", "Football", "Yoga", "Submarine", "Glitter", "Tornado", "Cactus", "Trampoline"]
// What you're dealt before you swap: same lengths, so the tray never moves.
const OLD = { Yoga: "Fork", Glitter: "Blanket", Cactus: "Carpet" }
const CASTING = ["Coffee", "Football", "Yoga", "Submarine"]   // your picks, name by name
const GUESS = ["Coffee", "Football", "Glitter", "Submarine"]  // the group's

const CHIP_H = 26
const chipW = w => Math.round(w.length * 7.2 + 18)
const GAP = 6
const PAD = 6
const PANEL_H = 72

// The board, the same on every screen: the tray, each word's own spot in it
// (flowing left to right; a word that leaves keeps its spot, so nothing else
// ever moves), and the four names.
const B = (() => {
  const { x: L, w: width } = AREA
  const top = 20
  const tray = {}
  let x = L + PAD, y = top + PAD
  for (const w of WORDS) {
    const cw = chipW(w)
    if (x + cw > L + width - PAD + 0.5) { x = L + PAD; y += CHIP_H + GAP }
    tray[w] = { x: x + cw / 2, y: y + CHIP_H / 2 }
    x += cw + GAP
  }
  const trayH = y + CHIP_H + PAD - top
  const colW = (width - 8) / 2
  const pTop = top + trayH + 12
  const panel = i => ({ x: L + (i % 2) * (colW + 8), y: pTop + Math.floor(i / 2) * (PANEL_H + 8), w: colW, h: PANEL_H })
  const zone = i => { const p = panel(i); return { x: p.x + 8, y: p.y + 30, w: p.w - 16, h: 34 } }
  const inSlot = (i, w) => { const z = zone(i); return { x: z.x + 4 + chipW(w) / 2, y: z.y + z.h / 2 } }
  return { L, width, top, tray, trayH, panel, zone, inSlot, bottom: pTop + 2 * PANEL_H + 8 }
})()
const FOOT_Y = B.bottom + 30

function Chip({ w, x, y, lifted = 0, fade = 1, shown = 1, picked }) {
  if (shown <= 0) return null
  return (
    <div style={{ ...at(x, y, chipW(w), CHIP_H), background: picked ? CREAM : INK, color: picked ? INK : CREAM, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", opacity: clamp01(shown) * fade, zIndex: lifted > 0 ? 25 : 12,
      boxShadow: lifted > 0 ? `0 ${6 * lifted}px ${16 * lifted}px rgba(0,0,0,0.4)` : "none", transform: `scale(${1 + 0.06 * lifted})` }}>
      {w}
    </div>
  )
}

// One name's panel, drawn from its own top left corner.
function NamePanel({ i, children }) {
  const p = B.panel(i), z = B.zone(i)
  return (
    <div style={{ position: "relative", width: p.w, height: p.h, background: CREAM }}>
      <div style={{ position: "absolute", left: 8, top: 7, fontSize: 13, fontWeight: 800, color: INK }}>{NAMES[i]}</div>
      {children ?? <div style={{ position: "absolute", left: z.x - p.x, top: z.y - p.y, width: z.w, height: z.h, border: `2px dashed ${WL}`, boxSizing: "border-box" }} />}
    </div>
  )
}
const Tray = ({ shown = 1 }) => <div style={{ position: "absolute", left: B.L, top: B.top, width: B.width, height: B.trayH, background: DARK, opacity: shown, zIndex: 6 }} />

// The tray and the four panels (chips are drawn separately).
function Board() {
  return (
    <>
      <Tray />
      {NAMES.map((n, i) => {
        const p = B.panel(i)
        return <div key={n} style={{ position: "absolute", left: p.x, top: p.y, zIndex: 6 }}><NamePanel i={i} /></div>
      })}
    </>
  )
}
const trayChips = (list, fade = 1) => list.map(w => <Chip key={w} w={w} {...B.tray[w]} fade={fade} />)
// The chips sitting on names.
const seated = picks => picks.map((w, i) => w && <Chip key={w} w={w} {...B.inSlot(i, w)} />)

// ─── You (screens 1-7) ────────────────────────────────────────────────────

const YOU_REST = restOf(ALONE)
// A dragged word is held low and to the right, so it can still be read.
const GRAB = { x: 12, y: 7 }

function Solo({ chips, footer, pulse, g }) {
  return (
    <>
      <Board />
      {pulse}
      {chips}
      {footer}
      <Face {...ALONE} player={PLAYER.you} label="You" />
      {g && <Hand player={PLAYER.you} {...g} />}
    </>
  )
}
const Footer = ({ label, ...rest }) => <MockButton x={AREA.cx} y={FOOT_Y} w={AREA.w} h={38} bg={INK} ink={CREAM} label={label} size={14} {...rest} />
const unfilled = <Footer label="Place a word on each name" shown={0.4} />

const step1 = {
  text: "You start with the names of four players.", ms: 700,
  scene: () => <Solo footer={unfilled} />,
}

const step2 = {
  text: "The game gives you random words.", ms: 1700,
  scene: t => (
    <Solo footer={unfilled}
      chips={WORDS.map((w, i) => {
        const p = prog(t, 250 + i * 110, 380, easeBack)
        return <Chip key={w} w={OLD[w] ?? w} x={B.tray[w].x} y={B.tray[w].y - 14 * (1 - p)} shown={prog(t, 250 + i * 110, 160)} />
      })} />
  ),
}

// Your one swap: tap the words you don't want, and new ones take their places.
const SWAPS = Object.keys(OLD)
const SWAP_AT = [900, 1600, 2300], SWAP_GO = 3400
const SWP = plan(YOU_REST, [...SWAPS.map((w, i) => ({ tap: { x: B.tray[w].x + 6, y: B.tray[w].y + 5 }, at: SWAP_AT[i] })), { tap: { x: AREA.cx + 30, y: FOOT_Y + 4 }, at: SWAP_GO }])
const stepSwap = {
  text: "Don't like some of them? You can swap up to 4, but only once.", ms: SWAP_GO + 1900,
  scene: t => {
    const g = glove(t, { ...SWP, from: 150 }), gone = SWAP_GO + 200
    const n = SWAP_AT.filter(at => t >= at).length
    return (
      <Solo g={g}
        footer={t > gone ? unfilled : <Footer label={n ? `Swap ${n} ${n === 1 ? "word" : "words"}` : "Tap words to swap"} shown={n ? 1 : 0.4} pressed={t > SWAP_GO - 300 ? g.press : 0} />}
        chips={WORDS.map(w => {
          const i = SWAPS.indexOf(w)
          if (i < 0) return <Chip key={w} w={w} {...B.tray[w]} />
          if (t < gone + 250) return <Chip key={w} w={OLD[w]} {...B.tray[w]} picked={t >= SWAP_AT[i]} shown={1 - prog(t, gone, 200)} />
          const at = gone + 300 + i * 200
          return <Chip key={w} w={w} x={B.tray[w].x} y={B.tray[w].y - 14 * (1 - prog(t, at, 380, easeBack))} shown={prog(t, at, 160)} />
        })} />
    )
  },
}

// What's still in the tray once those three are placed.
const LEFT = WORDS.filter(w => !CASTING.slice(0, 3).includes(w))

// Screen 4: Coffee, Football and Yoga onto Mom, Dave and Sarah.
const S3_AT = [700, 1900, 3100]
const S3_MOVES = CASTING.slice(0, 3).map((w, k) => ({ word: w, from: B.tray[w], to: B.inSlot(k, w), at: S3_AT[k] }))
const S3P = plan(YOU_REST, S3_MOVES, GRAB)

// The chips of some drags: in the tray, then held by their hand, then on
// their name.
const dragChips = (t, moves, planOf) => moves.map(m => <Chip key={m.word} w={m.word} {...carried(t, planOf(m), ...dragTimes(m), m.from, m.to)} />)

const step3 = {
  text: "Drag each word onto the name it fits best.", ms: S3P.done,
  scene: t => (
    <Solo g={glove(t, { ...S3P, from: 150 })} footer={unfilled}
      chips={<>{trayChips(LEFT)}{dragChips(t, S3_MOVES, () => S3P)}</>} />
  ),
}

const step4 = {
  text: "Some words are a real stretch. That's part of the fun.", ms: 2600,
  scene: t => (
    <Solo footer={unfilled}
      chips={<>{trayChips(LEFT)}{seated(CASTING.slice(0, 3))}</>}
      pulse={<>
        <Pulse {...(z => ({ x: z.x + z.w / 2, y: z.y + z.h / 2, w: z.w + 6, h: z.h + 6 }))(B.zone(3))} t={t} start={300} dur={2200} />
        {LEFT.map(w => <Pulse key={w} {...B.tray[w]} w={chipW(w) + 4} h={CHIP_H + 4} t={t} start={300} dur={2200} round={9} />)}
      </>} />
  ),
}

const S5 = { word: "Submarine", from: B.tray.Submarine, to: B.inSlot(3, "Submarine"), at: 700 }
const S5P = plan(YOU_REST, [S5], GRAB)
const EXTRAS = LEFT.filter(w => w !== "Submarine")
const step5 = {
  text: "You get twice as many words as names, so some words get left out.", ms: 2700,
  scene: t => {
    const up = dragTimes(S5)[1]
    return (
      <Solo g={glove(t, { ...S5P, from: 150 })} footer={t >= up + 220 ? <Footer label="Submit your casting" /> : unfilled}
        chips={<>{trayChips(EXTRAS, 1 - 0.6 * prog(t, up + 600, 500))}{dragChips(t, [S5], () => S5P)}{seated(CASTING.slice(0, 3))}</>} />
    )
  },
}

const S6P = plan(YOU_REST, [{ tap: { x: AREA.cx + 30, y: FOOT_Y + 4 }, at: 800 }])
const step6 = {
  text: "When every name has a word, submit your casting.", ms: S6P.done,
  scene: t => {
    const g = glove(t, { ...S6P, from: 150 })
    return (
      <Solo g={g} footer={<Footer label="Submit your casting" pressed={g.press} />}
        chips={<>{trayChips(EXTRAS, 0.4)}{seated(CASTING)}</>} />
    )
  },
}

// ─── The group (screens 8-11) ─────────────────────────────────────────────

const TEAM = [{ player: PLAYER.coral }, { player: PLAYER.blue }, { player: PLAYER.violet }]
const REST = CREW.map(restOf)
function Group({ t, youFace = "shush", children, ...crew }) {
  return (
    <>
      {children}
      <Crew t={t} players={TEAM} {...crew} />
      <Face {...ALONE} player={PLAYER.you} face={youFace} label="You" />
    </>
  )
}

// The same board: your words go back in the tray and the others turn up.
const step7 = {
  text: "Now the other players get your board.", ms: 2600,
  scene: t => (
    <Group t={t} face="happy" youFace={t < 2200 ? "happy" : "shush"} shown={[0, 1, 2].map(i => prog(t, 1500 + i * 160, 300, easeBack))}>
      <Board />
      <Footer label="Submit your casting" shown={1 - prog(t, 200, 250)} />
      {trayChips(EXTRAS, 0.4 + 0.6 * prog(t, 450, 400))}
      {CASTING.map((w, i) => {
        const p = prog(t, 450 + i * 130, 600)
        return <Chip key={w} w={w} {...mix(B.inSlot(i, w), B.tray[w], p)} lifted={Math.sin(p * Math.PI)} />
      })}
    </Group>
  ),
}

// Screen 9: each teammate moves words.
const S8_MOVES = [["Coffee", 600, 0], ["Football", 1100, 1], ["Glitter", 1600, 2], ["Submarine", 2700, 0]]
  .map(([w, when, who]) => ({ word: w, who, from: B.tray[w], to: B.inSlot(GUESS.indexOf(w), w), at: when }))
const UNUSED = WORDS.filter(w => !GUESS.includes(w))
const S8P = REST.map((rest, i) => plan(rest, S8_MOVES.filter(x => x.who === i), GRAB))

const step8 = {
  text: "They work together to guess which word you put on each name.", ms: doneBy(...S8P),
  scene: t => (
    <Group t={t} hands={S8P.map(p => glove(t, { ...p, from: 150 }))}>
      <Board />
      {trayChips(UNUSED)}
      {dragChips(t, S8_MOVES, m => S8P[m.who])}
    </Group>
  ),
}

const S9P = everyoneTaps(REST, { x: AREA.cx, y: FOOT_Y }, 700)
const step9 = {
  text: "When they're all happy with the board, they tap Ready.", ms: doneBy(...S9P),
  scene: t => {
    const hands = S9P.map(p => glove(t, { ...p, from: 150 }))
    return (
      <Group t={t} hands={hands}>
        <Board />
        {trayChips(UNUSED)}
        {seated(GUESS)}
        <Footer label="Ready" pressed={Math.max(...hands.map(h => h.press))} />
      </Group>
    )
  },
}

// Screen 11: the reveal, on the same board. The tray goes and every panel
// turns face down; then, as the game plays it, two beats a name, 250 ms
// apart after a 200 ms lead: the panel turns over (320 ms), then its ✓ or ✗.
const FLIP_MS = 320
const BEAT = 250
const LEAD = 200
const S10_DOWN = 200
const S10_START = S10_DOWN + FLIP_MS + 150
const S10_END = S10_START + LEAD + 7 * BEAT + FLIP_MS
const S10_MS = S10_END + 1800
function RevealPanel({ i, t }) {
  const p = B.panel(i)
  const flipAt = S10_START + LEAD + i * 2 * BEAT
  const markAt = flipAt + BEAT
  const right = CASTING[i] === GUESS[i]
  const marked = t >= markAt
  const turn = at => 180 * prog(t, at, FLIP_MS, linear)
  const angle = t < flipAt ? turn(S10_DOWN) : 180 - turn(flipAt)
  const seat = B.inSlot(i, GUESS[i])
  return (
    <div style={{ position: "absolute", left: p.x, top: p.y, width: p.w, height: p.h, transform: `perspective(800px) rotateX(${angle}deg)`, zIndex: 7 }}>
      {angle >= 90 ? <div style={{ width: "100%", height: "100%", background: DARK }} />
        : t < flipAt ? <><NamePanel i={i} /><Chip w={GUESS[i]} x={seat.x - p.x} y={seat.y - p.y} /></>
        : (
          <NamePanel i={i}>
            <div style={{ position: "absolute", left: 8, top: 28, color: INK, whiteSpace: "nowrap" }}>
              <div style={{ fontSize: 14, fontWeight: 900, lineHeight: 1.2, color: marked && right ? GREEN : INK }}>
                <span style={{ display: "inline-block", width: "1.1em", visibility: marked ? "visible" : "hidden", transform: `translateY(${6 * (1 - prog(t, markAt, 250))}px)`, opacity: prog(t, markAt, 250) }}>{right ? "✓" : "✗"}</span>{CASTING[i]}
              </div>
              <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.75, marginTop: 2, visibility: marked && !right ? "visible" : "hidden" }}>guessed {GUESS[i]}</div>
            </div>
          </NamePanel>
        )}
    </div>
  )
}
const step10 = {
  text: "Then your real choices are revealed, and you see which ones the group matched.", ms: S10_MS,
  scene: t => {
    const gone = 1 - prog(t, 100, 300)
    const over = t > S10_END
    return (
      <Group t={t} face={over ? "happy" : "think"} youFace={over ? "happy" : "shush"} bob={over ? clamp01((S10_MS - t) / 400) : 0}>
        <Tray shown={gone} />
        {gone > 0 && trayChips(UNUSED, gone)}
        <Footer label="Ready" shown={gone} />
        {NAMES.map((_, i) => <RevealPanel key={i} i={i} t={t} />)}
        <div style={{ position: "absolute", left: B.L, top: B.bottom + 12, width: B.width, fontSize: 15, fontWeight: 800, color: CREAM, opacity: prog(t, S10_END, 300), zIndex: 7 }}>
          The group matched 3 of 4.
        </div>
      </Group>
    )
  },
}

export default {
  bg: BG, dark: DARK, btn: INK, btnInk: CREAM,
  steps: [step1, step2, stepSwap, step3, step4, step5, step6, step7, step8, step9, step10],
}
