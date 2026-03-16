import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

// GET single agent
export async function GET(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  try {
    const { agentId } = await params
    const { userId, orgId } = await auth()
    
    if (!userId || !orgId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Fetch agent from backend (backend should verify org ownership)
    const response = await fetch(
      `${process.env.AGENT_GENERATOR_URL || process.env.BACKEND_URL}/api/agents/${agentId}`,
      {
        headers: {
          'X-Organization-ID': orgId,
          'X-User-ID': userId,
          ...(process.env.BACKEND_API_KEY && {
            'x-api-key': process.env.BACKEND_API_KEY
          })
        }
      }
    )

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Agent not found' },
        { status: 404 }
      )
    }

    const agent = await response.json()

    // Verify the agent belongs to this org (double-check)
    if (agent.organizationId !== orgId) {
      return NextResponse.json(
        { error: 'Agent not found' },
        { status: 404 }
      )
    }

    return NextResponse.json(agent)

  } catch (error) {
    console.error('Error fetching agent:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// UPDATE agent
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  try {
    const { agentId } = await params
    const { userId, orgId, sessionClaims } = await auth()
    
    if (!userId || !orgId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const updates = await req.json()

    // Add metadata about who's updating
    const updateRequest = {
      ...updates,
      lastModifiedBy: userId,
      lastModifiedAt: new Date().toISOString(),
      organizationId: orgId // Ensure org context is maintained
    }

    const response = await fetch(
      `${process.env.AGENT_GENERATOR_URL || process.env.BACKEND_URL}/api/agents/${agentId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Organization-ID': orgId,
          'X-User-ID': userId,
          'X-User-Role': sessionClaims?.org_role || 'member',
          ...(process.env.BACKEND_API_KEY && {
            'x-api-key': process.env.BACKEND_API_KEY
          })
        },
        body: JSON.stringify(updateRequest)
      }
    )

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Failed to update agent' },
        { status: response.status }
      )
    }

    const updatedAgent = await response.json()
    return NextResponse.json(updatedAgent)

  } catch (error) {
    console.error('Error updating agent:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE agent
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  try {
    const { agentId } = await params
    const { userId, orgId, sessionClaims } = await auth()
    
    if (!userId || !orgId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Check if user has permission to delete (admin or owner)
    const userRole = sessionClaims?.org_role as string
    if (userRole === 'viewer') {
      return NextResponse.json(
        { error: 'Insufficient permissions' },
        { status: 403 }
      )
    }

    const response = await fetch(
      `${process.env.AGENT_GENERATOR_URL || process.env.BACKEND_URL}/api/agents/${agentId}`,
      {
        method: 'DELETE',
        headers: {
          'X-Organization-ID': orgId,
          'X-User-ID': userId,
          'X-User-Role': userRole,
          ...(process.env.BACKEND_API_KEY && {
            'x-api-key': process.env.BACKEND_API_KEY
          })
        }
      }
    )

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Failed to delete agent' },
        { status: response.status }
      )
    }

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Error deleting agent:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}