import { NextResponse } from 'next/server'
import { GoogleAuth } from 'google-auth-library'

/**
 * Health check API route that authenticates with IAP-secured backend
 * @returns JSON response with backend health status
 */
export async function GET() {
  // Get the IAP client ID from environment variable
  const targetAudience = process.env.IAP_CLIENT_ID
  if (!targetAudience) {
    console.error('CRITICAL: IAP_CLIENT_ID environment variable is not set.')
    return NextResponse.json(
      { status: 'error', message: 'Server configuration error: IAP audience not set.' },
      { status: 500 }
    )
  }

  try {
    // Initialize GoogleAuth with the e2e_tester service account
    const auth = new GoogleAuth({
      scopes: ['https://www.googleapis.com/auth/cloud-platform']
    })

    // Get an ID token for authenticating with IAP
    const client = await auth.getIdTokenClient(targetAudience)
    
    // Make the authenticated request to the backend health endpoint
    const response = await client.request({
      url: 'https://api.adk.build/health',
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    })

    // Return the health check response
    return NextResponse.json({
      status: 'success',
      backend: response.data,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Health check failed:', error)
    
    // Type guard for error handling
    const errorMessage = error instanceof Error 
      ? error.message 
      : 'Unknown error occurred'
    
    return NextResponse.json(
      {
        status: 'error',
        message: errorMessage,
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    )
  }
}