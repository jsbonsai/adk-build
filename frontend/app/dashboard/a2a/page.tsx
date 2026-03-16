"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Activity, 
  Network, 
  RefreshCw, 
  Zap,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  ArrowRight,
  Cpu,
  MessageSquare,
  Globe
} from "lucide-react"
import { AgentNetworkGraph } from "@/components/a2a/agent-network-graph"
import { A2ATimeline } from "@/components/a2a/a2a-timeline"
import { A2AInteraction, A2AMetrics, AgentNode, AgentConnection } from "@/types/a2a"

// Mock data - replace with real API
const mockAgents: AgentNode[] = [
  {
    id: "customer-service",
    name: "Customer Service Agent",
    status: "online",
    interactions_count: 245,
    success_rate: 0.98,
    capabilities: ["query-handling", "order-status", "complaint-resolution"]
  },
  {
    id: "inventory-agent",
    name: "Inventory Agent",
    status: "online",
    interactions_count: 189,
    success_rate: 0.95,
    capabilities: ["stock-check", "availability", "warehouse-routing"]
  },
  {
    id: "payment-processor",
    name: "Payment Processor",
    status: "busy",
    interactions_count: 412,
    success_rate: 0.99,
    capabilities: ["payment-validation", "refund-processing", "fraud-detection"]
  },
  {
    id: "shipping-coordinator",
    name: "Shipping Coordinator",
    status: "online",
    interactions_count: 156,
    success_rate: 0.94,
    capabilities: ["route-optimization", "carrier-selection", "tracking"]
  },
  {
    id: "data-analyzer",
    name: "Data Analyzer",
    status: "online",
    interactions_count: 89,
    success_rate: 0.97,
    capabilities: ["reporting", "trend-analysis", "forecasting"]
  }
]

const mockConnections: AgentConnection[] = [
  {
    source: "customer-service",
    target: "inventory-agent",
    strength: 0.8,
    status: "active",
    last_interaction: new Date().toISOString(),
    interactions_count: 45
  },
  {
    source: "customer-service",
    target: "payment-processor",
    strength: 0.6,
    status: "idle",
    last_interaction: new Date(Date.now() - 300000).toISOString(),
    interactions_count: 32
  },
  {
    source: "inventory-agent",
    target: "shipping-coordinator",
    strength: 0.7,
    status: "active",
    last_interaction: new Date().toISOString(),
    interactions_count: 28
  },
  {
    source: "payment-processor",
    target: "data-analyzer",
    strength: 0.4,
    status: "idle",
    last_interaction: new Date(Date.now() - 600000).toISOString(),
    interactions_count: 15
  }
]

const mockInteractions: A2AInteraction[] = [
  {
    interaction_id: "int-001",
    timestamp: new Date().toISOString(),
    source_agent: "customer-service",
    target_agent: "inventory-agent",
    interaction_type: "task_request",
    status: "in_progress",
    duration_ms: 0,
    request_size: 512,
    response_size: 0,
    success: false,
    message: "Checking product availability for order #12345"
  },
  {
    interaction_id: "int-002",
    timestamp: new Date(Date.now() - 60000).toISOString(),
    source_agent: "inventory-agent",
    target_agent: "shipping-coordinator",
    interaction_type: "task_request",
    status: "success",
    duration_ms: 1250,
    request_size: 768,
    response_size: 2048,
    success: true,
    message: "Calculate shipping options for 3 items to ZIP 94105"
  },
  {
    interaction_id: "int-003",
    timestamp: new Date(Date.now() - 120000).toISOString(),
    source_agent: "customer-service",
    target_agent: "payment-processor",
    interaction_type: "capability_query",
    status: "success",
    duration_ms: 450,
    request_size: 256,
    response_size: 512,
    success: true,
    message: "Query refund eligibility for transaction #78901"
  }
]

const mockMetrics: A2AMetrics = {
  total_interactions: 1247,
  success_rate: 0.965,
  avg_response_time: 850,
  active_connections: 4,
  failed_interactions: 43,
  interactions_per_minute: 12.5
}

