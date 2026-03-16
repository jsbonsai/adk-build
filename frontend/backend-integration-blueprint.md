# Backend Integration Blueprint for ADK.Build

## Overview
This blueprint outlines how to integrate your Clerk-authenticated frontend with your existing GCP microservices, ensuring proper user context propagation, access control, and secure communication between services.

## Architecture Overview

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│                 │     │                  │     │                     │
│  Next.js App    │────▶│  API Routes      │────▶│  GCP Microservices  │
│  (Vercel/Cloud) │     │  (Edge/Node.js)  │     │  (Cloud Run)        │
│                 │     │                  │     │                     │
└─────────────────┘     └──────────────────┘     └─────────────────────┘
         │                       │                           │
         │                       │                           │
         ▼                       ▼                           ▼
    ┌─────────┐           ┌──────────┐              ┌──────────────┐
    │  Clerk  │           │  Auth    │              │  Agent Gen   │
    │  Auth   │           │  Context │              │  Service     │
    └─────────┘           └──────────┘              └──────────────┘
```

## 1. User Context Propagation

### Frontend → Backend Authentication Flow

```typescript
// app/api/agents/route.ts
import { auth } from '@clerk/nextjs/server'
import { headers } from 'next/headers'

export async function POST(req: Request) {
  // Get Clerk auth context
  const { userId, orgId, sessionClaims } = await auth()
  
  if (!userId) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Extract user metadata
  const userContext = {
    userId,
    orgId,
    email: sessionClaims?.email,
    role: sessionClaims?.org_role,
    permissions: sessionClaims?.permissions || []
  }

  // Forward to your microservice with auth context
  const response = await fetch(`${process.env.AGENT_GENERATOR_URL}/api/agents`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-ID': userId,
      'X-Org-ID': orgId || '',
      'X-User-Email': sessionClaims?.email || '',
      'X-User-Role': sessionClaims?.org_role || '',
      // Use service-to-service auth for GCP
      'Authorization': `Bearer ${await getServiceToken()}`
    },
    body: JSON.stringify({
      ...await req.json(),
      // Include user context in body
      createdBy: userId,
      organizationId: orgId
    })
  })

  return response
}

// Helper to get GCP service account token
async function getServiceToken() {
  // Option 1: Use Google Auth Library
  const { GoogleAuth } = require('google-auth-library')
  const auth = new GoogleAuth()
  const client = await auth.getClient()
  const token = await client.getAccessToken()
  return token.token

  // Option 2: Use service account JSON
  // return generateJWT(process.env.GOOGLE_SERVICE_ACCOUNT_KEY)
}
```

### Webhook Sync for User/Org Data

```typescript
// app/api/webhooks/clerk/route.ts
import { Webhook } from 'svix'
import { headers } from 'next/headers'

export async function POST(req: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET!
  
  // Verify webhook
  const wh = new Webhook(WEBHOOK_SECRET)
  const evt = wh.verify(await req.text(), {
    'svix-id': headers().get('svix-id')!,
    'svix-timestamp': headers().get('svix-timestamp')!,
    'svix-signature': headers().get('svix-signature')!,
  })

  // Sync user/org data to your backend
  switch (evt.type) {
    case 'user.created':
      await syncUserToBackend(evt.data)
      break
    case 'organization.created':
      await syncOrgToBackend(evt.data)
      break
    case 'organizationMembership.created':
      await syncMembershipToBackend(evt.data)
      break
  }

  return new Response('', { status: 200 })
}

async function syncUserToBackend(userData: any) {
  await fetch(`${process.env.BACKEND_URL}/api/users`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Secret': process.env.INTERNAL_WEBHOOK_SECRET!
    },
    body: JSON.stringify({
      clerkUserId: userData.id,
      email: userData.email_addresses[0].email_address,
      firstName: userData.first_name,
      lastName: userData.last_name,
      createdAt: userData.created_at
    })
  })
}
```

## 2. Agent Access Control Implementation

### Frontend Authorization Checks

```typescript
// lib/permissions.ts
import { useAuth, useOrganization } from '@clerk/nextjs'

export function useAgentPermissions(agent: Agent) {
  const { userId } = useAuth()
  const { organization } = useOrganization()
  
  const isOwner = agent.createdBy === userId
  const isOrgMember = agent.organizationId === organization?.id
  const userRole = organization?.memberships.find(
    m => m.publicUserData.userId === userId
  )?.role

  return {
    canView: isOwner || isOrgMember,
    canEdit: isOwner || (isOrgMember && userRole !== 'viewer'),
    canDelete: isOwner || (isOrgMember && userRole === 'admin'),
    canDeploy: isOwner || (isOrgMember && userRole !== 'viewer')
  }
}

