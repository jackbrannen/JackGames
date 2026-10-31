// Avalon's phase screens, in game order: the role reveal, the leader's
// proposal, the vote (in person; the leader enters it), the quest, the
// cards flipping over, and the Assassin's last chance.
import { useEffect, useState } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import Screen from "../../../app/components/Screen.jsx"
import FooterButton from "../../../app/components/FooterButton.jsx"
import { FooterText } from "../../../app/components/Footer.jsx"
import { Title, Lead, Note, Box, WaitingNote, PickList, PickRow, Name } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT, OPACITY } from "../../../app/components/styles.js"
import { GOOD, EVIL, doubleFail } from "../game.js"
import { Page, RoleCard, Players, Rejects, questSrc, ANIM } from "./parts.jsx"

const seenKey = code => `jackgames:avalon:seen:${code}`

// Reveal my role, then Hide sends the card into the menu. Ready once seen.
export function Reveal() {
  const { view, act, theme } = useRoomCtx()
  const [state, setState] = useState(() => { try { return localStorage.getItem(seenKey(view.code)) ?? "hidden" } catch { return "hidden" } })
  const remember = s => { setState(s); try { localStorage.setItem(seenKey(view.code), s) } catch {} }
  const ready = view.gate?.readyIds.includes(view.me)

  let footer = null
  if (view.me) {
    if (state === "hidden") footer = <FooterButton onClick={() => remember("shown")}>Reveal my role</FooterButton>
    else if (state === "shown") footer = <FooterButton onClick={() => { setState("flying"); setTimeout(() => remember("put away"), 500) }}>Hide my card</FooterButton>
    else if (!ready) footer = <FooterButton onClick={() => act("ready")}>I'm ready to play</FooterButton>
    else footer = <FooterText>Waiting for the others.</FooterText>
  }

  return (
    <Screen status={{ label: "Role reveal" }} footer={footer}>
      <style>{ANIM + "@keyframes avFly { from { transform: translate(0, 0) scale(1); opacity: 1; } to { transform: translate(calc(28px - 50vw), 80vh) scale(0.06); opacity: 0; } }"}</style>
      {!view.me && <Lead>Everyone is looking at their secret role.</Lead>}
      {view.me && state === "hidden" && (
        <>
          <Title note="Make sure nobody can see your screen.">Your secret role</Title>
          <div style={{ background: theme.cardBack, aspectRatio: "866 / 1082", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
            <span style={{ fontSize: FONT_SIZE.huge, fontWeight: FONT_WEIGHT.black, opacity: OPACITY.muted }}>?</span>
          </div>
        </>
      )}
      {view.me && (state === "shown" || state === "flying") && (
        <div style={{ animation: state === "flying" ? "avFly 0.5s ease-in forwards" : "avFlipIn 0.35s ease both", marginBottom: 20 }}>
          <RoleCard />
          <div style={{ marginTop: 14 }}><Note mb={0}>Open the menu to see your card again.</Note></div>
        </div>
      )}
      {view.me && state === "put away" && (ready ? <WaitingNote /> : <Lead>Tap I'm ready to play when you've read your card. Your card is in the menu.</Lead>)}
    </Screen>
  )
}

export function Propose() {
  const { view, act, nameOf } = useRoomCtx()
  const g = view.game
  const size = g.sizes[g.quest - 1]
  const amLeader = view.me === g.leader
  const [picked, setPicked] = useState([])
  const toggle = id => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : p.length < size ? [...p, id] : p))
  const footer = amLeader
    ? <FooterButton onClick={() => act("propose", { ids: picked })} disabled={picked.length !== size}>Propose team ({picked.length}/{size})</FooterButton>
    : <FooterText>{nameOf(g.leader)} is picking the team</FooterText>
  return (
    <Page footer={footer}>
      <Title note={doubleFail(g.seats.length, g.quest) ? "This quest only fails with two Fail cards." : null}>Quest {g.quest} · {size} players</Title>
      <Rejects />
      <Lead>{amLeader ? `You're the proposer. Pick ${size} players for the quest.` : <><Name>{nameOf(g.leader)}</Name> is proposing a team for the quest.</>}</Lead>
      <Players ids={g.seats} picked={amLeader ? picked : null} onTap={amLeader ? toggle : null} max={size} />
    </Page>
  )
}

export function Vote() {
  const { view, act, nameOf } = useRoomCtx()
  const g = view.game
  const amLeader = view.me === g.leader
  const footer = amLeader
    ? (
      <div style={{ display: "flex", gap: 4, width: "100%" }}>
        <FooterButton bg={GOOD} textColor="#FFFFFF" onClick={() => act("recordVote", { approved: true })}>Approved</FooterButton>
        <FooterButton bg={EVIL} textColor="#FFFFFF" onClick={() => act("recordVote", { approved: false })}>Rejected or tie</FooterButton>
      </div>
    )
    : <FooterText>Waiting for {nameOf(g.leader)} to enter the vote</FooterText>
  return (
    <Page footer={footer}>
      <Title note={<>Vote out loud. {amLeader ? "You enter" : <><Name>{nameOf(g.leader)}</Name> enters</>} the result.</>}>Proposed team</Title>
      <Rejects />
      <Players ids={g.team} />
      {g.rejects === 4 && <Note>If this team is rejected too, evil wins.</Note>}
    </Page>
  )
}

