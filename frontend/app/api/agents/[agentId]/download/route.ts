import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params
    const { userId, orgId } = await auth()
    
    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized - No user found' },
        { status: 401 }
      )
    }

    // For downloading agents, we should have an organization context
    if (!orgId) {
      return NextResponse.json(
        { error: 'No organization selected' },
        { status: 400 }
      )
    }


    // Determine backend URL
    const backendUrl = process.env.AGENT_GENERATOR_URL || process.env.BACKEND_URL || 'http://127.0.0.1:8000'
    const useMockData = process.env.USE_MOCK_DATA === 'true' && process.env.NODE_ENV === 'development'

    // In development with mock data, return a mock download
    if (useMockData) {
      // Create a simple mock zip file content
      const mockZipContent = Buffer.from('PK\x03\x04mock-agent-package-content')
      
      return new Response(mockZipContent, {
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${agentId}.zip"`,
          'Content-Length': mockZipContent.length.toString()
        }
      })
    }

    // First, verify the agent belongs to the user's organization
    // This could be done by calling the agent list endpoint or having a separate verification endpoint
    const verifyResponse = await fetch(
      `${backendUrl}/platform/agents?owner_id=${orgId}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.ADK_API_KEY && {
            'x-api-key': process.env.ADK_API_KEY
          })
        }
      }
    )

    if (!verifyResponse.ok) {
      return NextResponse.json(
        { error: 'Failed to verify agent ownership' },
        { status: 403 }
      )
    }

    const { agents } = await verifyResponse.json()
    const agent = agents.find((a: any) => a.id === agentId || a.name === agentId)
    
    if (!agent) {
      return NextResponse.json(
        { error: 'Agent not found or unauthorized' },
        { status: 404 }
      )
    }

    // Proxy download from backend
    const downloadResponse = await fetch(
      `${backendUrl}/agents/${agentId}/download`,
      {
        method: 'GET',
        headers: {
          ...(process.env.ADK_API_KEY && {
            'x-api-key': process.env.ADK_API_KEY
          })
        }
      }
    )

    if (!downloadResponse.ok) {
      const errorText = await downloadResponse.text()
      console.error('Failed to download agent package:', errorText)
      
      if (downloadResponse.status === 404) {
        return NextResponse.json(
          { error: 'Agent package not found. The agent may not have been generated yet.' },
          { status: 404 }
        )
      }
      
      return NextResponse.json(
        { error: 'Failed to download agent package', details: errorText },
        { status: downloadResponse.status }
      )
    }

    // Get content type and filename from backend response
    const contentType = downloadResponse.headers.get('content-type') || 'application/zip'
    const contentDisposition = downloadResponse.headers.get('content-disposition')
    let filename = `${agentId}.zip`
    
    // Extract filename from content-disposition if available
    if (contentDisposition) {
      const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)
      if (filenameMatch && filenameMatch[1]) {
        filename = filenameMatch[1].replace(/['"]/g, '')
      }
    }

    // Stream the download to the client
    return new Response(downloadResponse.body, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        ...(downloadResponse.headers.get('content-length') && {
          'Content-Length': downloadResponse.headers.get('content-length')!
        })
      }
    })

  } catch (error) {
    console.error('Error downloading agent package:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}