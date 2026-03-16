"use client"

import { GlassCard, GlassCardContent, GlassCardHeader, GlassCardTitle } from "@/components/ui/glass-card"
import { Button } from "@/components/ui/button"

export default function GlassTestPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold gradient-text">Glassmorphism Test</h1>
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <GlassCard className="glass-hover">
          <GlassCardHeader>
            <GlassCardTitle>Glass Card 1</GlassCardTitle>
          </GlassCardHeader>
          <GlassCardContent>
            <p>This is a glass card with backdrop blur effect.</p>
            <Button variant="glass" className="mt-4">
              Glass Button
            </Button>
          </GlassCardContent>
        </GlassCard>
        
        <GlassCard className="glass-hover">
          <GlassCardHeader>
            <GlassCardTitle>Glass Card 2</GlassCardTitle>
          </GlassCardHeader>
          <GlassCardContent>
            <p>Another beautiful glass card.</p>
            <Button variant="glass-primary" className="mt-4">
              Primary Glass
            </Button>
          </GlassCardContent>
        </GlassCard>
        
        <GlassCard className="glass-hover">
          <GlassCardHeader>
            <GlassCardTitle>Glass Card 3</GlassCardTitle>
          </GlassCardHeader>
          <GlassCardContent>
            <p>Glassmorphism creates depth and elegance.</p>
            <div className="mt-4 flex gap-2">
              <Button variant="glass" size="sm">Small</Button>
              <Button variant="glass" size="sm">Glass</Button>
            </div>
          </GlassCardContent>
        </GlassCard>
      </div>
    </div>
  )
}