Complete Clerk Implementation Plan for ADK.Build
📋 Version Specifications & Dependencies
Core Dependencies
json
{
  "@clerk/nextjs": "^6.0.0",
  "@clerk/themes": "^2.1.0",
  "svix": "^1.28.0"
}
Why these versions:

@clerk/nextjs@6.0.0+: Full Next.js 15 App Router support with native middleware

@clerk/themes: For customizing Clerk components to match your glassmorphism design

svix: Webhook verification for real-time user events

🏗️ Implementation Phases
Phase 1: Core Authentication Setup (Day 1)
1.1 Environment Configuration
bash
# .env.local
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard
1.2 Root Layout Integration
typescript
// app/layout.tsx
import { ClerkProvider } from '@clerk/nextjs'
import './globals.css'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClerkProvider
      appearance={{
        cssLayerName: 'clerk', // For Tailwind v4 compatibility
        baseTheme: undefined, // Use custom theme
        variables: {
          colorPrimary: '#your-glassmorphism-accent',
          borderRadius: '12px', // Match your design system
        }
      }}
    >
      <html lang="en">
        <body className="glassmorphism-base">
          {children}
        </body>
      </html>
    </ClerkProvider>
  )
}
1.3 Middleware for Route Protection
typescript
// middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isProtectedRoute = createRouteMatcher([
  '/dashboard(.*)',
  '/agents(.*)',
  '/analytics(.*)',
  '/settings(.*)',
  '/api/agents(.*)',
  '/api/deploy(.*)',
])

const isPublicApiRoute = createRouteMatcher([
  '/api/public(.*)',
  '/api/webhooks(.*)',
])

export default clerkMiddleware((auth, req) => {
  // Protect routes but allow public API access
  if (isProtectedRoute(req) && !isPublicApiRoute(req)) {
    auth().protect()
  }
})

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:css|js|png|jpg|jpeg|svg|ico)).*)',
    '/(api|trpc)(.*)',
  ],
}
Phase 2: Multi-Tenancy with Organizations (Day 2-3)
2.1 Enable Organizations in Clerk Dashboard
Navigate to Organizations in Clerk Dashboard

Enable Organizations feature

Configure Verified Domains for enterprise customers

Set up custom roles: admin, developer, viewer

2.2 Organization-Aware Components
typescript
// components/OrganizationProvider.tsx
'use client'
import { useOrganization, useUser } from '@clerk/nextjs'
import { createContext, useContext, ReactNode } from 'react'

interface OrgContextType {
  currentOrg: any
  userRole: string | null
  canCreateAgents: boolean
  canManageSettings: boolean
}

const OrgContext = createContext<OrgContextType | null>(null)

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const { organization } = useOrganization()
  const { user } = useUser()
  
  const userRole = organization?.memberships.find(
    m => m.publicUserData.userId === user?.id
  )?.role

  const canCreateAgents = userRole === 'admin' || userRole === 'developer'
  const canManageSettings = userRole === 'admin'

  return (
    <OrgContext.Provider value={{
      currentOrg: organization,
      userRole,
      canCreateAgents,
      canManageSettings
    }}>
      {children}
    </OrgContext.Provider>
  )
}

export const useOrgContext = () => {
  const context = useContext(OrgContext)
  if (!context) throw new Error('useOrgContext must be used within OrganizationProvider')
  return context
}
2.3 Organization Switcher Integration
typescript
// components/DashboardLayout.tsx
import { OrganizationSwitcher, UserButton } from '@clerk/nextjs'

export function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="glassmorphism-container">
      <header className="flex justify-between items-center p-4">
        <OrganizationSwitcher
          appearance={{
            elements: {
              rootBox: 'glassmorphism-card',
              organizationSwitcherTrigger: 'glassmorphism-button'
            }
          }}
          createOrganizationMode="modal"
          afterCreateOrganizationUrl="/dashboard"
        />
        <UserButton 
          appearance={{
            elements: {
              avatarBox: 'glassmorphism-avatar'
            }
          }}
        />
      </header>
      <main>{children}</main>
    </div>
  )
}
Phase 3: Server-Side Data Access (Day 3-4)
3.1 Server Component Authentication
typescript
// app/dashboard/page.tsx
import { auth, currentUser } from '@clerk/nextjs/server'
import { getAgentsByOrganization } from '@/lib/agents'

export default async function DashboardPage() {
  const { userId, orgId, sessionClaims } = await auth()
  const user = await currentUser()
  
  if (!userId) return <div>Not authenticated</div>
  
  // Fetch organization-scoped data
  const agents = await getAgentsByOrganization(orgId)
  const userRole = sessionClaims?.org_role as string
  
  return (
    <div>
      <h1>Welcome, {user?.firstName}</h1>
      <p>Organization: {sessionClaims?.org_name}</p>
      <p>Role: {userRole}</p>
      {/* Agent list filtered by organization */}
      <AgentList agents={agents} canCreate={userRole !== 'viewer'} />
    </div>
  )
}
3.2 API Route Protection
typescript
// app/api/agents/route.ts
import { auth, currentUser } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const { userId, orgId, sessionClaims } = await auth()
  
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!orgId) {
    return NextResponse.json({ error: 'No organization selected' }, { status: 400 })
  }

  // Fetch agents scoped to organization
  const agents = await getAgentsByOrganization(orgId)
  
  return NextResponse.json({ agents })
}

