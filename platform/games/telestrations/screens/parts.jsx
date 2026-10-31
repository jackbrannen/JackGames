// Pieces shared by the Telestrations screens.
import { useEffect, useRef } from "react"
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { imageUrl, loadImage, saveImage, fileName } from "../../../app/lib/images.js"
import { Label } from "../../../app/components/kit.jsx"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"

export function Picture({ id, mb = 20 }) {
  const { view } = useRoomCtx()
  return (
    <div style={{ background: "#FFFFFF", marginBottom: mb, aspectRatio: "1" }}>
      <img data-testid="drawing" src={imageUrl(view.code, id)} alt="The drawing" style={{ width: "100%", height: "100%", display: "block", objectFit: "contain" }} />
    </div>
  )
}

// A sentence, as a speech bubble.
export function Bubble({ children, testId }) {
  return (
    <div data-testid={testId} style={{ background: "#FFFFFF", color: "#1A1A1A", padding: "14px 18px", fontSize: FONT_SIZE.heading, fontWeight: FONT_WEIGHT.bold, lineHeight: 1.4, marginBottom: 20, overflowWrap: "anywhere" }}>
      {children}
    </div>
  )
}

// One revealed step: "Bo wrote:" or "Bo drew:", then the step.
export function Step({ step }) {
  const { nameOf } = useRoomCtx()
  return (
    <div data-testid="step" style={{ flexShrink: 0 }}>
      <Label mb={8}>{nameOf(step.author)} {step.type === "drawing" ? "drew" : "wrote"}:</Label>
      {step.type === "drawing" ? <Picture id={step.image} /> : <Bubble>{step.text}</Bubble>}
    </div>
  )
}

// Dummy Game: prefill a text box with a random idea once (never submitted).
export function useDummyFill(setDraft, when = true) {
  const { view, act } = useRoomCtx()
  const done = useRef(false)
  useEffect(() => {
    if (!view.isDummy || !view.me || !when || done.current) return
    done.current = true
    act("idea").then(({ idea }) => setDraft(idea)).catch(() => {})
  }, [view.isDummy, view.me, when])
}

function wrap(ctx, text, maxWidth, maxLines) {
  const lines = []
  let line = ""
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word } else line = test
  }
  if (line) lines.push(line)
  return lines.slice(0, maxLines)
}

// The whole chain as one tall picture: a title, then each step under a
// "Bo wrote:" / "Bo drew:" header.
export async function saveChain(code, chain, nameOf, theme) {
  const W = 640
  const TITLE_H = 72
  const HEAD_H = 48
  const IMG_H = W
  const PAD = 24
  const LINE_H = 30
  const font = (weight, size) => `${weight} ${size}px -apple-system, Arial, sans-serif`
  const measure = document.createElement("canvas").getContext("2d")
  measure.font = font(700, 20)
  const blocks = await Promise.all(chain.steps.map(async s => (s.type === "drawing"
    ? { s, img: await loadImage(imageUrl(code, s.image)), h: IMG_H }
    : { s, lines: wrap(measure, s.text, W - PAD * 2, 8), h: 0 })))
  for (const b of blocks) if (b.lines) b.h = PAD * 2 + b.lines.length * LINE_H
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = TITLE_H + blocks.reduce((n, b) => n + HEAD_H + b.h, 0)
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, W, canvas.height)
  ctx.fillStyle = theme.dark
  ctx.fillRect(0, 0, W, TITLE_H)
  ctx.fillStyle = "#FFFFFF"
  ctx.font = font(900, 22)
  ctx.textBaseline = "middle"
  ctx.fillText(`${nameOf(chain.owner)}'s telestration`, PAD, TITLE_H / 2)
  let y = TITLE_H
  for (const b of blocks) {
    ctx.fillStyle = theme.mid
    ctx.fillRect(0, y, W, HEAD_H)
    ctx.fillStyle = "#FFFFFF"
    ctx.font = font(700, 16)
    ctx.textBaseline = "middle"
    ctx.fillText(`${nameOf(b.s.author)} ${b.s.type === "drawing" ? "drew" : "wrote"}:`, 20, y + HEAD_H / 2)
    y += HEAD_H
    ctx.fillStyle = "#FFFFFF"
    ctx.fillRect(0, y, W, b.h)
    if (b.img) ctx.drawImage(b.img, 0, y, W, IMG_H)
    else {
      ctx.fillStyle = "#1A1A1A"
      ctx.font = font(700, 20)
      ctx.textBaseline = "top"
      b.lines.forEach((l, i) => ctx.fillText(l, PAD, y + PAD + i * LINE_H))
    }
    y += b.h
  }
  await saveImage(canvas, fileName(nameOf(chain.owner), "telestration"))
}
