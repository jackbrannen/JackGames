// Faker's screens: write a hot take; vote Agree or Disagree on each one;
// learn privately what you're arguing (and whether you're the faker);
// argue out loud and vote on who the faker is (the faker taps Okay instead);
// then the reveal.
import { useEffect, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import useDummyFill, { dummyPick } from "../../../app/room/useDummyFill.js"
import Screen, { IdleFooter } from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterRows } from "../../../app/components/Footer.jsx"
import TextEntry from "../../../app/components/TextEntry.jsx"
import { useReveal, RevealCard, AfterReveal } from "../../../app/components/Reveal.jsx"
import { Title, Lead, Note, Box, BoxText, Big, Label, PickList, PickRow, ScoreChip, Section } from "../../../app/components/kit.jsx"
import { Dim, Strong } from "../../../app/components/Recap.jsx"
import { FONT_SIZE, FONT_WEIGHT, FOOTER_H } from "../../../app/components/styles.js"

export const SIDE = { agree: "Agree", disagree: "Disagree" }
export const RIGHT = "#8FE3A8"   // light marks that read on the crimson panels
export const WRONG = "#FFC2C2"

// Status bar: which take, and your score. `hold` keeps this round's points
// out of it while they're being revealed.
function Page({ label, footer, footerH, hold = 0, children }) {
  const { view, theme } = useRoomCtx()
  const g = view.game
  const right = view.me && g.phase !== "writing" ? <ScoreChip color={theme.btn} ink={theme.btnText}>You {(g.scores[view.me] ?? 0) - hold}</ScoreChip> : null
  return <Screen status={{ label: label ?? `Hot take ${g.ri + 1} of ${g.total}`, right }} footer={footer} footerH={footerH}>{children}</Screen>
}

// Dummy Game: a random idea turned into a take.
const TAKES = [i => `${i} is overrated`, i => `${i} is underrated`, i => `${i} should be illegal`, i => `Nobody actually likes ${i}`, i => `${i} is the best part of the week`]
const cap = t => t.charAt(0).toUpperCase() + t.slice(1)
const dummyTake = idea => cap(TAKES[Math.floor(Math.random() * TAKES.length)](idea))

// The take everyone's arguing about.
const Take = ({ text }) => <Box kind="prompt"><BoxText testId="take">{text}</BoxText></Box>

export function Writing() {
  const { view, act, me } = useRoomCtx()
  const g = view.game
  const [draft, setDraft] = useState("")
  useDummyFill(me && !g.myTake ? "take" : null, idea => setDraft(dummyTake(idea)))
  if (me && g.myTake) {
    return (
      <Page label="Write a hot take" footer={<IdleFooter />}>
        <Title>Hot take in</Title>
        <WaitingAll />
      </Page>
    )
  }
  const footer = me ? <FooterButton onClick={() => act("submitTake", { text: draft })} disabled={!draft.trim()}>Submit hot take</FooterButton> : null
  return (
    <Page label="Write a hot take" footer={footer}>
      <Title note="It doesn't need to be what you really believe. Nobody will see who wrote it until the reveal.">Write an opinion you think will split the room.</Title>
      {me && <TextEntry value={draft} onChange={setDraft} placeholder="Cereal is a soup" maxLength={140} label="Your hot take" />}
    </Page>
  )
}

const WaitingAll = () => <Lead>Waiting for all players.</Lead>

