"use client"

import { useState, Suspense } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { 
  Plus, 
  Search, 
  MoreVertical, 
  Bot, 
  Edit, 
  Trash2, 
  Copy,
  ExternalLink,
  PlayCircle,
  ChevronDown,
  BarChart3,
  Globe,
  Wifi,
  Check,
  MessageSquare,
  Settings,
  Send,
  Maximize2,
  TrendingUp,
  Clock,
  Activity,
  Archive,
  Info,
  Download,
  Loader2,
  AlertCircle
} from "lucide-react"
import { AgentDetailsModal } from "@/components/agent-details-modal"
import { AgentCreationWizard } from "@/components/agent-creation-wizard"
import { useAgents, useDeleteAgent, useDeploymentStatus } from "@/hooks/use-agents"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useEffect } from "react"
import { useSearchParams } from "next/navigation"

interface Agent {
  id: string
  name: string
  displayName?: string  // Original name without org prefix
  description: string
  status: "active" | "inactive" | "deploying" | "generating" | "error"
  created: string
  lastDeployed: string
  requests: number
  model: string
  endpoint?: string
  organizationId?: string
  metadata?: {
    originalName?: string
  }
  // NEW: Package information
  package?: {
    format: string
    downloadable: boolean
    size_bytes: number
  }
}

interface ExpandedState {
  [key: string]: {
    access?: boolean
    settings?: boolean
    analytics?: boolean
    chat?: boolean
    export?: boolean
  }
}

