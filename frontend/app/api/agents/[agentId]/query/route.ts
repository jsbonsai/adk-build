import { auth } from '@clerk/nextjs/server'
import { NextRequest } from 'next/server'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params
    // Get Clerk auth context
    const { userId, orgId, sessionClaims } = await auth()
    
    if (!userId) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - No user found' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )
    }

    if (!orgId) {
      return new Response(
        JSON.stringify({ error: 'No organization selected' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const body = await req.json()
    const { query, stream = true } = body

    if (!query) {
      return new Response(
        JSON.stringify({ error: 'Query is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Determine backend URL based on environment
    const backendUrl = process.env.AGENT_ENGINE_ENDPOINT || process.env.BACKEND_URL || 'http://127.0.0.1:8000'
    const useMockData = process.env.USE_MOCK_DATA === 'true' && process.env.NODE_ENV === 'development'

    // In development with mock data enabled, return mock streaming response
    if (useMockData) {
      const encoder = new TextEncoder()
      const mockResponse = `I'm a mock agent response for agent ${agentId}. You asked: "${query}". 

Here's what I would do in production:
1. Process your query through the deployed agent
2. Return a helpful response based on the agent's capabilities
3. Stream the response back for a better user experience

This is organization ${orgId} with user ${userId}.`

      if (stream) {
        // Create a streaming response
        const readableStream = new ReadableStream({
          async start(controller) {
            // Simulate streaming by sending chunks
            const words = mockResponse.split(' ')
            for (const word of words) {
              await new Promise(resolve => setTimeout(resolve, 50)) // Simulate typing
              const chunk = encoder.encode(`data: ${JSON.stringify({ 
                chunk: word + ' ',
                done: false 
              })}\n\n`)
              controller.enqueue(chunk)
            }
            
            // Send final message
            const finalChunk = encoder.encode(`data: ${JSON.stringify({ 
              chunk: '',
              done: true,
              metadata: {
                agentId,
                organizationId: orgId,
                queryLength: query.length,
                responseLength: mockResponse.length
              }
            })}\n\n`)
            controller.enqueue(finalChunk)
            controller.close()
          }
        })

        return new Response(readableStream, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          },
        })
      } else {
        // Non-streaming response
        return new Response(
          JSON.stringify({
            response: mockResponse,
            metadata: {
              agentId,
              organizationId: orgId,
              queryLength: query.length,
              responseLength: mockResponse.length
            }
          }),
          { 
            status: 200, 
            headers: { 'Content-Type': 'application/json' } 
          }
        )
      }
    }

    // Construct the agent endpoint URL
    // Backend expects agent_name in path and owner_id as query param
    const agentEndpoint = `${backendUrl}/agents/${agentId}?owner_id=${orgId || userId}`

    // Prepare the request to the agent per backend spec
    const agentRequest = {
      message: query,  // Backend expects 'message' field
      user_id: userId  // Optional user tracking
    }

    // Make request to the deployed agent
    const response = await fetch(agentEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // API Gateway authentication
        ...(process.env.ADK_API_KEY && {
          'x-api-key': process.env.ADK_API_KEY
        })
      },
      body: JSON.stringify(agentRequest),
    })

    if (!response.ok) {
      const errorData = await response.text()
      console.error('Agent query failed:', errorData)
      
      // Check if agent not found (404)
      if (response.status === 404) {
        return new Response(
          JSON.stringify({ 
            error: 'Agent not found',
            details: 'The requested agent does not exist or is not accessible to your organization'
          }),
          { status: 404, headers: { 'Content-Type': 'application/json' } }
        )
      }
      
      return new Response(
        JSON.stringify({ 
          error: 'Failed to query agent', 
          details: errorData 
        }),
        { status: response.status, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Handle streaming response
    if (stream && response.headers.get('content-type')?.includes('text/event-stream')) {
      // Pass through the streaming response
      return new Response(response.body, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      })
    }

    // Handle non-streaming response
    const data = await response.json()
    
    // Backend returns { output: "response text" }
    // Transform to our expected format
    const transformedResponse = {
      response: data.output || data.response || '',
      metadata: {
        agentId,
        organizationId: orgId,
        queryLength: query.length,
        responseLength: (data.output || '').length
      }
    }
    
    return new Response(
      JSON.stringify(transformedResponse),
      { 
        status: 200, 
        headers: { 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('Error querying agent:', error)
    
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}