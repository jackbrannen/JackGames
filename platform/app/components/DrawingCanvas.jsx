// The drawing canvas (SPEC 9.5.5): one copy for Drawful, Exquisite Corpse
// and Telestrations. Draw, Erase and Fill, undo/redo/clear, 7 brush sizes,
// a 30-color palette and pinch-zoom (two fingers; a stroke in progress is
// dropped when the second finger lands).
//
// Two layers: the base (white, plus Exquisite Corpse's strip from the last
// player, `peek`, with a grey line along its lower edge that isn't part of
// the drawing) and your own marks. Erase only removes your own marks, so
// the strip can be drawn over but never erased. Every mark is kept as an
// operation in canvas-relative units, so undo replays them and a resize
// redraws them at the new size.
//
// `fold` adds Exquisite Corpse's draggable fold line. `onReady(api)` hands
// the parent `api.exportImage()` -> { image, strip, fold } (JPEG data URLs;
// `strip` is the part below the fold). `onDirty(bool)` says whether
// anything is drawn.
import { useEffect, useRef, useState } from "react"
import { useRoomCtx } from "../room/RoomContext.js"
import { FONT_SIZE, FONT_WEIGHT } from "./styles.js"

export const PALETTE = [
  "#000000", "#2D2D2D", "#666666", "#AAAAAA", "#DDDDDD", "#FFFFFF",
  "#6B0000", "#5C3000", "#1A4D00", "#003D3D", "#002B6B", "#3D006B",
  "#E53935", "#FB8C00", "#FDD835", "#7CB342", "#00897B", "#039BE5", "#1E88E5", "#8E24AA",
  "#FDDBB4", "#D4956A", "#8D5524", "#A1887F",
  "#FFB3C6", "#FFD4A8", "#FFF5BA", "#C8F5D3", "#BAE1FF", "#E8BAFF",
]
const SIZES = [2, 4, 8, 14, 22, 34, 52]   // brush widths on a 342px-wide canvas
const REF_W = 342
export const OUT_W = 600                  // exported drawings are 600px wide
const MAX_ZOOM = 6
const FOLD_MIN = 0.5
const FOLD_MAX = 0.9
export const FOLD_DEFAULT = 0.8

const iconStroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }
const ICONS = {
  pen: <svg width="20" height="20" viewBox="0 0 24 24" {...iconStroke}><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>,
  // A rubber eraser on its side, the rubber end solid, over the line it rubs out.
  erase: (
    <svg width="22" height="22" viewBox="0 0 24 24" {...iconStroke}>
      <g transform="rotate(-35 12 11)">
        <rect x="3.5" y="7.5" width="17" height="8" rx="1.5" />
        <path d="M3.5 9a1.5 1.5 0 0 1 1.5-1.5h5v8H5A1.5 1.5 0 0 1 3.5 14z" fill="currentColor" />
      </g>
      <path d="M3 21h18" />
    </svg>
  ),
  // A paint can tipped over, pouring a drop.
  fill: (
    <svg width="22" height="22" viewBox="0 0 24 24" {...iconStroke}>
      <g transform="rotate(-40 10 12)">
        <path d="M4.5 8.5h11l-1.4 10a1.5 1.5 0 0 1-1.5 1.3H7.4a1.5 1.5 0 0 1-1.5-1.3z" />
        <path d="M6.5 8.5c0-4.2 7-4.2 7 0" />
        <path d="M4.5 8.5c3.5 2.2 7.5 2.2 11 0z" fill="currentColor" />
      </g>
      <path d="M19.5 13.5s-2.2 2.6-2.2 4a2.2 2.2 0 0 0 4.4 0c0-1.4-2.2-4-2.2-4z" fill="currentColor" stroke="none" />
    </svg>
  ),
  undo: <svg width="20" height="20" viewBox="0 0 24 24" {...iconStroke}><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /></svg>,
  redo: <svg width="20" height="20" viewBox="0 0 24 24" {...iconStroke}><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" /></svg>,
  clear: <svg width="19" height="19" viewBox="0 0 24 24" {...iconStroke}><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>,
  zoomOut: <svg width="22" height="22" viewBox="0 0 24 24" {...iconStroke}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /><line x1="8" y1="11" x2="14" y2="11" /></svg>,
}

const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

