"use client"
// TEMPORARY test page for shared-flag FooterButtons. Delete after testing.
import { useState } from "react"
import FooterButton from "../../components/FooterButton"
export default function T() {
  const [acting, setActing] = useState(false)
  const act = async () => { setActing(true); await new Promise(r => setTimeout(r, 800)); setActing(false) }
  return <div style={{ display: "flex", height: 56 }}>
    <FooterButton loading={acting} onClick={act}>Correct</FooterButton>
    <FooterButton loading={acting} onClick={act}>Skip</FooterButton>
  </div>
}
