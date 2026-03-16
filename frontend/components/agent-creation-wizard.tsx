"use client"

import { useState } from "react"
import React from "react"
import { useRouter } from "next/navigation"
import { useOrganization } from "@clerk/nextjs"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { 
  X, 
  Package, 
  FileText, 
  Code, 
  Server, 
  Users, 
  Rocket,
  Loader2,
  AlertCircle
} from "lucide-react"
import { AgentGeneratorConfig, AgentTemplate } from "@/types/agent-generator"
import { TemplatesTab } from "./wizard-tabs/templates-tab"
import { BasicTab } from "./wizard-tabs/basic-tab"
import { PromptTab } from "./wizard-tabs/prompt-tab"
import { MCPServersTab } from "./wizard-tabs/mcp-servers-tab"
import { WorkersTab } from "./wizard-tabs/workers-tab"
import { cn } from "@/lib/utils"
import { AgentExportDialog } from "./agent-export-dialog"
import { useAuth } from "@clerk/nextjs"
import { toast } from 'sonner'
import { agentAPI } from '@/lib/api-client'

interface AgentCreationWizardProps {
  onClose: () => void
}

export function AgentCreationWizard({ onClose }: AgentCreationWizardProps) {
  const router = useRouter()
  const { organization } = useOrganization()
  const { isSignedIn } = useAuth()
  const [activeTab, setActiveTab] = useState("templates")
  const [isValidating, setIsValidating] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isLiveAPI, setIsLiveAPI] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [showExportDialog, setShowExportDialog] = useState(false)
  const [generatedAgent, setGeneratedAgent] = useState<any>(null)
  
  // Wizard state
  const [config, setConfig] = useState<AgentGeneratorConfig>({
    name: "",
    type: "standalone",
    description: "",
    export_format: "python",
    adk_version: "1.6.1",
    include_fixed_a2a_client: true,
    auto_setup_environment: false,
    ready_to_run: true,
    mcp_servers: [],
    workers: []
  })

  const updateConfig = (updates: Partial<AgentGeneratorConfig>) => {
    setConfig(prev => ({ ...prev, ...updates }))
    // Clear errors for updated fields
    const errorKeys = Object.keys(updates)
    setErrors(prev => {
      const newErrors = { ...prev }
      errorKeys.forEach(key => delete newErrors[key])
      return newErrors
    })
  }

  const selectTemplate = (template: AgentTemplate) => {
    setConfig(prev => ({
      ...prev,
      ...template.config,
      name: prev.name || "", // Preserve user's name if already entered
    }))
    setActiveTab("basic")
  }

  const validateConfig = async () => {
    setIsValidating(true)
    setErrors({})
    
    try {
      // Client-side validation
      const newErrors: Record<string, string> = {}
      
      if (!config.name) {
        newErrors.name = "Agent name is required"
      } else if (!/^[a-z0-9_]+$/.test(config.name)) {
        newErrors.name = "Name must be lowercase, alphanumeric, underscores only"
      }
      
      if (!config.description) {
        newErrors.description = "Description is required"
      }
      
      if (config.type === "coordinator" && (!config.workers || config.workers.length === 0)) {
        newErrors.workers = "Coordinator agents must have at least one worker"
      }
      
      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors)
        // Switch to first tab with error
        if (newErrors.name || newErrors.description) setActiveTab("basic")
        else if (newErrors.workers) setActiveTab("workers")
        return false
      }
      
      // API validation if live mode is enabled
      if (isLiveAPI) {
        const response = await fetch("/api/agents/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config)
        })
        
        if (!response.ok) {
          const data = await response.json()
          if (data.errors) {
            setErrors(data.errors)
            return false
          }
        }
      }
      
      return true
    } finally {
      setIsValidating(false)
    }
  }

  const generateAgent = async () => {
    const isValid = await validateConfig()
    if (!isValid) return
    
    setIsGenerating(true)
    
    try {
      // Transform wizard config to API format
      const apiConfig = {
        name: config.name,
        description: config.description,
        model: "gemini-2.0-flash",
        systemPrompt: config.system_prompt || "You are a helpful assistant",
        tools: config.mcp_servers?.map(s => s.name).filter(Boolean) as string[] || [],
        temperature: 0.7,
        maxTokens: 1024,
        topP: 0.95,
        organizationId: organization?.id || ""
      }
      
      // Call backend directly (no Next.js API route needed)
      const data = await agentAPI.generateAgent(apiConfig)
      
      // Log the full response for debugging
      console.log('Agent generation response:', data)
      
      // Store the generated agent data
      setGeneratedAgent(data)
      
      // Show the export dialog
      setShowExportDialog(true)
      
      // Show success notification
      toast.success('Agent generated successfully!')
    } catch (error: unknown) {
      console.error("Failed to generate agent:", error)
      
      // Handle different error types
      if ((error as any).status === 429) {
        setErrors({ general: "You've reached the free tier limit. Please try again later or sign up for more." })
      } else {
        setErrors({ general: (error as any).message || "Failed to generate agent. Please try again." })
      }
    } finally {
      setIsGenerating(false)
    }
  }

  // Deployment is now handled through the export dialog after generation

  // Deploy tab events are now handled after generation

  const tabs = [
    { id: "templates", label: "Templates", icon: Package },
    { id: "basic", label: "Basic", icon: FileText },
    { id: "prompt", label: "Prompt", icon: Code },
    { id: "mcp-servers", label: "MCP Servers", icon: Server },
    { id: "workers", label: "Workers", icon: Users, disabled: config.type !== "coordinator" }
  ]

  return (
    <div className="fixed inset-0 z-50">
      <div className="h-full w-full overflow-hidden">
        <div className="h-full glass-strong backdrop-blur-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
            <div className="flex items-center gap-3">
              <Package className="h-6 w-6" />
              <div>
                <h2 className="text-xl font-semibold">Create New Agent</h2>
                <p className="text-xs text-muted-foreground">Free • No sign-up required</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Button
                variant={isLiveAPI ? "default" : "outline"}
                size="sm"
                onClick={() => setIsLiveAPI(!isLiveAPI)}
              >
                {isLiveAPI ? "Live API" : "Offline Mode"}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                disabled={isGenerating}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {/* Content */}
          <div className="flex h-[calc(100%-4rem)] flex-col">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex h-full flex-col">
              <TabsList className="mx-6 mt-6 grid w-auto grid-cols-6 glass border-white/10">
                {tabs.map(tab => (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    disabled={tab.disabled}
                    className={cn(
                      "flex items-center gap-2",
                      tab.disabled && "opacity-50"
                    )}
                  >
                    <tab.icon className="h-4 w-4" />
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>

              {/* Error display */}
              {errors.general && (
                <div className="mx-6 mt-4 flex items-center gap-2 rounded-md bg-red-900/20 p-3 text-sm text-red-400">
                  <AlertCircle className="h-4 w-4" />
                  {errors.general}
                </div>
              )}

              {/* Tab content */}
              <div className="flex-1 overflow-y-auto px-6 py-6">
                <TabsContent value="templates" className="m-0">
                  <TemplatesTab onSelectTemplate={selectTemplate} />
                </TabsContent>
                
                <TabsContent value="basic" className="m-0">
                  <BasicTab config={config} updateConfig={updateConfig} errors={errors} />
                </TabsContent>
                
                <TabsContent value="prompt" className="m-0">
                  <PromptTab config={config} updateConfig={updateConfig} />
                </TabsContent>
                
                <TabsContent value="mcp-servers" className="m-0">
                  <MCPServersTab config={config} updateConfig={updateConfig} />
                </TabsContent>
                
                <TabsContent value="workers" className="m-0">
                  <WorkersTab config={config} updateConfig={updateConfig} errors={errors} />
                </TabsContent>
                
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-white/10 px-6 py-4">
                <Button
                  variant="glass"
                  onClick={onClose}
                  disabled={isGenerating}
                >
                  Cancel
                </Button>
                <div className="flex gap-3">
                  <Button
                    variant="glass"
                    onClick={validateConfig}
                    disabled={isValidating || isGenerating}
                  >
                    {isValidating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Validating...
                      </>
                    ) : (
                      "Validate"
                    )}
                  </Button>
                  <Button
                    variant="glass-primary"
                    onClick={generateAgent}
                    disabled={isGenerating || isValidating}
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Rocket className="mr-2 h-4 w-4" />
                        Generate Agent
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </Tabs>
          </div>
        </div>
      </div>
      
      {/* Export Dialog */}
      {generatedAgent && (
        <AgentExportDialog
          open={showExportDialog}
          onClose={() => {
            setShowExportDialog(false)
            onClose()
          }}
          agentData={generatedAgent}
        />
      )}
    </div>
  )
}