export function Voting() {
  const { view, act, me } = useRoomCtx()
  const r = view.game.round
  const [pick, setPick] = useState(() => dummyPick(view, ["agree", "disagree"]))
  if (!me || r.mySide) {
    return (
      <Page footer={me ? <IdleFooter /> : null}>
        <Take text={r.text} />
        {me ? <><Note>You voted <Strong>{SIDE[r.mySide]}</Strong>.</Note><WaitingAll /></> : <Note>Everyone is voting.</Note>}
      </Page>
    )
  }
  const footer = <FooterButton onClick={() => act("side", { side: pick })} disabled={!pick}>{pick ? `Vote ${SIDE[pick]}` : "Agree or disagree?"}</FooterButton>
  return (
    <Page footer={footer}>
      <Take text={r.text} />
      <Title note="What do you really think? Nobody sees your vote until the reveal.">Agree or disagree?</Title>
      <PickList>
        {["agree", "disagree"].map(s => <PickRow key={s} testId={`side-${s}`} selected={pick === s} onClick={() => setPick(pick === s ? null : s)}>{SIDE[s]}</PickRow>)}
      </PickList>
    </Page>
  )
}

// First the private news (tap Got it), then the argument and the vote.
export function Arguing() {
  const { view, act, me, nameOf, theme } = useRoomCtx()
  const g = view.game
  const r = g.round
  const key = `jackgames:faker:${view.code}:${g.ri}`
  const [seen, setSeen] = useState(() => { try { return sessionStorage.getItem(key) === "1" } catch { return false } })
  useEffect(() => { if (seen) try { sessionStorage.setItem(key, "1") } catch {} }, [seen])
  const [pick, setPick] = useState(() => dummyPick(view, view.players.filter(p => !p.left && p.id !== view.me).map(p => p.id)))

  if (!me || !r.myStance) {
    return <Page footer={null}><Take text={r.text} /><Note>Everyone is arguing their side out loud, then voting on who the faker is.</Note></Page>
  }

  const stance = SIDE[r.myStance]
  if (!seen) {
    return (
      <Page footer={<FooterButton onClick={() => setSeen(true)}>Got it</FooterButton>}>
        <Take text={r.text} />
        <Box kind="secret">
          <div data-testid="assignment" style={{ fontSize: FONT_SIZE.heading + 2, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1.35 }}>
            {r.faker
              ? <>You are the faker. You will be arguing <b>{stance}</b>, against what you actually voted.</>
              : <>You will be arguing <b>{stance}</b>.</>}
          </div>
        </Box>
        <Note>Only you can see this. Everyone knows there's one faker, but not who.</Note>
      </Page>
    )
  }

  if (r.myAccuse) {
    return (
      <Page footer={<IdleFooter />}>
        <Take text={r.text} />
        <Mine stance={stance} />
        <Note>You voted for <Strong color={theme.nameInk}>{nameOf(r.myAccuse)}</Strong>.</Note>
        <WaitingAll />
      </Page>
    )
  }
  // The faker has nobody to vote for: they wait, and tap Okay.
  if (r.faker) {
    return (
      <Page footer={r.okay ? <IdleFooter /> : <FooterButton onClick={() => act("okay")}>Okay</FooterButton>}>
        <Take text={r.text} />
        <Mine stance={stance} faker />
        {r.okay
          ? <WaitingAll />
          : <><Note>Argue your side out loud, in the room.</Note><Title>Wait for the other players to vote.</Title></>}
      </Page>
    )
  }
  const others = view.players.filter(p => !p.left && p.id !== me.id)
  const footer = <FooterButton onClick={() => act("accuse", { target: pick })} disabled={!pick}>{pick ? `Vote for ${nameOf(pick)}` : "Who's the faker?"}</FooterButton>
  return (
    <Page footer={footer}>
      <Take text={r.text} />
      <Mine stance={stance} />
      <Note>Argue your side out loud, in the room. When you've heard enough, vote.</Note>
      <Title>Who's the faker?</Title>
      <PickList>
        {others.map(p => <PickRow key={p.id} selected={pick === p.id} onClick={() => setPick(pick === p.id ? null : p.id)}>{nameOf(p.id)}</PickRow>)}
      </PickList>
    </Page>
  )
}

function Mine({ stance, faker }) {
  return (
    <Box kind="secret" mb={12}>
      <Label>{faker ? "You're the faker. Argue" : "You're arguing"}</Label>
      <Big testId="stance">{stance}</Big>
    </Box>
  )
}

