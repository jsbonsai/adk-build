"use client"

import { Badge } from "@/components/ui/badge"
import { A2AInteraction, AgentNode } from "@/types/a2a"
import { 
  ArrowRight, 
  CheckCircle, 
  XCircle, 
  Clock,
  MessageSquare,
  Search,
  Zap,
  AlertCircle
} from "lucide-react"

interface A2ATimelineProps {
  interactions: A2AInteraction[]
  agents: AgentNode[]
}

export function A2ATimeline({ interactions, agents }: A2ATimelineProps) {
  const getAgentName = (agentId: string) => {
    return agents.find(a => a.id === agentId)?.name || agentId
  }

  const getInteractionIcon = (type: A2AInteraction["interaction_type"]) => {
    switch (type) {
      case "task_request":
        return <MessageSquare className="h-4 w-4" />
      case "capability_query":
        return <Search className="h-4 w-4" />
      case "task_response":
        return <Zap className="h-4 w-4" />
      case "discovery":
        return <Search className="h-4 w-4" />
      default:
        return <MessageSquare className="h-4 w-4" />
    }
  }

  const getStatusIcon = (status: A2AInteraction["status"]) => {
    switch (status) {
      case "success":
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case "failed":
        return <XCircle className="h-4 w-4 text-red-500" />
      case "in_progress":
        return <Clock className="h-4 w-4 text-yellow-500 animate-pulse" />
    }
  }

  const getStatusColor = (status: A2AInteraction["status"]) => {
    switch (status) {
      case "success":
        return "border-green-500/50 bg-green-500/10"
      case "failed":
        return "border-red-500/50 bg-red-500/10"
      case "in_progress":
        return "border-yellow-500/50 bg-yellow-500/10"
    }
  }

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(1)}s`
  }

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString()
  }

  const formatDataSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes}B`
    return `${(bytes / 1024).toFixed(1)}KB`
  }

  return (
    <div className="space-y-4">
      {interactions.map((interaction, index) => {
        const isLatest = index === 0
        const sourceAgent = agents.find(a => a.id === interaction.source_agent)
        const targetAgent = agents.find(a => a.id === interaction.target_agent)

        return (
          <div
            key={interaction.interaction_id}
            className={`relative p-4 rounded-lg border transition-all ${getStatusColor(interaction.status)} ${
              isLatest && interaction.status === "in_progress" ? "animate-pulse" : ""
            }`}
          >
            {/* Connection line for non-first items */}
            {index < interactions.length - 1 && (
              <div className="absolute top-full left-8 w-0.5 h-4 bg-border" />
            )}

            <div className="flex items-start gap-4">
              {/* Status indicator */}
              <div className="flex-shrink-0 mt-1">
                {getStatusIcon(interaction.status)}
              </div>

              {/* Main content */}
              <div className="flex-1 space-y-2">
                {/* Header */}
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <div className={`h-2 w-2 rounded-full ${
                        sourceAgent?.status === "online" ? "bg-green-500" : 
                        sourceAgent?.status === "busy" ? "bg-yellow-500" : "bg-gray-500"
                      }`} />
                      <span className="font-medium text-sm">{getAgentName(interaction.source_agent)}</span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    <div className="flex items-center gap-1">
                      <div className={`h-2 w-2 rounded-full ${
                        targetAgent?.status === "online" ? "bg-green-500" : 
                        targetAgent?.status === "busy" ? "bg-yellow-500" : "bg-gray-500"
                      }`} />
                      <span className="font-medium text-sm">{getAgentName(interaction.target_agent)}</span>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    <span className="mr-1">{getInteractionIcon(interaction.interaction_type)}</span>
                    {interaction.interaction_type.replace("_", " ")}
                  </Badge>
                </div>

                {/* Message */}
                {interaction.message && (
                  <p className="text-sm text-muted-foreground">{interaction.message}</p>
                )}

                {/* Metadata */}
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span>{formatTime(interaction.timestamp)}</span>
                  {interaction.duration_ms > 0 && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDuration(interaction.duration_ms)}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <ArrowRight className="h-3 w-3" />
                    {formatDataSize(interaction.request_size)}
                  </span>
                  {interaction.response_size > 0 && (
                    <span className="flex items-center gap-1">
                      <ArrowRight className="h-3 w-3 rotate-180" />
                      {formatDataSize(interaction.response_size)}
                    </span>
                  )}
                  {interaction.task_id && (
                    <span className="font-mono">Task: {interaction.task_id}</span>
                  )}
                </div>

                {/* Error message if failed */}
                {interaction.status === "failed" && interaction.error_code && (
                  <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
                    <AlertCircle className="h-3 w-3" />
                    <span>Error: {interaction.error_code}</span>
                  </div>
                )}
              </div>

              {/* Duration indicator for completed tasks */}
              {interaction.status === "success" && interaction.duration_ms > 0 && (
                <div className="flex-shrink-0 text-right">
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {formatDuration(interaction.duration_ms)}
                  </div>
                  <div className="text-xs text-muted-foreground">response time</div>
                </div>
              )}
            </div>
          </div>
        )
      })}

      {interactions.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>No A2A interactions yet</p>
          <p className="text-sm">Agent communications will appear here</p>
        </div>
      )}
    </div>
  )
}