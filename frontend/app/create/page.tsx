'use client'

import { useState } from 'react'
import { AgentCreationWizard } from '@/components/agent-creation-wizard'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Package } from 'lucide-react'
import Link from 'next/link'

export default function CreateAgentPage() {
  const [showWizard, setShowWizard] = useState(true)

  return (
    <div className="min-h-screen bg-gradient-to-b from-neutral-50 to-neutral-100 dark:from-black dark:to-neutral-950">
      {/* Simple Header */}
      <nav className="border-b bg-white/50 dark:bg-neutral-950/50 backdrop-blur-md sticky top-0 z-40">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            <span className="font-semibold">Back to Home</span>
          </Link>
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            <span className="font-medium">ADK.Build</span>
          </div>
        </div>
      </nav>

      {/* Show wizard or success message */}
      {showWizard ? (
        <AgentCreationWizard 
          onClose={() => {
            // If they close without completing, go back home
            window.location.href = '/'
          }} 
        />
      ) : (
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-3xl font-bold mb-4">Agent Created Successfully!</h1>
          <p className="text-muted-foreground mb-8">
            Your agent has been generated. Check your downloads folder.
          </p>
          <div className="flex gap-4 justify-center">
            <Button asChild variant="outline">
              <Link href="/">Back to Home</Link>
            </Button>
            <Button onClick={() => setShowWizard(true)}>
              Create Another Agent
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}