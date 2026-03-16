"use client"

import { AgentTemplate } from "@/types/agent-generator"
import { Button } from "@/components/ui/button"
import { GlassCard, GlassCardContent, GlassCardDescription, GlassCardHeader, GlassCardTitle } from "@/components/ui/glass-card"
import { Badge } from "@/components/ui/badge"
import { 
  FileSearch, 
  Calendar, 
  Database, 
  Globe, 
  MessageSquare, 
  FileText,
  Code,
  Briefcase,
  Brain,
  Zap
} from "lucide-react"

const templates: AgentTemplate[] = [
  {
    id: "doc-assistant",
    name: "Documentation Assistant",
    description: "Search and analyze documentation with context-aware responses",
    category: "Personal Assistants",
    icon: "FileSearch",
    config: {
      type: "standalone",
      description: "An AI assistant that searches and analyzes documentation to provide context-aware responses",
      capabilities: ["documentation-search", "context-analysis", "question-answering"],
      system_prompt: "You are a helpful documentation assistant that specializes in searching and analyzing technical documentation...",
      mcp_servers: [{
        id: "1",
        url: "npx -y @upstash/context7-mcp",
        transport_type: "stdio",
        auth_required: false,
        name: "Context MCP"
      }]
    }
  },
  {
    id: "calendar-manager",
    name: "Calendar Manager",
    description: "Manage calendar events and scheduling with Google Calendar integration",
    category: "Personal Assistants",
    icon: "Calendar",
    config: {
      type: "worker",
      description: "A worker agent that manages calendar events and scheduling through Google Calendar",
      capabilities: ["calendar-management", "event-scheduling", "availability-checking"],
      mcp_servers: [{
        id: "1",
        url: "https://mcp.composio.dev/composio/server/calendar/mcp",
        transport_type: "http",
        auth_required: true,
        auth_method: "bearer_token",
        name: "Google Calendar MCP"
      }]
    }
  },
  {
    id: "data-processor",
    name: "Data Processor",
    description: "Process and analyze data from various sources with SQL capabilities",
    category: "Data Processors",
    icon: "Database",
    config: {
      type: "standalone",
      description: "An agent that processes and analyzes data from various sources including databases",
      capabilities: ["data-analysis", "sql-querying", "data-transformation"],
      mcp_servers: [{
        id: "1",
        url: "npx -y @upstash/sqlite-mcp",
        transport_type: "stdio",
        auth_required: false,
        name: "SQLite MCP"
      }]
    }
  },
  {
    id: "web-researcher",
    name: "Web Researcher",
    description: "Research topics across the web and compile comprehensive reports",
    category: "API Integrations",
    icon: "Globe",
    config: {
      type: "standalone",
      description: "An AI researcher that searches the web and compiles comprehensive reports on any topic",
      capabilities: ["web-search", "data-analysis", "report-generation"],
      system_prompt: "You are an expert web researcher that finds and analyzes information from across the internet..."
    }
  },
  {
    id: "trip-planner",
    name: "Trip Planning Coordinator",
    description: "Coordinate travel planning with calendar, weather, and booking agents",
    category: "Multi-Agent Systems",
    icon: "Briefcase",
    config: {
      type: "coordinator",
      description: "A coordinator agent that manages trip planning by delegating to specialized worker agents",
      capabilities: ["trip-planning", "coordination", "multi-agent-orchestration"],
      workers: [
        { id: "1", name: "calendar_worker", port: 8070 },
        { id: "2", name: "weather_worker", port: 8071 },
        { id: "3", name: "booking_worker", port: 8072 }
      ]
    }
  },
  {
    id: "code-assistant",
    name: "Code Assistant",
    description: "Help with coding tasks, debugging, and code analysis",
    category: "Development Tools",
    icon: "Code",
    config: {
      type: "standalone",
      description: "An AI assistant that helps with coding tasks, debugging, and code analysis",
      capabilities: ["code-generation", "debugging", "code-review", "refactoring"],
      system_prompt: "You are an expert programming assistant that helps developers with coding tasks..."
    }
  }
]

const categoryIcons: Record<string, React.ReactNode> = {
  "Personal Assistants": <MessageSquare className="h-4 w-4" />,
  "Data Processors": <Database className="h-4 w-4" />,
  "API Integrations": <Zap className="h-4 w-4" />,
  "Multi-Agent Systems": <Brain className="h-4 w-4" />,
  "Development Tools": <Code className="h-4 w-4" />
}

const iconComponents: Record<string, React.ComponentType<{ className?: string }>> = {
  FileSearch,
  Calendar,
  Database,
  Globe,
  MessageSquare,
  FileText,
  Code,
  Briefcase,
  Brain,
  Zap
}

interface TemplatesTabProps {
  onSelectTemplate: (template: AgentTemplate) => void
}

export function TemplatesTab({ onSelectTemplate }: TemplatesTabProps) {
  const categories = Array.from(new Set(templates.map(t => t.category)))

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">Agent Templates</h3>
        <p className="text-sm text-muted-foreground">
          Start with a pre-configured template or build from scratch
        </p>
      </div>

      <div className="space-y-8">
        {categories.map(category => (
          <div key={category}>
            <div className="mb-4 flex items-center gap-2">
              {categoryIcons[category]}
              <h4 className="font-medium">{category}</h4>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {templates
                .filter(t => t.category === category)
                .map(template => {
                  const IconComponent = iconComponents[template.icon || "FileText"]
                  return (
                    <GlassCard
                      key={template.id}
                      className="cursor-pointer glass-hover"
                      onClick={() => onSelectTemplate(template)}
                    >
                      <GlassCardHeader>
                        <div className="flex items-start justify-between">
                          <IconComponent className="h-8 w-8 text-primary" />
                          <Badge variant="secondary" className="text-xs">
                            {template.config.type}
                          </Badge>
                        </div>
                        <GlassCardTitle className="text-base">{template.name}</GlassCardTitle>
                        <GlassCardDescription className="text-sm">
                          {template.description}
                        </GlassCardDescription>
                      </GlassCardHeader>
                      <GlassCardContent>
                        <div className="flex flex-wrap gap-1">
                          {template.config.capabilities?.slice(0, 3).map(cap => (
                            <Badge key={cap} variant="outline" className="text-xs">
                              {cap}
                            </Badge>
                          ))}
                          {template.config.capabilities && template.config.capabilities.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{template.config.capabilities.length - 3} more
                            </Badge>
                          )}
                        </div>
                      </GlassCardContent>
                    </GlassCard>
                  )
                })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-center pt-6">
        <Button
          variant="glass"
          onClick={() => onSelectTemplate({
            id: "blank",
            name: "Blank Agent",
            description: "Start from scratch",
            category: "Custom",
            config: {}
          })}
        >
          Start from Scratch
        </Button>
      </div>
    </div>
  )
}