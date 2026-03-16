# Multi-Tenant ADK.Build Deployment Guide - Vercel

## Overview
This guide explains how to deploy your multi-tenant ADK.Build platform to Vercel with Clerk authentication and proper agent isolation per user/organization.

## Architecture Overview

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│   Vercel Edge   │     │  Clerk Auth      │     │   Google Cloud      │
│   (Frontend)    │────▶│  (User/Org)      │────▶│   (Agent Backend)   │
│                 │     │                  │     │                     │
└─────────────────┘     └──────────────────┘     └─────────────────────┘
         │                                                  │
         │                                                  │
         ▼                                                  ▼
┌─────────────────┐                              ┌─────────────────────┐
│  API Routes     │                              │  Agent Instances    │
│  (Auth Proxy)   │                              │  (Isolated by Org)  │
└─────────────────┘                              └─────────────────────┘
```

## Key Multi-Tenant Considerations

### 1. Agent Isolation Strategy

**Option A: Namespace Isolation (Recommended)**
- Single Agent Engine deployment
- Agents namespaced by organization ID
- API routes enforce access control

**Option B: Separate Projects per Org (Enterprise)**
- Each organization gets its own GCP project
- Complete resource isolation
- Higher operational complexity

### 2. Environment Variables for Multi-Tenant Setup

```bash
# Clerk Authentication (Required)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
CLERK_WEBHOOK_SECRET=whsec_...

# Google Cloud Configuration (Shared Infrastructure)
GOOGLE_CLOUD_PROJECT=your-shared-project-id
GOOGLE_CLOUD_LOCATION=us-central1
GOOGLE_SERVICE_ACCOUNT_KEY_BASE64=your-base64-key

# Agent Engine Configuration
AGENT_ENGINE_BASE_URL=https://us-central1-aiplatform.googleapis.com
ADK_DEPLOYMENT_BUCKET=your-deployment-bucket

# Multi-Tenant Configuration
ENABLE_MULTI_TENANCY=true
TENANT_ISOLATION_MODE=namespace # or 'project' for enterprise

# Your Backend Services
AGENT_GENERATOR_URL=https://agent-generator-xxx.a.run.app
BACKEND_API_URL=https://backend-api-xxx.a.run.app
```

## Service Account Setup for Multi-Tenant Access

### Step 1: Create Master Service Account

This service account will manage agent deployments across all organizations.

```bash
# Create service account
gcloud iam service-accounts create adk-build-master \
  --display-name="ADK Build Master Account" \
  --project=YOUR_PROJECT_ID

# Grant required roles
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="serviceAccount:adk-build-master@YOUR_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/aiplatform.admin"

gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="serviceAccount:adk-build-master@YOUR_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/storage.admin"

# Create and download key
gcloud iam service-accounts keys create key.json \
  --iam-account=adk-build-master@YOUR_PROJECT_ID.iam.gserviceaccount.com

# Convert to base64
cat key.json | base64
```

### Step 2: Configure API Routes for Multi-Tenancy

Create API routes that enforce tenant isolation:

```typescript
// app/api/agents/[agentId]/deploy/route.ts
import { auth } from '@clerk/nextjs/server'
import { VertexAI } from '@google-cloud/vertexai'

export async function POST(
  req: Request,
  { params }: { params: { agentId: string } }
) {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Verify agent ownership
  const agent = await verifyAgentOwnership(params.agentId, orgId)
  if (!agent) {
    return new Response('Agent not found', { status: 404 })
  }

  // Deploy with org-scoped naming
  const deploymentName = `org-${orgId}-agent-${agent.id}`
  
  // Deploy to Agent Engine with tenant isolation
  const deployment = await deployAgentWithTenantIsolation({
    agentConfig: agent.config,
    deploymentName,
    organizationId: orgId,
    createdBy: userId
  })

  return Response.json({ deployment })
}
```

## Deployment Steps

### Step 1: Prepare Your Repository

1. **Update your API routes** to include tenant checks:
   ```typescript
   // app/api/agents/route.ts
   export async function GET(req: Request) {
     const { orgId } = await auth()
     
     // Only return agents for this organization
     const agents = await db.agents.findMany({
       where: { organizationId: orgId }
     })
     
     return Response.json({ agents })
   }
   ```

2. **Add organization context** to all agent operations:
   ```typescript
   // When creating agents
   const newAgent = {
     ...agentData,
     organizationId: orgId,
     createdBy: userId,
     deploymentId: `org-${orgId}-agent-${agentId}`
   }
   ```

### Step 2: Deploy to Vercel

1. **Install Vercel CLI:**
   ```bash
   npm i -g vercel
   ```

2. **Login to Vercel:**
   ```bash
   vercel login
   ```

3. **Deploy with environment variables:**
   ```bash
   vercel --prod
   ```

4. **Configure Environment Variables in Vercel Dashboard:**
   - Go to your project settings
   - Add all environment variables from the list above
   - Set them for Production, Preview, and Development

### Step 3: Configure Clerk Webhooks

1. **In Clerk Dashboard:**
   - Go to Webhooks
   - Add endpoint: `https://your-app.vercel.app/api/webhooks/clerk`
   - Select events:
     - `user.created`
     - `organization.created`
     - `organizationMembership.created`
     - `organizationMembership.updated`