// Usage in components
export function AgentCard({ agent }: { agent: Agent }) {
  const permissions = useAgentPermissions(agent)
  
  return (
    <Card>
      {/* ... agent details ... */}
      {permissions.canEdit && (
        <Button onClick={handleEdit}>Edit</Button>
      )}
      {permissions.canDelete && (
        <Button onClick={handleDelete}>Delete</Button>
      )}
    </Card>
  )
}
```

### Backend Authorization Middleware

```typescript
// Your GCP Cloud Run service (Node.js example)
import { OAuth2Client } from 'google-auth-library'

// Middleware to verify user context
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const userId = req.headers['x-user-id']
  const orgId = req.headers['x-org-id']
  
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  // Verify the request came from your Next.js app
  const token = req.headers.authorization?.split(' ')[1]
  try {
    await verifyServiceToken(token)
  } catch (error) {
    return res.status(403).json({ error: 'Invalid service token' })
  }

  // Add user context to request
  req.user = { userId, orgId }
  next()
}

// Verify agent ownership
export async function requireAgentAccess(req: Request, res: Response, next: NextFunction) {
  const { agentId } = req.params
  const { userId, orgId } = req.user
  
  // Check if user has access to this agent
  const agent = await db.agents.findOne({ 
    id: agentId,
    $or: [
      { createdBy: userId },
      { organizationId: orgId }
    ]
  })
  
  if (!agent) {
    return res.status(404).json({ error: 'Agent not found' })
  }
  
  req.agent = agent
  next()
}
```

## 3. Integrating Agent Generator Service

### API Route for Agent Creation

```typescript
// app/api/agents/create/route.ts
import { auth } from '@clerk/nextjs/server'

