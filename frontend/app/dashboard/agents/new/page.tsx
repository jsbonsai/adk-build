"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function NewAgentPage() {
  const router = useRouter()
  
  useEffect(() => {
    // Redirect to the agents page which will open the wizard
    router.push("/dashboard/agents?action=create")
  }, [router])
  
  return null
}