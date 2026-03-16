// A2A (Agent-to-Agent) Protocol Types

export interface AgentCard {
  id: string
  name: string
  description: string
  capabilities: string[]
  skills: string[]
  endpoint_url: string
  auth_required: boolean
  status: "online" | "offline" | "busy"
  last_seen: string
}

export interface A2ATask {
  task_id: string
  created_at: string
  updated_at: string
  client_agent: string
  server_agent: string
  current_state: "submitted" | "working" | "completed" | "failed"
  state_history: TaskStateHistory[]
  artifacts: any[]
  trace_id: string
  duration_ms?: number
}

export interface TaskStateHistory {
  state: string
  timestamp: string
}

export interface A2AInteraction {
  interaction_id: string
  timestamp: string
  source_agent: string
  target_agent: string
  interaction_type: "task_request" | "capability_query" | "task_response" | "discovery"
  task_id?: string
  status: "success" | "failed" | "in_progress"
  duration_ms: number
  request_size: number
  response_size: number
  success: boolean
  error_code?: string
  message?: string
}

export interface A2AMetrics {
  total_interactions: number
  success_rate: number
  avg_response_time: number
  active_connections: number
  failed_interactions: number
  interactions_per_minute: number
}

export interface AgentNode {
  id: string
  name: string
  status: "online" | "offline" | "busy"
  x?: number
  y?: number
  interactions_count: number
  success_rate: number
  capabilities: string[]
}

export interface AgentConnection {
  source: string
  target: string
  strength: number // 0-1, based on interaction frequency
  status: "active" | "idle" | "error"
  last_interaction: string
  interactions_count: number
}