export async function POST(req: Request) {
  const { userId, orgId } = await auth()
  if (!userId) return new Response('Unauthorized', { status: 401 })

  const body = await req.json()
  
  // Call your Agent Generator microservice
  const generatorResponse = await fetch(
    `${process.env.AGENT_GENERATOR_URL}/api/generate`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${await getServiceToken()}`,
        'X-User-ID': userId,
        'X-Org-ID': orgId || ''
      },
      body: JSON.stringify({
        name: body.name,
        template: body.template,
        systemPrompt: body.systemPrompt,
        mcpServers: body.mcpServers,
        capabilities: body.capabilities,
        metadata: {
          createdBy: userId,
          organizationId: orgId,
          createdAt: new Date().toISOString()
        }
      })
    }
  )

  if (!generatorResponse.ok) {
    return new Response('Agent generation failed', { status: 500 })
  }

  const generatedAgent = await generatorResponse.json()

  // Store agent metadata in your database
  await storeAgentMetadata({
    ...generatedAgent,
    userId,
    orgId
  })

  return Response.json(generatedAgent)
}
```

### Frontend Integration

```typescript
// components/agent-creation-wizard.tsx
import { useState } from 'react'
import { useAuth } from '@clerk/nextjs'

export function AgentCreationWizard() {
  const { getToken } = useAuth()
  
  const handleCreateAgent = async (agentConfig: AgentConfig) => {
    try {
      // No need to pass auth headers - API route handles it
      const response = await fetch('/api/agents/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(agentConfig)
      })
      
      if (!response.ok) throw new Error('Failed to create agent')
      
      const agent = await response.json()
      
      // Redirect to agent details or refresh list
      router.push(`/dashboard/agents/${agent.id}`)
    } catch (error) {
      console.error('Agent creation failed:', error)
    }
  }
  
  return (
    // Your wizard UI
  )
}
```

## 4. Development vs Production Strategy

### Development Options

#### Option 1: Local Development with ngrok (Recommended for Testing)
```bash
# 1. Run your GCP services locally or in Cloud Run
# 2. Expose local services with ngrok
ngrok http 8080

# 3. Update your .env.local
AGENT_GENERATOR_URL=https://abc123.ngrok.io
BACKEND_URL=https://def456.ngrok.io
```

#### Option 2: Deploy Frontend to Vercel (Recommended for Team Testing)
```bash
# 1. Install Vercel CLI
npm i -g vercel

# 2. Deploy to preview
vercel

# 3. Set environment variables in Vercel dashboard
# - All your Clerk keys
# - Your GCP service URLs
```

### Production Deployment Strategy

```yaml
# Production Architecture
Frontend (Vercel/Cloudflare):
  - Next.js app with Clerk auth
  - API routes as edge functions
  - Environment variables for service URLs

Backend Services (GCP):
  - Cloud Run for microservices
  - Cloud SQL for data persistence
  - Pub/Sub for async operations
  - Secret Manager for credentials

Security:
  - Service-to-service auth with JWT
  - Cloud Armor for DDoS protection
  - VPC for internal communication
  - Cloud IAM for resource access
```

## 5. Database Schema for Multi-Tenancy

```sql
-- PostgreSQL with Row Level Security
CREATE TABLE organizations (
  id TEXT PRIMARY KEY,
  clerk_org_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  clerk_user_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  config JSONB,
  created_by TEXT REFERENCES users(clerk_user_id),
  organization_id TEXT REFERENCES organizations(clerk_org_id),
  deployment_status TEXT DEFAULT 'draft',
  deployment_url TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;

-- Policy: Users can see agents they created or in their org
CREATE POLICY agent_access ON agents
  FOR ALL
  USING (
    created_by = current_setting('app.current_user_id')::TEXT
    OR 
    organization_id = current_setting('app.current_org_id')::TEXT
  );

-- Indexes for performance
CREATE INDEX idx_agents_created_by ON agents(created_by);
CREATE INDEX idx_agents_org_id ON agents(organization_id);
```

## 6. Service Communication Patterns

### Pattern 1: Direct API Calls (Simple)
```typescript
// Frontend → API Route → Microservice
Frontend (fetch) → Next.js API Route (auth + transform) → GCP Service
```

### Pattern 2: Event-Driven (Scalable)
```typescript
// Frontend → API Route → Pub/Sub → Services
Frontend → API Route → Publish to Pub/Sub → Multiple services react
```

### Pattern 3: GraphQL Federation (Advanced)
```typescript
// Frontend → GraphQL Gateway → Multiple Services
Frontend (Apollo) → GraphQL Gateway (with auth) → Service mesh
```

## 7. Deployment Checklist

### Immediate Next Steps (Development)

1. **Set up ngrok for local testing**
   ```bash
   ngrok http 8000  # For your agent generator
   ```

2. **Update environment variables**
   ```env
   AGENT_GENERATOR_URL=https://your-ngrok-url.ngrok.io
   GOOGLE_SERVICE_ACCOUNT_KEY=base64-encoded-key
   ```

3. **Test the integration**
   - Create an agent through the UI
   - Verify it hits your backend
   - Check user context is passed correctly

### Production Deployment Steps

1. **Deploy Frontend to Vercel**
   ```bash
   vercel --prod
   ```

2. **Configure Vercel Environment Variables**
   - All Clerk variables
   - GCP service URLs
   - Service account credentials

3. **Set up Cloud Run services**
   ```bash
   gcloud run deploy agent-generator \
     --image gcr.io/your-project/agent-generator \
     --allow-unauthenticated=false
   ```

4. **Configure Clerk Webhooks**
   - Add production URL: `https://your-app.vercel.app/api/webhooks/clerk`
   - Select events: user.created, organization.created, etc.

5. **Enable CORS for your services**
   ```python
   # In your Cloud Run service
   from flask_cors import CORS
   
   app = Flask(__name__)
   CORS(app, origins=['https://your-app.vercel.app'])
   ```

## Security Best Practices

1. **Never expose Clerk Secret Key to frontend**
2. **Use service-to-service authentication between Next.js and GCP**
3. **Implement rate limiting on API routes**
4. **Audit log all agent operations**
5. **Use Cloud Secret Manager for sensitive configs**
6. **Enable Cloud Armor for DDoS protection**

## Example: Complete Agent Creation Flow

1. User clicks "Create Agent" in UI
2. Frontend calls `/api/agents/create`
3. API route verifies Clerk auth
4. API route calls Agent Generator service with user context
5. Agent Generator creates agent, returns config
6. API route stores metadata in database
7. Frontend receives response, shows success
8. Webhook updates related services

This blueprint provides a secure, scalable foundation for integrating your frontend with existing GCP services while maintaining proper user context and access control throughout the system.

## 8. React Query Caching Strategy & Implementation

### Overview of Caching Architecture

React Query (TanStack Query) has been implemented to provide intelligent client-side caching, reducing unnecessary API calls and improving user experience. The caching strategy is organization-scoped and optimized for the ADK agent platform's specific needs.

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│                 │     │                  │     │                     │
│  React Query    │────▶│  Cache Layer     │────▶│  API Routes         │
│  Hooks          │     │  (In-Memory)     │     │  (With Auth)        │
│                 │     │                  │     │                     │
└─────────────────┘     └──────────────────┘     └─────────────────────┘
         │                       │                           │
         │                       │                           │
         ▼                       ▼                           ▼
    ┌─────────┐           ┌──────────┐              ┌──────────────┐
    │  UI      │           │  Stale   │              │  Backend     │
    │  Updates │           │  While   │              │  Services    │
    └─────────┘           │  Revalidate│             └──────────────┘
                          └──────────┘
```

### Cache Key Strategy

All queries are scoped by organization ID to ensure proper multi-tenant isolation:

```typescript
// Cache key patterns
['agents', orgId]                           // List all agents for org
['agents', orgId, agentId]                  // Single agent details
['agent-status', orgId, agentId]            // Agent deployment status
['conversations', orgId, agentId]           // Agent conversations
['messages', orgId, conversationId]         // Conversation messages
['a2a-network', orgId]                      // A2A network topology
['a2a-metrics', orgId, agentId]             // Agent-specific metrics
```

### React Query Configuration

```typescript
// lib/react-query-provider.tsx
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,        // Data considered fresh for 1 minute
      gcTime: 5 * 60 * 1000,        // Keep in cache for 5 minutes
      retry: 1,                     // Retry failed requests once
      refetchOnWindowFocus: false,  // Don't refetch on tab focus
    },
    mutations: {
      retry: 0,                     // Don't retry mutations
    },
  },
})
```

### Custom Hooks Implementation

#### Agent Management Hooks

```typescript
// hooks/use-agents.ts

