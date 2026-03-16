"use client"

import { useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
  PlayCircle
} from "lucide-react"
import { AgentDetailsModal } from "@/components/agent-details-modal"
import { AgentCreationWizard } from "@/components/agent-creation-wizard"

interface Agent {
  id: string
  name: string
  description: string
  status: "active" | "inactive" | "deploying" | "error"
  created: string
  lastDeployed: string
  requests: number
  model: string
}

export default function AgentsPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [showWizard, setShowWizard] = useState(false)
  
  // Mock data - replace with real API
  const agents: Agent[] = [
    {
      id: "1",
      name: "customer-support-agent",
      description: "Handles customer inquiries and provides support",
      status: "active",
      created: "2024-01-15",
      lastDeployed: "2024-01-20",
      requests: 543,
      model: "gemini-2.0-flash"
    },
    {
      id: "2", 
      name: "data-analysis-agent",
      description: "Analyzes data and generates insights",
      status: "active",
      created: "2024-01-10",
      lastDeployed: "2024-01-18",
      requests: 291,
      model: "gemini-2.0-flash"
    },
    {
      id: "3",
      name: "test-agent",
      description: "Test agent for development",
      status: "inactive",
      created: "2024-01-05",
      lastDeployed: "2024-01-05",
      requests: 12,
      model: "gemini-2.0-flash"
    }
  ]

  const filteredAgents = agents.filter(agent => 
    agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    agent.description.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getStatusColor = (status: Agent["status"]) => {
    switch (status) {
      case "active": return "default"
      case "inactive": return "secondary"
      case "deploying": return "outline"
      case "error": return "destructive"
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
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground z-10" />
        <Input
          placeholder="Search agents..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 glass border-white/10 bg-white/5 backdrop-blur-md"
        />
      </div>

      {/* Agents Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredAgents.map((agent) => (
          <Card key={agent.id} className="glass glass-hover">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-10 w-10 rounded-lg glass flex items-center justify-center">
                    <Bot className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{agent.name}</CardTitle>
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
                    <DropdownMenuItem className="text-red-600">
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
              </div>
              <div className="mt-4 flex gap-2">
                <Button 
                  variant="glass" 
                  size="sm" 
                  className="flex-1"
                  onClick={() => {
                    setSelectedAgent(agent)
                    setModalOpen(true)
                  }}
                >
                  View Details
                </Button>
                <Button size="sm" className="flex-1 glass-primary" asChild>
                  <Link href={`/dashboard/agents/${agent.id}/playground`}>
                    <PlayCircle className="mr-2 h-4 w-4" />
                    Chat
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredAgents.length === 0 && (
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