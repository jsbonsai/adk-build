"use client"

import { useState } from "react"
import { AgentGeneratorConfig, MCPServer, TransportType, AuthMethod } from "@/types/agent-generator"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { 
  Plus, 
  Trash2, 
  ChevronDown, 
  ChevronRight,
  Server,
  Terminal,
  Globe,
  Wifi
} from "lucide-react"
import { cn } from "@/lib/utils"

interface MCPServersTabProps {
  config: AgentGeneratorConfig
  updateConfig: (updates: Partial<AgentGeneratorConfig>) => void
}

const transportTypes: { value: TransportType; label: string; description: string; icon: React.ReactNode }[] = [
  {
    value: "stdio",
    label: "STDIO",
    description: "Standard input/output transport for local processes",
    icon: <Terminal className="h-4 w-4" />
  },
  {
    value: "http",
    label: "HTTP",
    description: "HTTP-based transport for remote MCP servers",
    icon: <Globe className="h-4 w-4" />
  },
  {
    value: "sse",
    label: "SSE",
    description: "Server-Sent Events transport for streaming connections",
    icon: <Wifi className="h-4 w-4" />
  }
]

const authMethods: { value: AuthMethod; label: string }[] = [
  { value: "none", label: "No Authentication" },
  { value: "bearer_token", label: "Bearer Token" },
  { value: "api_key", label: "API Key" }
]

export function MCPServersTab({ config, updateConfig }: MCPServersTabProps) {
  const [expandedServers, setExpandedServers] = useState<Set<string>>(new Set())

  const addMCPServer = () => {
    const newServer: MCPServer = {
      id: Date.now().toString(),
      url: "",
      transport_type: "stdio",
      auth_required: false
    }
    updateConfig({
      mcp_servers: [...(config.mcp_servers || []), newServer]
    })
    setExpandedServers(prev => new Set(prev).add(newServer.id))
  }

  const updateMCPServer = (id: string, updates: Partial<MCPServer>) => {
    updateConfig({
      mcp_servers: config.mcp_servers?.map(server =>
        server.id === id ? { ...server, ...updates } : server
      )
    })
  }

  const removeMCPServer = (id: string) => {
    updateConfig({
      mcp_servers: config.mcp_servers?.filter(server => server.id !== id)
    })
    setExpandedServers(prev => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  const toggleExpanded = (id: string) => {
    setExpandedServers(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const getUrlPlaceholder = (transportType: TransportType) => {
    switch (transportType) {
      case "stdio":
        return "npx -y @notionhq/notion-mcp-server"
      case "http":
        return "https://mcp.composio.dev/server/notion/mcp"
      case "sse":
        return "sse://localhost:8765/mcp/openmemory/sse/user"
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">MCP Servers Configuration</h3>
          <p className="text-sm text-muted-foreground">
            Configure multiple Model Context Protocol servers for your agent
          </p>
        </div>
        <Button onClick={addMCPServer} size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Add MCP Server
        </Button>
      </div>

      {(!config.mcp_servers || config.mcp_servers.length === 0) ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Server className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-lg font-medium">No MCP servers configured</p>
            <p className="text-sm text-muted-foreground">
              Add MCP servers to extend your agent's capabilities
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Server className="h-4 w-4" />
            <span>{config.mcp_servers.length} MCP Server{config.mcp_servers.length > 1 ? 's' : ''} Configured</span>
          </div>

          {config.mcp_servers.map((server, index) => {
            const isExpanded = expandedServers.has(server.id)
            const transportType = transportTypes.find(t => t.value === server.transport_type)
            
            return (
              <Card key={server.id} className="overflow-hidden">
                <CardHeader className="p-4">
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => toggleExpanded(server.id)}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      {transportType?.icon}
                      <div className="flex-1">
                        <div className="font-medium">
                          {server.name || `MCP Server #${index + 1}`}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {transportType?.label} Transport
                        </div>
                      </div>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeMCPServer(server.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardHeader>

                {isExpanded && (
                  <CardContent className="space-y-4 border-t p-4">
                    {/* Transport Type */}
                    <div className="space-y-2">
                      <Label>Transport Type</Label>
                      <Select
                        value={server.transport_type}
                        onValueChange={(value: TransportType) => 
                          updateMCPServer(server.id, { transport_type: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {transportTypes.map(type => (
                            <SelectItem key={type.value} value={type.value}>
                              <div className="flex items-center gap-2">
                                {type.icon}
                                <div>
                                  <div className="font-medium">{type.label}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {type.description}
                                  </div>
                                </div>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* URL/Launch Command */}
                    <div className="space-y-2">
                      <Label>
                        {server.transport_type === "stdio" ? "Launch Command" : "URL"}
                      </Label>
                      <Input
                        placeholder={getUrlPlaceholder(server.transport_type)}
                        value={server.url}
                        onChange={(e) => updateMCPServer(server.id, { url: e.target.value })}
                      />
                    </div>

                    {/* Name (optional) */}
                    <div className="space-y-2">
                      <Label>Name (Optional)</Label>
                      <Input
                        placeholder="e.g., Notion MCP Server"
                        value={server.name || ""}
                        onChange={(e) => updateMCPServer(server.id, { name: e.target.value })}
                      />
                    </div>

                    {/* Authentication */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <Label htmlFor={`auth-${server.id}`}>Authentication Required</Label>
                        <Switch
                          id={`auth-${server.id}`}
                          checked={server.auth_required}
                          onCheckedChange={(checked) => 
                            updateMCPServer(server.id, { auth_required: checked })
                          }
                        />
                      </div>

                      {server.auth_required && (
                        <>
                          <div className="space-y-2">
                            <Label>Authentication Method</Label>
                            <Select
                              value={server.auth_method || "bearer_token"}
                              onValueChange={(value: AuthMethod) => 
                                updateMCPServer(server.id, { auth_method: value })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {authMethods.map(method => (
                                  <SelectItem key={method.value} value={method.value}>
                                    {method.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          {server.auth_method !== "none" && (
                            <div className="space-y-2">
                              <Label>
                                {server.auth_method === "bearer_token" ? "Bearer Token" : "API Key"}
                              </Label>
                              <Input
                                type="password"
                                placeholder="Enter token..."
                                value={server.auth_token || ""}
                                onChange={(e) => 
                                  updateMCPServer(server.id, { auth_token: e.target.value })
                                }
                              />
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </CardContent>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}