2. **Copy the webhook secret** and add to Vercel:
   ```
   CLERK_WEBHOOK_SECRET=whsec_...
   ```

### Step 4: Set Up Backend Services

Deploy your backend services to Cloud Run with multi-tenant support:

```bash
# Deploy agent generator service
gcloud run deploy agent-generator \
  --image gcr.io/YOUR_PROJECT/agent-generator \
  --set-env-vars="ENABLE_MULTI_TENANCY=true" \
  --allow-unauthenticated=false

# Get the service URL
AGENT_GENERATOR_URL=$(gcloud run services describe agent-generator --format='value(status.url)')
```

## Multi-Tenant API Patterns

### Pattern 1: Namespace-Based Isolation

```typescript
// All agents are prefixed with org ID
const agentEndpoint = `${AGENT_ENGINE_BASE_URL}/orgs/${orgId}/agents/${agentId}`
```

### Pattern 2: Header-Based Routing

```typescript
// Pass org context via headers
const response = await fetch(agentEndpoint, {
  headers: {
    'X-Organization-ID': orgId,
    'X-User-ID': userId,
    'Authorization': `Bearer ${serviceToken}`
  }
})
```

### Pattern 3: JWT Claims

```typescript
// Include org info in JWT claims
const token = await generateServiceToken({
  sub: userId,
  org: orgId,
  permissions: ['agent:read', 'agent:write']
})
```

## Database Schema for Multi-Tenancy

If you're using a database, ensure proper tenant isolation:

```sql
-- Add to your existing schema
ALTER TABLE agents ADD COLUMN organization_id TEXT NOT NULL;
ALTER TABLE agents ADD COLUMN deployment_namespace TEXT;

-- Create composite index for performance
CREATE INDEX idx_agents_org_lookup ON agents(organization_id, id);

-- Add RLS policy
CREATE POLICY org_isolation ON agents
  USING (organization_id = current_setting('app.current_org_id'));
```

## Security Checklist

- [ ] All API routes check for `orgId` from Clerk auth
- [ ] Agent deployments are namespaced by organization
- [ ] Service accounts have minimal required permissions
- [ ] Webhook endpoints verify Svix signatures
- [ ] CORS is configured for your domain only
- [ ] Rate limiting is implemented per organization
- [ ] Audit logging tracks all agent operations

## Testing Multi-Tenancy

1. **Create multiple organizations** in Clerk
2. **Create agents** in different orgs
3. **Verify isolation:**
   - Users can't see agents from other orgs
   - API calls are properly scoped
   - Deployments are isolated

## Monitoring & Limits

### Per-Organization Quotas

```typescript
// middleware/quotas.ts
export async function checkOrgQuota(orgId: string) {
  const usage = await getOrgUsage(orgId)
  const limits = await getOrgLimits(orgId)
  
  if (usage.agents >= limits.maxAgents) {
    throw new Error('Agent limit reached')
  }
  
  if (usage.apiCalls >= limits.maxApiCalls) {
    throw new Error('API quota exceeded')
  }
}
```

### Usage Tracking

```typescript
// Track API usage per org
await trackUsage({
  organizationId: orgId,
  resource: 'agent_api_call',
  timestamp: new Date()
})
```

## Production Checklist

- [ ] Deploy frontend to Vercel
- [ ] Configure all environment variables
- [ ] Set up Clerk webhooks
- [ ] Deploy backend services with multi-tenant support
- [ ] Test agent isolation between organizations
- [ ] Set up monitoring and alerts
- [ ] Configure backup and disaster recovery
- [ ] Document API endpoints for each organization

## Support for Enterprise Customers

For enterprise customers requiring complete isolation:

1. **Dedicated GCP Project Setup:**
   ```bash
   # Create project per customer
   gcloud projects create customer-${ORG_ID}-project
   ```

2. **Separate Service Accounts:**
   ```bash
   # Per-customer service account
   gcloud iam service-accounts create customer-${ORG_ID}-sa
   ```

3. **Custom Domain Support:**
   ```
   customer.adk.build → Their isolated instance
   ```

This approach ensures complete data isolation while maintaining a unified frontend experience.