export function Mission() {
  const { view, act, nameOf } = useRoomCtx()
  const g = view.game
  const onQuest = !!view.me && g.team.includes(view.me)
  const evil = g.myCard && (g.myCard.role === "assassin" || g.myCard.role === "minion")
  let footer = null
  if (onQuest && !g.myPlayed) {
    footer = evil
      ? (
        <div style={{ display: "flex", gap: 4, width: "100%" }}>
          <FooterButton bg={GOOD} textColor="#FFFFFF" onClick={() => act("playCard", { card: "success" })}>Success</FooterButton>
          <FooterButton bg={EVIL} textColor="#FFFFFF" onClick={() => act("playCard", { card: "fail" })}>Fail</FooterButton>
        </div>
      )
      : <FooterButton bg={GOOD} textColor="#FFFFFF" onClick={() => act("playCard", { card: "success" })}>Success</FooterButton>
  }
  return (
    <Page footer={footer}>
      <Title note={`${g.played.length} of ${g.team.length} cards played`}>Team approved</Title>
      {onQuest && !g.myPlayed && (evil
        ? <Lead>Play your card in secret: Success or Fail.</Lead>
        : <Box kind="prompt"><Lead mb={6}>As a loyal servant of King Arthur, you can only play Success.</Lead><Note mb={0}>Thank you for your service.</Note></Box>)}
      {onQuest && g.myPlayed && <WaitingNote />}
      {!onQuest && <Lead>{`You're not on this quest. ${g.team.map(nameOf).join(", ")} are playing their cards.`}</Lead>}
    </Page>
  )
}

const FLIP_S = 0.52
const STAGGER_S = 0.15
const START_S = 1.5

// The cards flip one by one in the same order on every phone, then the
// result and the score. The quest's bubble fills once the last card is over.
export function Result() {
  const { view, act } = useRoomCtx()
  const g = view.game
  const last = g.results[g.results.length - 1]
  const n = g.reveal.length
  const doneS = START_S + (n - 1) * STAGGER_S + FLIP_S
  const [done, setDone] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setDone(true), doneS * 1000)
    return () => clearTimeout(t)
  }, [doneS])
  const good = g.results.filter(r => r === "success").length
  const bad = g.results.filter(r => r === "fail").length
  const decided = good >= 3 || bad >= 3
  const ready = view.gate?.readyIds.includes(view.me)
  const footer = !view.me ? null
    : ready ? <FooterText>Waiting for the others.</FooterText>
      : <FooterButton onClick={() => act("ready")} disabled={!done}>{decided ? "Continue" : "Next quest"}</FooterButton>
  const color = last === "success" ? GOOD : EVIL
  return (
    <Page footer={footer} hideResult={!done}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(n, 3)}, minmax(0, 1fr))`, gap: 10, marginBottom: 24 }}>
        {g.reveal.map((c, i) => (
          <div key={i} data-testid="quest-card" data-type={c.type} style={{ position: "relative", aspectRatio: "2 / 3", transformStyle: "preserve-3d", animation: `avFlip ${FLIP_S}s ease ${START_S + i * STAGGER_S}s both` }}>
            <img src={questSrc(c)} alt={c.type === "success" ? "Success" : "Fail"} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", border: `3px solid ${c.type === "success" ? GOOD : EVIL}`, backfaceVisibility: "hidden" }} />
            <CardBack />
          </div>
        ))}
      </div>
      <div style={{ textAlign: "center", animation: `avRise 0.3s ease ${doneS}s both` }}>
        <div data-testid="quest-result" style={{ fontSize: FONT_SIZE.headline, fontWeight: FONT_WEIGHT.black, color, lineHeight: 1.1, marginBottom: 16 }}>{last === "success" ? "Quest succeeded" : "Quest failed"}</div>
        <div style={{ fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.black, lineHeight: 1.5 }}>
          <div style={{ color: GOOD }}>Loyal servants: {good}</div>
          <div style={{ color: EVIL }}>Evil minions: {bad}</div>
        </div>
        <Note mb={0}>First to three wins.</Note>
      </div>
    </Page>
  )
}

function CardBack() {
  const { theme } = useRoomCtx()
  return (
    <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: "rotateY(180deg)", background: theme.cardBack, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <span style={{ fontSize: FONT_SIZE.big, fontWeight: FONT_WEIGHT.black, opacity: OPACITY.muted }}>?</span>
    </div>
  )
}

export function Servants() {
  const { view, act } = useRoomCtx()
  const amAssassin = view.game.myCard?.role === "assassin"
  return (
    <Page track={false} footer={amAssassin ? <FooterButton bg={EVIL} textColor="#FFFFFF" onClick={() => act("proceed")}>Choose a target</FooterButton> : <FooterText>Waiting for the Assassin</FooterText>}>
      <Title>The loyal servants have completed 3 quests!</Title>
      <Box kind="reveal" color={EVIL}>
        <Lead mb={0}>But it isn't over yet. The Assassin now gets one chance to name Merlin. If they're right, evil wins instead.</Lead>
      </Box>
    </Page>
  )
}

export function Assassination() {
  const { view, act, nameOf } = useRoomCtx()
  const g = view.game
  const amAssassin = g.myCard?.role === "assassin"
  const [target, setTarget] = useState(null)
  if (!amAssassin) {
    return (
      <Page track={false}>
        <Title>The Assassin is choosing a target</Title>
        <Lead>If the Assassin names Merlin, evil wins the game.</Lead>
      </Page>
    )
  }
  const evil = new Set([view.me, ...g.known.map(c => c.id)])
  const options = g.seats.filter(id => !evil.has(id))
  return (
    <Page track={false} footer={<FooterButton bg={EVIL} textColor="#FFFFFF" disabled={!target} onClick={() => act("assassinate", { target })}>Assassinate</FooterButton>}>
      <Title note="Name Merlin and your side wins.">Who is Merlin?</Title>
      <PickList>
        {options.map(id => <PickRow key={id} harmful selected={target === id} onClick={() => setTarget(t => (t === id ? null : id))}>{nameOf(id)}</PickRow>)}
      </PickList>
    </Page>
  )
}