// The region around (x, y) whose color is close to the tapped pixel's, plus
// a one-pixel ring of anti-aliased edge pixels, so fills don't leave a halo.
function fillMask(img, x, y) {
  const { data: d, width: w, height: h } = img
  if (x < 0 || y < 0 || x >= w || y >= h) return null
  const si = (y * w + x) * 4
  const [tr, tg, tb] = [d[si], d[si + 1], d[si + 2]]
  const mask = new Uint8Array(w * h)
  const near = (i, tol) => Math.abs(d[i] - tr) <= tol && Math.abs(d[i + 1] - tg) <= tol && Math.abs(d[i + 2] - tb) <= tol
  const stack = [y * w + x]
  while (stack.length) {
    const p = stack.pop()
    if (mask[p] || !near(p * 4, 80)) continue
    mask[p] = 1
    const px = p % w
    if (px > 0) stack.push(p - 1)
    if (px < w - 1) stack.push(p + 1)
    if (p >= w) stack.push(p - w)
    if (p < w * (h - 1)) stack.push(p + w)
  }
  const edge = []
  for (let p = 0; p < w * h; p++) {
    if (!mask[p]) continue
    const px = p % w
    for (const q of [p - 1, p + 1, p - w, p + w, p - w - 1, p - w + 1, p + w - 1, p + w + 1]) {
      if (q < 0 || q >= w * h || mask[q] || Math.abs((q % w) - px) > 1) continue
      if (near(q * 4, 150)) edge.push(q)
    }
  }
  for (const q of edge) mask[q] = 1
  return mask
}

