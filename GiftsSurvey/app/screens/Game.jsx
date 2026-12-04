// Every in-game screen, picked from the room's phase and who this phone is.
import { useState } from "react"
import { Page, Heading, SectionHeader, FooterButton, FooterText, ConfirmModal, FinishedList, GiftResults } from "../ui.jsx"
import { THEME, FONT_SIZE, FONT_WEIGHT, OPACITY, SPACE, GAP, STYLE } from "../theme.js"
import { GIFTS, PARTICIPANTS, HOST_NAME } from "../../shared/content.js"

export default function Game({ view, me, act, chrome }) {
  const isHost = me === HOST_NAME
  const p = { view, me, act, chrome, isHost }
  if (view.phase === "picking") return isHost ? <Picker {...p} /> : <Holding {...p} />
  if (view.phase === "voting") {
    const r = view.round
    if (r.person === me) return <SitTight {...p} />
    if (r.done.includes(me)) return <Submitted {...p} />
    return <Voting key={r.person} {...p} />
  }
  if (view.phase === "results") return <Results {...p} />
  return <Archive {...p} />
}

// ── Picking ───────────────────────────────────────────────────

function Picker({ view, act, chrome }) {
  const [confirm, setConfirm] = useState(null)   // { kind: "pick", person } | { kind: "finish" }
  const here = new Set(view.attending)
  // People who are here and haven't gone come first, then the rest.
  const order = [...PARTICIPANTS].sort((a, b) => rankFor(a) - rankFor(b))
  function rankFor(n) {
    return (view.turns.includes(n) ? 2 : 0) + (here.has(n) ? 0 : 1)
  }
  return (
    <Page {...chrome} status="Your pick"
      footer={<FooterButton testId="finish" variant="secondary" onClick={() => setConfirm({ kind: "finish" })}>We're done</FooterButton>}>
      <Heading sub="Tap the person everyone will vote on next.">Who's up next?</Heading>
      <div style={{ display: "flex", flexDirection: "column", gap: GAP.card }}>
        {order.map(n => {
          const went = view.turns.includes(n)
          return (
            <button key={n} data-testid="pick-option" onClick={() => setConfirm({ kind: "pick", person: n })}
              style={{ display: "flex", alignItems: "center", gap: 12, background: went ? THEME.mid : THEME.dark, color: "#fff", padding: "14px 16px", textAlign: "left" }}>
              <span style={{ flex: 1, fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold, opacity: went ? OPACITY.moderate : OPACITY.full }}>{n}</span>
              {!here.has(n) && <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, opacity: OPACITY.muted }}>not joined</span>}
              {went && <span data-testid="had-turn" style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, color: THEME.done }}>✓ Had a turn</span>}
            </button>
          )
        })}
      </div>
      <p style={{ ...STYLE.body, fontSize: FONT_SIZE.small, marginTop: SPACE.lg }}>
        {view.attending.length} of {PARTICIPANTS.length} have joined. Picking someone who has had a turn runs their turn again and replaces their results.
      </p>
      {confirm?.kind === "pick" && (
        <ConfirmModal
          title={`Start ${confirm.person}'s turn?`}
          body={view.turns.includes(confirm.person)
            ? `${confirm.person} has already had a turn. Their new results will replace the old ones.`
            : `Everyone else will mark the gifts they see in ${confirm.person}.`}
          confirmLabel={`Start ${confirm.person}'s turn`}
          onConfirm={() => act("pick", { person: confirm.person })}
          onCancel={() => setConfirm(null)} />
      )}
      {confirm?.kind === "finish" && (
        <ConfirmModal
          title="Finish for everyone?"
          body="This ends the survey and takes everyone to the full results. You can't pick anyone else after this."
          confirmLabel="We're done"
          onConfirm={() => act("finish")}
          onCancel={() => setConfirm(null)} />
      )}
    </Page>
  )
}

function Holding({ chrome }) {
  return (
    <Page {...chrome} status="Waiting">
      <Heading sub={`${HOST_NAME} will pick who's next. Hang tight.`}>Waiting for {HOST_NAME} to pick the next person</Heading>
    </Page>
  )
}

