# ADK.Build Frontend - Updated Integration Requirements

**Document Version**: 2.0  
**Date**: January 16, 2025  
**Purpose**: Update frontend integration for three-service architecture - Phase 2 Alignment

## Current State Assessment

✅ **Frontend Implementation Complete!**

According to your update, the frontend team has fully implemented:
- ✅ "Generating" status support for two-phase deployment
- ✅ Package download functionality with UI
- ✅ Enhanced error handling for multi-service failures  
- ✅ Status polling with proper intervals
- ✅ Package info display (format, size, download buttons)
- ✅ Agent creation with `agent_config`
- ✅ Organization-based multi-tenancy

**Frontend is ready and waiting for backend integration!**

## Architecture Confirmation

**Working Flow (As Implemented by Frontend)**:
```
Frontend (Next.js) → Backend (Orchestrator) → Generator Service → Cloud Storage
                            ↓
                      Cloud Tasks → Vertex Deployment → Vertex AI
```

**Frontend Service Communication**:
- Primary Backend: Configured via `BACKEND_URL` or `BACKEND_API_URL`
- Authentication: API key via `x-api-key` header
- Status Polling: Every 2 seconds to `/platform/deploy/{id}/status`

## What Backend Needs to Provide

The frontend has completed their work and expects these backend behaviors:

1. **Immediate Deployment Response**
   - Return `deployment_id` with status "pending"
   - Start background orchestration

2. **Status Progression**
   - `pending` → `generating` (5s) → `deploying` (3-5min) → `completed`
   - Update Firestore in real-time for polling

3. **Download Endpoints**
   - `GET /agents/{agent_name}/download?owner_id={owner_id}`
   - Return signed URL for Cloud Storage

4. **Error Responses**
   - Consistent format with service identification
   - Clear recovery actions

## Backend API Contract (What Frontend Expects)

### 1. Deployment Endpoint

**Request**: `POST /platform/deploy`
```json
{
  "owner_id": "org_123",
  "agent_name": "my-agent",
  "agent_config": {
    "model": "gemini-2.0-flash",
    "system_prompt": "You are a helpful assistant",
    "tools": ["web_search", "calculator"],
    "response_format": "text"
  },
  "description": "My helpful agent"
}
```

**Expected Response**:
```json
{
  "deployment_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "pending",
  "message": "Deployment initiated"
}
```

### 2. Status Endpoint

**Request**: `GET /platform/deploy/{deployment_id}/status`

**Expected Response**:
```json
{
  "deployment_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "generating",  // Frontend shows different UI for each
  "agent_name": "my-agent",
  "owner_id": "org_123",
  "created_at": "2025-01-16T10:00:00Z",
  "updated_at": "2025-01-16T10:00:05Z",
  "generation_started_at": "2025-01-16T10:00:02Z",
  
  // On completion
  "version_id": "v1_550e8400",
  "package_info": {
    "download_available": true,
    "format": "zip",
    "size_bytes": 15234
  },
  
  // On failure
  "error": {
    "phase": "generation",  // or "deployment"
    "message": "Failed to generate package",
    "details": {"service": "generator"}
  }
}
```

### 3. Download Endpoint

**Request**: `GET /agents/{agent_name}/download?owner_id={owner_id}`

**Expected Response**:
```json
{
  "download_url": "https://storage.googleapis.com/adk-build-generated-agents/...",
  "filename": "my-agent_v1.0.0.zip",
  "size_bytes": 15234,
  "format": "zip",
  "version": "1.0.0",
  "expires_in": 300  // seconds
}
```

**Frontend Behavior**:
1. Calls backend endpoint when user clicks download
2. Receives signed URL
3. Opens URL in new tab for direct download from Cloud Storage
4. Shows error toast if download fails

### 4. Agent List Enhancement

**Request**: `GET /platform/agents?owner_id={owner_id}`

