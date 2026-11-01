// Keeps the screen on while you're in a room, so the phone doesn't dim
// during a discussion or a drawing. The browser drops the lock whenever the
// tab is hidden, so it's asked for again on coming back. Where the browser
// reports the battery (Chrome on Android; iPhones don't), the lock is let go
// below 20% unless the phone is charging, and the phone sleeps as usual.
import { useEffect } from "react"

const LOW_BATTERY = 0.2

export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return
    let lock = null
    let battery = null
    let stopped = false

    const lowBattery = () => !!battery && !battery.charging && battery.level < LOW_BATTERY

    async function sync() {
      const want = !stopped && document.visibilityState === "visible" && !lowBattery()
      if (want && !lock) {
        try {
          lock = await navigator.wakeLock.request("screen")
          lock.addEventListener("release", () => { lock = null })
          if (stopped) lock.release().catch(() => {})
        } catch { lock = null }
      } else if (!want && lock) {
        lock.release().catch(() => {})
        lock = null
      }
    }

    document.addEventListener("visibilitychange", sync)
    navigator.getBattery?.().then(b => {
      if (stopped) return
      battery = b
      b.addEventListener("levelchange", sync)
      b.addEventListener("chargingchange", sync)
      sync()
    }).catch(() => {})
    sync()

    return () => {
      stopped = true
      document.removeEventListener("visibilitychange", sync)
      battery?.removeEventListener("levelchange", sync)
      battery?.removeEventListener("chargingchange", sync)
      lock?.release().catch(() => {})
      lock = null
    }
  }, [active])
}
