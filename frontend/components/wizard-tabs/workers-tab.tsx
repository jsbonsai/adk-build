"use client"

import { useState } from "react"
import { AgentGeneratorConfig, WorkerAgent } from "@/types/agent-generator"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { 
  Plus, 
  Trash2, 
  Users,
  User,
  GitBranch
} from "lucide-react"
import { cn } from "@/lib/utils"

interface WorkersTabProps {
  config: AgentGeneratorConfig
  updateConfig: (updates: Partial<AgentGeneratorConfig>) => void
  errors: Record<string, string>
}

export function WorkersTab({ config, updateConfig, errors }: WorkersTabProps) {
  const [expandedWorkers, setExpandedWorkers] = useState<Set<string>>(new Set())

  if (config.type !== "coordinator") {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold">Worker Agents</h3>
          <p className="text-sm text-muted-foreground">
            Worker configuration is only available for coordinator-type agents
          </p>
        </div>
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Users className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-lg font-medium">Not applicable</p>
            <p className="text-sm text-muted-foreground">
              Change agent type to "Coordinator" to configure workers
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const addWorker = () => {
    const existingPorts = config.workers?.map(w => w.port) || []
    let nextPort = 8070
    while (existingPorts.includes(nextPort)) {
      nextPort++
    }

    const newWorker: WorkerAgent = {
      id: Date.now().toString(),
      name: `worker_${config.workers?.length || 0 + 1}`,
      port: nextPort
    }
    updateConfig({
      workers: [...(config.workers || []), newWorker]
    })
  }

  const updateWorker = (id: string, updates: Partial<WorkerAgent>) => {
    updateConfig({
      workers: config.workers?.map(worker =>
        worker.id === id ? { ...worker, ...updates } : worker
      )
    })
  }

  const removeWorker = (id: string) => {
    updateConfig({
      workers: config.workers?.filter(worker => worker.id !== id)
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Worker Agents</h3>
          <p className="text-sm text-muted-foreground">
            Configure worker agents for coordinator-type agents
          </p>
        </div>
        <Button onClick={addWorker} size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Add Worker
        </Button>
      </div>

      {errors.workers && (
        <div className="rounded-md bg-red-900/20 p-3 text-sm text-red-400">
          {errors.workers}
        </div>
      )}

      {(!config.workers || config.workers.length === 0) ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Users className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-lg font-medium">No worker agents configured</p>
            <p className="text-sm text-muted-foreground">
              Add worker agents to create a multi-agent system
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Agent Architecture Visualization */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4" />
                <h4 className="font-medium">Agent Architecture</h4>
              </div>
            </CardHeader>
            <CardContent className="flex justify-center py-6">
              <div className="flex flex-col items-center gap-4">
                {/* Coordinator */}
                <Card className="w-48 border-primary">
                  <CardContent className="flex flex-col items-center py-4">
                    <Users className="mb-2 h-8 w-8 text-primary" />
                    <p className="font-medium">Coordinator Agent</p>
                    <p className="text-xs text-muted-foreground">{config.name || "Coordinator"}</p>
                  </CardContent>
                </Card>

                {/* Connection lines */}
                <div className="flex items-center gap-8">
                  {config.workers.slice(0, 3).map((_, index) => (
                    <div key={index} className="h-8 w-px bg-border" />
                  ))}
                </div>

                {/* Workers */}
                <div className="flex gap-4">
                  {config.workers.slice(0, 3).map(worker => (
                    <Card key={worker.id} className="w-32">
                      <CardContent className="flex flex-col items-center py-3">
                        <User className="mb-1 h-6 w-6 text-blue-500" />
                        <p className="text-sm font-medium">{worker.name}</p>
                        <p className="text-xs text-muted-foreground">Worker Agent</p>
                      </CardContent>
                    </Card>
                  ))}
                  {config.workers.length > 3 && (
                    <Card className="w-32 border-dashed">
                      <CardContent className="flex flex-col items-center justify-center py-3">
                        <p className="text-sm text-muted-foreground">
                          +{config.workers.length - 3} more
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Worker Configuration */}
          <div className="space-y-4">
            <h4 className="font-medium">Worker Configuration</h4>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="h-4 w-4" />
              <span>{config.workers.length} Worker Agent{config.workers.length > 1 ? 's' : ''} Configured</span>
            </div>

            {config.workers.map((worker, index) => (
              <Card key={worker.id}>
                <CardHeader className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <User className="h-4 w-4" />
                      <span className="font-medium">Worker #{index + 1}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeWorker(worker.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 border-t p-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label>Worker Name</Label>
                    <Input
                      placeholder="worker_name"
                      value={worker.name}
                      onChange={(e) => updateWorker(worker.id, { name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>A2A URL (Optional)</Label>
                    <Input
                      placeholder="http://worker-agent:8002"
                      value={worker.a2a_url || ""}
                      onChange={(e) => updateWorker(worker.id, { a2a_url: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Port (Optional)</Label>
                    <Input
                      type="number"
                      placeholder="8070"
                      value={worker.port}
                      onChange={(e) => updateWorker(worker.id, { 
                        port: e.target.value ? parseInt(e.target.value) : 8070 
                      })}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}