// Fetch all agents with automatic organization scoping
export function useAgents() {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['agents', organization?.id],
    queryFn: async () => {
      const response = await fetch('/api/agents')
      if (!response.ok) throw new Error('Failed to fetch agents')
      return response.json()
    },
    enabled: !!organization?.id,
    staleTime: 30 * 1000,  // Fresh for 30 seconds
    gcTime: 5 * 60 * 1000, // Cache for 5 minutes
  })
}

// Create agent with optimistic updates
export function useCreateAgent() {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async (config: AgentGeneratorConfig) => {
      const response = await fetch('/api/agents/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      })
      return response.json()
    },
    onSuccess: (data) => {
      // Invalidate list to include new agent
      queryClient.invalidateQueries({ queryKey: ['agents', organization?.id] })
      // Pre-populate individual agent cache
      queryClient.setQueryData(['agents', organization?.id, data.agent?.id], data.agent)
    },
  })
}

// Real-time status polling
export function useAgentStatus(agentId: string, enabled = true) {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['agent-status', organization?.id, agentId],
    queryFn: async () => {
      const response = await fetch(`/api/agents/${agentId}/status`)
      return response.json()
    },
    enabled: !!organization?.id && !!agentId && enabled,
    refetchInterval: (data) => {
      // Poll frequently during deployment
      if (data?.status === 'deploying' || data?.status === 'pending') {
        return 5000  // Every 5 seconds
      }
      return 30000   // Otherwise every 30 seconds
    },
    staleTime: 5 * 1000,  // Consider stale quickly for real-time updates
  })
}
```

#### Chat & Conversation Hooks

```typescript
// hooks/use-chat.ts

// Infinite scroll for conversations
export function useConversations(agentId: string) {
  const { organization } = useOrganization()
  
  return useInfiniteQuery({
    queryKey: ['conversations', organization?.id, agentId],
    queryFn: async ({ pageParam = 1 }) => {
      const response = await fetch(
        `/api/agents/${agentId}/conversations?page=${pageParam}&limit=20`
      )
      return response.json()
    },
    getNextPageParam: (lastPage, pages) => {
      if (lastPage.hasMore) return pages.length + 1
      return undefined
    },
    enabled: !!organization?.id && !!agentId,
    staleTime: 60 * 1000,  // 1 minute
  })
}

