// Drawings live beside the room's state and are fetched by id
// (GET /api/room/<CODE>/img/<ID>); views only ever carry the ids.
export const imageUrl = (code, id) => `/api/room/${code}/img/${id}`

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

// Save a picture the way people expect on a phone: iOS's download link
// files it in Files, so where the share sheet takes files it goes there
// (its Save Image puts it in Photos); elsewhere it's a plain download.
export async function saveImage(canvas, filename) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.92))
  const file = new File([blob], filename, { type: "image/jpeg" })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      if (e?.name === "AbortError") return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const fileName = (name, what) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${what}.jpg`