function AgentsPageContent() {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [showWizard, setShowWizard] = useState(false)
  const [expandedState, setExpandedState] = useState<ExpandedState>({})
  const [apiEnabled, setApiEnabled] = useState<Record<string, boolean>>({})
  const [websocketEnabled, setWebsocketEnabled] = useState<Record<string, boolean>>({})
  const [copiedEndpoints, setCopiedEndpoints] = useState<Record<string, boolean>>({})
  const [chatMessages, setChatMessages] = useState<Record<string, string>>({})
  
  // Use React Query to fetch agents
  const { data, isLoading, isError, error } = useAgents()
  const deleteAgentMutation = useDeleteAgent()
  const searchParams = useSearchParams()
  
  // Deployment status tracking
  const [latestDeploymentId, setLatestDeploymentId] = useState<string | null>(null)
  const [deploymentAlert, setDeploymentAlert] = useState<{ type: 'info' | 'success' | 'error', message: string } | null>(null)
  
  useEffect(() => {
    // Check for deployment ID in URL params
    const deploymentParam = searchParams.get('deployment')
    if (deploymentParam) {
      setLatestDeploymentId(deploymentParam)
      setDeploymentAlert({
        type: 'info',
        message: 'Agent deployment started! This will take 3-5 minutes.'
      })
    } else {
      // Check if we have a new deployment from session storage
      const storedDeploymentId = sessionStorage.getItem('latest_deployment_id')
      if (storedDeploymentId) {
        setLatestDeploymentId(storedDeploymentId)
        sessionStorage.removeItem('latest_deployment_id')
      }
    }
    
    // Check if redirected with newDeployment flag
    if (searchParams.get('newDeployment') === 'true') {
      setDeploymentAlert({
        type: 'info',
        message: 'Agent deployment started! Your agent is being deployed. This may take 3-5 minutes.'
      })
    }
    
    // Check if we should open the create wizard
    if (searchParams.get('action') === 'create') {
      setShowWizard(true)
    }
  }, [searchParams])
  
  // Track deployment status
  const { data: deploymentStatus } = useDeploymentStatus(latestDeploymentId)
  
  useEffect(() => {
    if (deploymentStatus) {
      console.log('Deployment status update:', deploymentStatus)
      
      if (deploymentStatus.status === 'deployed') {
        setDeploymentAlert({
          type: 'success',
          message: `Agent deployed successfully! ${deploymentStatus.engine_id ? `Engine ID: ${deploymentStatus.engine_id}` : ''}`
        })
        setLatestDeploymentId(null)
        // Refresh agents list after a short delay
        setTimeout(() => {
          window.location.href = '/dashboard/agents'
        }, 3000)
      } else if (deploymentStatus.status === 'failed') {
        setDeploymentAlert({
          type: 'error',
          message: deploymentStatus.error?.message || 'Deployment failed. Please try again.'
        })
        setLatestDeploymentId(null)
      } else if (deploymentStatus.status === 'deploying') {
        setDeploymentAlert({
          type: 'info',
          message: 'Deploying to Vertex AI... This typically takes 2-3 minutes.'
        })
      } else if (deploymentStatus.status === 'pending') {
        setDeploymentAlert({
          type: 'info',
          message: 'Deployment queued... Starting deployment process.'
        })
      }
    }
  }, [deploymentStatus])
  
  const agents = data?.agents || []
  
  const filteredAgents = agents.filter((agent: Agent) => {
    const searchName = agent.displayName || agent.metadata?.originalName || agent.name
    return searchName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.description.toLowerCase().includes(searchQuery.toLowerCase())
  })

  const getStatusColor = (status: Agent["status"]) => {
    switch (status) {
      case "active": return "default"
      case "inactive": return "secondary"
      case "generating": return "outline"  // NEW: Generating package
      case "deploying": return "outline"
      case "error": return "destructive"
    }
  }

  const handleDownloadAgent = async (agentId: string) => {
    try {
      const response = await fetch(`/api/agents/${agentId}/download`, {
        method: 'GET',
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to download agent')
      }
      
      // Get filename from content-disposition or use default
      const contentDisposition = response.headers.get('content-disposition')
      let filename = `${agentId}.zip`
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/)
        if (match) filename = match[1]
      }
      
      // Create blob and download
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error('Error downloading agent:', error)
      // You might want to show a toast notification here
    }
  }

  const toggleExpanded = (agentId: string, section: keyof ExpandedState[string]) => {
    setExpandedState(prev => {
      const current = prev[agentId] || {}
      // Close all other sections when opening a new one
      const newState = { ...prev }
      Object.keys(newState).forEach(id => {
        if (id === agentId) {
          newState[id] = {
            access: false,
            settings: false,
            analytics: false,
            chat: false,
            export: false,
            [section]: !current[section]
          }
        } else {
          newState[id] = {
            access: false,
            settings: false,
            analytics: false,
            chat: false,
            export: false
          }
        }
      })
      
      // If this agent wasn't in the state yet
      if (!newState[agentId]) {
        newState[agentId] = {
          access: false,
          settings: false,
          analytics: false,
          chat: false,
          export: false,
          [section]: true
        }
      }
      
      return newState
    })
  }

  const handleDeleteAgent = async (agentId: string) => {
    if (confirm('Are you sure you want to delete this agent?')) {
      try {
        await deleteAgentMutation.mutateAsync(agentId)
      } catch (error) {
        console.error('Failed to delete agent:', error)
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">My Agents</h2>
          <p className="text-muted-foreground">
            Create and manage your AI agents
          </p>
        </div>
        <Button onClick={() => setShowWizard(true)} className="glass-primary">
          <Plus className="mr-2 h-4 w-4" />
          Create Agent
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search agents..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-8"
        />
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}

      {/* Error State */}
      {isError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to load agents: {error instanceof Error ? error.message : 'Unknown error'}
          </AlertDescription>
        </Alert>
      )}

      {/* Deployment Status Alert */}
      {deploymentAlert && (
        <Alert 
          variant={deploymentAlert.type === 'error' ? 'destructive' : 'default'}
          className="mb-4"
        >
          {deploymentAlert.type === 'info' && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
          {deploymentAlert.type === 'success' && <Check className="h-4 w-4 mr-2" />}
          {deploymentAlert.type === 'error' && <AlertCircle className="h-4 w-4 mr-2" />}
          <AlertDescription>
            {deploymentAlert.message}
          </AlertDescription>
        </Alert>
      )}

      {/* Agents Grid */}
      {!isLoading && !isError && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredAgents.map((agent: Agent) => (
          <Card key={agent.id} className="relative glass glass-hover">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-10 w-10 rounded-lg glass flex items-center justify-center">
                    <Bot className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base">
                      {agent.displayName || agent.metadata?.originalName || agent.name}
                    </CardTitle>
                    <Badge variant={getStatusColor(agent.status)} className="mt-1">
                      {agent.status}
                    </Badge>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <Link href={`/dashboard/agents/${agent.id}/playground`} className="flex items-center">
                        <PlayCircle className="mr-2 h-4 w-4" />
                        Chat with Agent
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href={`/dashboard/agents/${agent.id}/edit`} className="flex items-center">
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Copy className="mr-2 h-4 w-4" />
                      Duplicate
                    </DropdownMenuItem>
                    {agent.package?.downloadable && (
                      <DropdownMenuItem onClick={() => handleDownloadAgent(agent.id)}>
                        <Download className="mr-2 h-4 w-4" />
                        Download Package
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem 
                      className="text-red-600"
                      onClick={() => handleDeleteAgent(agent.id)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <CardDescription className="mt-2">
                {agent.description}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Model</span>
                  <span className="font-medium">{agent.model}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Requests</span>
                  <span className="font-medium">{agent.requests.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Last deployed</span>
                  <span className="font-medium">
                    {new Date(agent.lastDeployed).toLocaleDateString()}
                  </span>
                </div>
                {agent.package && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Package</span>
                    <span className="font-medium flex items-center gap-1">
                      {agent.package.format.toUpperCase()}
                      {agent.package.size_bytes && (
                        <span className="text-xs text-muted-foreground">
                          ({(agent.package.size_bytes / 1024 / 1024).toFixed(1)} MB)
                        </span>
                      )}
                    </span>
                  </div>
                )}
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex gap-2">
                  <Button 
                    variant="glass" 
                    size={expandedState[agent.id]?.settings ? "sm" : "icon"}
                    onClick={() => toggleExpanded(agent.id, 'settings')}
                    className="group relative overflow-hidden"
                  >
                    <Settings className="h-4 w-4 flex-shrink-0" />
                    <span className={`${expandedState[agent.id]?.settings ? 'ml-1 opacity-100' : 'max-w-0 opacity-0 group-hover:ml-1 group-hover:max-w-[100px] group-hover:opacity-100'} transition-all duration-200 overflow-hidden whitespace-nowrap`}>
                      Settings
                    </span>
                    {expandedState[agent.id]?.settings && (
                      <ChevronDown className="ml-1 h-3 w-3 transition-transform rotate-180 flex-shrink-0" />
                    )}
                  </Button>
                  <Button 
                    variant="glass" 
                    size={expandedState[agent.id]?.chat ? "sm" : "icon"}
                    onClick={() => toggleExpanded(agent.id, 'chat')}
                    className="group relative overflow-hidden"
                  >
                    <MessageSquare className="h-4 w-4 flex-shrink-0" />
                    <span className={`${expandedState[agent.id]?.chat ? 'ml-1 opacity-100' : 'max-w-0 opacity-0 group-hover:ml-1 group-hover:max-w-[100px] group-hover:opacity-100'} transition-all duration-200 overflow-hidden whitespace-nowrap`}>
                      Chat
                    </span>
                    {expandedState[agent.id]?.chat && (
                      <ChevronDown className="ml-1 h-3 w-3 transition-transform rotate-180 flex-shrink-0" />
                    )}
                  </Button>
                  <Button 
                    variant="glass" 
                    size={expandedState[agent.id]?.access ? "sm" : "icon"}
                    onClick={() => toggleExpanded(agent.id, 'access')}
                    className="group relative overflow-hidden"
                  >
                    <Globe className="h-4 w-4 flex-shrink-0" />
                    <span className={`${expandedState[agent.id]?.access ? 'ml-1 opacity-100' : 'max-w-0 opacity-0 group-hover:ml-1 group-hover:max-w-[100px] group-hover:opacity-100'} transition-all duration-200 overflow-hidden whitespace-nowrap`}>
                      Access
                    </span>
                    {expandedState[agent.id]?.access && (
                      <ChevronDown className="ml-1 h-3 w-3 transition-transform rotate-180 flex-shrink-0" />
                    )}
                  </Button>
                  <Button 
                    variant="glass" 
                    size={expandedState[agent.id]?.analytics ? "sm" : "icon"}
                    onClick={() => toggleExpanded(agent.id, 'analytics')}
                    className="group relative overflow-hidden"
                  >
                    <BarChart3 className="h-4 w-4 flex-shrink-0" />
                    <span className={`${expandedState[agent.id]?.analytics ? 'ml-1 opacity-100' : 'max-w-0 opacity-0 group-hover:ml-1 group-hover:max-w-[100px] group-hover:opacity-100'} transition-all duration-200 overflow-hidden whitespace-nowrap`}>
                      Analytics
                    </span>
                    {expandedState[agent.id]?.analytics && (
                      <ChevronDown className="ml-1 h-3 w-3 transition-transform rotate-180 flex-shrink-0" />
                    )}
                  </Button>
                  <Button 
                    variant="glass" 
                    size={expandedState[agent.id]?.export ? "sm" : "icon"}
                    onClick={() => toggleExpanded(agent.id, 'export')}
                    className="group relative overflow-hidden"
                  >
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <Archive className="h-3.5 w-3.5" />
                      <span className="text-xs">/</span>
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M19.5 6.5h-4v-3h-3v3h-3v-3h-3v3h-3v-3h-3v5h19v-2zM3.5 10.5v8c0 1.1.9 2 2 2h13c1.1 0 2-.9 2-2v-8h-17zm9 4.5h-3v-2h3v2z"/>
                      </svg>
                    </div>
                    <span className={`${expandedState[agent.id]?.export ? 'ml-1 opacity-100' : 'max-w-0 opacity-0 group-hover:ml-1 group-hover:max-w-[100px] group-hover:opacity-100'} transition-all duration-200 overflow-hidden whitespace-nowrap`}>
                      Export
                    </span>
                    {expandedState[agent.id]?.export && (
                      <ChevronDown className="ml-1 h-3 w-3 transition-transform rotate-180 flex-shrink-0" />
                    )}
                  </Button>
                </div>
                
                {/* Expanded Settings Section */}
                {expandedState[agent.id]?.settings && (
                  <div className="pt-2 border-t border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium">Agent Configuration</h4>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-4 w-4 opacity-50 hover:opacity-100"
                        asChild
                      >
                        <Link href="/docs/settings">
                          <Info className="h-3 w-3" />
                        </Link>
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <span className="text-muted-foreground">Model:</span>
                        <span className="ml-2 font-medium">{agent.model}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Status:</span>
                        <Badge variant={getStatusColor(agent.status)} className="ml-2">
                          {agent.status}
                        </Badge>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Created:</span>
                        <span className="ml-2 font-medium">{new Date(agent.created).toLocaleDateString()}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Last Deploy:</span>
                        <span className="ml-2 font-medium">{new Date(agent.lastDeployed).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button 
                        variant="glass" 
                        size="sm"
                        onClick={() => {
                          setSelectedAgent(agent)
                          setModalOpen(true)
                          toggleExpanded(agent.id, 'settings')
                        }}
                      >
                        View Full Details
                      </Button>
                      <Button variant="glass" size="sm" asChild>
                        <Link href={`/dashboard/agents/${agent.id}/edit`}>
                          <Edit className="mr-2 h-3 w-3" />
                          Edit
                        </Link>
                      </Button>
                    </div>
                  </div>
                )}
                
                {/* Expanded Chat Section */}
                {expandedState[agent.id]?.chat && (
                  <div className="pt-2 border-t border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium">Quick Chat</h4>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-4 w-4 opacity-50 hover:opacity-100"
                        asChild
                      >
                        <Link href="/docs/chat">
                          <Info className="h-3 w-3" />
                        </Link>
                      </Button>
                    </div>
                    <div className="space-y-2">
                      <div className="glass rounded-lg p-3 text-sm text-muted-foreground">
                        <p className="font-medium text-foreground mb-1">Last interaction:</p>
                        <p className="italic">"Hello! I'm {agent.displayName || agent.metadata?.originalName || agent.name}. I'm here to help you with any questions or tasks. How can I assist you today?"</p>
                      </div>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Type a quick message..."
                          value={chatMessages[agent.id] || ''}
                          onChange={(e) => setChatMessages(prev => ({ ...prev, [agent.id]: e.target.value }))}
                          onKeyPress={(e) => {
                            if (e.key === 'Enter' && chatMessages[agent.id]) {
                              // TODO: Send message to agent
                              console.log('Sending to', agent.endpoint || agent.name, ':', chatMessages[agent.id])
                              setChatMessages(prev => ({ ...prev, [agent.id]: '' }))
                            }
                          }}
                          className="text-sm"
                        />
                        <Button size="icon" variant="glass">
                          <Send className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="glass" asChild>
                          <Link href={`/dashboard/agents/${agent.id}/playground`}>
                            <Maximize2 className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Expanded Analytics Section */}
                {expandedState[agent.id]?.analytics && (
                  <div className="pt-2 border-t border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium">Recent Performance</h4>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-4 w-4 opacity-50 hover:opacity-100"
                        asChild
                      >
                        <Link href="/docs/analytics">
                          <Info className="h-3 w-3" />
                        </Link>
                      </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="glass rounded-lg p-2 text-center">
                        <TrendingUp className="h-4 w-4 mx-auto mb-1 text-green-500" />
                        <div className="text-sm font-bold">{agent.requests}</div>
                        <div className="text-xs text-muted-foreground">Requests</div>
                      </div>
                      <div className="glass rounded-lg p-2 text-center">
                        <Activity className="h-4 w-4 mx-auto mb-1 text-blue-500" />
                        <div className="text-sm font-bold">98.5%</div>
                        <div className="text-xs text-muted-foreground">Success</div>
                      </div>
                      <div className="glass rounded-lg p-2 text-center">
                        <Clock className="h-4 w-4 mx-auto mb-1 text-yellow-500" />
                        <div className="text-sm font-bold">245ms</div>
                        <div className="text-xs text-muted-foreground">Avg Time</div>
                      </div>
                    </div>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Last request:</span>
                        <span>2 minutes ago</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Today's volume:</span>
                        <span>127 requests</span>
                      </div>
                    </div>
                    <Button 
                      variant="glass" 
                      size="sm" 
                      className="w-full" 
                      asChild
                    >
                      <Link href={`/dashboard/analytics?agent=${agent.id}`}>
                        View Full Analytics
                      </Link>
                    </Button>
                  </div>
                )}
                
                {/* Expanded Access Section */}
                {expandedState[agent.id]?.access && (
                  <div className="pt-2 border-t border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium">Public Access</h4>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-4 w-4 opacity-50 hover:opacity-100"
                        asChild
                      >
                        <Link href="/docs/access">
                          <Info className="h-3 w-3" />
                        </Link>
                      </Button>
                    </div>
                    
                    <div className="space-y-3">
                      {/* REST API */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Globe className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">REST API</span>
                          </div>
                          <Switch
                            checked={apiEnabled[agent.id] || false}
                            onCheckedChange={(checked) => {
                              setApiEnabled(prev => ({ ...prev, [agent.id]: checked }))
                            }}
                          />
                        </div>
                        {apiEnabled[agent.id] && (
                          <div className="flex items-center gap-2">
                            <Input
                              readOnly
                              value={agent.endpoint || `https://agent.adk.build/${agent.name}`}
                              className="font-mono text-xs"
                            />
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={async () => {
                                const endpoint = agent.endpoint || `https://agent.adk.build/${agent.name}`
                                await navigator.clipboard.writeText(endpoint)
                                setCopiedEndpoints(prev => ({ ...prev, [`${agent.id}-api`]: true }))
                                setTimeout(() => {
                                  setCopiedEndpoints(prev => ({ ...prev, [`${agent.id}-api`]: false }))
                                }, 2000)
                              }}
                            >
                              {copiedEndpoints[`${agent.id}-api`] ? 
                                <Check className="h-3 w-3" /> : 
                                <Copy className="h-3 w-3" />
                              }
                            </Button>
                          </div>
                        )}
                      </div>
                      
                      {/* WebSocket */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Wifi className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">WebSocket Streaming</span>
                          </div>
                          <Switch
                            checked={websocketEnabled[agent.id] || false}
                            onCheckedChange={(checked) => {
                              setWebsocketEnabled(prev => ({ ...prev, [agent.id]: checked }))
                            }}
                          />
                        </div>
                        {websocketEnabled[agent.id] && (
                          <div className="flex items-center gap-2">
                            <Input
                              readOnly
                              value={agent.endpoint ? `${agent.endpoint.replace('https://', 'wss://')}/ws` : `wss://agent.adk.build/${agent.name}/ws`}
                              className="font-mono text-xs"
                            />
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={async () => {
                                const wsEndpoint = agent.endpoint 
                                  ? `${agent.endpoint.replace('https://', 'wss://')}/ws` 
                                  : `wss://agent.adk.build/${agent.name}/ws`
                                await navigator.clipboard.writeText(wsEndpoint)
                                setCopiedEndpoints(prev => ({ ...prev, [`${agent.id}-ws`]: true }))
                                setTimeout(() => {
                                  setCopiedEndpoints(prev => ({ ...prev, [`${agent.id}-ws`]: false }))
                                }, 2000)
                              }}
                            >
                              {copiedEndpoints[`${agent.id}-ws`] ? 
                                <Check className="h-3 w-3" /> : 
                                <Copy className="h-3 w-3" />
                              }
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Expanded Export Section */}
                {expandedState[agent.id]?.export && (
                  <div className="pt-2 border-t border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium">Export Agent</h4>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-4 w-4 opacity-50 hover:opacity-100"
                        asChild
                      >
                        <Link href="/docs/export">
                          <Info className="h-3 w-3" />
                        </Link>
                      </Button>
                    </div>
                    
                    <div className="space-y-2">
                      <Button 
                        variant="glass" 
                        size="sm" 
                        className="w-full justify-start"
                        onClick={() => {
                          // TODO: Implement zip export
                          console.log('Exporting as zip:', agent.name)
                        }}
                      >
                        <Archive className="mr-2 h-4 w-4" />
                        <span>Zip Archive</span>
                        <ChevronDown className="ml-auto h-3 w-3" />
                      </Button>
                      
                      <Button 
                        variant="glass" 
                        size="sm" 
                        className="w-full justify-start"
                        onClick={() => {
                          // TODO: Implement dockerfile export
                          console.log('Exporting as dockerfile:', agent.name)
                        }}
                      >
                        <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M19.5 6.5h-4v-3h-3v3h-3v-3h-3v3h-3v-3h-3v5h19v-2zM3.5 10.5v8c0 1.1.9 2 2 2h13c1.1 0 2-.9 2-2v-8h-17zm9 4.5h-3v-2h3v2z"/>
                        </svg>
                        <span>Dockerfile</span>
                        <ChevronDown className="ml-auto h-3 w-3" />
                      </Button>
                    </div>
                    
                    <p className="text-xs text-muted-foreground">
                      Export your agent configuration and code for deployment or backup
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        </div>
      )}

      {!isLoading && !isError && filteredAgents.length === 0 && (
        <div className="text-center py-12 glass rounded-xl">
          <Bot className="mx-auto h-12 w-12 text-primary/50" />
          <h3 className="mt-2 text-sm font-semibold">
            No agents found
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {searchQuery ? "Try adjusting your search" : "Get started by creating a new agent"}
          </p>
          {!searchQuery && (
            <div className="mt-6">
              <Button onClick={() => setShowWizard(true)} className="glass-primary">
                <Plus className="mr-2 h-4 w-4" />
                Create Agent
              </Button>
            </div>
          )}
        </div>
      )}
      
      {/* Agent Details Modal */}
      <AgentDetailsModal
        agent={selectedAgent}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />
      
      {/* Agent Creation Wizard */}
      {showWizard && (
        <AgentCreationWizard onClose={() => setShowWizard(false)} />
      )}
    </div>
  )
}

export default function AgentsPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    }>
      <AgentsPageContent />
    </Suspense>
  )
}