"use client"

import { useAuth as useClerkAuth, useUser, useOrganization } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'

// Keep the legacy interface for backward compatibility
interface User {
  id: string
  email: string
  name?: string
}

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string, name?: string) => Promise<void>
  logout: () => void
  // New Clerk-specific properties
  isAuthenticated: boolean
  organization: unknown
  userId: string | null | undefined
  sessionId: string | null | undefined
}

// This is now a wrapper around Clerk hooks for backward compatibility
export function useAuth(): AuthContextType {
  const { isLoaded, userId, sessionId, signOut } = useClerkAuth()
  const { user: clerkUser } = useUser()
  const { organization } = useOrganization()
  const router = useRouter()

  // Transform Clerk user to our User interface
  const user: User | null = clerkUser ? {
    id: clerkUser.id,
    email: clerkUser.primaryEmailAddress?.emailAddress || '',
    name: clerkUser.firstName || clerkUser.username || undefined
  } : null

  const login = async (email: string, password: string) => {
    // Redirect to Clerk's sign-in page
    router.push('/sign-in')
  }

  const signup = async (email: string, password: string, name?: string) => {
    // Redirect to Clerk's sign-up page
    router.push('/sign-up')
  }

  const logout = () => {
    signOut(() => router.push('/'))
  }

  return {
    user,
    loading: !isLoaded,
    login,
    signup,
    logout,
    isAuthenticated: !!userId,
    organization,
    userId,
    sessionId
  }
}

// Export a provider component for backward compatibility
export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Since Clerk handles auth state, we just return children
  // ClerkProvider is already in the root layout
  return <>{children}</>
}