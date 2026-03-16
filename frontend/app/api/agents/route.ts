import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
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

    // Get query parameters for filtering/pagination
    const searchParams = req.nextUrl.searchParams
    const page = searchParams.get('page') || '1'
    const limit = searchParams.get('limit') || '20'
    const status = searchParams.get('status') || 'all'
    const search = searchParams.get('search') || ''

    // Determine backend URL based on environment
    const backendUrl = process.env.BACKEND_API_URL || process.env.BACKEND_URL || 'http://127.0.0.1:8000'
    const useMockData = process.env.USE_MOCK_DATA === 'true' && process.env.NODE_ENV === 'development'

    // In development with mock data enabled, return mock response
    if (useMockData) {
      // Mock enhanced format from backend
      const mockAgents = [
        {
          id: "customer-support-agent",
          name: "customer-support-agent",
          displayName: "Customer Support Agent",
          description: "Handles customer inquiries and provides support",
          status: "active",
          endpoint: "https://agents.adk.build/agents/customer-support-agent",
          requests: 543,
          model: "gemini-2.0-flash",
          created: "2024-01-15T10:00:00Z",
          lastDeployed: "2024-01-20T14:30:00Z",
          owner: orgId,
          engine_id: "2532562306861105152",
          version: "v1"
        },
        {
          id: "data-analysis-agent", 
          name: "data-analysis-agent",
          displayName: "Data Analysis Agent",
          description: "Analyzes data and generates insights",
          status: "active",
          endpoint: "https://agents.adk.build/agents/data-analysis-agent",
          requests: 291,
          model: "gemini-2.0-flash",
          created: "2024-01-10T09:00:00Z",
          lastDeployed: "2024-01-18T16:45:00Z",
          owner: orgId,
          engine_id: "2532562306861105153",
          version: "v1"
        },
        {
          id: "test-agent",
          name: "test-agent_a3f2d1",  // Shows collision handling
          displayName: "Test Agent",
          description: "Test agent for development",
          status: "inactive",
          endpoint: null,
          requests: 12,
          model: "gemini-2.0-flash",
          created: "2024-01-05T11:00:00Z",
          lastDeployed: "2024-01-05T11:30:00Z",
          owner: orgId,
          engine_id: null,
          version: "v1"
        }
      ]

      // Apply filters
      let filteredAgents = mockAgents
      
      if (status !== 'all') {
        filteredAgents = filteredAgents.filter(agent => agent.status === status)
      }
      
      if (search) {
        const searchLower = search.toLowerCase()
        filteredAgents = filteredAgents.filter(agent => 
          agent.name.toLowerCase().includes(searchLower) ||
          agent.description.toLowerCase().includes(searchLower) ||
          ((agent as any).metadata?.originalName?.toLowerCase() || '').includes(searchLower)
        )
      }

      // Simulate API delay
      if (process.env.MOCK_API_DELAY_MS) {
        await new Promise(resolve => setTimeout(resolve, parseInt(process.env.MOCK_API_DELAY_MS || '0')))
      }

      // Return in the enhanced format
      const response = {
        agents: filteredAgents
      }
      
      return NextResponse.json({
        success: true,
        agents: filteredAgents,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: filteredAgents.length
        },
        organizationId: orgId,
        organizationName: sessionClaims?.org_name || ''
      })
    }

    // Build query parameters for backend
    const queryParams = new URLSearchParams({
      page,
      limit,
      organizationId: orgId,
      ...(status !== 'all' && { status }),
      ...(search && { search })
    })

    // Call backend service with owner_id query parameter
    const response = await fetch(
      `${backendUrl}/platform/agents?owner_id=${orgId || userId}`,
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
      console.error('Failed to fetch agents:', errorData)
      return NextResponse.json(
        { error: 'Failed to fetch agents', details: errorData },
        { status: response.status }
      )
    }

    const data = await response.json()

    // Backend will return enhanced format as discussed
    // The response should already include all needed fields
    const agents = data.agents || data || [] // Handle both array and object response
    
    // Apply client-side filtering if backend doesn't support it
    let filteredAgents = Array.isArray(agents) ? agents : []
    
    if (search && filteredAgents.length > 0) {
      const searchLower = search.toLowerCase()
      filteredAgents = filteredAgents.filter((agent: any) => 
        agent.name?.toLowerCase().includes(searchLower) ||
        agent.displayName?.toLowerCase().includes(searchLower) ||
        agent.description?.toLowerCase().includes(searchLower)
      )
    }
    
    if (status !== 'all' && filteredAgents.length > 0) {
      filteredAgents = filteredAgents.filter((agent: any) => agent.status === status)
    }

    // Return agents with org context
    return NextResponse.json({
      success: true,
      agents: filteredAgents,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: filteredAgents.length
      },
      organizationId: orgId,
      organizationName: sessionClaims?.org_name || ''
    })

  } catch (error) {
    console.error('Error fetching agents:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// DELETE method for bulk operations
export async function DELETE(req: NextRequest) {
  try {
    const { userId, orgId, sessionClaims } = await auth()
    
    if (!userId || !orgId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { agentIds } = await req.json()

    if (!agentIds || !Array.isArray(agentIds)) {
      return NextResponse.json(
        { error: 'Invalid request - agentIds array required' },
        { status: 400 }
      )
    }

    // Determine backend URL based on environment
    const backendUrl = process.env.BACKEND_API_URL || process.env.BACKEND_URL || 'http://127.0.0.1:8000'
    const useMockData = process.env.USE_MOCK_DATA === 'true' && process.env.NODE_ENV === 'development'

    // In development with mock data enabled, return mock response
    if (useMockData) {
      // Simulate API delay
      if (process.env.MOCK_API_DELAY_MS) {
        await new Promise(resolve => setTimeout(resolve, parseInt(process.env.MOCK_API_DELAY_MS || '0')))
      }
      
      return NextResponse.json({ 
        success: true,
        deleted: agentIds.length,
        message: `Successfully deleted ${agentIds.length} agents`
      })
    }

    // Call backend to delete agents (backend should verify ownership)
    const response = await fetch(
      `${backendUrl}/api/agents/bulk-delete`,
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'X-Organization-ID': orgId,
          'X-User-ID': userId,
          'X-User-Email': (sessionClaims?.email || '') as string,
          'X-User-Role': sessionClaims?.org_role || 'member',
          ...(process.env.BACKEND_API_KEY && {
            'x-api-key': process.env.BACKEND_API_KEY
          })
        },
        body: JSON.stringify({ 
          agentIds, 
          organizationId: orgId,
          requestedBy: userId
        })
      }
    )

    if (!response.ok) {
      const errorData = await response.text()
      console.error('Failed to delete agents:', errorData)
      return NextResponse.json(
        { error: 'Failed to delete agents', details: errorData },
        { status: response.status }
      )
    }

    const result = await response.json()

    return NextResponse.json({ 
      success: true,
      ...result
    })

  } catch (error) {
    console.error('Error deleting agents:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}