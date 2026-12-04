"use client"

// Spec:
// Animated "how to play" walkthrough. A fixed list of steps; each step is a small
// scene built from mock UI (no network, no Supabase) plus a caption.
//
// Behavior:
//   Never advances on its own — the player taps Next / Back.
//   Each step's animation plays on arrival, then replays every `loop` ms so a player
//   who looked away can still catch it. Tapping the stage replays it immediately.
//   On the last step, Next becomes "Start over".
//
// Usage:
//   import Tutorial from "../components/Tutorial"
//   <Tutorial />
//
// Prototype lives in Fishbowl. If it works out, the player shell (stage, counter,
// controls) becomes shared and each game supplies its own STEPS.

import { useEffect, useState } from "react"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, STYLE } from "./styles"

const T1         = "#194DDB"
const COOL_DARK  = "#1628C4"
const WARM_LIGHT = "#1C79F2"
const BOYS       = "#F97316"
const GIRLS      = "#C026D3"
const YELLOW     = "#FBDF54"
const BOWL_BACK  = "#B39A2A"
const GREEN      = "#22C55E"
const SKIP_BG    = "#1e1e2e"

const STAGE_H = 260
const CLUE    = "Taylor Swift"

const STEPS = [
  { key: "write",    loop: 4200, caption: "Before the game, everyone secretly writes a few clues: people, places, things. They all go in the bowl." },
  { key: "teams",    loop: null, caption: "Everyone splits into two teams." },
  { key: "draw",     loop: 3600, caption: "On your turn, your phone shows you a clue from the bowl. Only you can see it." },
  { key: "describe", loop: 4200, caption: "Get your team to say it. Fit in as many clues as you can before the timer runs out." },
  { key: "correct",  loop: 4000, caption: "When they get it, swipe right. Your team scores a point and you get the next clue." },
  { key: "skip",     loop: 4000, caption: "Stuck? Swipe left to skip. The clue goes back in the bowl for later." },
  { key: "rounds",   loop: null, caption: "The same clues come back for three rounds, and each round has a tougher rule." },
  { key: "win",      loop: null, caption: "The team with the most points after all three rounds wins." },
]

const KEYFRAMES = `
@keyframes tutFadeUp { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
@keyframes tutPop    { 0% { opacity: 0; transform: scale(0.6) } 70% { opacity: 1; transform: scale(1.08) } 100% { opacity: 1; transform: scale(1) } }
@keyframes tutInto   { 0%, 30% { opacity: 0; transform: translate(var(--sx), var(--sy)) } 40% { opacity: 1; transform: translate(var(--sx), var(--sy)) } 70% { opacity: 1; transform: translate(0, 0) rotate(var(--r)) } 85%, 100% { opacity: 0; transform: translate(0, 22px) rotate(var(--r)) } }
@keyframes tutJiggle { 0%, 72% { transform: none } 78% { transform: translateY(3px) } 86%, 100% { transform: none } }
@keyframes tutSlide  { from { transform: translateX(var(--from)) } to { transform: translateX(0) } }
@keyframes tutSwipeR { 0%, 30% { transform: translateX(0) rotate(0) } 55%, 100% { transform: translateX(130%) rotate(8deg) } }
@keyframes tutSwipeL { 0%, 30% { transform: translateX(0) rotate(0) } 55%, 100% { transform: translateX(-130%) rotate(-8deg) } }
@keyframes tutEnter  { 0%, 65% { transform: translateX(-110%) } 85%, 100% { transform: translateX(0) } }
@keyframes tutFinger { 0%, 15% { opacity: 0; transform: translateX(0) } 25% { opacity: 1; transform: translateX(0) } 55% { opacity: 1; transform: translateX(var(--fx)) } 65%, 100% { opacity: 0; transform: translateX(var(--fx)) } }
@keyframes tutBump   { 0%, 50% { transform: scale(1) } 60% { transform: scale(1.4) } 75%, 100% { transform: scale(1) } }
@keyframes tutWiggle { 0%, 100% { transform: rotate(-10deg) } 50% { transform: rotate(10deg) } }
`

function anim(name, dur, delay = 0) {
  return `${name} ${dur}ms ease ${delay}ms both`
}

// ─── Building blocks ──────────────────────────────────────────────────────────

const labelStyle = {
  color: "white", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.normal, textAlign: "center",
}