export async function POST(req: NextRequest) {
  const { userId, orgId, sessionClaims } = await auth()
  const userRole = sessionClaims?.org_role as string
  
  // Check permissions
  if (!['admin', 'developer'].includes(userRole)) {
    return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
  }

  const body = await req.json()
  const agent = await createAgent({ ...body, orgId, createdBy: userId })
  
  return NextResponse.json({ agent })
}
Phase 4: API Key Management (Day 4-5)
4.1 User-Specific API Keys
typescript
// lib/api-keys.ts
import { auth } from '@clerk/nextjs/server'
import { randomBytes } from 'crypto'

export interface ApiKey {
  id: string
  userId: string
  orgId: string
  name: string
  key: string
  permissions: string[]
  createdAt: Date
  lastUsedAt?: Date
  expiresAt?: Date
}

export async function generateApiKey(name: string, permissions: string[]) {
  const { userId, orgId } = await auth()
  
  if (!userId || !orgId) throw new Error('Authentication required')
  
  const key = `adk_${randomBytes(32).toString('hex')}`
  
  const apiKey: ApiKey = {
    id: crypto.randomUUID(),
    userId,
    orgId,
    name,
    key,
    permissions,
    createdAt: new Date(),
  }
  
  // Store in database
  await saveApiKey(apiKey)
  
  return apiKey
}

export async function validateApiKey(key: string) {
  const apiKey = await getApiKeyByKey(key)
  
  if (!apiKey || (apiKey.expiresAt && apiKey.expiresAt < new Date())) {
    return null
  }
  
  // Update last used
  await updateApiKeyLastUsed(apiKey.id)
  
  return apiKey
}
4.2 API Key Authentication Middleware
typescript
// middleware/api-auth.ts
import { NextRequest } from 'next/server'
import { validateApiKey } from '@/lib/api-keys'

export async function authenticateApiRequest(req: NextRequest) {
  const apiKey = req.headers.get('x-api-key') || 
                 req.headers.get('authorization')?.replace('Bearer ', '')
  
  if (!apiKey) return null
  
  const keyData = await validateApiKey(apiKey)
  return keyData
}

// app/api/public/agents/route.ts
export async function GET(req: NextRequest) {
  const apiKeyData = await authenticateApiRequest(req)
  
  if (!apiKeyData) {
    return NextResponse.json({ error: 'Invalid API key' }, { status: 401 })
  }
  
  // Check permissions
  if (!apiKeyData.permissions.includes('agents:read')) {
    return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
  }
  
  const agents = await getAgentsByOrganization(apiKeyData.orgId)
  return NextResponse.json({ agents })
}
Phase 5: Custom UI Integration (Day 5-6)
5.1 Glassmorphism Theme Configuration
typescript
// lib/clerk-theme.ts
export const clerkGlassmorphismTheme = {
  baseTheme: undefined,
  variables: {
    colorPrimary: 'rgba(124, 58, 237, 0.8)', // Your purple accent
    colorPrimaryText: '#ffffff',
    colorBackground: 'rgba(255, 255, 255, 0.1)',
    colorInputBackground: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  elements: {
    formButtonPrimary: 'glassmorphism-button',
    card: 'glassmorphism-card backdrop-blur-lg',
    headerTitle: 'text-white font-semibold',
    headerSubtitle: 'text-gray-200',
    socialButtonsBlockButton: 'glassmorphism-social-button',
    formFieldInput: 'glassmorphism-input',
    footerActionLink: 'text-purple-300 hover:text-purple-200',
  }
}

// globals.css additions
.glassmorphism-button {
  @apply bg-white/20 backdrop-blur-md border border-white/30 
         text-white font-medium px-6 py-3 rounded-2xl
         hover:bg-white/30 transition-all duration-200
         shadow-lg hover:shadow-xl;
}

.glassmorphism-card {
  @apply bg-white/10 backdrop-blur-md border border-white/20
         rounded-2xl shadow-xl p-8;
}

.glassmorphism-input {
  @apply bg-white/5 backdrop-blur-sm border border-white/20
         text-white placeholder:text-gray-300
         rounded-xl px-4 py-3 focus:border-purple-400/50
         focus:ring-2 focus:ring-purple-400/20;
}
5.2 Custom Authentication Pages
typescript
// app/sign-in/[[...sign-in]]/page.tsx
import { SignIn } from '@clerk/nextjs'
import { clerkGlassmorphismTheme } from '@/lib/clerk-theme'

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-md">
          <h1 className="text-4xl font-bold text-white mb-8 text-center">
            Welcome to ADK.Build
          </h1>
          <SignIn
            appearance={clerkGlassmorphismTheme}
            routing="path"
            path="/sign-in"
            signUpUrl="/sign-up"
            forceRedirectUrl="/dashboard"
          />
        </div>
      </div>
    </div>
  )
}
Phase 6: Database Integration & Multi-Tenancy (Day 6-7)
6.1 Database Schema with RLS
sql
-- Enable RLS on all tables
CREATE TABLE organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  clerk_org_id TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT REFERENCES organizations(clerk_org_id),
  name TEXT NOT NULL,
  description TEXT,
  config JSONB,
  created_by TEXT NOT NULL, -- Clerk user ID
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id TEXT REFERENCES organizations(clerk_org_id),
  user_id TEXT NOT NULL, -- Clerk user ID
  name TEXT NOT NULL,
  key_hash TEXT UNIQUE NOT NULL,
  permissions TEXT[],
  created_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP,
  last_used_at TIMESTAMP
);

