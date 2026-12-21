// The reveal (Jack's mockup, 2026-12-20). Once Claude has checked for real
// terms, each different word lands once in a text thread, worst to best,
// with everyone who typed it named above its bubble. A word that scores gets
// a label for each reason ("2 matches +2", "Real term ×2"); the labels float
// away and the word flies down into each of its players' rows, where it keeps
// the bubble's color: gray for nothing, bold purple for a match, pink for a
// real term. Everything runs on the room's clock from view.game.startAt, so
// a phone that joins late starts where everyone else is.
// Then the header says who picks, and the picker taps any bubble.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { dummyPick } from "../../../app/room/useDummyFill.js"
import Screen, { IdleFooter, FooterName } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { rankRows } from "../../../app/components/EndScreen.jsx"
import { Name, Note, Section } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, FOOTER_H, SIDE } from "../../../app/components/styles.js"
import { steps, FLY_MS, FLOAT_MS } from "../game.js"
import { status, PANE, initialsOf, Initials } from "./parts.jsx"

const STATUS_H = 46
const MATCH_INK = "#4A2FA0"   // a match's word in a row: bold purple
const TERM_INK = "#C4115F"    // a real term's: a pink dark enough to read on the panel
const NONE_INK = "#82789C"    // nothing: gray

const KEYFRAMES = `
  @keyframes mrFade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes mrPop { from { transform: scale(.2); opacity: 0; } 60% { transform: scale(1.2); opacity: 1; } to { transform: scale(1); } }
  @keyframes mrNudge { from, to { transform: scale(1); } 50% { transform: scale(1.08); } }
  @keyframes mrBounce { from, to { transform: scale(1); } 50% { transform: scale(1.25); } }
  @keyframes mrFloat { from { transform: translateY(-50%); opacity: 1; } to { transform: translateY(calc(-50% - 34px)); opacity: 0; } }
`

// The room's clock, ticking while the reveal plays: ms since startAt,
// -Infinity before it starts, Infinity once it's over.
function useElapsed(live, startAt) {
  const { serverNow } = useRoomCtx()
  const [, tick] = useState(0)
  const running = live && startAt != null
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => tick(n => n + 1), 40)
    return () => clearInterval(t)
  }, [running])
  if (!live) return Infinity
  if (startAt == null) return -Infinity
  return serverNow() - startAt
}

// An animation that started `since` ms ago when this first rendered, so it
// runs on the room's clock instead of restarting. Fixed at the first render
// where `on` is true.
function useDelay(on, since) {
  const r = useRef(null)
  if (on && r.current == null) r.current = Math.max(0, since)
  return on ? -(r.current ?? 0) : 0
}