export default function A2APage() {
  const [agents, setAgents] = useState<AgentNode[]>(mockAgents)
  const [connections, setConnections] = useState<AgentConnection[]>(mockConnections)
  const [interactions, setInteractions] = useState<A2AInteraction[]>(mockInteractions)
  const [metrics, setMetrics] = useState<A2AMetrics>(mockMetrics)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [timeRange, setTimeRange] = useState("1h")
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null)

  // Simulate real-time updates
  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => {
        // Simulate new interaction
        const sourceAgent = agents[Math.floor(Math.random() * agents.length)]
        const targetAgent = agents.filter(a => a.id !== sourceAgent.id)[Math.floor(Math.random() * (agents.length - 1))]
        
        const newInteraction: A2AInteraction = {
          interaction_id: `int-${Date.now()}`,
          timestamp: new Date().toISOString(),
          source_agent: sourceAgent.id,
          target_agent: targetAgent.id,
          interaction_type: ["task_request", "capability_query", "task_response"][Math.floor(Math.random() * 3)] as any,
          status: "in_progress",
          duration_ms: 0,
          request_size: Math.floor(Math.random() * 2048),
          response_size: 0,
          success: false,
          message: `Processing ${sourceAgent.name} → ${targetAgent.name}`
        }
        
        setInteractions(prev => [newInteraction, ...prev].slice(0, 50))
        
        // Update connection status
        setConnections(prev => prev.map(conn => {
          if (conn.source === sourceAgent.id && conn.target === targetAgent.id) {
            return { ...conn, status: "active", last_interaction: new Date().toISOString() }
          }
          return conn
        }))
      }, 5000)
      
      return () => clearInterval(interval)
    }
  }, [autoRefresh, agents])

  const getStatusColor = (status: string) => {
    switch (status) {
      case "online": return "text-green-500"
      case "offline": return "text-gray-500"
      case "busy": return "text-yellow-500"
      default: return "text-gray-400"
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight gradient-text">Agent-to-Agent (A2A) Network</h2>
          <p className="text-muted-foreground">
            Real-time visualization of agent communications and collaborations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="5m">5 min</SelectItem>
              <SelectItem value="1h">1 hour</SelectItem>
              <SelectItem value="24h">24 hours</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant={autoRefresh ? "default" : "outline"}
            size="icon"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={autoRefresh ? "glass-primary" : ""}
          >
            <RefreshCw className={`h-4 w-4 ${autoRefresh ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Metrics Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Agents</CardTitle>
            <Network className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{agents.filter(a => a.status === "online").length}</div>
            <p className="text-xs text-muted-foreground">
              {agents.filter(a => a.status === "busy").length} busy
            </p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Connections</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.active_connections}</div>
            <p className="text-xs text-muted-foreground">
              {connections.filter(c => c.status === "active").length} communicating
            </p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Interactions</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.total_interactions.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              {metrics.interactions_per_minute.toFixed(1)}/min
            </p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{(metrics.success_rate * 100).toFixed(1)}%</div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-gray-200 dark:bg-gray-700">
              <div 
                className="h-1.5 rounded-full bg-green-500 transition-all duration-500"
                style={{ width: `${metrics.success_rate * 100}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Response</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.avg_response_time}ms</div>
            <p className="text-xs text-muted-foreground">
              response time
            </p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Tasks</CardTitle>
            <XCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">{metrics.failed_interactions}</div>
            <p className="text-xs text-muted-foreground">
              last {timeRange}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs defaultValue="network" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3 glass">
          <TabsTrigger value="network">Network View</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="agents">Agent Details</TabsTrigger>
        </TabsList>

        <TabsContent value="network" className="space-y-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle>Agent Communication Network</CardTitle>
              <CardDescription>
                Live visualization of agent-to-agent interactions. Click on an agent to see details.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AgentNetworkGraph
                agents={agents}
                connections={connections}
                interactions={interactions}
                selectedAgent={selectedAgent}
                onAgentSelect={setSelectedAgent}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline" className="space-y-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle>A2A Interaction Timeline</CardTitle>
              <CardDescription>
                Chronological view of agent communications and task delegations
              </CardDescription>
            </CardHeader>
            <CardContent>
              <A2ATimeline interactions={interactions} agents={agents} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="agents" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {agents.map(agent => (
              <Card key={agent.id} className="glass glass-hover">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{agent.name}</CardTitle>
                    <div className="flex items-center gap-2">
                      <div className={`h-2 w-2 rounded-full ${getStatusColor(agent.status)} bg-current`} />
                      <Badge variant="outline">{agent.status}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Interactions</span>
                      <span className="font-medium">{agent.interactions_count}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Success Rate</span>
                      <span className="font-medium">{(agent.success_rate * 100).toFixed(0)}%</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-sm text-muted-foreground">Capabilities</span>
                      <div className="flex flex-wrap gap-1">
                        {agent.capabilities.slice(0, 3).map(cap => (
                          <Badge key={cap} variant="secondary" className="text-xs">
                            {cap}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}