-- RLS Policies
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

-- Agents policy
CREATE POLICY agents_org_isolation ON agents
  FOR ALL USING (org_id = current_setting('app.current_org_id'));

-- API Keys policy  
CREATE POLICY api_keys_org_isolation ON api_keys
  FOR ALL USING (org_id = current_setting('app.current_org_id'));
6.2 Database Helper with RLS Context
typescript
// lib/db.ts
import { auth } from '@clerk/nextjs/server'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

export async function withOrgContext<T>(
  callback: (client: any) => Promise<T>
): Promise<T> {
  const { orgId } = await auth()
  
  if (!orgId) throw new Error('No organization context')
  
  const client = await pool.connect()
  
  try {
    // Set RLS context
    await client.query('SET app.current_org_id = $1', [orgId])
    
    const result = await callback(client)
    return result
  } finally {
    client.release()
  }
}

// Usage example
export async function getAgentsByOrganization() {
  return withOrgContext(async (client) => {
    const result = await client.query('SELECT * FROM agents ORDER BY created_at DESC')
    return result.rows
  })
}
Phase 7: Webhooks & Real-time Updates (Day 7)
7.1 Webhook Handler for Organization Events
typescript
// app/api/webhooks/clerk/route.ts
import { Webhook } from 'svix'
import { headers } from 'next/headers'
import { createOrganizationRecord, updateUserRole } from '@/lib/organizations'

export async function POST(req: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET
  const headerPayload = headers()
  const svix_id = headerPayload.get('svix-id')
  const svix_timestamp = headerPayload.get('svix-timestamp')
  const svix_signature = headerPayload.get('svix-signature')

  const body = await req.text()
  const wh = new Webhook(WEBHOOK_SECRET)

  let evt: any
  
  try {
    evt = wh.verify(body, {
      'svix-id': svix_id,
      'svix-timestamp': svix_timestamp, 
      'svix-signature': svix_signature,
    }) as any
  } catch (err) {
    return new Response('Error', { status: 400 })
  }

  switch (evt.type) {
    case 'organization.created':
      await createOrganizationRecord(evt.data)
      break
    case 'organizationMembership.created':
      await updateUserRole(evt.data)
      break
    case 'organizationMembership.updated':
      await updateUserRole(evt.data)
      break
  }

  return new Response('', { status: 200 })
}
🚀 Deployment Configuration
Production Environment Variables
bash
# Vercel/Production .env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
CLERK_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_CLERK_DOMAIN=auth.adk.build
Clerk Dashboard Production Setup
Custom Domain: Configure auth.adk.build

JWT Template: Create custom JWT with organization claims

Verified Domains: Add customer domains for SSO

Rate Limits: Configure for production load

📊 Integration with Existing Codebase
Update Your Auth Hook
typescript
// lib/auth.tsx - Replace your stub
'use client'
import { useAuth, useUser, useOrganization } from '@clerk/nextjs'

export function useAuthContext() {
  const { isLoaded, userId, sessionId, isSignedIn } = useAuth()
  const { user } = useUser()
  const { organization } = useOrganization()

  return {
    isLoaded,
    isAuthenticated: isSignedIn,
    user,
    organization,
    userId,
    sessionId,
  }
}
Route Protection Pattern
typescript
// components/ProtectedRoute.tsx
'use client'
import { useAuth } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.push('/sign-in')
    }
  }, [isLoaded, isSignedIn, router])

  if (!isLoaded) return <div>Loading...</div>
  if (!isSignedIn) return null

  return <>{children}</>
}
⚡ Success Metrics Implementation
5-minute setup: OAuth + organization creation = immediate agent access

100+ tenants: RLS scales automatically with proper indexing

Zero-downtime rotation: JWT refresh tokens handle this seamlessly

Enterprise SSO: Verified domains enable automatic provisioning

This implementation gives you production-ready authentication with your existing Next.js 15 + Tailwind + glassmorphism stack while maintaining full customization control and scalability for enterprise customers.