export default function Reveal() {
  const { view, act, me, nameOf, theme, barH } = useRoomCtx()
  const g = view.game
  const live = g.phase === "reveal"
  const picking = g.phase === "pick" && g.picker === view.me
  const elapsed = useElapsed(live, g.startAt)

  // One entry per different word, in the order they're shown.
  const groups = useMemo(() => (g.order ?? []).map(({ k, at }) => {
    const idx = g.chips.map((c, i) => i).filter(i => g.chips[i].k === k)
    const first = g.chips[idx[0]]
    const by = [...new Set(idx.map(i => g.chips[i].by))]
    const match = first.n > 0
    const term = idx.some(i => g.chips[i].phrase)
    const pts = {}
    const text = {}
    for (const i of idx) {
      const c = g.chips[i]
      pts[c.by] = (pts[c.by] ?? 0) + c.pts
      text[c.by] ??= c.text
    }
    return { k, at, chip: idx[0], text: first.text, by, t: first.n, match, term, pts, words: text, ...steps({ match, term }) }
  }), [g.order, g.chips])

  const stage = x => {
    const rel = elapsed - x.at
    return {
      rel,
      shown: rel >= 0,
      matchOn: x.match && rel >= x.matchAt,
      termOn: x.term && rel >= x.termAt,
      floating: (x.match || x.term) && rel >= x.float,
      labelsGone: !(x.match || x.term) || rel >= x.float + FLOAT_MS,
      flying: rel >= x.fly && rel < x.fly + FLY_MS,
      landed: rel >= x.fly + FLY_MS,
    }
  }
  const stages = groups.map(stage)
  const shown = groups.filter((x, i) => stages[i].shown)
  const matches = groups.filter((x, i) => stages[i].matchOn).length
  const terms = groups.filter((x, i) => stages[i].termOn).length

  const players = view.players.filter(p => !p.left || g.chips.some(c => c.by === p.id))
  const initials = useMemo(() => initialsOf(view.players), [view.players])
  const roundPts = Object.fromEntries(players.map(p => [p.id, 0]))
  groups.forEach((x, i) => { if (stages[i].landed) for (const id of x.by) roundPts[id] = (roundPts[id] ?? 0) + (x.pts[id] ?? 0) })
  const top = Math.max(0, ...Object.values(roundPts))

  const [picked, setPicked] = useState(() => (picking ? dummyPick(view, groups.map(x => x.chip)) : null))

  // The flight from a bubble down to each of its players' rows.
  const bubbleRef = useRef({})
  const wordRef = useRef({})
  const flown = useRef(new Set())
  useLayoutEffect(() => {
    groups.forEach((x, i) => {
      const s = stages[i]
      if (!s.flying || flown.current.has(x.k)) return
      flown.current.add(x.k)
      const from = bubbleRef.current[x.k]
      if (!from) return
      const a = from.getBoundingClientRect()
      const size = parseFloat(getComputedStyle(from).fontSize)
      for (const id of x.by) {
        const to = wordRef.current[`${x.k}:${id}`]
        if (!to) continue
        const b = to.getBoundingClientRect()
        const cs = getComputedStyle(to)
        const fly = document.createElement("div")
        fly.textContent = from.textContent
        Object.assign(fly.style, { position: "fixed", left: 0, top: 0, zIndex: 50, pointerEvents: "none", whiteSpace: "nowrap", fontWeight: cs.fontWeight, transformOrigin: "0 0", lineHeight: 1.25 })
        fly.style.setProperty("font-size", `${size}px`)   // the bubble's own size, shrinking to the row's
        document.body.appendChild(fly)
        const anim = fly.animate([
          { transform: `translate(${a.left}px, ${a.top}px) scale(1)`, color: x.match && !x.term ? "#FFFFFF" : theme.ink },
          { transform: `translate(${b.left}px, ${b.top}px) scale(${parseFloat(cs.fontSize) / size})`, color: cs.color },
        ], { duration: FLY_MS, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" })
        anim.currentTime = Math.min(FLY_MS - 1, s.rel - x.fly)
        anim.onfinish = () => fly.remove()
      }
    })
  })

  let footer
  if (live) footer = <FooterText>{g.startAt == null ? "Checking for real terms…" : "Best answers last…"}</FooterText>
  else if (picking) footer = picked == null ? <FooterText>Tap any word, from anyone</FooterText> : <FooterButton onClick={() => act("pickWord", { chip: picked })}>Use {g.chips[picked].next}</FooterButton>
  else if (g.phase === "pick") footer = <FooterText><span>Waiting for <FooterName>{nameOf(g.picker)}</FooterName> to pick</span></FooterText>
  else if (me && !view.gate?.readyIds.includes(view.me)) footer = <FooterButton onClick={() => act("ready")}>{g.ri + 1 >= g.total ? "See final scores" : "Next round"}</FooterButton>
  else footer = <IdleFooter />

  const totals = rankRows(view.players.filter(p => !p.left).map(p => ({ id: p.id, name: p.name, score: g.scores[p.id] ?? 0 })))
  const sizes = players.length > 8 ? { font: FONT_SIZE.min, pad: 4 } : players.length > 5 ? { font: FONT_SIZE.small, pad: 6 } : { font: FONT_SIZE.note, pad: 9 }

  return (
    <Screen status={status(view)} footer={footer} hideWaiting>
      <style>{KEYFRAMES}</style>
      {/* One screen tall: the header, the thread taking what's left, the rows. */}
      <div style={{ margin: `-24px -${SIDE}px -8px`, height: `calc(100dvh - ${FOOTER_H + barH + STATUS_H}px - env(safe-area-inset-bottom, 0px))`, minHeight: 460, display: "flex", flexDirection: "column" }}>
        <div style={{ padding: `12px ${SIDE}px`, minHeight: 60, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 12px" }}>
          <div data-testid="base-word" style={{ fontSize: FONT_SIZE.headingLg, fontWeight: FONT_WEIGHT.black, lineHeight: 1.1, letterSpacing: "-0.5px", overflowWrap: "anywhere", minWidth: 0 }}>{g.base}</div>
          {g.chips.length > 0 && (
            <div data-testid="subheader" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold }}>
              {picking ? "Pick the next word"
                : g.phase === "pick" ? <span><Name>{nameOf(g.picker)}</Name> picks next</span>
                : (
                  <>
                    {terms > 0 && <Tally key={`t${terms}`} bg={theme.accent} ink={theme.onAccent} pop={live}>{terms} real {terms === 1 ? "term" : "terms"}</Tally>}
                    {matches > 0 && <Tally key={`m${matches}`} bg={theme.wl} ink={theme.onWl} pop={live}>{matches} {matches === 1 ? "match" : "matches"}</Tally>}
                    {!live && !matches && !terms && "No matches"}
                  </>
                )}
            </div>
          )}
        </div>
        <Thread live={live} count={shown.length}>
          {!g.chips.length && <Note>{g.ri + 1 >= g.total ? "Nobody typed a word." : "Nobody typed a word. The next one is random."}</Note>}
          {g.failed && g.startAt != null && <Note>Couldn't check for real terms this round, so only matches count.</Note>}
          {shown.map((x, i) => (
            <Bubble key={x.k} x={x} s={stages[groups.indexOf(x)]} right={i % 2 === 1} live={live} names={x.by.map(nameOf).join(", ")}
              textRef={el => { bubbleRef.current[x.k] = el }}
              selected={picked === x.chip} onClick={picking ? () => setPicked(picked === x.chip ? null : x.chip) : undefined} />
          ))}
        </Thread>
        <Rows players={players} groups={groups} stages={stages} initials={initials} roundPts={roundPts} top={top} live={live} sizes={sizes}
          wordRef={(key, el) => { wordRef.current[key] = el }} />
      </div>
      {!live && (
        <div style={{ paddingTop: 32 }}>
          <Section>Total scores</Section>
          <div data-testid="scores" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {totals.map(s => (
              <div key={s.id} style={{ display: "flex" }}>
                <div style={{ background: s.rank === 1 ? theme.accent : theme.wl, color: s.rank === 1 ? theme.onAccent : theme.onWl, fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, minWidth: 52, textAlign: "center", padding: "10px 0", flexShrink: 0 }}>{s.score}</div>
                <div style={{ background: theme.panel, color: theme.onPanel, padding: "10px 16px", flex: 1, minWidth: 0, overflowWrap: "anywhere", fontSize: FONT_SIZE.sectionHeader, fontWeight: FONT_WEIGHT.bold }}>{s.name}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Screen>
  )
}

function Tally({ bg, ink, pop, children }) {
  return <span style={{ background: bg, color: ink, padding: "5px 9px", fontSize: FONT_SIZE.small, lineHeight: 1, animation: pop ? "mrPop 260ms ease-out both" : "none" }}>{children}</span>
}

// The thread's pane. New bubbles push the thread up in one eased glide;
// once the reveal is over you can scroll back through every word.
function Thread({ live, count, children }) {
  const box = useRef(null)
  const inner = useRef(null)
  const last = useRef({ count, h: 0 })
  useLayoutEffect(() => {
    const b = box.current, el = inner.current
    if (!b || !el) return
    const h = el.offsetHeight
    const dy = h - last.current.h
    b.scrollTop = b.scrollHeight
    if (live && count === last.current.count + 1 && dy > 0 && last.current.h > 0) {
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.3,.1,.2,1)" })
    }
    last.current = { count, h }
  }, [count, live])
  return (
    <div ref={box} data-testid="thread" style={{ flex: 1, minHeight: 150, background: PANE, overflowX: "hidden", overflowY: live ? "hidden" : "auto", display: "flex", flexDirection: "column" }}>
      <div ref={inner} style={{ marginTop: "auto", padding: `4px ${SIDE - 4}px 14px`, display: "flex", flexDirection: "column", flexShrink: 0 }}>{children}</div>
    </div>
  )
}

// iMessage's tail, curling out of the bubble's bottom corner.
const TAIL = "M14 0V7C14 13 16 17 20 19.6C14 20.6 8 19.5 4 15V0Z"

function Bubble({ x, s, right, live, names, textRef, selected, onClick }) {
  const { theme } = useRoomCtx()
  const fade = useDelay(live, s.rel)
  const matchD = useDelay(live && s.matchOn, s.rel - (x.matchAt ?? 0))
  const termD = useDelay(live && s.termOn, s.rel - (x.termAt ?? 0))
  const floatD = useDelay(live && s.floating, s.rel - x.float)
  const look = selected ? { bg: theme.dark, ink: theme.onDark }
    : s.termOn ? { bg: theme.accent, ink: theme.onAccent }
    : s.matchOn ? { bg: theme.wl, ink: theme.onWl }
    : { bg: "#FFFFFF", ink: theme.ink }
  const labels = live && !s.labelsGone && (s.matchOn || s.termOn)
  const Tag = onClick ? "button" : "div"
  const nudge = s.termOn ? termD : matchD
  return (
    <div data-testid="bubble" style={{ display: "flex", flexDirection: "column", alignItems: right ? "flex-end" : "flex-start", marginTop: 12, animation: live ? `mrFade 320ms ease-out ${fade}ms both` : "none" }}>
      <div style={{ fontSize: FONT_SIZE.note, lineHeight: 1.2, fontWeight: FONT_WEIGHT.medium, padding: "0 12px 5px", maxWidth: "80%", textAlign: right ? "right" : "left", textWrap: "balance", overflowWrap: "anywhere" }}>{names}</div>
      <Tag data-testid="chip" data-match={x.match && s.matchOn ? "" : undefined} data-term={x.term && s.termOn ? "" : undefined} onClick={onClick} aria-pressed={onClick ? !!selected : undefined}
        style={{ position: "relative", maxWidth: "70%", textAlign: "left", background: look.bg, color: look.ink, borderRadius: 19, padding: "8px 15px", fontSize: FONT_SIZE.bodyLg, lineHeight: 1.25, fontWeight: s.matchOn ? FONT_WEIGHT.black : FONT_WEIGHT.medium, overflowWrap: "anywhere", transition: "background 200ms, color 200ms",
          animation: live && (s.matchOn || s.termOn) && !s.floating ? `mrNudge 240ms ease-out ${nudge}ms both` : "none" }}>
        <svg viewBox="0 0 20 20" aria-hidden="true" style={{ position: "absolute", bottom: 0, width: 20, height: 20, [right ? "right" : "left"]: -6, transform: right ? "none" : "scaleX(-1)", fill: look.bg, transition: "fill 200ms" }}><path d={TAIL} /></svg>
        <span ref={textRef} style={{ position: "relative" }}>{x.text}</span>
        {labels && (
          <span style={{ position: "absolute", top: "50%", [right ? "right" : "left"]: "calc(100% + 12px)", display: "flex", flexDirection: "column", alignItems: right ? "flex-end" : "flex-start", gap: 2, whiteSpace: "nowrap", transform: "translateY(-50%)",
            animation: s.floating ? `mrFloat ${FLOAT_MS}ms ease-in ${floatD}ms both` : "none" }}>
            {s.matchOn && <Label bg={theme.wl} ink={theme.onWl} delay={matchD} what={`${x.t} ${x.t === 1 ? "match" : "matches"}`} pts={`+${x.t}`} />}
            {s.termOn && <Label bg={theme.accent} ink={theme.onAccent} delay={termD} what="Real term" pts={x.match ? "×2" : "+2"} />}
          </span>
        )}
      </Tag>
    </div>
  )
}

function Label({ bg, ink, delay, what, pts }) {
  return (
    <span data-testid="label" style={{ display: "flex", gap: 7, background: bg, color: ink, padding: "4px 8px", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.medium, lineHeight: 1, animation: `mrPop 260ms ease-out ${delay}ms both` }}>
      <span>{what}</span><span style={{ fontWeight: FONT_WEIGHT.black }}>{pts}</span>
    </span>
  )
}

// The little scoreboard: this round's points, initials, and each player's
// words as they land. Every row is as tall as the tallest will get, worked
// out before anything lands, so nothing jumps.
function Rows({ players, groups, stages, initials, roundPts, top, live, sizes, wordRef }) {
  const { theme } = useRoomCtx()
  const box = useRef(null)
  const [tall, setTall] = useState(0)
  useLayoutEffect(() => {
    const measure = () => {
      const all = [...(box.current?.querySelectorAll("[data-words]") ?? [])]
      all.forEach(w => { w.style.minHeight = "0px" })
      const h = Math.max(0, ...all.map(w => w.offsetHeight))
      all.forEach(w => { w.style.minHeight = `${h}px` })
      setTall(h)
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (box.current) ro.observe(box.current)
    return () => ro.disconnect()
  }, [groups, players.length])
  return (
    <div ref={box} data-testid="rows" style={{ padding: `14px ${SIDE - 4}px`, display: "flex", flexDirection: "column", gap: 3 }}>
      {players.map(p => {
        const mine = groups.map((x, i) => ({ x, s: stages[i] })).filter(({ x }) => x.by.includes(p.id))
        const pts = roundPts[p.id] ?? 0
        const lead = top > 0 && pts === top
        return (
          <div key={p.id} data-testid="row" style={{ display: "flex" }}>
            <div key={pts} style={{ width: 36, flexShrink: 0, background: lead ? theme.accent : theme.wl, color: lead ? theme.onAccent : theme.onWl, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, display: "flex", alignItems: "center", justifyContent: "center", animation: live && pts > 0 ? "mrBounce 280ms ease-out" : "none" }}>{pts}</div>
            <div style={{ flex: 1, minWidth: 0, background: theme.panel, color: theme.onPanel, display: "flex", alignItems: "center", gap: 10, padding: `${sizes.pad}px 10px`, fontSize: sizes.font }}>
              <Initials {...(initials[p.id] ?? { text: "?", color: "#334155" })} />
              <div data-words style={{ flex: 1, minWidth: 0, minHeight: tall || undefined, display: "flex", flexWrap: "wrap", alignContent: "center", gap: "0 8px" }}>
                {mine.map(({ x, s }) => (
                  <span key={x.k} ref={el => wordRef(`${x.k}:${p.id}`, el)} data-testid="row-word"
                    style={{ visibility: s.landed ? "visible" : "hidden", overflowWrap: "anywhere", color: x.term ? TERM_INK : x.match ? MATCH_INK : NONE_INK, fontWeight: x.match ? FONT_WEIGHT.black : x.term ? FONT_WEIGHT.semibold : FONT_WEIGHT.regular }}>
                    {x.words[p.id]}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
