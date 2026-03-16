import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    // Debug logging
    console.log('API Route called')
    console.log('Headers:', Object.fromEntries(req.headers.entries()))
    
    // Get Clerk auth context
    let authResult;
    try {
      authResult = await auth()
      console.log('Auth result:', { userId: authResult.userId, orgId: authResult.orgId })
    } catch (authError) {
      console.error('Auth error:', authError)
      return NextResponse.json(
        { error: 'Authentication failed', details: String(authError) },
        { status: 401 }
      )
    }
    
    const { userId, orgId, sessionClaims } = authResult
    
    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized - No user found' },
        { status: 401 }
      )
    }

    if (!orgId) {
      return NextResponse.json(
        { error: 'No organization selected' },
        { status: 400 }
      )
    }

    // Parse request body
    const body = await req.json()

    // Prepare the request in the new backend format
    const backendRequest = {
      owner_id: orgId || userId,  // Use orgId when available, else userId
      agent_name: body.name,  // Backend handles collision detection
      agent_config: {
        model: body.model || "gemini-2.0-flash",
        system_prompt: body.systemPrompt || "You are a helpful assistant",
        tools: body.tools || [],
        response_format: body.responseFormat || "text",
        // Additional configuration from wizard
        temperature: body.temperature || 0.7,
        max_tokens: body.maxTokens || 1024,
        top_p: body.topP || 0.95
      },
      description: body.description || ""
    }

    // Determine backend URL - remove AGENT_GENERATOR_URL as frontend shouldn't call it directly
    const backendUrl = process.env.BACKEND_API_URL || process.env.BACKEND_URL || 'http://127.0.0.1:8000'
    const useMockData = process.env.USE_MOCK_DATA === 'true' && process.env.NODE_ENV === 'development'

    // In development with mock data enabled, return mock response
    if (useMockData) {
      const deploymentId = `deploy-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      const agentName = body.name
      
      // Simulate API delay
      if (process.env.MOCK_API_DELAY_MS) {
        await new Promise(resolve => setTimeout(resolve, parseInt(process.env.MOCK_API_DELAY_MS || '0')))
      }
      
      // Mock the backend deployment response
      const mockDeployment = {
        deployment_id: deploymentId,
        status: "pending",
        message: "Deployment started. Check status using deployment ID.",
        agent_name: agentName,
        requested_name: body.name
      }
      
      const agent = {
        id: agentName,
        name: agentName,
        displayName: body.name,
        description: body.description || "",
        status: 'deploying',
        deploymentId: deploymentId,
        deploymentStatus: 'pending',
        organizationId: orgId,
        createdBy: userId,
        createdAt: new Date().toISOString(),
        model: body.model || "gemini-2.0-flash",
        endpoint: null,
        metadata: {
          originalName: body.name,
          requestedName: body.name,
          tools: body.tools || [],
          responseFormat: body.responseFormat || "text"
        }
      }
      
      return NextResponse.json({
        success: true,
        agent,
        deployment: {
          id: deploymentId,
          status: "pending",
          message: "Deployment started. Check status using deployment ID."
        }
      })
    }

    // Call backend deployment endpoint
    const response = await fetch(
      `${backendUrl}/platform/deploy`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // API Gateway authentication
          ...(process.env.ADK_API_KEY && {
            'x-api-key': process.env.ADK_API_KEY
          })
        },
        body: JSON.stringify(backendRequest),
        // Extended timeout for agent deployment (5 minutes)
        signal: AbortSignal.timeout(parseInt(process.env.AGENT_CREATION_TIMEOUT_MS || '300000'))
      }
    )

    if (!response.ok) {
      const errorData = await response.text()
      console.error('Agent creation failed:', errorData)
      
      // Parse error if it's JSON
      let errorDetails
      try {
        errorDetails = JSON.parse(errorData)
      } catch {
        errorDetails = errorData
      }
      
      return NextResponse.json(
        { error: 'Failed to create agent', details: errorDetails },
        { status: response.status }
      )
    }

    const deploymentResponse = await response.json()

    // Backend returns deployment info, map to our expected format
    const agent = {
      id: deploymentResponse.agent_name,  // Use agent_name as ID
      name: deploymentResponse.agent_name,  // May include collision suffix
      displayName: body.name,  // Original requested name
      description: body.description || "",
      status: 'deploying',
      deploymentId: deploymentResponse.deployment_id,
      deploymentStatus: deploymentResponse.status,
      organizationId: orgId,
      createdBy: userId,
      createdAt: new Date().toISOString(),
      model: body.model || "gemini-2.0-flash",
      // Note: endpoint will be available after deployment completes
      endpoint: null,
      metadata: {
        originalName: body.name,
        requestedName: deploymentResponse.requested_name || body.name,
        tools: body.tools || [],
        responseFormat: body.responseFormat || "text"
      }
    }

    // Return deployment started response
    return NextResponse.json({
      success: true,
      agent,
      deployment: {
        id: deploymentResponse.deployment_id,
        status: deploymentResponse.status,
        message: deploymentResponse.message
      }
    })

  } catch (error) {
    console.error('Agent creation error:', error)
    
    // Handle timeout errors specifically
    if (error instanceof Error && error.name === 'AbortError') {
      return NextResponse.json(
        { 
          error: 'Agent creation timed out',
          message: 'The agent is being deployed. Please check back in a few minutes.',
          details: {
            service: 'frontend',
            phase: 'deployment',
            recovery_action: 'Check deployment status in a few minutes'
          }
        },
        { status: 504 }
      )
    }
    
    // Parse backend error response if available
    if (error instanceof Response) {
      try {
        const errorData = await error.json()
        return NextResponse.json(
          {
            error: errorData.error || 'Agent creation failed',
            message: errorData.message || 'Failed to create agent',
            details: errorData.details || {
              service: 'backend',
              phase: 'unknown',
              recovery_action: 'Please try again'
            }
          },
          { status: error.status }
        )
      } catch {
        // Couldn't parse error response
      }
    }
    
    return NextResponse.json(
      { 
        error: 'Internal server error', 
        message: error instanceof Error ? error.message : 'Unknown error',
        details: {
          service: 'frontend',
          phase: 'unknown',
          recovery_action: 'Please try again or contact support'
        }
      },
      { status: 500 }
    )
  }
}