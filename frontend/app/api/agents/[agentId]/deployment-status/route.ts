import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

// Deployment status types matching backend
export type DeploymentStatus = 
  | 'pending'
  | 'generating'  // NEW: ADK Generator creating package
  | 'deploying'
  | 'completed'
  | 'failed'

interface DeploymentStatusResponse {
  deployment_id: string
  status: DeploymentStatus
  agent_name: string
  requested_name?: string
  owner_id: string
  created_at: string
  error?: string | null
  engine_id?: string  // When completed
  agent_url?: string  // When completed
  // NEW: Package information
  package?: {
    agent_id: string      // Generator's agent ID
    download_url: string  // For downloading the package
    format: 'zip' | 'docker' | 'tarball'
    size_bytes: number
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    // Get Clerk auth context
    const { userId, orgId, sessionClaims } = await auth()
    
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

    const { agentId } = await params  // This is actually the deployment_id now

    // Determine backend URL based on environment
    const backendUrl = process.env.BACKEND_API_URL || process.env.BACKEND_URL || 'http://127.0.0.1:8000'
    const useMockData = process.env.USE_MOCK_DATA === 'true' && process.env.NODE_ENV === 'development'

    // In development with mock data enabled, return mock response
    if (useMockData) {
      // Check if this looks like a deployment ID
      const isDeploymentId = agentId.startsWith('deploy-')
      
      let mockStatus: DeploymentStatusResponse
      
      if (isDeploymentId) {
        // Simulate deployment progression based on time since creation
        const createdAt = new Date(Date.now() - 120000).toISOString() // 2 minutes ago
        
        mockStatus = {
          deployment_id: agentId,
          status: 'deploying',
          agent_name: 'test-agent',
          owner_id: orgId,
          created_at: createdAt,
          error: null,
          package: {
            agent_id: 'gen-test-agent-123',
            download_url: 'https://agents.adk.build/downloads/test-agent.zip',
            format: 'zip',
            size_bytes: 1048576 // 1MB
          }
        }
        
        // Simulate completed deployment for older deployment IDs
        if (agentId.includes('completed')) {
          mockStatus.status = 'completed'
          mockStatus.engine_id = '2532562306861105152'
          mockStatus.agent_url = 'https://agents.adk.build/agents/test-agent'
        } else if (agentId.includes('failed')) {
          mockStatus.status = 'failed'
          mockStatus.error = 'Failed to create Vertex AI agent: Insufficient permissions'
        }
      } else {
        // Legacy format - return pending
        mockStatus = {
          deployment_id: `deploy-${agentId}`,
          status: 'pending',
          agent_name: agentId,
          owner_id: orgId,
          created_at: new Date().toISOString(),
          error: null
        }
      }

      // Simulate API delay
      if (process.env.MOCK_API_DELAY_MS) {
        await new Promise(resolve => setTimeout(resolve, parseInt(process.env.MOCK_API_DELAY_MS || '0')))
      }

      return NextResponse.json(mockStatus)
    }

    // Call backend to get deployment status using deployment_id
    const response = await fetch(
      `${backendUrl}/platform/deploy/${agentId}/status`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          // API Gateway authentication
          ...(process.env.ADK_API_KEY && {
            'x-api-key': process.env.ADK_API_KEY
          })
        }
      }
    )

    if (!response.ok) {
      const errorData = await response.text()
      console.error('Failed to get deployment status:', errorData)
      
      if (response.status === 404) {
        return NextResponse.json(
          { error: 'Agent not found' },
          { status: 404 }
        )
      }
      
      return NextResponse.json(
        { error: 'Failed to get deployment status', details: errorData },
        { status: response.status }
      )
    }

    const statusData = await response.json()
    
    // Map backend response to our expected format
    const mappedResponse = {
      deploymentId: statusData.deployment_id,
      status: statusData.status,
      agentName: statusData.agent_name,
      requestedName: statusData.requested_name,
      ownerId: statusData.owner_id,
      createdAt: statusData.created_at,
      error: statusData.error,
      engineId: statusData.engine_id,
      agentUrl: statusData.agent_url,
      // NEW: Include package information if available
      package: statusData.package,
      // Map status for frontend compatibility
      deploymentStatus: statusData.status === 'completed' ? 'deployed' : statusData.status
    }

    return NextResponse.json(mappedResponse)

  } catch (error) {
    console.error('Error getting deployment status:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// WebSocket endpoint for real-time status updates (if needed in future)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { userId, orgId } = await auth()
    
    if (!userId || !orgId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // This could be used to subscribe to real-time deployment updates
    // For now, return method not allowed
    return NextResponse.json(
      { error: 'Real-time updates not yet implemented' },
      { status: 501 }
    )

  } catch (error) {
    console.error('Error subscribing to deployment status:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}