// Messages with optimistic updates
export function useSendMessage(agentId: string, conversationId?: string) {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async ({ message, stream = true }) => {
      const response = await fetch(`/api/agents/${agentId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, conversationId, stream }),
      })
      return stream && response.body ? response.body : response.json()
    },
    onMutate: async ({ message }) => {
      // Optimistic update - add user message immediately
      const userMessage = {
        id: `temp-${Date.now()}`,
        role: 'user',
        content: message,
        timestamp: new Date().toISOString(),
      }
      
      if (conversationId) {
        queryClient.setQueryData(
          ['messages', organization?.id, conversationId],
          (old: any) => ({
            ...old,
            pages: old.pages.map((page: any, index: number) => 
              index === 0 
                ? { ...page, messages: [userMessage, ...page.messages] }
                : page
            ),
          })
        )
      }
      
      return { userMessage }
    },
  })
}
```

#### A2A Network Hooks

```typescript
// hooks/use-a2a-network.ts

// Network topology with live updates
export function useA2ANetwork() {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['a2a-network', organization?.id],
    queryFn: async () => {
      const response = await fetch('/api/a2a/network')
      return response.json()
    },
    enabled: !!organization?.id,
    staleTime: 60 * 1000,      // 1 minute
    gcTime: 10 * 60 * 1000,    // 10 minutes
    refetchInterval: 30 * 1000, // Live updates every 30 seconds
  })
}

// Agent-specific metrics
export function useA2AAgentMetrics(agentId: string) {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['a2a-metrics', organization?.id, agentId],
    queryFn: async () => {
      const response = await fetch(`/api/a2a/agents/${agentId}/metrics`)
      return response.json()
    },
    enabled: !!organization?.id && !!agentId,
    staleTime: 30 * 1000,      // 30 seconds
    refetchInterval: 15 * 1000, // Update every 15 seconds
  })
}
```

### Downstream Impact & Benefits

#### 1. Performance Improvements

- **Reduced API Calls**: Navigation between pages doesn't trigger redundant fetches
- **Instant UI Updates**: Optimistic updates provide immediate feedback
- **Background Refetching**: Data stays fresh without blocking UI
- **Intelligent Polling**: Status checks adjust frequency based on state

#### 2. Organization Context Switching

When users switch organizations:
- All queries with old `orgId` become inactive
- New queries with new `orgId` are triggered automatically
- No stale data from previous organization is shown
- Cache is maintained separately per organization

```typescript
// Automatic re-fetching on org switch
useEffect(() => {
  // React Query automatically handles this through queryKey dependencies
  // When organization.id changes, all queries with that dependency re-run
}, [organization?.id])
```

#### 3. Offline Support & Resilience

```typescript
// React Query provides offline support out of the box
const { data, isLoading, isError, isOffline } = useAgents()

// Show cached data when offline
if (isOffline && data) {
  return <AgentList agents={data.agents} offlineMode={true} />
}
```

#### 4. Real-time Updates Pattern

For streaming responses and real-time updates:

```typescript
// SSE (Server-Sent Events) integration with React Query
export function useAgentLogs(agentId: string) {
  const queryClient = useQueryClient()
  
  useEffect(() => {
    const eventSource = new EventSource(`/api/agents/${agentId}/logs`)
    
    eventSource.onmessage = (event) => {
      const newLog = JSON.parse(event.data)
      
      // Update React Query cache with new data
      queryClient.setQueryData(
        ['agent-logs', agentId],
        (old: any) => [...(old || []), newLog]
      )
    }
    
    return () => eventSource.close()
  }, [agentId, queryClient])
}
```

### Backend Considerations for Caching

#### 1. Cache Headers

Your backend should set appropriate cache headers:

```typescript
// Backend API responses
res.setHeader('Cache-Control', 'private, max-age=60') // 1 minute
res.setHeader('ETag', generateETag(data))
res.setHeader('Last-Modified', lastModifiedDate)
```

#### 2. Pagination & Cursor-Based Fetching

For large datasets:

```typescript
// Backend implementation
app.get('/api/agents/:agentId/conversations', async (req, res) => {
  const { cursor, limit = 20 } = req.query
  
  const conversations = await db.conversations.find({
    agentId: req.params.agentId,
    organizationId: req.headers['x-org-id'],
    ...(cursor && { createdAt: { $lt: cursor } })
  })
  .sort({ createdAt: -1 })
  .limit(limit + 1)
  
  const hasMore = conversations.length > limit
  const items = hasMore ? conversations.slice(0, -1) : conversations
  
  res.json({
    items,
    nextCursor: hasMore ? items[items.length - 1].createdAt : null,
    hasMore
  })
})
```

#### 3. Webhook Integration for Cache Invalidation

When backend data changes outside of user actions:

```typescript
// Backend webhook to frontend
await fetch(`${FRONTEND_URL}/api/cache/invalidate`, {
  method: 'POST',
  headers: {
    'X-Webhook-Secret': process.env.WEBHOOK_SECRET
  },
  body: JSON.stringify({
    type: 'agent.updated',
    agentId: agent.id,
    organizationId: agent.organizationId
  })
})

// Frontend webhook handler
export async function POST(req: Request) {
  const { type, agentId, organizationId } = await req.json()
  
  switch (type) {
    case 'agent.updated':
      queryClient.invalidateQueries({
        queryKey: ['agents', organizationId, agentId]
      })
      break
  }
}
```

### Cache Invalidation Strategies

#### 1. Mutation-Based Invalidation

```typescript
// After successful mutations, invalidate related queries
onSuccess: (data, variables) => {
  // Invalidate list queries
  queryClient.invalidateQueries({ queryKey: ['agents', orgId] })
  
  // Invalidate specific item
  queryClient.invalidateQueries({ 
    queryKey: ['agents', orgId, variables.agentId] 
  })
  
  // Invalidate related data
  queryClient.invalidateQueries({ 
    queryKey: ['agent-status', orgId, variables.agentId] 
  })
}
```

#### 2. Time-Based Invalidation

```typescript
// Different cache times for different data types
const CACHE_TIMES = {
  agents: 60 * 1000,        // 1 minute
  status: 5 * 1000,         // 5 seconds (real-time)
  analytics: 5 * 60 * 1000, // 5 minutes (less volatile)
  network: 30 * 1000,       // 30 seconds (live view)
}
```

#### 3. Manual Cache Management

```typescript
// Clear all caches on logout
export function useClearCaches() {
  const queryClient = useQueryClient()
  
  return () => {
    queryClient.clear() // Remove all queries
    // Or selectively:
    queryClient.removeQueries({ queryKey: ['agents'] })
    queryClient.removeQueries({ queryKey: ['conversations'] })
  }
}
```

### DevTools Integration

React Query DevTools are integrated for development:

```typescript
// Available in development mode
if (process.env.NODE_ENV === 'development') {
  return (
    <>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </>
  )
}
```

Features available:
- View all active/inactive queries
- Inspect cache contents
- Manually trigger refetches
- Clear specific caches
- Monitor query performance

### Production Optimizations

#### 1. Bundle Size Optimization

```typescript
// Only import what you need
import { useQuery, useMutation } from '@tanstack/react-query'
// Not: import * as ReactQuery from '@tanstack/react-query'
```

#### 2. Suspense Integration (Future)

```typescript
// Prepare for React Suspense
export function useAgentsSuspense() {
  return useSuspenseQuery({
    queryKey: ['agents', orgId],
    queryFn: fetchAgents,
  })
}
```

#### 3. Prefetching Strategies

```typescript
// Prefetch data before navigation
const prefetchAgent = async (agentId: string) => {
  await queryClient.prefetchQuery({
    queryKey: ['agents', orgId, agentId],
    queryFn: () => fetchAgent(agentId),
    staleTime: 10 * 60 * 1000, // Consider fresh for 10 minutes
  })
}

// Use in navigation
<Link 
  href={`/agents/${agent.id}`}
  onMouseEnter={() => prefetchAgent(agent.id)}
>
  View Agent
</Link>
```

### Monitoring & Analytics

Track cache performance:

```typescript
// Custom query client with monitoring
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      onSuccess: (data) => {
        // Track cache hit rate
        analytics.track('query_success', {
          cached: data._cached || false,
          queryKey: data._queryKey,
        })
      },
      onError: (error) => {
        // Track failures
        analytics.track('query_error', {
          error: error.message,
          queryKey: error._queryKey,
        })
      },
    },
  },
})
```

### Migration Path for Existing Code

If migrating from traditional fetch patterns:

```typescript
// Before (traditional approach)
const [agents, setAgents] = useState([])
const [loading, setLoading] = useState(true)

useEffect(() => {
  fetch('/api/agents')
    .then(res => res.json())
    .then(data => {
      setAgents(data.agents)
      setLoading(false)
    })
}, [])

// After (React Query)
const { data, isLoading } = useAgents()
const agents = data?.agents || []
```

This caching strategy ensures optimal performance, proper multi-tenant isolation, and a smooth user experience while maintaining data freshness and consistency across the ADK.Build platform.