// ── Voting ────────────────────────────────────────────────────

function Voting({ view, me, act, chrome, isHost }) {
  const person = view.round.person
  const [picked, setPicked] = useState(() => new Set())
  const [confirming, setConfirming] = useState(false)
  function toggle(id) {
    setPicked(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }
  // In list order, not tap order.
  const chosen = GIFTS.filter(g => picked.has(g.id))
  return (
    <Page {...chrome} status={`Voting for ${person}`}
      footer={<FooterButton testId="done" onClick={() => setConfirming(true)}>Done{picked.size > 0 ? ` (${picked.size} selected)` : ""}</FooterButton>}>
      <Heading sub="Tap every gift you see in them. Tap again to undo. Your choices are anonymous.">What gifts do you see in {person}?</Heading>
      <div style={{ display: "flex", flexDirection: "column", gap: GAP.selection }}>
        {GIFTS.map(g => {
          const on = picked.has(g.id)
          return (
            <button key={g.id} data-testid="gift-option" aria-pressed={on} onClick={() => toggle(g.id)}
              style={{
                display: "flex", alignItems: "flex-start", gap: 14, padding: "14px 16px", textAlign: "left",
                background: on ? THEME.accent : THEME.dark, color: on ? "#000" : "#fff",
                transition: "background 120ms",
              }}>
              <span aria-hidden="true" style={{
                width: 26, height: 26, flexShrink: 0, marginTop: 1, display: "flex", alignItems: "center", justifyContent: "center",
                background: on ? "#000" : THEME.deep, color: THEME.accent, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black,
              }}>{on ? "✓" : ""}</span>
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.heavy }}>{g.name}</span>
                <span style={{ display: "block", fontSize: FONT_SIZE.small, fontWeight: on ? FONT_WEIGHT.semibold : FONT_WEIGHT.medium, lineHeight: 1.45, marginTop: 3, opacity: OPACITY.normal }}>{g.definition}</span>
              </span>
            </button>
          )
        })}
      </div>
      <FinishedList round={view.round} me={me} />
      {isHost && <HostRoundControls view={view} act={act} />}
      {confirming && (
        <ConfirmModal
          title={chosen.length ? `These are your selections for ${person}:` : `You didn't choose anything for ${person}.`}
          cancelLabel="Keep editing"
          confirmLabel={chosen.length ? "Yes, lock it in" : "Yes, I'm done"}
          onConfirm={() => act("vote", { gifts: chosen.map(g => g.id) })}
          onCancel={() => setConfirming(false)}>
          {chosen.length > 0 && (
            <ul data-testid="confirm-list" style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 4 }}>
              {chosen.map(g => <li key={g.id} style={{ fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.bold }}>✓ {g.name}</li>)}
            </ul>
          )}
          <p style={{ ...STYLE.body, fontSize: FONT_SIZE.small }}>Once you lock it in, you can't change it.</p>
        </ConfirmModal>
      )}
    </Page>
  )
}

function SitTight({ view, me, act, chrome, isHost }) {
  return (
    <Page {...chrome} status="Your turn">
      <Heading sub="Everyone else is marking the gifts they see in you. Your results show up here when they're all finished.">Sit tight, {me}</Heading>
      <FinishedList round={view.round} me={me} />
      {isHost && <HostRoundControls view={view} act={act} />}
    </Page>
  )
}

function Submitted({ view, me, act, chrome, isHost }) {
  const person = view.round.person
  return (
    <Page {...chrome} status={`Voting for ${person}`}>
      <Heading sub={`${person}'s results show up as soon as everyone has finished.`}>Thanks, your picks are in</Heading>
      <FinishedList round={view.round} me={me} />
      {isHost && <HostRoundControls view={view} act={act} />}
    </Page>
  )
}

