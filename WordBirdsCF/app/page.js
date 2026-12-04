"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useSubmitNudge } from "../lib/useSubmitNudge"
import { apiCreate } from "../lib/gameClient"
import HomeScreen from "../components/HomeScreen"

const BG = "#FEE471"
const INK = "#221A12"
const WARM = "#FFFFFF"

async function createGame(isDummy = false) {
  const res = await apiCreate(isDummy)
  if (!res.ok) throw new Error(res.reason ?? "unable_to_allocate_game_code")
  return res.code
}

export default function Home() {
  const router = useRouter()
  const [isCreating, setIsCreating] = useState(false)
  const [isCreatingDummy, setIsCreatingDummy] = useState(false)
  const [joinCode, setJoinCode] = useState("")
  const nudgeJoin = useSubmitNudge(joinCode, false)
  const [error, setError] = useState("")

  async function create(isDummy = false) {
    if (isCreating || isCreatingDummy) return
    setError("")
    if (isDummy) setIsCreatingDummy(true); else setIsCreating(true)
    try {
      const code = await createGame(isDummy)
      router.push(`/${code}`)
    } catch (e) {
      setError(e?.message ?? "unknown error")
      if (isDummy) setIsCreatingDummy(false); else setIsCreating(false)
    }
  }

  function onJoin() {
    const trimmed = joinCode.trim()
    if (trimmed) router.push(`/${trimmed}`)
  }

  return (
    <HomeScreen
      title={<>Word<br />Birds</>}
      subtitle="Shout a word using every card on the table"
      onCreate={() => create(false)}
      isCreating={isCreating}
      joinCode={joinCode}
      onJoinCodeChange={setJoinCode}
      onJoin={onJoin}
      nudgeJoin={nudgeJoin}
      error={error}
      onDummyGame={() => create(true)}
      isDummy={isCreatingDummy}
      colors={{ bg: BG, wl: WARM, yellow: INK, text: INK, createText: "#FFF8ED", muted: "rgba(34,26,18,0.6)" }}
    />
  )
}
