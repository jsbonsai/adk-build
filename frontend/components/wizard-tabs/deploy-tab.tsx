"use client"

import { AgentGeneratorConfig, ExportFormat } from "@/types/agent-generator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent } from "@/components/ui/card"
import { 
  Package, 
  Container, 
  Key,
  Settings,
  AlertCircle,
  Globe,
  Zap,
  Shield,
  Rocket
} from "lucide-react"

interface DeployTabProps {
  config: AgentGeneratorConfig
  updateConfig: (updates: Partial<AgentGeneratorConfig>) => void
}

const exportFormats: { value: ExportFormat; label: string; description: string; icon: React.ReactNode }[] = [
  {
    value: "python",
    label: "Standard Python Package",
    description: "Python package ready for local development",
    icon: <Package className="h-4 w-4" />
  },
  {
    value: "docker",
    label: "Docker Container",
    description: "Containerized agent with Docker Compose configuration",
    icon: <Container className="h-4 w-4" />
  }
]

const adkVersions = [
  { value: "1.6.1", label: "1.6.1 (Recommended)" },
  { value: "1.4.1", label: "1.4.1" }
]

export function DeployTab({ config, updateConfig }: DeployTabProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Main Configuration */}
      <div className="space-y-6 lg:col-span-2">
      <div>
        <h3 className="text-lg font-semibold">Deployment Configuration</h3>
        <p className="text-sm text-muted-foreground">
          Configure how your agent will be packaged and deployed
        </p>
      </div>

      {/* Export Format */}
      <div className="space-y-2">
        <Label>Export Format</Label>
        <Select
          value={config.export_format}
          onValueChange={(value: ExportFormat) => updateConfig({ export_format: value })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {exportFormats.map(format => (
              <SelectItem key={format.value} value={format.value}>
                <div className="flex items-center gap-2">
                  {format.icon}
                  <div>
                    <div className="font-medium">{format.label}</div>
                    <div className="text-xs text-muted-foreground">
                      {format.description}
                    </div>
                  </div>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ADK Version */}
      <div className="space-y-2">
        <Label>ADK Version</Label>
        <Select
          value={config.adk_version}
          onValueChange={(value) => updateConfig({ adk_version: value })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {adkVersions.map(version => (
              <SelectItem key={version.value} value={version.value}>
                {version.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Configuration Options */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="fixed-a2a">Include Fixed A2A Client</Label>
            <p className="text-sm text-muted-foreground">
              Include fixed RemoteA2aAgent for better delegation support
            </p>
          </div>
          <Switch
            id="fixed-a2a"
            checked={config.include_fixed_a2a_client}
            onCheckedChange={(checked) => updateConfig({ include_fixed_a2a_client: checked })}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="auto-setup">Auto Setup Environment</Label>
            <p className="text-sm text-muted-foreground">
              Automatically install dependencies and set up virtual environment
            </p>
          </div>
          <Switch
            id="auto-setup"
            checked={config.auto_setup_environment}
            onCheckedChange={(checked) => updateConfig({ auto_setup_environment: checked })}
          />
        </div>
      </div>

      {/* API Keys */}
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-center gap-2">
            <Key className="h-4 w-4" />
            <h4 className="font-medium">API Keys (Optional)</h4>
          </div>
          
          <div className="rounded-md bg-amber-900/20 p-3">
            <div className="flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
              <p className="text-sm text-amber-400">
                API keys entered here will be included in the generated agent's environment configuration. 
                For security, consider setting these as environment variables instead.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="google-api-key">Google API Key</Label>
              <Input
                id="google-api-key"
                type="password"
                placeholder="your-google-api-key"
                value={config.google_api_key || ""}
                onChange={(e) => updateConfig({ google_api_key: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="anthropic-api-key">Anthropic API Key</Label>
              <Input
                id="anthropic-api-key"
                type="password"
                placeholder="your-anthropic-api-key"
                value={config.anthropic_api_key || ""}
                onChange={(e) => updateConfig({ anthropic_api_key: e.target.value })}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>

      {/* Deploy to adk.build Hero Section */}
      <div className="lg:col-span-1">
        <Card className="border-primary/50 bg-gradient-to-br from-gray-900 to-gray-950 h-full">
          <CardContent className="p-6 flex flex-col h-full">
            <div className="flex items-center gap-2 mb-4">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Rocket className="h-5 w-5 text-primary" />
              </div>
              <h3 className="text-lg font-semibold">Deploy to adk.build</h3>
            </div>
            
            <p className="text-sm text-muted-foreground mb-6">
              Instantly deploy your agent and start chatting. Get a dedicated HTTPS endpoint you can integrate anywhere.
            </p>

            <div className="space-y-4 flex-1">
              <div className="flex items-start gap-3">
                <Globe className="h-4 w-4 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Public API Endpoint</p>
                  <p className="text-xs text-muted-foreground">
                    https://agent.adk.build/{config.name || "your-agent"}
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <Zap className="h-4 w-4 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Instant Deployment</p>
                  <p className="text-xs text-muted-foreground">
                    Zero configuration required. Live in seconds.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <Shield className="h-4 w-4 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Secure & Scalable</p>
                  <p className="text-xs text-muted-foreground">
                    Built-in authentication and auto-scaling.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              <button 
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90 py-3 px-4 rounded-md font-medium flex items-center justify-center gap-2 transition-colors"
                type="button"
                onClick={() => {
                  // This will be handled by the parent component
                  const deployEvent = new CustomEvent('deploy-to-adk', { 
                    detail: { config },
                    bubbles: true 
                  })
                  window.dispatchEvent(deployEvent)
                }}
              >
                <Rocket className="h-4 w-4" />
                Deploy to adk.build
              </button>
              
              <p className="text-xs text-center text-muted-foreground">
                Free tier includes 10,000 API calls/month
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}