function Phone({ header, children, width = 132, height = 190 }) {
  return (
    <div style={{
      width, height, background: T1, border: `3px solid ${WARM_LIGHT}`, borderRadius: 16,
      position: "relative", overflow: "hidden", flexShrink: 0,
    }}>
      <div style={{
        position: "absolute", top: 8, left: 0, right: 0, textAlign: "center", color: "white",
        fontSize: FONT_SIZE.eyebrow, fontWeight: FONT_WEIGHT.heavy, letterSpacing: "0.12em", opacity: OPACITY.moderate,
      }}>
        {header}
      </div>
      <div style={{ position: "absolute", inset: "30px 8px 10px", overflow: "hidden" }}>
        {children}
      </div>
    </div>
  )
}

function ClueCard({ text, style }) {
  return (
    <div style={{
      position: "absolute", inset: 0, background: T1, display: "flex", alignItems: "center", padding: "0 4px",
      color: "white", fontSize: FONT_SIZE.heading + 2, fontWeight: FONT_WEIGHT.black, lineHeight: 1.05, ...style,
    }}>
      {text}
    </div>
  )
}

function Avatar({ initial, color, size = 36, style }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", background: color, color: "white",
      fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.black, border: `2px solid ${COOL_DARK}`,
      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, ...style,
    }}>
      {initial}
    </div>
  )
}

function Bubble({ children, delay = 0, style }) {
  return (
    <div style={{
      background: "white", color: COOL_DARK, padding: "8px 12px",
      fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.3,
      animation: anim("tutPop", 400, delay), ...style,
    }}>
      {children}
    </div>
  )
}

function Slip({ text, style }) {
  return (
    <div style={{
      position: "absolute", background: "white", color: COOL_DARK, padding: "3px 8px",
      fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, whiteSpace: "nowrap", ...style,
    }}>
      {text}
    </div>
  )
}

// The bowl draws in three layers — back, slips (children), front — so slips sit *inside* it.
const BOWL_W = 140
const BOWL_H = 64
function Bowl({ children, style, jiggle }) {
  return (
    <div style={{ width: BOWL_W, height: BOWL_H, position: "relative", flexShrink: 0, animation: jiggle ? anim("tutJiggle", jiggle.dur, jiggle.delay) : undefined, ...style }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 10, height: 14, background: BOWL_BACK, borderRadius: "50%" }} />
      {children}
      <div style={{ position: "absolute", left: 0, right: 0, top: 17, bottom: 0, background: YELLOW, borderRadius: `0 0 ${BOWL_W / 2}px ${BOWL_W / 2}px` }} />
    </div>
  )
}

function SwipeHint({ dir }) {
  const right = dir === "right"
  return (
    <div style={{ ...labelStyle, display: "flex", alignItems: "center", gap: 6 }}>
      {right ? "Swipe right" : "Swipe left"}
      <span style={{ fontSize: FONT_SIZE.bodyLg }}>{right ? "→" : "←"}</span>
    </div>
  )
}

// Clue card with Correct/Skip panel behind it, as on the real My Turn screen.
function SwipeCard({ text, dir, nextText }) {
  const right = dir === "right"
  return (
    <>
      <div style={{
        position: "absolute", inset: 0, background: right ? GREEN : SKIP_BG,
        display: "flex", alignItems: "center", justifyContent: right ? "flex-start" : "flex-end", padding: "0 10px",
        color: "white", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.black,
      }}>
        {right ? "✓ CORRECT" : "SKIP ✕"}
      </div>
      {nextText && <ClueCard text={nextText} style={{ animation: anim("tutEnter", 3000) }} />}
      <ClueCard text={text} style={{ animation: anim(right ? "tutSwipeR" : "tutSwipeL", 2400, 300) }} />
      <div style={{
        position: "absolute", top: "58%", left: right ? 6 : undefined, right: right ? undefined : 6,
        fontSize: 28, "--fx": right ? "60px" : "-60px", animation: anim("tutFinger", 2400, 300),
      }}>
        👆
      </div>
    </>
  )
}

// ─── Scenes ───────────────────────────────────────────────────────────────────

