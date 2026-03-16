"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  MessageSquare, 
  Cpu, 
  Wrench, 
  CheckCircle, 
  XCircle,
  ArrowRight,
  Clock
} from "lucide-react"

interface TimelineEvent {
  id: string
  timestamp: string
  type: "user_input" | "agent_reasoning" | "tool_call" | "response"
  content: string
  status?: "success" | "error" | "pending"
  duration?: number
  tool?: string
}

interface InteractionTimelineProps {
  events: TimelineEvent[]
}

export function InteractionTimeline({ events }: InteractionTimelineProps) {
  const getEventIcon = (type: TimelineEvent["type"]) => {
    switch (type) {
      case "user_input":
        return <MessageSquare className="h-4 w-4" />
      case "agent_reasoning":
        return <Cpu className="h-4 w-4" />
      case "tool_call":
        return <Wrench className="h-4 w-4" />
      case "response":
        return <CheckCircle className="h-4 w-4" />
    }
  }

  const getEventColor = (type: TimelineEvent["type"]) => {
    switch (type) {
      case "user_input":
        return "bg-blue-500"
      case "agent_reasoning":
        return "bg-purple-500"
      case "tool_call":
        return "bg-orange-500"
      case "response":
        return "bg-green-500"
    }
  }

  const getStatusIcon = (status?: TimelineEvent["status"]) => {
    switch (status) {
      case "success":
        return <CheckCircle className="h-3 w-3 text-green-500" />
      case "error":
        return <XCircle className="h-3 w-3 text-red-500" />
      default:
        return null
    }
  }

  return (
    <Card className="glass">
      <CardHeader>
        <CardTitle>Agent Interaction Timeline</CardTitle>
        <CardDescription>Detailed flow of agent interactions and tool usage</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="relative space-y-4">
          {/* Timeline line */}
          <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-border" />

          {events.map((event, index) => (
            <div key={event.id} className="relative flex items-start gap-4">
              {/* Timeline dot */}
              <div className={`absolute left-3.5 w-3 h-3 rounded-full ${getEventColor(event.type)} ring-4 ring-background`} />
              
              {/* Content */}
              <div className="ml-10 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex items-center gap-1.5">
                    {getEventIcon(event.type)}
                    <span className="font-medium text-sm capitalize">
                      {event.type.replace("_", " ")}
                    </span>
                  </div>
                  {event.tool && (
                    <Badge variant="outline" className="text-xs">
                      {event.tool}
                    </Badge>
                  )}
                  {getStatusIcon(event.status)}
                  {event.duration && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {event.duration}ms
                    </div>
                  )}
                  <span className="text-xs text-muted-foreground ml-auto">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-sm text-muted-foreground p-3 rounded-lg bg-muted/50">
                  {event.content}
                </div>
                
                {/* Connection arrow */}
                {index < events.length - 1 && (
                  <div className="flex items-center gap-2 mt-2 mb-2 text-xs text-muted-foreground">
                    <ArrowRight className="h-3 w-3" />
                    <span>
                      {(() => {
                        const nextTimestamp = new Date(events[index + 1].timestamp).getTime()
                        const currentTimestamp = new Date(event.timestamp).getTime()
                        const diff = nextTimestamp - currentTimestamp
                        return `${diff}ms`
                      })()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}