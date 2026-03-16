import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

// Convert HTTPS storage URL to GCS format
function convertToGcsUrl(httpsUrl: string): string {
  // From: https://storage.googleapis.com/bucket/path/file.zip
  // To: gs://bucket/path/file.zip
  if (httpsUrl.includes('storage.googleapis.com/')) {
    return httpsUrl.replace('https://storage.googleapis.com/', 'gs://');
  }
  // If already gs:// format or unrecognized, return as-is
  return httpsUrl;
}

export async function POST(req: NextRequest) {
  try {
    // For deployment, we require authentication
    const { userId, orgId } = await auth()
    
    if (!userId) {
      return NextResponse.json(
        { error: 'Authentication required for deployment' },
        { status: 401 }
      )
    }

    if (!orgId) {
      return NextResponse.json(
        { error: 'Organization required for deployment' },
        { status: 400 }
      )
    }

    // Parse request body
    const body = await req.json()

    // Convert HTTPS URL to GCS format if needed
    const gcsSource = convertToGcsUrl(body.packageUrl || body.gcsSource || '')

    // Deployment request format for backend
    const deploymentRequest = {
      owner_id: orgId,
      agent_id: body.agentId || body.agentName, // Backend expects agent_id
      gcs_source: gcsSource  // Must be gs:// format
    }

    console.log('Deployment request:', deploymentRequest)

    // Use the direct gateway URL for now (no auth required currently)
    const deploymentUrl = process.env.DEPLOYMENT_GATEWAY_URL || 'https://adk-agents-gateway-1eo59pzz.uc.gateway.dev/api/v1/deploy'

    // For development/mock mode
    const useMockData = process.env.USE_MOCK_DATA === 'true' && process.env.NODE_ENV === 'development'
    
    if (useMockData) {
      const deploymentId = `deploy-${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 9)}`
      
      // Simulate API delay
      if (process.env.MOCK_API_DELAY_MS) {
        await new Promise(resolve => setTimeout(resolve, parseInt(process.env.MOCK_API_DELAY_MS || '0')))
      }
      
      // Mock deployment response
      const mockResponse = {
        deployment_id: deploymentId,
        status: "pending",
        message: "Deployment initiated. Processing will take 3-5 minutes."
      }
      
      return NextResponse.json({
        success: true,
        deploymentId: mockResponse.deployment_id,
        status: mockResponse.status,
        message: mockResponse.message,
        organizationId: orgId
      })
    }

    // Call deployment endpoint (currently no auth required)
    const response = await fetch(
      deploymentUrl,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
          // No auth headers needed currently (gateway is public for testing)
          // Future: Add 'Authorization': `Bearer ${clerkToken}` when auth is enabled
        },
        body: JSON.stringify(deploymentRequest),
        // Quick timeout since this just queues the task
        signal: AbortSignal.timeout(30000) // 30 seconds
      }
    )

    if (!response.ok) {
      const errorData = await response.text()
      console.error('Deployment failed:', errorData)
      
      // Parse error if it's JSON
      let errorDetails
      try {
        errorDetails = JSON.parse(errorData)
      } catch {
        errorDetails = { message: errorData }
      }
      
      // Handle specific errors
      if (response.status === 404) {
        return NextResponse.json(
          { 
            error: 'Deployment endpoint not found', 
            message: 'Please check the deployment URL configuration.',
            details: errorDetails 
          },
          { status: 404 }
        )
      }
      
      if (response.status === 400) {
        return NextResponse.json(
          { 
            error: 'Invalid deployment request', 
            message: errorDetails.message || 'Please check the agent package exists.',
            details: errorDetails 
          },
          { status: 400 }
        )
      }
      
      return NextResponse.json(
        { error: 'Failed to deploy agent', details: errorDetails },
        { status: response.status }
      )
    }

    const deploymentResponse = await response.json()

    console.log('Deployment initiated:', deploymentResponse)

    // Return deployment info
    return NextResponse.json({
      success: true,
      deploymentId: deploymentResponse.deployment_id,
      status: deploymentResponse.status,
      message: deploymentResponse.message || 'Deployment initiated. Processing will take 3-5 minutes.',
      organizationId: orgId
    })

  } catch (error) {
    console.error('Deployment error:', error)
    
    // Handle timeout errors
    if (error instanceof Error && error.name === 'AbortError') {
      return NextResponse.json(
        { 
          error: 'Deployment request timed out',
          message: 'Failed to queue deployment. Please try again.',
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