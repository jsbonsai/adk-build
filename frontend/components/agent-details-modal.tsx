"use client"

import { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Globe, 
  Wifi, 
  Copy, 
  Check,
  Download,
  ExternalLink,
  AlertCircle,
  Shield,
  Terminal,
  MessageSquare,
  Code,
  FileJson
} from "lucide-react"

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false })

interface Agent {
  id: string
  name: string
  description: string
  status: "active" | "inactive" | "deploying" | "error" | "generating"
  created: string
  lastDeployed: string
  requests: number
  model: string
}

interface AgentDetailsModalProps {
  agent: Agent | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AgentDetailsModal({ agent, open, onOpenChange }: AgentDetailsModalProps) {
  const [apiEnabled, setApiEnabled] = useState(true)
  const [websocketEnabled, setWebsocketEnabled] = useState(true)
  const [apiStatus, setApiStatus] = useState<"active" | "inactive" | "issue">("active")
  const [websocketStatus, setWebsocketStatus] = useState<"active" | "inactive" | "issue">("inactive")
  const [copiedApi, setCopiedApi] = useState(false)
  const [copiedWebsocket, setCopiedWebsocket] = useState(false)
  const [activeTab, setActiveTab] = useState("details")
  
  // Mock configuration data - replace with actual API data
  const [agentConfig, setAgentConfig] = useState(`{
  "name": "${agent?.name || ''}",
  "model": "${agent?.model || 'gemini-2.0-flash'}",
  "system_prompt": "You are a helpful AI assistant that specializes in...",
  "temperature": 0.7,
  "max_tokens": 2048,
  "capabilities": [
    "question-answering",
    "data-analysis",
    "code-generation"
  ],
  "mcp_servers": [
    {
      "id": "1",
      "name": "Filesystem MCP",
      "url": "npx -y @modelcontextprotocol/server-filesystem",
      "transport_type": "stdio",
      "auth_required": false
    }
  ],
  "environment_variables": {
    "LOG_LEVEL": "info",
    "TIMEOUT": "30s"
  }
}`)

  useEffect(() => {
    // Simulate API status checks
    if (apiEnabled) {
      setApiStatus(agent?.status === "active" ? "active" : "issue")
    } else {
      setApiStatus("inactive")
    }
    
    if (websocketEnabled) {
      setWebsocketStatus(agent?.status === "active" ? "active" : "inactive")
    } else {
      setWebsocketStatus("inactive")
    }
  }, [apiEnabled, websocketEnabled, agent?.status])

  if (!agent) return null

  const apiEndpoint = `https://agent.adk.build/${agent.name}`
  const websocketEndpoint = `wss://agent.adk.build/${agent.name}/ws`

  const copyToClipboard = async (text: string, type: "api" | "websocket") => {
    await navigator.clipboard.writeText(text)
    if (type === "api") {
      setCopiedApi(true)
      setTimeout(() => setCopiedApi(false), 2000)
    } else {
      setCopiedWebsocket(true)
      setTimeout(() => setCopiedWebsocket(false), 2000)
    }
  }

  const getStatusColor = (status: "active" | "inactive" | "issue") => {
    switch (status) {
      case "active": return "bg-green-500"
      case "inactive": return "bg-gray-400"
      case "issue": return "bg-orange-500"
    }
  }

  const handleExport = () => {
    // TODO: Implement agent export functionality
    console.log("Exporting agent:", agent.name)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {agent.name}
            <Badge variant={agent.status === "active" ? "default" : "secondary"}>
              {agent.status}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            {agent.description}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
          <TabsList className="grid w-full grid-cols-2 glass">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="configuration">Configuration</TabsTrigger>
          </TabsList>
          
          <TabsContent value="details" className="space-y-6 mt-6">
            {/* Agent Info */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Model:</span>
                <span className="ml-2 font-medium">{agent.model}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Total Requests:</span>
                <span className="ml-2 font-medium">{agent.requests.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Created:</span>
                <span className="ml-2 font-medium">{new Date(agent.created).toLocaleDateString()}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Last Deployed:</span>
                <span className="ml-2 font-medium">{new Date(agent.lastDeployed).toLocaleDateString()}</span>
              </div>
            </div>

            <Separator />

            {/* Performance Metrics */}
            <div className="space-y-4">
              <h3 className="font-semibold">Performance Metrics</h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="glass rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold">{agent.requests.toLocaleString()}</div>
                  <div className="text-sm text-muted-foreground">Total Requests</div>
                </div>
                <div className="glass rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold">98.5%</div>
                  <div className="text-sm text-muted-foreground">Success Rate</div>
                </div>
                <div className="glass rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold">245ms</div>
                  <div className="text-sm text-muted-foreground">Avg Response Time</div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <Button variant="glass" onClick={handleExport}>
                <Download className="mr-2 h-4 w-4" />
                Export Agent
              </Button>
              <Button variant="glass" asChild>
                <a 
                  href={`/dashboard/agents/${agent.id}/edit`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Edit Agent
                </a>
              </Button>
            </div>
          </TabsContent>
          
          <TabsContent value="configuration" className="mt-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold flex items-center gap-2">
                  <FileJson className="h-5 w-5" />
                  Agent Configuration
                </h3>
                <div className="flex gap-2">
                  <Button variant="glass" size="sm" onClick={() => copyToClipboard(agentConfig, "api")}>
                    <Copy className="mr-2 h-4 w-4" />
                    Copy
                  </Button>
                  <Button variant="glass" size="sm">
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </Button>
                </div>
              </div>
              <div className="h-[400px] glass rounded-lg overflow-hidden">
                <MonacoEditor
                  height="100%"
                  language="json"
                  theme="vs-dark"
                  value={agentConfig}
                  onChange={(value) => setAgentConfig(value || '')}
                  options={{
                    minimap: { enabled: false },
                    fontSize: 14,
                    lineNumbers: 'on',
                    scrollBeyondLastLine: false,
                    wordWrap: 'on',
                    automaticLayout: true,
                    formatOnPaste: true,
                    formatOnType: true
                  }}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="glass">Cancel</Button>
                <Button className="glass-primary">Save Configuration</Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}