**Expected Response**:
```json
{
  "agents": [
    {
      "id": "my-agent",  // Same as name
      "name": "my-agent",  // Unique name
      "displayName": "My Agent",  // Original name for UI
      "description": "A helpful assistant",
      "status": "active",
      "endpoint": "https://agents.adk.build/agents/my-agent",
      "requests": 42,
      "model": "gemini-2.0-flash",
      "created": "2025-01-16T10:00:00Z",
      "lastDeployed": "2025-01-16T10:05:00Z",
      "package": {  // When available
        "available": true,
        "format": "zip",
        "size_bytes": 15234,
        "version": "1.0.0"
      }
    }
  ]
}
```

### 5. Error Response Format

**Frontend expects consistent error format**:
```json
{
  "error": "SERVICE_ERROR",  // Error code
  "message": "Failed to generate agent package",
  "service": "generator",  // Which service failed
  "details": {
    "upstream_status": 503,
    "recovery_action": "Please try again in a few moments"
  }
}
```

**Frontend Error Handling**:
- Shows service-specific error messages
- Provides recovery actions when available
- Differentiates between generation and deployment failures
- Allows download even if deployment fails

### 6. CORS Configuration Required

**Backend must configure CORS for frontend domains**:
```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3001",  # Local development
        "https://adk.build",  # Production
        "https://www.adk.build",
        "https://*.vercel.app"  # Preview deployments
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["x-deployment-id", "x-agent-name"]
)
```

## Frontend Implementation Details

### Status Messages (Already Implemented)
```typescript
const statusMessages = {
  pending: "Initializing deployment...",
  generating: "Generating your ADK agent package...",
  deploying: "Deploying to Vertex AI (this may take 3-5 minutes)...",
  completed: "Agent successfully deployed!",
  failed: "Deployment failed. Please try again."
};

const phaseDescriptions = {
  generating: "Creating native ADK package with your configuration",
  deploying: "Setting up infrastructure and deploying to Google Cloud"
};
```

### Download Implementation (Ready)
```typescript
// Frontend shows download button when package.available === true
// Calls backend endpoint to get signed URL
// Opens signed URL in new tab for download
```

## Testing Scenarios Frontend Supports

### Successful Flow
1. User configures agent and submits
2. Frontend receives `deployment_id` and starts polling
3. Status: `pending` → `generating` (5s) → `deploying` (3-5min) → `completed`
4. Download button appears on completion
5. User downloads package via signed URL

### Error Scenarios
1. **Generator Down**: Shows "Package generation service unavailable"
2. **Invalid Config**: Shows field-specific validation errors
3. **Deployment Timeout**: Shows "Deployment taking longer than expected"
4. **Network Error**: Shows "Connection lost. Retrying..."

## Phase 2B: Streaming Support (Next Week)

**Frontend is prepared for**:
```typescript
// SSE streaming
const eventSource = new EventSource(
  `${API_URL}/agents/${agentName}/stream?message=${message}`
);

// WebSocket support  
const ws = new WebSocket(
  `wss://agents.adk.build/agents/${agentName}/ws`
);
```

**Required Backend Endpoints**:
- `GET /agents/{name}/stream` - Server-Sent Events
- `WS /agents/{name}/ws` - WebSocket connection

## Backend Implementation Checklist

- [ ] Implement `orchestrate_deployment()` in `simple_gateway.py`
- [ ] Add service-to-service auth with Google identity tokens
- [ ] Create Cloud Tasks for long-running Vertex deployment
- [ ] Update Firestore with real-time status changes
- [ ] Implement download endpoint with signed URLs
- [ ] Configure CORS for frontend domains
- [ ] Handle errors with consistent format
- [ ] Test full flow with frontend

## Summary

✅ **Frontend work is COMPLETE!** They have:

1. Implemented two-phase status tracking (generating → deploying)
2. Added download functionality with package info display
3. Enhanced error handling for multi-service failures
4. Set up proper polling intervals and UI states

❌ **Backend needs to**:

1. Wire up actual calls to generator service
2. Implement Cloud Tasks for Vertex deployment
3. Add download endpoints with signed URLs
4. Update status in Firestore for polling

The frontend team has done excellent work and is ready for backend integration. Once the backend implements the service orchestration, the full three-service architecture will be operational!