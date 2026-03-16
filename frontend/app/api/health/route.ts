import { NextRequest, NextResponse } from 'next/server'

interface HealthCheck {
  status: 'healthy' | 'degraded' | 'unhealthy'
  timestamp: string
  version: string
  environment: string
  services: {
    [key: string]: {
      status: 'up' | 'down' | 'unknown'
      latency?: number
      error?: string
    }
  }
  uptime: number
}

// Track application start time
const appStartTime = Date.now()

export async function GET(req: NextRequest) {
  const startTime = Date.now()
  
  // Initialize health check response
  const health: HealthCheck = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    services: {},
    uptime: Math.floor((Date.now() - appStartTime) / 1000), // uptime in seconds
  }

  // Check Clerk authentication service
  try {
    const clerkCheck = await checkClerkHealth()
    health.services.clerk = clerkCheck
    if (clerkCheck.status === 'down') health.status = 'degraded'
  } catch (error) {
    health.services.clerk = {
      status: 'down',
      error: error instanceof Error ? error.message : 'Unknown error'
    }
    health.status = 'degraded'
  }

  // Check backend connectivity (if not using mock data)
  if (process.env.USE_MOCK_DATA !== 'true' || process.env.NODE_ENV === 'production') {
    try {
      const backendCheck = await checkBackendHealth()
      health.services.backend = backendCheck
      if (backendCheck.status === 'down') health.status = 'unhealthy'
    } catch (error) {
      health.services.backend = {
        status: 'down',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
      health.status = 'unhealthy'
    }
  }

  // Check Google Cloud connectivity (if configured)
  if (process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64) {
    try {
      const gcpCheck = await checkGCPHealth()
      health.services.googleCloud = gcpCheck
      if (gcpCheck.status === 'down') health.status = 'degraded'
    } catch (error) {
      health.services.googleCloud = {
        status: 'down',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
      health.status = 'degraded'
    }
  }

  // Add request metadata
  const requestMetadata = {
    clientIp: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
    userAgent: req.headers.get('user-agent') || 'unknown',
    responseTime: Date.now() - startTime,
  }

  // Return appropriate status code based on health
  const statusCode = health.status === 'healthy' ? 200 : 
                    health.status === 'degraded' ? 200 : 503

  return NextResponse.json(
    {
      ...health,
      metadata: requestMetadata
    },
    { 
      status: statusCode,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Response-Time': `${requestMetadata.responseTime}ms`
      }
    }
  )
}

// Health check functions
async function checkClerkHealth(): Promise<{ status: 'up' | 'down'; latency?: number; error?: string }> {
  const start = Date.now()
  try {
    // Check if Clerk environment variables are configured
    if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) {
      return {
        status: 'down',
        error: 'Clerk configuration missing'
      }
    }
    
    // In production, you might want to make a simple API call to Clerk
    // For now, we just check configuration
    return {
      status: 'up',
      latency: Date.now() - start
    }
  } catch (error) {
    return {
      status: 'down',
      error: error instanceof Error ? error.message : 'Unknown error',
      latency: Date.now() - start
    }
  }
}

async function checkBackendHealth(): Promise<{ status: 'up' | 'down'; latency?: number; error?: string }> {
  const start = Date.now()
  try {
    const backendUrl = process.env.AGENT_GENERATOR_URL || process.env.BACKEND_URL || 'http://127.0.0.1:8000'
    
    // Make a simple health check request to the backend
    const response = await fetch(`${backendUrl}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000), // 5 second timeout
      headers: {
        'User-Agent': 'ADK-Build-Health-Check/1.0'
      }
    })
    
    if (!response.ok) {
      return {
        status: 'down',
        error: `Backend returned ${response.status}`,
        latency: Date.now() - start
      }
    }
    
    return {
      status: 'up',
      latency: Date.now() - start
    }
  } catch (error) {
    return {
      status: 'down',
      error: error instanceof Error ? error.message : 'Backend unreachable',
      latency: Date.now() - start
    }
  }
}

async function checkGCPHealth(): Promise<{ status: 'up' | 'down'; latency?: number; error?: string }> {
  const start = Date.now()
  try {
    // Check if GCP is configured
    if (!process.env.GOOGLE_CLOUD_PROJECT) {
      return {
        status: 'down',
        error: 'Google Cloud configuration missing'
      }
    }
    
    // In production, you might want to check actual GCP connectivity
    // For example, list a bucket or check Vertex AI status
    // For now, we just verify configuration
    return {
      status: 'up',
      latency: Date.now() - start
    }
  } catch (error) {
    return {
      status: 'down',
      error: error instanceof Error ? error.message : 'Unknown error',
      latency: Date.now() - start
    }
  }
}

// OPTIONS method for CORS preflight
export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  })
}