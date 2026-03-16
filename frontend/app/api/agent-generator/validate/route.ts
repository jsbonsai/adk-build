import { NextRequest, NextResponse } from "next/server"
import { AgentGeneratorConfig } from "@/types/agent-generator"

// Mock validation endpoint - replace with actual API call
export async function POST(request: NextRequest) {
  try {
    const config: AgentGeneratorConfig = await request.json()
    
    // In production, forward to your generator API:
    // const response = await fetch(`${process.env.GENERATOR_API_URL}/api/v1/agents/validate`, {
    //   method: "POST",
    //   headers: {
    //     "Content-Type": "application/json",
    //     "X-API-Key": process.env.GENERATOR_API_KEY || ""
    //   },
    //   body: JSON.stringify(config)
    // })
    
    // Mock validation logic
    const errors: Record<string, string> = {}
    
    if (!config.name || config.name.length < 3) {
      errors.name = "Agent name must be at least 3 characters"
    }
    
    if (!config.description || config.description.length < 10) {
      errors.description = "Description must be at least 10 characters"
    }
    
    if (config.type === "coordinator" && (!config.workers || config.workers.length === 0)) {
      errors.workers = "Coordinator agents must have at least one worker"
    }
    
    if (Object.keys(errors).length > 0) {
      return NextResponse.json({ errors }, { status: 400 })
    }
    
    return NextResponse.json({ valid: true })
  } catch (error) {
    console.error("Validation error:", error)
    return NextResponse.json(
      { error: "Failed to validate configuration" },
      { status: 500 }
    )
  }
}