"use client"

import dynamic from "next/dynamic"

// Client-only: the tutorial is pure animation, nothing to server-render.
const Tutorial = dynamic(() => import("../../components/Tutorial"), { ssr: false })

export default function HowToPlay() {
  return (
    <div style={{ minHeight: "100dvh", background: "#194DDB", padding: "24px 16px", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: 400, background: "#1839CE", padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ fontSize: 18, fontWeight: 900, color: "white" }}>How to Play</div>
        <Tutorial />
      </div>
    </div>
  )
}
