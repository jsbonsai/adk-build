'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle, RefreshCw, Home, ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const router = useRouter()
  
  useEffect(() => {
    // Log the error
    console.error('Page error:', error)
  }, [error])

  const errorMessages: { [key: string]: string } = {
    'NEXT_NOT_FOUND': 'The page you are looking for does not exist.',
    'UNAUTHORIZED': 'You need to sign in to access this page.',
    'FORBIDDEN': 'You do not have permission to access this resource.',
    'NETWORK_ERROR': 'Unable to connect to our servers. Please check your internet connection.',
    'TIMEOUT': 'The request took too long to complete. Please try again.',
  }

  const getErrorMessage = () => {
    // Check for known error types
    for (const [key, message] of Object.entries(errorMessages)) {
      if (error.message?.includes(key)) {
        return message
      }
    }
    
    // Default message
    return process.env.NODE_ENV === 'development' 
      ? error.message 
      : 'An unexpected error occurred. Please try again.'
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="max-w-lg w-full glassmorphism">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <AlertCircle className="h-12 w-12 text-primary" />
          </div>
          <CardTitle className="text-2xl">Oops! Something went wrong</CardTitle>
          <CardDescription className="mt-2">
            {getErrorMessage()}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Error details in development */}
          {process.env.NODE_ENV === 'development' && error.stack && (
            <details className="bg-muted/50 rounded-lg p-4">
              <summary className="cursor-pointer text-sm font-medium">
                Error Details
              </summary>
              <pre className="mt-2 text-xs overflow-auto whitespace-pre-wrap">
                {error.stack}
              </pre>
            </details>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <Button 
              onClick={() => router.back()}
              variant="outline"
              className="flex-1"
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Go Back
            </Button>
            <Button 
              onClick={reset}
              variant="default"
              className="flex-1"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Try Again
            </Button>
          </div>

          <div className="pt-2">
            <Button 
              asChild
              variant="ghost"
              className="w-full"
            >
              <Link href="/dashboard">
                <Home className="mr-2 h-4 w-4" />
                Return to Dashboard
              </Link>
            </Button>
          </div>

          {error.digest && (
            <p className="text-center text-xs text-muted-foreground">
              Error ID: {error.digest}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}