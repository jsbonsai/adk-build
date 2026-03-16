export interface AgentEngineLog {
  timestamp: string
  severity: "INFO" | "WARNING" | "ERROR" | "DEBUG"
  payload: string
  log_source: string
  trace?: string // For tracing queries
  labels?: Record<string, string> // Custom labels
  insertId?: string // Unique log entry ID
}

export interface SummaryMetric {
  mean: number
  stddev: number
}

export interface DetailedMetric {
  interaction_id: string
  prompt: string
  expected_tool_sequence: string[]
  actual_tool_sequence: string[]
  precision: number
  recall: number
  latency_ms: number
  failure?: boolean // Indicates if response generation failed
}

export interface AgentEvaluation {
  summary_metrics: {
    trajectory_precision: SummaryMetric
    trajectory_recall: SummaryMetric
    response_latency_ms: SummaryMetric
  }
  detailed_metrics: DetailedMetric[]
}

export interface AgentTelemetry {
  cpu_usage_percent: number
  memory_usage_mb: number
  request_count: number
  error_count: number
  // Additional metrics from Cloud Monitoring
  request_latencies?: {
    p50: number
    p95: number
    p99: number
  }
  cpu_allocation_time?: number
  memory_allocation_time?: number
}

export interface AgentEngineData {
  agent_id: string
  agent_name: string
  status: "Running" | "Stopped" | "Deploying" | "Failed"
  last_deployed: string
  logs: AgentEngineLog[]
  evaluation: AgentEvaluation
  telemetry: AgentTelemetry
}