"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Activity, 
  AlertCircle, 
  BarChart3, 
  Clock, 
  Cpu, 
  Database,
  Filter,
  HardDrive,
  RefreshCw,
  Search,
  TrendingUp,
  Zap,
  ChevronDown,
  ChevronRight,
  CheckCircle,
  XCircle,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react"
import { AgentEngineData, AgentEngineLog } from "@/types/agent-engine"
import { MetricsChart } from "@/components/analytics/metrics-chart"
import { Skeleton } from "@/components/ui/skeleton"

// Mock data - replace with real API
const mockData: AgentEngineData = {
  agent_id: "agent-12345",
  agent_name: "Customer Support Agent",
  status: "Running",
  last_deployed: "2025-08-10T14:23:45Z",
  logs: [
    {
      timestamp: "2025-08-15T10:10:03Z",
      severity: "INFO",
      payload: "User query received: 'What is my order status?'",
      log_source: "reasoning_engine_stdout"
    },
    {
      timestamp: "2025-08-15T10:10:05Z",
      severity: "INFO",
      payload: "Agent called tool: OrderStatusChecker",
      log_source: "reasoning_engine_stdout"
    },
    {
      timestamp: "2025-08-15T10:10:10Z",
      severity: "ERROR",
      payload: "Tool call failed due to timeout",
      log_source: "reasoning_engine_stderr"
    },
    {
      timestamp: "2025-08-15T10:09:55Z",
      severity: "WARNING",
      payload: "High memory usage detected: 85%",
      log_source: "system_monitor"
    },
    {
      timestamp: "2025-08-15T10:09:45Z",
      severity: "DEBUG",
      payload: "Cache hit for user session",
      log_source: "reasoning_engine_stdout"
    }
  ],
  evaluation: {
    summary_metrics: {
      trajectory_precision: { mean: 0.85, stddev: 0.05 },
      trajectory_recall: { mean: 0.80, stddev: 0.07 },
      response_latency_ms: { mean: 350, stddev: 120 }
    },
    detailed_metrics: [
      {
        interaction_id: "int-001",
        prompt: "What is my order status?",
        expected_tool_sequence: ["OrderStatusChecker"],
        actual_tool_sequence: ["OrderStatusChecker"],
        precision: 1.0,
        recall: 1.0,
        latency_ms: 300
      },
      {
        interaction_id: "int-002",
        prompt: "I need to return an item",
        expected_tool_sequence: ["AuthChecker", "ReturnProcessor"],
        actual_tool_sequence: ["AuthChecker", "ReturnProcessor", "EmailSender"],
        precision: 0.67,
        recall: 1.0,
        latency_ms: 450
      },
      {
        interaction_id: "int-003",
        prompt: "Show me my purchase history",
        expected_tool_sequence: ["AuthChecker", "OrderHistory"],
        actual_tool_sequence: ["AuthChecker", "OrderHistory"],
        precision: 1.0,
        recall: 1.0,
        latency_ms: 250
      }
    ]
  },
  telemetry: {
    cpu_usage_percent: 25.4,
    memory_usage_mb: 512,
    request_count: 1520,
    error_count: 4
  }
}

// Mock chart data
const mockResponseTimeData = Array.from({ length: 24 }, (_, i) => ({
  time: new Date(Date.now() - (23 - i) * 3600000).toISOString(),
  value: 300 + Math.random() * 200
}))

const mockRequestVolumeData = Array.from({ length: 24 }, (_, i) => ({
  time: new Date(Date.now() - (23 - i) * 3600000).toISOString(),
  value: 50 + Math.random() * 100
}))

const ITEMS_PER_PAGE = 50

