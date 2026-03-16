export type AgentType = 'standalone' | 'worker' | 'coordinator'
export type TransportType = 'stdio' | 'http' | 'sse'
export type ExportFormat = 'python' | 'docker'
export type AuthMethod = 'none' | 'bearer_token' | 'api_key'

export interface Agent {
  id: string
  name: string
  displayName?: string
  description: string
  status: "active" | "inactive" | "deploying" | "error" | "generating"
  endpoint: string | null
  requests: number
  model: string
  created: string
  lastDeployed: string
  owner: string
  engine_id?: string | null
  version?: string
  metadata?: Record<string, any>
  package?: {
    available?: boolean
    format?: string
    size_bytes?: number
    version?: string
  }
}

export interface MCPServer {
  id: string
  url: string
  transport_type: TransportType
  auth_required: boolean
  auth_method?: AuthMethod
  auth_token?: string
  name?: string
}

export interface WorkerAgent {
  id: string
  name: string
  port: number
  a2a_url?: string
}

export interface AgentGeneratorConfig {
  // Basic Info
  name: string
  type: AgentType
  description: string
  capabilities?: string[]
  port?: number
  
  // System Prompt
  system_prompt?: string
  
  // MCP Servers
  mcp_servers?: MCPServer[]
  
  // Workers (for coordinator type)
  workers?: WorkerAgent[]
  
  // Deployment
  export_format: ExportFormat
  adk_version: string
  include_fixed_a2a_client: boolean
  auto_setup_environment: boolean
  google_api_key?: string
  anthropic_api_key?: string
  ready_to_run: boolean
}

export interface AgentTemplate {
  id: string
  name: string
  description: string
  category: string
  config: Partial<AgentGeneratorConfig>
  icon?: string
}

export interface GenerateAgentResponse {
  agent_id: string
  status: 'generating' | 'completed' | 'failed'
  message?: string
  download_url?: string
  files?: Record<string, string>
}