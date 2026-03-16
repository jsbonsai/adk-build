import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    // Parse request body
    const body = await req.json()

    // For free tier generation, we don't require authentication
    // Just need basic agent configuration
    const generatorRequest = {
      agent_name: body.name,
      agent_config: {
        model: body.model || "gemini-2.0-flash",
        system_prompt: body.systemPrompt || "You are a helpful assistant",
        tools: body.tools || [],
        response_format: body.responseFormat || "text",
        temperature: body.temperature || 0.7,
        max_tokens: body.maxTokens || 1024,
        top_p: body.topP || 0.95
      },
      description: body.description || "",
      // Optional organization ID for tracking (not required)
      owner_id: body.organizationId || "anonymous"
    }

    // Call generator service directly
    // TODO: Switch to https://api.adk.build when ready
    const generatorUrl = process.env.AGENT_GENERATOR_URL || process.env.API_BASE_URL || 'https://agent-generator-service-506565706495.us-central1.run.app'
    const generatorApiKey = process.env.GENERATOR_API_KEY || process.env.ADK_API_KEY
    
    if (!generatorApiKey) {
      return NextResponse.json(
        { error: 'Generator API key not configured' },
        { status: 500 }
      )
    }

    // For development/mock mode
    const useMockData = process.env.USE_MOCK_DATA === 'true' && process.env.NODE_ENV === 'development'
    
    if (useMockData) {
      // Simulate API delay
      if (process.env.MOCK_API_DELAY_MS) {
        await new Promise(resolve => setTimeout(resolve, parseInt(process.env.MOCK_API_DELAY_MS || '0')))
      }
      
      // Mock generator response
      const mockResponse = {
        success: true,
        agent_id: `agent-${Date.now()}`,
        agent_name: body.name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
        package: {
          download_url: `https://storage.googleapis.com/adk-agent-packages/mock-${body.name}.zip`,
          format: 'zip',
          size_bytes: 1048576, // 1MB
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 hours
        },
        dockerfile_url: `https://storage.googleapis.com/adk-agent-packages/mock-${body.name}.dockerfile`,
        config: generatorRequest.agent_config
      }
      
      return NextResponse.json(mockResponse)
    }

    // Call generator service
    const response = await fetch(
      `${generatorUrl}/api/v1/agents/generate/frontend`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': generatorApiKey,
          // Optional org ID for tracking
          ...(body.organizationId && {
            'x-org-id': body.organizationId
          })
        },
        body: JSON.stringify(generatorRequest),
        // Timeout for generation (2 minutes)
        signal: AbortSignal.timeout(parseInt(process.env.GENERATION_TIMEOUT_MS || '120000'))
      }
    )

    if (!response.ok) {
      const errorData = await response.text()
      console.error('Agent generation failed:', errorData)
      
      // Parse error if it's JSON
      let errorDetails
      try {
        errorDetails = JSON.parse(errorData)
      } catch {
        errorDetails = { message: errorData }
      }
      
      // Handle rate limiting
      if (response.status === 429) {
        return NextResponse.json(
          { 
            error: 'Rate limit exceeded', 
            message: 'You have reached the free tier limit. Please try again later or upgrade to a paid plan.',
            details: errorDetails 
          },
          { status: 429 }
        )
      }
      
      return NextResponse.json(
        { error: 'Failed to generate agent', details: errorDetails },
        { status: response.status }
      )
    }

    const generatorResponse = await response.json()

    // Return the generated agent package info
    return NextResponse.json({
      success: true,
      agentId: generatorResponse.agent_id,
      agentName: generatorResponse.agent_name,
      package: {
        downloadUrl: generatorResponse.package.download_url,
        dockerfileUrl: generatorResponse.dockerfile_url,
        format: generatorResponse.package.format,
        sizeBytes: generatorResponse.package.size_bytes,
        expiresAt: generatorResponse.package.expires_at
      },
      config: generatorResponse.config,
      // Include deployment option info
      deploymentOption: {
        available: true,
        requiresAuth: true,
        endpoint: 'https://agent.adk.build/your-agent',
        pricing: 'Free tier includes 10,000 API calls/month'
      }
    })

  } catch (error) {
    console.error('Agent generation error:', error)
    
    // Handle timeout errors
    if (error instanceof Error && error.name === 'AbortError') {
      return NextResponse.json(
        { 
          error: 'Generation timed out',
          message: 'Agent generation is taking longer than expected. Please try again.',
        },
        { status: 504 }
      )
    }
    
    return NextResponse.json(
      { 
        error: 'Internal server error', 
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}