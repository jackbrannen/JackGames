// The real ranking, on everyone's phone at once: Classic slides the words
// from the group's order into the real one, each with how far off the
// group was and who wrote it; then the round's score. Moves on at 50%+ ready.
import { useLayoutEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen, { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { useReveal, RevealCard, AfterReveal } from "../../../app/components/Reveal.jsx"
import { Note, PickList, PickRow, Title, Name } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, RED } from "../../../app/components/styles.js"
import { status, isWyr, EndLabel, OffBy } from "./parts.jsx"
import { Dim, Strong } from "../../../app/components/Recap.jsx"

export default function Reveal() {
  const { view, act, me, nameOf, theme } = useRoomCtx()
  const g = view.game
  const last = g.last
  const wyr = isWyr(view)
  const name = nameOf(last.subject)
  const n = wyr ? g.items.length : last.truth.length
  // Classic: the group's order for a moment, then step 1 slides every word
  // to its real spot at once and step 2, once they've landed, shows how far
  // off each was.
  const reveal = useReveal(wyr ? n : 2, wyr ? {} : { lead: 1500, step: SLIDE_MS })
  const lastRound = g.ri + 1 >= g.total
  const ready = view.gate?.readyIds.includes(view.me)
  const footer = !me ? null : ready
    ? <IdleFooter />
    : <FooterButton onClick={() => act("ready")} disabled={!reveal.done}>{lastRound ? "See final score" : "Next round"}</FooterButton>
  const st = status(view, reveal.done ? null : last)

  if (wyr) {
    const truth = last.truth[0]
    const correct = last.guess[0] === truth.id
    return (
      <Screen status={st} footer={footer}>
        <Title><Name>{name}'s</Name> favorite</Title>
        <PickList>
          {g.items.map((w, i) => {
            const tags = [w.id === truth.id && `${name}'s pick`, !correct && last.guess[0] === w.id && "Group's guess"].filter(Boolean)
            return (
              <RevealCard key={w.id} reveal={reveal} i={i}>
                <PickRow selected={w.id === truth.id} harmful={!correct && last.guess[0] === w.id} disabled tag={tags.join(" · ") || null}
                  sub={`By ${nameOf(last.truth.find(t => t.id === w.id).by)}`}>{w.text}</PickRow>
              </RevealCard>
            )
          })}
        </PickList>
        <AfterReveal reveal={reveal}><Note>{correct ? "The group got it!" : "The group guessed differently."}</Note></AfterReveal>
      </Screen>
    )
  }

  return <Slide last={last} name={name} st={st} footer={footer} reveal={reveal} />
}

const SLIDE_MS = 900

// Classic: the list starts in the group's order, then every word slides
// straight to its real spot at once; the "Off by" lines show when they've
// landed. Afterwards, holding the button slides them back to the group's
// order.
function Slide({ last, name, st, footer, reveal }) {
  const { theme } = useRoomCtx()
  const truth = last.truth.map(t => t.id)
  const [peek, setPeek] = useState(false)
  const byId = Object.fromEntries(last.truth.map(t => [t.id, t]))
  const order = peek || reveal.shown < 1 ? last.guess : truth

  // Rows glide from where they were to where they are (heights differ, so
  // this measures them rather than assuming a row height).
  const rows = useRef(new Map())
  const tops = useRef(new Map())
  useLayoutEffect(() => {
    for (const [id, el] of rows.current) {
      const top = el.offsetTop
      const was = tops.current.get(id)
      tops.current.set(id, top)
      if (was == null || was === top) continue
      el.style.transition = "none"
      el.style.transform = `translateY(${was - top}px)`
      el.getBoundingClientRect()
      el.style.transition = `transform ${SLIDE_MS}ms cubic-bezier(.45,0,.2,1)`
      el.style.transform = "none"
    }
  }, [order.join(",")])

  const stop = () => setPeek(false)
  return (
    <Screen status={st} footer={footer}>
      <Title note={peek ? `How the group ranked ${name}'s words` : reveal.done ? `${name}'s real order, first to worst` : "Starting from the group's order"}>
        {peek ? "The group's order" : <><Name>{name}'s</Name> ranking</>}
      </Title>
      <EndLabel>First</EndLabel>
      {/* A grid so the spot numbers stay put while the words slide between
          them: the words keep one DOM order and move by grid row. */}
      <div data-testid="rank-list" style={{ display: "grid", gridTemplateColumns: "36px minmax(0, 1fr)", gap: 4 }}>
        {truth.map((_, i) => (
          <div key={`n${i}`} style={{ gridRow: i + 1, gridColumn: 1, display: "flex", alignItems: "center", justifyContent: "center", background: theme.dark, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black }}>{i + 1}</div>
        ))}
        {truth.map(id => (
          <div key={id} ref={el => (el ? rows.current.set(id, el) : rows.current.delete(id))} data-testid="rank-row" data-word={id} data-spot={order.indexOf(id)}
            style={{ gridRow: order.indexOf(id) + 1, gridColumn: 2, position: "relative", padding: "14px 16px", background: theme.panel,
              // A shadow while they slide, so words crossing each other stay apart.
              boxShadow: reveal.shown === 1 ? "0 4px 14px rgba(0,0,0,0.35)" : "none", transition: "box-shadow 300ms ease" }}>
            <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, lineHeight: 1.35, overflowWrap: "anywhere" }}>{byId[id].text}</div>
            <OffBy truth={truth} guess={last.guess} word={id} by={byId[id].by} hidden={!(peek || reveal.shown >= 2)} />
          </div>
        ))}
      </div>
      <EndLabel>Worst</EndLabel>
      <AfterReveal reveal={reveal}>
        <Note>{last.points === last.max && <Dim>A perfect round! </Dim>}<Strong>{last.points} / {last.max}</Strong><Dim> points this round</Dim></Note>
        <button data-testid="peek" onPointerDown={() => setPeek(true)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
          onContextMenu={e => e.preventDefault()}
          style={{ display: "block", width: "100%", padding: 16, background: theme.wl, color: theme.onWl, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold,
            touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", opacity: peek ? 0.7 : 1 }}>
          Hold to see the group's order
        </button>
      </AfterReveal>
    </Screen>
  )
}
