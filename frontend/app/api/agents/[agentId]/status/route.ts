import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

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

    // Mock status for now - replace with actual backend call
    const mockStatuses = ['active', 'inactive', 'deploying', 'error']
    const randomStatus = mockStatuses[Math.floor(Math.random() * mockStatuses.length)]
    
    // In real implementation:
    // const response = await fetch(
    //   `${process.env.BACKEND_URL}/api/agents/${agentId}/status`,
    //   {
    //     headers: {
    //       'X-Organization-ID': orgId,
    //       'X-User-ID': userId,
    //     }
    //   }
    // )

    return NextResponse.json({
      agentId: agentId,
      status: randomStatus,
      deploymentStatus: randomStatus === 'deploying' ? 'in_progress' : 'completed',
      lastChecked: new Date().toISOString(),
      metrics: {
        uptime: 99.9,
        requestsToday: Math.floor(Math.random() * 1000),
        avgResponseTime: Math.floor(Math.random() * 500) + 100,
        errorRate: Math.random() * 5
      }
    })

  } catch (error) {
    console.error('Error fetching agent status:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}