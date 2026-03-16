"use client"

import { AgentGeneratorConfig } from "@/types/agent-generator"
import { Label } from "@/components/ui/label"
import dynamic from "next/dynamic"

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[400px] items-center justify-center rounded-md border border-gray-800 bg-gray-900">
      <p className="text-sm text-muted-foreground">Loading editor...</p>
    </div>
  ),
})

interface PromptTabProps {
  config: AgentGeneratorConfig
  updateConfig: (updates: Partial<AgentGeneratorConfig>) => void
}

const defaultPrompt = `You are a helpful AI assistant that specializes in...

Your primary responsibilities include:
1. 
2. 
3. 

Guidelines:
- Always be helpful and professional
- Provide accurate and detailed responses
- Ask for clarification when needed
- Respect user privacy and data

Remember to:
- Think step by step
- Explain your reasoning when appropriate
- Admit when you don't know something`

export function PromptTab({ config, updateConfig }: PromptTabProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">Agent Instructions</h3>
        <p className="text-sm text-muted-foreground">
          Define how your agent should behave and respond
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="system-prompt">System Instructions</Label>
        <div className="overflow-hidden rounded-md border border-gray-800">
          <MonacoEditor
            height="400px"
            defaultLanguage="markdown"
            theme="vs-dark"
            value={config.system_prompt || defaultPrompt}
            onChange={(value) => updateConfig({ system_prompt: value || "" })}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              lineNumbers: "off",
              wordWrap: "on",
              padding: { top: 16, bottom: 16 },
              scrollBeyondLastLine: false,
              renderLineHighlight: "none",
              overviewRulerLanes: 0,
              hideCursorInOverviewRuler: true,
              overviewRulerBorder: false,
              scrollbar: {
                vertical: "auto",
                horizontal: "hidden",
                verticalScrollbarSize: 10,
              },
            }}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Define the agent's personality, expertise, and behavioral guidelines
        </p>
      </div>
    </div>
  )
}