function SceneWrite() {
  // Writers sit above the bowl; each slip starts under its writer and flies into the bowl.
  const writers = [
    { initial: "A", color: WARM_LIGHT, word: "The Moon", sx: "-72px", left: 6,  r: "-8deg", delay: 0 },
    { initial: "B", color: WARM_LIGHT, word: "Elvis",    sx: "-6px",  left: 56, r: "4deg",  delay: 250 },
    { initial: "C", color: WARM_LIGHT, word: "Pizza",    sx: "58px",  left: 88, r: "10deg", delay: 500 },
  ]
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", gap: 64 }}>
        {writers.map(w => <Avatar key={w.initial} initial={w.initial} color={w.color} />)}
      </div>
      <Bowl jiggle={{ dur: 2600, delay: 500 }}>
        {writers.map(w => (
          <Slip key={w.word} text={w.word} style={{
            top: 2, left: w.left,
            "--sx": w.sx, "--sy": "-122px", "--r": w.r,
            animation: anim("tutInto", 2600, w.delay),
          }} />
        ))}
      </Bowl>
    </div>
  )
}

function SceneTeams() {
  const col = (label, color, initials, from) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, animation: anim("tutSlide", 700, 300), "--from": from }}>
      <div style={{ background: color, color: "white", padding: "4px 16px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.black, animation: anim("tutPop", 400, 900) }}>
        {label}
      </div>
      {initials.map((i, idx) => <Avatar key={i} initial={i} color={color} style={{ animation: anim("tutPop", 350, 100 + idx * 120) }} />)}
    </div>
  )
  return (
    <div style={{ height: "100%", display: "flex", justifyContent: "center", alignItems: "center", gap: 64 }}>
      {col("Boys", BOYS, ["A", "C", "E"], "40px")}
      {col("Girls", GIRLS, ["B", "D", "F"], "-40px")}
    </div>
  )
}

function SceneDraw() {
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
      <Phone header="YOUR TURN · 0:45">
        <ClueCard text={CLUE} style={{ animation: anim("tutPop", 500, 600) }} />
      </Phone>
      <div style={{ ...labelStyle, animation: anim("tutFadeUp", 400, 1300) }}>🔒 Only you can see it</div>
    </div>
  )
}

function SceneDescribe() {
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: 76, flexShrink: 0 }}>
          <Avatar initial="A" color={BOYS} size={44} />
          <div style={labelStyle}>You</div>
        </div>
        <Bubble delay={300}>She's a pop star who did the Eras Tour…</Bubble>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: 76, flexShrink: 0 }}>
          <div style={{ display: "flex" }}>
            <Avatar initial="C" color={BOYS} size={36} />
            <Avatar initial="E" color={BOYS} size={36} style={{ marginLeft: -10 }} />
          </div>
          <div style={labelStyle}>Your team</div>
        </div>
        <Bubble delay={1800}>{CLUE}!</Bubble>
      </div>
    </div>
  )
}

function ScoreChip({ label, color, from, to }) {
  return (
    <div style={{ background: color, color: "white", padding: "8px 12px", display: "flex", alignItems: "center", gap: 8, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.black, width: 96 }}>
      <span style={{ display: "inline-block", minWidth: 14, animation: to !== undefined ? anim("tutBump", 2400, 300) : undefined }}>
        {to !== undefined ? <DelayedValue from={from} to={to} delay={1700} /> : from}
      </span>
      {label}
    </div>
  )
}

// Shows `from`, then `to` after `delay` ms. Restarts whenever the scene is re-keyed.
function DelayedValue({ from, to, delay }) {
  const [v, setV] = useState(from)
  useEffect(() => {
    const t = setTimeout(() => setV(to), delay)
    return () => clearTimeout(t)
  }, [from, to, delay])
  return v
}

function SceneCorrect() {
  return (
    <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 24 }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <Phone header="YOUR TURN · 0:38">
          <SwipeCard text={CLUE} dir="right" nextText="The Moon" />
        </Phone>
        <SwipeHint dir="right" />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <ScoreChip label="Boys" color={BOYS} from={0} to={1} />
        <ScoreChip label="Girls" color={GIRLS} from={0} />
      </div>
    </div>
  )
}

function SceneSkip() {
  // Bowl on the left, phone on the right; the skipped slip flies from the phone into the bowl.
  return (
    <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 28 }}>
      <Bowl style={{ marginTop: 40 }} jiggle={{ dur: 2800, delay: 900 }}>
        <Slip text="Photosynthesis" style={{
          top: 2, left: 14,
          "--sx": "160px", "--sy": "-4px", "--r": "-6deg",
          animation: anim("tutInto", 2800, 900),
        }} />
      </Bowl>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <Phone header="YOUR TURN · 0:21">
          <SwipeCard text={"Photo­synthesis"} dir="left" />
        </Phone>
        <SwipeHint dir="left" />
      </div>
    </div>
  )
}