export default function DrawingCanvas({ peek = null, fold = false, onReady, onDirty }) {
  const { theme } = useRoomCtx()
  const boxRef = useRef(null)
  const layerRef = useRef(null)
  const baseRef = useRef(null)
  const inkRef = useRef(null)
  const st = useRef({
    ops: [], redo: [], cssW: 0, peekH: 0, dpr: 1, peekImg: null,
    stroke: null, fill: null, pointers: new Map(), pinch: null, pinched: false,
    zoom: { z: 1, tx: 0, ty: 0 }, fold: FOLD_DEFAULT, foldDrag: null,
  }).current
  const [tool, setTool] = useState("pen")
  const [color, setColor] = useState("#000000")
  const [size, setSize] = useState(8)
  const [zoomed, setZoomed] = useState(false)
  const [foldPct, setFoldPct] = useState(FOLD_DEFAULT)
  const [hint, setHint] = useState(fold)
  const [dims, setDims] = useState({ w: 0, h: 0, peekH: 0 })
  const [history, setHistory] = useState({ undo: false, redo: false })
  const pick = useRef({ tool, color, size })
  pick.current = { tool, color, size }

  const px = v => v * st.cssW * st.dpr

  function drawBase() {
    const c = baseRef.current
    const ctx = c.getContext("2d")
    ctx.fillStyle = "#FFFFFF"
    ctx.fillRect(0, 0, c.width, c.height)
    if (st.peekImg && st.peekH) ctx.drawImage(st.peekImg, 0, 0, c.width, Math.round(st.peekH * st.dpr))
  }

  // One piece of a stroke: the segment ending at point k (or the stroke's
  // last stretch when `last`), so live drawing and replay draw the same.
  function strokeSegment(ctx, op, k, last = false) {
    const p = op.points
    ctx.save()
    ctx.globalCompositeOperation = op.erase ? "destination-out" : "source-over"
    ctx.strokeStyle = op.color
    ctx.fillStyle = op.color
    ctx.lineWidth = px(op.size)
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.beginPath()
    if (p.length === 1) {
      ctx.arc(px(p[0][0]), px(p[0][1]), px(op.size) / 2, 0, Math.PI * 2)
      ctx.fill()
    } else if (last) {
      const a = p.length > 2 ? mid(p[p.length - 2], p[p.length - 1]) : mid(p[0], p[1])
      ctx.moveTo(px(a[0]), px(a[1]))
      ctx.lineTo(px(p[p.length - 1][0]), px(p[p.length - 1][1]))
      ctx.stroke()
    } else if (k === 1) {
      const m = mid(p[0], p[1])
      ctx.moveTo(px(p[0][0]), px(p[0][1]))
      ctx.lineTo(px(m[0]), px(m[1]))
      ctx.stroke()
    } else {
      const a = mid(p[k - 2], p[k - 1])
      const b = mid(p[k - 1], p[k])
      ctx.moveTo(px(a[0]), px(a[1]))
      ctx.quadraticCurveTo(px(p[k - 1][0]), px(p[k - 1][1]), px(b[0]), px(b[1]))
      ctx.stroke()
    }
    ctx.restore()
  }

  function applyFill(op) {
    const ink = inkRef.current
    const w = ink.width
    const h = ink.height
    const both = document.createElement("canvas")
    both.width = w
    both.height = h
    const bctx = both.getContext("2d")
    bctx.drawImage(baseRef.current, 0, 0)
    bctx.drawImage(ink, 0, 0)
    const mask = fillMask(bctx.getImageData(0, 0, w, h), Math.round(px(op.x)), Math.round(px(op.y)))
    if (!mask) return
    const ictx = ink.getContext("2d")
    const out = ictx.getImageData(0, 0, w, h)
    const [r, g, b] = hexToRgb(op.color)
    for (let p = 0; p < mask.length; p++) {
      if (!mask[p]) continue
      out.data[p * 4] = r
      out.data[p * 4 + 1] = g
      out.data[p * 4 + 2] = b
      out.data[p * 4 + 3] = 255
    }
    ictx.putImageData(out, 0, 0)
  }

  function applyOp(op) {
    const ctx = inkRef.current.getContext("2d")
    if (op.type === "clear") ctx.clearRect(0, 0, inkRef.current.width, inkRef.current.height)
    else if (op.type === "fill") applyFill(op)
    else if (op.points.length === 1) strokeSegment(ctx, op, 0, true)
    else {
      for (let k = 1; k < op.points.length; k++) strokeSegment(ctx, op, k)
      strokeSegment(ctx, op, op.points.length - 1, true)
    }
  }

  function replay() {
    const ink = inkRef.current
    ink.getContext("2d").clearRect(0, 0, ink.width, ink.height)
    for (const op of st.ops) applyOp(op)
  }

  function changed() {
    const lastClear = st.ops.map(o => o.type).lastIndexOf("clear")
    setHistory({ undo: st.ops.length > 0, redo: st.redo.length > 0 })
    onDirty?.(st.ops.length > lastClear + 1)
  }

  function commit(op) {
    st.ops.push(op)
    st.redo = []
    changed()
  }

  function layout() {
    const box = boxRef.current
    if (!box || !baseRef.current) return
    const cssW = box.clientWidth
    if (!cssW || cssW === st.cssW) return
    st.cssW = cssW
    st.dpr = Math.min(2, window.devicePixelRatio || 1)
    st.peekH = peek ? Math.round(peek.ratio * cssW) : 0
    const h = st.peekH + cssW
    for (const c of [baseRef.current, inkRef.current]) {
      c.width = Math.round(cssW * st.dpr)
      c.height = Math.round(h * st.dpr)
    }
    setZoom({ z: 1, tx: 0, ty: 0 })
    setDims({ w: cssW, h, peekH: st.peekH })
    drawBase()
    replay()
  }

  function setZoom(z) {
    st.zoom = z
    if (layerRef.current) layerRef.current.style.transform = `translate(${z.tx}px, ${z.ty}px) scale(${z.z})`
    setZoomed(z.z > 1.05)
  }

  useEffect(() => {
    let cancelled = false
    if (peek?.src) {
      const img = new Image()
      img.onload = () => {
        if (cancelled) return
        st.peekImg = img
        st.cssW = 0
        layout()
      }
      img.src = peek.src
    }
    layout()
    const ro = new ResizeObserver(() => layout())
    ro.observe(boxRef.current)
    return () => { cancelled = true; ro.disconnect() }
  }, [])

  useEffect(() => {
    onReady?.({ exportImage })
  }, [])

  function exportImage() {
    const scale = OUT_W / st.cssW
    const out = document.createElement("canvas")
    out.width = OUT_W
    out.height = Math.round((st.peekH + st.cssW) * scale)
    const ctx = out.getContext("2d")
    ctx.drawImage(baseRef.current, 0, 0, out.width, out.height)
    ctx.drawImage(inkRef.current, 0, 0, out.width, out.height)
    const result = { image: out.toDataURL("image/jpeg", 0.8), strip: null, fold: fold ? st.fold : null }
    if (fold) {
      const sy = Math.round((st.peekH + st.fold * st.cssW) * scale)
      const sh = out.height - sy
      const strip = document.createElement("canvas")
      strip.width = OUT_W
      strip.height = sh
      strip.getContext("2d").drawImage(out, 0, sy, OUT_W, sh, 0, 0, OUT_W, sh)
      result.strip = strip.toDataURL("image/jpeg", 0.8)
    }
    return result
  }

  // A point in canvas units (1 = the canvas width), from a screen position.
  function toCanvas(e) {
    const r = inkRef.current.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, ((e.clientY - r.top) / r.height) * ((st.peekH + st.cssW) / st.cssW)]
  }

  function startPinch() {
    const [a, b] = [...st.pointers.values()]
    const r = boxRef.current.getBoundingClientRect()
    st.pinch = {
      d0: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      m0: [(a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top],
      z0: { ...st.zoom },
    }
  }

  function movePinch() {
    const [a, b] = [...st.pointers.values()]
    const r = boxRef.current.getBoundingClientRect()
    const { d0, m0, z0 } = st.pinch
    const z = Math.min(MAX_ZOOM, Math.max(1, z0.z * (Math.hypot(a.x - b.x, a.y - b.y) / d0)))
    const m = [(a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top]
    const p = [(m0[0] - z0.tx) / z0.z, (m0[1] - z0.ty) / z0.z]
    const w = st.cssW
    const h = st.peekH + st.cssW
    setZoom({
      z,
      tx: Math.min(0, Math.max(w - w * z, m[0] - p[0] * z)),
      ty: Math.min(0, Math.max(h - h * z, m[1] - p[1] * z)),
    })
  }

  function onPointerDown(e) {
    e.preventDefault()
    boxRef.current.setPointerCapture?.(e.pointerId)
    st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    setHint(false)
    if (st.pointers.size === 2) {
      // A second finger: this is a pinch, not a mark.
      if (st.stroke) { st.stroke = null; replay() }
      st.fill = null
      st.pinched = true
      startPinch()
      return
    }
    if (st.pointers.size > 2 || st.pinched) return
    const p = toCanvas(e)
    const { tool: t, color: c, size: s } = pick.current
    if (t === "fill") {
      st.fill = { type: "fill", color: c, x: p[0], y: p[1], pointer: e.pointerId }
      return
    }
    st.stroke = { type: "stroke", color: c, size: s / REF_W, erase: t === "erase", points: [p], pointer: e.pointerId }
  }

  function onPointerMove(e) {
    if (!st.pointers.has(e.pointerId)) return
    st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (st.pinch && st.pointers.size >= 2) { movePinch(); return }
    const s = st.stroke
    if (!s || s.pointer !== e.pointerId) return
    const p = toCanvas(e)
    const prev = s.points[s.points.length - 1]
    if (Math.hypot(p[0] - prev[0], p[1] - prev[1]) * st.cssW < 1.5) return
    s.points.push(p)
    strokeSegment(inkRef.current.getContext("2d"), s, s.points.length - 1)
  }

  function onPointerUp(e) {
    if (!st.pointers.has(e.pointerId)) return
    st.pointers.delete(e.pointerId)
    if (st.pointers.size < 2) st.pinch = null
    if (st.pointers.size === 0) st.pinched = false
    const s = st.stroke
    if (s && s.pointer === e.pointerId) {
      st.stroke = null
      strokeSegment(inkRef.current.getContext("2d"), s, s.points.length - 1, true)
      const { pointer, ...op } = s
      commit(op)
    }
    const f = st.fill
    if (f && f.pointer === e.pointerId) {
      st.fill = null
      const { pointer, ...op } = f
      applyFill(op)
      commit(op)
    }
  }

  function undo() {
    if (!st.ops.length) return
    st.redo.push(st.ops.pop())
    replay()
    changed()
  }

  function redo() {
    if (!st.redo.length) return
    const op = st.redo.pop()
    st.ops.push(op)
    applyOp(op)
    changed()
  }

  function clear() {
    const lastClear = st.ops.map(o => o.type).lastIndexOf("clear")
    if (st.ops.length <= lastClear + 1) return
    const op = { type: "clear" }
    applyOp(op)
    commit(op)
  }

  function onFoldDown(e) {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    st.foldDrag = e.pointerId
    setHint(false)
  }

  function onFoldMove(e) {
    if (st.foldDrag !== e.pointerId) return
    e.stopPropagation()
    const r = inkRef.current.getBoundingClientRect()
    const y = ((e.clientY - r.top) / r.height) * (st.peekH + st.cssW)
    const pct = Math.max(FOLD_MIN, Math.min(FOLD_MAX, (y - st.peekH) / st.cssW))
    st.fold = pct
    setFoldPct(pct)
  }

  function onFoldUp(e) {
    if (st.foldDrag === e.pointerId) st.foldDrag = null
    e.stopPropagation()
  }

  // The three drawing tools carry a word under the icon; undo, redo and
  // clear are icons everyone knows.
  const toolButton = (key, label, onClick, active = false, disabled = false, named = false) => (
    <button key={key} onClick={onClick} disabled={disabled} aria-label={label} aria-pressed={active}
      style={{ width: named ? 48 : 44, height: named ? 56 : 44, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, background: active ? theme.accent : theme.wl, color: active ? theme.onAccent : theme.onWl }}>
      {ICONS[key]}
      {named && <span style={{ fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, lineHeight: 1 }}>{label}</span>}
    </button>
  )
  const foldTop = dims.h ? ((dims.peekH + foldPct * dims.w) / dims.h) * 100 : foldPct * 100

  return (
    <div>
      <div ref={boxRef} data-testid="canvas"
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        style={{ position: "relative", width: "100%", height: dims.h || undefined, aspectRatio: dims.h ? undefined : "1", overflow: "hidden", background: "#FFFFFF", touchAction: "none", cursor: tool === "fill" ? "crosshair" : "default" }}>
        <div ref={layerRef} style={{ position: "absolute", left: 0, top: 0, width: dims.w || "100%", height: dims.h || "100%", transformOrigin: "0 0" }}>
          <canvas ref={baseRef} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", display: "block" }} />
          <canvas ref={inkRef} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", display: "block" }} />
          {fold && (
            <div style={{ position: "absolute", left: 0, right: 0, top: `${foldTop}%`, pointerEvents: "none" }}>
              <div style={{ borderTop: `2px dashed ${theme.dark}` }} />
              <div data-testid="fold-handle" onPointerDown={onFoldDown} onPointerMove={onFoldMove} onPointerUp={onFoldUp} onPointerCancel={onFoldUp}
                style={{ position: "absolute", right: 0, top: -16, background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.heavy, padding: "6px 12px", cursor: "ns-resize", userSelect: "none", touchAction: "none", pointerEvents: "auto", display: "flex", alignItems: "center", gap: 6 }}>
                <span aria-hidden="true">☰</span> Fold
              </div>
            </div>
          )}
        </div>
        {fold && hint && (
          <div style={{ position: "absolute", left: 12, right: 72, top: `calc(${foldTop}% - 64px)`, background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.semibold, padding: "8px 12px", pointerEvents: "none", lineHeight: 1.4 }}>
            Drag the fold line. The next player only sees what's below it.
          </div>
        )}
        {zoomed && (
          <button onClick={() => setZoom({ z: 1, tx: 0, ty: 0 })} onPointerDown={e => e.stopPropagation()} aria-label="Zoom out"
            style={{ position: "absolute", bottom: 10, right: 10, width: 44, height: 44, background: theme.dark, color: theme.onDark, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {ICONS.zoomOut}
          </button>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 10 }}>
        {toolButton("pen", "Draw", () => setTool("pen"), tool === "pen", false, true)}
        {toolButton("erase", "Erase", () => setTool(t => (t === "erase" ? "pen" : "erase")), tool === "erase", false, true)}
        {toolButton("fill", "Fill", () => setTool(t => (t === "fill" ? "pen" : "fill")), tool === "fill", false, true)}
        <div style={{ flex: 1 }} />
        {toolButton("undo", "Undo", undo, false, !history.undo)}
        {toolButton("redo", "Redo", redo, false, !history.redo)}
        {toolButton("clear", "Clear", clear)}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 8, flexWrap: "wrap" }}>
        {SIZES.map((s, i) => {
          const d = 5 + i * 4.5
          const active = size === s && tool !== "fill"
          return (
            <button key={s} onClick={() => { setSize(s); if (tool === "fill") setTool("pen") }} aria-label={`Brush size ${i + 1}`} aria-pressed={active}
              style={{ width: 38, height: 38, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: active ? theme.wl : "transparent", border: `2px solid ${active ? theme.accent : "transparent"}` }}>
              <div style={{ width: d, height: d, borderRadius: "50%", background: theme.ink }} />
            </button>
          )
        })}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 8 }}>
        {PALETTE.map(c => (
          <button key={c} onClick={() => { setColor(c); if (tool === "erase") setTool("pen") }} aria-label={`Color ${c}`} aria-pressed={color === c}
            style={{ width: 28, height: 28, flexShrink: 0, background: c, border: color === c && tool !== "erase" ? `3px solid ${theme.ink}` : `1px solid ${theme.dark}` }} />
        ))}
      </div>
    </div>
  )
}
