"use client"

import { AgentGeneratorConfig, AgentType } from "@/types/agent-generator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

interface BasicTabProps {
  config: AgentGeneratorConfig
  updateConfig: (updates: Partial<AgentGeneratorConfig>) => void
  errors: Record<string, string>
}

const agentTypes: { value: AgentType; label: string; description: string; useCases: string[] }[] = [
  {
    value: "standalone",
    label: "Standalone",
    description: "Self-contained agent that operates independently",
    useCases: ["Personal assistants", "Data processors", "API integrations"]
  },
  {
    value: "worker",
    label: "Worker",
    description: "Specialized agent designed for delegation in multi-agent systems",
    useCases: ["Task specialists", "Service providers", "Tool wrappers"]
  },
  {
    value: "coordinator",
    label: "Coordinator",
    description: "Orchestrator that manages multiple worker agents",
    useCases: ["Complex workflows", "Multi-step processes", "Task distribution"]
  }
]

export function BasicTab({ config, updateConfig, errors }: BasicTabProps) {
  const handleCapabilitiesChange = (value: string) => {
    const capabilities = value
      .split(",")
      .map(cap => cap.trim())
      .filter(cap => cap.length > 0)
    updateConfig({ capabilities })
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">Basic Configuration</h3>
        <p className="text-sm text-muted-foreground">
          Configure the fundamental properties of your agent
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Agent Name */}
        <div className="space-y-2">
          <Label htmlFor="agent-name">Agent Name</Label>
          <Input
            id="agent-name"
            placeholder="my_awesome_agent"
            value={config.name}
            onChange={(e) => updateConfig({ name: e.target.value })}
            className={cn(errors.name && "border-red-500")}
          />
          <p className="text-xs text-muted-foreground">
            Lowercase, alphanumeric, underscores only
          </p>
          {errors.name && (
            <p className="text-xs text-red-500">{errors.name}</p>
          )}
        </div>

        {/* Agent Type */}
        <div className="space-y-2">
          <Label htmlFor="agent-type">Agent Type</Label>
          <Select
            value={config.type}
            onValueChange={(value: AgentType) => updateConfig({ type: value })}
          >
            <SelectTrigger id="agent-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {agentTypes.map(type => (
                <SelectItem key={type.value} value={type.value}>
                  <div className="space-y-1">
                    <div className="font-medium">{type.label}</div>
                    <div className="text-xs text-muted-foreground">
                      {type.description}
                    </div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex flex-wrap gap-1">
            {agentTypes.find(t => t.value === config.type)?.useCases.map(useCase => (
              <Badge key={useCase} variant="secondary" className="text-xs">
                {useCase}
              </Badge>
            ))}
          </div>
        </div>

        {/* Port */}
        <div className="space-y-2 lg:col-span-2">
          <Label htmlFor="port">Port (Optional)</Label>
          <Input
            id="port"
            type="number"
            placeholder="8001"
            value={config.port || ""}
            onChange={(e) => updateConfig({ port: e.target.value ? parseInt(e.target.value) : undefined })}
          />
          <p className="text-xs text-muted-foreground">
            Auto-assigned if not specified
          </p>
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          placeholder="Describe what your agent does..."
          value={config.description}
          onChange={(e) => updateConfig({ description: e.target.value })}
          className={cn("min-h-[100px]", errors.description && "border-red-500")}
        />
        {errors.description && (
          <p className="text-xs text-red-500">{errors.description}</p>
        )}
      </div>

      {/* Capabilities */}
      <div className="space-y-2">
        <Label htmlFor="capabilities">Capabilities</Label>
        <Input
          id="capabilities"
          placeholder="web-search, data-analysis, file-processing"
          value={config.capabilities?.join(", ") || ""}
          onChange={(e) => handleCapabilitiesChange(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          Comma-separated list of capabilities
        </p>
      </div>
    </div>
  )
}