export default function AnalyticsPage() {
  const [agentData, setAgentData] = useState<AgentEngineData>(mockData)
  const [selectedAgent, setSelectedAgent] = useState("agent-12345")
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [logFilter, setLogFilter] = useState<string>("all")
  const [logSearch, setLogSearch] = useState("")
  const [timeRange, setTimeRange] = useState("24h")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [logsPage, setLogsPage] = useState(1)
  const [evaluationPage, setEvaluationPage] = useState(1)

  // Calculate derived metrics
  const errorRate = ((agentData.telemetry.error_count / agentData.telemetry.request_count) * 100).toFixed(2)
  const successRate = (100 - parseFloat(errorRate)).toFixed(2)
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case "Running": return "default"
      case "Stopped": return "secondary"
      case "Deploying": return "outline"
      case "Failed": return "destructive"
      default: return "default"
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "INFO": return "text-blue-500"
      case "WARNING": return "text-yellow-500"
      case "ERROR": return "text-red-500"
      case "DEBUG": return "text-gray-500"
      default: return "text-gray-400"
    }
  }

  // Filter logs by severity and search
  const filteredLogs = agentData.logs.filter(log => {
    const matchesFilter = logFilter === "all" || log.severity === logFilter
    const matchesSearch = log.payload.toLowerCase().includes(logSearch.toLowerCase())
    return matchesFilter && matchesSearch
  })

  // Filter logs by time range
  const filteredLogsByTime = filteredLogs.filter(log => {
    const logTime = new Date(log.timestamp)
    const cutoff = new Date()
    
    switch(timeRange) {
      case '1h': cutoff.setHours(cutoff.getHours() - 1); break
      case '24h': cutoff.setHours(cutoff.getHours() - 24); break
      case '7d': cutoff.setDate(cutoff.getDate() - 7); break
      case '30d': cutoff.setDate(cutoff.getDate() - 30); break
    }
    
    return logTime >= cutoff
  })

  // Paginate logs
  const paginatedLogs = filteredLogsByTime.slice(
    (logsPage - 1) * ITEMS_PER_PAGE,
    logsPage * ITEMS_PER_PAGE
  )

  // Paginate evaluation metrics
  const paginatedMetrics = agentData.evaluation.detailed_metrics.slice(
    (evaluationPage - 1) * ITEMS_PER_PAGE,
    evaluationPage * ITEMS_PER_PAGE
  )

  // Fetch agent data
  const fetchAgentData = async () => {
    setLoading(true)
    setError(null)
    try {
      // TODO: Replace with actual API call
      // const response = await fetch(`/api/agents/${selectedAgent}/analytics`)
      // const data = await response.json()
      // setAgentData(data)
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 1000))
      setAgentData(mockData)
    } catch (err) {
      setError('Failed to fetch agent data')
    } finally {
      setLoading(false)
    }
  }

  // Auto-refresh effect
  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => {
        fetchAgentData()
      }, 30000) // 30 seconds
      return () => clearInterval(interval)
    }
  }, [autoRefresh, selectedAgent])

  // Initial data fetch
  useEffect(() => {
    fetchAgentData()
  }, [selectedAgent])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight gradient-text">Agent Analytics</h2>
          <p className="text-muted-foreground">
            Real-time monitoring and insights from Vertex AI Agent Engine
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={selectedAgent} onValueChange={setSelectedAgent}>
            <SelectTrigger className="w-[250px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="agent-12345">Customer Support Agent</SelectItem>
              <SelectItem value="agent-67890">Data Analysis Agent</SelectItem>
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

      {/* Agent Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Agent Status</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge variant={getStatusColor(agentData.status)}>
                {agentData.status}
              </Badge>
              {agentData.status === "Running" && (
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Last deployed: {new Date(agentData.last_deployed).toLocaleDateString()}
            </p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-2xl font-bold">{agentData.telemetry.request_count.toLocaleString()}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Total requests processed
            </p>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{successRate}%</div>
            <div className="mt-2 h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700">
              <div 
                className="h-2 rounded-full bg-green-500 transition-all duration-500"
                style={{ width: `${successRate}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Response Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {agentData.evaluation.summary_metrics.response_latency_ms.mean}ms
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              ±{agentData.evaluation.summary_metrics.response_latency_ms.stddev}ms
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4 glass">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
          <TabsTrigger value="evaluation">Evaluation</TabsTrigger>
          <TabsTrigger value="telemetry">Telemetry</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {/* Performance Metrics */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-base">Trajectory Precision</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold">
                    {(agentData.evaluation.summary_metrics.trajectory_precision.mean * 100).toFixed(0)}%
                  </span>
                  <span className="text-sm text-muted-foreground">
                    ±{(agentData.evaluation.summary_metrics.trajectory_precision.stddev * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Current Performance</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700">
                    <div 
                      className="h-2 rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${agentData.evaluation.summary_metrics.trajectory_precision.mean * 100}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-base">Trajectory Recall</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold">
                    {(agentData.evaluation.summary_metrics.trajectory_recall.mean * 100).toFixed(0)}%
                  </span>
                  <span className="text-sm text-muted-foreground">
                    ±{(agentData.evaluation.summary_metrics.trajectory_recall.stddev * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Current Performance</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700">
                    <div 
                      className="h-2 rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${agentData.evaluation.summary_metrics.trajectory_recall.mean * 100}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="glass">
              <CardHeader>
                <CardTitle className="text-base">System Health</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">CPU Usage</span>
                    </div>
                    <span className="text-sm font-medium">{agentData.telemetry.cpu_usage_percent}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <HardDrive className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">Memory</span>
                    </div>
                    <span className="text-sm font-medium">{agentData.telemetry.memory_usage_mb} MB</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">Errors</span>
                    </div>
                    <span className="text-sm font-medium">{agentData.telemetry.error_count}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Performance Charts */}
          <div className="grid gap-4 md:grid-cols-2">
            <MetricsChart
              title="Response Time Trend"
              description="Average response time over the last 24 hours"
              data={mockResponseTimeData}
              color="#3b82f6"
              height={250}
            />
            <MetricsChart
              title="Request Volume"
              description="Number of requests processed"
              data={mockRequestVolumeData}
              color="#10b981"
              height={250}
            />
          </div>


          {/* Recent Activity */}
          <Card className="glass">
            <CardHeader>
              <CardTitle>Recent Interactions</CardTitle>
              <CardDescription>Latest agent interactions and their performance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {agentData.evaluation.detailed_metrics.slice(0, 3).map((metric) => (
                  <div key={metric.interaction_id} className="flex items-center justify-between p-4 rounded-lg border">
                    <div className="space-y-1">
                      <p className="text-sm font-medium">{metric.prompt}</p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span>ID: {metric.interaction_id}</span>
                        <span>Latency: {metric.latency_ms}ms</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-sm font-medium">
                          {metric.precision === 1 ? (
                            <span className="text-green-500">Perfect Match</span>
                          ) : (
                            <span className="text-yellow-500">Partial Match</span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Precision: {(metric.precision * 100).toFixed(0)}%
                        </div>
                      </div>
                      {metric.precision === 1 ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <AlertCircle className="h-5 w-5 text-yellow-500" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs" className="space-y-4">
          <Card className="glass">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Agent Logs</CardTitle>
                  <CardDescription>Real-time logs from Vertex AI Agent Engine</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Select value={timeRange} onValueChange={setTimeRange}>
                    <SelectTrigger className="w-[100px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1h">1 hour</SelectItem>
                      <SelectItem value="24h">24 hours</SelectItem>
                      <SelectItem value="7d">7 days</SelectItem>
                      <SelectItem value="30d">30 days</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={logFilter} onValueChange={setLogFilter}>
                    <SelectTrigger className="w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Levels</SelectItem>
                      <SelectItem value="INFO">INFO</SelectItem>
                      <SelectItem value="WARNING">WARNING</SelectItem>
                      <SelectItem value="ERROR">ERROR</SelectItem>
                      <SelectItem value="DEBUG">DEBUG</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search logs..."
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      className="pl-8 w-[200px]"
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 font-mono text-sm">
                {paginatedLogs.map((log, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                  >
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                    <Badge 
                      variant="outline" 
                      className={`${getSeverityColor(log.severity)} border-current`}
                    >
                      {log.severity}
                    </Badge>
                    <span className="flex-1">{log.payload}</span>
                    <span className="text-xs text-muted-foreground">{log.log_source}</span>
                  </div>
                ))}
              </div>
              
              {/* Pagination */}
              {filteredLogsByTime.length > ITEMS_PER_PAGE && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {((logsPage - 1) * ITEMS_PER_PAGE) + 1} - {Math.min(logsPage * ITEMS_PER_PAGE, filteredLogsByTime.length)} of {filteredLogsByTime.length} logs
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setLogsPage(logsPage - 1)}
                      disabled={logsPage === 1}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setLogsPage(logsPage + 1)}
                      disabled={logsPage * ITEMS_PER_PAGE >= filteredLogsByTime.length}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="evaluation" className="space-y-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle>Detailed Evaluation Metrics</CardTitle>
              <CardDescription>Tool sequence analysis and performance breakdown</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Interaction ID</th>
                      <th className="text-left p-2">User Prompt</th>
                      <th className="text-left p-2">Expected Tools</th>
                      <th className="text-left p-2">Actual Tools</th>
                      <th className="text-left p-2">Precision</th>
                      <th className="text-left p-2">Recall</th>
                      <th className="text-left p-2">Latency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedMetrics.map((metric) => (
                      <tr key={metric.interaction_id} className="border-b hover:bg-muted/50">
                        <td className="p-2 font-mono text-xs">{metric.interaction_id}</td>
                        <td className="p-2 max-w-xs truncate">{metric.prompt}</td>
                        <td className="p-2">
                          <div className="flex flex-wrap gap-1">
                            {metric.expected_tool_sequence.map((tool, i) => (
                              <Badge key={i} variant="outline" className="text-xs">
                                {tool}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="p-2">
                          <div className="flex flex-wrap gap-1">
                            {metric.actual_tool_sequence.map((tool, i) => (
                              <Badge 
                                key={i} 
                                variant={metric.expected_tool_sequence.includes(tool) ? "default" : "destructive"}
                                className="text-xs"
                              >
                                {tool}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="p-2 text-center">{(metric.precision * 100).toFixed(0)}%</td>
                        <td className="p-2 text-center">{(metric.recall * 100).toFixed(0)}%</td>
                        <td className="p-2 text-center">{metric.latency_ms}ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {/* Pagination */}
              {agentData.evaluation.detailed_metrics.length > ITEMS_PER_PAGE && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {((evaluationPage - 1) * ITEMS_PER_PAGE) + 1} - {Math.min(evaluationPage * ITEMS_PER_PAGE, agentData.evaluation.detailed_metrics.length)} of {agentData.evaluation.detailed_metrics.length} interactions
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEvaluationPage(evaluationPage - 1)}
                      disabled={evaluationPage === 1}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEvaluationPage(evaluationPage + 1)}
                      disabled={evaluationPage * ITEMS_PER_PAGE >= agentData.evaluation.detailed_metrics.length}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="telemetry" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="glass">
              <CardHeader>
                <CardTitle>Resource Usage</CardTitle>
                <CardDescription>Current system resource consumption</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Cpu className="h-4 w-4" />
                      <span className="font-medium">CPU Usage</span>
                    </div>
                    <span className="text-sm font-bold">{agentData.telemetry.cpu_usage_percent}%</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-gray-200 dark:bg-gray-700">
                    <div 
                      className={`h-3 rounded-full transition-all duration-500 ${
                        agentData.telemetry.cpu_usage_percent > 80 ? 'bg-red-500' : 
                        agentData.telemetry.cpu_usage_percent > 60 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${agentData.telemetry.cpu_usage_percent}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <HardDrive className="h-4 w-4" />
                      <span className="font-medium">Memory Usage</span>
                    </div>
                    <span className="text-sm font-bold">{agentData.telemetry.memory_usage_mb} MB</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-gray-200 dark:bg-gray-700">
                    <div 
                      className={`h-3 rounded-full transition-all duration-500 ${
                        agentData.telemetry.memory_usage_mb > 800 ? 'bg-red-500' : 
                        agentData.telemetry.memory_usage_mb > 600 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${(agentData.telemetry.memory_usage_mb / 1024) * 100}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="glass">
              <CardHeader>
                <CardTitle>Request Statistics</CardTitle>
                <CardDescription>Request volume and error tracking</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-2">
                      <Database className="h-4 w-4 text-blue-500" />
                      <span>Total Requests</span>
                    </div>
                    <span className="text-xl font-bold">{agentData.telemetry.request_count.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <span>Successful</span>
                    </div>
                    <span className="text-xl font-bold text-green-500">
                      {(agentData.telemetry.request_count - agentData.telemetry.error_count).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-red-500" />
                      <span>Errors</span>
                    </div>
                    <span className="text-xl font-bold text-red-500">{agentData.telemetry.error_count}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* Request Latencies */}
            {agentData.telemetry.request_latencies && (
              <Card className="glass">
                <CardHeader>
                  <CardTitle>Request Latencies</CardTitle>
                  <CardDescription>Response time percentiles</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 rounded-lg border">
                      <span>P50 (Median)</span>
                      <span className="text-xl font-bold">{agentData.telemetry.request_latencies.p50}ms</span>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border">
                      <span>P95</span>
                      <span className="text-xl font-bold">{agentData.telemetry.request_latencies.p95}ms</span>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border">
                      <span>P99</span>
                      <span className="text-xl font-bold">{agentData.telemetry.request_latencies.p99}ms</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}