// The faker and the author turn over, then everyone's real votes, then the
// points. Next question at half the room; End game asks everyone.
export function Reveal() {
  const { view, act, me, nameOf, theme } = useRoomCtx()
  const g = view.game
  const r = g.round
  const ids = Object.keys(r.sides)
  const reveal = useReveal(2 + ids.length, { step: 450 })
  const ready = view.gate?.readyIds.includes(view.me)
  const last = g.ri + 1 >= g.total
  const mine = r.points?.[view.me] ?? 0
  let footer = null
  let footerH = FOOTER_H
  if (me) {
    footer = ready
      ? <IdleFooter />
      : (
        <FooterRows
          top={<FooterButton onClick={() => act("ready")} disabled={!reveal.done}>{last ? "See the final score" : "Next question"}</FooterButton>}
          bottom={last ? null : <FooterButton small variant="secondary" onClick={() => act("requestConfirm", { kind: "action", action: "endEarly" })}>End game</FooterButton>} />
      )
    if (!ready && !last) footerH = FOOTER_H * 2
  }
  const row = (lead, children) => (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: theme.panel }}>
      {lead}
      <span style={{ flex: 1, minWidth: 0, fontSize: FONT_SIZE.small }}>{children}</span>
    </div>
  )
  return (
    <Page footer={footer} footerH={footerH} hold={reveal.done ? 0 : mine}>
      <Take text={r.text} />
      <RevealCard reveal={reveal} i={0} back={theme.dark} style={{ marginBottom: 8 }}>
        <div data-testid="faker" style={{ background: theme.btn, color: theme.btnText, padding: 16 }}>
          <div style={{ fontSize: FONT_SIZE.title, fontWeight: FONT_WEIGHT.black, lineHeight: 1.15, overflowWrap: "anywhere" }}>{nameOf(r.faker)} was the faker</div>
        </div>
      </RevealCard>
      <RevealCard reveal={reveal} i={1} style={{ marginBottom: 20 }}>
        {row(null, <><Dim>Written by </Dim><Strong>{nameOf(r.author)}</Strong></>)}
      </RevealCard>
      <Section>Everyone's real answer</Section>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 20 }}>
        {ids.map((id, i) => {
          const isFaker = id === r.faker
          const ok = r.accuse[id] === r.faker
          const mark = isFaker ? <span style={{ width: 16 }} /> : <span style={{ fontWeight: FONT_WEIGHT.black, color: ok ? RIGHT : WRONG, width: 16 }}>{ok ? "✓" : "✗"}</span>
          return (
            <RevealCard key={id} reveal={reveal} i={2 + i}>
              {row(mark, <>
                <Strong>{nameOf(id)}</Strong><Dim> voted </Dim><Strong>{SIDE[r.sides[id]]}</Strong>
                {isFaker ? <Dim> · faking</Dim> : r.accuse[id] && <><Dim> · picked </Dim><Strong>{nameOf(r.accuse[id])}</Strong></>}
              </>)}
            </RevealCard>
          )
        })}
      </div>
      <AfterReveal reveal={reveal}>
        <Section>Points</Section>
        <Note>
          {Object.keys(r.points).length
            ? Object.entries(r.points).map(([id, n], k) => <span key={id}>{k > 0 && <Dim> · </Dim>}<Strong>{nameOf(id)}</Strong><Dim> +{n}</Dim></span>)
            : <Dim>No points this round.</Dim>}
        </Note>
        <Note><Dim>A point for each player who spotted the faker, and one for the faker for each player they fooled.</Dim></Note>
      </AfterReveal>
    </Page>
  )
}

export const endProposal = () => ({
  title: "End the game?",
  body: "Everyone goes to the final scores, with the rounds played so far.",
  confirmLabel: "End game",
})