function SceneRounds() {
  const rounds = [
    { n: 1, title: "Describe it",  rule: "Say anything except the word itself.", example: "“Pop star, did the Eras Tour…”" },
    { n: 2, title: "One word",     rule: "You get just one word.",              example: "“Swifties!”" },
    { n: 3, title: "Act it out",   rule: "No words at all.",                     example: <span style={{ display: "inline-block", animation: "tutWiggle 600ms ease-in-out infinite" }}>🎤💃</span> },
  ]
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
      {rounds.map((r, i) => (
        <div key={r.n} style={{ display: "flex", animation: anim("tutFadeUp", 400, 200 + i * 500) }}>
          <div style={{ ...STYLE.cardLeft(T1), minWidth: 40, padding: 0 }}>{r.n}</div>
          <div style={{ flex: 1, background: WARM_LIGHT, padding: "8px 12px", color: "white", display: "flex", flexDirection: "column", gap: 2 }}>
            <div style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }}>{r.title}</div>
            <div style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal }}>{r.rule} {r.example}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

function SceneWin() {
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
      <div style={{ fontSize: 40, animation: anim("tutPop", 500, 900) }}>🏆</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, width: 190 }}>
        {[["Boys", BOYS, 14, true], ["Girls", GIRLS, 11, false]].map(([label, color, score, winner], i) => (
          <div key={label} style={{
            background: color, color: "white", padding: "10px 14px", display: "flex", gap: 10, alignItems: "center",
            fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, animation: anim("tutFadeUp", 400, 200 + i * 200),
            outline: winner ? `3px solid ${YELLOW}` : "none", outlineOffset: -3,
          }}>
            <span style={{ minWidth: 26 }}>{score}</span>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Scene({ stepKey }) {
  switch (stepKey) {
    case "write":    return <SceneWrite />
    case "teams":    return <SceneTeams />
    case "draw":     return <SceneDraw />
    case "describe": return <SceneDescribe />
    case "correct":  return <SceneCorrect />
    case "skip":     return <SceneSkip />
    case "rounds":   return <SceneRounds />
    case "win":      return <SceneWin />
    default:         return null
  }
}

// ─── Player ───────────────────────────────────────────────────────────────────

export default function Tutorial() {
  const [step, setStep] = useState(0)
  const [play, setPlay] = useState(0)   // bump to replay the current scene

  const current = STEPS[step]
  const isLast = step === STEPS.length - 1

  useEffect(() => {
    if (!current.loop) return
    const t = setInterval(() => setPlay(p => p + 1), current.loop)
    return () => clearInterval(t)
  }, [step, current.loop])

  function goTo(i) {
    setStep(i)
    setPlay(0)
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <style>{KEYFRAMES}</style>

      {/* Stage — tap to replay */}
      <div
        onClick={() => setPlay(p => p + 1)}
        style={{ height: STAGE_H, background: COOL_DARK, position: "relative", overflow: "hidden", cursor: "pointer", padding: "16px 12px" }}
      >
        <div key={`${step}-${play}`} style={{ height: "100%" }}>
          <Scene stepKey={current.key} />
        </div>
      </div>

      {/* Counter + caption */}
      <div style={{ display: "flex", flexDirection: "column", gap: 4, minHeight: 92 }}>
        <div style={{ ...STYLE.eyebrow, color: "white" }}>{step + 1} of {STEPS.length}</div>
        <div key={`c-${step}`} style={{
          color: "white", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.semibold, lineHeight: 1.45,
          animation: anim("tutFadeUp", 300),
        }}>
          {current.caption}
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={() => goTo(step - 1)} disabled={step === 0} style={{
          flex: 1, background: COOL_DARK, color: "white", fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.heavy, padding: 14,
        }}>
          Back
        </button>
        <button onClick={() => goTo(isLast ? 0 : step + 1)} style={{
          flex: 2, background: YELLOW, color: COOL_DARK, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, padding: 14,
        }}>
          {isLast ? "Start over" : "Next"}
        </button>
      </div>
    </div>
  )
}
