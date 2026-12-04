// Pieces shared by the Exquisite Corpse screens.
import { useRoomCtx } from "../../../app/room/RoomContext.js"
import { imageUrl, loadImage, saveImage, fileName } from "../../../app/lib/images.js"
import { FONT_SIZE, FONT_WEIGHT } from "../../../app/components/styles.js"

// Each layer starts with the strip it was drawn under, so it overlaps the
// layer before it by that strip's height.
export function Stitched({ layers, labels = true, onLoad }) {
  const { view, theme, nameOf } = useRoomCtx()
  return (
    <div data-testid="stitched" style={{ background: "#FFFFFF", overflow: "hidden", flexShrink: 0 }}>
      {layers.map((l, i) => (
        <div key={l.image} style={{ position: "relative", marginTop: i ? `-${(l.peek * 100).toFixed(2)}%` : 0 }}>
          <img src={imageUrl(view.code, l.image)} alt={`Layer ${i + 1}`} onLoad={i === layers.length - 1 ? onLoad : undefined} style={{ width: "100%", display: "block" }} />
          {labels && (
            <div style={{ position: "absolute", bottom: 6, right: 8, background: theme.dark, color: theme.onDark, fontSize: FONT_SIZE.min, fontWeight: FONT_WEIGHT.bold, padding: "3px 8px" }}>
              {nameOf(l.author)} added this
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export async function saveChain(code, layers, ownerName) {
  const W = 600
  const imgs = await Promise.all(layers.map(l => loadImage(imageUrl(code, l.image))))
  const heights = imgs.map(img => (img.naturalHeight * W) / img.naturalWidth)
  const ys = [0]
  for (let i = 1; i < imgs.length; i++) ys.push(ys[i - 1] + heights[i - 1] - layers[i].peek * W)
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = Math.round(ys.at(-1) + heights.at(-1))
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = "#FFFFFF"
  ctx.fillRect(0, 0, W, canvas.height)
  imgs.forEach((img, i) => ctx.drawImage(img, 0, Math.round(ys[i]), W, Math.round(heights[i])))
  await saveImage(canvas, fileName(ownerName, "exquisite-corpse"))
}
