# API Migration Guide

## Current State (Completed ✅)

### 1. Headers Standardization
All API routes now use lowercase headers:
- ✅ `x-api-key` (was: `X-API-Key`, `Authorization: Bearer`)
- ✅ `x-org-id` (was: `X-Org-ID`)
- ✅ `x-user-id` (was: `X-User-ID`)

### 2. Service URLs
Currently using Cloud Run URLs:
- Generator: `https://agent-generator-service-506565706495.us-central1.run.app`
- Orchestrator: Environment-dependent (local or Cloud Run)

## Migration to api.adk.build (Pending)

### When Ready to Switch

1. **Update environment variables:**
```bash
# Add to .env.local or production env
API_BASE_URL=https://api.adk.build
```

2. **Frontend will automatically use the new domain:**
- Generator routes will use: `${API_BASE_URL}/api/v1/agents/generate/frontend`
- Orchestrator routes will use: `${API_BASE_URL}/platform/deploy`

### API Routes Reference

#### Free Tier (Generator)
```typescript
POST /api/agents/generate
→ POST https://api.adk.build/api/v1/agents/generate/frontend
Headers: {
  "x-api-key": "generator-key",
  "x-org-id": "optional-tracking"
}
```

#### Paid Tier (Orchestrator)
```typescript
POST /api/agents/deploy
→ POST https://api.adk.build/platform/deploy
Headers: {
  "x-api-key": "orchestrator-key",
  "x-org-id": "required",
  "x-user-id": "required"
}

GET /api/agents/[deploymentId]/deployment-status
→ GET https://api.adk.build/platform/deploy/{deploymentId}/status
Headers: {
  "x-api-key": "orchestrator-key"
}
```

### Deployment Status Polling
The frontend polls every 5 seconds while status is:
- `pending`
- `generating`
- `deploying`

Stops polling when status is:
- `completed`
- `failed`

## Testing Checklist

- [ ] Free agent generation works without auth
- [ ] Download links work correctly
- [ ] Deploy to ADK.build requires sign-in
- [ ] Deployment status updates properly
- [ ] All headers are lowercase
- [ ] API gateway accepts the requests