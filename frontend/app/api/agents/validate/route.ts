import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    // Get Clerk auth context
    const { userId, orgId } = await auth()
    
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
    const config = await req.json()

    // Client-side validation (duplicated from wizard for API consistency)
    const errors: Record<string, string> = {}
    
    if (!config.name) {
      errors.name = "Agent name is required"
    } else if (!/^[a-z0-9_]+$/.test(config.name)) {
      errors.name = "Name must be lowercase, alphanumeric, underscores only"
    }
    
    if (!config.description) {
      errors.description = "Description is required"
    }
    
    if (config.type === "coordinator" && (!config.workers || config.workers.length === 0)) {
      errors.workers = "Coordinator agents must have at least one worker"
    }

    // Check for duplicate names within organization (if backend supports it)
    if (config.name && process.env.AGENT_GENERATOR_URL) {
      try {
        const checkResponse = await fetch(
          `${process.env.AGENT_GENERATOR_URL}/api/agents/check-name?` +
          new URLSearchParams({
            name: config.name,
            organizationId: orgId
          }),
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

        if (checkResponse.ok) {
          const checkData = await checkResponse.json()
          if (checkData.exists) {
            errors.name = "An agent with this name already exists in your organization"
          }
        }
      } catch (error) {
        // If backend check fails, continue with other validations
        console.error('Name check failed:', error)
      }
    }

    // Additional backend-specific validations could go here
    // For example: quota checks, permission checks, etc.

    if (Object.keys(errors).length > 0) {
      return NextResponse.json(
        { errors },
        { status: 400 }
      )
    }

    // If all validations pass
    return NextResponse.json({
      success: true,
      message: 'Configuration is valid'
    })

  } catch (error) {
    console.error('Validation error:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}