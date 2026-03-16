import { NextRequest, NextResponse } from 'next/server'

// Temporary status checking - will be replaced when backend endpoint is ready
// For now, we'll simulate status progression or return pending

interface DeploymentStatus {
  deployment_id: string
  status: 'pending' | 'deploying' | 'deployed' | 'failed'
  agent_name?: string
  owner_id?: string
  engine_id?: string  // Only when deployed
  resource_name?: string  // Only when deployed
  error?: { message: string } | null
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ deploymentId: string }> }
) {
  try {
    const { deploymentId } = await params

    // Check if the backend status endpoint is available
    const statusEndpointUrl = process.env.DEPLOYMENT_STATUS_URL || 
      `https://adk-agents-gateway-1eo59pzz.uc.gateway.dev/api/v1/deployments/${deploymentId}`
    
    // For development/mock mode
    const useMockData = process.env.USE_MOCK_DATA === 'true' && process.env.NODE_ENV === 'development'
    
    if (useMockData) {
      // Simulate deployment progression based on time
      const deploymentTime = parseInt(deploymentId.split('-')[1] || '0', 36)
      const currentTime = Date.now()
      const elapsedMs = currentTime - deploymentTime
      
      let status: DeploymentStatus['status'] = 'pending'
      let engine_id: string | undefined
      
      if (elapsedMs < 10000) {
        status = 'pending'
      } else if (elapsedMs < 30000) {
        status = 'deploying'
      } else if (elapsedMs < 180000) {
        status = 'deployed'
        engine_id = '1689122539147624448'  // Mock engine ID
      } else {
        status = 'deployed'  // Stay deployed
        engine_id = '1689122539147624448'
      }
      
      const mockStatus: DeploymentStatus = {
        deployment_id: deploymentId,
        status,
        agent_name: 'test_agent',
        owner_id: 'org_test',
        ...(engine_id && { 
          engine_id,
          resource_name: `projects/110299156703/locations/us-central1/reasoningEngines/${engine_id}`
        }),
        error: null
      }
      
      return NextResponse.json(mockStatus)
    }

    // Try to fetch from backend status endpoint (when it's ready)
    try {
      const response = await fetch(statusEndpointUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
          // No auth required currently
        },
        signal: AbortSignal.timeout(10000) // 10 second timeout
      })

      if (response.ok) {
        const statusData = await response.json()
        return NextResponse.json(statusData)
      }

      // If 404, endpoint might not be ready yet
      if (response.status === 404) {
        console.log('Status endpoint not ready, returning pending status')
        return NextResponse.json({
          deployment_id: deploymentId,
          status: 'pending',
          message: 'Deployment in progress. Status endpoint initializing.',
          error: null
        })
      }

      // Other errors
      const errorText = await response.text()
      console.error('Status check failed:', errorText)
      
    } catch (fetchError) {
      console.log('Status endpoint not available yet, returning pending:', fetchError)
    }

    // Fallback: Return pending status if endpoint isn't ready
    return NextResponse.json({
      deployment_id: deploymentId,
      status: 'pending',
      message: 'Deployment in progress. Please wait 3-5 minutes.',
      error: null
    })

  } catch (error) {
    console.error('Error checking deployment status:', error)
    return NextResponse.json(
      { 
        error: 'Failed to check deployment status',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}