// For a round that can't finish on its own (someone left without voting)
// or was started by mistake.
function HostRoundControls({ view, act }) {
  const [confirm, setConfirm] = useState(null)
  const r = view.round
  const waiting = r.voters.filter(v => !r.done.includes(v))
  const btn = { flex: 1, background: THEME.deep, color: "#fff", fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.heavy, padding: "12px 10px" }
  return (
    <div style={{ marginTop: SPACE.xl }}>
      <SectionHeader>Host controls</SectionHeader>
      <p style={{ ...STYLE.body, fontSize: FONT_SIZE.small, marginBottom: SPACE.xs }}>Only you see these.</p>
      <div style={{ display: "flex", gap: SPACE.xs }}>
        <button data-testid="reveal-now" onClick={() => setConfirm("reveal")} style={btn}>Show results now</button>
        <button data-testid="cancel-round" onClick={() => setConfirm("cancel")} style={btn}>Pick someone else</button>
      </div>
      {confirm === "reveal" && (
        <ConfirmModal
          title="Show results now?"
          body={waiting.length
            ? `Still voting: ${waiting.join(", ")}. Their votes won't count for ${r.person}.`
            : "Everyone has finished."}
          confirmLabel="Show results"
          onConfirm={() => act("revealNow")}
          onCancel={() => setConfirm(null)} />
      )}
      {confirm === "cancel" && (
        <ConfirmModal
          title={`Cancel ${r.person}'s turn?`}
          body="Votes so far are thrown away and you'll go back to picking."
          confirmLabel="Cancel this turn"
          cancelLabel="Keep going"
          onConfirm={() => act("cancelRound")}
          onCancel={() => setConfirm(null)} />
      )}
    </div>
  )
}

// ── Results ───────────────────────────────────────────────────

function Results({ view, me, act, chrome, isHost }) {
  const person = view.round.person
  const n = view.results.voterCount
  const footer = isHost
    ? <FooterButton testId="next" onClick={() => act("next")}>{view.everyoneHasGone ? "See everyone's results" : "Pick the next person"}</FooterButton>
    : <FooterText>Waiting for {HOST_NAME} to move on</FooterText>
  return (
    <Page {...chrome} status={person === me ? "Your results" : `${person}'s results`} footer={footer}>
      <Heading sub={`Ranked by how many people marked each one. From ${n} ${n === 1 ? "person" : "people"}.`}>
        {person === me ? "The gifts others see in you" : `The gifts we see in ${person}`}
      </Heading>
      <GiftResults results={view.results} />
    </Page>
  )
}

// ── End ───────────────────────────────────────────────────────

function Archive({ view, me, chrome }) {
  const [open, setOpen] = useState(null)
  const entry = open && view.archive.find(a => a.person === open)
  if (entry) {
    const n = entry.voterCount
    return (
      <Page {...chrome} status={entry.person === me ? "Your results" : `${entry.person}'s results`}
        footer={<FooterButton testId="back" variant="secondary" onClick={() => setOpen(null)}>← All names</FooterButton>}>
        <Heading sub={`Ranked by how many people marked each one. From ${n} ${n === 1 ? "person" : "people"}.`}>
          {entry.person === me ? "The gifts others see in you" : `The gifts we see in ${entry.person}`}
        </Heading>
        <GiftResults results={entry} />
      </Page>
    )
  }
  return (
    <Page {...chrome} status="All results">
      <Heading sub="Tap a name to see their results again.">That's everyone</Heading>
      {view.archive.length === 0 && <p style={STYLE.body}>No one had a turn.</p>}
      <div style={{ display: "flex", flexDirection: "column", gap: GAP.card }}>
        {view.archive.map(a => {
          return (
            <button key={a.person} data-testid="archive-option" onClick={() => { setOpen(a.person); window.scrollTo(0, 0) }}
              style={{ display: "flex", alignItems: "center", gap: 12, background: THEME.dark, color: "#fff", padding: "14px 16px", textAlign: "left" }}>
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.bold }}>
                  {a.person}{a.person === me && <span style={{ fontSize: FONT_SIZE.min, opacity: OPACITY.muted, marginLeft: 6 }}>you</span>}
                </span>
              </span>
              <span aria-hidden="true" style={{ fontSize: FONT_SIZE.bodyLg, opacity: OPACITY.moderate }}>›</span>
            </button>
          )
        })}
      </div>
    </Page>
  )
}
