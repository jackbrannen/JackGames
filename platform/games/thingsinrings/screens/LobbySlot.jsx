// The lobby step: someone volunteers as the Knower, writes a rule and a
// hint for each ring, can put starter words on the board, then taps Ready.
// The game starts by itself once both teams have a player.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import TextEntry from "../../../app/components/TextEntry.jsx"
import { ConfirmModal } from "../../../app/components/Modal.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Note, Label, Section, Lead } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY, SPACE, SIDE, sideX } from "../../../app/components/styles.js"
import { RINGS } from "../game.js"
import Venn from "../Venn.jsx"
import { ZoneChip, ringTitle, zoneTitle, zoneWords } from "./parts.jsx"

const empty = () => Object.fromEntries(RINGS.map(r => [r, ""]))

function RingsForm({ lobby }) {
  const { view, act, me } = useRoomCtx()
  const [rules, setRules] = useState(() => ({ ...empty(), ...lobby.rules }))
  const [hints, setHints] = useState(() => ({ ...empty(), ...lobby.hints }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const filled = useRef(false)
  // Dummy Game: prefill with random ideas (never submitted).
  useEffect(() => {
    if (!view.isDummy || !me || lobby.rulesSet || filled.current) return
    filled.current = true
    ;(async () => {
      const r = {}, h = {}
      for (const k of RINGS) { r[k] = (await act("idea")).idea; h[k] = (await act("idea")).idea }
      setRules(r)
      setHints(h)
    })().catch(() => {})
  }, [view.isDummy, me])
  const complete = RINGS.every(k => rules[k].trim() && hints[k].trim())
  async function save() {
    setBusy(true)
    setError("")
    try { await act("setRings", { rules, hints }) } catch (e) { setError(e.message) }
    setBusy(false)
  }
  return (
    <>
      <Lead>Set up the rings before everyone starts.</Lead>
      <Note>For each ring, write a secret rule (what really belongs there) and a hint (what players see instead: a vaguer clue toward the same idea). If the rule is "Things found in a kitchen", the hint might be "Things in a room in your house".</Note>
      <div style={{ maxWidth: 240, margin: "0 auto 16px" }}><Venn full /></div>
      {RINGS.map(k => (
        <div key={k} style={{ marginBottom: 20 }}>
          <div style={{ fontSize: FONT_SIZE.small, marginBottom: 8 }}><ZoneChip zone={k} label={ringTitle(k)} /></div>
          <Label>Rule for the ring</Label>
          <div style={{ marginBottom: 8 }}><TextEntry value={rules[k]} onChange={v => setRules(x => ({ ...x, [k]: v }))} placeholder="The secret rule" maxLength={80} label={`${ringTitle(k)} rule`} /></div>
          <Label>Hint for players</Label>
          <TextEntry value={hints[k]} onChange={v => setHints(x => ({ ...x, [k]: v }))} placeholder="What players see" maxLength={80} label={`${ringTitle(k)} hint`} />
        </div>
      ))}
      {error && <Note>{error}</Note>}
      <BigButton onClick={save} disabled={!complete || busy}>{busy ? "Saving…" : "Lock in rules and hints"}</BigButton>
    </>
  )
}

function BigButton({ onClick, disabled, children, quiet = false, testId }) {
  const { theme } = useRoomCtx()
  return (
    <button data-testid={testId} onClick={onClick} disabled={disabled}
      style={{ background: quiet ? theme.panel : theme.btn, color: quiet ? theme.onPanel : theme.btnText, fontSize: FONT_SIZE.body, fontWeight: FONT_WEIGHT.black, padding: 16, width: "100%", marginBottom: 8 }}>
      {children}
    </button>
  )
}

function Prefill({ lobby }) {
  const { act, toast, theme } = useRoomCtx()
  const [zone, setZone] = useState(null)
  const [text, setText] = useState("")
  const [editing, setEditing] = useState(false)
  const cards = lobby.prefill
  const here = cards.filter(c => c.zone === zone)
  async function add() {
    try { await act("addPrefill", { zone, text }); setText("") } catch (e) { toast(e.message) }
  }
  if (editing) return <><RingsForm lobby={lobby} /><BigButton quiet onClick={() => setEditing(false)}>Cancel</BigButton></>
  return (
    <>
      <div style={{ background: theme.panel, padding: "14px 16px", marginBottom: 16 }}>
        <Label>Your rules and hints</Label>
        {RINGS.map(k => (
          <div key={k} style={{ marginBottom: 8, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, lineHeight: 1.5, overflowWrap: "anywhere" }}>
            <ZoneChip zone={k} label={ringTitle(k)} />
            <div>Rule: {lobby.rules?.[k]}</div>
            <div style={{ opacity: OPACITY.normal }}>Hint: {lobby.hints?.[k]}</div>
          </div>
        ))}
        {!lobby.ready && (
          <button onClick={() => setEditing(true)} style={{ background: theme.btn, color: theme.btnText, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, padding: "8px 14px" }}>Edit</button>
        )}
      </div>
      <Lead mb={6}>Starter words (optional)</Lead>
      <Note>Tap a zone and add a word that belongs there, ideally one per zone. They give everyone some context.</Note>
      <div style={{ maxWidth: 320, margin: "0 auto 8px" }}>
        <Venn full onZoneTap={z => setZone(prev => (prev === z ? null : z))} selectedZone={zone} zoneWords={zoneWords(cards)} />
      </div>
      {zone && (
        <div data-testid="prefill-zone" style={{ background: theme.panel, padding: "14px 16px", marginBottom: 16 }}>
          <div style={{ fontSize: FONT_SIZE.small, marginBottom: 10 }}><ZoneChip zone={zone} label={zoneTitle(zone)} /></div>
          {here.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {here.map(c => (
                <span key={c.id} style={{ background: theme.bg, padding: "5px 10px", fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, display: "inline-flex", gap: 6, alignItems: "center" }}>
                  {c.text}
                  <button aria-label={`Remove ${c.text}`} onClick={() => act("removePrefill", { id: c.id }).catch(e => toast(e.message))} style={{ background: "transparent", color: theme.ink, fontWeight: FONT_WEIGHT.black }}>✕</button>
                </span>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0 }}><TextEntry value={text} onChange={setText} placeholder="Add a word" maxLength={40} onEnter={() => text.trim() && add()} /></div>
            <button onClick={add} disabled={!text.trim()} style={{ background: theme.btn, color: theme.btnText, fontWeight: FONT_WEIGHT.black, fontSize: FONT_SIZE.body, padding: "0 18px" }}>Add</button>
          </div>
        </div>
      )}
    </>
  )
}

// The lobby footer for the Knower: I'm ready once the rings are written.
// Everyone else keeps the platform's "Starts as soon as everything's set".
export function KnowerFooter() {
  const { view, act, me } = useRoomCtx()
  const lobby = view.lobby
  if (!lobby || !me || lobby.knower !== me.id || lobby.ready) return null
  return lobby.rulesSet
    ? <FooterButton onClick={() => act("setKnowerReady", { ready: true })}>I'm ready</FooterButton>
    : <FooterText>Write the rules and hints, then you're ready</FooterText>
}

export default function LobbySlot() {
  const { view, act, toast, theme, me, nameOf } = useRoomCtx()
  const [takeover, setTakeover] = useState(false)
  const lobby = view.lobby
  if (!lobby) return null
  const mine = !!me && lobby.knower === me.id
  const run = (a, args) => act(a, args).catch(e => toast(e.message))

  return (
    <div data-testid="knower-slot" style={{ padding: `${SPACE.xl}px ${sideX()} 0` }}>
      <Section>The Knower</Section>
      {!lobby.knower && (
        <>
          <Note>One player is the Knower: they write the secret rules and play for nobody.</Note>
          {me && <BigButton onClick={() => run("becomeKnower")}>Be the Knower</BigButton>}
        </>
      )}
      {lobby.knower && !mine && (
        <>
          <div data-testid="knower-status" style={{ background: theme.panel, padding: "14px 16px", marginBottom: 8 }}>
            <div style={{ fontSize: FONT_SIZE.bodyLg, fontWeight: FONT_WEIGHT.black }}>{nameOf(lobby.knower)} is the Knower</div>
            <div style={{ fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.semibold, opacity: OPACITY.normal, marginTop: 4 }}>
              {lobby.ready ? "Ready. The game starts once both teams have a player." : "Setting up the rings…"}
            </div>
          </div>
          {me && <BigButton quiet onClick={() => setTakeover(true)}>Be the Knower instead</BigButton>}
        </>
      )}
      {mine && (
        <>
          {lobby.rulesSet ? <Prefill lobby={lobby} /> : <RingsForm lobby={lobby} />}
          {/* I'm ready is the footer's job (KnowerFooter); here, only the way back. */}
          {lobby.rulesSet && lobby.ready && (
            <BigButton testId="knower-ready" quiet onClick={() => run("setKnowerReady", { ready: false })}>
              Ready ✓ · tap to make changes
            </BigButton>
          )}
          <button onClick={() => run("stepDown")} style={{ background: "transparent", color: theme.ink, opacity: OPACITY.muted, fontSize: FONT_SIZE.small, fontWeight: FONT_WEIGHT.bold, padding: "10px 0" }}>
            Step down as Knower
          </button>
        </>
      )}
      {takeover && (
        <ConfirmModal theme={theme} title="Take over as Knower?" confirmLabel="Be the Knower"
          body={`${nameOf(lobby.knower)} is the Knower now. Taking over erases what they've written: rules, hints and starter words.`}
          onCancel={() => setTakeover(false)} onConfirm={async () => { await act("becomeKnower"); setTakeover(false) }} />
      )}
    </div>
  )
}
