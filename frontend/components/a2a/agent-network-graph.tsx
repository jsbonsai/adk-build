"use client"

import { useEffect, useRef, useState } from "react"
import { AgentNode, AgentConnection, A2AInteraction } from "@/types/a2a"

interface AgentNetworkGraphProps {
  agents: AgentNode[]
  connections: AgentConnection[]
  interactions: A2AInteraction[]
  selectedAgent: string | null
  onAgentSelect: (agentId: string | null) => void
}

interface AnimatedParticle {
  source: string
  target: string
  progress: number
  color: string
}

export function AgentNetworkGraph({
  agents,
  connections,
  interactions,
  selectedAgent,
  onAgentSelect
}: AgentNetworkGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number | null>(null)
  const [particles, setParticles] = useState<AnimatedParticle[]>([])
  const [hoveredAgent, setHoveredAgent] = useState<string | null>(null)

  // Position agents in a circle
  useEffect(() => {
    const centerX = 400
    const centerY = 300
    const radius = 200
    
    agents.forEach((agent, index) => {
      const angle = (index / agents.length) * 2 * Math.PI
      agent.x = centerX + radius * Math.cos(angle)
      agent.y = centerY + radius * Math.sin(angle)
    })
  }, [agents])

  // Create particles for active interactions
  useEffect(() => {
    const activeInteractions = interactions.filter(i => i.status === "in_progress")
    const newParticles = activeInteractions.map(interaction => ({
      source: interaction.source_agent,
      target: interaction.target_agent,
      progress: 0,
      color: "#3b82f6"
    }))
    setParticles(newParticles)
  }, [interactions])

  // Animate particles
  useEffect(() => {
    let animationFrame: number
    
    const animateParticles = () => {
      setParticles(prev => prev.map(particle => {
        const newProgress = particle.progress + 0.02
        if (newProgress >= 1) {
          // Reset particle to start
          return { ...particle, progress: 0 }
        }
        return { ...particle, progress: newProgress }
      }))
      
      animationFrame = requestAnimationFrame(animateParticles)
    }
    
    if (particles.length > 0) {
      animationFrame = requestAnimationFrame(animateParticles)
    }
    
    return () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame)
      }
    }
  }, [particles.length])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const animate = () => {
      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Draw connections
      connections.forEach(connection => {
        const sourceAgent = agents.find(a => a.id === connection.source)
        const targetAgent = agents.find(a => a.id === connection.target)
        
        if (!sourceAgent || !targetAgent || !sourceAgent.x || !sourceAgent.y || !targetAgent.x || !targetAgent.y) return

        ctx.beginPath()
        ctx.moveTo(sourceAgent.x, sourceAgent.y)
        ctx.lineTo(targetAgent.x, targetAgent.y)
        
        // Style based on connection status
        if (connection.status === "active") {
          ctx.strokeStyle = "rgba(59, 130, 246, 0.6)"
          ctx.lineWidth = 2 + connection.strength * 2
        } else {
          ctx.strokeStyle = "rgba(156, 163, 175, 0.2)"
          ctx.lineWidth = 1
        }
        
        ctx.stroke()
      })

      // Draw animated particles
      particles.forEach(particle => {
        const sourceAgent = agents.find(a => a.id === particle.source)
        const targetAgent = agents.find(a => a.id === particle.target)
        
        if (!sourceAgent || !targetAgent || !sourceAgent.x || !sourceAgent.y || !targetAgent.x || !targetAgent.y) {
          return
        }

        // Calculate particle position
        const x = sourceAgent.x + (targetAgent.x - sourceAgent.x) * particle.progress
        const y = sourceAgent.y + (targetAgent.y - sourceAgent.y) * particle.progress

        // Draw particle
        ctx.beginPath()
        ctx.arc(x, y, 4, 0, 2 * Math.PI)
        ctx.fillStyle = particle.color
        ctx.fill()

        // Draw particle trail
        ctx.beginPath()
        ctx.arc(x, y, 8, 0, 2 * Math.PI)
        ctx.fillStyle = `${particle.color}40`
        ctx.fill()
      })

      // Draw agents
      agents.forEach(agent => {
        if (!agent.x || !agent.y) return

        const isSelected = selectedAgent === agent.id
        const isHovered = hoveredAgent === agent.id
        const radius = isSelected ? 35 : isHovered ? 32 : 30

        // Draw agent circle with glow effect
        if (isSelected || isHovered) {
          const gradient = ctx.createRadialGradient(agent.x, agent.y, 0, agent.x, agent.y, radius * 1.5)
          gradient.addColorStop(0, "rgba(59, 130, 246, 0.3)")
          gradient.addColorStop(1, "rgba(59, 130, 246, 0)")
          ctx.fillStyle = gradient
          ctx.beginPath()
          ctx.arc(agent.x, agent.y, radius * 1.5, 0, 2 * Math.PI)
          ctx.fill()
        }

        // Draw agent circle
        ctx.beginPath()
        ctx.arc(agent.x, agent.y, radius, 0, 2 * Math.PI)
        
        // Fill based on status
        switch (agent.status) {
          case "online":
            ctx.fillStyle = "rgba(34, 197, 94, 0.9)"
            break
          case "busy":
            ctx.fillStyle = "rgba(251, 191, 36, 0.9)"
            break
          case "offline":
            ctx.fillStyle = "rgba(156, 163, 175, 0.9)"
            break
        }
        ctx.fill()

        // Draw border
        ctx.strokeStyle = "rgba(255, 255, 255, 0.8)"
        ctx.lineWidth = 2
        ctx.stroke()

        // Draw agent icon (simplified as a letter)
        ctx.fillStyle = "white"
        ctx.font = "bold 16px sans-serif"
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(agent.name.charAt(0).toUpperCase(), agent.x, agent.y)

        // Draw agent name
        ctx.fillStyle = "rgba(255, 255, 255, 0.9)"
        ctx.font = "12px sans-serif"
        ctx.textAlign = "center"
        ctx.textBaseline = "top"
        ctx.fillText(agent.name, agent.x, agent.y + radius + 10)

        // Draw interaction count
        if (agent.interactions_count > 0) {
          ctx.fillStyle = "rgba(59, 130, 246, 0.9)"
          ctx.font = "10px sans-serif"
          ctx.textAlign = "center"
          ctx.textBaseline = "top"
          ctx.fillText(`${agent.interactions_count} interactions`, agent.x, agent.y + radius + 25)
        }
      })

      animationRef.current = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [agents, connections, particles, selectedAgent, hoveredAgent])

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top

    // Check if click is on an agent
    const clickedAgent = agents.find(agent => {
      if (!agent.x || !agent.y) return false
      const distance = Math.sqrt((x - agent.x) ** 2 + (y - agent.y) ** 2)
      return distance <= 30
    })

    if (clickedAgent) {
      onAgentSelect(clickedAgent.id === selectedAgent ? null : clickedAgent.id)
    } else {
      onAgentSelect(null)
    }
  }

  const handleCanvasMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top

    // Check if hover is on an agent
    const hoveredAgentFound = agents.find(agent => {
      if (!agent.x || !agent.y) return false
      const distance = Math.sqrt((x - agent.x) ** 2 + (y - agent.y) ** 2)
      return distance <= 30
    })

    setHoveredAgent(hoveredAgentFound?.id || null)
    canvas.style.cursor = hoveredAgentFound ? 'pointer' : 'default'
  }

  return (
    <div className="relative w-full h-[600px] bg-gradient-to-br from-background/50 to-background rounded-lg overflow-hidden">
      <canvas
        ref={canvasRef}
        width={800}
        height={600}
        className="w-full h-full"
        onClick={handleCanvasClick}
        onMouseMove={handleCanvasMouseMove}
      />
      
      {selectedAgent && (
        <div className="absolute top-4 right-4 p-4 glass rounded-lg max-w-xs">
          <h4 className="font-semibold mb-2">
            {agents.find(a => a.id === selectedAgent)?.name}
          </h4>
          <div className="space-y-1 text-sm">
            <div>Status: {agents.find(a => a.id === selectedAgent)?.status}</div>
            <div>Interactions: {agents.find(a => a.id === selectedAgent)?.interactions_count}</div>
            <div>Success Rate: {((agents.find(a => a.id === selectedAgent)?.success_rate || 0) * 100).toFixed(0)}%</div>
          </div>
        </div>
      )}
      
      <div className="absolute bottom-4 left-4 flex items-center gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <span>Online</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-yellow-500" />
          <span>Busy</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-gray-500" />
          <span>Offline</span>
        </div>
      </div>
    </div>
  )
}